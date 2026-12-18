import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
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
import { KingKongManager } from './KingKongManager';
import { GodzillaManager } from './GodzillaManager';
import { RockDrakeManager } from './RockDrakeManager';
import { DinoEntity, DinoManager } from './DinoManager';
import { SaveManager } from './SaveManager';
import { CinematicPostPass } from './CinematicPostPass';
import { StreetReputationSystem } from './StreetReputationSystem';
import { KeralaRegion } from './KeralaRegion';
import { AvengersSystem } from './AvengersSystem';
import { TitanArenaManager } from './TitanArenaManager';
import { MultiplayerClient } from './MultiplayerClient';
import { RemotePlayersManager } from './RemotePlayersManager';
import {
  AVENGERS_SUIT_CATALOG,
  AvengersSuitId,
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
  OUTFIT_CATALOG,
  PhoneCameraMode,
  PROPERTIES_CATALOG,
  PlayerAppearance,
  ProtagonistId,
  QuickLaunchPresetId,
  RadioStationId,
  SaveData,
  SaveSlotSummary,
  ShopType,
  SocialPost,
  SolanaGramPost,
  StockSymbol,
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
  onToggleTrunk?: () => void;
  onAutoSocialPost?: (post: SolanaGramPost) => void;
  onPlaySheruSong?: () => void;
  onStopSheruSong?: () => void;
  onToggleScoreboard?: () => void;
  onMultiplayerChange?: () => void;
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
  public readonly kingKong: KingKongManager;
  public readonly godzilla: GodzillaManager;
  public readonly rockDrake: RockDrakeManager;
  public readonly dinos: DinoManager;
  public readonly streetRep: StreetReputationSystem;
  public readonly avengers: AvengersSystem;
  public readonly titanArena: TitanArenaManager;
  public readonly multiplayer: MultiplayerClient;
  public readonly remotePlayers: RemotePlayersManager;

  public started = false;
  public paused = false;
  public modalOpen = false;
  public phoneOpen = false;
  public phoneCameraMode: PhoneCameraMode = 'off';
  public phoneZoom = 1;
  public insideInterior: InteriorId | null = null;
  public customWaypoint: { x: number; z: number; label: string } | null = null;
  public discoveredDistricts = new Set<DistrictId>(['neon_boardwalk', 'bistro_row']);

  // Dual Protagonist Relationship & Tactical Focus
  public relationshipMeter = 68;
  public focusMeter = 100;
  public maxFocusCap = 100;
  public focusActive = false;
  public nearTrunkVehicleId: string | null = null;
  private hitMarker: { color: 'white' | 'yellow' | 'red' | 'gold'; seq: number; timer: number } | null = null;
  private hitMarkerSeq = 1;

  public settings: GameSettings = {
    graphicsQuality: 'high',
    lowPerformanceMode: false,
    audio: { master: 0.7, music: 0.45, sfx: 0.8, ambience: 0.5 },
    mouseSensitivity: 1.0,
    timeScale: 1.0,
  };

  private container: HTMLElement;
  private textures: ProceduralTextureSet;
  private callbacks: EngineCallbacks;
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
    webSwing: false,
    webZip: false,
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
  private targetBaseDpr = 1.35;
  private adaptiveDprScale = 1.0;
  private lowFpsStreak = 0;
  private dprCooldown = 0;

  // Pre-allocated zero-GC Aggressive Frustum Culling scratch objects
  private _frustum = new THREE.Frustum();
  private _projScreenMatrix = new THREE.Matrix4();
  private _kongPerchPos = new THREE.Vector3();
  private _kongExitPos = new THREE.Vector3();
  private _godzillaPerchPos = new THREE.Vector3();
  private _godzillaExitPos = new THREE.Vector3();
  private _drakePerchPos = new THREE.Vector3();
  private _drakeExitPos = new THREE.Vector3();
  private _dinoPerchPos = new THREE.Vector3();
  private _dinoExitPos = new THREE.Vector3();
  private _muzzleOrigin = new THREE.Vector3();

  // Ultra-Clean Zero-Blur Daylight Composer (Bloom DISABLED for razor-sharp 60FPS!)
  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private postPass: CinematicPostPass | null = null;
  private focusVisual = 0;
  private bumpCooldown = 0;
  private autoPostCooldown = 0;
  private crateClaimCooldown = 0;
  private witnessCamera = new THREE.PerspectiveCamera(58, 4 / 3, 0.25, 420);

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
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    // Crisp native DPR capped for consistent 60 FPS across desktop & mobile without thermal throttle
    const initPr = this.isSoftwareGl
      ? 1
      : this.isMobileDevice
      ? Math.min(window.devicePixelRatio, 1.05)
      : Math.min(window.devicePixelRatio, 1.35);
    this.targetBaseDpr = initPr;
    this.renderer.setPixelRatio(initPr);
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.onResize();
    });

    this.scene = new THREE.Scene();

    // Subtle matte environment bounce (no harsh plastic shining/glare!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.avengers = new AvengersSystem(this.scene);
    this.titanArena = new TitanArenaManager();
    this.world = new WorldManager(this.scene, this.textures, {
      avengers: this.avengers,
      titanArena: this.titanArena,
    });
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
    this.kingKong = new KingKongManager(this.scene);
    this.godzilla = new GodzillaManager(this.scene);
    this.rockDrake = new RockDrakeManager(this.scene);
    this.dinos = new DinoManager(this.scene);
    this.streetRep = new StreetReputationSystem();
    this.remotePlayers = new RemotePlayersManager(this.scene, this.avengers);
    this.multiplayer = new MultiplayerClient({
      onStateChange: () => {
        this.remotePlayers.syncCrates(this.multiplayer.crates);
        const activeIds = new Set(this.multiplayer.players.keys());
        this.remotePlayers.pruneMissing(activeIds, this.multiplayer.selfId);
        this.callbacks.onMultiplayerChange?.();
        this.emitHud();
      },
      onRemoteStateDelta: (playerState) => {
        this.remotePlayers.pushRemoteSnapshot(playerState);
      },
      onCombatEvent: (ev) => {
        if (ev.attackerId !== this.multiplayer.selfId) {
          this.remotePlayers.spawnShotTracer(ev.origin, ev.hitPoint, ev.weapon);
          const distToCam = Math.hypot(
            ev.origin[0] - this.player.position.x,
            ev.origin[2] - this.player.position.z
          );
          if (distToCam < 120) {
            this.vfx.spawnImpactSparks(ev.hitPoint[0], ev.hitPoint[1], ev.hitPoint[2], '#fbbf24', 5);
          }
        }
        if (ev.attackerId === this.multiplayer.selfId && ev.targetId) {
          if (ev.blockedBySpawnShield) {
            this.pushNotification(`${ev.targetName || 'Player'} has Spawn Protection!`, 'info');
          } else if (ev.killed) {
            this.hitMarker = { color: 'red', seq: this.hitMarkerSeq++, timer: 0.32 };
            this.audio.playUIClick('mission');
            this.economy.addReward(250, `PvP Elimination: ${ev.targetName || 'Rival'}`);
            this.pushNotification(`ELIMINATED ${ev.targetName || 'Rival'}! (+100 pts · +$250)`, 'success');
            this.callbacks.onStateMutated();
          } else if (ev.damage) {
            this.hitMarker = { color: 'white', seq: this.hitMarkerSeq++, timer: 0.24 };
            this.audio.playUIClick('hit');
          }
        }
        if (ev.targetId === this.multiplayer.selfId && ev.damage && !ev.killed) {
          this.player.health = Math.max(1, this.player.health - ev.damage);
          this.cameraCtrl.addShake(0.28);
          this.audio.playUIClick('hit');
          this.pushNotification(`Hit by ${ev.attackerName} (-${ev.damage} HP)!`, 'warning');
        }
      },
      onCrateEvent: (ev) => {
        if (ev.collectorId === this.multiplayer.selfId) {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + ev.heal);
          this.economy.addReward(ev.points * 4, 'Multiplayer Supply Drop');
          this.audio.playUIClick('mission');
          this.pushNotification(`Supply Drop Claimed! +${ev.points} pts · +${ev.heal} HP`, 'success');
          this.callbacks.onStateMutated();
        } else {
          this.pushNotification(`${ev.collectorName} claimed a Supply Drop!`, 'info');
        }
      },
      onSelfRespawn: (pos, notice) => {
        if (this.vehicles.playerVehicle) this.handleExitVehicle();
        if (this.dinos.mountedDino) this.mountOrDismountDino();
        if (this.rockDrake.isRidden) {
          this.rockDrake.dismount(this._drakeExitPos);
          this.player.isRidingDrake = false;
        }
        if (this.godzilla.isRidden) {
          this.godzilla.dismount(this._godzillaExitPos);
          this.player.isRidingKong = false;
        }
        if (this.kingKong.isRidden) {
          this.kingKong.dismount(this._kongExitPos);
          this.player.isRidingKong = false;
        }
        this.avengers.isFlying = false;
        this.weather.setNightVision(false);
        this.insideInterior = null;
        this.world.interiorGroup.visible = false;
        this.world.worldGroup.visible = true;
        this.vfx.setVisible(true);
        this.physics.setVisible(true);
        const gy = this.world.groundHeightAt(pos[0], pos[2]);
        this.player.teleport(pos[0], Math.max(gy, pos[1]), pos[2], 0);
        this.player.health = this.player.maxHealth;
        this.player.stamina = this.player.maxStamina;
        this.player.setVisible(true);
        this.cameraCtrl.snapTo(this.player.position);
        this.pushNotification(notice, 'warning');
        this.emitHud();
      },
    });
    void this.physics.init(this.world);

    if (this.isSoftwareGl || this.isMobileDevice) {
      this.settings.graphicsQuality = 'medium';
    }

    this.initViceCityComposer();

    this.player.setWeaponVisual(this.weapons.equipped);

    // Park a sleek starter car right on the Neon Boardwalk curb
    this.vehicles.spawnVehicle('solaris_gt', {
      x: 142,
      z: 16,
      yaw: 0,
      color: '#06b6d4',
      parked: true,
      isTraffic: false,
    });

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
    window.addEventListener('orientationchange', this.boundResize);
    window.visualViewport?.addEventListener('resize', this.boundResize);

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
    this.modalOpen = false;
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

  private initViceCityComposer() {
    if (this.isSoftwareGl) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const pr = this.renderer.getPixelRatio();
    const rw = Math.max(1, Math.floor(w * pr));
    const rh = Math.max(1, Math.floor(h * pr));

    const target = new THREE.WebGLRenderTarget(rw, rh, {
      type: THREE.HalfFloatType,
      samples: 0,
    });
    target.depthTexture = new THREE.DepthTexture(rw, rh, THREE.UnsignedIntType);
    this.composerTarget = target;

    const composer = new EffectComposer(this.renderer, target);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);

    const renderPass = new RenderPass(this.scene, this.cameraCtrl.camera);
    composer.addPass(renderPass);

    // Ultra-Clean Zero-Blur Daylight Post Pass (Bloom DISABLED -> zero glow halo, razor-sharp 60FPS!)
    const postPass = new CinematicPostPass(this.cameraCtrl.camera, rw, rh);
    composer.addPass(postPass);
    this.postPass = postPass;

    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  private shouldUseViceCityComposer(): boolean {
    if (!this.composer || this.isSoftwareGl) return false;
    return (
      !this.settings.lowPerformanceMode &&
      this.settings.graphicsQuality !== 'low' &&
      this.settings.graphicsQuality !== 'medium'
    );
  }

  public capturePhotoDataUrl(): string {
    if (this.shouldUseViceCityComposer() && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    }
    this.audio.playUIClick('click');
    return this.renderer.domElement.toDataURL('image/jpeg', 0.9);
  }

  /** Renders a single fast frame from a nearby witness NPC's perspective for the live Social Media Feed! */
  public captureNpcPerspectiveSnapshot(witnessPos?: { x: number; y: number; z: number } | null): string | undefined {
    try {
      const target = this.player.position;
      const wx = witnessPos ? witnessPos.x : target.x + Math.cos(this.player.yaw + 0.6) * 9.5;
      const wy = (witnessPos ? witnessPos.y : target.y) + 1.65;
      const wz = witnessPos ? witnessPos.z : target.z + Math.sin(this.player.yaw + 0.6) * 9.5;

      this.witnessCamera.aspect =
        (this.container.clientWidth || window.innerWidth) /
        Math.max(1, this.container.clientHeight || window.innerHeight);
      this.witnessCamera.position.set(wx, wy, wz);
      this.witnessCamera.lookAt(target.x, target.y + 1.2, target.z);
      this.witnessCamera.updateProjectionMatrix();
      this.witnessCamera.updateMatrixWorld();

      this.renderer.render(this.scene, this.witnessCamera);
      const dataUrl = this.renderer.domElement.toDataURL('image/jpeg', 0.68);

      // Immediately restore normal camera frame so player sees zero flicker
      if (this.shouldUseViceCityComposer() && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.cameraCtrl.camera);
      }
      return dataUrl;
    } catch {
      return undefined;
    }
  }

  public recordAutoSocialPost(
    caption: string,
    handle: string,
    displayName: string,
    witnessPos?: { x: number; y: number; z: number } | null
  ) {
    if (!this.callbacks.onAutoSocialPost || this.autoPostCooldown > 0) return;
    this.autoPostCooldown = 14;
    const district = this.insideInterior
      ? this.world.interiors.get(this.insideInterior)?.name || 'Solana Bay'
      : this.world.getDistrictAt(this.player.position.x, this.player.position.z).name;
    const snap = this.captureNpcPerspectiveSnapshot(witnessPos);
    const palette = ['#ec4899', '#06b6d4', '#f59e0b', '#a855f7', '#10b981'];
    const post: SolanaGramPost = {
      id: `live_${Date.now()}_${this.socialSeq++}`,
      handle,
      displayName,
      avatarColor: palette[this.socialSeq % palette.length],
      district,
      caption,
      imageDataUrl: snap,
      cardGradient: 'linear-gradient(135deg, #be185d 0%, #7c3aed 50%, #0f172a 100%)',
      likes: 120 + Math.floor(Math.random() * 880),
      liked: false,
      comments: [
        {
          id: `c_${Date.now()}`,
          handle: '@boardwalk_live',
          text: `Caught this live on camera near ${district}!`,
        },
      ],
      timestamp: 'Just now',
    };
    this.callbacks.onAutoSocialPost(post);
  }

  /** Witness-Based Street Reputation (Police disabled — only NPC witnesses & CCTV cameras raise Street Heat!) */
  private reportStreetAction(severity: number, reason: string, socialCaption?: string) {
    if (this.insideInterior) return;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const veh = this.vehicles.playerVehicle;
    const res = this.streetRep.reportStreetEvent(
      px,
      pz,
      severity,
      reason,
      this.player.currentOutfitId,
      veh ? veh.id : null,
      this.player.protagonist,
      this.npcs,
      this.world.neonBoardwalk,
      {
        wearingMask: this.player.wearingMask,
        duckingInCar: Boolean(veh?.duckingInCar),
        weaponEquipped: this.weapons.equipped,
      }
    );
    if (res.spotted) {
      if (res.message) {
        this.pushNotification(res.message, 'warning');
      }
      const witnessHandle = res.witnessName
        ? `@${res.witnessName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_bay`
        : '@boardwalk_cctv';
      const caption =
        socialCaption ||
        `${res.witnessName || 'Boardwalk Cam'} just caught wild action (${reason})! #SolanaBayLive`;
      this.recordAutoSocialPost(caption, witnessHandle, res.witnessName || 'Solana Street Cam', res.witnessPos);
    }
  }

  // ---------- NEW REACTIVE SANDBOX PUBLIC ACTIONS ----------

  public switchProtagonist(target?: ProtagonistId): ProtagonistId {
    if (this.vehicles.playerVehicle || this.kingKong.isRidden || this.rockDrake.isRidden || this.dinos.mountedDino) {
      this.pushNotification('Step out on foot to switch between Spider-Man, Maya Vance, and Sheru Bhai.', 'warning');
      return this.player.protagonist;
    }
    this.audio.unlock();
    const prev = this.player.protagonist;
    const prevRig = this.player.rig;
    const next = this.player.switchProtagonist(target);
    this.avengers.transferActiveSuit(prevRig, this.player.rig);
    const heatMsg = this.streetRep.onProtagonistSwitched(next);
    const px = this.player.position.x;
    const pz = this.player.position.z;
    if (next === 'sheru_bhai') {
      // Drop Sheru Bhai's real web viral outro anthem ("Tadban Tadban — Sheru Bhai")!
      if (this.callbacks.onPlaySheruSong) {
        this.callbacks.onPlaySheruSong();
      } else {
        this.audio.playSheruBhaiOutro();
      }
      // Activate Sheru Bhai's 4 loyal black-suit bodyguards + summon his chauffeur-driven Rolls-Royce Phantom VIP!
      this.npcs.setSheruBodyguardMode(true, px, pz, this.player.yaw, this.world);
      const hasNearbyRR = this.vehicles.vehicles.some(
        (v) => v.spec.id === 'rolls_royce_phantom' && Math.hypot(v.x - px, v.z - pz) < 36
      );
      if (!hasNearbyRR && !this.insideInterior) {
        this.vehicles.summonRollsRoyce(px, pz, this.player.yaw, this.world);
      }
    } else {
      this.audio.stopSheruBhaiOutro();
      this.callbacks.onStopSheruSong?.();
      if (prev !== next) {
        this.audio.playUIClick('mission');
      }
      this.npcs.setSheruBodyguardMode(false, px, pz, this.player.yaw, this.world);
    }
    const label =
      next === 'spiderman'
        ? 'Spider-Man'
        : next === 'sheru_bhai'
        ? 'Sheru Bhai — ♪ Tadban Tadban Outro ♪'
        : 'Maya Vance (Vice City Partner)';
    this.pushNotification(heatMsg ? `Switched to ${label}. ${heatMsg}` : `Now playing as ${label}!`, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return next;
  }

  public triggerSheruWebSong() {
    this.audio.unlock();
    if (this.callbacks.onPlaySheruSong) {
      this.callbacks.onPlaySheruSong();
    } else {
      this.audio.playSheruBhaiOutro();
    }
  }

  public stopSheruWebSong() {
    this.audio.stopSheruBhaiOutro();
    if (this.callbacks.onStopSheruSong) {
      this.callbacks.onStopSheruSong();
    }
  }

  public summonSheruRollsRoyce(): { ok: boolean; message: string } {
    if (this.insideInterior) {
      const msg = 'Step outside to summon Sheru Bhai\'s Rolls-Royce Phantom VIP.';
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    this.vehicles.summonRollsRoyce(this.player.position.x, this.player.position.z, this.player.yaw, this.world);
    this.audio.playUIClick('purchase');
    const msg = 'Rolls-Royce Phantom VIP pulled up beside you! Press [F] to board & [J] for Hyper-Driver Auto-Drive.';
    this.pushNotification(msg, 'success');
    this.emitHud();
    return { ok: true, message: msg };
  }

  public toggleChauffeurDrive(): boolean {
    const res = this.vehicles.toggleChauffeurDrive();
    this.audio.playUIClick('click');
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    this.emitHud();
    return res.active;
  }

  // ---------- STATE OF LEONIDA & SHERU BHAI SYNDICATE ACTIONS ----------

  public toggleDisguiseMask(): boolean {
    const on = this.player.toggleMask();
    this.audio.playUIClick('click');
    this.pushNotification(
      on
        ? 'Disguise Mask ON [B] — Facial recognition blocked during jobs!'
        : 'Disguise Mask OFF — Walking clean in Vice City.',
      on ? 'success' : 'info'
    );
    this.emitHud();
    return on;
  }

  public toggleDashboardDuck(): boolean {
    const ducking = this.vehicles.toggleDuckInCar();
    this.audio.playUIClick('click');
    this.pushNotification(
      ducking ? 'Ducked below dashboard [C] — Hiding from CCTV & witnesses!' : 'Sitting upright in driver seat.',
      ducking ? 'success' : 'info'
    );
    this.emitHud();
    return ducking;
  }

  public throwQuickGrenade(): boolean {
    if (this.insideInterior || this.vehicles.playerVehicle || this.kingKong.isRidden || this.rockDrake.isRidden || this.dinos.mountedDino) return false;
    const origin = this.player.position.clone().add(new THREE.Vector3(0, 1.45, 0));
    const ok = this.weapons.throwGrenade(origin, this.cameraCtrl.camera);
    if (!ok) {
      this.pushNotification('Out of Frag Grenades! Resupply at Armory or call Sheru Bhai.', 'warning');
      return false;
    }
    this.audio.playUIClick('click');
    this.pushNotification(`Frag Grenade thrown! (${this.weapons.grenadeCount} left)`, 'warning');
    this.emitHud();
    return true;
  }

  public triggerPartnerAffection(): void {
    this.relationshipMeter = Math.min(100, this.relationshipMeter + 6);
    this.audio.playUIClick('mission');
    const tier =
      this.relationshipMeter >= 88
        ? 'Deeply Romantic'
        : this.relationshipMeter >= 70
        ? 'Romantic Flame'
        : this.relationshipMeter >= 45
        ? 'Ride or Die'
        : 'Platonic Partners';
    const msg = this.vehicles.playerVehicle
      ? `Car Yapping & Bond Boost! Partner Bond: ${tier} (${Math.round(this.relationshipMeter)}%)`
      : `Public Affection & Partner Sync! Bond: ${tier} (${Math.round(this.relationshipMeter)}%)`;
    this.pushNotification(msg, 'success');
    this.emitHud();
  }

  public callSherusBoys(): { ok: boolean; message: string } {
    if (this.insideInterior) {
      const msg = 'Step outside to rally Sheru Bhai’s Syndicate Enforcers.';
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    const px = this.player.position.x;
    const pz = this.player.position.z;
    this.npcs.setSheruBodyguardMode(true, px, pz, this.player.yaw, this.world);
    this.vehicles.spawnVehicleNearPlayer('sheru_armored_suv', px, pz, this.player.yaw, this.world, '#0f172a');
    this.weapons.grenadeCount = Math.min(12, this.weapons.grenadeCount + 4);
    this.audio.playUIClick('mission');
    const msg = "Sheru's Boys arrived with 4 Armed Enforcers, Armored Gold SUV & +4 Frag Grenades!";
    this.pushNotification(msg, 'success');
    this.emitHud();
    return { ok: true, message: msg };
  }

  public depositToVault(amount: number): boolean {
    const ok = this.economy.depositToVault(amount);
    this.audio.playUIClick(ok ? 'purchase' : 'click');
    this.pushNotification(
      ok
        ? `Stashed $${amount.toLocaleString()} into Safehouse Cash Vault.`
        : 'Not enough Cash on Hand to stash in Vault.',
      ok ? 'success' : 'warning'
    );
    this.callbacks.onStateMutated();
    this.emitHud();
    return ok;
  }

  public withdrawFromVault(amount: number): boolean {
    const ok = this.economy.withdrawFromVault(amount);
    this.audio.playUIClick(ok ? 'purchase' : 'click');
    this.pushNotification(
      ok ? `Withdrew $${amount.toLocaleString()} from Safehouse Vault.` : 'Not enough cash in Safehouse Vault.',
      ok ? 'success' : 'warning'
    );
    this.callbacks.onStateMutated();
    this.emitHud();
    return ok;
  }

  public launderVaultWithSheru(): { ok: boolean; message: string } {
    const res = this.economy.launderVaultWithSheru(this.streetRep.sheruRespect);
    this.audio.playUIClick(res.ok ? 'purchase' : 'click');
    if (res.ok) this.streetRep.sheruRespect = Math.min(100, this.streetRep.sheruRespect + 5);
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: res.ok, message: res.message };
  }

  public forgeVehiclePlates(): { ok: boolean; message: string } {
    const cost = this.streetRep.sheruRespect >= 75 ? 300 : 600;
    const res = this.economy.forgeVehicleRegistration(cost);
    if (res.ok) {
      this.streetRep.wipeVehiclePlates();
      this.audio.playUIClick('mission');
    }
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    this.callbacks.onStateMutated();
    this.emitHud();
    return res;
  }

  public doGymWorkout(): void {
    const msg = this.player.trainGym();
    this.audio.playUIClick('mission');
    this.pushNotification(msg, 'success');
    this.emitHud();
  }

  public doBasketballShootout(): void {
    const msg = this.player.playBasketball();
    this.maxFocusCap = Math.min(150, this.maxFocusCap + 10);
    this.focusMeter = this.maxFocusCap;
    this.audio.playUIClick('mission');
    this.pushNotification(`${msg} (Max Focus: ${this.maxFocusCap})`, 'success');
    this.emitHud();
  }

  public doFishingCast(): void {
    const catchPool = [
      { name: 'Leonida Tarpon', value: 420 },
      { name: 'Grassrivers Catfish', value: 290 },
      { name: 'Keys Mahi-Mahi', value: 540 },
      { name: 'Emerald Reef Snapper', value: 360 },
      { name: 'Backwater Bass', value: 240 },
    ];
    const caught = catchPool[Math.floor(Math.random() * catchPool.length)];
    this.economy.addReward(caught.value, `Fishing Catch: ${caught.name}`);
    this.player.feed(22, 16, 20);
    this.audio.playUIClick('purchase');
    this.pushNotification(`Reeled in a ${caught.name}! Sold for +$${caught.value} & gained Overheal!`, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
  }

  public doBarbershopTrim(): void {
    const msg = this.player.trimHair();
    const heatMsg = this.streetRep.onHaircut();
    this.audio.playUIClick('purchase');
    this.pushNotification(`${msg} ${heatMsg}`, 'success');
    this.emitHud();
  }

  public doSafehouseSleep(): void {
    const msg = this.player.sleepAtSafehouse();
    this.weather.timeOfDay = (this.weather.timeOfDay + 6) % 24;
    this.audio.playUIClick('mission');
    this.pushNotification(msg, 'success');
    this.emitHud();
  }

  public doPayNSprayRefuel(): void {
    if (!this.vehicles.playerVehicle) {
      this.pushNotification("Get inside a vehicle to use Pay 'n' Spray or EV Supercharger!", 'warning');
      return;
    }
    const palette = ['#0ea5e9', '#dc2626', '#f59e0b', '#10b981', '#0f172a', '#e2e8f0', '#9333ea'];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const res = this.vehicles.payNSprayRepairAndRefuel(color);
    this.streetRep.wipeVehiclePlates();
    this.audio.playUIClick('purchase');
    this.pushNotification(
      res.isEV
        ? `EV Supercharged 100% + Resprayed ${res.name}! Vehicle heat wiped.`
        : `Pay 'n' Spray Complete! ${res.name} repaired, refueled & plates wiped clean.`,
      'success'
    );
    this.emitHud();
  }

  public startAutoDriveToWaypoint(x: number, z: number, label: string): boolean {
    if (this.insideInterior) {
      this.pushNotification('Step outside first to launch Hyper-Driver Auto-Drive.', 'warning');
      return false;
    }
    this.setWaypoint(x, z, label);
    if (this.kingKong.isRidden) {
      this.kingKong.dismount(this._kongExitPos);
      this.player.isRidingKong = false;
      this.player.position.copy(this._kongExitPos);
    }
    if (this.godzilla.isRidden) {
      this.godzilla.dismount(this._godzillaExitPos);
      this.player.isRidingKong = false;
      this.player.position.copy(this._godzillaExitPos);
    }
    if (this.rockDrake.isRidden) {
      this.rockDrake.dismount(this._drakeExitPos);
      this.player.isRidingDrake = false;
      this.player.position.copy(this._drakeExitPos);
    }
    if (this.dinos.mountedDino) {
      this.mountOrDismountDino();
    }
    if (!this.vehicles.playerVehicle || this.vehicles.playerVehicle.spec.isAircraft) {
      if (this.vehicles.playerVehicle) {
        const exitPos = this.vehicles.exitVehicle();
        if (exitPos) this.player.position.copy(exitPos);
      }
      const clearSpawn = this.world.findNearestClearPoint(this.player.position.x, this.player.position.z, 3.4, 48);
      const rr = this.vehicles.summonRollsRoyce(clearSpawn.x, clearSpawn.z, this.player.yaw, this.world);
      rr.x = clearSpawn.x;
      rr.z = clearSpawn.z;
      rr.y = Math.max(0, this.world.groundHeightAt(clearSpawn.x, clearSpawn.z));
      rr.rig.root.position.set(rr.x, rr.y, rr.z);
      this.vehicles.enterVehicle(rr);
      this.player.setVisible(false);
      this.audio.playUIClick('door');
    }
    const res = this.vehicles.toggleChauffeurDrive(true);
    this.audio.playUIClick('purchase');
    this.pushNotification(
      `Hyper-Driver locked onto ${label} — high-speed zero-collision drive engaged! (Hold Shift for Turbo Overdrive)`,
      'success'
    );
    this.emitHud();
    return res.active;
  }

  public adjustRelationship(delta: number, reason?: string) {
    this.relationshipMeter = Math.max(0, Math.min(100, Math.round(this.relationshipMeter + delta)));
    if (reason) {
      this.pushNotification(`${reason} (Partner Bond ${this.relationshipMeter}%)`, delta >= 0 ? 'success' : 'warning');
    }
    this.emitHud();
  }

  public callPartnerBackup(): { ok: boolean; message: string } {
    if (this.insideInterior) {
      return { ok: false, message: 'Step outside so your partner can roll up beside you.' };
    }
    this.player.summonPartner(this.world);
    this.adjustRelationship(6);
    this.audio.playUIClick('mission');
    const partnerName = this.player.protagonist === 'spiderman' ? 'Maya Vance' : 'Spider-Man';
    const msg = `${partnerName} arrived to back you up! (Partner Bond ${this.relationshipMeter}%)`;
    this.pushNotification(msg, 'success');
    this.emitHud();
    return { ok: true, message: msg };
  }

  public callMechanicDelivery(specId = 'solaris_gt'): { ok: boolean; message: string } {
    const res = this.spawnVehicleFromPhone(specId, '#06b6d4');
    if (res.ok) {
      this.vehicles.refuelPlayerVehicle();
    }
    return res;
  }

  public callShadyHacker(): { ok: boolean; message: string } {
    const cost = 600;
    if (this.streetRep.streetHeatLevel <= 0 && !this.streetRep.profileSpotted) {
      return { ok: false, message: 'Cipher: Your street profile & CCTV logs are already clean.' };
    }
    if (!this.economy.spend(cost, 'Cipher Hacker: Scrub CCTV & Street Heat')) {
      const msg = `Need $${cost} cash to hire Cipher.`;
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    const res = this.streetRep.scrubOneTierByHacker();
    this.audio.playUIClick('purchase');
    this.pushNotification(res.message, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return res;
  }

  public toggleHeadphones(): boolean {
    this.audio.unlock();
    this.audio.headphonesOn = !this.audio.headphonesOn;
    this.audio.playUIClick('click');
    this.pushNotification(
      this.audio.headphonesOn
        ? `Headphones ON — Streaming ${this.audio.getStationName()} on foot`
        : 'Headphones OFF — Radio plays inside vehicles only',
      'info'
    );
    this.emitHud();
    return this.audio.headphonesOn;
  }

  public bookRideShare(x: number, z: number, label: string, fare = 120): { ok: boolean; message: string } {
    if (fare > 0 && !this.economy.spend(fare, `Solana Ride-Share to ${label}`)) {
      const msg = `Need $${fare} for Ride-Share to ${label}.`;
      this.pushNotification(msg, 'warning');
      return { ok: false, message: msg };
    }
    this.teleportToDistrict(x, 0, z, 0, label);
    const msg = `Solana Ride-Share dropped you at ${label} ($${fare}).`;
    this.pushNotification(msg, 'success');
    this.callbacks.onStateMutated();
    return { ok: true, message: msg };
  }

  public buyStock(symbol: StockSymbol, shares = 1): { ok: boolean; message: string } {
    const res = this.economy.buyStock(symbol, shares);
    this.audio.playUIClick(res.ok ? 'purchase' : 'hit');
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    if (res.ok) {
      this.saveGame();
      this.callbacks.onStateMutated();
      this.emitHud();
    }
    return res;
  }

  public sellStock(symbol: StockSymbol, shares = 1): { ok: boolean; message: string } {
    const res = this.economy.sellStock(symbol, shares);
    this.audio.playUIClick(res.ok ? 'purchase' : 'hit');
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    if (res.ok) {
      this.saveGame();
      this.callbacks.onStateMutated();
      this.emitHud();
    }
    return res;
  }

  public toggleFocus(): boolean {
    if (this.focusActive) {
      this.focusActive = false;
      this.audio.playFocusCue(false);
    } else if (this.focusMeter >= 15) {
      this.focusActive = true;
      this.audio.playFocusCue(true);
    } else {
      this.pushNotification('Focus meter recharging — drift, climb, or land shots to build Focus.', 'info');
      return false;
    }
    this.emitHud();
    return this.focusActive;
  }

  public toggleShoulder(): 'right' | 'left' {
    const side = this.cameraCtrl.toggleShoulder();
    this.audio.playUIClick('click');
    this.pushNotification(`Tactical Shoulder: ${side.toUpperCase()}`, 'info');
    this.emitHud();
    return side;
  }

  public toggleVehicleDoors(): boolean {
    const open = this.vehicles.togglePlayerDoors();
    this.audio.playUIClick('door');
    this.pushNotification(
      open ? 'Car doors swung OPEN — brush past street props & obstacles!' : 'Car doors closed.',
      'info'
    );
    this.emitHud();
    return open;
  }

  public refuelActiveVehicle(): boolean {
    const veh = this.vehicles.playerVehicle;
    if (!veh) return false;
    if (veh.fuel >= 98) {
      this.pushNotification('Fuel tank is already full!', 'info');
      return false;
    }
    const cost = Math.max(15, Math.round((100 - veh.fuel) * 0.65));
    if (!this.economy.spend(cost, `Gas Station Refuel (${veh.spec.name})`)) {
      this.pushNotification(`Need $${cost} to top off fuel.`, 'warning');
      return false;
    }
    this.vehicles.refuelPlayerVehicle();
    this.audio.playUIClick('purchase');
    this.pushNotification(`Tank filled to 100% (-$${cost}).`, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return true;
  }

  public openNearVehicleTrunk(): boolean {
    const near = this.vehicles.findNearestTrunkVehicle(this.player.position.x, this.player.position.z, 5.2);
    if (!near) return false;
    near.trunkOpen = true;
    this.nearTrunkVehicleId = near.id;
    this.audio.playUIClick('door');
    this.callbacks.onToggleTrunk?.();
    this.emitHud();
    return true;
  }

  public closeNearVehicleTrunk() {
    if (this.nearTrunkVehicleId) {
      const v = this.vehicles.vehicles.find((veh) => veh.id === this.nearTrunkVehicleId);
      if (v) v.trunkOpen = false;
    }
    this.emitHud();
  }

  public moveWeaponToTrunk(id: WeaponId): { ok: boolean; message: string } {
    const res = this.weapons.moveWeaponToTrunk(id);
    if (res.ok) {
      this.player.setWeaponVisual(this.weapons.equipped);
      this.audio.playUIClick('click');
      this.callbacks.onStateMutated();
      this.emitHud();
    }
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    return res;
  }

  public retrieveWeaponFromTrunk(id: WeaponId): { ok: boolean; message: string } {
    const res = this.weapons.retrieveWeaponFromTrunk(id);
    if (res.ok) {
      this.player.setWeaponVisual(this.weapons.equipped);
      this.audio.playUIClick('click');
      this.callbacks.onStateMutated();
      this.emitHud();
    }
    this.pushNotification(res.message, res.ok ? 'success' : 'warning');
    return res;
  }

  public stashLootInTrunk(): { ok: boolean; message: string } {
    const v =
      this.vehicles.vehicles.find((veh) => veh.id === this.nearTrunkVehicleId) ||
      this.vehicles.findNearestTrunkVehicle(this.player.position.x, this.player.position.z, 5.5);
    if (!v) return { ok: false, message: 'Stand behind a vehicle trunk to stash loot.' };
    if (this.economy.dirtyLoot <= 0) return { ok: false, message: 'No dirty loot on person to stash.' };
    const amt = this.economy.dirtyLoot;
    this.economy.dirtyLoot = 0;
    v.trunkLoot += amt;
    this.audio.playUIClick('purchase');
    const msg = `Stashed $${amt.toLocaleString()} loot in ${v.spec.name} trunk!`;
    this.pushNotification(msg, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: true, message: msg };
  }

  public retrieveLootFromTrunk(): { ok: boolean; message: string } {
    const v =
      this.vehicles.vehicles.find((veh) => veh.id === this.nearTrunkVehicleId) ||
      this.vehicles.findNearestTrunkVehicle(this.player.position.x, this.player.position.z, 5.5);
    if (!v || v.trunkLoot <= 0) return { ok: false, message: 'No loot stored in this trunk.' };
    const amt = v.trunkLoot;
    v.trunkLoot = 0;
    this.economy.dirtyLoot += amt;
    this.audio.playCashSteal();
    const msg = `Retrieved $${amt.toLocaleString()} loot from ${v.spec.name} trunk.`;
    this.pushNotification(msg, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return { ok: true, message: msg };
  }

  public quickAlleyDisguiseSwap() {
    const owned = this.economy.ownedOutfits.length > 1
      ? this.economy.ownedOutfits
      : OUTFIT_CATALOG.slice(0, 4).map((o) => o.id);
    const curIdx = owned.indexOf(this.player.currentOutfitId);
    const nextId = owned[(curIdx + 1) % owned.length];
    this.player.setOutfit(nextId);
    const heatMsg = this.streetRep.onOutfitChanged(nextId);
    const outfitName = OUTFIT_CATALOG.find((o) => o.id === nextId)?.name || nextId;
    this.audio.playUIClick('purchase');
    this.pushNotification(
      heatMsg ? `Alley Duffel Swap -> ${outfitName}. ${heatMsg}` : `Changed into ${outfitName} in the shaded alley.`,
      'success'
    );
    this.callbacks.onStateMutated();
    this.emitHud();
  }

  public callKingKong() {
    this.audio.unlock();
    if (this.kingKong.isRidden) {
      this.kingKong.triggerChestBeatSmash(this.audio, this.cameraCtrl, this.vfx, this.vehicles);
      this.pushNotification('KING KONG CHEST-BEAT SMASH!', 'success');
    } else {
      this.kingKong.callToPlayer(this.player.position.x, this.player.position.z, this.audio);
      this.pushNotification('King Kong heard your call and is bounding over! Press [E] near Kong to ride.', 'success');
    }
    this.emitHud();
  }

  public triggerKongSmash() {
    if (!this.kingKong.isRidden) {
      this.callKingKong();
      return;
    }
    this.audio.unlock();
    if (
      this.kingKong.triggerChestBeatSmash(
        this.audio,
        this.cameraCtrl,
        this.vfx,
        this.vehicles,
        (sx, sz, radius) => {
          this.world.neonBoardwalk.knockPropsInRadius(sx, sz, radius, 14, 14);
          this.npcs.scatterNPCsInRadius(sx, sz, radius);
        }
      )
    ) {
      this.pushNotification('KING KONG CHEST-BEAT SMASH!', 'success');
    }
    this.emitHud();
  }

  public mountOrDismountKong() {
    this.audio.unlock();
    if (this.kingKong.isRidden) {
      this.kingKong.dismount(this._kongExitPos);
      this.player.isRidingKong = false;
      this.player.position.copy(this._kongExitPos);
      this.player.velocity.set(Math.cos(this.kingKong.yaw) * 8, 12, -Math.sin(this.kingKong.yaw) * 8);
      this.player.isGrounded = false;
      this.pushNotification('Dismounted King Kong! Hold [Q] or [Space] to web-swing!', 'info');
      this.emitHud();
      return;
    }
    if (this.vehicles.playerVehicle || this.insideInterior) return;
    this.kingKong.mount(this.audio);
    this.player.isRidingKong = true;
    this.pushNotification('RIDING KING KONG! WASD Run · Shift Charge · Space Mega-Leap · Click Chest-Beat Smash · E Dismount', 'success');
    this.emitHud();
  }

  public callGodzilla() {
    this.audio.unlock();
    if (this.insideInterior) {
      this.pushNotification('Step outside to summon Godzilla.', 'warning');
      return;
    }
    if (this.godzilla.isRidden) {
      this.triggerGodzillaPulse();
      return;
    }
    this.godzilla.callToPlayer(this.player.position.x, this.player.position.z, this.audio);
    this.pushNotification('TITANUS GOJIRA summoned! Approach and press [F] or [E] to mount Godzilla!', 'success');
    this.emitHud();
  }

  public mountOrDismountGodzilla() {
    this.audio.unlock();
    if (this.godzilla.isRidden) {
      this.godzilla.dismount(this._godzillaExitPos);
      this.player.isRidingKong = false;
      this.player.position.copy(this._godzillaExitPos);
      this.player.velocity.set(Math.cos(this.godzilla.yaw) * 8, 12, -Math.sin(this.godzilla.yaw) * 8);
      this.player.isGrounded = false;
      this.pushNotification('Dismounted Godzilla! Press [8] anytime to summon the Kaiju.', 'info');
      this.emitHud();
      return;
    }
    if (this.vehicles.playerVehicle || this.insideInterior || this.kingKong.isRidden || this.rockDrake.isRidden || this.dinos.mountedDino) return;
    this.godzilla.mount(this.audio);
    this.player.isRidingKong = true;
    this.pushNotification(
      'RIDING GODZILLA! LMB Atomic Breath · RMB / Q Nuclear Pulse · Space Titan Leap · F Dismount',
      'success'
    );
    this.emitHud();
  }

  public triggerGodzillaBreath(): boolean {
    if (!this.godzilla.isRidden) {
      this.callGodzilla();
      return false;
    }
    this.audio.unlock();
    const ok = this.godzilla.triggerAtomicBreath(this.audio);
    if (ok) {
      this.pushNotification('GODZILLA ATOMIC BREATH CHARGING!', 'success');
    } else {
      this.pushNotification('Atomic Energy recharging...', 'info');
    }
    this.emitHud();
    return ok;
  }

  public triggerGodzillaPulse(): boolean {
    if (!this.godzilla.isRidden) return false;
    this.audio.unlock();
    const ok = this.godzilla.triggerNuclearPulse(
      this.audio,
      this.cameraCtrl,
      this.vfx,
      this.vehicles,
      (gx, gy, gz, radius) => {
        this.world.neonBoardwalk.knockPropsInRadius(gx, gz, radius, 18, 18);
        this.npcs.scatterNPCsInRadius(gx, gz, radius);
        this.physics.applyExplosionImpulse(gx, gy + 2, gz, radius, 45);
      }
    );
    if (ok) {
      this.pushNotification('CERULEAN NUCLEAR PULSE SHOCKWAVE!', 'success');
    }
    this.emitHud();
    return ok;
  }

  public callRockDrake() {
    this.audio.unlock();
    if (this.insideInterior) {
      this.pushNotification('Step outside to summon your Rock Drake.', 'warning');
      return;
    }
    this.rockDrake.callToPlayer(
      this.player.position.x,
      this.player.position.y,
      this.player.position.z,
      this.world,
      this.audio
    );
    this.pushNotification(
      this.rockDrake.isRidden
        ? 'Rock Drake unleashes a feathered predator trill!'
        : 'Rock Drake summoned nearby! Press [E] next to it to mount.',
      'success'
    );
    this.emitHud();
  }

  public mountOrDismountDrake() {
    this.audio.unlock();
    if (this.rockDrake.isRidden) {
      this.rockDrake.dismount(this._drakeExitPos);
      this.player.isRidingDrake = false;
      this.player.position.copy(this._drakeExitPos);
      this.player.velocity.set(Math.cos(this.rockDrake.yaw) * 4, 5.5, -Math.sin(this.rockDrake.yaw) * 4);
      this.player.isGrounded = false;
      this.pushNotification('Dismounted Rock Drake. Press [7] anytime to summon it back.', 'info');
      this.emitHud();
      return;
    }
    if (this.vehicles.playerVehicle || this.insideInterior || this.kingKong.isRidden) return;
    this.rockDrake.mount(this.audio);
    this.player.isRidingDrake = true;
    this.pushNotification(
      'MOUNTED ROCK DRAKE! Space (Air) Glide · Right-Click Climb/Detach Wall · Left-Click Target Dash · E Dismount',
      'success'
    );
    this.emitHud();
  }

  public triggerDrakeDash(): boolean {
    if (!this.rockDrake.isRidden) return false;
    this.audio.unlock();
    return this.rockDrake.handleLeftClickDash(this.audio, this.cameraCtrl, this.vfx);
  }

  public triggerDrakeClimbToggle(): boolean {
    if (!this.rockDrake.isRidden) return false;
    this.audio.unlock();
    return this.rockDrake.handleRightClickClimb(this.world, this.audio, this.vfx);
  }

  public mountOrDismountDino(target?: DinoEntity) {
    this.audio.unlock();
    if (this.dinos.mountedDino) {
      const prev = this.dinos.dismountCurrent(this._dinoExitPos, this.world);
      this.weather.setNightVision(false);
      this.player.isRidingDrake = false;
      this.player.position.copy(this._dinoExitPos);
      this.player.velocity.set(0, 3.5, 0);
      this.player.isGrounded = false;
      this.player.setVisible(true);
      this.pushNotification(
        prev ? `Dismounted ${prev.spec.name}.` : 'Dismounted creature.',
        'info'
      );
      this.emitHud();
      return;
    }
    if (this.vehicles.playerVehicle || this.insideInterior || this.kingKong.isRidden || this.rockDrake.isRidden) return;
    const dino =
      target ||
      this.dinos.findNearestRideableDino(
        this.player.position.x,
        this.player.position.y,
        this.player.position.z
      );
    if (!dino) return;
    if (this.dinos.mountDino(dino, this.audio)) {
      this.player.isRidingDrake = true;
      const abilityHints = [
        `LMB ${dino.spec.primaryLabel}`,
        `RMB ${dino.spec.secondaryLabel}`,
        dino.spec.specialLabel ? `Q ${dino.spec.specialLabel}` : null,
        dino.spec.ultLabel ? `R ${dino.spec.ultLabel}` : null,
        'F Dismount',
      ]
        .filter(Boolean)
        .join(' · ');
      this.pushNotification(`MOUNTED ${dino.spec.name.toUpperCase()}! ${abilityHints}`, 'success');
      this.emitHud();
    }
  }

  public triggerDinoPrimary(): boolean {
    if (!this.dinos.mountedDino) return false;
    this.audio.unlock();
    return this.dinos.triggerPrimaryAction(this.cameraCtrl, this.world, this.audio, this.vfx);
  }

  public triggerDinoSecondary(): boolean {
    if (!this.dinos.mountedDino) return false;
    this.audio.unlock();
    return this.dinos.triggerSecondaryAction(this.cameraCtrl, this.world, this.audio, this.vfx);
  }

  public triggerDinoSpecial(): boolean {
    if (!this.dinos.mountedDino) return false;
    this.audio.unlock();
    const ok = this.dinos.triggerSpecialAction(this.input, this.cameraCtrl, this.audio, this.vfx);
    if (ok) this.emitHud();
    return ok;
  }

  public triggerDinoUlt(): boolean {
    if (!this.dinos.mountedDino) return false;
    this.audio.unlock();
    const ok = this.dinos.triggerUltAction(this.cameraCtrl, this.audio, this.vfx);
    if (ok) this.emitHud();
    return ok;
  }

  public triggerWebZipAction() {
    if (this.vehicles.playerVehicle || this.insideInterior || this.kingKong.isRidden || this.godzilla.isRidden || this.rockDrake.isRidden || this.dinos.mountedDino) return;
    this.audio.unlock();
    this.player.triggerWebZip(
      this.cameraCtrl.yaw,
      this.cameraCtrl.pitch,
      this.world,
      this.audio,
      this.kingKong.getWebTargetPoint()
    );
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
    this.input.webSwing = false;
    this.input.webZip = false;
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
    // Zero-Conflict Menu Keys: [Tab] = iPhone Duo, [\] = Fold/Unfold Duo, [M] = Full Map, [I] = Inventory
    if (code === 'Tab' && !this.paused && !this.modalOpen) {
      e.preventDefault();
      this.callbacks.onTogglePhone();
      return;
    }
    if (code === 'Backslash' && this.phoneOpen && !this.paused && !this.modalOpen) {
      e.preventDefault();
      this.callbacks.onTogglePhoneFold?.();
      return;
    }
    if (code === 'KeyM' && !this.paused && (!this.modalOpen || this.phoneOpen)) {
      e.preventDefault();
      this.callbacks.onToggleMap();
      return;
    }
    if (code === 'KeyI' && !this.paused && (!this.modalOpen || this.phoneOpen)) {
      e.preventDefault();
      this.callbacks.onToggleInventory();
      return;
    }
    if (code === 'F9' && !this.paused && this.multiplayer.isInRoom()) {
      e.preventDefault();
      this.callbacks.onToggleScoreboard?.();
      return;
    }

    if (this.paused || this.modalOpen) return;

    // Complete 1-to-1 Zero-Conflict Keyboard Dispatch (Every letter A-Z & symbol has ONE dedicated action)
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
        if (
          !this.input.jump &&
          !this.vehicles.playerVehicle &&
          !this.dinos.mountedDino &&
          !this.rockDrake.isRidden &&
          !this.godzilla.isRidden &&
          !this.kingKong.isRidden &&
          !this.insideInterior &&
          this.avengers.activeSuit !== 'none' &&
          !this.player.isGrounded
        ) {
          const suitSpec = this.avengers.getCurrentSpec();
          if (suitSpec?.canFly) {
            this.toggleSuitFlight();
          }
        }
        this.input.jump = true;
        break;
      case 'KeyC':
        // [C] = Crouch / Prone on foot ONLY
        if (!this.vehicles.playerVehicle) {
          this.input.crouch = true;
        }
        break;
      case 'ControlLeft':
        // [Left Ctrl] = Duck Below Dashboard in vehicle ONLY
        if (this.vehicles.playerVehicle && !this.vehicles.playerVehicle.spec.isAircraft) {
          this.toggleDashboardDuck();
        }
        break;
      case 'KeyL':
        // [L] = Aircraft Landing Gear ONLY
        if (this.vehicles.playerVehicle?.spec.isAircraft) {
          const down = this.vehicles.toggleLandingGear();
          this.audio.playUIClick('click');
          this.pushNotification(`Landing Gear: ${down ? 'EXTENDED' : 'RETRACTED'}`, 'info');
        }
        break;
      case 'Semicolon':
        // [;] = Partner Affection / Hug ONLY
        if (!this.vehicles.playerVehicle) {
          this.triggerPartnerAffection();
        }
        break;
      case 'KeyP':
        // [P] = Cycle Camera View ONLY
        this.cycleCameraMode();
        break;
      case 'KeyB':
        // [B] = Toggle Disguise Mask ONLY
        this.toggleDisguiseMask();
        break;
      case 'BracketRight':
        // []] = Cycle Car Radio Station ONLY
        this.cycleRadioStation();
        break;
      case 'KeyV':
        // [V] = Spider-Man Web Zip ONLY
        if (!this.vehicles.playerVehicle) {
          this.triggerWebZipAction();
        }
        break;
      case 'KeyH':
        // [H] = Vehicle Horn ONLY
        if (this.vehicles.playerVehicle) {
          this.audio.playHorn();
          this.npcs.alertNearbyNPCs(this.player.position.x, this.player.position.z, 18);
        }
        break;
      case 'KeyX':
        // [X] = Throw Quick Frag Grenade ONLY
        if (!this.vehicles.playerVehicle) {
          this.throwQuickGrenade();
        }
        break;
      case 'KeyG':
        // [G] = Toggle Emotes Bar ONLY
        if (!this.vehicles.playerVehicle) {
          this.callbacks.onToggleEmotes();
        }
        break;
      case 'KeyQ':
        // [Q] = Dino Special Ability OR Godzilla Nuclear Pulse OR Avengers Signature OR Spider-Man Web Swing
        if (this.dinos.mountedDino) {
          this.triggerDinoSpecial();
        } else if (this.godzilla.isRidden) {
          this.triggerGodzillaPulse();
        } else if (!this.vehicles.playerVehicle && !this.insideInterior && this.avengers.activeSuit !== 'none' && this.weapons.equipped === 'unarmed') {
          this.triggerSuitPower('signature');
        } else if (!this.vehicles.playerVehicle) {
          this.input.webSwing = true;
        }
        break;
      case 'BracketLeft':
        // [[] = Switch Aim Shoulder ONLY
        if (!this.vehicles.playerVehicle) {
          this.toggleShoulder();
        }
        break;
      case 'KeyZ':
        // [Z] = Focus Mode (Bullet Time / Dead Eye) ONLY
        e.preventDefault();
        this.toggleFocus();
        break;
      case 'KeyN':
        // [N] = Switch Protagonist ONLY
        this.switchProtagonist();
        break;
      case 'KeyJ':
        // [J] = Hyper-Driver / Chauffeur Auto-Drive ONLY
        if (this.vehicles.playerVehicle) {
          this.toggleChauffeurDrive();
        } else if (this.customWaypoint) {
          this.startAutoDriveToWaypoint(this.customWaypoint.x, this.customWaypoint.z, this.customWaypoint.label);
        } else {
          this.pushNotification('Set a destination on Map [M], then press [J] for High-Speed Hyper-Driver!', 'info');
        }
        break;
      case 'Equal':
        // [=] = Summon Sheru Bhai Rolls-Royce VIP ONLY
        this.summonSheruRollsRoyce();
        break;
      case 'KeyO':
        // [O] = Toggle Vehicle Doors / Hood ONLY
        if (this.vehicles.playerVehicle) {
          this.toggleVehicleDoors();
        }
        break;
      case 'KeyT':
        // [T] = Open Vehicle Trunk Storage ONLY
        if (!this.vehicles.playerVehicle && !this.insideInterior) {
          if (!this.openNearVehicleTrunk()) {
            this.pushNotification('Stand near the back of a car to open its trunk [T].', 'info');
          }
        }
        break;
      case 'Comma':
        // [,] = Rob Store Register / Vault ONLY
        this.handleRobAttempt();
        break;
      case 'Period':
        // [.] = Pickpocket Nearby NPC ONLY
        this.handlePickpocketAttempt();
        break;
      case 'KeyK':
        // [K] = Summon Friendly King Kong ONLY
        this.callKingKong();
        break;
      case 'KeyE':
        // [E] = Primary World Interact & Mount/Dismount Rock Drake / Godzilla
        if (this.rockDrake.isRidden) {
          this.mountOrDismountDrake();
        } else if (this.godzilla.isRidden) {
          this.mountOrDismountGodzilla();
        } else if (!this.kingKong.isRidden) {
          this.handleInteract();
        }
        break;
      case 'KeyF':
        // [F] = Universal Instant Dino / Godzilla / Kong Riding & Dismounting / Vehicle Enter & Exit
        if (this.dinos.mountedDino) {
          this.mountOrDismountDino();
        } else if (this.rockDrake.isRidden) {
          this.mountOrDismountDrake();
        } else if (this.godzilla.isRidden) {
          this.mountOrDismountGodzilla();
        } else if (this.kingKong.isRidden) {
          this.mountOrDismountKong();
        } else if (this.vehicles.playerVehicle) {
          this.handleExitVehicle();
        } else {
          const nearDino = !this.insideInterior
            ? this.dinos.findNearestRideableDino(this.player.position.x, this.player.position.y, this.player.position.z)
            : null;
          const distGodzilla = !this.insideInterior
            ? Math.hypot(this.godzilla.position.x - this.player.position.x, this.godzilla.position.z - this.player.position.z)
            : 9999;
          if (nearDino) {
            this.mountOrDismountDino(nearDino);
          } else if (distGodzilla < 18.5) {
            this.mountOrDismountGodzilla();
          } else if (this.currentPrompt?.actionType === 'enter_vehicle') {
            this.handleInteract();
          } else {
            const nearVeh = this.vehicles.findNearestVehicle(this.player.position.x, this.player.position.z, 5.2);
            if (nearVeh) {
              this.currentPrompt = {
                key: 'F',
                label: `Enter ${nearVeh.spec.name}`,
                actionType: 'enter_vehicle',
                targetId: nearVeh.id,
              };
              this.handleInteract();
            }
          }
        }
        break;
      case 'KeyR':
        // [R] = Dino Ultimate OR Avengers Suit Ultimate OR Reload Weapon
        if (this.dinos.mountedDino) {
          this.triggerDinoUlt();
        } else if (!this.vehicles.playerVehicle && !this.insideInterior && this.avengers.activeSuit !== 'none' && this.weapons.equipped === 'unarmed') {
          this.triggerSuitPower('ultimate');
        } else if (this.weapons.startReload()) {
          this.pushNotification('Reloading weapon...', 'info');
        }
        break;
      case 'KeyY':
        // [Y] = Toggle Crew / Bodyguards Mode ONLY
        this.toggleCrewMode();
        break;
      case 'KeyU':
        // [U] = Regroup Crew / Bodyguards ONLY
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
      case 'Digit7':
        // [7] = Summon ARK Rock Drake Mount
        this.callRockDrake();
        break;
      case 'Digit8':
        // [8] = Summon Rideable Godzilla Kaiju
        this.callGodzilla();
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
        this.input.webSwing = false;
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
        } else if (this.dinos.mountedDino) {
          this.triggerDinoPrimary();
        } else if (this.rockDrake.isRidden) {
          this.triggerDrakeDash();
        } else if (this.godzilla.isRidden) {
          this.triggerGodzillaBreath();
        } else if (this.kingKong.isRidden) {
          this.triggerKongSmash();
        } else if (!this.insideInterior) {
          if (this.weapons.equipped === 'unarmed') {
            if (this.avengers.activeSuit !== 'none') {
              this.triggerSuitPower('primary');
            } else {
              this.triggerWebZipAction();
            }
          } else {
            this.input.fire = true;
          }
        }
      }
    } else if (e.button === 2 && !this.phoneOpen) {
      if (this.dinos.mountedDino) {
        this.triggerDinoSecondary();
      } else if (this.rockDrake.isRidden) {
        this.triggerDrakeClimbToggle();
      } else if (this.godzilla.isRidden) {
        this.triggerGodzillaPulse();
      } else if (!this.vehicles.playerVehicle && !this.insideInterior && this.weapons.equipped === 'unarmed') {
        if (this.avengers.activeSuit !== 'none') {
          this.triggerSuitPower('signature');
        } else {
          this.input.webSwing = true;
        }
      } else {
        this.input.aim = true;
      }
    }
  }

  private onMouseUp(e: MouseEvent) {
    if (performance.now() - this.lastTouchTimestamp < 650) return;
    if (e.button === 0) {
      this.isMouseDragging = false;
      this.input.fire = false;
    } else if (e.button === 2) {
      this.input.aim = false;
      this.input.webSwing = false;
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
    if (this.currentPrompt?.secondaryKey === ',') {
      this.handleRobAttempt();
    } else if (this.currentPrompt?.secondaryKey === '.') {
      this.handlePickpocketAttempt();
    } else if (this.currentPrompt?.secondaryKey === 'T') {
      this.openNearVehicleTrunk();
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

  public triggerHyperDriverToWaypoint(): boolean {
    if (!this.started || this.paused || this.modalOpen) return false;
    this.audio.unlock();
    const veh = this.vehicles.playerVehicle;
    if (veh && veh.chauffeurActive) {
      veh.chauffeurActive = false;
      this.pushNotification('Hyper-Driver Autopilot disengaged.', 'info');
      this.emitHud();
      return false;
    }
    if (this.customWaypoint) {
      return this.startAutoDriveToWaypoint(this.customWaypoint.x, this.customWaypoint.z, this.customWaypoint.label);
    }
    this.pushNotification('Pin a destination on the Map first to launch Hyper-Driver!', 'warning');
    return false;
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
    this.cameraCtrl.resize(w, h);
    this.renderer.setSize(w, h);
    if (this.composer) {
      const pr = this.renderer.getPixelRatio();
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.postPass?.setSize(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)));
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
    if (this.dinos.mountedDino) this.mountOrDismountDino();
    if (this.rockDrake.isRidden) {
      this.rockDrake.dismount(this._drakeExitPos);
      this.player.isRidingDrake = false;
    }
    if (this.godzilla.isRidden) {
      this.godzilla.dismount(this._godzillaExitPos);
      this.player.isRidingKong = false;
    }
    if (this.kingKong.isRidden) {
      this.kingKong.dismount(this._kongExitPos);
      this.player.isRidingKong = false;
    }
    this.avengers.isFlying = false;
    this.weather.setNightVision(false);
    this.player.setVisible(true);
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

  public launchPreset(presetId: QuickLaunchPresetId) {
    this.audio.unlock();
    if (this.vehicles.playerVehicle) this.handleExitVehicle();
    if (this.dinos.mountedDino) this.mountOrDismountDino();
    if (this.rockDrake.isRidden) {
      this.rockDrake.dismount(this._drakeExitPos);
      this.player.isRidingDrake = false;
    }
    if (this.godzilla.isRidden) {
      this.godzilla.dismount(this._godzillaExitPos);
      this.player.isRidingKong = false;
    }
    if (this.kingKong.isRidden) {
      this.kingKong.dismount(this._kongExitPos);
      this.player.isRidingKong = false;
    }
    this.avengers.isFlying = false;
    this.weather.setNightVision(false);
    this.insideInterior = null;
    this.world.interiorGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.vfx.setVisible(true);
    this.physics.setVisible(true);
    this.player.setVisible(true);

    let x = 152;
    let y = 0;
    let z = 18;
    let yaw = Math.PI / 2;
    let label = 'Vice City Neon Boardwalk';

    if (presetId === 'vice_hustle') {
      if (this.avengers.activeSuit !== 'none') this.equipAvengersSuit('none');
      this.player.switchProtagonist('spiderman');
      this.startMission('story_01_arrival');
    } else if (presetId === 'avengers_patrol') {
      x = 395;
      y = 0.2;
      z = -454;
      yaw = Math.PI;
      label = 'Avengers Tower Stark Armory';
      this.equipAvengersSuit('iron_man');
      this.startMission('campaign_02_stark_avenger');
    } else if (presetId === 'kerala_hypertrack') {
      x = 1278;
      y = 1.4;
      z = -60;
      yaw = Math.PI / 2;
      label = 'Kerala BJP Emporium & Kochi Port';
      if (this.avengers.activeSuit !== 'none') this.equipAvengersSuit('none');
      this.startMission('campaign_01_avengers_kerala');
    } else if (presetId === 'fjordur_drake') {
      x = 1355;
      y = 5.5;
      z = -725;
      yaw = Math.PI * 0.25;
      label = 'Fjordur — Vardiland Rock Drake Ridge';
      if (this.avengers.activeSuit !== 'none') this.equipAvengersSuit('none');
      this.startMission('campaign_03_fjordur_runes');
    } else if (presetId === 'titan_clash') {
      x = 665;
      y = 0.2;
      z = -165;
      yaw = Math.PI;
      label = 'Titan Kaiju Arena';
      if (this.avengers.activeSuit !== 'none') this.equipAvengersSuit('none');
    } else if (presetId === 'sheru_drift') {
      x = 820;
      y = 0;
      z = -560;
      yaw = Math.PI;
      label = 'Apex Pro Drift Arena';
      if (this.avengers.activeSuit !== 'none') this.equipAvengersSuit('none');
      this.player.switchProtagonist('sheru_bhai');
      this.npcs.setSheruBodyguardMode(true, x, z, yaw, this.world);
      this.startMission('campaign_04_apex_grand_tour');
    }

    const gy = Math.max(y, this.world.groundHeightAt(x, z));
    this.player.teleport(x, gy, z, yaw);
    this.cameraCtrl.yaw = yaw + Math.PI;
    this.cameraCtrl.pitch = 0.04;
    this.cameraCtrl.snapTo(this.player.position);

    if (presetId === 'kerala_hypertrack') {
      this.vehicles.spawnVehicleNearPlayer('apex_mach10000', x, z, yaw, this.world, '#06b6d4');
    } else if (presetId === 'sheru_drift') {
      this.vehicles.spawnVehicleNearPlayer('drift_skyline', x, z, yaw, this.world, '#f59e0b');
      this.vehicles.summonRollsRoyce(x, z, yaw, this.world);
    } else if (presetId === 'fjordur_drake') {
      this.rockDrake.callToPlayer(x, gy, z, this.world, this.audio);
    } else if (presetId === 'titan_clash') {
      this.startTitanArenaMatch();
    } else if (!this.vehicles.findNearestVehicle(x, z, 24)) {
      this.vehicles.spawnVehicleNearPlayer('solaris_gt', x, z, yaw, this.world, '#06b6d4');
    }

    if (this.npcs.crewMode === 'follow') {
      this.npcs.regroupCrew(x, z, yaw, this.world);
    }
    this.startGame();
    this.saveGame(false);
    this.pushNotification(`Quick-Launch: ${label}`, 'success');
    this.callbacks.onStateMutated();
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
    this.world.neonBoardwalk.knockPropsInRadius(hitX, hitZ, 12, dirX * 12, dirZ * 12);
    this.reportStreetAction(isTank ? 2.0 : 1.5, 'heavy ordnance blast', `Massive blast spotted near ${this.world.getDistrictAt(hitX, hitZ).name}! #SolanaBayLive`);

    if (this.multiplayer.isInRoom() && this.multiplayer.status === 'playing') {
      const hitRemotes = this.remotePlayers.findPlayersInRadius(hitX, hitY, hitZ, 12);
      const primaryTarget = hitRemotes[0];
      this.multiplayer.fireShot({
        weapon: isTank ? 'tank_cannon' : 'aircraft_cannon',
        suit: this.avengers.activeSuit,
        origin: [v.x, v.y + 1.8, v.z],
        dir: [dirX, dirY, dirZ],
        hitPoint: [hitX, hitY, hitZ],
        targetId: primaryTarget?.id,
        isArea: true,
        radius: 12,
      });
    }
  }

  private handlePickpocketAttempt() {
    if (this.vehicles.playerVehicle || this.insideInterior) return;
    const res = this.npcs.pickpocketNearestNPC(this.player.position.x, this.player.position.z, 3.6);
    if (!res) {
      this.pushNotification('Move closer to a pedestrian to pickpocket [.].', 'info');
      return;
    }
    this.economy.addDirtyLoot(res.cash);
    this.audio.playCashSteal();
    this.pushNotification(`Pickpocketed $${res.cash} from ${res.npc.name}! Fence at Bayside Pawn.`, 'success');
    this.reportStreetAction(0.7, 'street pickpocket');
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
    this.reportStreetAction(
      maxLoot >= 5000 ? 2.2 : 1.3,
      `${shopName} register heist`,
      `Wild heist going down at ${shopName} right now! Crowd pulling out phones! #ViceBoardwalk`
    );
    this.pushNotification(`ALARM TRIGGERED at ${shopName}! Hold position to crack the loot.`, 'warning');
    this.emitHud();
  }

  private handleInteract() {
    if (!this.currentPrompt) return;
    const p = this.currentPrompt;
    this.audio.unlock();

    if (p.actionType === 'open_trunk') {
      this.openNearVehicleTrunk();
      return;
    }

    if (p.actionType === 'refuel_vehicle') {
      this.refuelActiveVehicle();
      return;
    }

    if (p.actionType === 'alley_disguise') {
      this.quickAlleyDisguiseSwap();
      return;
    }

    if (p.actionType === 'ride_kong') {
      this.mountOrDismountKong();
      return;
    }

    if (p.actionType === 'ride_godzilla') {
      this.mountOrDismountGodzilla();
      return;
    }

    if (p.actionType === 'ride_drake') {
      this.mountOrDismountDrake();
      return;
    }

    if (p.actionType === 'ride_dino') {
      const target = this.dinos.dinos.find((d) => d.id === p.targetId);
      this.mountOrDismountDino(target);
      return;
    }

    if (p.actionType === 'equip_suit') {
      const suitId = p.targetId as AvengersSuitId;
      this.equipAvengersSuit(suitId);
      return;
    }

    if (p.actionType === 'arena_control') {
      this.startTitanArenaMatch();
      return;
    }

    if (p.actionType === 'board_train') {
      const target = this.world.getTrainFastTravelTarget(this.player.position.x, this.player.position.z);
      if (target) {
        this.player.teleport(target.x, target.y, target.z, 0);
        this.cameraCtrl.snapTo(this.player.position);
        this.audio.playUIClick('mission');
        this.pushNotification(`Express Train arrived at ${target.destinationName}!`, 'success');
        this.emitHud();
      }
      return;
    }

    if (p.actionType === 'kerala_chaya') {
      const isDileeshan = p.targetId === 'dileeshan';
      const cost = isDileeshan ? 20 : 15;
      this.economy.spend(
        cost,
        isDileeshan ? "Dileeshan's Chaya & Pazhampori" : 'Milma Chaya & Peda'
      );
      this.player.health = this.player.maxHealth;
      this.player.stamina = this.player.maxStamina;
      this.player.hunger = this.player.maxHunger;
      this.player.overheal = Math.min(this.player.maxOverheal, this.player.overheal + (isDileeshan ? 35 : 28));
      this.player.fatigue = Math.max(0, this.player.fatigue - 25);
      this.audio.playUIClick('purchase');
      this.pushNotification(
        isDileeshan
          ? "Dileeshan's Chaya: Hot Samovar Chaya & crispy Pazhampori! Full Health + Overheal boost!"
          : 'Milma Booth: Fresh Milma Chaya, Peda & chilled Sip-Up! Full Health + Overheal boost!',
        'success'
      );
      this.emitHud();
      return;
    }

    if (p.actionType === 'enter_vehicle') {
      const v = this.vehicles.vehicles.find((veh) => veh.id === p.targetId);
      if (v) {
        const wasTraffic = v.isTraffic;
        if (wasTraffic) {
          this.npcs.ejectDriverNear(v.x, v.z, v.yaw);
        }
        this.vehicles.enterVehicle(v);
        this.player.setVisible(false);
        this.audio.playUIClick('door');
        const swapMsg = this.streetRep.onVehicleSwapped(v.id);
        const hint = v.spec.isAircraft
          ? 'W/S Throttle · Space/C Pitch · A/D Roll · L Gear · F Exit'
          : v.spec.category === 'tank'
          ? 'Left Click / Q Fire Cannon · WASD Drive · F Exit'
          : 'Space Drift · Shift Nitro · O Doors · F Exit';
        this.pushNotification(
          swapMsg
            ? `${wasTraffic ? 'Hijacked' : 'Entered'} ${v.spec.name}! ${swapMsg}`
            : `${wasTraffic ? 'Hijacked' : 'Entered'} ${v.spec.name}! ${hint}`,
          swapMsg ? 'success' : 'info'
        );
        if (wasTraffic) {
          this.reportStreetAction(1.1, `carjacking a ${v.spec.name}`, `Someone just jumped into a ${v.spec.name} right in traffic! #SolanaBay`);
        }
      }
      return;
    }

    if (p.actionType === 'enter_interior') {
      const id = p.targetId as InteriorId;
      const cfg = this.world.interiors.get(id);
      if (cfg) {
        if (this.vehicles.playerVehicle) this.handleExitVehicle();
        if (this.dinos.mountedDino) this.mountOrDismountDino();
        if (this.rockDrake.isRidden) {
          this.rockDrake.dismount(this._drakeExitPos);
          this.player.isRidingDrake = false;
        }
        if (this.godzilla.isRidden) {
          this.godzilla.dismount(this._godzillaExitPos);
          this.player.isRidingKong = false;
        }
        if (this.kingKong.isRidden) {
          this.kingKong.dismount(this._kongExitPos);
          this.player.isRidingKong = false;
        }
        this.avengers.isFlying = false;
        this.weather.setNightVision(false);
        this.player.setVisible(true);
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
        if (this.economy.spend(100, 'Solana General Reception Triage')) {
          this.player.health = this.player.maxHealth;
          this.player.hunger = Math.max(this.player.hunger, 85);
          this.audio.playUIClick('purchase');
          this.pushNotification('Triage complete — Health restored to 100%.', 'success');
          this.callbacks.onStateMutated();
        } else {
          this.pushNotification('Need $100 for hospital triage care.', 'warning');
        }
        return;
      }
      if (p.targetId === 'hospital_doctor') {
        if (this.economy.spend(180, 'Solana General Attending Physician Consultation')) {
          this.player.health = this.player.maxHealth;
          this.player.stamina = this.player.maxStamina;
          this.player.hunger = 100;
          this.player.overheal = Math.max(this.player.overheal, 20);
          this.audio.playUIClick('purchase');
          this.pushNotification('Attending Doctor checkup complete — Health, Stamina & Overheal restored!', 'success');
          this.callbacks.onStateMutated();
        } else {
          this.pushNotification('Need $180 for Attending Physician consultation.', 'warning');
        }
        return;
      }
      if (p.targetId === 'hospital_surgery') {
        if (this.player.stats.maxHealthBonus >= 150) {
          if (this.economy.spend(400, 'Solana General Surgical Recovery Boost')) {
            this.player.health = this.player.maxHealth;
            this.player.overheal = this.player.maxOverheal;
            this.audio.playUIClick('purchase');
            this.pushNotification('Peak surgical augmentation reached — Full Health & Max Overheal applied!', 'success');
            this.callbacks.onStateMutated();
          } else {
            this.pushNotification('Need $400 for surgical recovery boost.', 'warning');
          }
          return;
        }
        if (this.economy.spend(2500, 'Solana General Executive Vitality Surgery')) {
          this.player.stats.maxHealthBonus = Math.min(150, this.player.stats.maxHealthBonus + 25);
          this.player.health = this.player.maxHealth;
          this.player.overheal = this.player.maxOverheal;
          this.audio.playUIClick('purchase');
          this.pushNotification(
            `Executive Surgery successful! Permanent Max Health increased to ${Math.round(this.player.maxHealth)} HP!`,
            'success'
          );
          this.saveGame();
          this.callbacks.onStateMutated();
        } else {
          this.pushNotification('Need $2,500 for Executive Max-HP Surgery.', 'warning');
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
            secondaryKey: canRob ? ',' : undefined,
            secondaryLabel: canRob ? 'Rob Counter / Vault' : undefined,
            actionType: cfg.shopType === 'bank' ? 'open_bank' : 'open_shop',
            targetId: `${cfg.shopType}|${cfg.name}`,
          };
        }
      }
      if (cfg.extraStations && cfg.extraStations.length > 0) {
        for (const st of cfg.extraStations) {
          if (Math.hypot(px - st.x, pz - st.z) < st.radius) {
            return {
              key: 'E',
              label: st.label,
              actionType: 'open_shop',
              targetId: st.targetId,
            };
          }
        }
      }
      return null;
    }

    // If inside vehicle, check Gas Station Refuel Bay OR Custom Garage
    if (this.vehicles.playerVehicle) {
      const v = this.vehicles.playerVehicle;
      const nearGas = this.world.neonBoardwalk.findNearestGasStation(v.x, v.z);
      if (nearGas && v.fuel < 96) {
        const estCost = Math.max(15, Math.round((100 - v.fuel) * 0.65));
        return {
          key: 'E',
          label: `Refuel at ${nearGas.name} ($${estCost})`,
          actionType: 'refuel_vehicle',
          targetId: nearGas.id,
        };
      }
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

    // 0. Shaded Alleyway Disguise Stash (instant outfit swap & heat scrub!)
    const alley = this.world.neonBoardwalk.isPlayerInAlley(px, pz);
    if (alley) {
      return {
        key: 'E',
        label: `Swap Disguise in ${alley.name}`,
        actionType: 'alley_disguise',
        targetId: alley.id,
      };
    }

    // 1. Check markers (Enterable interiors, Dealership, Hangar, Pawn, Aviation Charter, ATMs, BJP Emporium)
    for (const m of this.world.markers) {
      const dist = Math.hypot(px - m.x, pz - m.z);
      const triggerRadius = m.shopType === 'bjp' ? 7.2 : 4.8;
      if (dist < triggerRadius) {
        if (m.interiorId) {
          return {
            key: 'E',
            label: `Enter ${m.name}`,
            secondaryKey: m.robbable ? ',' : undefined,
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
            secondaryKey: m.robbable ? ',' : undefined,
            secondaryLabel: m.robbable ? 'Rob Register' : undefined,
            actionType: 'open_shop',
            targetId: `${m.shopType}|${m.name}`,
          };
        }
      }
    }

    // 1B. Check Kerala Chaya Shops (Dileeshan's Chaya & Milma Dairy Booth)
    const chayaShop = KeralaRegion.getNearbyChayaShop(px, pz);
    if (chayaShop) {
      return {
        key: 'E',
        label:
          chayaShop === 'dileeshan'
            ? "Drink Hot Chaya & Pazhampori at Dileeshan's Chaya ($20)"
            : 'Grab Milma Chaya, Peda & Sip-Up at Milma Booth ($15)',
        actionType: 'kerala_chaya',
        targetId: chayaShop,
      };
    }

    // 1B-1. Avengers Tower Stark Armory Suit Pods [E], Titan Arena Console [E], & Railway Express Boarding [E]
    const suitPod = this.avengers.findNearestSuitPod(px, pz, 3.8);
    if (suitPod) {
      return {
        key: 'E',
        label:
          this.avengers.activeSuit === suitPod.suit.id
            ? `Unequip ${suitPod.suit.name}`
            : `Equip ${suitPod.suit.name} (${suitPod.suit.alias})`,
        actionType: 'equip_suit',
        targetId: this.avengers.activeSuit === suitPod.suit.id ? 'none' : suitPod.suit.id,
      };
    }

    if (this.titanArena.isNearConsole(px, pz)) {
      return {
        key: 'E',
        label: this.titanArena.active
          ? 'Restart SpaceGodzilla vs. King Kong Battle!'
          : 'Start SpaceGodzilla vs. King Kong Match!',
        actionType: 'arena_control',
        targetId: 'titan_arena_console',
      };
    }

    const trainPrompt = this.world.getNearestTrainPrompt(px, pz);
    if (trainPrompt) {
      return {
        key: 'E',
        label: trainPrompt.label,
        actionType: 'board_train',
        targetId: trainPrompt.station,
      };
    }

    // 1B-2. Universal Instant Dinosaur Riding Prompt [F] (Zero Taming Required!)
    if (!this.dinos.mountedDino && !this.rockDrake.isRidden && !this.kingKong.isRidden) {
      const nearDino = this.dinos.findNearestRideableDino(px, this.player.position.y, pz);
      if (nearDino) {
        return {
          key: 'F',
          label: `Ride ${nearDino.spec.name}`,
          actionType: 'ride_dino',
          targetId: nearDino.id,
        };
      }
    }

    // 1C. Check ARK Rock Drake mount prompt!
    if (!this.rockDrake.isRidden && !this.kingKong.isRidden && !this.dinos.mountedDino) {
      const distDrake = Math.hypot(this.rockDrake.position.x - px, this.rockDrake.position.z - pz);
      if (distDrake < 6.5) {
        return {
          key: 'E',
          label: 'Mount Rock Drake',
          actionType: 'ride_drake',
          targetId: 'rock_drake',
        };
      }
    }

    // 1D. Check Friendly King Kong mount prompt!
    if (!this.kingKong.isRidden && !this.rockDrake.isRidden && !this.godzilla.isRidden) {
      const distKong = Math.hypot(this.kingKong.position.x - px, this.kingKong.position.z - pz);
      if (distKong < 13.5) {
        return {
          key: 'E',
          label: 'Ride Friendly King Kong',
          actionType: 'ride_kong',
          targetId: 'king_kong',
        };
      }
    }

    // 1E. Check Godzilla Titan mount prompt!
    if (!this.godzilla.isRidden && !this.kingKong.isRidden && !this.rockDrake.isRidden && !this.dinos.mountedDino) {
      const distGodzilla = Math.hypot(this.godzilla.position.x - px, this.godzilla.position.z - pz);
      if (distGodzilla < 18.5) {
        return {
          key: 'F',
          label: 'Ride Godzilla (Titanus Gojira)',
          actionType: 'ride_godzilla',
          targetId: 'godzilla',
        };
      }
    }

    // 2. Check nearest vehicle (uses dedicated [F] to Enter and [T] for Trunk!)
    const nearTrunkVeh = this.vehicles.findNearestTrunkVehicle(px, pz, 4.4);
    this.nearTrunkVehicleId = nearTrunkVeh ? nearTrunkVeh.id : null;
    const nearVeh = this.vehicles.findNearestVehicle(px, pz, 4.9);
    if (nearVeh) {
      const verb = nearVeh.isTraffic ? 'Hijack' : nearVeh.spec.isAircraft ? 'Pilot' : 'Enter';
      const canTrunk = nearTrunkVeh && !nearVeh.spec.isAircraft && nearVeh.spec.category !== 'motorcycle';
      return {
        key: 'F',
        label: `${verb} ${nearVeh.spec.name}`,
        secondaryKey: canTrunk ? 'T' : undefined,
        secondaryLabel: canTrunk ? 'Open Trunk (Weapons/Loot)' : undefined,
        actionType: 'enter_vehicle',
        targetId: nearVeh.id,
      };
    }

    // 3. Check nearest NPC to talk or pickpocket (dedicated [.] key!)
    const nearNpc = this.npcs.findNearestTalkableNPC(px, pz, 3.8);
    if (nearNpc) {
      return {
        key: 'E',
        label: `Talk to ${nearNpc.name} (${nearNpc.category.replace('_', ' ')})`,
        secondaryKey: '.',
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
      const heatMsg = this.streetRep.onOutfitChanged(outfitId);
      this.audio.playUIClick('purchase');
      this.pushNotification(heatMsg ? `${res.message} ${heatMsg}` : res.message, 'success');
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
      } else if (res.item.shop === 'pharmacy') {
        this.player.feed(res.item.hungerRestore || 0, res.item.healthRestore || 0, res.item.staminaRestore || 0);
        if (res.item.id === 'pharmacy_overheal') {
          this.player.overheal = this.player.maxOverheal;
        }
        this.pushNotification(`Applied ${res.item.name} — Clinical vitality & stamina boosted!`, 'success');
      } else if (res.item.shop === 'bjp') {
        this.player.feed(res.item.hungerRestore || 0, res.item.healthRestore || 0, res.item.staminaRestore || 0);
        if (res.item.id === 'bjp_armor_jacket') {
          this.player.overheal = this.player.maxOverheal;
        }
        if (res.item.id === 'bjp_quantum_cell') {
          this.focusMeter = this.maxFocusCap;
        }
        if (res.item.id === 'bjp_hit_spray') {
          this.useHitSpray(true);
        } else {
          this.pushNotification(`Purchased ${res.item.name} at BJP Kerala Mega Emporium!`, 'success');
        }
      } else {
        this.pushNotification(`${res.item.name} added to Inventory (I).`, 'success');
      }
      this.audio.playUIClick('purchase');
      this.saveGame();
      this.callbacks.onStateMutated();
    } else {
      this.pushNotification(res.message, 'warning');
    }
    return res;
  }

  public useHitSpray(fromPurchase = false) {
    this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + 30);
    this.vfx.spawnImpactSparks(
      this.player.position.x + -Math.sin(this.player.yaw) * 1.4,
      this.player.position.y + 1.1,
      this.player.position.z + -Math.cos(this.player.yaw) * 1.4,
      '#ef4444',
      18
    );
    this.npcs.scatterNPCsInRadius(this.player.position.x, this.player.position.z, 7);
    this.audio.playNitroWhoosh();
    this.pushNotification(
      fromPurchase
        ? 'BJP Shop: Bought & sprayed HIT Anti-Roach Repellent! Pest zone cleared (+30 Stamina)!'
        : 'Sprayed HIT Anti-Roach Repellent! All roaches & pests eliminated!',
      'success'
    );
  }

  public equipAvengersSuit(suitId: AvengersSuitId) {
    const msg = this.avengers.equipSuit(suitId, this.player, this.audio, this.vfx);
    const spec = this.avengers.getCurrentSpec();
    this.player.suitJumpMult = spec?.superLeap ? (spec.id === 'hulk' || spec.id === 'hulkbuster' ? 1.85 : 1.4) : 1;
    this.player.suitSpeedMult = spec ? (spec.id === 'black_panther' || spec.id === 'iron_man' ? 1.32 : 1.15) : 1;
    if (suitId !== 'none') {
      this.weapons.equipped = 'unarmed';
      this.player.setWeaponVisual('unarmed');
    }
    this.pushNotification(msg, 'success');
    this.emitHud();
  }

  public toggleSuitFlight() {
    if (this.vehicles.playerVehicle || this.insideInterior) return;
    const active = this.avengers.toggleFlight(this.player, this.audio);
    const spec = this.avengers.getCurrentSpec();
    if (spec?.canFly) {
      this.pushNotification(active ? `${spec.name}: Flight Thrusters ON!` : `${spec.name}: Flight Disengaged`, 'info');
    } else if (active && spec?.superLeap) {
      this.pushNotification(`${spec.name}: Super Leap!`, 'info');
    }
    this.emitHud();
  }

  public triggerSuitPower(kind: 'primary' | 'signature' | 'ultimate') {
    if (this.vehicles.playerVehicle || this.insideInterior || this.avengers.activeSuit === 'none') return;
    const onHitKaiju = (x: number, y: number, z: number, r: number, dmg: number) =>
      this.titanArena.damageArenaKaiju(x, y, z, r, dmg, this.godzilla, this.kingKong, this.vfx);
    let msg: string | null = null;
    if (kind === 'primary') {
      msg = this.avengers.triggerPrimary(this.player, this.cameraCtrl, this.world, this.npcs, this.vehicles, this.dinos, this.audio, this.vfx, onHitKaiju);
    } else if (kind === 'signature') {
      msg = this.avengers.triggerSignature(this.player, this.cameraCtrl, this.world, this.npcs, this.vehicles, this.dinos, this.audio, this.vfx, onHitKaiju);
    } else {
      msg = this.avengers.triggerUltimate(this.player, this.cameraCtrl, this.world, this.npcs, this.vehicles, this.dinos, this.audio, this.vfx, onHitKaiju);
    }
    if (msg) this.pushNotification(msg, 'info');
    if (this.multiplayer.isInRoom() && this.multiplayer.status === 'playing') {
      const aimDir = new THREE.Vector3();
      this.cameraCtrl.camera.getWorldDirection(aimDir).normalize();
      const origin = this.player.position.clone().add(new THREE.Vector3(0, 1.4, 0));
      const hit = this.remotePlayers.raycastHit(origin, aimDir, 130);
      const endPt = hit
        ? new THREE.Vector3(hit.x, hit.y + 1.1, hit.z)
        : origin.clone().addScaledVector(aimDir, 45);
      this.multiplayer.fireShot({
        weapon: 'suit_power',
        suit: this.avengers.activeSuit,
        origin: [origin.x, origin.y, origin.z],
        dir: [aimDir.x, aimDir.y, aimDir.z],
        hitPoint: [endPt.x, endPt.y, endPt.z],
        targetId: hit?.id,
        isArea: kind !== 'primary',
        radius: 11,
      });
    }
    this.emitHud();
  }

  public startTitanArenaMatch() {
    if (this.dinos.mountedDino) this.mountOrDismountDino();
    if (this.godzilla.isRidden) this.mountOrDismountGodzilla();
    if (this.kingKong.isRidden) this.mountOrDismountKong();
    const msg = this.titanArena.startMatch(this.godzilla, this.kingKong, this.audio);
    this.pushNotification(msg, 'success');
    this.emitHud();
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
      this.weapons.onWeaponPurchased(weaponId);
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
        this.npcs.activateMissionHostiles('harbor');
        this.npcs.resetHostiles();
      } else if (id === 'campaign_01_avengers_kerala') {
        this.npcs.activateMissionHostiles('kerala');
      } else if (id === 'campaign_02_stark_avenger') {
        this.npcs.activateMissionHostiles('avengers');
      } else if (id === 'campaign_03_fjordur_runes') {
        this.npcs.activateMissionHostiles('fjordur');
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
    this.vehicles.resetChauffeurRoute();
    this.audio.playUIClick('click');
    const inGroundVeh = Boolean(this.vehicles.playerVehicle && !this.vehicles.playerVehicle.spec.isAircraft);
    this.pushNotification(
      inGroundVeh
        ? `GPS Waypoint set: ${label} — Press [J] for High-Speed Zero-Collision Hyper-Driver!`
        : `GPS Waypoint set: ${label} — Press [J] to summon Rolls-Royce & Hyper-Drive there!`,
      'info'
    );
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
        effectiveQuality === 'low'
          ? 1
          : effectiveQuality === 'medium'
          ? Math.min(window.devicePixelRatio, 1.15)
          : effectiveQuality === 'high'
          ? Math.min(window.devicePixelRatio, 1.35)
          : effectiveQuality === 'ultra'
          ? Math.min(window.devicePixelRatio, 1.5)
          : Math.min(window.devicePixelRatio, 1.75);
      this.targetBaseDpr = pr;
      this.adaptiveDprScale = 1.0;
      this.renderer.setPixelRatio(pr);
      this.renderer.shadowMap.enabled = effectiveQuality !== 'low';
      if (this.composer) {
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.composer.setPixelRatio(pr);
        this.composer.setSize(w, h);
        if (this.postPass) {
          this.postPass.uniforms.uHighQuality.value = effectiveQuality === 'cinematic' ? 1.0 : 0.0;
          this.postPass.setSize(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)));
        }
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

  public getSaveSlotSummaries(): SaveSlotSummary[] {
    return SaveManager.getSlotSummaries();
  }

  public saveToSlot(slot: 1 | 2 | 3): boolean {
    const data = this.buildSaveData();
    const ok = SaveManager.saveSlot(slot, data);
    SaveManager.save(data);
    this.audio.playUIClick(ok ? 'purchase' : 'click');
    this.pushNotification(ok ? `Saved progress to Local Slot ${slot}.` : `Failed to save Slot ${slot}.`, ok ? 'success' : 'warning');
    this.callbacks.onStateMutated();
    return ok;
  }

  public loadFromSlot(slot: 1 | 2 | 3): boolean {
    const data = SaveManager.loadSlot(slot);
    if (!data) {
      this.pushNotification(`Local Slot ${slot} is empty.`, 'warning');
      return false;
    }
    this.applySaveData(data);
    SaveManager.save(data);
    this.audio.playUIClick('mission');
    this.pushNotification(`Loaded Local Slot ${slot}!`, 'success');
    this.callbacks.onStateMutated();
    this.emitHud();
    return true;
  }

  public resetSave() {
    SaveManager.clear();
    this.police.clearWanted(this.vehicles);
    if (this.vehicles.playerVehicle) this.handleExitVehicle();
    if (this.dinos.mountedDino) this.mountOrDismountDino();
    if (this.rockDrake.isRidden) {
      this.rockDrake.dismount(this._drakeExitPos);
      this.player.isRidingDrake = false;
    }
    if (this.godzilla.isRidden) {
      this.godzilla.dismount(this._godzillaExitPos);
      this.player.isRidingKong = false;
    }
    if (this.kingKong.isRidden) {
      this.kingKong.dismount(this._kongExitPos);
      this.player.isRidingKong = false;
    }
    this.avengers.isFlying = false;
    this.weather.setNightVision(false);
    this.player.setVisible(true);
    this.insideInterior = null;
    this.world.interiorGroup.visible = false;
    this.world.worldGroup.visible = true;
    this.vfx.setVisible(true);
    this.physics.setVisible(true);
    this.player.teleport(152, 0, 18, Math.PI / 2);
    this.streetRep.streetHeatLevel = 0;
    this.streetRep.streetHeatProgress = 0;
    this.streetRep.profileSpotted = false;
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
    if (this.dinos.mountedDino) this.mountOrDismountDino();
    if (this.rockDrake.isRidden) {
      this.rockDrake.dismount(this._drakeExitPos);
      this.player.isRidingDrake = false;
    }
    if (this.godzilla.isRidden) {
      this.godzilla.dismount(this._godzillaExitPos);
      this.player.isRidingKong = false;
    }
    if (this.kingKong.isRidden) {
      this.kingKong.dismount(this._kongExitPos);
      this.player.isRidingKong = false;
    }
    this.avengers.isFlying = false;
    this.weather.setNightVision(false);
    this.player.setVisible(true);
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

    // FPS tracking + Hysteresis-Stabilized Adaptive 60FPS DPR Governor (prevents render-target reallocation thrash!)
    this.fpsSamples++;
    this.fpsTimer += rawDt;
    if (this.dprCooldown > 0) this.dprCooldown = Math.max(0, this.dprCooldown - rawDt);
    if (this.fpsTimer >= 0.55) {
      this.measuredFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;

      if (this.started && !this.paused && !this.modalOpen && !this.isSoftwareGl && !this.settings.lowPerformanceMode) {
        if (this.measuredFps < 50) {
          this.lowFpsStreak++;
        } else {
          this.lowFpsStreak = 0;
        }

        if (this.dprCooldown <= 0) {
          let nextScale = this.adaptiveDprScale;
          if (this.lowFpsStreak >= 2 && this.measuredFps < 38 && nextScale > 0.62) {
            nextScale = Math.max(0.62, nextScale - 0.12);
          } else if (this.lowFpsStreak >= 2 && this.measuredFps < 50 && nextScale > 0.74) {
            nextScale = Math.max(0.74, nextScale - 0.08);
          } else if (this.measuredFps >= 58 && nextScale < 1.0) {
            nextScale = Math.min(1.0, nextScale + 0.05);
          }
          if (Math.abs(nextScale - this.adaptiveDprScale) > 0.02) {
            this.adaptiveDprScale = nextScale;
            this.dprCooldown = 2.6;
            this.lowFpsStreak = 0;
            const livePr = Math.max(0.65, Number((this.targetBaseDpr * nextScale).toFixed(2)));
            this.renderer.setPixelRatio(livePr);
            if (this.composer) {
              const w = this.container.clientWidth || window.innerWidth;
              const h = this.container.clientHeight || window.innerHeight;
              this.composer.setPixelRatio(livePr);
              this.composer.setSize(w, h);
              this.postPass?.setSize(Math.max(1, Math.floor(w * livePr)), Math.max(1, Math.floor(h * livePr)));
            }
          }
        }
      }
    }

    if (!this.started) {
      // Scenic live camera orbit over Solana Bay skyline & Friendly King Kong before clicking Play
      this.world.update(dt, elapsed, 40, 0);
      this.weather.update(dt, 40, 0, this.world, false);
      this.vfx.update(dt, elapsed);
      const orbitAngle = elapsed * 0.14;
      this.cameraCtrl.camera.position.set(
        40 + Math.cos(orbitAngle) * 115,
        46 + Math.sin(elapsed * 0.25) * 6,
        15 + Math.sin(orbitAngle) * 115
      );
      this.cameraCtrl.camera.lookAt(34, 14, 6);
    } else if (!this.paused && !this.modalOpen) {
      this.stepSimulation(dt, elapsed);
    }

    // Aggressive per-frame Frustum + Spatial Chunk + Entity Culling right before draw -> locked 60FPS!
    this.performAggressiveFrustumCulling();

    // Render with Crisp 60FPS Vice City Bloom + Contact AO + Filmic Grading (auto-bypasses on Low/Software GL!)
    if (this.shouldUseViceCityComposer() && this.composer) {
      if (this.postPass) {
        this.postPass.uniforms.uFocusAmount.value = this.focusVisual;
      }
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

  private performAggressiveFrustumCulling() {
    const cam = this.cameraCtrl.camera;
    cam.updateMatrixWorld();
    this._projScreenMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._projScreenMatrix);
    const camPos = cam.position;

    const distScale =
      this.isSoftwareGl || this.settings.lowPerformanceMode || this.settings.graphicsQuality === 'low'
        ? 0.65
        : this.isMobileDevice || this.adaptiveDprScale < 0.84 || this.measuredFps < 48
        ? 0.72
        : this.settings.graphicsQuality === 'medium'
        ? 0.86
        : 1.0;

    if (!this.insideInterior) {
      this.world.cullWorld(this._frustum, camPos, distScale);
      this.npcs.setCrowdVisible(true);
      this.npcs.cullNPCs(this._frustum, camPos, distScale);
      this.vehicles.cullVehicles(this._frustum, camPos, distScale);
      const kongVisible =
        this.kingKong.isRidden ||
        (camPos.distanceToSquared(this.kingKong.position) < 620 * 620 * distScale * distScale &&
          this._frustum.intersectsSphere(this.kingKong.boundingSphere));
      this.kingKong.setVisible(kongVisible);
      const godzillaVisible =
        this.godzilla.isRidden ||
        (camPos.distanceToSquared(this.godzilla.position) < 1150 * 1150 * distScale * distScale &&
          this._frustum.intersectsSphere(this.godzilla.boundingSphere));
      this.godzilla.setVisible(godzillaVisible);
      const drakeVisible =
        this.rockDrake.isRidden ||
        (camPos.distanceToSquared(this.rockDrake.position) < 420 * 420 * distScale * distScale &&
          this._frustum.intersectsSphere(this.rockDrake.boundingSphere));
      this.rockDrake.setVisible(drakeVisible);
      this.dinos.cullDinos(this._frustum, camPos, false, distScale);
    } else {
      this.npcs.setCrowdVisible(false);
      this.kingKong.setVisible(false);
      this.godzilla.setVisible(false);
      this.rockDrake.setVisible(false);
      this.dinos.cullDinos(this._frustum, camPos, true, distScale);
    }
  }

  private stepSimulation(dt: number, elapsed: number) {
    // Slow-Motion Tactical Focus meter & time dilation (0.35x world time while keeping camera smooth!)
    if (this.focusActive) {
      this.focusMeter = Math.max(0, this.focusMeter - dt * 24);
      if (this.focusMeter <= 0) {
        this.focusActive = false;
        this.audio.playFocusCue(false);
      }
    } else {
      this.focusMeter = Math.min(100, this.focusMeter + dt * 9.5);
    }
    this.focusVisual += ((this.focusActive ? 1 : 0) - this.focusVisual) * Math.min(1, dt * 8);
    const simDt = dt * (this.focusActive ? 0.35 : 1.0);

    if (this.autoPostCooldown > 0) this.autoPostCooldown -= dt;
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (this.crateClaimCooldown > 0) this.crateClaimCooldown -= dt;

    // Live Stock & Crypto Exchange ticks
    this.economy.tickStocks(dt);

    this.world.update(simDt, elapsed, this.player.position.x, this.player.position.z);
    this.vfx.update(simDt, elapsed);
    this.remotePlayers.setVisible(!this.insideInterior && this.multiplayer.isInRoom());
    if (!this.insideInterior && this.multiplayer.isInRoom()) {
      this.remotePlayers.update(dt, elapsed, this.cameraCtrl.camera.position);
      if (this.multiplayer.status === 'playing' && this.crateClaimCooldown <= 0) {
        const nearCrateId = this.remotePlayers.getNearestCrateClaim(
          this.player.position.x,
          this.player.position.y,
          this.player.position.z
        );
        if (nearCrateId) {
          this.crateClaimCooldown = 0.45;
          this.multiplayer.claimCrate(nearCrateId);
        }
      }
    }

    const inVeh = Boolean(this.vehicles.playerVehicle);
    const ridingKong = this.kingKong.isRidden && !inVeh && !this.insideInterior;
    const ridingGodzilla = this.godzilla.isRidden && !inVeh && !ridingKong && !this.insideInterior;
    const ridingDrake = this.rockDrake.isRidden && !inVeh && !ridingKong && !ridingGodzilla && !this.insideInterior;
    let mountedDino = !inVeh && !ridingKong && !ridingGodzilla && !ridingDrake && !this.insideInterior ? this.dinos.mountedDino : null;
    let ridingDino = Boolean(mountedDino);

    // Update Neon Boardwalk security cameras, destructible props & instanced animations
    if (!this.insideInterior) {
      this.world.neonBoardwalk.update(simDt, elapsed, this._frustum, this.cameraCtrl.camera.position);
      this.streetRep.update(dt, this.player.position.x, this.player.position.z, this.npcs, this.world.neonBoardwalk);
      this.player.updatePartnerCompanion(simDt, this.world, false);
    }

    // Update Friendly Rideable 3D King Kong, Godzilla, ARK Rock Drake & 15-Species Fjordur Dinosaurs outdoors!
    if (!this.insideInterior) {
      this.kingKong.update(
        simDt,
        elapsed,
        this.player.position,
        this.input,
        this.cameraCtrl.yaw,
        this.world,
        this.audio,
        this.vfx,
        this.cameraCtrl,
        this.vehicles,
        (sx, sz, radius) => {
          this.world.neonBoardwalk.knockPropsInRadius(sx, sz, radius, 14, 14);
          this.npcs.scatterNPCsInRadius(sx, sz, radius);
        }
      );
      this.godzilla.update(
        simDt,
        elapsed,
        this.player.position,
        this.input,
        this.cameraCtrl.yaw,
        this.cameraCtrl.pitch,
        this.world,
        this.audio,
        this.vfx,
        this.cameraCtrl,
        this.vehicles,
        (bx, by, bz, radius) => {
          this.world.neonBoardwalk.knockPropsInRadius(bx, bz, radius, 16, 16);
          this.npcs.scatterNPCsInRadius(bx, bz, radius);
          this.physics.applyExplosionImpulse(bx, by, bz, radius, 34);
        }
      );
      this.rockDrake.update(
        simDt,
        elapsed,
        this.player.position,
        this.input,
        this.cameraCtrl,
        this.world,
        this.audio,
        this.vfx
      );
      this.dinos.update(
        simDt,
        elapsed,
        this.player.position,
        this.input,
        this.cameraCtrl,
        this.world,
        this.audio,
        this.vfx,
        () => {
          this.cameraCtrl.addShake(0.32);
        }
      );
      this.avengers.update(
        simDt,
        elapsed,
        this.player,
        this.world,
        this.npcs,
        this.vehicles,
        this.dinos,
        this.vfx,
        this.audio,
        (x, y, z, r, dmg) => this.titanArena.damageArenaKaiju(x, y, z, r, dmg, this.godzilla, this.kingKong, this.vfx)
      );
      const arenaEvent = this.titanArena.update(
        simDt,
        elapsed,
        this.player.position,
        this.godzilla,
        this.kingKong,
        this.world,
        this.audio,
        this.vfx,
        this.cameraCtrl,
        this.vehicles
      );
      if (arenaEvent) {
        this.pushNotification(arenaEvent, 'success');
      }
      // If our mounted dino was defeated in mounted combat, safely dismount the player!
      if (mountedDino && mountedDino.health <= 0) {
        const fallenName = mountedDino.spec.name;
        this.dinos.dismountCurrent(this._dinoExitPos, this.world);
        mountedDino.aiState = 'DEAD';
        mountedDino.respawnTimer = 26;
        this.player.isRidingDrake = false;
        this.player.position.copy(this._dinoExitPos);
        this.player.setVisible(true);
        this.weather.setNightVision(false);
        this.pushNotification(`${fallenName} fell in combat! You leaped safely off its back.`, 'warning');
        mountedDino = null;
        ridingDino = false;
      }
    }

    this.weather.setNightVision(Boolean(mountedDino?.nightVision));

    if (inVeh) {
      const v = this.vehicles.playerVehicle!;
      this.player.position.set(v.x, v.y, v.z);
      this.player.setVisible(false);
    } else if (ridingDino && mountedDino) {
      this.dinos.getRiderWorldPos(this._dinoPerchPos);
      this.player.updateRidingDrake(
        simDt,
        this._dinoPerchPos,
        mountedDino.orientationQuat,
        mountedDino.yaw,
        mountedDino.speedKmh
      );
      const hidePlayerForFpv =
        this.cameraCtrl.mode === 'fpv' && !(this.phoneOpen && this.phoneCameraMode === 'selfie');
      this.player.setVisible(!hidePlayerForFpv && !mountedDino.cloaked);
    } else if (ridingDrake) {
      this.rockDrake.getRiderWorldPos(this._drakePerchPos);
      this.player.updateRidingDrake(
        simDt,
        this._drakePerchPos,
        this.rockDrake.orientationQuat,
        this.rockDrake.yaw,
        this.rockDrake.speedKmh
      );
      const hidePlayerForFpv =
        this.cameraCtrl.mode === 'fpv' && !(this.phoneOpen && this.phoneCameraMode === 'selfie');
      this.player.setVisible(!hidePlayerForFpv);
    } else if (ridingGodzilla) {
      this.godzilla.getRiderWorldPos(this._godzillaPerchPos);
      this.player.updateRidingKong(simDt, this._godzillaPerchPos, this.godzilla.yaw, this.godzilla.speedKmh);
      const hidePlayerForFpv =
        this.cameraCtrl.mode === 'fpv' && !(this.phoneOpen && this.phoneCameraMode === 'selfie');
      this.player.setVisible(!hidePlayerForFpv);
    } else if (ridingKong) {
      this.kingKong.getRiderWorldPos(this._kongPerchPos);
      this.player.updateRidingKong(simDt, this._kongPerchPos, this.kingKong.yaw, this.kingKong.speedKmh);
      const hidePlayerForFpv =
        this.cameraCtrl.mode === 'fpv' && !(this.phoneOpen && this.phoneCameraMode === 'selfie');
      this.player.setVisible(!hidePlayerForFpv);
    } else {
      const boatDeck = !this.insideInterior
        ? this.vehicles.getWalkableBoatDeckHeight(this.player.position.x, this.player.position.y, this.player.position.z)
        : null;
      this.player.externalDeckY = boatDeck ? boatDeck.y : null;

      if (!this.insideInterior && this.avengers.isFlying) {
        this.avengers.updateFlight(simDt, this.input, this.cameraCtrl, this.player, this.world, this.vfx);
      } else {
        this.player.update(
          simDt,
          this.input,
          this.cameraCtrl.yaw,
          this.world,
          this.audio,
          this.insideInterior,
          this.weapons.reloading,
          this.vfx,
          this.kingKong.getWebTargetPoint()
        );
      }
      // Seamless Web-Zip onto King Kong's shoulders -> auto-mount!
      if (this.player.webZippingToKong && !this.insideInterior) {
        const dKong = this.player.position.distanceTo(this.kingKong.getWebTargetPoint());
        if (dKong < 6.5) {
          this.player.isWebZipping = false;
          this.player.webZippingToKong = false;
          this.mountOrDismountKong();
        }
      }
      // Reactive Crowds: bumping into pedestrians while sprinting triggers stumble & reaction
      if (!this.insideInterior && this.bumpCooldown <= 0) {
        const spd = Math.hypot(this.player.velocity.x, this.player.velocity.z);
        if (spd > 5.2) {
          const react = this.npcs.bumpNearbyNPCs(
            this.player.position.x,
            this.player.position.z,
            1.45,
            this.player.velocity.x,
            this.player.velocity.z
          );
          if (react) {
            this.bumpCooldown = 1.6;
            this.pushNotification(react, 'info');
          }
          this.world.neonBoardwalk.knockPropsInRadius(
            this.player.position.x,
            this.player.position.z,
            1.3,
            this.player.velocity.x,
            this.player.velocity.z
          );
        }
      }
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
        h.elapsed += simDt;
        h.alarmAccum += simDt;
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
            `HEIST SUCCESS! Grabbed $${h.lootValue.toLocaleString()} dirty loot — stash in a car trunk or fence at Bayside Pawn!`,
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

    if (this.hitMarker) {
      this.hitMarker.timer -= dt;
      if (this.hitMarker.timer <= 0) this.hitMarker = null;
    }

    // Weapons firing & arcing 3D Frag Grenades when on foot outdoors
    this.weapons.update(simDt, this.world, this.vfx, this.audio, (bx, by, bz) => {
      this.physics.applyExplosionImpulse(bx, by, bz, 13, 28);
      this.npcs.scatterNPCsInRadius(bx, bz, 14);
      this.world.neonBoardwalk.knockPropsInRadius(bx, bz, 10, 12, 12);
      for (const npc of this.npcs.npcs) {
        if (npc.stunnedTimer > 0) continue;
        if (Math.hypot(npc.x - bx, npc.z - bz) < 9.5) {
          this.npcs.damageNPC(npc, 95, false);
          this.hitMarker = { color: 'red', seq: this.hitMarkerSeq++, timer: 0.28 };
        }
      }
      const fledDino = this.dinos.splashHitByPlayerOnFoot(
        bx,
        by,
        bz,
        13,
        120,
        this.player.position,
        this.audio,
        this.vfx
      );
      if (fledDino) {
        this.pushNotification(`${fledDino} fled from the blast!`, 'info');
      }
      if (this.multiplayer.isInRoom() && this.multiplayer.status === 'playing') {
        const blastTargets = this.remotePlayers.findPlayersInRadius(bx, by, bz, 11);
        for (const bt of blastTargets) {
          this.multiplayer.fireShot({
            weapon: 'grenade',
            suit: this.avengers.activeSuit,
            origin: [bx, by + 0.5, bz],
            dir: [0, 1, 0],
            hitPoint: [bt.x, bt.y + 1, bt.z],
            targetId: bt.id,
            isArea: true,
            radius: 11,
          });
        }
      }
      this.reportStreetAction(1.6, 'frag grenade blast');
    });
    if (!inVeh && !ridingKong && !ridingGodzilla && !ridingDrake && !ridingDino && !this.insideInterior && this.input.fire && !this.player.isSwimming) {
      this._muzzleOrigin.set(this.player.position.x, this.player.position.y + 1.38, this.player.position.z);
      const fired = this.weapons.tryFire(
        this._muzzleOrigin,
        this.cameraCtrl.camera,
        this.npcs,
        this.vehicles,
        this.audio,
        (nonLethal, hitNpc, neutralized, hitVehicle, hitMarkerColor, wildlifeHunt, dinoFlee, isCrit) => {
          this.npcs.alertNearbyNPCs(this.player.position.x, this.player.position.z, 34);
          if (hitMarkerColor) {
            this.hitMarker = { color: hitMarkerColor, seq: this.hitMarkerSeq++, timer: isCrit ? 0.34 : 0.24 };
          }
          if (dinoFlee) {
            this.pushNotification(
              dinoFlee.killed
                ? `${dinoFlee.dinoName} defeated!`
                : dinoFlee.fledCount > 1
                ? `${dinoFlee.dinoName} and ${dinoFlee.fledCount - 1} nearby fled in panic!`
                : `${dinoFlee.dinoName} fled in panic!`,
              'info'
            );
          }
          if (wildlifeHunt) {
            this.economy.addReward(wildlifeHunt.reward, `Wildlife Hunt: ${wildlifeHunt.label}`);
            this.pushNotification(`Hunted ${wildlifeHunt.label}! Earned +$${wildlifeHunt.reward} bounty.`, 'success');
            this.callbacks.onStateMutated();
          }
          if (hitNpc || hitVehicle || wildlifeHunt || dinoFlee) {
            this.focusMeter = Math.min(this.maxFocusCap, this.focusMeter + (isCrit ? 18 : 12));
          }
          if (hitVehicle) {
            const marketMsg = this.economy.onRivalVehicleHit(hitVehicle.category, hitVehicle.destroyed);
            if (marketMsg) this.pushNotification(marketMsg, 'info');
            this.world.neonBoardwalk.knockPropsInRadius(hitVehicle.x, hitVehicle.z, 4.5, 4, 4);
          }
          if (hitNpc?.isMissionHostile && neutralized) {
            if (this.player.partnerCalledIn) this.adjustRelationship(4);
            this.missions.notifyHostileNeutralized(
              (msg) => this.pushNotification(msg, 'info'),
              (def) => {
                this.economy.addReward(def.reward, `Mission Complete: ${def.title}`);
                this.streetRep.onCleanMissionComplete(def.id.startsWith('sheru_'));
                if (this.player.partnerCalledIn) this.adjustRelationship(8, 'Partner Mission Synergy');
                this.audio.playUIClick('mission');
                this.pushNotification(`Mission Complete: ${def.title} (+$${def.reward.toLocaleString()})`, 'success');
                this.saveGame();
                this.callbacks.onStateMutated();
              }
            );
          } else if (!wildlifeHunt && !dinoFlee && (!nonLethal || (hitNpc && !hitNpc.isMissionHostile))) {
            this.reportStreetAction(
              hitNpc ? 1.4 : 0.85,
              'open street gunfire',
              `Shots fired near ${this.world.getDistrictAt(this.player.position.x, this.player.position.z).name}! People diving for cover & filming! #SolanaBayLive`
            );
          }
        },
        this.world,
        this.dinos,
        this.vfx,
        (rayOrigin, rayDir, maxDist, weaponId) => {
          if (!this.multiplayer.isInRoom() || this.multiplayer.status !== 'playing') return null;
          const hitRemote = this.remotePlayers.raycastHit(rayOrigin, rayDir, maxDist);
          const hitDist = hitRemote
            ? Math.hypot(
                hitRemote.x - rayOrigin.x,
                hitRemote.y + 1.05 - rayOrigin.y,
                hitRemote.z - rayOrigin.z
              )
            : maxDist;
          const hitPt = rayOrigin.clone().addScaledVector(rayDir, hitDist);
          this.multiplayer.fireShot({
            weapon: weaponId,
            suit: this.avengers.activeSuit,
            origin: [rayOrigin.x, rayOrigin.y, rayOrigin.z],
            dir: [rayDir.x, rayDir.y, rayDir.z],
            hitPoint: [hitPt.x, hitPt.y, hitPt.z],
            targetId: hitRemote?.id,
          });
          return hitRemote ? hitDist : null;
        },
        this.input.aim
      );
      if (fired) {
        const wId = this.weapons.equipped;
        const isMelee = wId === 'unarmed' || wId === 'stun_baton';
        this.player.triggerWeaponAnimation(isMelee);
        const recoil = this.weapons.getRecoilForEquipped(this.input.aim);
        this.cameraCtrl.addRecoil(recoil.pitch, recoil.yaw);
        if (wId !== 'unarmed') {
          this.vfx.triggerMuzzleFlash(
            this._muzzleOrigin.x + Math.sin(this.player.yaw) * 0.55,
            this._muzzleOrigin.y,
            this._muzzleOrigin.z + Math.cos(this.player.yaw) * 0.55,
            wId === 'stun_baton'
          );
        }
      }
    }

    // Vehicles, Flight, Drift, Stunts, Door Sweeps & Rapier3D Physics (outdoors)
    if (!this.insideInterior) {
      this.vehicles.update(
        simDt,
        elapsed,
        this.input,
        this.world,
        this.player.position,
        {
          cameraYaw: this.cameraCtrl.yaw,
          isFpvCamera: this.cameraCtrl.mode === 'fpv',
          windForce: this.weather.getWindForce(this.player.position.x, this.player.position.z),
          chauffeurTarget: this.customWaypoint
            ? { x: this.customWaypoint.x, z: this.customWaypoint.z }
            : (() => {
                const mo = this.missions.getCurrentObjective();
                return mo ? { x: mo.targetX, z: mo.targetZ } : null;
              })(),
          onHighImpactCollision: (impact, hitVeh, cx, cy, cz) => {
            this.audio.playUIClick('hit');
            this.vfx.spawnCollisionSparks(cx, cy, cz, impact > 14 ? 12 : 7);
            const pv = this.vehicles.playerVehicle;
            this.world.neonBoardwalk.knockPropsInRadius(cx, cz, 4.8, pv ? pv.velX * 0.7 : 5, pv ? pv.velZ * 0.7 : 5);
            if (hitVeh && impact > 11) {
              this.reportStreetAction(
                1.0,
                'high-speed street smash',
                `Insane crash on ${this.world.getDistrictAt(cx, cz).name}! Sparks everywhere! #SolanaCrash`
              );
            }
          },
          onDoorSweep: (cx, cz, vx, vz) => {
            const knocked = this.world.neonBoardwalk.knockPropsInRadius(cx, cz, 2.3, vx * 1.15, vz * 1.15);
            const react = this.npcs.bumpNearbyNPCs(cx, cz, 2.2, vx * 0.9, vz * 0.9);
            if (knocked > 0) {
              this.audio.playUIClick('hit');
              this.vfx.spawnCollisionSparks(cx, 0.8, cz, 5);
            }
            if (react && this.bumpCooldown <= 0) {
              this.bumpCooldown = 1.4;
              this.pushNotification(`Car door clipped a bystander! ${react}`, 'warning');
              this.reportStreetAction(0.75, 'open-door street swipe');
            }
          },
          onTrafficHonk: () => {
            this.audio.playCarHorn();
          },
          onRivalVehicleHit: (category, destroyed) => {
            const marketMsg = this.economy.onRivalVehicleHit(category, destroyed);
            if (marketMsg) {
              this.pushNotification(marketMsg, 'info');
            }
          },
          onDriftBank: (pts, cashBonus) => {
            this.economy.addReward(cashBonus, `Drift Combo (${pts.toLocaleString()} pts)`);
            this.focusMeter = Math.min(100, this.focusMeter + 22);
            this.audio.playCashSteal();
            this.stuntBanner = `PRO DRIFT BANKED · ${pts.toLocaleString()} PTS (+$${cashBonus})`;
            this.stuntBannerTimer = 3.2;
            if (pts >= 1500) {
              this.recordAutoSocialPost(
                `Unreal ${pts.toLocaleString()}pt drift slide through the wet neon streets! #ViceDrift`,
                '@solana_driftclub',
                'Solana Drift Club'
              );
            }
            this.callbacks.onStateMutated();
          },
          onDriftExitBoost: () => {
            this.audio.playDriftExitPop();
            this.cameraCtrl.addShake(0.28);
          },
          onStuntLanded: (rampName, airtime, cashBonus) => {
            this.economy.addReward(cashBonus, `Stunt Jump: ${rampName}`);
            this.focusMeter = Math.min(100, this.focusMeter + 25);
            this.audio.playUIClick('mission');
            this.stuntBanner = `STUNT JUMP · ${rampName} (${airtime.toFixed(1)}s) +$${cashBonus}`;
            this.stuntBannerTimer = 3.6;
            this.recordAutoSocialPost(
              `Launched ${airtime.toFixed(1)}s off ${rampName}! Everyone stopped to film! #SolanaStunts`,
              '@bay_stuntcam',
              'Solana Stunt Cam'
            );
            this.callbacks.onStateMutated();
          },
          onChauffeurArrived: () => {
            const dest = this.customWaypoint?.label || 'your destination';
            this.audio.playUIClick('mission');
            this.pushNotification(`Hyper-Driver arrived safely at ${dest} with zero collisions!`, 'success');
            this.emitHud();
          },
        },
        this.vfx,
        this.physics
      );

      // Driving through boardwalk props knocks them flying even with doors closed (skip during zero-collision Hyper-Driver!)
      if (inVeh && this.vehicles.playerVehicle && !this.vehicles.playerVehicle.chauffeurActive && Math.abs(this.vehicles.playerVehicle.speed) > 4.5) {
        const pv = this.vehicles.playerVehicle;
        const knocked = this.world.neonBoardwalk.knockPropsInRadius(pv.x, pv.z, 2.3, pv.velX * 0.85, pv.velZ * 0.85);
        if (knocked > 0) this.audio.playUIClick('hit');
      }

      this.npcs.update(
        simDt,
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

      // Police remain 100% disabled per user preference; keep Fort Solana perimeter warning banner only
      const px = this.player.position.x;
      const py = this.player.position.y;
      const pz = this.player.position.z;
      this.inMilitaryZone = px < -258 && pz > 140 && py < 40;
      if (this.militaryAlertCooldown > 0) this.militaryAlertCooldown -= dt;
      if (this.inMilitaryZone && this.militaryAlertCooldown <= 0) {
        this.militaryAlertCooldown = 14;
        this.pushNotification('Entered Fort Solana Restricted Airbase perimeter.', 'warning');
      }
    } else {
      this.inMilitaryZone = false;
    }

    // Missions & Custom GPS Waypoint
    if (!this.insideInterior) {
      this.missions.update(
        simDt,
        this.player.position,
        this.world,
        (msg) => {
          this.audio.playUIClick('click');
          this.pushNotification(msg, 'info');
        },
        (def) => {
          this.economy.addReward(def.reward, `Mission Complete: ${def.title}`);
          if (this.player.partnerCalledIn) this.adjustRelationship(10, 'Co-op Mission Completed');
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

    // Nitro boost ignition SFX
    const isBoosting = Boolean(veh?.isBoosting);
    if (isBoosting && !this.wasBoosting) {
      this.audio.playNitroWhoosh();
    }
    this.wasBoosting = isBoosting;

    if (this.socialCooldown > 0) this.socialCooldown -= dt;
    const speedKmh = veh ? Math.abs(veh.speed) * 3.6 : 0;
    this.lastWantedForSocial = this.police.wantedLevel;

    // Camera follow
    const idleMouse = performance.now() - this.lastMouseMoveTime > 1200;
    const playerSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    const isSprinting = this.input.sprint && playerSpeed > 4.2 && !this.player.isCrouching;
    this.cameraCtrl.update(dt, this.player.position, {
      inVehicle: inVeh,
      vehicleYaw: veh?.yaw ?? 0,
      playerYaw: this.player.yaw,
      speedKmh: ridingDino && mountedDino
        ? mountedDino.speedKmh
        : ridingDrake
        ? this.rockDrake.speedKmh
        : ridingGodzilla
        ? this.godzilla.speedKmh
        : ridingKong
        ? this.kingKong.speedKmh
        : speedKmh,
      isAiming: !inVeh && !ridingKong && !ridingGodzilla && !ridingDrake && !ridingDino && this.player.isAiming,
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
      isWebSwinging: !inVeh && !ridingKong && !ridingGodzilla && !ridingDrake && !ridingDino && (this.player.isWebSwinging || this.player.isWebZipping),
      isWallClimbing: !inVeh && !ridingKong && !ridingGodzilla && !ridingDrake && !ridingDino && this.player.isWallClimbing,
      ridingKong,
      ridingGodzilla,
      ridingDrake,
      drakeState: this.rockDrake.state,
      ridingDino,
      dinoCamDist: mountedDino?.spec.camDist,
      dinoCamHeight: mountedDino?.spec.camHeight,
      dinoFovBoost: mountedDino
        ? mountedDino.moveMode === 'DIVING' || mountedDino.moveMode === 'DASHING' || mountedDino.jetDashTimer > 0
          ? 16
          : mountedDino.moveMode === 'GLIDING'
          ? 10
          : 0
        : 0,
      dinoWidePitch: Boolean(
        mountedDino &&
          (mountedDino.spec.canFly ||
            mountedDino.spec.canSwimOnly ||
            mountedDino.species === 'rock_drake' ||
            mountedDino.species === 'managarmr')
      ),
      dinoUnderwater: Boolean(mountedDino && mountedDino.position.y < -1.5),
      isDrifting: Boolean(veh?.isDrifting),
      phoneCameraMode: this.phoneOpen ? this.phoneCameraMode : 'off',
      phoneZoom: this.phoneZoom,
    });

    // Audio synthesis update (raspy street-tuner exhaust pops, realistic tire scrub & howl, Mach 1000, Rolls-Royce V12!)
    const isThrottle = Boolean(this.input.forward || this.input.sprint || veh?.chauffeurActive);
    this.audio.update(
      dt,
      elapsed,
      inVeh,
      speedKmh,
      this.weather.weather === 'rain' && !this.insideInterior,
      this.police.wantedLevel,
      this.paused || this.modalOpen,
      isBoosting,
      veh?.spec.aircraftKind,
      Boolean(veh?.isDrifting),
      veh?.driftAngleDeg ?? 0,
      isThrottle,
      veh?.spec.category,
      veh?.spec.id,
      Boolean(veh?.spec.isEV)
    );

    if (this.notification) {
      this.notification.timer -= dt;
      if (this.notification.timer <= 0) this.notification = null;
    }
    if (this.socialPost) {
      this.socialPost.timer -= dt;
      if (this.socialPost.timer <= 0) this.socialPost = null;
    }

    // Throttled HUD update (~10.5 Hz) to prevent React re-render micro-stutter
    this.hudAccum += dt;
    if (this.hudAccum >= 0.095) {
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

    // 20Hz quantized multiplayer state sync (throttled inside MultiplayerClient)
    if (this.multiplayer.isInRoom()) {
      const curVeh = this.vehicles.playerVehicle;
      const vx = curVeh ? Math.sin(curVeh.yaw) * curVeh.speed : this.player.velocity.x;
      const vy = curVeh ? 0 : this.player.velocity.y;
      const vz = curVeh ? Math.cos(curVeh.yaw) * curVeh.speed : this.player.velocity.z;
      this.multiplayer.sendPlayerInput({
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        yaw: curVeh ? curVeh.yaw : this.player.yaw,
        vx,
        vy,
        vz,
        protagonist: this.player.protagonist,
        suit: this.avengers.activeSuit,
        weapon: this.weapons.equipped,
        vehicleSpecId: curVeh ? curVeh.spec.id : null,
        vehicleColor: curVeh ? `#${curVeh.rig.paintMat.color.getHexString()}` : null,
        inAir: !this.player.isGrounded,
        isCrouching: this.player.isCrouching,
        isSwimming: this.player.isSwimming,
        isSwinging: this.player.isWebSwinging || this.player.isWebZipping,
      });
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
        if (n.stunnedTimer > 0 || n.isDormant) continue;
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
      // Live Friendly King Kong, Godzilla & ARK Rock Drake radar blips!
      minimapEntities.push({
        x: this.kingKong.position.x,
        z: this.kingKong.position.z,
        kind: 'king_kong',
        color: '#f59e0b',
      });
      minimapEntities.push({
        x: this.godzilla.position.x,
        z: this.godzilla.position.z,
        kind: 'godzilla',
        color: '#22d3ee',
      });
      minimapEntities.push({
        x: this.rockDrake.position.x,
        z: this.rockDrake.position.z,
        kind: 'rock_drake',
        color: '#22d3ee',
      });
      // Live Fjordur Dinosaur Ecosystem radar blips (within 210m)
      for (const d of this.dinos.dinos) {
        if (d.aiState === 'DEAD' || d.isRidden) continue;
        if (Math.abs(d.position.x - px) < 210 && Math.abs(d.position.z - pz) < 210) {
          minimapEntities.push({
            x: d.position.x,
            z: d.position.z,
            kind: 'dino',
            color:
              d.aiState === 'HOSTILE'
                ? '#ef4444'
                : d.aiState === 'FLEE'
                ? '#fde047'
                : d.spec.category === 'special'
                ? '#38bdf8'
                : d.spec.category === 'aquatic'
                ? '#2dd4bf'
                : '#4ade80',
          });
        }
      }
      // Live Online Multiplayer Players & Supply Crates on GPS radar & full map
      if (this.multiplayer.isInRoom()) {
        for (const c of this.multiplayer.crates) {
          if (!c.active) continue;
          minimapEntities.push({
            x: c.x,
            z: c.z,
            kind: 'supply_crate',
            color: c.kind === 'bounty' ? '#f59e0b' : c.kind === 'overcharge' ? '#d946ef' : '#22d3ee',
          });
        }
        for (const rp of this.multiplayer.players.values()) {
          if (rp.id === this.multiplayer.selfId || !rp.connected) continue;
          minimapEntities.push({
            x: rp.x,
            z: rp.z,
            kind: 'remote_player',
            color: rp.isHost ? '#f59e0b' : '#22d3ee',
            yaw: rp.yaw,
            label: rp.name,
          });
        }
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
        active: Boolean(veh && (veh.driftPoints > 30 || veh.isDrifting)),
        points: veh?.driftPoints ?? 0,
        multiplier: veh?.driftMultiplier ?? 1,
        angleDeg: veh?.driftAngleDeg ?? 0,
        rank: veh?.driftRank ?? 'DRIFT',
        boostCharge: Math.round(veh?.driftBoostCharge ?? 0),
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
      isWallClimbing: !veh && !this.kingKong.isRidden && !this.godzilla.isRidden && !this.rockDrake.isRidden && this.player.isWallClimbing,
      isWebSwinging: !veh && !this.kingKong.isRidden && !this.godzilla.isRidden && !this.rockDrake.isRidden && (this.player.isWebSwinging || this.player.isWebZipping),
      isSpiderFlipping: !veh && !this.kingKong.isRidden && !this.godzilla.isRidden && !this.rockDrake.isRidden && this.player.isSpiderFlipping,
      ridingKong: this.kingKong.isRidden,
      kongDistance: Math.round(Math.hypot(this.kingKong.position.x - px, this.kingKong.position.z - pz)),
      kongState: this.kingKong.state,
      kongSpeedKmh: Math.round(this.kingKong.speedKmh),
      kongX: this.kingKong.position.x,
      kongZ: this.kingKong.position.z,
      ridingGodzilla: this.godzilla.isRidden,
      godzillaDistance: Math.round(Math.hypot(this.godzilla.position.x - px, this.godzilla.position.z - pz)),
      godzillaState: this.godzilla.state,
      godzillaSpeedKmh: Math.round(this.godzilla.speedKmh),
      godzillaAtomicCharge: Math.round(this.godzilla.atomicCharge),
      godzillaX: this.godzilla.position.x,
      godzillaZ: this.godzilla.position.z,
      ridingDrake: this.rockDrake.isRidden,
      drakeState: this.rockDrake.state,
      drakeStamina: Math.round(this.rockDrake.stamina),
      drakeMaxStamina: this.rockDrake.maxStamina,
      drakeSpeedKmh: Math.round(this.rockDrake.speedKmh),
      drakeGlidePitchDeg: this.rockDrake.glidePitchDeg,
      drakeStalling: this.rockDrake.isStalling,
      drakeDashTarget: this.rockDrake.dashTargetInfo ? { ...this.rockDrake.dashTargetInfo } : null,
      ridingDino: Boolean(this.dinos.mountedDino),
      dinoHud: this.dinos.getHudSnapshot(),
      playerX: px,
      playerY: this.player.position.y,
      playerZ: pz,
      playerYaw: veh ? veh.yaw : this.dinos.mountedDino ? this.dinos.mountedDino.yaw : this.player.yaw,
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
      // New Reactive Sandbox, Sheru Bhai VIP & Chauffeur HUD Fields
      protagonist: this.player.protagonist,
      protagonistName:
        this.player.protagonist === 'spiderman'
          ? 'Spider-Man'
          : this.player.protagonist === 'sheru_bhai'
          ? 'Sheru Bhai'
          : 'Maya Vance',
      partnerName:
        this.player.protagonist === 'spiderman'
          ? 'Maya Vance'
          : this.player.protagonist === 'sheru_bhai'
          ? 'Bodyguard Squad'
          : 'Spider-Man',
      partnerCalledIn: this.player.partnerCalledIn,
      relationshipMeter: this.relationshipMeter,
      relationshipTier:
        this.relationshipMeter >= 88
          ? 'Deeply Romantic'
          : this.relationshipMeter >= 70
          ? 'Romantic Flame'
          : this.relationshipMeter >= 45
          ? 'Ride or Die'
          : 'Platonic Partners',
      focusMeter: Math.round(this.focusMeter),
      focusActive: this.focusActive,
      shoulderSide: this.cameraCtrl.shoulderSide,
      carriedWeapons: [...this.weapons.carriedGuns],
      trunkWeapons: [...this.weapons.trunkGuns],
      trunkLoot: (() => {
        const tv = this.nearTrunkVehicleId
          ? this.vehicles.vehicles.find((v) => v.id === this.nearTrunkVehicleId)
          : veh;
        return tv ? tv.trunkLoot : 0;
      })(),
      vehicleFuel: veh ? Math.round(veh.fuel) : 100,
      vehicleDoorsOpen: Boolean(veh?.doorsOpen),
      nearTrunkVehicleId: this.nearTrunkVehicleId,
      streetHeatLevel: this.streetRep.streetHeatLevel,
      streetHeatProgress: Math.round(this.streetRep.streetHeatProgress),
      witnessAlertCount: this.streetRep.witnessAlertCount,
      cameraAlertActive: this.streetRep.cameraAlertActive,
      profileSpotted: this.streetRep.profileSpotted,
      inAlleyHideout: this.streetRep.inAlleyHideout,
      headphonesOn: this.audio.headphonesOn,
      chauffeurActive: Boolean(veh?.chauffeurActive),
      isRollsRoyce: veh?.spec.id === 'rolls_royce_phantom',
      bodyguardCount: this.npcs.getActiveCrewCount(),
      // State of Leonida RPG, 4-Icon Profiling, Hit Markers & Sheru Syndicate
      overheal: Math.round(this.player.overheal),
      maxOverheal: this.player.maxOverheal,
      muscle: Math.round(this.player.muscle),
      weight: Math.round(this.player.weight),
      fatigue: Math.round(this.player.fatigue),
      hairGrowth: Math.round(this.player.hairGrowth),
      vaultCash: this.economy.vaultCash,
      wearingMask: this.player.wearingMask,
      duckingInCar: Boolean(veh?.duckingInCar),
      isProne: this.player.isProne,
      faceRecognized: this.streetRep.faceRecognized,
      outfitRecognized: this.streetRep.outfitRecognized,
      weaponRecognized: this.streetRep.weaponRecognized,
      vehicleRecognized: this.streetRep.vehicleRecognized,
      criminalKarma: Math.round(this.streetRep.criminalKarma),
      criminalTier: this.streetRep.getCriminalTier(),
      sheruRespect: Math.round(this.streetRep.sheruRespect),
      hitMarker: this.hitMarker ? { color: this.hitMarker.color, seq: this.hitMarker.seq } : null,
      crosshairSpread: Math.min(
        1,
        Math.max(0.05, this.weapons.weaponBloom * 0.65 + (this.player.isAiming ? 0.08 : 0.35))
      ),
      grenadeCount: this.weapons.grenadeCount,
      vehicleIsEV: Boolean(veh?.spec.isEV),
      vehicleEngineRunning: Boolean(veh?.engineRunning),
      activeWeatherLabel: this.weather.getWeatherLabel(),
      nearbyWildlifeLabel: this.insideInterior
        ? null
        : this.world.leonidaExpansion.getNearestWildlifeLabel(this.player.position.x, this.player.position.z),
      // Avengers Suits, Titan Arena & Walkable Luxury Yacht
      activeSuit: this.avengers.activeSuit,
      suitName: this.avengers.getCurrentSpec()?.name || '',
      suitPowers: (() => {
        const sp = this.avengers.getCurrentSpec();
        if (!sp) return null;
        return {
          primary: sp.primaryPower,
          signature: sp.signaturePower,
          ultimate: sp.ultimatePower,
          mobility: sp.mobilityPower,
          primaryCd: Number(this.avengers.primaryCd.toFixed(1)),
          signatureCd: Number(this.avengers.signatureCd.toFixed(1)),
          ultimateCd: Number(this.avengers.ultimateCd.toFixed(1)),
          canFly: sp.canFly,
          isFlying: this.avengers.isFlying,
          accentColor: sp.accentColor,
        };
      })(),
      arenaState: this.titanArena.getArenaSnapshot(this.player.position, this.godzilla, this.kingKong),
      nearBoatDeck: this.player.externalDeckY !== null,
      multiplayer: this.multiplayer.isInRoom() || this.multiplayer.connectionState !== 'offline'
        ? this.multiplayer.getHudState()
        : null,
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
    window.removeEventListener('orientationchange', this.boundResize);
    window.visualViewport?.removeEventListener('resize', this.boundResize);

    this.postPass?.dispose();
    this.composerTarget?.dispose();
    this.multiplayer.dispose();
    this.remotePlayers.dispose();
    this.physics.dispose();
    this.avengers.dispose();
    this.godzilla.dispose();
    this.rockDrake.dispose();
    this.dinos.dispose();
    this.vfx.dispose();
    this.world.dispose();
    this.weather.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
