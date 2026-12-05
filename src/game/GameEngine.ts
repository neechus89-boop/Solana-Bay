import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { CinematicPostPass } from './CinematicPostPass';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { WorldManager } from './WorldManager';
import { WeatherManager } from './WeatherManager';
import { PlayerController, InputState } from './PlayerController';
import { CameraController } from './CameraController';
import { VehicleManager } from './VehicleManager';
import { NPCManager } from './NPCManager';
import { WeaponManager } from './WeaponManager';
import { PoliceAI } from './PoliceAI';
import { EconomyManager } from './EconomyManager';
import { MissionManager } from './MissionManager';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { PhysicsWorld } from './PhysicsWorld';
import { SaveManager } from './SaveManager';
import {
  CameraMode,
  DEFAULT_APPEARANCE,
  DEFAULT_STATS,
  DistrictId,
  EmoteId,
  GameSettings,
  GraphicsQuality,
  HeistHudState,
  HUDSnapshot,
  InteractionPrompt,
  InteriorId,
  MinimapEntity,
  NPCDialogueState,
  PhoneCameraMode,
  PROPERTIES_CATALOG,
  PlayerAppearance,
  RadioStationId,
  SaveData,
  ShopType,
  SocialPost,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
  WeatherType,
  WeaponId,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (hud: HUDSnapshot) => void;
  onOpenShop: (shopType: ShopType, title: string) => void;
  onOpenDialogue: (dialogue: NPCDialogueState) => void;
  onToggleMap: () => void;
  onToggleInventory: () => void;
  onTogglePause: () => void;
  onTogglePhone: () => void;
  onTogglePhoneFold?: () => void;
  onToggleZen: () => void;
  onToggleEmotes: () => void;
  onStateMutated: () => void;
}

export class GameEngine {
  public readonly isSoftwareGl: boolean;
  public readonly isMobileDevice: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly world: WorldManager;
  public readonly weather: WeatherManager;
  public readonly player: PlayerController;
  public readonly cameraCtrl: CameraController;
  public readonly vehicles: VehicleManager;
  public readonly npcs: NPCManager;
  public readonly weapons: WeaponManager;
  public readonly police: PoliceAI;
  public readonly economy: EconomyManager;
  public readonly missions: MissionManager;
  public readonly audio: AudioManager;
  public readonly vfx: VFXManager;
  public readonly physics: PhysicsWorld;

  public started = false;
  public paused = false;
  public modalOpen = false;
  public phoneOpen = false;
  public phoneCameraMode: PhoneCameraMode = 'off';
  public phoneZoom = 1;
  public insideInterior: InteriorId | null = null;
  public customWaypoint: { x: number; z: number; label: string } | null = null;
  public discoveredDistricts = new Set<DistrictId>(['bistro_row']);

  public settings: GameSettings = {
    graphicsQuality: 'ultra',
    lowPerformanceMode: false,
    audio: { master: 0.7, music: 0.45, sfx: 0.8, ambience: 0.5 },
    mouseSensitivity: 1.0,
    timeScale: 1.0,
  };

  private container: HTMLElement;
  private textures: ProceduralTextureSet;
  private callbacks: EngineCallbacks;
  private composer: EffectComposer | null = null;
  private postPass: CinematicPostPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private _dofTarget = new THREE.Vector3();
  private clock = new THREE.Clock();
  private frameId = 0;
  private destroyed = false;

  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
    crouch: false,
    aim: false,
    fire: false,
  };

  private isPointerLocked = false;
  private lastPointerLockExitTime = 0;
  private isMouseDragging = false;
  private lastMouseMoveTime = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activeLookTouchId: number | null = null;
  private lastTouchLookX = 0;
  private lastTouchLookY = 0;
  private lastTouchTimestamp = 0;

  private currentPrompt: InteractionPrompt | null = null;
  private notification: { id: number; text: string; tone: 'info' | 'success' | 'warning'; timer: number } | null = null;
  private notifSeq = 1;
  private socialPost: (SocialPost & { timer: number }) | null = null;
  private socialSeq = 1;
  private socialCooldown = 0;
  private wasBoosting = false;
  private lastWantedForSocial = 0;
  private heistState: (HeistHudState & { originX: number; originZ: number; duration: number; elapsed: number; alarmAccum: number }) | null = null;
  private heistCooldowns: Map<string, number> = new Map();
  private stuntBanner: string | null = null;
  private stuntBannerTimer = 0;
  private inMilitaryZone = false;
  private militaryAlertCooldown = 0;

  private hudAccum = 0;
  private autoSaveAccum = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private measuredFps = 60;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundPointerLockChange: () => void;
  private boundResize: () => void;
  private boundTouchStart: (e: TouchEvent) => void;
  private boundTouchMove: (e: TouchEvent) => void;
  private boundTouchEnd: (e: TouchEvent) => void;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Detect software WebGL cleanly via GPU renderer string
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.isMobileDevice = (() => {
      if (typeof window === 'undefined') return false;
      const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      return coarse || mobileUa || (hasTouch && window.innerWidth <= 1024);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    const initPr = this.isSoftwareGl
      ? 1
      : this.isMobileDevice
      ? Math.min(window.devicePixelRatio, 1.15)
      : Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(initPr);
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();

    // Subtle natural environment map for realistic car paint & architectural glass reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.52;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.world = new WorldManager(this.scene, this.textures);
    this.weather = new WeatherManager(this.scene, this.isSoftwareGl);
    this.player = new PlayerController(this.scene);
    this.cameraCtrl = new CameraController(
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight)
    );
    this.vehicles = new VehicleManager(this.scene);
    this.npcs = new NPCManager(this.scene, this.world);
    this.weapons = new WeaponManager(this.scene);
    this.police = new PoliceAI();
    this.economy = new EconomyManager();
    this.missions = new MissionManager();
    this.audio = new AudioManager();
    this.vfx = new VFXManager(this.scene);
    this.physics = new PhysicsWorld(this.scene);
    void this.physics.init(this.world);

    if (this.isSoftwareGl || this.isMobileDevice) {
      this.settings.graphicsQuality = 'medium';
    }

    // Hardware-only Single-Pass Photorealistic Post-Processing:
    // Renders the open world ONCE into a HalfFloat + hardware DepthTexture target, then runs
    // combined Depth SSAO + Distance-Gated DoF + Foreground CAS Sharpening + Filmic Grade + SMAA.
    if (!this.isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const pr = this.isMobileDevice
        ? Math.min(window.devicePixelRatio, 1.15)
        : Math.min(window.devicePixelRatio, 1.5);
      const rw = Math.max(1, Math.floor(w * pr));
      const rh = Math.max(1, Math.floor(h * pr));
      const depthTex = new THREE.DepthTexture(rw, rh, THREE.UnsignedIntType);
      depthTex.minFilter = THREE.NearestFilter;
      depthTex.magFilter = THREE.NearestFilter;

      const mainTarget = new THREE.WebGLRenderTarget(rw, rh, {
        type: THREE.HalfFloatType,
        depthBuffer: true,
        depthTexture: depthTex,
      });
      this.composer = new EffectComposer(this.renderer, mainTarget);
      // Give renderTarget2 its own DepthTexture so ping-pong passes never form a WebGL feedback loop
      const depthTex2 = new THREE.DepthTexture(rw, rh, THREE.UnsignedIntType);
      depthTex2.minFilter = THREE.NearestFilter;
      depthTex2.magFilter = THREE.NearestFilter;
      this.composer.renderTarget2.depthTexture = depthTex2;
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.cameraCtrl.camera));

      this.postPass = new CinematicPostPass(this.cameraCtrl.camera, rw, rh);
      if (this.isMobileDevice) {
        this.postPass.uniforms.uAoStrength.value = 0.34;
        this.postPass.uniforms.uDofMaxBlur.value = 0.0;
      }
      this.composer.addPass(this.postPass);

      this.composer.addPass(new OutputPass());
      this.smaaPass = new SMAAPass();
      this.smaaPass.enabled = !this.isMobileDevice;
      this.smaaPass.setSize(rw, rh);
      this.composer.addPass(this.smaaPass);
    }

    this.player.setWeaponVisual(this.weapons.equipped);

    // Load saved session automatically if present
    const existing = SaveManager.load();
    if (existing) {
      this.applySaveData(existing);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraCtrl.camera);
    }

    // Bind event listeners
    this.boundKeyDown = this.onKeyDown.bind(this);
    this.boundKeyUp = this.onKeyUp.bind(this);
    this.boundMouseMove = this.onMouseMove.bind(this);
    this.boundMouseDown = this.onMouseDown.bind(this);
    this.boundMouseUp = this.onMouseUp.bind(this);
    this.boundWheel = this.onWheel.bind(this);
    this.boundContextMenu = (e) => e.preventDefault();
    this.boundPointerLockChange = () => {
      const nowLocked = document.pointerLockElement === this.renderer.domElement;
      if (this.isPointerLocked && !nowLocked) {
        this.lastPointerLockExitTime = performance.now();
      }
      this.isPointerLocked = nowLocked;
    };
    this.boundResize = this.onResize.bind(this);
    this.boundTouchStart = this.onTouchStart.bind(this);
    this.boundTouchMove = this.onTouchMove.bind(this);
    this.boundTouchEnd = this.onTouchEnd.bind(this);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.addEventListener('wheel', this.boundWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.boundContextMenu);
    this.renderer.domElement.addEventListener('touchstart', this.boundTouchStart, { passive: false });
    window.addEventListener('touchmove', this.boundTouchMove, { passive: false });
    window.addEventListener('touchend', this.boundTouchEnd, { passive: true });
    window.addEventListener('touchcancel', this.boundTouchEnd, { passive: true });
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    window.addEventListener('resize', this.boundResize);

    // Start loop immediately so the live 3D Solana Bay skyline renders behind the start screen
    this.clock.start();
    this.emitHud();
    this.tick();
  }

  public startGame() {
    this.audio.unlock();
    this.audio.playUIClick('click');
    this.started = true;
    this.paused = false;
    this.cameraCtrl.snapTo(this.player.position);
    if (!this.isMobileDevice) {
      this.requestPointerLock();
    }
    this.pushNotification(
      this.isMobileDevice
        ? 'Welcome to Solana Bay. Drag to look, tap Enter near a car, or open iPhone Duo.'
        : 'Welcome to Solana Bay. Press E to enter vehicles, Tab or M for iPhone Duo, P to switch camera.',
      'info'
    );
    this.emitHud();
  }

  public requestPointerLock() {
    if (this.isMobileDevice || this.phoneOpen || this.paused || this.modalOpen) return;
    if (document.pointerLockElement === this.renderer.domElement) return;
    try {
      const lockPromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {
          this.lastPointerLockExitTime = performance.now();
        });
      }
    } catch {
      this.lastPointerLockExitTime = performance.now();
    }
  }

  public setPaused(val: boolean) {
    this.paused = val;
    if (val) {
      this.clearInputs();
      if (document.pointerLockElement) document.exitPointerLock();
    }
    this.emitHud();
  }

  public setModalOpen(val: boolean) {
    this.modalOpen = val;
    if (val) {
      this.clearInputs();
      if (document.pointerLockElement) document.exitPointerLock();
    }
    this.emitHud();
  }

  public setPhoneOpen(open: boolean) {
    this.phoneOpen = open;
    if (open) {
      this.input.fire = false;
      this.input.aim = false;
      if (document.pointerLockElement) document.exitPointerLock();
      if (!this.vehicles.playerVehicle) {
        this.player.activeEmote = 'phone';
      }
    } else {
      this.phoneCameraMode = 'off';
      this.phoneZoom = 1;
      if (this.player.activeEmote === 'phone') {
        this.player.activeEmote = 'none';
      }
    }
    this.emitHud();
  }

  public setPhoneCameraMode(mode: PhoneCameraMode, zoom = 1) {
    this.phoneCameraMode = mode;
    this.phoneZoom = zoom;
    if (mode === 'selfie' && !this.vehicles.playerVehicle) {
      this.player.activeEmote = 'phone';
    } else if (mode === 'off' && !this.phoneOpen && this.player.activeEmote === 'phone') {
      this.player.activeEmote = 'none';
    }
  }

  public capturePhotoDataUrl(): string {
    const usePostFx =
      Boolean(this.composer) &&
      !this.isSoftwareGl &&
      !this.settings.lowPerformanceMode &&
      this.settings.graphicsQuality !== 'low';
    if (usePostFx && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    }
    this.audio.playUIClick('click');
    return this.renderer.domElement.toDataURL('image/jpeg', 0.88);
  }

  public spawnVehicleFromPhone(specId: string, colorHex?: string): { ok: boolean; message: string } {
    if (this.insideInterior) {
      return { ok: false, message: 'Step outside onto the street to receive vehicle delivery.' };
    }
    const spec = VEHICLE_CATALOG[specId];
    if (!spec) {
      return { ok: false, message: 'Vehicle model not found.' };
    }
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const yaw = this.vehicles.playerVehicle ? this.vehicles.playerVehicle.yaw : this.player.yaw;
    this.vehicles.spawnVehicleNearPlayer(specId, px, pz, yaw, this.world, colorHex);
    this.audio.playUIClick('purchase');
    const msg = `${spec.name} delivered right beside you!`;
    this.pushNotification(msg, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: true, message: msg };
  }

  private clearInputs() {
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.sprint = false;
    this.input.jump = false;
    this.input.crouch = false;
    this.input.aim = false;
    this.input.fire = false;
    this.isMouseDragging = false;
    this.activeLookTouchId = null;
  }

  public pushNotification(text: string, tone: 'info' | 'success' | 'warning' = 'info') {
    this.notification = { id: this.notifSeq++, text, tone, timer: 2.8 };
    this.emitHud();
  }

  public pushSocialPost(handle: string, text: string, likes?: number) {
    // Retired from HUD to keep screen clean and uncluttered like GTA V
    void handle;
    void text;
    void likes;
  }

  // ---------- INPUT HANDLING ----------

  private onKeyDown(e: KeyboardEvent) {
    if (!this.started) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (code === 'Escape') {
      e.preventDefault();
      this.callbacks.onTogglePause();
      return;
    }
    if ((code === 'Tab' || code === 'KeyM' || code === 'KeyI') && !this.paused && !this.modalOpen) {
      e.preventDefault();
      this.callbacks.onTogglePhone();
      return;
    }
    if (code === 'KeyF' && this.phoneOpen && !this.paused && !this.modalOpen) {
      e.preventDefault();
      this.callbacks.onTogglePhoneFold?.();
      return;
    }
    if (code === 'KeyH' && !this.paused && !this.modalOpen) {
      this.callbacks.onToggleZen();
      return;
    }

    if (this.paused || this.modalOpen) return;

    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = true;
        break;
      case 'Space':
        e.preventDefault();
        this.input.jump = true;
        break;
      case 'KeyC':
        if (this.vehicles.playerVehicle && !this.vehicles.playerVehicle.spec.isAircraft) {
          this.cycleCameraMode();
        } else {
          this.input.crouch = true;
        }
        break;
      case 'KeyL':
        if (this.vehicles.playerVehicle?.spec.isAircraft) {
          const down = this.vehicles.toggleLandingGear();
          this.audio.playUIClick('click');
          this.pushNotification(`Landing Gear: ${down ? 'EXTENDED' : 'RETRACTED'}`, 'info');
        }
        break;
      case 'KeyP':
        this.cycleCameraMode();
        break;
      case 'KeyB':
        this.cycleRadioStation();
        break;
      case 'KeyV':
        if (!this.vehicles.playerVehicle) {
          if (this.player.triggerDodgeRoll(this.cameraCtrl.yaw)) {
            this.audio.playFootstep();
          }
        }
        break;
      case 'KeyX':
        if (this.vehicles.playerVehicle) {
          this.audio.playHorn();
          this.npcs.alertNearbyNPCs(this.player.position.x, this.player.position.z, 18);
        }
        break;
      case 'KeyG':
        if (!this.vehicles.playerVehicle) {
          this.callbacks.onToggleEmotes();
        }
        break;
      case 'KeyQ':
        if (this.vehicles.playerVehicle) {
          this.tryFireVehicleWeapon();
        } else {
          this.input.aim = true;
        }
        break;
      case 'KeyT':
        this.handleRobAttempt();
        break;
      case 'KeyK':
        this.handlePickpocketAttempt();
        break;
      case 'KeyE':
        if (this.vehicles.playerVehicle && !this.currentPrompt) {
          this.handleExitVehicle();
        } else {
          this.handleInteract();
        }
        break;
      case 'KeyF':
        this.handleExitVehicle();
        break;
      case 'KeyR':
        if (this.weapons.startReload()) {
          this.pushNotification('Reloading weapon...', 'info');
        }
        break;
      case 'KeyY':
        this.toggleCrewMode();
        break;
      case 'KeyU':
        this.regroupCrew();
        break;
      case 'Digit1':
        this.selectWeapon('unarmed');
        break;
      case 'Digit2':
        this.selectWeapon('stun_baton');
        break;
      case 'Digit3':
        this.selectWeapon('pistol');
        break;
      case 'Digit4':
        this.selectWeapon('shotgun');
        break;
      case 'Digit5':
        this.selectWeapon('smg');
        break;
      case 'Digit6':
        this.selectWeapon('rifle');
        break;
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.sprint = false;
        break;
      case 'Space':
        this.input.jump = false;
        break;
      case 'KeyC':
        this.input.crouch = false;
        break;
      case 'KeyQ':
        this.input.aim = false;
        break;
    }
  }

  private onMouseDown(e: MouseEvent) {
    if (!this.started || this.paused || this.modalOpen) return;
    // Ignore synthetic mouse events emitted by mobile browsers right after touch events
    if (performance.now() - this.lastTouchTimestamp < 650) return;
    this.audio.unlock();

    if (e.button === 0) {
      this.isMouseDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      // Request pointer lock on desktop if not locked (respecting browser exit cooldown & phone open state)
      if (
        !this.isMobileDevice &&
        !this.phoneOpen &&
        !this.isPointerLocked &&
        document.pointerLockElement !== this.renderer.domElement &&
        performance.now() - this.lastPointerLockExitTime > 1500
      ) {
        try {
          const lockPromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (lockPromise && typeof lockPromise.catch === 'function') {
            lockPromise.catch(() => {
              this.lastPointerLockExitTime = performance.now();
            });
          }
        } catch {
          this.lastPointerLockExitTime = performance.now();
        }
      }
      if (!this.phoneOpen) {
        if (this.vehicles.playerVehicle) {
          this.tryFireVehicleWeapon();
        } else if (!this.insideInterior) {
          this.input.fire = true;
        }
      }
    } else if (e.button === 2 && !this.phoneOpen) {
      this.input.aim = true;
    }
  }

  private onMouseUp(e: MouseEvent) {
    if (performance.now() - this.lastTouchTimestamp < 650) return;
    if (e.button === 0) {
      this.isMouseDragging = false;
      this.input.fire = false;
    } else if (e.button === 2) {
      this.input.aim = false;
    }
  }

  private onMouseMove(e: MouseEvent) {
    if (!this.started || this.paused || this.modalOpen) return;
    if (performance.now() - this.lastTouchTimestamp < 650) return;
    if (this.isPointerLocked) {
      this.cameraCtrl.addMouseDelta(e.movementX, e.movementY);
      this.lastMouseMoveTime = performance.now();
    } else if (this.isMouseDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.cameraCtrl.addMouseDelta(dx, dy);
      this.lastMouseMoveTime = performance.now();
    }
  }

  private onTouchStart(e: TouchEvent) {
    this.lastTouchTimestamp = performance.now();
    if (!this.started || this.paused || this.modalOpen) return;
    this.audio.unlock();
    if (this.activeLookTouchId !== null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.target === this.renderer.domElement) {
        this.activeLookTouchId = t.identifier;
        this.lastTouchLookX = t.clientX;
        this.lastTouchLookY = t.clientY;
        e.preventDefault();
        break;
      }
    }
  }

  private onTouchMove(e: TouchEvent) {
    if (this.activeLookTouchId === null) return;
    this.lastTouchTimestamp = performance.now();
    if (!this.started || this.paused || this.modalOpen) {
      this.activeLookTouchId = null;
      return;
    }
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeLookTouchId) {
        const dx = t.clientX - this.lastTouchLookX;
        const dy = t.clientY - this.lastTouchLookY;
        this.lastTouchLookX = t.clientX;
        this.lastTouchLookY = t.clientY;
        this.cameraCtrl.addMouseDelta(dx * 1.45, dy * 1.25);
        this.lastMouseMoveTime = performance.now();
        e.preventDefault();
        break;
      }
    }
  }

  private onTouchEnd(e: TouchEvent) {
    if (this.activeLookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeLookTouchId) {
        this.activeLookTouchId = null;
        break;
      }
    }
  }

  // ---------- PUBLIC MOBILE / TOUCH INPUT API ----------

  public setTouchInput(partial: Partial<InputState>) {
    if (!this.started || this.paused || this.modalOpen) return;
    this.lastTouchTimestamp = performance.now();
    this.audio.unlock();
    Object.assign(this.input, partial);
  }

  public triggerInteract() {
    if (!this.started || this.paused || this.modalOpen) return;
    this.audio.unlock();
    this.handleInteract();
  }

  public triggerSecondaryAction() {
    if (!this.started || this.paused || this.modalOpen) return;
    this.audio.unlock();
    if (this.currentPrompt?.secondaryKey === 'T') {
      this.handleRobAttempt();
    } else if (this.currentPrompt?.secondaryKey === 'K') {
      this.handlePickpocketAttempt();
    }
  }

  public triggerExitVehicle() {
    if (!this.started || this.paused || this.modalOpen) return;
    this.audio.unlock();
    this.handleExitVehicle();
  }

  public triggerReload() {
    if (!this.started || this.paused || this.modalOpen) return;
    this.audio.unlock();
    if (this.weapons.startReload()) {
      this.pushNotification('Reloading weapon...', 'info');
    }
  }

  public cycleWeapon(dir: 1 | -1 = 1) {
    if (!this.started || this.paused || this.modalOpen || this.vehicles.playerVehicle) return;
    this.audio.unlock();
    const next = this.weapons.cycleWeapon(dir);
    this.player.setWeaponVisual(next);
    this.audio.playUIClick('click');
    this.emitHud();
  }

  public triggerDodgeRoll() {
    if (!this.started || this.paused || this.modalOpen || this.vehicles.playerVehicle) return;
    this.audio.unlock();
    if (this.player.triggerDodgeRoll(this.cameraCtrl.yaw)) {
      this.audio.playFootstep();
    }
  }

  public toggleAim() {
    if (!this.started || this.paused || this.modalOpen || this.vehicles.playerVehicle) return;
    this.audio.unlock();
    this.input.aim = !this.input.aim;
    this.emitHud();
  }

  public toggleCrouch() {
    if (!this.started || this.paused || this.modalOpen || this.vehicles.playerVehicle) return;
    this.audio.unlock();
    this.input.crouch = !this.input.crouch;
    this.emitHud();
  }

  public triggerHorn() {
    if (!this.started || this.paused || this.modalOpen || !this.vehicles.playerVehicle) return;
    this.audio.unlock();
    this.audio.playHorn();
    this.npcs.alertNearbyNPCs(this.player.position.x, this.player.position.z, 18);
  }

  public toggleLandingGear() {
    if (!this.started || this.paused || this.modalOpen) return;
    if (this.vehicles.playerVehicle?.spec.isAircraft) {
      const down = this.vehicles.toggleLandingGear();
      this.audio.playUIClick('click');
      this.pushNotification(`Landing Gear: ${down ? 'EXTENDED' : 'RETRACTED'}`, 'info');
      this.emitHud();
    }
  }

  public triggerVehicleFire() {
    if (!this.started || this.paused || this.modalOpen || !this.vehicles.playerVehicle) return;
    this.audio.unlock();
    this.tryFireVehicleWeapon();
  }

  private onWheel(e: WheelEvent) {
    if (!this.started || this.paused || this.modalOpen || this.vehicles.playerVehicle) return;
    const next = this.weapons.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    this.player.setWeaponVisual(next);
    this.emitHud();
  }

  private onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const pr = this.renderer.getPixelRatio();
    this.cameraCtrl.resize(w, h);
    this.renderer.setSize(w, h);
    const rw = Math.max(1, Math.floor(w * pr));
    const rh = Math.max(1, Math.floor(h * pr));
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    if (this.postPass) {
      this.postPass.setSize(rw, rh);
    }
    if (this.smaaPass) {
      this.smaaPass.setSize(rw, rh);
    }
  }

  // ---------- INTERACTIONS & ACTIONS ----------

  public cycleRadioStation() {
    this.audio.unlock();
    this.audio.cycleRadioStation();
    this.pushNotification(`Radio tuned to ${this.audio.getStationName()}`, 'info');
    this.emitHud();
  }

  public setRadioStation(id: RadioStationId) {
    this.audio.unlock();
    this.audio.setRadioStation(id);
    this.pushNotification(`Radio tuned to ${this.audio.getStationName()}`, 'info');
    this.emitHud();
  }

  public cycleCameraMode() {
    const mode = this.cameraCtrl.cycleMode();
    const label =
      mode === 'fpv'
        ? 'First-Person View'
        : mode === 'chase'
        ? '3rd-Person Chase'
        : mode === 'hood'
        ? 'Hood Camera'
        : 'Cinematic Orbit';
    this.audio.playUIClick('click');
    this.pushNotification(`Camera: ${label}`, 'info');
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraCtrl.setMode(mode);
    const label =
      mode === 'fpv'
        ? 'First-Person View'
        : mode === 'chase'
        ? '3rd-Person Chase'
        : mode === 'hood'
        ? 'Hood Camera'
        : 'Cinematic Orbit';
    this.audio.playUIClick('click');
    this.pushNotification(`Camera: ${label}`, 'info');
    this.emitHud();
  }

  public setTimePreset(preset: 'morning' | 'noon' | 'golden' | 'overcast') {
    if (preset === 'morning') {
      this.weather.timeOfDay = 7.6;
      this.weather.weather = 'clear';
    } else if (preset === 'noon') {
      this.weather.timeOfDay = 12.6;
      this.weather.weather = 'clear';
    } else if (preset === 'golden') {
      this.weather.timeOfDay = 17.55;
      this.weather.weather = 'clear';
    } else {
      this.weather.timeOfDay = 14.2;
      this.weather.weather = 'cloudy';
    }
    this.audio.playUIClick('click');
    this.emitHud();
  }

  public teleportToDistrict(x: number, y: number, z: number, yaw: number, name: string) {
    if (this.vehicles.playerVehicle) this.handleExitVehicle();
    this.insideInterior = null;
    this.world.interiorGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.vfx.setVisible(true);
    this.physics.setVisible(true);
    const gy = Math.max(y, this.world.groundHeightAt(x, z));
    this.player.teleport(x, gy, z, yaw);
    this.cameraCtrl.yaw = yaw + Math.PI;
    this.cameraCtrl.pitch = 0.02;
    this.cameraCtrl.snapTo(this.player.position);
    // Ensure a street-ready vehicle is parked nearby if none within 24m
    if (!this.vehicles.findNearestVehicle(x, z, 24)) {
      this.vehicles.spawnVehicleNearPlayer('solaris_gt', x, z, yaw, this.world, '#334155');
    }
    this.audio.playUIClick('click');
    this.pushNotification(`Deployed to ${name}`, 'info');
    this.emitHud();
  }

  public triggerEmote(emote: EmoteId) {
    if (this.vehicles.playerVehicle) {
      this.pushNotification('Exit your vehicle to perform emotes.', 'warning');
      return;
    }
    this.player.setEmote(emote);
    this.audio.playUIClick('click');
    if (emote === 'dance' && this.socialCooldown <= 0) {
      this.pushSocialPost('@solana_nightlife', 'Someone just took over the floor with unreal moves! #SolanaBay', 842);
    } else if (emote === 'phone' && this.socialCooldown <= 0) {
      this.pushSocialPost('@vice_vibes', 'Checking Solana Snap live from the boulevard — golden hour hits different.', 415);
    }
    this.emitHud();
  }

  public selectWeapon(id: WeaponId) {
    if (this.weapons.equip(id)) {
      this.player.setWeaponVisual(id);
      this.audio.playUIClick('click');
      this.emitHud();
    }
  }

  private handleExitVehicle() {
    if (!this.vehicles.playerVehicle) return;
    const exitPos = this.vehicles.exitVehicle();
    if (exitPos) {
      const ground = this.world.groundHeightAt(exitPos.x, exitPos.z);
      this.player.teleport(exitPos.x, Math.max(ground, exitPos.y), exitPos.z);
      this.player.setVisible(true);
      if (this.npcs.crewMode === 'follow') {
        const farCrew = this.npcs.npcs.some(
          (n) => n.isCrewTeammate && Math.hypot(n.x - exitPos.x, n.z - exitPos.z) > 30
        );
        if (farCrew) {
          this.npcs.regroupCrew(exitPos.x, exitPos.z, this.player.yaw, this.world);
        }
      }
      this.audio.playUIClick('door');
      this.emitHud();
    }
  }

  public getCrewMode(): 'follow' | 'hold' {
    return this.npcs.crewMode;
  }

  public toggleCrewMode(): 'follow' | 'hold' {
    const mode = this.npcs.toggleCrewMode();
    this.audio.playUIClick('click');
    this.pushNotification(
      mode === 'follow'
        ? `Gangster Crew (${this.npcs.getCrewCount()}): Rolling with you in formation!`
        : `Gangster Crew (${this.npcs.getCrewCount()}): Holding ground & guarding the block.`,
      'success'
    );
    return mode;
  }

  public regroupCrew() {
    if (this.insideInterior) {
      this.pushNotification('Step outside to rally your Gangster Crew.', 'warning');
      return;
    }
    this.npcs.regroupCrew(this.player.position.x, this.player.position.z, this.player.yaw, this.world);
    this.audio.playUIClick('mission');
    this.pushNotification(`Gangster Crew (${this.npcs.getCrewCount()}) rallied right beside you!`, 'success');
  }

  private tryFireVehicleWeapon() {
    const v = this.vehicles.playerVehicle;
    if (!v || v.cannonCooldown > 0) return;
    const isTank = v.spec.category === 'tank';
    const isArmedAir = v.spec.id === 'valkyrie_jet' || v.spec.id === 'patrol_heli';
    if (!isTank && !isArmedAir) return;

    v.cannonCooldown = isTank ? 1.15 : 0.32;
    this.audio.playCannonFire();

    // Aim along camera yaw for Tank, or aircraft nose direction for Jet/Heli
    const fireYaw = isTank ? this.cameraCtrl.yaw + Math.PI : v.yaw;
    const dirX = Math.sin(fireYaw);
    const dirZ = Math.cos(fireYaw);
    const dirY = isTank ? -0.04 : -Math.sin(v.pitch) - 0.12;
    const dist = isTank ? 42 : 68;

    const hitX = v.x + dirX * dist;
    const hitZ = v.z + dirZ * dist;
    const hitY = Math.max(this.world.groundHeightAt(hitX, hitZ), v.y + dirY * dist);

    this.vfx.spawnExplosion(hitX, hitY, hitZ);
    this.audio.playExplosion();
    this.physics.applyExplosionImpulse(hitX, hitY, hitZ, 16, 34);

    // Damage nearby vehicles & NPCs in blast radius
    for (const other of this.vehicles.vehicles) {
      if (other === v) continue;
      if (Math.hypot(other.x - hitX, other.z - hitZ) < 12) {
        other.health = Math.max(0, other.health - 95);
        other.speed *= 0.2;
      }
    }
    for (const npc of this.npcs.npcs) {
      if (npc.stunnedTimer > 0) continue;
      if (Math.hypot(npc.x - hitX, npc.z - hitZ) < 11) {
        const neutralized = this.npcs.damageNPC(npc, 120, false);
        if (npc.isMissionHostile && neutralized) {
          this.missions.notifyHostileNeutralized(
            (msg) => this.pushNotification(msg, 'info'),
            (def) => {
              this.economy.addReward(def.reward, `Mission Complete: ${def.title}`);
              this.audio.playUIClick('mission');
              this.pushNotification(`Mission Complete: ${def.title} (+$${def.reward.toLocaleString()})`, 'success');
              this.saveGame();
              this.callbacks.onStateMutated();
            }
          );
        }
      }
    }
    this.npcs.alertNearbyNPCs(hitX, hitZ, 45);
    this.police.reportIncident(isTank ? 40 : 28, (msg) => this.pushNotification(msg, 'warning'));
  }

  private handlePickpocketAttempt() {
    if (this.vehicles.playerVehicle || this.insideInterior) return;
    const res = this.npcs.pickpocketNearestNPC(this.player.position.x, this.player.position.z, 3.6);
    if (!res) {
      this.pushNotification('Move closer to a pedestrian to pickpocket [K].', 'info');
      return;
    }
    this.economy.addDirtyLoot(res.cash);
    this.audio.playCashSteal();
    this.pushNotification(`Pickpocketed $${res.cash} from ${res.npc.name}! Fence at Bayside Pawn.`, 'success');
    this.police.reportIncident(14, (msg) => this.pushNotification(msg, 'warning'));
    this.callbacks.onStateMutated();
    this.emitHud();
  }

  private handleRobAttempt() {
    if (this.vehicles.playerVehicle || this.heistState) return;
    const px = this.player.position.x;
    const pz = this.player.position.z;

    // Check interior counter or outdoor robbable shop marker
    let shopId = '';
    let shopName = '';
    let maxLoot = 1800;

    if (this.insideInterior) {
      const cfg = this.world.interiors.get(this.insideInterior);
      if (cfg && (cfg.shopType === 'bank' || cfg.shopType === 'convenience' || cfg.shopType === 'jewelry' || cfg.shopType === 'clothing' || cfg.shopType === 'electronics')) {
        if (Math.hypot(px - cfg.counterPos.x, pz - cfg.counterPos.z) < 5) {
          shopId = cfg.id;
          shopName = cfg.name;
          maxLoot = cfg.shopType === 'bank' ? 8500 : cfg.shopType === 'jewelry' ? 4800 : 1800;
        }
      }
    } else {
      for (const m of this.world.markers) {
        if (m.robbable && Math.hypot(px - m.x, pz - m.z) < 6.0) {
          shopId = m.id;
          shopName = m.name;
          maxLoot = m.maxRobLoot ?? 1800;
          break;
        }
      }
    }

    if (!shopId) return;
    const cooldown = this.heistCooldowns.get(shopId) ?? 0;
    if (cooldown > 0) {
      this.pushNotification(`${shopName} vault is locked down (${Math.ceil(cooldown)}s remaining).`, 'warning');
      return;
    }

    const dur = maxLoot >= 5000 ? 7.5 : 5.0;
    this.heistState = {
      active: true,
      shopName,
      progress: 0,
      lootValue: maxLoot,
      timeLeft: dur,
      originX: px,
      originZ: pz,
      duration: dur,
      elapsed: 0,
      alarmAccum: 0,
    };
    this.heistCooldowns.set(shopId, 90);
    this.audio.playHeistAlarm();
    this.police.reportIncident(maxLoot >= 5000 ? 60 : 34, (msg) => this.pushNotification(msg, 'warning'));
    this.pushNotification(`ALARM TRIGGERED at ${shopName}! Hold position to crack the loot.`, 'warning');
    this.emitHud();
  }

  private handleInteract() {
    if (!this.currentPrompt) return;
    const p = this.currentPrompt;
    this.audio.unlock();

    if (p.actionType === 'enter_vehicle') {
      const v = this.vehicles.vehicles.find((veh) => veh.id === p.targetId);
      if (v) {
        const wasTraffic = v.isTraffic;
        const wasPoliceOrMil = v.isPolice || v.isMilitary;
        if (wasTraffic) {
          this.npcs.ejectDriverNear(v.x, v.z, v.yaw);
        }
        this.vehicles.enterVehicle(v);
        this.player.setVisible(false);
        this.audio.playUIClick('door');
        const hint = v.spec.isAircraft
          ? 'W/S Throttle · Space/C Pitch · A/D Roll · L Gear · F Exit'
          : v.spec.category === 'tank'
          ? 'Left Click / Q Fire Cannon · WASD Drive · F Exit'
          : 'Press F to exit · Space Drift · Shift Nitro';
        this.pushNotification(`${wasTraffic ? 'Hijacked' : 'Entered'} ${v.spec.name}! ${hint}`, 'info');
        if (wasPoliceOrMil) {
          this.police.reportIncident(v.isMilitary ? 65 : 38, (msg) => this.pushNotification(msg, 'warning'));
        } else if (wasTraffic) {
          this.police.reportIncident(22, (msg) => this.pushNotification(msg, 'warning'));
        }
      }
      return;
    }

    if (p.actionType === 'enter_interior') {
      const id = p.targetId as InteriorId;
      const cfg = this.world.interiors.get(id);
      if (cfg) {
        if (this.vehicles.playerVehicle) {
          this.handleExitVehicle();
        }
        this.insideInterior = id;
        this.world.worldGroup.visible = false;
        this.world.interiorGroup.visible = true;
        this.vfx.setVisible(false);
        this.physics.setVisible(false);
        this.player.teleport(cfg.spawnPos.x, cfg.spawnPos.y, cfg.spawnPos.z, Math.PI);
        this.cameraCtrl.snapTo(this.player.position);
        this.audio.playUIClick('door');
        this.pushNotification(`Entered ${cfg.name}.`, 'info');
        if (id === 'nightclub') {
          this.audio.setRadioStation('bay_bass');
          this.pushSocialPost('@club_mirage_vip', 'VIP guest just walked onto the Club Mirage dance floor! #SolanaNightlife', 1320);
        }
        this.emitHud();
      }
      return;
    }

    if (p.actionType === 'exit_interior' && this.insideInterior) {
      const cfg = this.world.interiors.get(this.insideInterior);
      this.insideInterior = null;
      this.world.interiorGroup.visible = false;
      this.world.worldGroup.visible = true;
      this.vfx.setVisible(true);
      this.physics.setVisible(true);
      if (cfg) {
        this.player.teleport(cfg.returnPos.x, cfg.returnPos.y, cfg.returnPos.z, 0);
        this.cameraCtrl.snapTo(this.player.position);
      }
      this.audio.playUIClick('door');
      this.emitHud();
      return;
    }

    if (p.actionType === 'rest_apartment') {
      this.player.health = this.player.maxHealth;
      this.player.stamina = this.player.maxStamina;
      this.player.hunger = this.player.maxHunger;
      this.saveGame();
      this.audio.playUIClick('purchase');
      this.pushNotification('Rested at Vista Apartment 4B — Vitality restored & progress saved.', 'success');
      return;
    }

    if (p.actionType === 'rest_safehouse') {
      this.audio.playUIClick('click');
      this.callbacks.onOpenShop('safehouse', 'Paloma Bluff Safehouse Villa');
      return;
    }

    if (p.actionType === 'open_hangar') {
      this.audio.playUIClick('click');
      this.callbacks.onOpenShop('hangar', 'Paloma Bluff Private Coastal Hangar');
      return;
    }

    if (p.actionType === 'open_shop' || p.actionType === 'open_bank' || p.actionType === 'open_atm') {
      // Special interior counters (Hospital & Police Precinct)
      if (p.targetId === 'hospital_heal') {
        if (this.economy.spend(100, 'Solana General Medical Care')) {
          this.player.health = this.player.maxHealth;
          this.player.hunger = Math.max(this.player.hunger, 80);
          this.audio.playUIClick('purchase');
          this.pushNotification('Full medical care completed — Health restored to 100%.', 'success');
          this.callbacks.onStateMutated();
        } else {
          this.pushNotification('Need $100 for hospital care.', 'warning');
        }
        return;
      }
      if (p.targetId === 'police_clear') {
        if (this.police.wantedLevel === 0) {
          this.pushNotification('Your SBPD record is completely clean.', 'info');
          return;
        }
        const fine = this.police.wantedLevel * 250;
        if (this.economy.spend(fine, 'SBPD Citation Settlement')) {
          this.police.clearWanted(this.vehicles);
          this.audio.playUIClick('purchase');
          this.pushNotification(`Paid $${fine} citation — Wanted level cleared.`, 'success');
          this.callbacks.onStateMutated();
        } else {
          this.pushNotification(`Need $${fine} to settle your citation.`, 'warning');
        }
        return;
      }

      const [shopType, title] = p.targetId.split('|') as [ShopType, string];
      this.audio.playUIClick('click');
      this.callbacks.onOpenShop(shopType, title || 'Solana Commerce');
      return;
    }

    if (p.actionType === 'talk_npc') {
      const npc = this.npcs.npcs.find((n) => n.id === p.targetId);
      if (npc) {
        this.audio.playUIClick('click');
        this.callbacks.onOpenDialogue(this.npcs.buildDialogue(npc));
      }
    }
  }

  private computePrompt(): InteractionPrompt | null {
    const px = this.player.position.x;
    const pz = this.player.position.z;

    if (this.insideInterior) {
      const cfg = this.world.interiors.get(this.insideInterior)!;
      if (Math.hypot(px - cfg.exitDoorPos.x, pz - cfg.exitDoorPos.z) < 2.8) {
        return {
          key: 'E',
          label: `Exit ${cfg.name}`,
          actionType: 'exit_interior',
          targetId: cfg.id,
        };
      }
      if (Math.hypot(px - cfg.counterPos.x, pz - cfg.counterPos.z) < 3.4) {
        if (cfg.id === 'apartment') {
          return { key: 'E', label: cfg.counterActionLabel, actionType: 'rest_apartment', targetId: 'apt' };
        }
        if (cfg.id === 'safehouse') {
          return { key: 'E', label: cfg.counterActionLabel, actionType: 'rest_safehouse', targetId: 'safehouse' };
        }
        if (cfg.id === 'hospital') {
          return { key: 'E', label: cfg.counterActionLabel, actionType: 'open_shop', targetId: 'hospital_heal' };
        }
        if (cfg.id === 'police') {
          return { key: 'E', label: cfg.counterActionLabel, actionType: 'open_shop', targetId: 'police_clear' };
        }
        if (cfg.shopType) {
          const canRob =
            cfg.shopType === 'bank' ||
            cfg.shopType === 'convenience' ||
            cfg.shopType === 'jewelry' ||
            cfg.shopType === 'clothing' ||
            cfg.shopType === 'electronics';
          return {
            key: 'E',
            label: cfg.counterActionLabel,
            secondaryKey: canRob ? 'T' : undefined,
            secondaryLabel: canRob ? 'Rob Counter / Vault' : undefined,
            actionType: cfg.shopType === 'bank' ? 'open_bank' : 'open_shop',
            targetId: `${cfg.shopType}|${cfg.name}`,
          };
        }
      }
      return null;
    }

    // If inside vehicle, check Apex Customs Garage or Safehouse Private Garage
    if (this.vehicles.playerVehicle) {
      const v = this.vehicles.playerVehicle;
      if (Math.hypot(v.x - -196, v.z - 104) < 10 || Math.hypot(v.x - 214, v.z - -236) < 10) {
        return {
          key: 'E',
          label: 'Open Custom Garage (Repair & Customize)',
          actionType: 'open_shop',
          targetId: 'garage|Custom Garage & Tuning',
        };
      }
      return null;
    }

    // 1. Check markers (Enterable interiors, Dealership, Hangar, Pawn, Aviation Charter, ATMs)
    for (const m of this.world.markers) {
      const dist = Math.hypot(px - m.x, pz - m.z);
      if (dist < 4.6) {
        if (m.interiorId) {
          return {
            key: 'E',
            label: `Enter ${m.name}`,
            secondaryKey: m.robbable ? 'T' : undefined,
            secondaryLabel: m.robbable ? 'Rob Store' : undefined,
            actionType: 'enter_interior',
            targetId: m.interiorId,
          };
        }
        if (m.shopType === 'hangar') {
          return {
            key: 'E',
            label: `Open ${m.name}`,
            actionType: 'open_hangar',
            targetId: 'hangar|Paloma Bluff Private Coastal Hangar',
          };
        }
        if (m.shopType === 'atm') {
          return {
            key: 'E',
            label: `Use ${m.name}`,
            actionType: 'open_atm',
            targetId: `atm|${m.name}`,
          };
        }
        if (m.shopType) {
          return {
            key: 'E',
            label: `Open ${m.name}`,
            secondaryKey: m.robbable ? 'T' : undefined,
            secondaryLabel: m.robbable ? 'Rob Register' : undefined,
            actionType: 'open_shop',
            targetId: `${m.shopType}|${m.name}`,
          };
        }
      }
    }

    // 2. Check nearest vehicle (parked or moving traffic!)
    const nearVeh = this.vehicles.findNearestVehicle(px, pz, 4.9);
    if (nearVeh) {
      const verb = nearVeh.isTraffic ? 'Hijack' : nearVeh.spec.isAircraft ? 'Pilot' : 'Enter';
      return {
        key: 'E',
        label: `${verb} ${nearVeh.spec.name}`,
        actionType: 'enter_vehicle',
        targetId: nearVeh.id,
      };
    }

    // 3. Check nearest NPC to talk or pickpocket
    const nearNpc = this.npcs.findNearestTalkableNPC(px, pz, 3.8);
    if (nearNpc) {
      return {
        key: 'E',
        label: `Talk to ${nearNpc.name} (${nearNpc.category.replace('_', ' ')})`,
        secondaryKey: 'K',
        secondaryLabel: 'Pickpocket',
        actionType: 'talk_npc',
        targetId: nearNpc.id,
      };
    }

    return null;
  }

  // ---------- PUBLIC ACTIONS FOR UI MODALS ----------

  public buyOrEquipOutfit(outfitId: string): { ok: boolean; message: string } {
    const res = this.economy.buyOutfit(outfitId);
    if (res.ok) {
      this.player.setOutfit(outfitId);
      this.audio.playUIClick('purchase');
      this.pushNotification(res.message, 'success');
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return res;
  }

  public buyVehicle(specId: string, colorHex: string): { ok: boolean; message: string } {
    const res = this.economy.buyVehicle(specId, colorHex);
    if (res.ok && res.owned) {
      // Deliver right in front of dealership or player
      const sx = this.insideInterior ? 32 : this.player.position.x;
      const sz = this.insideInterior ? -98 : this.player.position.z;
      this.vehicles.spawnOrSummonOwnedVehicle(res.owned, sx, sz, 0);
      this.audio.playUIClick('purchase');
      this.pushNotification(res.message, 'success');
      if (res.owned && (VEHICLE_CATALOG[specId]?.price ?? 0) >= 24000) {
        this.pushSocialPost(
          '@solana_motors',
          `Fresh ${VEHICLE_CATALOG[specId]?.name} just rolled off the Solana Premier showroom floor!`,
          1940
        );
      }
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return res;
  }

  public summonOwnedVehicle(uid: string): boolean {
    if (this.insideInterior) {
      this.pushNotification('Exit the building before summoning a vehicle.', 'warning');
      return false;
    }
    const owned = this.economy.ownedVehicles.find((v) => v.uid === uid);
    if (!owned) return false;
    this.economy.activeOwnedVehicleUid = owned.uid;
    this.vehicles.spawnOrSummonOwnedVehicle(owned, this.player.position.x, this.player.position.z, this.player.yaw);
    const spec = VEHICLE_CATALOG[owned.specId];
    this.audio.playUIClick('purchase');
    this.pushNotification(`${spec?.name || 'Vehicle'} delivered right beside you!`, 'success');
    this.callbacks.onStateMutated();
    return true;
  }

  public buyShopItem(itemId: string): { ok: boolean; message: string } {
    const res = this.economy.buyShopItem(itemId);
    if (res.ok && res.item) {
      if (res.item.shop === 'restaurant' || res.item.shop === 'coffee' || res.item.shop === 'nightclub') {
        this.player.feed(res.item.hungerRestore || 0, res.item.healthRestore || 0, res.item.staminaRestore || 0);
        this.pushNotification(`Enjoyed ${res.item.name} — Vitality & Stamina refreshed!`, 'success');
      } else {
        this.pushNotification(`${res.item.name} added to Inventory (TAB).`, 'success');
      }
      this.audio.playUIClick('purchase');
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return res;
  }

  public buyBarberStyle(partial: Partial<PlayerAppearance>, cost: number, label: string): { ok: boolean; message: string } {
    if (cost > 0 && !this.economy.spend(cost, `Solana Cuts: ${label}`)) {
      const msg = `Need $${cost} for ${label}.`;
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    this.player.updateAppearance(partial);
    this.audio.playUIClick('purchase');
    const msg = `Applied ${label} at Solana Cuts!`;
    this.pushNotification(msg, 'success');
    this.saveGame();
    this.callbacks.onStateMutated();
    return { ok: true, message: msg };
  }

  public buyJewelry(partial: Partial<PlayerAppearance>, cost: number, label: string): { ok: boolean; message: string } {
    if (cost > 0 && !this.economy.spend(cost, `Aurelia Jewelers: ${label}`)) {
      const msg = `Insufficient funds ($${cost.toLocaleString()} required).`;
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    this.player.updateAppearance(partial);
    this.audio.playUIClick('purchase');
    const msg = `Equipped ${label} from Aurelia Jewelers!`;
    this.pushNotification(msg, 'success');
    if (cost >= 1500) {
      this.pushSocialPost('@aurelia_solana', `Spotted rocking bespoke ${label} down Downtown Strip.`, 1120);
    }
    this.saveGame();
    this.callbacks.onStateMutated();
    return { ok: true, message: msg };
  }

  public trainAtGym(kind: 'strength' | 'cardio' | 'sprint'): { ok: boolean; message: string } {
    const cost = 150;
    if (kind === 'strength' && this.player.stats.maxHealthBonus >= 50) {
      return { ok: false, message: 'Strength already at peak (+50 Max Health).' };
    }
    if (kind === 'cardio' && this.player.stats.maxStaminaBonus >= 75) {
      return { ok: false, message: 'Cardio endurance already at peak (+75 Max Stamina).' };
    }
    if (kind === 'sprint' && this.player.stats.sprintBonus >= 2.4) {
      return { ok: false, message: 'Sprint speed already at peak (+2.4 m/s).' };
    }
    if (!this.economy.spend(cost, `Iron Coast Gym: ${kind} training`)) {
      const msg = `Need $${cost} for a training pass.`;
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    const nextStats = { ...this.player.stats, gymSessions: this.player.stats.gymSessions + 1 };
    let label = '';
    if (kind === 'strength') {
      nextStats.maxHealthBonus = Math.min(50, nextStats.maxHealthBonus + 10);
      label = '+10 Max Health';
    } else if (kind === 'cardio') {
      nextStats.maxStaminaBonus = Math.min(75, nextStats.maxStaminaBonus + 15);
      label = '+15 Max Stamina';
    } else {
      nextStats.sprintBonus = Math.min(2.4, Number((nextStats.sprintBonus + 0.6).toFixed(1)));
      label = '+0.6 Sprint Speed';
    }
    this.player.applyStats(nextStats);
    this.player.health = this.player.maxHealth;
    this.player.stamina = this.player.maxStamina;
    this.player.activeEmote = 'flex';
    this.audio.playUIClick('purchase');
    const msg = `Workout complete! Permanent ${label} gained.`;
    this.pushNotification(msg, 'success');
    this.pushSocialPost('@iron_coast_gym', `Another monster beachside training set completed (${label})! #GoldenCoast`, 690);
    this.saveGame();
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: true, message: msg };
  }

  public buyProperty(propId: string): { ok: boolean; message: string } {
    const res = this.economy.buyProperty(propId);
    if (res.ok) {
      const spec = PROPERTIES_CATALOG.find((p) => p.id === propId);
      this.audio.playUIClick('mission');
      this.pushNotification(res.message, 'success');
      if (spec) {
        this.pushSocialPost('@solana_realty', `SOLD! ${spec.name} just closed in ${spec.district}.`, 2450);
      }
      this.saveGame();
      this.callbacks.onStateMutated();
      this.emitHud();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return res;
  }

  public collectPropertyIncome(): { ok: boolean; message: string } {
    const amt = this.economy.collectPropertyIncome();
    if (amt <= 0) {
      return { ok: false, message: 'No property dividends accrued yet.' };
    }
    this.audio.playUIClick('purchase');
    const msg = `Deposited $${amt.toLocaleString()} in real estate dividends to your Bank!`;
    this.pushNotification(msg, 'success');
    this.saveGame();
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: true, message: msg };
  }

  public fastTravelToProperty(propId: string): boolean {
    const spec = PROPERTIES_CATALOG.find((p) => p.id === propId);
    if (!spec || !this.economy.ownedProperties.includes(propId)) return false;
    if (this.vehicles.playerVehicle) this.handleExitVehicle();
    this.insideInterior = null;
    this.world.interiorGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.vfx.setVisible(true);
    this.physics.setVisible(true);
    const gy = this.world.groundHeightAt(spec.x, spec.z);
    this.player.teleport(spec.x, gy, spec.z, 0);
    this.cameraCtrl.snapTo(this.player.position);
    this.audio.playUIClick('door');
    this.pushNotification(`Arrived at ${spec.name}.`, 'success');
    this.emitHud();
    return true;
  }

  public fenceDirtyLoot(): { ok: boolean; message: string } {
    const res = this.economy.fenceDirtyLoot();
    if (res.ok) {
      this.audio.playCashSteal();
      this.pushNotification(res.message, 'success');
      this.saveGame();
      this.callbacks.onStateMutated();
      this.emitHud();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return { ok: res.ok, message: res.message };
  }

  public buyOrLaunchAircraft(specId: string, spawnAtSafehouse: boolean): { ok: boolean; message: string } {
    const owned = this.economy.ownedAircraft.includes(specId);
    let msg = '';
    if (!owned) {
      const res = this.economy.buyAircraft(specId);
      if (!res.ok) {
        this.pushNotification(res.message, 'warning');
        return res;
      }
      msg = res.message;
    } else {
      const spec = VEHICLE_CATALOG[specId];
      msg = `${spec?.name || specId} prepped on the runway!`;
    }

    if (spawnAtSafehouse) {
      this.vehicles.summonAircraft(specId, 280, 2.2, -260, Math.PI);
    } else {
      this.vehicles.summonAircraft(specId, -22, 0, 355, Math.PI / 2);
    }
    this.audio.playUIClick('purchase');
    this.pushNotification(msg, 'success');
    this.saveGame();
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: true, message: msg };
  }

  public safehouseRestAndSave(): string {
    this.player.health = this.player.maxHealth;
    this.player.stamina = this.player.maxStamina;
    this.player.hunger = this.player.maxHunger;
    this.saveGame();
    this.audio.playUIClick('purchase');
    const msg = 'Rested at Paloma Bluff Safehouse Villa — Full Vitality & Progress Saved.';
    this.pushNotification(msg, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return msg;
  }

  public useInventoryItem(itemId: string): boolean {
    const item = this.economy.consumeInventoryItem(itemId);
    if (!item) return false;
    this.player.feed(item.hungerRestore || 0, item.healthRestore || 0, item.staminaRestore || 0);
    this.audio.playUIClick('purchase');
    this.pushNotification(`Used ${item.name}.`, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return true;
  }

  public buyWeaponOrAmmo(weaponId: WeaponId): { ok: boolean; message: string } {
    const res = this.economy.buyWeaponOrAmmo(weaponId, this.weapons);
    if (res.ok) {
      this.player.setWeaponVisual(this.weapons.equipped);
      this.audio.playUIClick('purchase');
      this.pushNotification(res.message, 'success');
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return res;
  }

  public garageService(
    action: 'repair' | 'paint' | 'engine' | 'handling' | 'armor' | 'nitro' | 'underglow' | 'rims',
    value?: string | null
  ): { ok: boolean; message: string } {
    const prices = {
      repair: 250,
      paint: 400,
      engine: 1500,
      handling: 1200,
      armor: 1400,
      nitro: 2200,
      underglow: 650,
      rims: 500,
    };
    const cost = action === 'underglow' && !value ? 0 : prices[action];
    const nearX = this.insideInterior ? -180 : this.player.position.x;
    const nearZ = this.insideInterior ? 104 : this.player.position.z;

    if (cost > 0 && !this.economy.spend(cost, `Apex Customs: ${action}`)) {
      this.pushNotification(`Insufficient funds ($${cost} needed).`, 'warning');
      return { ok: false, message: 'Insufficient funds.' };
    }

    const updated = this.vehicles.applyCustomizationToActiveOrNearest(
      {
        colorHex: action === 'paint' ? value || '#f97316' : null,
        repair: action === 'repair',
        upgrade:
          action === 'engine' || action === 'handling' || action === 'armor' || action === 'nitro'
            ? action
            : undefined,
        underglowHex: action === 'underglow' ? value ?? null : undefined,
        rimColor: action === 'rims' ? value || '#fbbf24' : undefined,
      },
      nearX,
      nearZ
    );

    if (updated && updated.ownedUid) {
      const owned = this.economy.ownedVehicles.find((o) => o.uid === updated.ownedUid);
      if (owned) {
        if (action === 'paint' && value) owned.colorHex = value;
        if (action === 'underglow') owned.underglowHex = value ?? null;
        if (action === 'rims' && value) owned.rimColor = value;
        if (action === 'nitro') owned.nitroInstalled = true;
        owned.engineLevel = updated.engineLevel;
        owned.handlingLevel = updated.handlingLevel;
        owned.armorLevel = updated.armorLevel;
      }
    }

    this.audio.playUIClick('purchase');
    const msg = updated
      ? `Apex Customs ${action} applied to ${updated.spec.name}!`
      : `Service voucher applied to your active garage vehicle.`;
    this.pushNotification(msg, 'success');
    this.saveGame();
    this.callbacks.onStateMutated();
    return { ok: true, message: msg };
  }

  public bankDeposit(amount: number): boolean {
    const ok = this.economy.deposit(amount);
    if (ok) {
      this.audio.playUIClick('purchase');
      this.pushNotification(`Deposited $${amount.toLocaleString()} into Solana National Bank.`, 'success');
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification('Not enough cash in wallet.', 'warning');
    }
    return ok;
  }

  public bankWithdraw(amount: number): boolean {
    const ok = this.economy.withdraw(amount);
    if (ok) {
      this.audio.playUIClick('purchase');
      this.pushNotification(`Withdrew $${amount.toLocaleString()} to wallet.`, 'success');
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification('Insufficient bank balance.', 'warning');
    }
    return ok;
  }

  public startMission(id: string) {
    if (this.missions.startMission(id)) {
      if (id === 'story_04_harbor') {
        this.npcs.resetHostiles();
      }
      const def = this.missions.getActiveMissionDef();
      this.audio.playUIClick('mission');
      this.pushNotification(`Mission Active: ${def?.title || id}`, 'info');
      this.callbacks.onStateMutated();
      this.emitHud();
    }
  }

  public abandonMission() {
    this.missions.abandonActiveMission();
    this.world.setMissionBeacon(null);
    this.pushNotification('Active mission paused.', 'info');
    this.callbacks.onStateMutated();
    this.emitHud();
  }

  public setWaypoint(x: number, z: number, label: string) {
    this.customWaypoint = { x, z, label };
    this.world.setWaypointBeacon({ x, z });
    this.audio.playUIClick('click');
    this.pushNotification(`GPS Waypoint set: ${label}`, 'info');
    this.emitHud();
  }

  public clearWaypoint() {
    this.customWaypoint = null;
    this.world.setWaypointBeacon(null);
    this.emitHud();
  }

  public setWeather(w: WeatherType) {
    this.weather.weather = w;
    this.emitHud();
  }

  public setTimeOfDay(hour: number) {
    this.weather.timeOfDay = ((hour % 24) + 24) % 24;
    this.emitHud();
  }

  public applySettings(next: Partial<GameSettings>) {
    this.settings = {
      ...this.settings,
      ...next,
      audio: next.audio ? { ...next.audio } : this.settings.audio,
    };
    this.audio.applySettings(this.settings.audio);
    this.cameraCtrl.sensitivity = this.settings.mouseSensitivity;
    this.weather.timeScale = this.settings.timeScale;

    const effectiveQuality: GraphicsQuality = this.settings.lowPerformanceMode
      ? 'low'
      : this.settings.graphicsQuality;
    this.weather.setShadowQuality(effectiveQuality, this.isSoftwareGl);

    if (!this.isSoftwareGl) {
      const pr =
        effectiveQuality === 'low' || effectiveQuality === 'medium'
          ? 1
          : effectiveQuality === 'high'
          ? Math.min(window.devicePixelRatio, 1.25)
          : Math.min(window.devicePixelRatio, 1.5);
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const rw = Math.max(1, Math.floor(w * pr));
      const rh = Math.max(1, Math.floor(h * pr));
      this.renderer.setPixelRatio(pr);
      this.renderer.shadowMap.enabled = effectiveQuality !== 'low';
      if (this.composer) {
        this.composer.setPixelRatio(pr);
        this.composer.setSize(w, h);
      }
      if (this.postPass) {
        this.postPass.setSize(rw, rh);
        this.postPass.uniforms.uAoStrength.value =
          effectiveQuality === 'ultra' ? 0.54 : effectiveQuality === 'high' ? 0.44 : effectiveQuality === 'medium' ? 0.34 : 0.0;
        this.postPass.uniforms.uDofMaxBlur.value =
          effectiveQuality === 'ultra' ? 2.4 : effectiveQuality === 'high' ? 1.8 : 0.0;
      }
      if (this.smaaPass) {
        this.smaaPass.enabled = effectiveQuality === 'ultra' || effectiveQuality === 'high';
        this.smaaPass.setSize(rw, rh);
      }
    }
    this.saveGame();
    this.callbacks.onStateMutated();
  }

  // ---------- SAVE / LOAD ----------

  public buildSaveData(): SaveData {
    const pos = this.insideInterior
      ? this.world.interiors.get(this.insideInterior)?.returnPos || this.player.position
      : this.vehicles.playerVehicle
      ? new THREE.Vector3(this.vehicles.playerVehicle.x, this.vehicles.playerVehicle.y, this.vehicles.playerVehicle.z)
      : this.player.position;

    return {
      version: 1,
      savedAt: new Date().toISOString(),
      playerPos: { x: pos.x, y: pos.y, z: pos.z, yaw: this.player.yaw },
      health: this.player.health,
      stamina: this.player.stamina,
      hunger: this.player.hunger,
      wallet: this.economy.wallet,
      bankBalance: this.economy.bankBalance,
      dirtyLoot: this.economy.dirtyLoot,
      transactions: this.economy.transactions,
      currentOutfitId: this.player.currentOutfitId,
      ownedOutfits: this.economy.ownedOutfits,
      ownedVehicles: this.economy.ownedVehicles,
      ownedAircraft: this.economy.ownedAircraft,
      activeOwnedVehicleUid: this.economy.activeOwnedVehicleUid,
      weapons: this.weapons.slots,
      equippedWeapon: this.weapons.equipped,
      inventory: this.economy.inventory,
      missions: this.missions.states,
      activeMissionId: this.missions.activeMissionId,
      discoveredDistricts: Array.from(this.discoveredDistricts),
      timeOfDay: this.weather.timeOfDay,
      weather: this.weather.weather,
      settings: this.settings,
      appearance: this.player.appearance,
      stats: this.player.stats,
      ownedProperties: this.economy.ownedProperties,
      safehouseUpgrades: this.economy.safehouseUpgrades,
      radioStation: this.audio.currentStation,
    };
  }

  public saveGame(showToast = false): boolean {
    const ok = SaveManager.save(this.buildSaveData());
    if (showToast) {
      this.pushNotification(ok ? 'Game saved to browser storage.' : 'Save failed.', ok ? 'success' : 'warning');
    }
    return ok;
  }

  public loadGame(showToast = false): boolean {
    const data = SaveManager.load();
    if (!data) {
      if (showToast) this.pushNotification('No saved session found.', 'warning');
      return false;
    }
    this.applySaveData(data);
    if (showToast) this.pushNotification('Loaded previous Solana Bay session.', 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return true;
  }

  public resetSave() {
    SaveManager.clear();
    this.police.clearWanted(this.vehicles);
    if (this.vehicles.playerVehicle) this.handleExitVehicle();
    this.insideInterior = null;
    this.world.interiorGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.vfx.setVisible(true);
    this.physics.setVisible(true);
    this.player.teleport(64, 0, 22, -Math.PI / 2);
    this.player.applyStats({ ...DEFAULT_STATS });
    this.player.updateAppearance({ ...DEFAULT_APPEARANCE });
    this.player.health = this.player.maxHealth;
    this.player.stamina = this.player.maxStamina;
    this.player.hunger = 100;
    this.player.setOutfit('coastal_casual');
    this.economy.wallet = 4500;
    this.economy.bankBalance = 18000;
    this.economy.dirtyLoot = 0;
    this.economy.ownedOutfits = ['coastal_casual'];
    this.economy.ownedProperties = ['prop_paloma_safehouse'];
    this.economy.ownedAircraft = ['skyhawk_prop'];
    this.economy.pendingPropertyIncome = 0;
    this.missions.startMission('story_01_arrival');
    this.pushNotification('Progress reset to a fresh Solana Bay start.', 'info');
    this.callbacks.onStateMutated();
    this.emitHud();
  }

  private applySaveData(data: SaveData) {
    this.player.teleport(data.playerPos.x, data.playerPos.y, data.playerPos.z, data.playerPos.yaw);
    if (data.stats) this.player.applyStats(data.stats);
    if (data.appearance) this.player.updateAppearance(data.appearance);
    this.player.health = Math.min(this.player.maxHealth, data.health ?? 100);
    this.player.stamina = Math.min(this.player.maxStamina, data.stamina ?? 100);
    this.player.hunger = data.hunger ?? 100;
    this.player.setOutfit(data.currentOutfitId || 'coastal_casual');
    this.economy.wallet = data.wallet ?? 4500;
    this.economy.bankBalance = data.bankBalance ?? 18000;
    this.economy.dirtyLoot = data.dirtyLoot ?? 0;
    if (Array.isArray(data.transactions)) this.economy.transactions = data.transactions;
    if (Array.isArray(data.ownedOutfits)) this.economy.ownedOutfits = data.ownedOutfits;
    if (Array.isArray(data.ownedProperties)) {
      this.economy.ownedProperties = data.ownedProperties.includes('prop_paloma_safehouse')
        ? data.ownedProperties
        : ['prop_paloma_safehouse', ...data.ownedProperties];
    }
    if (Array.isArray(data.ownedAircraft) && data.ownedAircraft.length > 0) {
      this.economy.ownedAircraft = data.ownedAircraft;
    }
    if (Array.isArray(data.ownedVehicles) && data.ownedVehicles.length > 0) {
      this.economy.ownedVehicles = data.ownedVehicles.map((ov) =>
        ov.uid === 'owned_starter_gt' && ov.underglowHex === '#ec4899'
          ? { ...ov, underglowHex: null }
          : ov
      );
    }
    this.economy.activeOwnedVehicleUid = data.activeOwnedVehicleUid || null;
    if (data.weapons) {
      this.weapons.slots = { ...this.weapons.slots, ...data.weapons };
    }
    if (data.equippedWeapon) {
      this.weapons.equip(data.equippedWeapon);
      this.player.setWeaponVisual(this.weapons.equipped);
    }
    if (Array.isArray(data.inventory)) this.economy.inventory = data.inventory;
    if (data.missions) this.missions.states = { ...this.missions.states, ...data.missions };
    this.missions.activeMissionId = data.activeMissionId ?? null;
    if (Array.isArray(data.discoveredDistricts)) {
      this.discoveredDistricts = new Set(data.discoveredDistricts);
    }
    if (typeof data.timeOfDay === 'number') this.weather.timeOfDay = data.timeOfDay;
    if (data.weather) this.weather.weather = data.weather;
    if (data.radioStation) this.audio.setRadioStation(data.radioStation);
    if (data.settings) {
      this.settings = { ...this.settings, ...data.settings };
      this.audio.applySettings(this.settings.audio);
      this.cameraCtrl.sensitivity = this.settings.mouseSensitivity;
      this.weather.timeScale = this.settings.timeScale;
    }
  }

  private handlePlayerKO() {
    if (this.vehicles.playerVehicle) this.handleExitVehicle();
    this.police.clearWanted(this.vehicles);
    this.insideInterior = null;
    this.heistState = null;
    this.world.interiorGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.vfx.setVisible(true);
    this.physics.setVisible(true);
    // Respawn safely outside Solana General Hospital
    this.player.teleport(26, 0, 96, 0);
    this.player.health = this.player.maxHealth;
    this.player.stamina = this.player.maxStamina;
    this.player.hunger = 80;
    const fee = Math.min(200, this.economy.wallet);
    if (fee > 0) this.economy.spend(fee, 'Solana General Emergency Bill');
    this.pushNotification('Treated and discharged from Solana General Hospital.', 'warning');
    this.callbacks.onStateMutated();
  }

  // ---------- MAIN RENDER & SIMULATION LOOP ----------

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.destroyed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.08);
    const elapsed = this.clock.elapsedTime;

    // FPS tracking
    this.fpsSamples++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.75) {
      this.measuredFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    if (!this.started) {
      // Scenic live camera orbit over Solana Bay skyline before clicking Play
      this.world.update(dt, elapsed);
      this.weather.update(dt, 40, 0, this.world, false);
      this.vfx.update(dt, elapsed);
      const orbitAngle = elapsed * 0.14;
      this.cameraCtrl.camera.position.set(
        40 + Math.cos(orbitAngle) * 115,
        46 + Math.sin(elapsed * 0.25) * 6,
        15 + Math.sin(orbitAngle) * 115
      );
      this.cameraCtrl.camera.lookAt(20, 12, 0);
      if (this.postPass) {
        this.postPass.uniforms.uDofStart.value = 185.0;
        this.postPass.uniforms.uDofRange.value = 180.0;
        this.postPass.uniforms.uDofMaxBlur.value = 1.6;
      }
    } else if (!this.paused && !this.modalOpen) {
      this.stepSimulation(dt, elapsed);
    }

    const usePostFx =
      Boolean(this.composer) &&
      !this.isSoftwareGl &&
      !this.settings.lowPerformanceMode &&
      this.settings.graphicsQuality !== 'low';

    if (usePostFx && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepSimulation(dt: number, elapsed: number) {
    this.world.update(dt, elapsed);
    this.vfx.update(dt, elapsed);

    const inVeh = Boolean(this.vehicles.playerVehicle);

    if (inVeh) {
      const v = this.vehicles.playerVehicle!;
      this.player.position.set(v.x, v.y, v.z);
      this.player.setVisible(false);
    } else {
      this.player.update(
        dt,
        this.input,
        this.cameraCtrl.yaw,
        this.world,
        this.audio,
        this.insideInterior,
        this.weapons.reloading,
        this.vfx
      );
      const hidePlayerForFpv =
        this.cameraCtrl.mode === 'fpv' && !(this.phoneOpen && this.phoneCameraMode === 'selfie');
      this.player.setVisible(!hidePlayerForFpv);
      if (!this.insideInterior) {
        this.physics.updatePlayerKinematics(this.player.position.x, this.player.position.y, this.player.position.z);
      }
    }

    // Store & Bank Heist timers + cooldowns
    for (const [k, cd] of this.heistCooldowns) {
      if (cd <= dt) this.heistCooldowns.delete(k);
      else this.heistCooldowns.set(k, cd - dt);
    }
    if (this.heistState) {
      const h = this.heistState;
      const movedTooFar = Math.hypot(this.player.position.x - h.originX, this.player.position.z - h.originZ) > 22;
      if (movedTooFar) {
        this.pushNotification(`Left ${h.shopName} — Robbery aborted!`, 'warning');
        this.heistState = null;
      } else {
        h.elapsed += dt;
        h.alarmAccum += dt;
        if (h.alarmAccum >= 1.15) {
          h.alarmAccum = 0;
          this.audio.playHeistAlarm();
        }
        h.timeLeft = Math.max(0, h.duration - h.elapsed);
        h.progress = Math.min(100, Math.round((h.elapsed / h.duration) * 100));
        if (h.elapsed >= h.duration) {
          this.economy.addDirtyLoot(h.lootValue);
          this.audio.playCashSteal();
          this.pushNotification(
            `HEIST SUCCESS! Grabbed $${h.lootValue.toLocaleString()} dirty loot — fence it at Bayside Pawn!`,
            'success'
          );
          this.heistState = null;
          this.saveGame();
          this.callbacks.onStateMutated();
        }
      }
    }

    if (this.stuntBannerTimer > 0) {
      this.stuntBannerTimer -= dt;
      if (this.stuntBannerTimer <= 0) this.stuntBanner = null;
    }

    // Weapons firing when on foot outdoors
    this.weapons.update(dt);
    if (!inVeh && !this.insideInterior && this.input.fire && !this.player.isSwimming) {
      const muzzle = this.player.position.clone().add(new THREE.Vector3(0, 1.38, 0));
      const fired = this.weapons.tryFire(
        muzzle,
        this.cameraCtrl.camera,
        this.npcs,
        this.vehicles,
        this.audio,
        (nonLethal, hitNpc, neutralized) => {
          this.npcs.alertNearbyNPCs(this.player.position.x, this.player.position.z, 34);
          if (hitNpc?.isMissionHostile && neutralized) {
            this.missions.notifyHostileNeutralized(
              (msg) => this.pushNotification(msg, 'info'),
              (def) => {
                this.economy.addReward(def.reward, `Mission Complete: ${def.title}`);
                this.audio.playUIClick('mission');
                this.pushNotification(`Mission Complete: ${def.title} (+$${def.reward.toLocaleString()})`, 'success');
                this.saveGame();
                this.callbacks.onStateMutated();
              }
            );
          } else if (!nonLethal || (hitNpc && !hitNpc.isMissionHostile)) {
            this.police.reportIncident(hitNpc ? 28 : 12, (msg) => this.pushNotification(msg, 'warning'));
          }
        }
      );
      if (fired) {
        const wId = this.weapons.equipped;
        const isMelee = wId === 'unarmed' || wId === 'stun_baton';
        this.player.triggerWeaponAnimation(isMelee);
        if (wId !== 'unarmed') {
          this.vfx.triggerMuzzleFlash(
            muzzle.x + Math.sin(this.player.yaw) * 0.55,
            muzzle.y,
            muzzle.z + Math.cos(this.player.yaw) * 0.55,
            wId === 'stun_baton'
          );
        }
      }
    }

    // Vehicles, Flight, Drift, Stunts & Rapier3D Physics (outdoors)
    if (!this.insideInterior) {
      this.vehicles.update(
        dt,
        elapsed,
        this.input,
        this.world,
        this.player.position,
        {
          cameraYaw: this.cameraCtrl.yaw,
          isFpvCamera: this.cameraCtrl.mode === 'fpv',
          onHighImpactCollision: (impact, hitVeh, cx, cy, cz) => {
            this.audio.playUIClick('hit');
            this.vfx.spawnCollisionSparks(cx, cy, cz, impact > 14 ? 12 : 7);
            if (hitVeh && impact > 11) {
              this.police.reportIncident(16, (msg) => this.pushNotification(msg, 'warning'));
            }
          },
          onDriftBank: (pts, cashBonus) => {
            this.economy.addReward(cashBonus, `Drift Combo (${pts.toLocaleString()} pts)`);
            this.audio.playCashSteal();
            this.stuntBanner = `DRIFT BANKED · ${pts.toLocaleString()} PTS (+$${cashBonus})`;
            this.stuntBannerTimer = 3.2;
            this.callbacks.onStateMutated();
          },
          onStuntLanded: (rampName, airtime, cashBonus) => {
            this.economy.addReward(cashBonus, `Stunt Jump: ${rampName}`);
            this.audio.playUIClick('mission');
            this.stuntBanner = `STUNT JUMP · ${rampName} (${airtime.toFixed(1)}s) +$${cashBonus}`;
            this.stuntBannerTimer = 3.6;
            this.callbacks.onStateMutated();
          },
        },
        this.vfx,
        this.physics
      );

      this.npcs.update(
        dt,
        this.world,
        this.player.position,
        this.player.yaw,
        Boolean(this.vehicles.playerVehicle),
        this.weather.timeOfDay,
        (dmg) => {
          if (this.player.takeDamage(dmg)) this.handlePlayerKO();
        },
        (from, to) => {
          this.vfx.triggerMuzzleFlash(from.x, from.y, from.z, false);
          this.vfx.spawnCollisionSparks(to.x, to.y, to.z, 4);
          this.audio.playWeaponFire('smg');
        }
      );

      this.police.update(
        dt,
        this.player.position,
        false,
        this.vehicles,
        this.world,
        (dmg) => {
          if (this.player.takeDamage(dmg)) this.handlePlayerKO();
        },
        () => {
          this.pushNotification('Evaded SBPD pursuit — Wanted level cleared!', 'success');
        }
      );

      // Fort Solana Restricted Military Airbase perimeter detection
      const px = this.player.position.x;
      const py = this.player.position.y;
      const pz = this.player.position.z;
      this.inMilitaryZone = px < -258 && pz > 140 && py < 40;
      if (this.militaryAlertCooldown > 0) this.militaryAlertCooldown -= dt;
      if (this.inMilitaryZone && this.militaryAlertCooldown <= 0) {
        this.militaryAlertCooldown = 10;
        this.npcs.alertNearbyNPCs(px, pz, 95);
        this.police.reportMilitaryBreach((msg) => this.pushNotification(msg, 'warning'));
      }
    } else {
      this.inMilitaryZone = false;
      this.police.update(dt, this.player.position, true, this.vehicles, this.world, () => {}, () => {
        this.pushNotification('SBPD lost your trail — Wanted level cleared!', 'success');
      });
    }

    // Missions & Custom GPS Waypoint
    if (!this.insideInterior) {
      this.missions.update(
        dt,
        this.player.position,
        this.world,
        (msg) => {
          this.audio.playUIClick('click');
          this.pushNotification(msg, 'info');
        },
        (def) => {
          this.economy.addReward(def.reward, `Mission Complete: ${def.title}`);
          this.audio.playUIClick('mission');
          this.pushNotification(`Mission Complete: ${def.title} (+$${def.reward.toLocaleString()})`, 'success');
          this.saveGame();
          this.callbacks.onStateMutated();
        },
        (reason) => {
          this.pushNotification(reason, 'warning');
          this.callbacks.onStateMutated();
        }
      );

      if (this.customWaypoint) {
        if (Math.hypot(this.player.position.x - this.customWaypoint.x, this.player.position.z - this.customWaypoint.z) < 10) {
          this.pushNotification(`Arrived at ${this.customWaypoint.label}.`, 'success');
          this.clearWaypoint();
        }
      }
    }

    // District discovery check
    if (!this.insideInterior) {
      const dist = this.world.getDistrictAt(this.player.position.x, this.player.position.z);
      if (!this.discoveredDistricts.has(dist.id)) {
        this.discoveredDistricts.add(dist.id);
        this.pushNotification(`Discovered District: ${dist.name}`, 'info');
      }
    }

    // Passive real-estate dividend accrual (~daily income every 4 in-game minutes)
    const dailyIncome = this.economy.getDailyPropertyIncome();
    if (dailyIncome > 0) {
      this.economy.pendingPropertyIncome += (dailyIncome / 240) * dt;
    }

    // Weather, Sky & Dynamic Vehicle Headlights
    this.weather.update(dt, this.player.position.x, this.player.position.z, this.world, Boolean(this.insideInterior));
    const veh = this.vehicles.playerVehicle;
    const isNightOrRain =
      this.weather.timeOfDay >= 18.2 || this.weather.timeOfDay <= 6.2 || this.weather.weather === 'rain';
    this.weather.updateHeadlight(
      Boolean(veh) && !this.insideInterior,
      veh?.x ?? 0,
      veh?.y ?? 0,
      veh?.z ?? 0,
      veh?.yaw ?? 0,
      isNightOrRain
    );

    // Nitro boost ignition SFX, Post-FX Vignette & Solana Snap moments
    const isBoosting = Boolean(veh?.isBoosting);
    if (isBoosting && !this.wasBoosting) {
      this.audio.playNitroWhoosh();
    }
    this.wasBoosting = isBoosting;

    if (this.postPass) {
      const speedNorm = veh ? Math.min(1, Math.abs(veh.speed) / 55) : 0;
      this.postPass.uniforms.uVignette.value = THREE.MathUtils.damp(
        this.postPass.uniforms.uVignette.value,
        0.05 + speedNorm * 0.06 + (isBoosting ? 0.08 : 0),
        6,
        dt
      );
    }

    if (this.socialCooldown > 0) this.socialCooldown -= dt;
    const speedKmh = veh ? Math.abs(veh.speed) * 3.6 : 0;
    if (veh && veh.isDrifting && speedKmh > 68 && this.socialCooldown <= 0) {
      this.pushSocialPost(
        '@solana_drifters',
        `Insane smoke drift in a ${veh.spec.name} at ${Math.round(speedKmh)} km/h! #ViceStreet`,
        1650
      );
    }
    if (this.police.wantedLevel >= 3 && this.lastWantedForSocial < 3) {
      this.pushSocialPost(
        '@sbpd_scanner',
        `LIVE: High-speed ${this.police.wantedLevel}-star pursuit tearing through Solana Bay!`,
        3280
      );
    }
    this.lastWantedForSocial = this.police.wantedLevel;

    // Camera follow
    const idleMouse = performance.now() - this.lastMouseMoveTime > 1200;
    const playerSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    const isSprinting = this.input.sprint && playerSpeed > 4.2 && !this.player.isCrouching;
    this.cameraCtrl.update(dt, this.player.position, {
      inVehicle: inVeh,
      vehicleYaw: veh?.yaw ?? 0,
      playerYaw: this.player.yaw,
      speedKmh,
      isAiming: !inVeh && this.player.isAiming,
      insideInterior: Boolean(this.insideInterior),
      autoFollowVehicle: idleMouse,
      isNitro: isBoosting,
      isAircraft: Boolean(veh?.spec.isAircraft),
      isTank: veh?.spec.category === 'tank',
      vehiclePitch: veh?.pitch ?? 0,
      vehicleRoll: veh?.roll ?? 0,
      vehicleBodyPitch: veh?.bodyPitch ?? 0,
      vehicleBodyRoll: veh?.bodyRoll ?? 0,
      vehicleWidth: veh?.spec.width ?? 2.0,
      vehicleHeight: veh?.spec.height ?? 1.45,
      vehicleLength: veh?.spec.length ?? 4.5,
      isMotorcycle: veh?.spec.category === 'motorcycle',
      playerSpeed,
      isSprinting,
      isCrouching: this.player.isCrouching,
      isGrounded: this.player.isGrounded,
      phoneCameraMode: this.phoneOpen ? this.phoneCameraMode : 'off',
      phoneZoom: this.phoneZoom,
    });

    // Dynamic Distance-Gated Depth-of-Field (100% razor-sharp gameplay, gentle distant skyline softness)
    if (this.postPass) {
      const effectiveQuality: GraphicsQuality = this.settings.lowPerformanceMode ? 'low' : this.settings.graphicsQuality;
      const allowDof = effectiveQuality === 'ultra' || effectiveQuality === 'high';
      const isAimingNow = !inVeh && this.player.isAiming;
      const isCinematic = this.cameraCtrl.mode === 'cinematic';
      this._dofTarget.set(
        this.player.position.x,
        this.player.position.y + (inVeh ? 1.1 : 1.45),
        this.player.position.z
      );
      const camDist = this.cameraCtrl.camera.position.distanceTo(this._dofTarget);

      // Keep everything up to 85m razor-sharp during normal play; pull focus gently only when aiming
      const targetStart = this.insideInterior
        ? 60.0
        : isAimingNow
        ? Math.max(20.0, camDist + 18.0)
        : isCinematic
        ? 58.0
        : 85.0;
      const targetRange = isAimingNow ? 48.0 : 150.0;
      const targetMaxBlur = !allowDof || this.insideInterior
        ? 0.0
        : isAimingNow
        ? 3.4
        : isCinematic
        ? 2.8
        : effectiveQuality === 'ultra'
        ? 2.1
        : 1.5;

      this.postPass.uniforms.uDofStart.value = THREE.MathUtils.damp(
        this.postPass.uniforms.uDofStart.value,
        targetStart,
        8,
        dt
      );
      this.postPass.uniforms.uDofRange.value = THREE.MathUtils.damp(
        this.postPass.uniforms.uDofRange.value,
        targetRange,
        8,
        dt
      );
      this.postPass.uniforms.uDofMaxBlur.value = THREE.MathUtils.damp(
        this.postPass.uniforms.uDofMaxBlur.value,
        targetMaxBlur,
        8,
        dt
      );
    }

    // Audio synthesis update (supports jet, prop, heli & car!)
    this.audio.update(
      dt,
      elapsed,
      inVeh,
      speedKmh,
      this.weather.weather === 'rain' && !this.insideInterior,
      this.police.wantedLevel,
      this.paused || this.modalOpen,
      isBoosting,
      veh?.spec.aircraftKind
    );

    // Notification & Social Feed timeouts
    if (this.notification) {
      this.notification.timer -= dt;
      if (this.notification.timer <= 0) this.notification = null;
    }
    if (this.socialPost) {
      this.socialPost.timer -= dt;
      if (this.socialPost.timer <= 0) this.socialPost = null;
    }

    // Interaction prompt check + throttled HUD update (~15 Hz)
    this.hudAccum += dt;
    if (this.hudAccum >= 0.065) {
      this.hudAccum = 0;
      this.currentPrompt = this.computePrompt();
      this.emitHud();
    }

    // Periodic autosave every 30s
    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 30) {
      this.autoSaveAccum = 0;
      this.saveGame(false);
    }
  }

  public emitHud() {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const district = this.insideInterior
      ? this.world.interiors.get(this.insideInterior)?.name || 'Interior'
      : this.world.getDistrictAt(px, pz).name;

    const veh = this.vehicles.playerVehicle;
    const speedKmh = veh ? Math.round(Math.abs(veh.speed) * 3.6) : 0;
    const gear = !veh
      ? 'N'
      : veh.speed < -0.5
      ? 'R'
      : speedKmh < 24
      ? '1'
      : speedKmh < 55
      ? '2'
      : speedKmh < 92
      ? '3'
      : speedKmh < 130
      ? '4'
      : '5';

    const wSlot = this.weapons.getCurrentSlot();
    const wSpec = WEAPON_CATALOG[this.weapons.equipped];

    // Active Mission HUD block
    const mDef = this.missions.getActiveMissionDef();
    const mObj = this.missions.getCurrentObjective();
    const mState = mDef ? this.missions.states[mDef.id] : null;
    const activeMission =
      mDef && mObj && mState
        ? {
            id: mDef.id,
            title: mDef.title,
            objectiveLabel: mObj.label,
            distanceMeters: Math.round(Math.hypot(px - mObj.targetX, pz - mObj.targetZ)),
            timeRemaining: mState.timeRemaining !== undefined ? Math.ceil(mState.timeRemaining) : undefined,
            stepText: `Step ${mState.currentObjectiveIndex + 1}/${mDef.objectives.length}`,
          }
        : null;

    // Minimap entities within 150m
    const minimapEntities: MinimapEntity[] = [];
    if (!this.insideInterior) {
      for (const m of this.world.markers) {
        if (Math.abs(m.x - px) < 160 && Math.abs(m.z - pz) < 160) {
          minimapEntities.push({ x: m.x, z: m.z, kind: 'marker', color: m.color });
        }
      }
      for (const v of this.vehicles.vehicles) {
        if (v === veh) continue;
        if (Math.abs(v.x - px) < 180 && Math.abs(v.z - pz) < 180) {
          minimapEntities.push({
            x: v.x,
            z: v.z,
            kind: v.spec.isAircraft ? 'aircraft' : v.isPolice ? 'police' : 'vehicle',
            color: v.spec.isAircraft ? '#a855f7' : v.isPolice ? '#3b82f6' : v.isMilitary ? '#65a30d' : '#a1a1aa',
          });
        }
      }
      for (const n of this.npcs.npcs) {
        if (n.stunnedTimer > 0) continue;
        if (n.isCrewTeammate && Math.abs(n.x - px) < 160 && Math.abs(n.z - pz) < 160) {
          minimapEntities.push({ x: n.x, z: n.z, kind: 'marker', color: '#10b981' });
        } else if (n.isMissionHostile && Math.abs(n.x - px) < 150 && Math.abs(n.z - pz) < 150) {
          minimapEntities.push({ x: n.x, z: n.z, kind: 'hostile', color: '#ef4444' });
        }
      }
      if (mObj) {
        minimapEntities.push({ x: mObj.targetX, z: mObj.targetZ, kind: 'mission', color: '#f59e0b' });
      }
      if (this.customWaypoint) {
        minimapEntities.push({ x: this.customWaypoint.x, z: this.customWaypoint.z, kind: 'waypoint', color: '#06b6d4' });
      }
    }

    this.callbacks.onHudUpdate({
      started: this.started,
      paused: this.paused,
      insideInterior: this.insideInterior,
      interiorLabel: this.insideInterior ? this.world.interiors.get(this.insideInterior)?.name || null : null,
      districtName: district,
      timeFormatted: this.weather.getFormattedTime(),
      timeOfDay: this.weather.timeOfDay,
      weather: this.weather.weather,
      health: Math.round(this.player.health),
      maxHealth: this.player.maxHealth,
      stamina: Math.round(this.player.stamina),
      maxStamina: this.player.maxStamina,
      hunger: Math.round(this.player.hunger),
      maxHunger: this.player.maxHunger,
      wallet: this.economy.wallet,
      bankBalance: this.economy.bankBalance,
      dirtyLoot: this.economy.dirtyLoot,
      wantedLevel: this.police.wantedLevel,
      wantedHeat: Math.round(this.police.heat),
      policeSearching: this.police.searching,
      inMilitaryZone: this.inMilitaryZone,
      equippedWeapon: this.weapons.equipped,
      weaponName: wSpec.name,
      ammoInMag: wSlot.ammoInMag,
      ammoReserve: wSlot.ammoReserve,
      reloading: this.weapons.reloading,
      isAiming: !veh && this.player.isAiming,
      inVehicle: Boolean(veh),
      isAircraft: Boolean(veh?.spec.isAircraft),
      aircraftKind: veh?.spec.aircraftKind,
      isTank: veh?.spec.category === 'tank',
      vehicleName: veh?.spec.name || '',
      vehicleSpeedKmh: speedKmh,
      vehicleHealth: veh ? Math.round(veh.health) : 0,
      vehicleMaxHealth: veh ? veh.maxHealth : 100,
      vehicleGear: gear,
      vehicleNitro: veh ? Math.round(veh.nitroCharge) : 0,
      vehicleHasNitro: Boolean(veh?.nitroInstalled),
      vehicleDrifting: Boolean(veh?.isDrifting),
      altitudeMeters: Math.max(0, Math.round(veh ? veh.y - this.world.groundHeightAt(veh.x, veh.z) : 0)),
      airspeedKnots: veh ? Math.round(Math.abs(veh.speed) * 1.94384) : 0,
      gearDown: veh ? veh.gearDown : true,
      driftCombo: {
        active: Boolean(veh && veh.driftPoints > 40),
        points: veh?.driftPoints ?? 0,
        multiplier: veh?.driftMultiplier ?? 1,
      },
      stuntBanner: this.stuntBanner,
      heistState: this.heistState
        ? {
            active: true,
            shopName: this.heistState.shopName,
            progress: this.heistState.progress,
            lootValue: this.heistState.lootValue,
            timeLeft: Number(this.heistState.timeLeft.toFixed(1)),
          }
        : null,
      radioStationName: this.audio.getStationName(),
      radioStationId: this.audio.currentStation,
      cameraMode: this.cameraCtrl.mode,
      activeEmote: this.player.activeEmote,
      isRolling: this.player.isRolling,
      isSwimming: this.player.isSwimming,
      isCrouching: this.player.isCrouching,
      playerX: px,
      playerY: this.player.position.y,
      playerZ: pz,
      playerYaw: veh ? veh.yaw : this.player.yaw,
      cameraYaw: this.cameraCtrl.yaw,
      prompt: this.currentPrompt,
      activeMission,
      customWaypoint: this.customWaypoint,
      notification: this.notification
        ? { id: this.notification.id, text: this.notification.text, tone: this.notification.tone }
        : null,
      socialPost: this.socialPost
        ? {
            id: this.socialPost.id,
            handle: this.socialPost.handle,
            text: this.socialPost.text,
            likes: this.socialPost.likes,
            district: this.socialPost.district,
          }
        : null,
      ownedPropertyCount: this.economy.ownedProperties.length,
      physicsReady: this.physics.ready,
      minimapEntities,
      fps: this.measuredFps,
    });
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.removeEventListener('wheel', this.boundWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.boundContextMenu);
    this.renderer.domElement.removeEventListener('touchstart', this.boundTouchStart);
    window.removeEventListener('touchmove', this.boundTouchMove);
    window.removeEventListener('touchend', this.boundTouchEnd);
    window.removeEventListener('touchcancel', this.boundTouchEnd);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('resize', this.boundResize);

    this.physics.dispose();
    this.vfx.dispose();
    this.world.dispose();
    this.weather.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.postPass?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
