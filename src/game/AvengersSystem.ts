import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  AVENGERS_SUIT_CATALOG,
  AvengersSuitId,
  AvengersSuitSpec,
  MapMarker,
  AABBCollider,
} from './types';
import {
  CharacterRig,
  animateCharacterRig,
  createCharacterRig,
} from './models';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { WorldManager, DestructibleBuilding, SpatialChunk } from './WorldManager';
import { NPCManager } from './NPCManager';
import { VehicleManager } from './VehicleManager';
import { DinoManager } from './DinoManager';
import { CameraController } from './CameraController';
import { InputState, PlayerController, lerpAngle } from './PlayerController';

export const AVENGERS_TOWER_CENTER = { x: 395, z: -490 };

interface SavedRigAppearance {
  skinColor: number;
  skinMap: THREE.Texture | null;
  skinRough: number;
  skinMetal: number;
  jacketColor: number;
  jacketMap: THREE.Texture | null;
  jacketRough: number;
  jacketMetal: number;
  shirtColor: number;
  shirtMap: THREE.Texture | null;
  shirtRough: number;
  shirtMetal: number;
  pantsColor: number;
  pantsMap: THREE.Texture | null;
  pantsRough: number;
  pantsMetal: number;
  shoeColor: number;
  shoeMap: THREE.Texture | null;
  shoeRough: number;
  shoeMetal: number;
  hatVisible: boolean;
  shadesVisible: boolean;
  headMeshVisible: boolean;
  hairColor: number;
  hairVisibilities: Record<string, boolean>;
  headExtras: Array<{ obj: THREE.Object3D; visible: boolean }>;
  chestExtras: Array<{ obj: THREE.Object3D; visible: boolean }>;
}

interface SuitRigBinding {
  saved: SavedRigAppearance;
  attachments: Array<{ parent: THREE.Object3D; child: THREE.Object3D }>;
}

export interface SuitPodSpot {
  suit: AvengersSuitSpec;
  x: number;
  y: number;
  z: number;
  pedestalGlow: THREE.Mesh;
  mannequin: THREE.Group;
}

interface HeroNPC {
  suit: AvengersSuitSpec;
  rig: CharacterRig;
  overlay: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  patrolRadius: number;
  animPhase: number;
}

interface HeroProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  radius: number;
  damage: number;
  color: string;
  isBoomerang?: boolean;
  returning?: boolean;
  gravity?: number;
}

interface TransientEffect {
  mesh: THREE.Object3D;
  age: number;
  life: number;
  growSpeed: number;
  fadeMat?: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
}

export class AvengersSystem {
  public activeSuit: AvengersSuitId = 'none';
  public suitPods: SuitPodSpot[] = [];
  private heroNPCs: HeroNPC[] = [];
  private projectiles: HeroProjectile[] = [];
  private effects: TransientEffect[] = [];

  // Cooldowns & flight state
  public primaryCd = 0;
  public signatureCd = 0;
  public ultimateCd = 0;
  public shieldTimer = 0;
  public isFlying = false;
  private flightYaw = 0;
  private animPhase = 0;

  // Player suit overlay state & per-rig articulated armor bindings
  private rigBindings = new WeakMap<CharacterRig, SuitRigBinding>();
  private playerOverlay: THREE.Group | null = null;
  private playerOverlayParent: THREE.Object3D | null = null;
  private playerShieldMesh: THREE.Mesh | null = null;
  private hologramSpinners: THREE.Object3D[] = [];
  private arcEmblemMat: THREE.MeshStandardMaterial | null = null;
  private reactorBeaconMat: THREE.MeshStandardMaterial | null = null;

  private rootGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private scene: THREE.Scene;

  private _tmpVec = new THREE.Vector3();
  private _tmpDir = new THREE.Vector3();
  private _tmpUp = new THREE.Vector3(0, 1, 0);
  private sharedShockRingGeo = new THREE.RingGeometry(0.7, 1.2, 24);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    scene.add(this.fxGroup);
  }

  private disposeTransientMesh(obj: THREE.Object3D) {
    this.fxGroup.remove(obj);
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry && mesh.geometry !== this.sharedShockRingGeo) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          for (const m of mesh.material) m.dispose();
        } else {
          mesh.material.dispose();
        }
      }
    });
  }

  public getCurrentSpec(): AvengersSuitSpec | null {
    if (this.activeSuit === 'none') return null;
    return AVENGERS_SUIT_CATALOG[this.activeSuit] ?? null;
  }

  public buildTowerAndBase(ctx: {
    worldGroup: THREE.Group;
    colliders: AABBCollider[];
    buildings: DestructibleBuilding[];
    markers: MapMarker[];
    spatialChunks: SpatialChunk[];
    neonMaterials: THREE.MeshStandardMaterial[];
  }) {
    const cx = AVENGERS_TOWER_CENTER.x;
    const cz = AVENGERS_TOWER_CENTER.z;

    const plazaMat = new THREE.MeshStandardMaterial({
      color: '#1e2430',
      roughness: 0.48,
      metalness: 0.25,
    });
    const metalShellMat = new THREE.MeshStandardMaterial({
      color: '#cfd8e3',
      roughness: 0.22,
      metalness: 0.86,
    });
    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: '#202632',
      roughness: 0.34,
      metalness: 0.78,
    });
    const glassCurtainMat = new THREE.MeshStandardMaterial({
      color: '#1d4d6b',
      emissive: '#0c2b40',
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.5,
    });
    const cyanNeonMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#38bdf8',
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    const chromeLogoMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      emissive: '#38bdf8',
      emissiveIntensity: 0.72,
      roughness: 0.14,
      metalness: 0.92,
    });
    ctx.neonMaterials.push(cyanNeonMat, chromeLogoMat);
    this.arcEmblemMat = chromeLogoMat;
    this.reactorBeaconMat = cyanNeonMat;

    // 1. Stark Plaza & Grand Connector Road to Midtown / Burj Plaza
    const plazaDeck = new THREE.Mesh(new THREE.BoxGeometry(136, 1.4, 152), plazaMat);
    plazaDeck.position.set(cx, -0.7, cz);
    plazaDeck.receiveShadow = true;
    this.rootGroup.add(plazaDeck);

    // Asphalt connector linking Avengers Plaza to Burj Plaza & Midtown Expressway
    const roadMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.92, metalness: 0.02 });
    const connWest = new THREE.Mesh(new THREE.BoxGeometry(110, 0.28, 22), roadMat);
    connWest.position.set(cx - 108, -0.1, cz + 25);
    connWest.receiveShadow = true;
    const connSouth = new THREE.Mesh(new THREE.BoxGeometry(24, 0.28, 120), roadMat);
    connSouth.position.set(cx, -0.1, cz + 132);
    connSouth.receiveShadow = true;
    this.rootGroup.add(connWest, connSouth);

    // Glowing Cyan Plaza Perimeter Curbs
    const trimFrontL = new THREE.Mesh(new THREE.BoxGeometry(46, 0.25, 1.2), cyanNeonMat);
    trimFrontL.position.set(cx - 42, 0.12, cz + 74);
    const trimFrontR = trimFrontL.clone();
    trimFrontR.position.x = cx + 42;
    this.rootGroup.add(trimFrontL, trimFrontR);

    // 2. ICONIC AVENGERS TOWER (Faithful to reference: tapering metallic/glass tower,
    //    sweeping right-hand curved structural rib -> cantilevered Quinjet pad,
    //    angled penthouse wedge with circular "A" logo, asymmetrical slanted upper fin!)
    const towerGroup = new THREE.Group();
    const tx = cx;
    const tz = cz - 24;
    towerGroup.position.set(tx, 0, tz);

    // Massive Sculpted Podium Base with walkable Grand Atrium Tunnel inside!
    const podiumL = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 44), darkTitaniumMat);
    podiumL.position.set(-22, 7, 0);
    podiumL.castShadow = true;
    podiumL.receiveShadow = true;
    const podiumR = podiumL.clone();
    podiumR.position.x = 22;
    const podiumBack = new THREE.Mesh(new THREE.BoxGeometry(30, 14, 14), darkTitaniumMat);
    podiumBack.position.set(0, 7, -15);
    const podiumRoof = new THREE.Mesh(new THREE.BoxGeometry(62, 3.2, 46), metalShellMat);
    podiumRoof.position.set(0, 15.2, 0);
    towerGroup.add(podiumL, podiumR, podiumBack, podiumRoof);

    // Colliders on Tower Base Side Piers (leaving central hall walkable!)
    ctx.colliders.push(
      { id: 'av_pod_l', minX: tx - 30, maxX: tx - 14, minY: 0, maxY: 196, minZ: tz - 22, maxZ: tz + 22, isBuilding: true },
      { id: 'av_pod_r', minX: tx + 14, maxX: tx + 30, minY: 0, maxY: 196, minZ: tz - 22, maxZ: tz + 22, isBuilding: true },
      { id: 'av_pod_back', minX: tx - 15, maxX: tx + 15, minY: 0, maxY: 196, minZ: tz - 22, maxZ: tz - 8, isBuilding: true }
    );

    // Main Tapering Tower Shaft (y = 16 .. 128) — Brushed Titanium Framing + Curtain-Wall Glass!
    const tiers = 14;
    for (let i = 0; i < tiers; i++) {
      const t0 = i / tiers;
      const tierH = 8.0;
      const tierY = 16.8 + i * tierH + tierH * 0.5;
      const tierW = THREE.MathUtils.lerp(48, 30, Math.pow(t0, 0.85));
      const tierD = THREE.MathUtils.lerp(36, 23, Math.pow(t0, 0.85));
      const xShift = THREE.MathUtils.lerp(0, -4.5, t0);

      const glassCore = new THREE.Mesh(new THREE.BoxGeometry(tierW - 1.2, tierH - 0.5, tierD - 1.2), glassCurtainMat);
      glassCore.position.set(xShift, tierY, 0);
      towerGroup.add(glassCore);

      // Brushed Metallic Mullion Collar + Left Structural Buttress (sleek silver flank matching photo!)
      const collar = new THREE.Mesh(new THREE.BoxGeometry(tierW + 0.4, 0.72, tierD + 0.4), metalShellMat);
      collar.position.set(xShift, tierY + tierH * 0.46, 0);
      const silverCladL = new THREE.Mesh(new THREE.BoxGeometry(5.5, tierH, tierD + 0.7), metalShellMat);
      silverCladL.position.set(xShift - tierW * 0.44, tierY, 0);
      towerGroup.add(collar, silverCladL);
    }

    // Main Upper Tower Collider (above walkable podium y=16..196)
    ctx.colliders.push({
      id: 'av_tower_shaft',
      minX: tx - 22,
      maxX: tx + 22,
      minY: 16,
      maxY: 196,
      minZ: tz - 17,
      maxZ: tz + 17,
      isBuilding: true,
    });
    ctx.buildings.push({
      id: 'avengers_tower_main',
      x: tx,
      z: tz,
      w: 44,
      h: 196,
      d: 34,
      group: towerGroup,
      collider: ctx.colliders[ctx.colliders.length - 1],
      health: 99999,
      maxHealth: 99999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });

    // Sweeping Curved Structural Spine Rib on the Right Edge arcing up to the Cantilevered Quinjet Deck!
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(24, 14, 15),
      new THREE.Vector3(16, 48, 12),
      new THREE.Vector3(11, 86, 8),
      new THREE.Vector3(15, 118, 4),
      new THREE.Vector3(31, 130, 0),
    ]);
    const ribGeoFront = new THREE.TubeGeometry(ribCurve, 26, 1.85, 8, false);
    const ribFront = new THREE.Mesh(ribGeoFront, metalShellMat);
    const ribBack = ribFront.clone();
    ribBack.position.z = -16;
    towerGroup.add(ribFront, ribBack);

    // Swept horizontal architectural rib rungs joining the curved right spine (matching reference photo!)
    const spineSamples = ribCurve.getPoints(22);
    for (let s = 1; s < spineSamples.length - 1; s++) {
      const pt = spineSamples[s];
      const rung = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 17), darkTitaniumMat);
      rung.position.set(pt.x, pt.y, pt.z - 8);
      towerGroup.add(rung);
    }

    // Cantilevered Quinjet Landing Pad jutting out right at y = 131m!
    const deckGroup = new THREE.Group();
    deckGroup.position.set(22, 131, 0);
    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 11.5, 3.2, 24), metalShellMat);
    padBase.scale.set(1.25, 1, 0.88);
    const padSurface = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 15.2, 0.4, 24), darkTitaniumMat);
    padSurface.scale.set(1.22, 1, 0.85);
    padSurface.position.y = 1.65;
    const padRing = new THREE.Mesh(new THREE.RingGeometry(9.5, 10.6, 32), cyanNeonMat);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 1.9;
    // Parked Miniature Avengers Quinjet on Landing Pad!
    const qBody = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.7, 3.4), darkTitaniumMat);
    qBody.position.set(2, 3.0, 0);
    const qWing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 12.6), metalShellMat);
    qWing.position.set(0.5, 3.1, 0);
    const qThrusterL = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 2.2, 10), cyanNeonMat);
    qThrusterL.rotation.z = Math.PI / 2;
    qThrusterL.position.set(-2.4, 3.1, 3.2);
    const qThrusterR = qThrusterL.clone();
    qThrusterR.position.z = -3.2;
    deckGroup.add(padBase, padSurface, padRing, qBody, qWing, qThrusterL, qThrusterR);
    towerGroup.add(deckGroup);

    // Angled Penthouse Wedge Block (y = 134..152) jutting slightly forward & rightward
    const pentHouse = new THREE.Mesh(new THREE.BoxGeometry(40, 16.5, 22), glassCurtainMat);
    pentHouse.position.set(2, 143, 1.5);
    pentHouse.rotation.z = 0.06;
    const pentCap = new THREE.Mesh(new THREE.BoxGeometry(42, 2.2, 23.4), metalShellMat);
    pentCap.position.set(2, 151.6, 1.5);
    pentCap.rotation.z = 0.06;
    const pentFloor = new THREE.Mesh(new THREE.BoxGeometry(42, 2.4, 23.4), metalShellMat);
    pentFloor.position.set(2, 134.5, 1.5);
    pentFloor.rotation.z = 0.06;
    towerGroup.add(pentHouse, pentCap, pentFloor);

    // Iconic Glowing Circular Avengers "A" Emblem Mounted on Penthouse Facade!
    const buildAvLogo = (zOff: number, rotY: number) => {
      const logo = new THREE.Group();
      logo.position.set(-5.5, 143.5, zOff);
      logo.rotation.y = rotY;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.95, 12, 32), chromeLogoMat);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 15.2, 1.2), chromeLogoMat);
      legL.position.set(-1.8, 0.5, 0.2);
      legL.rotation.z = -0.34;
      const legR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 13.8, 1.2), chromeLogoMat);
      legR.position.set(2.4, 0, 0.2);
      legR.rotation.z = 0.14;
      const crossArrow = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.25, 1.2), chromeLogoMat);
      crossArrow.position.set(0.3, -1.2, 0.25);
      logo.add(ring, legL, legR, crossArrow);
      return logo;
    };
    towerGroup.add(buildAvLogo(13.4, 0), buildAvLogo(-10.4, Math.PI));

    // Asymmetrical Slanted Upper Fin Crest (y = 152..196) matching the iconic silhouette!
    const finShape = new THREE.Shape();
    finShape.moveTo(-16, 0);
    finShape.lineTo(14, 0);
    finShape.lineTo(-4, 44);
    finShape.lineTo(-16, 44);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 12, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 2 });
    finGeo.translate(0, 0, -6);
    const upperFin = new THREE.Mesh(finGeo, metalShellMat);
    upperFin.position.set(-4, 151, 0);
    const beaconSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 12, 8), cyanNeonMat);
    beaconSpire.position.set(-15, 198, 0);
    towerGroup.add(upperFin, beaconSpire);

    this.rootGroup.add(towerGroup);

    // 3. EXPLORABLE GROUND-LEVEL AVENGERS STARK ARMORY HALL (x: 344..446, z: -486..-422)
    const hallGroup = new THREE.Group();
    const hallRoofMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.45, metalness: 0.72 });
    const glassWallMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.26,
      roughness: 0.12,
      metalness: 0.25,
    });

    // Sleek Open-Front Armory Canopy Roof + Pillars (tall 10m ceiling, wide open front/sides for zero clutter!)
    const hallCanopy = new THREE.Mesh(new THREE.BoxGeometry(92, 1.1, 56), hallRoofMat);
    hallCanopy.position.set(cx, 10.5, cz + 36);
    const canopyNeon = new THREE.Mesh(new THREE.BoxGeometry(92.4, 0.35, 56.4), cyanNeonMat);
    canopyNeon.position.set(cx, 10.0, cz + 36);
    hallGroup.add(hallCanopy, canopyNeon);

    for (const px of [cx - 42, cx - 18, cx + 18, cx + 42]) {
      for (const pz of [cz + 11, cz + 61]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 10.2, 10), metalShellMat);
        col.position.set(px, 5.1, pz);
        hallGroup.add(col);
      }
    }

    // Center Stark Holographic Tactical Briefing Table (at x=395, z=-454)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(cx, 0, cz + 36);
    const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.05, 24), darkTitaniumMat);
    tableBase.position.y = 0.52;
    const tableRing = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.14, 10, 32), cyanNeonMat);
    tableRing.rotation.x = Math.PI / 2;
    tableRing.position.y = 1.08;
    const holoTower = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 6), cyanNeonMat);
    holoTower.position.set(cx, 2.9, cz + 36);
    const holoOrbit = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.06, 8, 32), cyanNeonMat);
    holoOrbit.rotation.x = Math.PI * 0.35;
    holoOrbit.position.set(cx, 2.6, cz + 36);
    tableGroup.add(tableBase, tableRing);
    this.fxGroup.add(holoTower, holoOrbit);
    this.hologramSpinners.push(holoTower, holoOrbit);
    hallGroup.add(tableGroup);

    // 4. 10 ILLUMINATED HERO SUIT DISPLAY PODS INSIDE THE STARK ARMORY HALL
    const suits = Object.values(AVENGERS_SUIT_CATALOG);
    this.suitPods = [];
    for (let i = 0; i < suits.length; i++) {
      const suit = suits[i];
      const row = i < 5 ? 0 : 1;
      const colIdx = i % 5;
      const px = cx - 32 + colIdx * 16;
      const pz = row === 0 ? cz + 20 : cz + 52;

      const pod = new THREE.Group();
      pod.position.set(px, 0, pz);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, 0.36, 18), darkTitaniumMat);
      plinth.position.y = 0.18;
      const glowMat = new THREE.MeshStandardMaterial({
        color: suit.accentColor,
        emissive: suit.accentColor,
        emissiveIntensity: 1.5,
        roughness: 0.25,
      });
      ctx.neonMaterials.push(glowMat);
      const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.1, 8, 24), glowMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 0.38;

      const glassTube = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.22, 3.2, 18, 1, true),
        glassWallMat
      );
      glassTube.position.y = 1.95;

      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.24, 18), darkTitaniumMat);
      topCap.position.y = 3.65;

      // Full Articulated Sculpted Suit Mannequin inside Illuminated Glass Pod
      const mannequin = new THREE.Group();
      mannequin.position.set(px, 0.36, pz);
      const podRig = createCharacterRig(
        {
          jacketColor: suit.primaryColor,
          shirtColor: suit.secondaryColor,
          pantsColor: suit.secondaryColor,
          shoeColor: suit.primaryColor,
          hairColor: suit.id === 'thor' ? '#eab308' : '#18181b',
          hatColor: null,
          skinColor: suit.id === 'hulk' ? '#22c55e' : '#e0ac85',
          isSpiderMan: suit.id === 'spiderman',
        },
        false
      );
      this.applySuitToRig(suit.id, podRig);
      const podScale = suit.id === 'hulkbuster' ? 0.92 : suit.id === 'hulk' ? 0.94 : 1.05;
      podRig.root.scale.set(podScale, podScale, podScale);
      mannequin.add(podRig.root);
      this.fxGroup.add(mannequin);

      pod.add(plinth, ringMesh, glassTube, topCap);
      hallGroup.add(pod);

      this.suitPods.push({
        suit,
        x: px,
        y: 0,
        z: pz,
        pedestalGlow: ringMesh,
        mannequin,
      });
    }

    // 5. LIVE ANIMATED MOVIE SUPERHERO NPCS PATROLLING THE STARK ARMORY & PLAZA!
    this.heroNPCs = [];
    for (let i = 0; i < suits.length; i++) {
      const suit = suits[i];
      const rig = createCharacterRig({
        jacketColor: suit.primaryColor,
        shirtColor: suit.secondaryColor,
        pantsColor: suit.secondaryColor,
        shoeColor: suit.primaryColor,
        hairColor: suit.id === 'thor' ? '#eab308' : '#18181b',
        hatColor: null,
        skinColor: suit.id === 'hulk' ? '#22c55e' : '#e0ac85',
        isSpiderMan: suit.id === 'spiderman',
      });
      const overlay = this.applySuitToRig(suit.id, rig);
      const scale = suit.scale;
      rig.root.scale.set(scale, scale, scale);

      const angle = (i / suits.length) * Math.PI * 2;
      const rad = 18 + (i % 3) * 10;
      const hx = cx + Math.cos(angle) * rad;
      const hz = cz + 38 + Math.sin(angle) * (rad * 0.65);
      rig.root.position.set(hx, 0, hz);
      this.fxGroup.add(rig.root);

      this.heroNPCs.push({
        suit,
        rig,
        overlay,
        x: hx,
        y: 0,
        z: hz,
        yaw: angle + Math.PI * 0.5,
        homeX: cx,
        homeZ: cz + 38,
        patrolAngle: angle,
        patrolRadius: rad,
        animPhase: i * 1.3,
      });
    }

    this.rootGroup.add(hallGroup);
    ctx.worldGroup.add(this.rootGroup);

    // Spatial Culling Registration (large radius so tower & plaza stay razor crisp from Burj/Midtown!)
    ctx.spatialChunks.push({
      id: 'chunk_avengers_tower',
      group: this.rootGroup,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, 70, cz), 240),
      maxDistSq: 1900 * 1900,
    });

    ctx.markers.push({
      id: 'm_avengers_tower',
      name: 'Avengers Tower & Hero Suit Armory',
      district: 'avengers_tower',
      x: cx,
      y: 0,
      z: cz + 36,
      kind: 'landmark',
      color: '#38bdf8',
    });
  }

  private ensureRigSaved(rig: CharacterRig): SuitRigBinding {
    let binding = this.rigBindings.get(rig);
    if (!binding) {
      const hairVisibilities: Record<string, boolean> = {};
      const hairSet = new Set<THREE.Object3D>();
      for (const [k, obj] of Object.entries(rig.hairMeshes)) {
        hairVisibilities[k] = obj.visible;
        hairSet.add(obj);
      }
      const headExtras: Array<{ obj: THREE.Object3D; visible: boolean }> = [];
      for (const ch of rig.headGroup.children) {
        if (ch !== rig.headMesh && ch !== rig.hatMesh && ch !== rig.shadesMesh && !hairSet.has(ch)) {
          headExtras.push({ obj: ch, visible: ch.visible });
        }
      }
      const chestExtras: Array<{ obj: THREE.Object3D; visible: boolean }> = [];
      for (const ch of rig.chestPivot.children) {
        if (ch !== rig.chainMesh) {
          chestExtras.push({ obj: ch, visible: ch.visible });
        }
      }
      binding = {
        saved: {
          skinColor: rig.skinMat.color.getHex(),
          skinMap: rig.skinMat.map,
          skinRough: rig.skinMat.roughness,
          skinMetal: rig.skinMat.metalness,
          jacketColor: rig.jacketMat.color.getHex(),
          jacketMap: rig.jacketMat.map,
          jacketRough: rig.jacketMat.roughness,
          jacketMetal: rig.jacketMat.metalness,
          shirtColor: rig.shirtMat.color.getHex(),
          shirtMap: rig.shirtMat.map,
          shirtRough: rig.shirtMat.roughness,
          shirtMetal: rig.shirtMat.metalness,
          pantsColor: rig.pantsMat.color.getHex(),
          pantsMap: rig.pantsMat.map,
          pantsRough: rig.pantsMat.roughness,
          pantsMetal: rig.pantsMat.metalness,
          shoeColor: rig.shoeMat.color.getHex(),
          shoeMap: rig.shoeMat.map,
          shoeRough: rig.shoeMat.roughness,
          shoeMetal: rig.shoeMat.metalness,
          hatVisible: rig.hatMesh.visible,
          shadesVisible: rig.shadesMesh.visible,
          headMeshVisible: rig.headMesh.visible,
          hairColor: rig.hairMat.color.getHex(),
          hairVisibilities,
          headExtras,
          chestExtras,
        },
        attachments: [],
      };
      this.rigBindings.set(rig, binding);
    }
    return binding;
  }

  private clearRigSuitAttachments(rig: CharacterRig) {
    const binding = this.rigBindings.get(rig);
    if (!binding) return;
    for (const pair of binding.attachments) {
      pair.parent.remove(pair.child);
    }
    binding.attachments.length = 0;

    // Restore base materials & accessories cleanly
    const s = binding.saved;
    rig.skinMat.color.setHex(s.skinColor);
    rig.skinMat.map = s.skinMap;
    rig.skinMat.roughness = s.skinRough;
    rig.skinMat.metalness = s.skinMetal;
    rig.skinMat.needsUpdate = true;

    rig.jacketMat.color.setHex(s.jacketColor);
    rig.jacketMat.map = s.jacketMap;
    rig.jacketMat.roughness = s.jacketRough;
    rig.jacketMat.metalness = s.jacketMetal;
    rig.jacketMat.needsUpdate = true;

    rig.shirtMat.color.setHex(s.shirtColor);
    rig.shirtMat.map = s.shirtMap;
    rig.shirtMat.roughness = s.shirtRough;
    rig.shirtMat.metalness = s.shirtMetal;
    rig.shirtMat.needsUpdate = true;

    rig.pantsMat.color.setHex(s.pantsColor);
    rig.pantsMat.map = s.pantsMap;
    rig.pantsMat.roughness = s.pantsRough;
    rig.pantsMat.metalness = s.pantsMetal;
    rig.pantsMat.needsUpdate = true;

    rig.shoeMat.color.setHex(s.shoeColor);
    rig.shoeMat.map = s.shoeMap;
    rig.shoeMat.roughness = s.shoeRough;
    rig.shoeMat.metalness = s.shoeMetal;
    rig.shoeMat.needsUpdate = true;

    rig.hatMesh.visible = s.hatVisible;
    rig.shadesMesh.visible = s.shadesVisible;
    rig.headMesh.visible = s.headMeshVisible;
    rig.hairMat.color.setHex(s.hairColor);
    for (const [k, obj] of Object.entries(rig.hairMeshes)) {
      if (k in s.hairVisibilities) obj.visible = s.hairVisibilities[k];
    }
    for (const extra of s.headExtras) {
      extra.obj.visible = extra.visible;
    }
    for (const extra of s.chestExtras) {
      extra.obj.visible = extra.visible;
    }
    rig.root.scale.set(1, 1, 1);
  }

  /**
   * Builds and attaches movie-accurate, multi-part articulated PBR hero armor across chest,
   * head/helmet, shoulders, forearm gauntlets/weapons, and greaves/boots.
   */
  public applySuitToRig(suitId: AvengersSuitId, rig?: CharacterRig): THREE.Group {
    const chestGroup = new THREE.Group();
    if (rig) {
      this.clearRigSuitAttachments(rig);
    }
    if (suitId === 'none') {
      return chestGroup;
    }

    const spec = AVENGERS_SUIT_CATALOG[suitId];
    const binding = rig ? this.ensureRigSaved(rig) : null;

    const attachTo = (parent: THREE.Object3D, child: THREE.Object3D) => {
      parent.add(child);
      binding?.attachments.push({ parent, child });
    };

    // Apply hero-accurate PBR base suit materials regardless of protagonist (works on Spider-Man, Maya & Sheru Bhai!)
    if (rig) {
      const isArmor =
        suitId === 'iron_man' ||
        suitId === 'hulkbuster' ||
        suitId === 'doctor_doom' ||
        suitId === 'black_panther';
      const baseMetal =
        suitId === 'iron_man' || suitId === 'hulkbuster'
          ? 0.9
          : isArmor
          ? 0.72
          : suitId === 'thor' || suitId === 'loki'
          ? 0.45
          : 0.14;
      const baseRough =
        suitId === 'iron_man' || suitId === 'hulkbuster'
          ? 0.18
          : isArmor
          ? 0.28
          : suitId === 'hulk'
          ? 0.78
          : 0.48;

      if (suitId !== 'spiderman') {
        rig.jacketMat.map = null;
        rig.shirtMat.map = null;
        rig.pantsMat.map = null;
        rig.shoeMat.map = null;
        rig.skinMat.map = null;
      }

      rig.jacketMat.color.set(suitId === 'spiderman' ? '#b91c1c' : spec.primaryColor);
      rig.jacketMat.metalness = suitId === 'spiderman' ? 0.58 : baseMetal;
      rig.jacketMat.roughness = suitId === 'spiderman' ? 0.24 : baseRough;
      rig.jacketMat.needsUpdate = true;

      rig.shirtMat.color.set(spec.secondaryColor);
      rig.shirtMat.metalness = baseMetal * 0.85;
      rig.shirtMat.roughness = baseRough;
      rig.shirtMat.needsUpdate = true;

      rig.pantsMat.color.set(
        suitId === 'iron_man'
          ? '#991b1b'
          : suitId === 'hulkbuster'
          ? '#7f1d1d'
          : suitId === 'hulk'
          ? '#6b21a8'
          : spec.secondaryColor
      );
      rig.pantsMat.metalness = suitId === 'hulk' ? 0.02 : baseMetal * 0.8;
      rig.pantsMat.roughness = suitId === 'hulk' ? 0.88 : baseRough + 0.06;
      rig.pantsMat.needsUpdate = true;

      rig.shoeMat.color.set(
        suitId === 'iron_man' || suitId === 'hulkbuster'
          ? '#b91c1c'
          : suitId === 'hulk'
          ? '#16a34a'
          : spec.primaryColor
      );
      rig.shoeMat.metalness = suitId === 'hulk' ? 0.04 : baseMetal;
      rig.shoeMat.roughness = suitId === 'hulk' ? 0.72 : baseRough;
      rig.shoeMat.needsUpdate = true;

      if (suitId === 'hulk') {
        rig.skinMat.color.set('#16a34a');
      } else if (
        suitId === 'iron_man' ||
        suitId === 'hulkbuster' ||
        suitId === 'black_panther' ||
        suitId === 'doctor_doom'
      ) {
        rig.skinMat.color.set(spec.primaryColor);
      } else if (suitId === 'captain_america' || suitId === 'thor' || suitId === 'loki' || suitId === 'dr_strange') {
        rig.skinMat.color.set('#d9a480');
      }
      rig.skinMat.needsUpdate = true;

      const fullHelmet =
        suitId === 'iron_man' ||
        suitId === 'hulkbuster' ||
        suitId === 'doctor_doom' ||
        suitId === 'black_panther' ||
        suitId === 'spiderman';

      // Prevent protagonist head extras (Spidey goggles / Sheru mane & snout) or suit lapels from clipping through armor
      if (binding) {
        const hideExtras = fullHelmet || Boolean(rig.isSpiderMan) || Boolean(rig.isSheruBhai);
        for (const extra of binding.saved.headExtras) {
          extra.obj.visible = !hideExtras ? extra.visible : false;
        }
        if (suitId !== 'spiderman' && rig.isSheruBhai) {
          for (const extra of binding.saved.chestExtras) {
            // Keep torso volume intact, hide tailored blazer lapels/chains under armor
            extra.obj.visible = extra.obj === rig.torsoMesh;
          }
        }
      }

      rig.hatMesh.visible = false;
      rig.shadesMesh.visible = false;

      if (fullHelmet) {
        rig.headMesh.visible = false;
        Object.values(rig.hairMeshes).forEach((m) => {
          m.visible = false;
        });
      } else {
        rig.headMesh.visible = true;
        Object.values(rig.hairMeshes).forEach((m) => {
          m.visible = false;
        });
        if (suitId === 'thor') {
          rig.hairMat.color.set('#eab308');
          if (rig.hairMeshes.long) rig.hairMeshes.long.visible = true;
          else if (rig.hairMeshes.short) rig.hairMeshes.short.visible = true;
        } else if (suitId === 'loki' || suitId === 'dr_strange' || suitId === 'hulk') {
          rig.hairMat.color.set('#18181b');
          if (rig.hairMeshes.short) rig.hairMeshes.short.visible = true;
        }
      }
    }

    // Shared high-grade PBR materials
    const nanoGoldMat = new THREE.MeshPhysicalMaterial({
      color: '#facc15',
      roughness: 0.16,
      metalness: 0.95,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const starkCrimsonMat = new THREE.MeshPhysicalMaterial({
      color: '#991b1b',
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.34,
      metalness: 0.86,
    });
    const chromeSteelMat = new THREE.MeshStandardMaterial({
      color: '#d8dee9',
      roughness: 0.2,
      metalness: 0.94,
    });
    const vibraniumMat = new THREE.MeshPhysicalMaterial({
      color: '#111827',
      roughness: 0.24,
      metalness: 0.82,
      clearcoat: 0.7,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: '#5c3317',
      roughness: 0.72,
      metalness: 0.08,
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#38bdf8',
      emissiveIntensity: 2.6,
      roughness: 0.12,
    });
    const emeraldGlow = new THREE.MeshStandardMaterial({
      color: '#bbf7d0',
      emissive: '#22c55e',
      emissiveIntensity: 2.2,
      roughness: 0.14,
    });
    const violetGlow = new THREE.MeshStandardMaterial({
      color: '#e9d5ff',
      emissive: '#a855f7',
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });

    const chestTarget = rig ? rig.chestPivot : chestGroup;
    const headTarget = rig ? rig.headGroup : chestGroup;
    const headYOffset = rig ? 0 : 0.71;

    if (suitId === 'iron_man' || suitId === 'hulkbuster') {
      const isHB = suitId === 'hulkbuster';
      const armMat = starkCrimsonMat;

      // Sculpted Multi-Plate Pectoral Cuirass & Rib Segments
      const pecGeo = new RoundedBoxGeometry(isHB ? 0.27 : 0.21, isHB ? 0.23 : 0.18, 0.12, 3, 0.03);
      for (const sx of [-1, 1]) {
        const pec = new THREE.Mesh(pecGeo, armMat);
        pec.position.set(sx * (isHB ? 0.145 : 0.115), 0.37, 0.12);
        pec.rotation.y = sx * -0.18;
        pec.rotation.z = sx * 0.08;
        chestGroup.add(pec);

        const collarPlate = new THREE.Mesh(
          new RoundedBoxGeometry(0.14, 0.08, 0.16, 2, 0.02),
          nanoGoldMat
        );
        collarPlate.position.set(sx * 0.13, 0.52, 0.04);
        collarPlate.rotation.z = sx * -0.24;
        chestGroup.add(collarPlate);
      }

      // Abdominal Gold Core Plates + Belt Trim
      for (let ab = 0; ab < 3; ab++) {
        const plate = new THREE.Mesh(
          new RoundedBoxGeometry((isHB ? 0.38 : 0.28) - ab * 0.02, 0.068, 0.26, 2, 0.018),
          ab % 2 === 0 ? gunmetalMat : armMat
        );
        plate.position.set(0, 0.19 - ab * 0.072, 0.02);
        chestGroup.add(plate);
      }

      // High-Detail Concentric Arc Reactor Housing + Cyan Plasma Core
      const reactorBezel = new THREE.Mesh(
        new THREE.TorusGeometry(isHB ? 0.108 : 0.076, isHB ? 0.022 : 0.016, 10, 24),
        chromeSteelMat
      );
      reactorBezel.position.set(0, 0.36, 0.178);
      const reactorCore = new THREE.Mesh(
        new THREE.CylinderGeometry(isHB ? 0.085 : 0.058, isHB ? 0.085 : 0.058, 0.036, 6),
        cyanGlow
      );
      reactorCore.rotation.x = Math.PI / 2;
      reactorCore.position.set(0, 0.36, 0.17);
      chestGroup.add(reactorBezel, reactorCore);

      // Dorsal Air-Brake Flaps & Twin Flight Thruster Bells
      const pack = new THREE.Mesh(
        new RoundedBoxGeometry(isHB ? 0.44 : 0.3, isHB ? 0.46 : 0.34, 0.18, 3, 0.035),
        isHB ? armMat : gunmetalMat
      );
      pack.position.set(0, 0.34, -0.17);
      chestGroup.add(pack);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(
          new RoundedBoxGeometry(0.12, 0.28, 0.04, 2, 0.012),
          isHB ? nanoGoldMat : armMat
        );
        wing.position.set(sx * (isHB ? 0.22 : 0.16), 0.42, -0.22);
        wing.rotation.z = sx * -0.32;
        wing.rotation.x = -0.22;
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.12, 12), chromeSteelMat);
        nozzle.position.set(sx * 0.1, 0.17, -0.22);
        const jetGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.03, 0.03, 12), cyanGlow);
        jetGlow.position.set(sx * 0.1, 0.11, -0.22);
        chestGroup.add(wing, nozzle, jetGlow);
      }

      if (isHB) {
        const domeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.068, 10, 22), nanoGoldMat);
        domeCollar.rotation.x = Math.PI / 2;
        domeCollar.position.set(0, 0.56, 0);
        chestGroup.add(domeCollar);
      }

      // Sculpted Iron Man / Hulkbuster Helmet mounted cleanly on Head Group
      const helm = new THREE.Group();
      helm.position.set(0, headYOffset, 0);
      const helmCrown = new THREE.Mesh(
        new THREE.SphereGeometry(isHB ? 0.21 : 0.176, 20, 16),
        armMat
      );
      helmCrown.scale.set(0.95, 1.08, 1.04);
      const faceplate = new THREE.Mesh(
        new RoundedBoxGeometry(isHB ? 0.26 : 0.21, isHB ? 0.24 : 0.21, 0.14, 3, 0.032),
        nanoGoldMat
      );
      faceplate.position.set(0, -0.015, 0.098);
      const browCrest = new THREE.Mesh(
        new RoundedBoxGeometry(isHB ? 0.25 : 0.205, 0.055, 0.12, 2, 0.015),
        armMat
      );
      browCrest.position.set(0, 0.072, 0.105);
      const jawGuard = new THREE.Mesh(
        new RoundedBoxGeometry(0.17, 0.06, 0.11, 2, 0.018),
        armMat
      );
      jawGuard.position.set(0, -0.11, 0.115);
      helm.add(helmCrown, faceplate, browCrest, jawGuard);

      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.022, 0.03), cyanGlow);
        eye.position.set(sx * 0.054, 0.022, 0.168);
        eye.rotation.z = sx * -0.14;
        const earCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), nanoGoldMat);
        earCap.rotation.z = Math.PI / 2;
        earCap.position.set(sx * (isHB ? 0.2 : 0.168), 0.0, 0);
        helm.add(eye, earCap);
      }
      if (rig) attachTo(headTarget, helm);
      else chestGroup.add(helm);

      // Articulated Shoulder Pauldrons, Repulsor Gauntlets & Armored Greaves
      if (rig) {
        const armPairs: Array<[THREE.Group, THREE.Group, number]> = [
          [rig.leftArm, rig.leftForearm, -1],
          [rig.rightArm, rig.rightForearm, 1],
        ];
        for (const [upper, fore, side] of armPairs) {
          const pauldron = new THREE.Mesh(
            new RoundedBoxGeometry(isHB ? 0.25 : 0.17, isHB ? 0.22 : 0.15, isHB ? 0.24 : 0.17, 3, 0.045),
            isHB ? armMat : nanoGoldMat
          );
          pauldron.position.set(side * 0.03, 0.02, 0);
          pauldron.rotation.z = side * -0.25;
          const trimRing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.12, 12), armMat);
          trimRing.position.set(0, -0.12, 0);
          attachTo(upper, pauldron);
          attachTo(upper, trimRing);

          const gauntlet = new THREE.Mesh(
            new RoundedBoxGeometry(isHB ? 0.18 : 0.135, 0.21, isHB ? 0.18 : 0.135, 3, 0.03),
            armMat
          );
          gauntlet.position.set(0, -0.11, 0);
          const wristBand = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 12), nanoGoldMat);
          wristBand.position.set(0, -0.2, 0);
          const repulsor = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 12), cyanGlow);
          repulsor.rotation.x = Math.PI / 2;
          repulsor.position.set(0, -0.25, 0.048);
          attachTo(fore, gauntlet);
          attachTo(fore, wristBand);
          attachTo(fore, repulsor);
        }

        const legPairs: Array<[THREE.Group, THREE.Group]> = [
          [rig.leftLeg, rig.leftShin],
          [rig.rightLeg, rig.rightShin],
        ];
        for (const [thigh, shin] of legPairs) {
          const thighPlate = new THREE.Mesh(
            new RoundedBoxGeometry(isHB ? 0.22 : 0.18, 0.24, isHB ? 0.23 : 0.19, 3, 0.04),
            armMat
          );
          thighPlate.position.set(0, -0.17, 0.01);
          const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.055, 12), nanoGoldMat);
          goldBand.position.set(0, -0.07, 0);
          attachTo(thigh, thighPlate);
          attachTo(thigh, goldBand);

          const kneeGuard = new THREE.Mesh(
            new RoundedBoxGeometry(0.14, 0.12, 0.12, 2, 0.028),
            nanoGoldMat
          );
          kneeGuard.position.set(0, -0.02, 0.06);
          const greave = new THREE.Mesh(
            new RoundedBoxGeometry(isHB ? 0.21 : 0.165, 0.26, isHB ? 0.22 : 0.175, 3, 0.032),
            armMat
          );
          greave.position.set(0, -0.17, 0.01);
          const bootThruster = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.024, 12), cyanGlow);
          bootThruster.position.set(0, -0.385, 0.04);
          attachTo(shin, kneeGuard);
          attachTo(shin, greave);
          attachTo(shin, bootThruster);
        }
      }
    } else if (suitId === 'hulk') {
      // Massive Gamma-Sculpted Musculature + Tattered Purple Shorts
      const shortsMat = new THREE.MeshStandardMaterial({ color: '#6b21a8', roughness: 0.92 });
      const greenSkinMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.68, metalness: 0.04 });

      const pecSculpt = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.32, 0.32, 4, 0.09), greenSkinMat);
      pecSculpt.position.set(0, 0.36, 0.04);
      const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.28, 14), shortsMat);
      shorts.position.set(0, -0.03, 0);
      chestGroup.add(pecSculpt, shorts);

      for (const sx of [-1, 1]) {
        const trap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), greenSkinMat);
        trap.position.set(sx * 0.22, 0.52, -0.01);
        chestGroup.add(trap);
      }

      if (rig) {
        for (const [upper, fore] of [
          [rig.leftArm, rig.leftForearm],
          [rig.rightArm, rig.rightForearm],
        ] as Array<[THREE.Group, THREE.Group]>) {
          const bicep = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), greenSkinMat);
          bicep.scale.set(1.05, 1.45, 1.05);
          bicep.position.set(0, -0.11, 0);
          const fist = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.145, 0.145, 3, 0.04), greenSkinMat);
          fist.position.set(0, -0.25, 0.01);
          attachTo(upper, bicep);
          attachTo(fore, fist);
        }
      }
    } else if (suitId === 'thor') {
      // Sculpted Asgardian Armor Chestplate + 6 Silver Discs + Crimson Flowing Cape + Mjolnir
      const armorBody = new THREE.Mesh(new RoundedBoxGeometry(0.47, 0.44, 0.28, 3, 0.04), gunmetalMat);
      armorBody.position.set(0, 0.31, 0.015);
      const cape = new THREE.Mesh(new RoundedBoxGeometry(0.6, 1.08, 0.05, 2, 0.015), starkCrimsonMat);
      cape.position.set(0, 0.04, -0.19);
      cape.rotation.x = 0.14;
      chestGroup.add(armorBody, cape);

      for (const dx of [-0.135, 0.135]) {
        for (const dy of [0.22, 0.35, 0.46]) {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 14), chromeSteelMat);
          disc.rotation.x = Math.PI / 2;
          disc.position.set(dx, dy, 0.158);
          const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 14), cyanGlow);
          glowRing.position.set(dx, dy, 0.175);
          chestGroup.add(disc, glowRing);
        }
      }

      // Winged Asgardian Crown Helmet OR Golden Locks
      const helmGroup = new THREE.Group();
      helmGroup.position.set(0, headYOffset, 0);
      const browRim = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 8, 20), chromeSteelMat);
      browRim.rotation.x = Math.PI / 2;
      browRim.position.set(0, 0.08, 0);
      helmGroup.add(browRim);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), chromeSteelMat);
        wing.position.set(sx * 0.19, 0.14, -0.02);
        wing.rotation.z = sx * -0.55;
        wing.rotation.x = -0.3;
        helmGroup.add(wing);
      }
      if (rig) attachTo(headTarget, helmGroup);
      else chestGroup.add(helmGroup);

      // Detailed Mjolnir Hammer + Shoulder Pauldrons
      const buildMjolnir = () => {
        const mj = new THREE.Group();
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.38, 10), leatherMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.set(0, 0, 0.12);
        const head = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.16, 0.28, 2, 0.025), chromeSteelMat);
        head.position.set(0, 0, 0.31);
        const runeLine = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.04, 0.16), cyanGlow);
        runeLine.position.set(0, 0, 0.31);
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 12), leatherMat);
        strap.position.set(0, 0, -0.08);
        mj.add(handle, head, runeLine, strap);
        return mj;
      };

      if (rig) {
        const mj = buildMjolnir();
        mj.position.set(0, -0.25, 0.06);
        attachTo(rig.rightForearm, mj);
        for (const [arm, side] of [
          [rig.leftArm, -1],
          [rig.rightArm, 1],
        ] as Array<[THREE.Group, number]>) {
          const p = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.13, 0.17, 3, 0.04), chromeSteelMat);
          p.position.set(side * 0.02, 0.01, 0);
          attachTo(arm, p);
        }
      } else {
        const mj = buildMjolnir();
        mj.position.set(0.36, 0.14, 0.18);
        mj.rotation.x = -0.3;
        chestGroup.add(mj);
      }
    } else if (suitId === 'loki') {
      const emeraldCapeMat = new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.72 });
      const armorBody = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.45, 0.27, 3, 0.04), emeraldCapeMat);
      armorBody.position.set(0, 0.3, 0.01);
      const cape = new THREE.Mesh(new RoundedBoxGeometry(0.58, 1.08, 0.05, 2, 0.015), emeraldCapeMat);
      cape.position.set(0, 0.04, -0.19);
      cape.rotation.x = 0.12;
      const goldTrim = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.07, 0.28, 2, 0.015), nanoGoldMat);
      goldTrim.position.set(0, 0.46, 0.01);
      chestGroup.add(armorBody, cape, goldTrim);

      // Regal Sculpted Gold Horned Crown on Head
      const crown = new THREE.Group();
      crown.position.set(0, headYOffset, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.172, 0.1, 18), nanoGoldMat);
      band.position.set(0, 0.1, 0);
      const browPiece = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.04), nanoGoldMat);
      browPiece.position.set(0, 0.04, 0.165);
      crown.add(band, browPiece);
      for (const sx of [-1, 1]) {
        const hornBase = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.26, 8), nanoGoldMat);
        hornBase.position.set(sx * 0.135, 0.22, 0.04);
        hornBase.rotation.z = -sx * 0.32;
        hornBase.rotation.x = -0.35;
        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.24, 8), nanoGoldMat);
        hornTip.position.set(sx * 0.19, 0.37, -0.05);
        hornTip.rotation.z = -sx * 0.14;
        hornTip.rotation.x = -0.78;
        crown.add(hornBase, hornTip);
      }
      if (rig) attachTo(headTarget, crown);
      else chestGroup.add(crown);

      // Chitauri Scepter with Mind Stone
      const scepter = new THREE.Group();
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.4, 10), nanoGoldMat);
      const blade = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 16, Math.PI * 1.3), nanoGoldMat);
      blade.position.set(0, 0.72, 0);
      blade.rotation.z = -Math.PI * 0.15;
      const mindStone = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), cyanGlow);
      mindStone.position.set(0, 0.72, 0);
      scepter.add(staff, blade, mindStone);
      if (rig) {
        scepter.position.set(0, -0.22, 0.08);
        scepter.rotation.x = Math.PI * 0.4;
        attachTo(rig.rightForearm, scepter);
      } else {
        scepter.position.set(-0.36, 0.26, 0.2);
        chestGroup.add(scepter);
      }
    } else if (suitId === 'doctor_doom') {
      const doomGreen = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.82 });
      const cloak = new THREE.Mesh(new RoundedBoxGeometry(0.64, 1.15, 0.05, 2, 0.015), doomGreen);
      cloak.position.set(0, 0.02, -0.19);
      cloak.rotation.x = 0.1;
      const tunicChest = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.45, 0.275, 3, 0.04), doomGreen);
      tunicChest.position.set(0, 0.3, 0.01);
      const beltPlate = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.09, 0.285, 2, 0.015), leatherMat);
      beltPlate.position.set(0, 0.03, 0.01);
      chestGroup.add(cloak, tunicChest, beltPlate);

      for (const sx of [-1, 1]) {
        const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.032, 16), nanoGoldMat);
        clasp.rotation.x = Math.PI / 2;
        clasp.position.set(sx * 0.165, 0.48, 0.155);
        const shoulderChain = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), nanoGoldMat);
        shoulderChain.position.set(sx * 0.06, 0.49, 0.15);
        chestGroup.add(clasp, shoulderChain);
      }

      // Hooded Latverian Cowl + Riveted Iron Mask
      const doomHead = new THREE.Group();
      doomHead.position.set(0, headYOffset, 0);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 14), doomGreen);
      hood.scale.set(1.04, 1.12, 1.06);
      const mask = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.23, 0.11, 3, 0.028), chromeSteelMat);
      mask.position.set(0, -0.01, 0.115);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.04), chromeSteelMat);
      brow.position.set(0, 0.068, 0.165);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.03), gunmetalMat);
      grille.position.set(0, -0.075, 0.165);
      doomHead.add(hood, mask, brow, grille);
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.03), emeraldGlow);
        eye.position.set(sx * 0.05, 0.02, 0.168);
        doomHead.add(eye);
      }
      if (rig) attachTo(headTarget, doomHead);
      else chestGroup.add(doomHead);

      if (rig) {
        for (const [arm, fore, side] of [
          [rig.leftArm, rig.leftForearm, -1],
          [rig.rightArm, rig.rightForearm, 1],
        ] as Array<[THREE.Group, THREE.Group, number]>) {
          const armGuard = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.14, 0.16, 3, 0.03), chromeSteelMat);
          armGuard.position.set(side * 0.02, 0.01, 0);
          const gauntlet = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.21, 0.135, 3, 0.025), chromeSteelMat);
          gauntlet.position.set(0, -0.11, 0);
          const palmGlow = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), emeraldGlow);
          palmGlow.position.set(0, -0.25, 0.045);
          attachTo(arm, armGuard);
          attachTo(fore, gauntlet);
          attachTo(fore, palmGlow);
        }
      }
    } else if (suitId === 'spiderman') {
      // Iron Spider Nanotech Crimson/Gold Chest Spider Crest + 4 Articulated Golden Waldoes
      const chestCore = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.36, 0.24, 3, 0.05), starkCrimsonMat);
      chestCore.position.set(0, 0.32, 0.01);
      const spiderBody = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), nanoGoldMat);
      spiderBody.scale.set(0.85, 1.45, 0.38);
      spiderBody.position.set(0, 0.33, 0.145);
      chestGroup.add(chestCore, spiderBody);
      for (let i = 0; i < 4; i++) {
        const dy = 0.42 - i * 0.062;
        for (const sx of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.024), nanoGoldMat);
          leg.position.set(sx * 0.095, dy, 0.15);
          leg.rotation.z = sx * (i < 2 ? 0.48 : -0.45);
          chestGroup.add(leg);
        }
      }

      const backPod = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), nanoGoldMat);
      backPod.scale.set(1.0, 1.15, 0.65);
      backPod.position.set(0, 0.35, -0.15);
      chestGroup.add(backPod);

      for (let w = 0; w < 4; w++) {
        const side = w % 2 === 0 ? -1 : 1;
        const upper = w < 2;
        const waldo = new THREE.Group();
        waldo.position.set(side * 0.14, upper ? 0.44 : 0.28, -0.18);
        const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.58, 8), nanoGoldMat);
        seg1.position.set(side * 0.24, upper ? 0.26 : -0.12, -0.16);
        seg1.rotation.z = -side * (upper ? 0.65 : 1.05);
        seg1.rotation.x = -0.35;
        const joint = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), gunmetalMat);
        joint.position.set(side * 0.36, upper ? 0.42 : -0.2, -0.12);
        const seg2 = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.52, 8), nanoGoldMat);
        seg2.position.set(side * 0.48, upper ? 0.58 : -0.02, -0.05);
        seg2.rotation.z = side * 0.32;
        const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), cyanGlow);
        tipGlow.position.set(side * 0.54, upper ? 0.82 : 0.2, -0.02);
        waldo.add(seg1, joint, seg2, tipGlow);
        chestGroup.add(waldo);
      }

      // Iron Spider Mask & Glowing Golden Lenses
      const spHead = new THREE.Group();
      spHead.position.set(0, headYOffset, 0);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.172, 18, 14), starkCrimsonMat);
      spHead.add(helm);
      for (const sx of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.025), nanoGoldMat);
        lens.position.set(sx * 0.056, 0.022, 0.162);
        lens.rotation.z = sx * -0.18;
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.03), cyanGlow);
        core.position.set(sx * 0.056, 0.022, 0.164);
        core.rotation.z = sx * -0.18;
        spHead.add(lens, core);
      }
      if (rig) attachTo(headTarget, spHead);
      else chestGroup.add(spHead);
    } else if (suitId === 'captain_america') {
      const capBlue = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.46, metalness: 0.24 });
      const vest = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.44, 0.27, 3, 0.04), capBlue);
      vest.position.set(0, 0.3, 0.01);
      const star = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.035, 5), chromeSteelMat);
      star.rotation.x = Math.PI / 2;
      star.position.set(0, 0.36, 0.155);
      const harnessL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.28), leatherMat);
      harnessL.position.set(-0.14, 0.31, 0.01);
      const harnessR = harnessL.clone();
      harnessR.position.x = 0.14;
      const belt = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.08, 0.28, 2, 0.015), leatherMat);
      belt.position.set(0, 0.04, 0.01);
      chestGroup.add(vest, star, harnessL, harnessR, belt);

      // Tactical Helmeted Cap Cowl
      const capHead = new THREE.Group();
      capHead.position.set(0, headYOffset, 0);
      const cowl = new THREE.Mesh(
        new THREE.SphereGeometry(0.174, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
        capBlue
      );
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.18), leatherMat);
      strap.position.set(0, -0.09, 0.02);
      const aBadge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.02), chromeSteelMat);
      aBadge.position.set(0, 0.1, 0.165);
      capHead.add(cowl, strap, aBadge);
      if (rig) attachTo(headTarget, capHead);
      else chestGroup.add(capHead);

      // Concave Multi-Ring Vibranium Shield
      const shield = new THREE.Group();
      const sRed = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.035, 28), starkCrimsonMat);
      sRed.rotation.x = Math.PI / 2;
      const sWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.042, 26), chromeSteelMat);
      sWhite.rotation.x = Math.PI / 2;
      const sMidRed = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.046, 24), starkCrimsonMat);
      sMidRed.rotation.x = Math.PI / 2;
      const sBlue = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 22), capBlue);
      sBlue.rotation.x = Math.PI / 2;
      const sStar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.056, 5), chromeSteelMat);
      sStar.rotation.x = Math.PI / 2;
      shield.add(sRed, sWhite, sMidRed, sBlue, sStar);

      if (rig) {
        shield.position.set(-0.08, -0.14, 0.05);
        shield.rotation.y = -Math.PI / 2;
        attachTo(rig.leftForearm, shield);
      } else {
        shield.position.set(-0.36, 0.26, 0.14);
        shield.rotation.y = -0.45;
        chestGroup.add(shield);
      }
    } else if (suitId === 'dr_strange') {
      const cloakMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.72 });
      const tunicMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.78 });
      const tunic = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.45, 0.265, 3, 0.04), tunicMat);
      tunic.position.set(0, 0.3, 0.01);
      const cloak = new THREE.Mesh(new RoundedBoxGeometry(0.64, 1.1, 0.05, 2, 0.015), cloakMat);
      cloak.position.set(0, 0.04, -0.19);
      cloak.rotation.x = 0.16;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.058, 10, 18, Math.PI), cloakMat);
      collar.position.set(0, 0.6, -0.07);
      const eyeBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.032, 16), nanoGoldMat);
      eyeBezel.rotation.x = Math.PI / 2;
      eyeBezel.position.set(0, 0.41, 0.16);
      const timeStone = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), emeraldGlow);
      timeStone.position.set(0, 0.41, 0.175);
      chestGroup.add(tunic, cloak, collar, eyeBezel, timeStone);

      const mandalaMat = new THREE.MeshBasicMaterial({ color: '#fb923c', wireframe: true });
      const makeMandala = () => {
        const mg = new THREE.Group();
        const r1 = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.22, 8), mandalaMat);
        const r2 = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.12, 6), mandalaMat);
        r2.rotation.z = Math.PI / 6;
        mg.add(r1, r2);
        return mg;
      };
      if (rig) {
        const mL = makeMandala();
        mL.position.set(0, -0.27, 0.08);
        mL.rotation.x = Math.PI / 2;
        const mR = makeMandala();
        mR.position.set(0, -0.27, 0.08);
        mR.rotation.x = Math.PI / 2;
        attachTo(rig.leftForearm, mL);
        attachTo(rig.rightForearm, mR);
      } else {
        for (const sx of [-1, 1]) {
          const mg = makeMandala();
          mg.position.set(sx * 0.36, 0.2, 0.36);
          chestGroup.add(mg);
        }
      }
    } else if (suitId === 'black_panther') {
      const chestWeave = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.44, 0.27, 3, 0.045), vibraniumMat);
      chestWeave.position.set(0, 0.3, 0.01);
      chestGroup.add(chestWeave);

      // Vibranium Silver Claw Necklace (8 individual claws)
      for (let t = 0; t < 8; t++) {
        const ang = ((t - 3.5) / 7) * 1.45;
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.068, 6), chromeSteelMat);
        tooth.position.set(Math.sin(ang) * 0.16, 0.49 - Math.cos(ang) * 0.045, Math.cos(ang) * 0.145);
        tooth.rotation.z = Math.sin(ang) * 0.4;
        tooth.rotation.x = Math.PI - 0.3;
        chestGroup.add(tooth);
      }

      // Glowing Violet Kinetic Ribs
      for (const sx of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.025), violetGlow);
          rib.position.set(sx * 0.11, 0.38 - r * 0.08, 0.15);
          rib.rotation.z = sx * -0.35;
          chestGroup.add(rib);
        }
      }

      // Sculpted Panther Cowl + Pointed Ears + Glowing Violet Eyes
      const bpHead = new THREE.Group();
      bpHead.position.set(0, headYOffset, 0);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.174, 18, 14), vibraniumMat);
      bpHead.add(helm);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.125, 6), vibraniumMat);
        ear.position.set(sx * 0.115, 0.21, -0.02);
        ear.rotation.z = sx * -0.18;
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.025), violetGlow);
        eye.position.set(sx * 0.054, 0.024, 0.164);
        eye.rotation.z = sx * -0.16;
        bpHead.add(ear, eye);
      }
      if (rig) attachTo(headTarget, bpHead);
      else chestGroup.add(bpHead);

      if (rig) {
        for (const fore of [rig.leftForearm, rig.rightForearm]) {
          const gaunt = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.2, 0.13, 3, 0.025), vibraniumMat);
          gaunt.position.set(0, -0.11, 0);
          attachTo(fore, gaunt);
          for (let c = -1; c <= 1; c++) {
            const claw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.085, 6), chromeSteelMat);
            claw.rotation.x = Math.PI;
            claw.position.set(c * 0.024, -0.29, 0.045);
            attachTo(fore, claw);
          }
        }
      }
    }

    if (rig) {
      attachTo(chestTarget, chestGroup);
    }
    return chestGroup;
  }

  /** Backward-compatible chest overlay helper used for detached previews */
  public createSuitOverlay(suitId: AvengersSuitId): THREE.Group {
    return this.applySuitToRig(suitId);
  }

  public equipSuit(
    suitId: AvengersSuitId,
    player: PlayerController,
    audio: AudioManager,
    vfx: VFXManager
  ): string {
    this.removePlayerOverlay(player);
    this.activeSuit = suitId;
    this.isFlying = false;
    this.shieldTimer = 0;

    if (suitId === 'none') {
      player.setOutfit(player.currentOutfitId);
      player.updateAppearance({});
      audio.playUIClick('click');
      return 'Returned to Civilian Hero Gear.';
    }

    const spec = AVENGERS_SUIT_CATALOG[suitId];
    const overlay = this.applySuitToRig(suitId, player.rig);
    player.rig.root.scale.set(spec.scale, spec.scale, spec.scale);
    this.playerOverlay = overlay;
    this.playerOverlayParent = player.rig.chestPivot;

    // Grant temporary armored overheal boost on equipping!
    player.overheal = Math.max(player.overheal, spec.id === 'hulkbuster' || spec.id === 'hulk' ? 50 : 35);
    player.health = player.maxHealth;
    player.stamina = player.maxStamina;

    vfx.spawnImpactSparks(player.position.x, player.position.y + 1.2, player.position.z, spec.accentColor, 18);
    audio.playUIClick('mission');
    return `Equipped ${spec.name}! (${spec.alias})`;
  }

  private removePlayerOverlay(player: PlayerController) {
    this.clearRigSuitAttachments(player.rig);
    if (this.playerOverlay && this.playerOverlayParent) {
      this.playerOverlayParent.remove(this.playerOverlay);
    }
    this.playerOverlay = null;
    this.playerOverlayParent = null;
    player.rig.root.scale.set(1, 1, 1);
  }

  public transferActiveSuit(fromRig: CharacterRig, toRig: CharacterRig) {
    this.clearRigSuitAttachments(fromRig);
    if (this.playerOverlay && this.playerOverlayParent) {
      this.playerOverlayParent.remove(this.playerOverlay);
    }
    this.playerOverlay = null;
    this.playerOverlayParent = null;
    fromRig.root.scale.set(1, 1, 1);

    if (this.activeSuit === 'none') {
      toRig.root.scale.set(1, 1, 1);
      return;
    }

    const spec = AVENGERS_SUIT_CATALOG[this.activeSuit];
    const overlay = this.applySuitToRig(this.activeSuit, toRig);
    toRig.root.scale.set(spec.scale, spec.scale, spec.scale);
    this.playerOverlay = overlay;
    this.playerOverlayParent = toRig.chestPivot;
  }

  public toggleFlight(player: PlayerController, audio: AudioManager): boolean {
    const spec = this.getCurrentSpec();
    if (!spec) return false;
    if (spec.canFly) {
      this.isFlying = !this.isFlying;
      if (this.isFlying) {
        player.velocity.y = Math.max(player.velocity.y, 12);
        player.isGrounded = false;
        audio.playNitroWhoosh();
      }
      return this.isFlying;
    } else if (spec.superLeap && player.isGrounded) {
      player.velocity.y = spec.id === 'hulk' || spec.id === 'hulkbuster' ? 28 : 20;
      player.velocity.x += -Math.sin(player.yaw) * 14;
      player.velocity.z += -Math.cos(player.yaw) * 14;
      player.isGrounded = false;
      audio.playExplosion();
      return true;
    }
    return false;
  }

  public triggerPrimary(
    player: PlayerController,
    cameraCtrl: CameraController,
    world: WorldManager,
    npcs: NPCManager,
    vehicles: VehicleManager,
    dinos: DinoManager,
    audio: AudioManager,
    vfx: VFXManager,
    onDamageKaiju?: (x: number, y: number, z: number, radius: number, dmg: number) => void
  ): string | null {
    const spec = this.getCurrentSpec();
    if (!spec || this.primaryCd > 0) return null;

    this.primaryCd = spec.id === 'spiderman' ? 0.22 : spec.id === 'hulk' ? 0.65 : 0.32;
    player.triggerWeaponAnimation(spec.id === 'hulk' || spec.id === 'black_panther');

    const aimDir = this._tmpDir.set(
      -Math.sin(cameraCtrl.yaw) * Math.cos(cameraCtrl.pitch),
      -Math.sin(cameraCtrl.pitch) * 0.72 + 0.06,
      -Math.cos(cameraCtrl.yaw) * Math.cos(cameraCtrl.pitch)
    ).normalize();
    player.yaw = Math.atan2(aimDir.x, aimDir.z);

    if (spec.id === 'hulk') {
      // Hulk Gamma Thunderclap & Ground Smash!
      const sx = player.position.x + aimDir.x * 2.4;
      const sz = player.position.z + aimDir.z * 2.4;
      this.applyAreaDamage(sx, player.position.y, sz, 11, 140, player.position, npcs, vehicles, dinos, vfx, audio, '#22c55e', onDamageKaiju);
      this.spawnShockwaveRing(sx, player.position.y + 0.2, sz, '#22c55e', 11);
      audio.playExplosion();
      return 'Hulk Thunderclap Smash!';
    }

    if (spec.id === 'black_panther') {
      // Vibranium Claw Slash Dash
      player.velocity.x = aimDir.x * 24;
      player.velocity.z = aimDir.z * 24;
      const hx = player.position.x + aimDir.x * 3.0;
      const hz = player.position.z + aimDir.z * 3.0;
      this.applyAreaDamage(hx, player.position.y, hz, 6.5, 110, player.position, npcs, vehicles, dinos, vfx, audio, '#a855f7', onDamageKaiju);
      this.spawnShockwaveRing(hx, player.position.y + 0.8, hz, '#a855f7', 5.5);
      audio.playWeaponFire('stun_baton');
      return null;
    }

    // Ranged Projectile Powers (Repulsors, Mjolnir Lightning, Loki Scepter, Doom Plasma, Cap Shield, Strange Bolts, Iron Spider Web)
    const projGroup = new THREE.Group();
    const color = spec.accentColor;
    const mat = new THREE.MeshBasicMaterial({ color });

    if (spec.id === 'captain_america') {
      const sRed = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 18), new THREE.MeshBasicMaterial({ color: '#dc2626' }));
      const sMid = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 16), new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
      const sIn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), new THREE.MeshBasicMaterial({ color: '#2563eb' }));
      projGroup.add(sRed, sMid, sIn);
    } else if (spec.id === 'thor') {
      const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.4, 6), mat);
      bolt.rotation.x = Math.PI / 2;
      projGroup.add(bolt);
    } else {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(spec.id === 'hulkbuster' ? 0.32 : 0.22, 10, 8), mat);
      projGroup.add(orb);
    }

    const startPos = player.position.clone();
    startPos.y += 1.35 * spec.scale;
    startPos.addScaledVector(aimDir, 1.2);
    projGroup.position.copy(startPos);
    this.fxGroup.add(projGroup);

    const speed = spec.id === 'captain_america' ? 38 : spec.id === 'thor' ? 62 : 54;
    this.projectiles.push({
      mesh: projGroup,
      pos: startPos,
      vel: aimDir.clone().multiplyScalar(speed),
      age: 0,
      life: spec.id === 'captain_america' ? 1.5 : 1.35,
      radius: spec.id === 'hulkbuster' ? 5.8 : 4.2,
      damage: spec.id === 'hulkbuster' ? 145 : 95,
      color,
      isBoomerang: spec.id === 'captain_america',
      returning: false,
    });

    if (spec.id === 'thor') audio.playWeaponFire('stun_baton');
    else audio.playWeaponFire(spec.id === 'spiderman' ? 'smg' : 'shotgun');
    return null;
  }

  public triggerSignature(
    player: PlayerController,
    cameraCtrl: CameraController,
    world: WorldManager,
    npcs: NPCManager,
    vehicles: VehicleManager,
    dinos: DinoManager,
    audio: AudioManager,
    vfx: VFXManager,
    onDamageKaiju?: (x: number, y: number, z: number, radius: number, dmg: number) => void
  ): string | null {
    const spec = this.getCurrentSpec();
    if (!spec || this.signatureCd > 0) return null;
    this.signatureCd = 3.2;

    const aimDir = this._tmpDir.set(
      -Math.sin(cameraCtrl.yaw) * Math.cos(cameraCtrl.pitch),
      -Math.sin(cameraCtrl.pitch) * 0.72,
      -Math.cos(cameraCtrl.yaw) * Math.cos(cameraCtrl.pitch)
    ).normalize();

    if (spec.id === 'iron_man') {
      // Unibeam Laser Sweep!
      const beamLen = 42;
      const beamGeo = new THREE.CylinderGeometry(0.42, 0.58, beamLen, 10);
      const beamMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      const mid = this._tmpVec.copy(player.position);
      mid.y += 1.35;
      mid.addScaledVector(aimDir, beamLen * 0.5);
      beam.position.copy(mid);
      beam.quaternion.setFromUnitVectors(this._tmpUp, aimDir);
      this.fxGroup.add(beam);
      this.effects.push({ mesh: beam, age: 0, life: 0.45, growSpeed: 0, fadeMat: beamMat });

      for (let step = 6; step <= beamLen; step += 6) {
        const px = player.position.x + aimDir.x * step;
        const py = player.position.y + 1.2 + aimDir.y * step;
        const pz = player.position.z + aimDir.z * step;
        this.applyAreaDamage(px, py, pz, 5.5, 130, player.position, npcs, vehicles, dinos, vfx, audio, '#38bdf8', onDamageKaiju);
      }
      audio.playExplosion();
      return 'Arc Reactor UNIBEAM!';
    }

    if (spec.id === 'hulkbuster') {
      // Shoulder Micro-Missile Barrage (5 rockets fanning forward)
      for (let i = -2; i <= 2; i++) {
        const mDir = aimDir.clone().applyAxisAngle(this._tmpUp, i * 0.11).normalize();
        const rocket = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.65, 8), new THREE.MeshBasicMaterial({ color: '#facc15' }));
        body.rotation.x = Math.PI / 2;
        rocket.add(body);
        const startPos = player.position.clone();
        startPos.y += 2.5;
        startPos.addScaledVector(mDir, 1.4);
        rocket.position.copy(startPos);
        this.fxGroup.add(rocket);
        this.projectiles.push({
          mesh: rocket,
          pos: startPos,
          vel: mDir.multiplyScalar(48),
          age: 0,
          life: 1.5,
          radius: 7.5,
          damage: 135,
          color: '#f97316',
        });
      }
      audio.playCannonFire();
      return 'Hulkbuster Micro-Missile Salvo!';
    }

    if (spec.id === 'thor') {
      // Bifrost Sky Lightning Strike!
      const tx = player.position.x + aimDir.x * 16;
      const tz = player.position.z + aimDir.z * 16;
      const ty = world.groundHeightAt(tx, tz);
      const boltMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.95 });
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.2, 68, 8), boltMat);
      bolt.position.set(tx, ty + 34, tz);
      this.fxGroup.add(bolt);
      this.effects.push({ mesh: bolt, age: 0, life: 0.42, growSpeed: 0, fadeMat: boltMat });
      this.spawnShockwaveRing(tx, ty + 0.3, tz, '#38bdf8', 14);
      this.applyAreaDamage(tx, ty, tz, 13, 210, player.position, npcs, vehicles, dinos, vfx, audio, '#38bdf8', onDamageKaiju);
      audio.playExplosion();
      return 'Thor Sky Lightning Strike!';
    }

    if (spec.id === 'hulk') {
      // Gamma Meteor Leap!
      player.velocity.set(aimDir.x * 26, 26, aimDir.z * 26);
      player.isGrounded = false;
      this.spawnShockwaveRing(player.position.x, player.position.y + 0.3, player.position.z, '#22c55e', 10);
      this.applyAreaDamage(player.position.x, player.position.y, player.position.z, 10, 120, player.position, npcs, vehicles, dinos, vfx, audio, '#22c55e', onDamageKaiju);
      audio.playExplosion();
      return 'HULK METEOR LEAP!';
    }

    if (spec.id === 'loki' || spec.id === 'dr_strange') {
      // Illusion Shadow Blink / Sling-Ring Portal Teleport!
      const isLoki = spec.id === 'loki';
      const blinkColor = isLoki ? '#10b981' : '#f97316';
      this.spawnShockwaveRing(player.position.x, player.position.y + 1.0, player.position.z, blinkColor, 4.5);
      const stepDist = 16;
      const nx = player.position.x + aimDir.x * stepDist;
      const nz = player.position.z + aimDir.z * stepDist;
      const res = world.resolveCircleCollision(nx, player.position.y, nz, 0.6, null, true);
      const gy = Math.max(world.groundHeightAt(res.x, res.z), player.position.y);
      player.position.set(res.x, gy, res.z);
      this.spawnShockwaveRing(res.x, gy + 1.0, res.z, blinkColor, 5.5);
      this.applyAreaDamage(res.x, gy, res.z, 7.5, 115, player.position, npcs, vehicles, dinos, vfx, audio, blinkColor, onDamageKaiju);
      audio.playFocusCue(true);
      return isLoki ? 'Loki Illusion Blink!' : 'Sling-Ring Portal Jump!';
    }

    if (spec.id === 'doctor_doom' || spec.id === 'black_panther') {
      // Arcane Force-Field / Vibranium Kinetic Burst!
      const col = spec.id === 'doctor_doom' ? '#22c55e' : '#a855f7';
      this.shieldTimer = 4.5;
      this.spawnShockwaveRing(player.position.x, player.position.y + 0.6, player.position.z, col, 13);
      this.applyAreaDamage(player.position.x, player.position.y, player.position.z, 12, 165, player.position, npcs, vehicles, dinos, vfx, audio, col, onDamageKaiju);
      audio.playExplosion();
      return spec.id === 'doctor_doom' ? 'Doom Arcane Force-Field!' : 'Vibranium Kinetic Release!';
    }

    if (spec.id === 'captain_america') {
      // Shield Charge Dash
      player.velocity.set(aimDir.x * 28, 4, aimDir.z * 28);
      this.applyAreaDamage(player.position.x + aimDir.x * 4, player.position.y, player.position.z + aimDir.z * 4, 8, 130, player.position, npcs, vehicles, dinos, vfx, audio, '#3b82f6', onDamageKaiju);
      audio.playWeaponFire('shotgun');
      return 'Vibranium Shield Charge!';
    }

    return null;
  }

  public triggerUltimate(
    player: PlayerController,
    cameraCtrl: CameraController,
    world: WorldManager,
    npcs: NPCManager,
    vehicles: VehicleManager,
    dinos: DinoManager,
    audio: AudioManager,
    vfx: VFXManager,
    onDamageKaiju?: (x: number, y: number, z: number, radius: number, dmg: number) => void
  ): string | null {
    const spec = this.getCurrentSpec();
    if (!spec || this.ultimateCd > 0) return null;
    this.ultimateCd = 9.0;

    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z;
    const fx = -Math.sin(cameraCtrl.yaw);
    const fz = -Math.cos(cameraCtrl.yaw);
    const tx = px + fx * 12;
    const tz = pz + fz * 12;
    const ty = world.groundHeightAt(tx, tz);

    // Huge Movie-Accurate Radial Finisher Wave + Sky/Ground Burst!
    this.spawnShockwaveRing(tx, ty + 0.5, tz, spec.accentColor, 24);
    this.spawnShockwaveRing(tx, ty + 2.2, tz, spec.primaryColor, 18);
    vfx.spawnAtomicImpact(tx, ty + 1.0, tz);
    this.applyAreaDamage(tx, ty, tz, 22, 360, player.position, npcs, vehicles, dinos, vfx, audio, spec.accentColor, onDamageKaiju);
    audio.playExplosion();

    // Extra visual pillar for Thor / Iron Man / Doom / Strange
    if (spec.id === 'thor' || spec.id === 'iron_man' || spec.id === 'doctor_doom' || spec.id === 'dr_strange') {
      const pMat = new THREE.MeshBasicMaterial({ color: spec.accentColor, transparent: true, opacity: 0.78 });
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 75, 14), pMat);
      pillar.position.set(tx, ty + 37, tz);
      this.fxGroup.add(pillar);
      this.effects.push({ mesh: pillar, age: 0, life: 0.75, growSpeed: 3, fadeMat: pMat });
    }

    return `${spec.name.toUpperCase()} — ${spec.ultimatePower.toUpperCase()}!`;
  }

  private spawnShockwaveRing(x: number, y: number, z: number, colorHex: string, maxScale: number) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.sharedShockRingGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y, z);
    this.fxGroup.add(ring);
    this.effects.push({
      mesh: ring,
      age: 0,
      life: 0.52,
      growSpeed: maxScale * 2.1,
      fadeMat: mat,
    });
  }

  private applyAreaDamage(
    x: number,
    y: number,
    z: number,
    radius: number,
    damage: number,
    playerPos: THREE.Vector3,
    npcs: NPCManager,
    vehicles: VehicleManager,
    dinos: DinoManager,
    vfx: VFXManager,
    audio: AudioManager,
    colorHex: string,
    onDamageKaiju?: (x: number, y: number, z: number, radius: number, dmg: number) => void
  ) {
    vfx.spawnImpactSparks(x, y + 1.2, z, colorHex, 14);
    npcs.alertNearbyNPCs(x, z, radius + 12);
    for (const n of npcs.npcs) {
      if (n.isCrewTeammate) continue;
      if (Math.hypot(n.x - x, n.z - z) <= radius) {
        npcs.damageNPC(n, damage, false);
      }
    }
    for (const v of vehicles.vehicles) {
      const dist = Math.hypot(v.x - x, v.z - z);
      if (dist <= radius + 3 && dist > 0.2) {
        const push = (1 - dist / (radius + 3)) * 18;
        v.velX += ((v.x - x) / dist) * push;
        v.velZ += ((v.z - z) / dist) * push;
        v.health = Math.max(10, v.health - damage * 0.45);
      }
    }
    dinos.splashHitByPlayerOnFoot(x, y, z, radius, damage, playerPos, audio, vfx);
    onDamageKaiju?.(x, y, z, radius, damage);
  }

  /** Updates hero flight physics when activeSuit has canFly and isFlying is toggled */
  public updateFlight(
    dt: number,
    input: InputState,
    cameraCtrl: CameraController,
    player: PlayerController,
    world: WorldManager,
    vfx: VFXManager
  ): boolean {
    const spec = this.getCurrentSpec();
    if (!spec || !spec.canFly || !this.isFlying) return false;

    const fwdX = -Math.sin(cameraCtrl.yaw) * Math.cos(cameraCtrl.pitch);
    const fwdY = -Math.sin(cameraCtrl.pitch);
    const fwdZ = -Math.cos(cameraCtrl.yaw) * Math.cos(cameraCtrl.pitch);
    const rightX = Math.cos(cameraCtrl.yaw);
    const rightZ = -Math.sin(cameraCtrl.yaw);

    const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const topSpeed = spec.id === 'iron_man' ? 68 : spec.id === 'thor' ? 60 : 48;
    const targetSpd = input.sprint ? topSpeed : topSpeed * 0.6;

    const vxTarget = (fwdX * moveZ + rightX * moveX) * targetSpd;
    const vzTarget = (fwdZ * moveZ + rightZ * moveX) * targetSpd;
    let vyTarget = fwdY * moveZ * targetSpd;
    if (input.jump) vyTarget += 24;
    if (input.crouch) vyTarget -= 22;

    player.velocity.x = THREE.MathUtils.damp(player.velocity.x, vxTarget, 6.5, dt);
    player.velocity.y = THREE.MathUtils.damp(player.velocity.y, vyTarget, 6.5, dt);
    player.velocity.z = THREE.MathUtils.damp(player.velocity.z, vzTarget, 6.5, dt);

    const nx = player.position.x + player.velocity.x * dt;
    const ny = player.position.y + player.velocity.y * dt;
    const nz = player.position.z + player.velocity.z * dt;
    const res = world.resolveCircleCollision(nx, ny, nz, 0.65 * spec.scale, null, true);

    const groundY = Math.max(world.groundHeightAt(res.x, res.z), world.getBuildingRoofHeightAt(res.x, res.z, ny));
    if (ny <= groundY + 0.1 && vyTarget <= 0 && !input.jump) {
      this.isFlying = false;
      player.position.set(res.x, groundY, res.z);
      player.velocity.set(0, 0, 0);
      player.isGrounded = true;
      return false;
    }

    player.position.set(res.x, Math.max(groundY + 0.25, Math.min(340, ny)), res.z);
    player.isGrounded = false;
    const horizSpd = Math.hypot(player.velocity.x, player.velocity.z);
    if (horizSpd > 1.5) {
      this.flightYaw = lerpAngle(player.yaw, Math.atan2(player.velocity.x, player.velocity.z), 1 - Math.exp(-10 * dt));
      player.yaw = this.flightYaw;
    } else {
      player.yaw = lerpAngle(player.yaw, Math.atan2(-Math.sin(cameraCtrl.yaw), -Math.cos(cameraCtrl.yaw)), 1 - Math.exp(-8 * dt));
    }

    this.animPhase += dt * 4.5;
    const bankAmount = THREE.MathUtils.clamp((input.left ? 0.28 : 0) - (input.right ? 0.28 : 0), -0.32, 0.32);
    animateCharacterRig(player.rig, this.animPhase, Math.min(1.2, horizSpd / 25), {
      crouching: false,
      swimming: false,
      aiming: input.aim,
      jumping: true,
      heroFlying: true,
      flightBank: bankAmount,
    });
    player.rig.root.position.copy(player.position);
    const forwardTilt = THREE.MathUtils.clamp(horizSpd / topSpeed, 0, 1) * 0.85;
    player.rig.root.rotation.set(forwardTilt, player.yaw, bankAmount * 0.65);

    // Thruster flame/energy trail VFX while flying
    if (Math.random() < 0.55) {
      vfx.spawnAfterburner(
        player.position.x - Math.sin(player.yaw) * 0.35,
        player.position.y + 0.6,
        player.position.z - Math.cos(player.yaw) * 0.35,
        -Math.sin(player.yaw),
        -0.3,
        -Math.cos(player.yaw)
      );
    }

    return true;
  }

  public update(
    dt: number,
    elapsed: number,
    player: PlayerController,
    world: WorldManager,
    npcs: NPCManager,
    vehicles: VehicleManager,
    dinos: DinoManager,
    vfx: VFXManager,
    audio: AudioManager,
    onDamageKaiju?: (x: number, y: number, z: number, radius: number, dmg: number) => void
  ) {
    if (this.primaryCd > 0) this.primaryCd = Math.max(0, this.primaryCd - dt);
    if (this.signatureCd > 0) this.signatureCd = Math.max(0, this.signatureCd - dt);
    if (this.ultimateCd > 0) this.ultimateCd = Math.max(0, this.ultimateCd - dt);
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (!this.playerShieldMesh) {
        const sMat = new THREE.MeshBasicMaterial({
          color: this.activeSuit === 'doctor_doom' ? '#22c55e' : '#a855f7',
          transparent: true,
          opacity: 0.24,
          wireframe: true,
        });
        this.playerShieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), sMat);
        this.fxGroup.add(this.playerShieldMesh);
      }
      this.playerShieldMesh.visible = true;
      this.playerShieldMesh.position.set(player.position.x, player.position.y + 1.15, player.position.z);
      this.playerShieldMesh.rotation.y += dt * 1.8;
    } else if (this.playerShieldMesh) {
      this.playerShieldMesh.visible = false;
    }

    // 1. Animate Tower Hologram, Suit Pods & Hero NPCs only when near Avengers Plaza
    const distPlazaSq =
      (player.position.x - AVENGERS_TOWER_CENTER.x) ** 2 +
      (player.position.z - (AVENGERS_TOWER_CENTER.z + 36)) ** 2;
    if (distPlazaSq < 340 * 340) {
      for (let i = 0; i < this.hologramSpinners.length; i++) {
        this.hologramSpinners[i].rotation.y += dt * (i % 2 === 0 ? 0.9 : -1.3);
      }
      for (let i = 0; i < this.suitPods.length; i++) {
        this.suitPods[i].mannequin.rotation.y += dt * 0.75;
      }
      if (this.arcEmblemMat) {
        this.arcEmblemMat.emissiveIntensity = 0.65 + Math.sin(elapsed * 2.2) * 0.22;
      }
      if (this.reactorBeaconMat) {
        this.reactorBeaconMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 3.1) * 0.35;
      }
    }

    if (distPlazaSq < 260 * 260) {
      for (let i = 0; i < this.heroNPCs.length; i++) {
        const h = this.heroNPCs[i];
        h.patrolAngle += dt * (0.14 + (i % 3) * 0.04);
        const nx = h.homeX + Math.cos(h.patrolAngle) * h.patrolRadius;
        const nz = h.homeZ + Math.sin(h.patrolAngle) * (h.patrolRadius * 0.65);
        const dx = nx - h.x;
        const dz = nz - h.z;
        h.x = nx;
        h.z = nz;
        h.y = world.groundHeightAt(h.x, h.z);
        h.yaw = Math.atan2(dx, dz);
        h.animPhase += dt * 5.2;
        h.rig.root.position.set(h.x, h.y, h.z);
        h.rig.root.rotation.y = h.yaw;
        animateCharacterRig(h.rig, h.animPhase, 0.52, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
        });
      }
    }

    // 4. Update Active Superhero Projectiles (Repulsors, Rockets, Lightning, Boomerang Cap Shield!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.isBoomerang) {
        p.mesh.rotation.y += dt * 22;
        if (!p.returning && p.age > 0.55) {
          p.returning = true;
        }
        if (p.returning) {
          this._tmpDir.set(player.position.x, player.position.y + 1.2, player.position.z).sub(p.pos);
          if (this._tmpDir.length() < 2.4) {
            this.disposeTransientMesh(p.mesh);
            this.projectiles.splice(i, 1);
            continue;
          }
          p.vel.copy(this._tmpDir.normalize().multiplyScalar(42));
        }
      }
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      const gY = world.groundHeightAt(p.pos.x, p.pos.z);
      let hit = p.pos.y <= gY + 0.15 || p.age >= p.life;
      if (!hit) {
        // Check enemy NPC / Vehicle / Dino / Kaiju hit
        for (const n of npcs.npcs) {
          if (n.isCrewTeammate) continue;
          if (Math.hypot(n.x - p.pos.x, n.z - p.pos.z) < 2.2) {
            hit = true;
            break;
          }
        }
      }
      if (hit && !p.isBoomerang) {
        this.applyAreaDamage(p.pos.x, p.pos.y, p.pos.z, p.radius, p.damage, player.position, npcs, vehicles, dinos, vfx, audio, p.color, onDamageKaiju);
        this.spawnShockwaveRing(p.pos.x, Math.max(gY + 0.18, p.pos.y), p.pos.z, p.color, p.radius);
        this.disposeTransientMesh(p.mesh);
        this.projectiles.splice(i, 1);
      } else if (hit && p.isBoomerang) {
        this.applyAreaDamage(p.pos.x, p.pos.y, p.pos.z, 3.2, p.damage, player.position, npcs, vehicles, dinos, vfx, audio, '#3b82f6', onDamageKaiju);
        p.returning = true;
      }
    }

    // 5. Update Expanding Rings / Beams / Shockwaves
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.age += dt;
      if (e.age >= e.life) {
        this.disposeTransientMesh(e.mesh);
        this.effects.splice(i, 1);
        continue;
      }
      if (e.growSpeed > 0) {
        const sc = 1 + e.age * e.growSpeed;
        e.mesh.scale.set(sc, sc, 1);
      }
      if (e.fadeMat) {
        e.fadeMat.opacity = Math.max(0, (1 - e.age / e.life) * 0.88);
      }
    }
  }

  public findNearestSuitPod(x: number, z: number, maxDist = 3.8): SuitPodSpot | null {
    let best: SuitPodSpot | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.suitPods.length; i++) {
      const pod = this.suitPods[i];
      const d = Math.hypot(pod.x - x, pod.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = pod;
      }
    }
    return best;
  }

  public dispose() {
    for (const p of this.projectiles) this.disposeTransientMesh(p.mesh);
    for (const e of this.effects) this.disposeTransientMesh(e.mesh);
    this.projectiles.length = 0;
    this.effects.length = 0;
    this.sharedShockRingGeo.dispose();
    this.fxGroup.clear();
  }
}
