import * as THREE from 'three';
import {
  DinoAIState,
  DinoAbilityHudSlot,
  DinoHudState,
  DinoMoveMode,
  DinoSpeciesId,
} from './types';
import { SurfaceRayHit, WATER_LEVEL, WorldManager } from './WorldManager';
import { FjordurRegion } from './FjordurRegion';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { CameraController } from './CameraController';
import { InputState, lerpAngle } from './PlayerController';
import { DinoRig, animateDinoRig, buildDinoRig, disposeDinoRig } from './DinoModels';

export interface DinoSpeciesSpec {
  id: DinoSpeciesId;
  name: string;
  category: 'apex' | 'herbivore' | 'flyer' | 'runner' | 'aquatic' | 'special';
  maxHealth: number;
  maxStamina: number;
  walkSpeed: number;
  sprintSpeed: number;
  flyOrSwimSpeed: number;
  jumpVel: number;
  meleeDamage: number;
  specialDamage: number;
  hitRadius: number;
  mountRadius: number;
  camDist: number;
  camHeight: number;
  canFly: boolean;
  canSwimOnly: boolean;
  canHover: boolean;
  canGlide: boolean;
  canClimb: boolean;
  heavyFootsteps: boolean;
  primaryLabel: string;
  secondaryLabel: string;
  specialLabel?: string;
  ultLabel?: string;
}

export const DINO_SPECS: Record<DinoSpeciesId, DinoSpeciesSpec> = {
  trex: {
    id: 'trex',
    name: 'Tyrannosaurus Rex',
    category: 'apex',
    maxHealth: 950,
    maxStamina: 140,
    walkSpeed: 10.5,
    sprintSpeed: 22.5,
    flyOrSwimSpeed: 10,
    jumpVel: 9.5,
    meleeDamage: 125,
    specialDamage: 65,
    hitRadius: 3.6,
    mountRadius: 9.0,
    camDist: 13.5,
    camHeight: 4.5,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: true,
    primaryLabel: 'Apex Bite',
    secondaryLabel: 'Apex Roar',
    specialLabel: 'Quake Stomp',
  },
  spinosaurus: {
    id: 'spinosaurus',
    name: 'Spinosaurus',
    category: 'apex',
    maxHealth: 860,
    maxStamina: 150,
    walkSpeed: 11.5,
    sprintSpeed: 24.0,
    flyOrSwimSpeed: 22,
    jumpVel: 10.0,
    meleeDamage: 115,
    specialDamage: 70,
    hitRadius: 3.5,
    mountRadius: 9.0,
    camDist: 13.5,
    camHeight: 4.6,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: true,
    primaryLabel: 'Claw Slash',
    secondaryLabel: 'Hydro Roar',
    specialLabel: 'Sail Rush',
  },
  triceratops: {
    id: 'triceratops',
    name: 'Triceratops',
    category: 'herbivore',
    maxHealth: 720,
    maxStamina: 130,
    walkSpeed: 8.5,
    sprintSpeed: 19.5,
    flyOrSwimSpeed: 9,
    jumpVel: 8.5,
    meleeDamage: 75,
    specialDamage: 135,
    hitRadius: 2.8,
    mountRadius: 7.8,
    camDist: 10.2,
    camHeight: 2.8,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: true,
    primaryLabel: 'Horn Gore',
    secondaryLabel: 'Horn Charge',
    specialLabel: 'Brace Slam',
  },
  stegosaurus: {
    id: 'stegosaurus',
    name: 'Stegosaurus',
    category: 'herbivore',
    maxHealth: 760,
    maxStamina: 125,
    walkSpeed: 8.0,
    sprintSpeed: 17.5,
    flyOrSwimSpeed: 8.5,
    jumpVel: 8.0,
    meleeDamage: 80,
    specialDamage: 120,
    hitRadius: 2.8,
    mountRadius: 7.8,
    camDist: 10.2,
    camHeight: 2.8,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: true,
    primaryLabel: 'Tail Bash',
    secondaryLabel: 'Tail Swipe',
    specialLabel: 'Plate Guard',
  },
  pteranodon: {
    id: 'pteranodon',
    name: 'Pteranodon',
    category: 'flyer',
    maxHealth: 360,
    maxStamina: 160,
    walkSpeed: 7.5,
    sprintSpeed: 13.5,
    flyOrSwimSpeed: 34,
    jumpVel: 14,
    meleeDamage: 48,
    specialDamage: 85,
    hitRadius: 2.2,
    mountRadius: 7.5,
    camDist: 9.8,
    camHeight: 2.4,
    canFly: true,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Beak Peck',
    secondaryLabel: 'Barrel Dive',
    specialLabel: 'Wing Gust',
  },
  argentavis: {
    id: 'argentavis',
    name: 'Argentavis',
    category: 'flyer',
    maxHealth: 540,
    maxStamina: 200,
    walkSpeed: 7.5,
    sprintSpeed: 13.0,
    flyOrSwimSpeed: 30,
    jumpVel: 13,
    meleeDamage: 68,
    specialDamage: 95,
    hitRadius: 2.5,
    mountRadius: 7.8,
    camDist: 10.8,
    camHeight: 2.7,
    canFly: true,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Talon Slash',
    secondaryLabel: 'Swoop Dive',
    specialLabel: 'Updraft',
  },
  raptor: {
    id: 'raptor',
    name: 'Utahraptor',
    category: 'runner',
    maxHealth: 380,
    maxStamina: 150,
    walkSpeed: 13.5,
    sprintSpeed: 30.0,
    flyOrSwimSpeed: 12,
    jumpVel: 17.5,
    meleeDamage: 58,
    specialDamage: 92,
    hitRadius: 1.9,
    mountRadius: 7.0,
    camDist: 8.2,
    camHeight: 2.1,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Claw Slash',
    secondaryLabel: 'Pounce Strike',
    specialLabel: 'Pack Dash',
  },
  sabertooth: {
    id: 'sabertooth',
    name: 'Sabertooth',
    category: 'runner',
    maxHealth: 430,
    maxStamina: 155,
    walkSpeed: 13.0,
    sprintSpeed: 29.0,
    flyOrSwimSpeed: 11,
    jumpVel: 18.0,
    meleeDamage: 64,
    specialDamage: 98,
    hitRadius: 1.9,
    mountRadius: 7.0,
    camDist: 8.2,
    camHeight: 2.0,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Fang Slash',
    secondaryLabel: 'Leap Pounce',
    specialLabel: 'Feral Sprint',
  },
  megalodon: {
    id: 'megalodon',
    name: 'Megalodon',
    category: 'aquatic',
    maxHealth: 780,
    maxStamina: 180,
    walkSpeed: 14,
    sprintSpeed: 32,
    flyOrSwimSpeed: 30,
    jumpVel: 14,
    meleeDamage: 105,
    specialDamage: 145,
    hitRadius: 3.2,
    mountRadius: 11.0,
    camDist: 12.2,
    camHeight: 2.2,
    canFly: false,
    canSwimOnly: true,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Shark Bite',
    secondaryLabel: 'Hydro Lunge',
    specialLabel: 'Breach Burst',
  },
  mosasaurus: {
    id: 'mosasaurus',
    name: 'Mosasaurus',
    category: 'aquatic',
    maxHealth: 1150,
    maxStamina: 210,
    walkSpeed: 16,
    sprintSpeed: 35,
    flyOrSwimSpeed: 33,
    jumpVel: 13,
    meleeDamage: 145,
    specialDamage: 185,
    hitRadius: 4.2,
    mountRadius: 13.0,
    camDist: 15.8,
    camHeight: 2.6,
    canFly: false,
    canSwimOnly: true,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Abyss Bite',
    secondaryLabel: 'Torpedo Rush',
    specialLabel: 'Tail Surge',
  },
  managarmr: {
    id: 'managarmr',
    name: 'Managarmr',
    category: 'special',
    maxHealth: 740,
    maxStamina: 200,
    walkSpeed: 15.0,
    sprintSpeed: 31.0,
    flyOrSwimSpeed: 46,
    jumpVel: 24.0,
    meleeDamage: 88,
    specialDamage: 130,
    hitRadius: 2.6,
    mountRadius: 8.2,
    camDist: 10.6,
    camHeight: 2.5,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Frost Bite',
    secondaryLabel: 'Frost Beam',
    specialLabel: 'Jet Dash',
    ultLabel: 'Dive-Bomb',
  },
  griffin: {
    id: 'griffin',
    name: 'Griffin',
    category: 'special',
    maxHealth: 690,
    maxStamina: 200,
    walkSpeed: 11.0,
    sprintSpeed: 20.0,
    flyOrSwimSpeed: 36,
    jumpVel: 15,
    meleeDamage: 85,
    specialDamage: 165,
    hitRadius: 2.6,
    mountRadius: 8.2,
    camDist: 11.0,
    camHeight: 2.7,
    canFly: true,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Dive Swipe',
    secondaryLabel: 'Swoop Slash',
    specialLabel: 'Sky Surge',
  },
  shadowmane: {
    id: 'shadowmane',
    name: 'Shadowmane',
    category: 'special',
    maxHealth: 710,
    maxStamina: 185,
    walkSpeed: 15.0,
    sprintSpeed: 32.0,
    flyOrSwimSpeed: 26,
    jumpVel: 21.5,
    meleeDamage: 92,
    specialDamage: 150,
    hitRadius: 2.2,
    mountRadius: 7.5,
    camDist: 9.0,
    camHeight: 2.2,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Venom Slash',
    secondaryLabel: 'Teleport Strike',
    specialLabel: 'Cloak Toggle',
    ultLabel: 'Stun Roar',
  },
  desmodus: {
    id: 'desmodus',
    name: 'Desmodus',
    category: 'special',
    maxHealth: 620,
    maxStamina: 195,
    walkSpeed: 9.5,
    sprintSpeed: 16.0,
    flyOrSwimSpeed: 33,
    jumpVel: 14,
    meleeDamage: 74,
    specialDamage: 115,
    hitRadius: 2.3,
    mountRadius: 7.8,
    camDist: 9.8,
    camHeight: 2.3,
    canFly: true,
    canSwimOnly: false,
    canHover: true,
    canGlide: false,
    canClimb: false,
    heavyFootsteps: false,
    primaryLabel: 'Life-Steal Bite',
    secondaryLabel: 'Siphon Lunge',
    specialLabel: 'Night Vision',
  },
  rock_drake: {
    id: 'rock_drake',
    name: 'Rock Drake',
    category: 'special',
    maxHealth: 760,
    maxStamina: 180,
    walkSpeed: 14.5,
    sprintSpeed: 29.0,
    flyOrSwimSpeed: 42,
    jumpVel: 15.5,
    meleeDamage: 86,
    specialDamage: 118,
    hitRadius: 2.5,
    mountRadius: 7.8,
    camDist: 9.4,
    camHeight: 2.1,
    canFly: false,
    canSwimOnly: false,
    canHover: false,
    canGlide: true,
    canClimb: true,
    heavyFootsteps: false,
    primaryLabel: 'Bite / Dash',
    secondaryLabel: 'Wall Climb',
    specialLabel: 'Camo Cloak',
  },
};

export interface DinoEntity {
  id: string;
  species: DinoSpeciesId;
  spec: DinoSpeciesSpec;
  rig: DinoRig;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  velocity: THREE.Vector3;
  orientationQuat: THREE.Quaternion;
  yaw: number;
  pitch: number;
  bankRoll: number;

  health: number;
  stamina: number;
  speedKmh: number;
  moveMode: DinoMoveMode;
  aiState: DinoAIState;
  isGrounded: boolean;
  isRidden: boolean;

  // Timers & status effects
  fleeTimer: number;
  hostileCooldown: number;
  deathTimer: number;
  deathProgress: number;
  respawnTimer: number;
  slowTimer: number;
  stunTimer: number;
  roarBuffTimer: number;

  // Ability cooldowns & state
  primaryCd: number;
  secondaryCd: number;
  specialCd: number;
  ultCd: number;
  attackAnim: number;
  specialAnim: number;
  roarAnim: number;
  chargeTimer: number;
  jetDashTimer: number;
  diveBombing: boolean;
  frostBeamTimer: number;
  diveMomentum: number;
  glideSpeed: number;
  isStalling: boolean;
  cloaked: boolean;
  cloakAmount: number;
  nightVision: boolean;
  featherFlare: number;

  // Rock Drake wall climbing & dash state
  climbNormal: THREE.Vector3;
  climbForward: THREE.Vector3;
  climbTopY: number;
  climbDetachCd: number;
  dashDest: THREE.Vector3;
  dashDestNormal: THREE.Vector3;
  dashDestIsWall: boolean;
  dashDestTopY: number;
  dashTimer: number;

  // AI roaming & animation
  animPhase: number;
  wanderAngle: number;
  wanderTimer: number;
  stepAccum: number;
  aiAttackCd: number;
  aiSpecialCd: number;
  boundingSphere: THREE.Sphere;
}

// Module-scope zero-GC math scratch objects
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _basisRight = new THREE.Vector3();
const _basisUp = new THREE.Vector3();
const _basisFwd = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface TransientBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class DinoManager {
  public readonly dinos: DinoEntity[] = [];
  public mountedDino: DinoEntity | null = null;
  public activeReticle: { valid: boolean; label: string; distance: number; isWall?: boolean; hasStamina: boolean } | null = null;

  private scene: THREE.Scene;
  private spaceWasPressed = false;
  private dashHitCache: SurfaceRayHit | null = null;
  private teleportTargetCache: DinoEntity | null = null;
  private beams: TransientBeam[] = [];
  private sharedBeamGeo = new THREE.CylinderGeometry(0.18, 0.42, 1, 8, 1, true);
  private sharedRingGeo = new THREE.RingGeometry(0.5, 1.0, 24);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.spawnFjordurPopulation();
  }

  private spawnDino(species: DinoSpeciesId, x: number, z: number, idx: number, overrideY?: number) {
    const spec = DINO_SPECS[species];
    const rig = buildDinoRig(species, idx);
    const groundY = FjordurRegion.getGroundHeight(x, z) ?? 4.0;
    const startY =
      overrideY !== undefined
        ? overrideY
        : spec.canSwimOnly
        ? Math.min(WATER_LEVEL - 4.2, Math.max(groundY + 3.2, -9.5))
        : spec.canFly
        ? groundY + 14 + (idx % 3) * 6
        : groundY;

    const yaw = ((idx * 1.618) % 1) * Math.PI * 2;
    const q = new THREE.Quaternion().setFromAxisAngle(_worldUp, yaw);
    rig.root.position.set(x, startY, z);
    rig.root.quaternion.copy(q);
    this.scene.add(rig.root);

    const dino: DinoEntity = {
      id: `dino_${species}_${idx}`,
      species,
      spec,
      rig,
      position: new THREE.Vector3(x, startY, z),
      homePos: new THREE.Vector3(x, startY, z),
      velocity: new THREE.Vector3(),
      orientationQuat: q,
      yaw,
      pitch: 0,
      bankRoll: 0,
      health: spec.maxHealth,
      stamina: spec.maxStamina,
      speedKmh: 0,
      moveMode: spec.canSwimOnly ? 'SWIMMING' : spec.canFly ? 'FLYING' : 'GROUND',
      aiState: 'PASSIVE',
      isGrounded: !spec.canFly && !spec.canSwimOnly,
      isRidden: false,
      fleeTimer: 0,
      hostileCooldown: 0,
      deathTimer: 0,
      deathProgress: 0,
      respawnTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      roarBuffTimer: 0,
      primaryCd: 0,
      secondaryCd: 0,
      specialCd: 0,
      ultCd: 0,
      attackAnim: 0,
      specialAnim: 0,
      roarAnim: 0,
      chargeTimer: 0,
      jetDashTimer: 0,
      diveBombing: false,
      frostBeamTimer: 0,
      diveMomentum: 0,
      glideSpeed: 0,
      isStalling: false,
      cloaked: false,
      cloakAmount: 0,
      nightVision: false,
      featherFlare: 0,
      climbNormal: new THREE.Vector3(0, 0, 1),
      climbForward: new THREE.Vector3(0, 1, 0),
      climbTopY: 30,
      climbDetachCd: 0,
      dashDest: new THREE.Vector3(),
      dashDestNormal: new THREE.Vector3(0, 1, 0),
      dashDestIsWall: false,
      dashDestTopY: 20,
      dashTimer: 0,
      animPhase: idx * 1.3,
      wanderAngle: yaw,
      wanderTimer: 2 + (idx % 5),
      stepAccum: 0,
      aiAttackCd: 0,
      aiSpecialCd: 0,
      boundingSphere: new THREE.Sphere(new THREE.Vector3(x, startY + 2, z), Math.max(6, spec.hitRadius * 2.2)),
    };
    this.dinos.push(dino);
  }

  private spawnFjordurPopulation() {
    // Carefully distributed across Fjordur's 4 zones (Vardiland, Vannaland, Deep Fjord Sound, Balheimr)
    const roster: [DinoSpeciesId, number, number][] = [
      // === VARDILAND LUSH VALLEYS & VIKING VILLAGE (x: 1240..1580, z: -920..-530) ===
      ['triceratops', 1320, -680],
      ['triceratops', 1430, -625],
      ['stegosaurus', 1465, -755],
      ['stegosaurus', 1375, -835],
      ['raptor', 1295, -745],
      ['raptor', 1315, -760],
      ['sabertooth', 1410, -885],
      ['shadowmane', 1510, -735],
      ['shadowmane', 1480, -830],
      ['griffin', 1360, -640],
      ['argentavis', 1445, -715],
      ['pteranodon', 1280, -660],
      ['rock_drake', 1275, -718], // Welcomes riders right across the Drift Arena Norse Bridge!
      ['trex', 1525, -670],

      // === VANNALAND SNOW-CAPPED PEAKS & ALPINE RIDGES (x: 1260..1760, z: -1540..-1020) ===
      ['managarmr', 1475, -1215],
      ['managarmr', 1565, -1330],
      ['griffin', 1410, -1185],
      ['griffin', 1620, -1265],
      ['argentavis', 1520, -1425],
      ['pteranodon', 1365, -1120],
      ['sabertooth', 1440, -1105],
      ['sabertooth', 1460, -1125],
      ['trex', 1545, -1185],
      ['rock_drake', 1495, -1065],

      // === DEEP FJORD SOUND (Strictly deep fjord waters: x: 1630..1845, z: -1040..-590) ===
      ['megalodon', 1675, -710],
      ['megalodon', 1745, -875],
      ['megalodon', 1710, -630],
      ['mosasaurus', 1760, -760],
      ['mosasaurus', 1720, -965],

      // === BALHEIMR VOLCANIC BASALT ISLAND & LAVA CAVERNS (x: 1935..2185, z: -1290..-790) ===
      ['spinosaurus', 1975, -855],
      ['spinosaurus', 2025, -1135],
      ['trex', 2135, -960],
      ['desmodus', 2045, -965],
      ['desmodus', 2075, -1045],
      ['rock_drake', 1985, -985],
      ['shadowmane', 2115, -905],
    ];

    for (let i = 0; i < roster.length; i++) {
      const [sp, x, z] = roster[i];
      this.spawnDino(sp, x, z, i);
    }
  }

  public findNearestRideableDino(px: number, py: number, pz: number): DinoEntity | null {
    if (this.mountedDino) return null;
    let best: DinoEntity | null = null;
    let bestDist = Infinity;
    for (const d of this.dinos) {
      if (d.aiState === 'DEAD') continue;
      const dist = Math.hypot(d.position.x - px, (d.position.y - py) * 0.65, d.position.z - pz);
      if (dist <= d.spec.mountRadius && dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  public mountDino(dino: DinoEntity, audio: AudioManager): boolean {
    if (dino.aiState === 'DEAD') return false;
    this.mountedDino = dino;
    dino.isRidden = true;
    dino.aiState = 'PASSIVE';
    dino.fleeTimer = 0;
    dino.hostileCooldown = 0;
    this.spaceWasPressed = false;
    audio.playDinoRoar(dino.spec.category === 'apex' ? 0.72 : dino.spec.category === 'flyer' ? 1.35 : 1.0, dino.spec.heavyFootsteps);
    return true;
  }

  public dismountCurrent(outExitPos: THREE.Vector3, world: WorldManager): DinoEntity | null {
    const d = this.mountedDino;
    if (!d) return null;
    d.isRidden = false;
    d.nightVision = false;
    d.cloaked = false;
    d.diveBombing = false;
    d.frostBeamTimer = 0;
    this.mountedDino = null;
    this.activeReticle = null;

    // Place rider safely beside the creature (never under terrain)
    const sideDist = Math.max(2.6, d.spec.hitRadius * 0.95);
    const ex = d.position.x + Math.cos(d.yaw) * sideDist;
    const ez = d.position.z - Math.sin(d.yaw) * sideDist;
    const gy = world.groundHeightAt(ex, ez);
    const safeY = d.spec.canSwimOnly ? Math.max(d.position.y + 1.4, WATER_LEVEL - 0.5) : Math.max(gy + 0.35, d.position.y + 0.4);
    outExitPos.set(ex, safeY, ez);

    // If any hostile dinos were chasing our mount, start a short cooldown so retreating on foot breaks combat cleanly!
    for (const other of this.dinos) {
      if (other.aiState === 'HOSTILE') {
        other.hostileCooldown = 3.2;
      }
    }
    return d;
  }

  public getRiderWorldPos(out: THREE.Vector3): boolean {
    if (!this.mountedDino) return false;
    this.mountedDino.rig.root.updateMatrixWorld(true);
    this.mountedDino.rig.riderAnchor.getWorldPosition(out);
    return true;
  }

  /**
   * RULE 2: Player On-Foot Aggression -> Attacked dino + nearby same-species dinos enter FLEE for 15–20s.
   * NEVER fight back when the player is on foot!
   */
  public raycastHitByPlayerOnFoot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    damage: number,
    playerPos: THREE.Vector3,
    audio: AudioManager,
    vfx: VFXManager
  ): { dinoName: string; killed: boolean; fledCount: number } | null {
    let bestDino: DinoEntity | null = null;
    let bestT = maxDist;

    for (const d of this.dinos) {
      if (d.aiState === 'DEAD' || d.isRidden) continue;
      const cx = d.position.x;
      const cy = d.position.y + (d.spec.canSwimOnly ? 0 : Math.min(2.6, d.spec.hitRadius * 0.65));
      const cz = d.position.z;
      const toX = cx - origin.x;
      const toY = cy - origin.y;
      const toZ = cz - origin.z;
      const proj = toX * dir.x + toY * dir.y + toZ * dir.z;
      if (proj < 0.2 || proj > bestT) continue;
      const perpX = toX - dir.x * proj;
      const perpY = toY - dir.y * proj;
      const perpZ = toZ - dir.z * proj;
      const rad = d.spec.hitRadius * 1.1;
      if (perpX * perpX + perpY * perpY + perpZ * perpZ <= rad * rad) {
        bestT = proj;
        bestDino = d;
      }
    }

    if (!bestDino) return null;
    return this.applyOnFootHitToDino(bestDino, damage, playerPos, audio, vfx);
  }

  public splashHitByPlayerOnFoot(
    bx: number,
    by: number,
    bz: number,
    radius: number,
    damage: number,
    playerPos: THREE.Vector3,
    audio: AudioManager,
    vfx: VFXManager
  ): string | null {
    let hitLabel: string | null = null;
    for (const d of this.dinos) {
      if (d.aiState === 'DEAD' || d.isRidden) continue;
      if (Math.hypot(d.position.x - bx, d.position.y - by, d.position.z - bz) <= radius + d.spec.hitRadius) {
        const res = this.applyOnFootHitToDino(d, damage, playerPos, audio, vfx);
        hitLabel = res.dinoName;
      }
    }
    return hitLabel;
  }

  private applyOnFootHitToDino(
    target: DinoEntity,
    damage: number,
    playerPos: THREE.Vector3,
    audio: AudioManager,
    vfx: VFXManager
  ): { dinoName: string; killed: boolean; fledCount: number } {
    target.health = Math.max(0, target.health - damage);
    vfx.spawnImpactSparks(target.position.x, target.position.y + 1.8, target.position.z, '#f87171', 8);

    if (target.health <= 0) {
      this.killDino(target, audio);
      return { dinoName: target.spec.name, killed: true, fledCount: 0 };
    }

    // Trigger FLEE state (15–20 seconds) on attacked dino AND all nearby same-species dinos (within 46m)!
    let fledCount = 0;
    for (const other of this.dinos) {
      if (other.aiState === 'DEAD' || other.isRidden) continue;
      if (other !== target && other.species !== target.species) continue;
      const dist = other === target ? 0 : other.position.distanceTo(target.position);
      if (dist <= 46) {
        other.aiState = 'FLEE';
        other.fleeTimer = 15 + Math.random() * 5; // Strictly 15–20s flee!
        other.hostileCooldown = 0;
        // Face directly away from on-foot player immediately
        other.yaw = Math.atan2(other.position.x - playerPos.x, other.position.z - playerPos.z);
        if (other.spec.canFly && other.moveMode === 'GROUND') {
          other.moveMode = 'FLYING';
          other.isGrounded = false;
          other.velocity.y = 11;
        }
        fledCount++;
      }
    }
    audio.playDinoRoar(1.3, false);
    return { dinoName: target.spec.name, killed: false, fledCount };
  }

  /**
   * RULE 3: Mounted Combat Aggression -> Damaged dino immediately switches to HOSTILE and retaliates
   * aggressively against the player's mounted dinosaur using its full melee & special abilities!
   */
  private applyMountedCombatDamage(
    attacker: DinoEntity,
    target: DinoEntity,
    damage: number,
    knockbackSpeed: number,
    audio: AudioManager,
    vfx: VFXManager,
    options?: { slow?: boolean; stun?: boolean; lifeSteal?: boolean }
  ) {
    if (target.aiState === 'DEAD' || target === attacker) return;
    const mult = attacker.roarBuffTimer > 0 ? 1.32 : 1.0;
    const finalDmg = Math.round(damage * mult);
    target.health = Math.max(0, target.health - finalDmg);
    vfx.spawnImpactSparks(target.position.x, target.position.y + 1.8, target.position.z, options?.slow ? '#38bdf8' : '#fb923c', 11);

    if (options?.slow) target.slowTimer = Math.max(target.slowTimer, 4.5);
    if (options?.stun) target.stunTimer = Math.max(target.stunTimer, 3.5);
    if (options?.lifeSteal) {
      attacker.health = Math.min(attacker.spec.maxHealth, attacker.health + finalDmg * 0.35);
    }

    if (knockbackSpeed > 0) {
      const dx = target.position.x - attacker.position.x;
      const dz = target.position.z - attacker.position.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      target.velocity.x += (dx / len) * knockbackSpeed;
      target.velocity.z += (dz / len) * knockbackSpeed;
      if (!target.spec.canSwimOnly) target.velocity.y = Math.max(target.velocity.y, 4.2);
    }

    if (target.health <= 0) {
      this.killDino(target, audio);
      return;
    }

    // Immediate Hostile Retaliation against the player's mount!
    target.aiState = 'HOSTILE';
    target.fleeTimer = 0;
    target.hostileCooldown = 0;
    target.roarAnim = 0.9;
    audio.playDinoRoar(target.spec.category === 'apex' ? 0.72 : 1.15, target.spec.heavyFootsteps);
  }

  private killDino(d: DinoEntity, audio: AudioManager) {
    d.aiState = 'DEAD';
    d.health = 0;
    d.deathTimer = 0;
    d.deathProgress = 0;
    d.respawnTimer = 26;
    d.velocity.set(0, 0, 0);
    audio.playDinoRoar(0.55, false);
  }

  // ==================== RIDER ABILITY TRIGGERS (LMB / RMB / Q / R) ====================

  public triggerPrimaryAction(
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager
  ): boolean {
    const d = this.mountedDino;
    if (!d || d.aiState === 'DEAD') return false;

    // Rock Drake gliding/climbing Target Dash on LMB!
    if (d.species === 'rock_drake' && (d.moveMode === 'GLIDING' || d.moveMode === 'CLIMBING')) {
      if (this.dashHitCache && d.stamina >= 18) {
        d.stamina -= 18;
        d.moveMode = 'DASHING';
        d.dashTimer = 0.55;
        d.dashDest.copy(this.dashHitCache.point);
        d.dashDestNormal.copy(this.dashHitCache.normal);
        d.dashDestIsWall = this.dashHitCache.isWall;
        d.dashDestTopY = this.dashHitCache.topY;
        audio.playDrakeDash();
        cameraCtrl.addShake(0.32);
        vfx.spawnImpactSparks(d.position.x, d.position.y + 1.2, d.position.z, '#22d3ee', 12);
        return true;
      }
    }

    if (d.primaryCd > 0) return false;
    d.primaryCd = d.spec.category === 'runner' || d.species === 'shadowmane' ? 0.42 : 0.68;
    d.attackAnim = 1.0;

    // Griffin high-speed diving swipe deals 2.2x damage with massive shockwave!
    const isGriffinDiveSwipe = d.species === 'griffin' && (d.moveMode === 'DIVING' || d.diveMomentum > 14);
    const dmg = isGriffinDiveSwipe ? d.spec.specialDamage : d.spec.meleeDamage;
    const reach = d.spec.hitRadius + (isGriffinDiveSwipe ? 6.5 : 4.2);

    audio.playDinoBite();
    if (isGriffinDiveSwipe) {
      cameraCtrl.addShake(0.42);
      this.spawnShockwaveRing(d.position.x, d.position.y + 0.8, d.position.z, '#fef08a', 9.5);
    }

    this.performMeleeArcDamage(d, reach, dmg, d.species === 'stegosaurus' ? 14 : 6.5, audio, vfx, {
      lifeSteal: d.species === 'desmodus',
      is360: d.species === 'stegosaurus',
    });

    // Ensure world ref stays live if needed for rock drake ground checks
    void world;
    return true;
  }

  public triggerSecondaryAction(
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager
  ): boolean {
    const d = this.mountedDino;
    if (!d || d.aiState === 'DEAD') return false;

    // 1. Rock Drake: Wall-Climb Latch / Detach
    if (d.species === 'rock_drake') {
      if (d.moveMode === 'CLIMBING') {
        d.moveMode = 'GROUND';
        d.isGrounded = false;
        d.climbDetachCd = 0.4;
        d.velocity.set(d.climbNormal.x * 7, 4, d.climbNormal.z * 7);
        return true;
      }
      const wall = world.findNearestClimbableSurface(d.position.x, d.position.y + 1.2, d.position.z, 4.6);
      if (wall && d.stamina >= 4) {
        this.latchRockDrakeToWall(d, wall.normal, wall.point, wall.topY, audio, vfx);
        return true;
      }
      return false;
    }

    if (d.secondaryCd > 0) return false;

    // 2. Managarmr: Ranged Frost-Breath Beam (damages & slows targets by 50%!)
    if (d.species === 'managarmr') {
      if (d.stamina < 16) return false;
      d.stamina -= 16;
      d.secondaryCd = 2.6;
      d.frostBeamTimer = 0.75;
      d.specialAnim = 1.0;
      audio.playFrostBeam();

      const origin = _tmpV1;
      if (d.rig.breathOrigin) {
        d.rig.root.updateMatrixWorld(true);
        d.rig.breathOrigin.getWorldPosition(origin);
      } else {
        origin.set(d.position.x, d.position.y + 2.2, d.position.z);
      }
      cameraCtrl.camera.getWorldDirection(_camFwd).normalize();
      const range = 58;
      const endPt = _tmpV2.copy(origin).addScaledVector(_camFwd, range);

      for (const other of this.dinos) {
        if (other === d || other.aiState === 'DEAD') continue;
        const toX = other.position.x - origin.x;
        const toY = other.position.y + 1.5 - origin.y;
        const toZ = other.position.z - origin.z;
        const proj = toX * _camFwd.x + toY * _camFwd.y + toZ * _camFwd.z;
        if (proj < 1 || proj > range) continue;
        const px = toX - _camFwd.x * proj;
        const py = toY - _camFwd.y * proj;
        const pz = toZ - _camFwd.z * proj;
        const hitR = other.spec.hitRadius + 2.4;
        if (px * px + py * py + pz * pz <= hitR * hitR) {
          endPt.set(other.position.x, other.position.y + 1.6, other.position.z);
          this.applyMountedCombatDamage(d, other, d.spec.specialDamage, 4, audio, vfx, { slow: true });
        }
      }
      this.spawnEnergyBeam(origin, endPt, '#38bdf8', 0.55);
      vfx.spawnImpactSparks(endPt.x, endPt.y, endPt.z, '#7dd3fc', 16);
      return true;
    }

    // 3. Shadowmane: High-Speed Teleport Pounce-Strike between nearby targets!
    if (d.species === 'shadowmane') {
      if (d.stamina < 20) return false;
      d.stamina -= 20;
      d.secondaryCd = 2.4;
      d.specialAnim = 1.0;

      const startPos = _tmpV1.copy(d.position);
      startPos.y += 1.4;
      let destX = d.position.x + Math.sin(d.yaw) * 22;
      let destZ = d.position.z + Math.cos(d.yaw) * 22;
      let hitTarget: DinoEntity | null = this.teleportTargetCache;

      if (hitTarget && hitTarget.aiState !== 'DEAD' && hitTarget.position.distanceTo(d.position) <= 44) {
        const dx = hitTarget.position.x - d.position.x;
        const dz = hitTarget.position.z - d.position.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        destX = hitTarget.position.x - (dx / dist) * (hitTarget.spec.hitRadius + 1.5);
        destZ = hitTarget.position.z - (dz / dist) * (hitTarget.spec.hitRadius + 1.5);
        d.yaw = Math.atan2(dx, dz);
      } else {
        hitTarget = null;
      }

      const destY = Math.max(WATER_LEVEL, world.groundHeightAt(destX, destZ));
      d.position.set(destX, destY, destZ);
      const endPos = _tmpV2.set(destX, destY + 1.4, destZ);
      this.spawnEnergyBeam(startPos, endPos, '#a855f7', 0.36);
      audio.playTeleportStrike();
      cameraCtrl.addShake(0.35);

      if (hitTarget) {
        this.applyMountedCombatDamage(d, hitTarget, d.spec.specialDamage, 9, audio, vfx, { slow: true });
        d.secondaryCd = 1.1; // Chain bonus on target hit!
      } else {
        this.performMeleeArcDamage(d, 7.5, d.spec.specialDamage * 0.85, 8, audio, vfx);
      }
      return true;
    }

    // 4. T-Rex & Spinosaurus: Ground-Shaking Apex Roar!
    if (d.species === 'trex' || d.species === 'spinosaurus') {
      d.secondaryCd = 5.5;
      d.roarAnim = 1.0;
      d.roarBuffTimer = 7.0;
      audio.playDinoRoar(0.62, true);
      cameraCtrl.addShake(0.65);
      this.spawnShockwaveRing(d.position.x, d.position.y + 1.4, d.position.z, '#f59e0b', 18);
      this.performMeleeArcDamage(d, 16, d.spec.specialDamage, 15, audio, vfx, { is360: true });
      return true;
    }

    // 5. Triceratops: Directional Armored Horn Charge!
    if (d.species === 'triceratops') {
      if (d.stamina < 18) return false;
      d.stamina -= 18;
      d.secondaryCd = 3.6;
      d.chargeTimer = 0.85;
      d.specialAnim = 1.0;
      audio.playDinoRoar(0.95, true);
      cameraCtrl.addShake(0.35);
      return true;
    }

    // 6. Stegosaurus: Wide 360° Thagomizer Tail-Swipe Knockback!
    if (d.species === 'stegosaurus') {
      if (d.stamina < 14) return false;
      d.stamina -= 14;
      d.secondaryCd = 2.6;
      d.attackAnim = 1.0;
      d.specialAnim = 1.0;
      audio.playDinoBite();
      cameraCtrl.addShake(0.35);
      this.spawnShockwaveRing(d.position.x, d.position.y + 1.2, d.position.z, '#f97316', 11.5);
      this.performMeleeArcDamage(d, 11.5, d.spec.specialDamage, 20, audio, vfx, { is360: true });
      return true;
    }

    // 7. Griffin / Pteranodon / Argentavis: Diving Swoop Slash / Barrel Dive!
    if (d.spec.canFly && d.species !== 'desmodus') {
      if (d.stamina < 16) return false;
      d.stamina -= 16;
      d.secondaryCd = 2.8;
      d.specialAnim = 1.0;
      cameraCtrl.camera.getWorldDirection(_camFwd).normalize();
      d.velocity.addScaledVector(_camFwd, d.species === 'griffin' ? 38 : 28);
      d.diveMomentum = Math.min(48, d.diveMomentum + 18);
      audio.playWingFlap();
      cameraCtrl.addShake(0.28);
      this.performMeleeArcDamage(d, 10.5, d.spec.specialDamage, 12, audio, vfx);
      return true;
    }

    // 8. Desmodus: Vampiric Siphon Lunge (heavy life-steal!)
    if (d.species === 'desmodus') {
      if (d.stamina < 16) return false;
      d.stamina -= 16;
      d.secondaryCd = 3.0;
      d.specialAnim = 1.0;
      cameraCtrl.camera.getWorldDirection(_camFwd).normalize();
      d.velocity.addScaledVector(_camFwd, 26);
      audio.playDinoBite();
      this.spawnShockwaveRing(d.position.x, d.position.y + 0.8, d.position.z, '#ef4444', 9.0);
      this.performMeleeArcDamage(d, 9.5, d.spec.specialDamage, 7, audio, vfx, { lifeSteal: true });
      return true;
    }

    // 9. Raptor / Sabertooth / Megalodon / Mosasaurus: High-Speed Pounce / Hydro Torpedo Lunge!
    if (d.stamina < 15) return false;
    d.stamina -= 15;
    d.secondaryCd = 2.4;
    d.specialAnim = 1.0;
    const fx = Math.sin(d.yaw);
    const fz = Math.cos(d.yaw);
    const lungeSpd = d.spec.canSwimOnly ? 36 : 28;
    d.velocity.x = fx * lungeSpd;
    d.velocity.z = fz * lungeSpd;
    if (!d.spec.canSwimOnly) {
      d.velocity.y = 10.5;
      d.isGrounded = false;
    }
    audio.playDinoRoar(1.25, false);
    this.performMeleeArcDamage(d, d.spec.hitRadius + 6.5, d.spec.specialDamage, 11, audio, vfx);
    return true;
  }

  public triggerSpecialAction(
    input: InputState,
    cameraCtrl: CameraController,
    audio: AudioManager,
    vfx: VFXManager
  ): boolean {
    const d = this.mountedDino;
    if (!d || d.aiState === 'DEAD') return false;

    // 1. Shadowmane & Rock Drake: Active Stealth / Camouflage Toggle!
    if (d.species === 'shadowmane' || d.species === 'rock_drake') {
      d.cloaked = !d.cloaked;
      audio.playCloakToggle(d.cloaked);
      if (d.cloaked) {
        // Stealth breaks nearby hostile aggro!
        for (const other of this.dinos) {
          if (other.aiState === 'HOSTILE') other.hostileCooldown = 1.5;
        }
      }
      return true;
    }

    // 2. Desmodus: Night-Vision Toggle for the rider!
    if (d.species === 'desmodus') {
      d.nightVision = !d.nightVision;
      audio.playCloakToggle(d.nightVision);
      return true;
    }

    // 3. Managarmr: Multi-Directional Ice-Jet Dash (Forward / Left / Right / Up / Dive-Bomb Down!)
    if (d.species === 'managarmr') {
      if (d.specialCd > 0 || d.stamina < 16) return false;
      d.stamina -= 16;
      d.specialCd = 0.75;
      d.jetDashTimer = 0.34;
      d.specialAnim = 1.0;

      cameraCtrl.camera.getWorldDirection(_camFwd);
      const camYaw = Math.atan2(_camFwd.x, _camFwd.z);
      const fwdX = Math.sin(camYaw);
      const fwdZ = Math.cos(camYaw);
      const rightX = -Math.cos(camYaw);
      const rightZ = Math.sin(camYaw);

      // If airborne and holding C or aiming steeply downward -> High-Velocity Dive-Bomb Slam!
      if (!d.isGrounded && (input.crouch || _camFwd.y < -0.58)) {
        d.diveBombing = true;
        d.velocity.set(fwdX * 26, -54, fwdZ * 26);
        audio.playJetBoost();
        cameraCtrl.addShake(0.32);
        return true;
      }

      let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let mz = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      if (mx === 0 && mz === 0) mz = 1; // Default forward dash!
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;

      const dashX = fwdX * mz + rightX * mx;
      const dashZ = fwdZ * mz + rightZ * mx;
      d.velocity.x = dashX * 52;
      d.velocity.z = dashZ * 52;
      d.velocity.y = d.isGrounded ? 10.5 : Math.max(4.5, _camFwd.y * 34 + 6);
      d.isGrounded = false;
      d.moveMode = 'DASHING';
      d.yaw = Math.atan2(dashX, dashZ);
      audio.playJetBoost();
      cameraCtrl.addShake(0.28);
      vfx.spawnImpactSparks(d.position.x, d.position.y + 1.5, d.position.z, '#67e8f9', 14);
      return true;
    }

    // 4. Universal [Q] Utility Burst for all other creatures (Quake Stomp / Updraft / Breach Burst)
    if (d.specialCd > 0 || d.stamina < 14) return false;
    d.stamina -= 14;
    d.specialCd = 4.0;
    d.specialAnim = 1.0;
    if (d.spec.canFly) {
      d.moveMode = 'FLYING';
      d.isGrounded = false;
      d.velocity.y = 22;
      audio.playWingFlap();
    } else if (d.spec.canSwimOnly) {
      d.velocity.x += Math.sin(d.yaw) * 24;
      d.velocity.z += Math.cos(d.yaw) * 24;
      d.velocity.y += 10;
      audio.playJetBoost();
    } else {
      audio.playDinoRoar(0.82, d.spec.heavyFootsteps);
      cameraCtrl.addShake(d.spec.heavyFootsteps ? 0.55 : 0.25);
      this.spawnShockwaveRing(d.position.x, d.position.y + 0.6, d.position.z, '#38bdf8', 12);
      this.performMeleeArcDamage(d, 10.5, d.spec.meleeDamage * 0.8, 14, audio, vfx, { is360: true });
    }
    return true;
  }

  public triggerUltAction(cameraCtrl: CameraController, audio: AudioManager, vfx: VFXManager): boolean {
    const d = this.mountedDino;
    if (!d || d.aiState === 'DEAD' || d.ultCd > 0) return false;

    // Shadowmane: Bioluminescent Stun Roar!
    if (d.species === 'shadowmane') {
      if (d.stamina < 22) return false;
      d.stamina -= 22;
      d.ultCd = 6.5;
      d.roarAnim = 1.0;
      audio.playDinoRoar(0.92, true);
      cameraCtrl.addShake(0.5);
      this.spawnShockwaveRing(d.position.x, d.position.y + 1.2, d.position.z, '#22d3ee', 20);
      this.performMeleeArcDamage(d, 18.5, 65, 10, audio, vfx, { stun: true, is360: true });
      return true;
    }

    // Managarmr: Instant High-Velocity Dive-Bomb Slam!
    if (d.species === 'managarmr') {
      if (d.stamina < 20) return false;
      d.stamina -= 20;
      d.ultCd = 3.5;
      d.diveBombing = true;
      d.isGrounded = false;
      cameraCtrl.camera.getWorldDirection(_camFwd);
      d.velocity.set(_camFwd.x * 32, -56, _camFwd.z * 32);
      audio.playJetBoost();
      cameraCtrl.addShake(0.35);
      return true;
    }

    return false;
  }

  private performMeleeArcDamage(
    attacker: DinoEntity,
    range: number,
    damage: number,
    knockback: number,
    audio: AudioManager,
    vfx: VFXManager,
    opts?: { slow?: boolean; stun?: boolean; lifeSteal?: boolean; is360?: boolean }
  ) {
    const fx = Math.sin(attacker.yaw);
    const fz = Math.cos(attacker.yaw);
    for (const target of this.dinos) {
      if (target === attacker || target.aiState === 'DEAD') continue;
      const dx = target.position.x - attacker.position.x;
      const dy = target.position.y - attacker.position.y;
      const dz = target.position.z - attacker.position.z;
      const dist = Math.hypot(dx, dy * 0.7, dz);
      if (dist > range + target.spec.hitRadius) continue;
      if (!opts?.is360 && dist > 1.5) {
        const dot = (dx * fx + dz * fz) / Math.max(0.01, Math.hypot(dx, dz));
        if (dot < -0.1) continue;
      }
      this.applyMountedCombatDamage(attacker, target, damage, knockback, audio, vfx, opts);
    }
  }

  private latchRockDrakeToWall(
    d: DinoEntity,
    normal: THREE.Vector3,
    point: THREE.Vector3,
    topY: number,
    audio: AudioManager,
    vfx: VFXManager
  ) {
    d.moveMode = 'CLIMBING';
    d.isGrounded = false;
    d.velocity.set(0, 0, 0);
    d.climbNormal.copy(normal).normalize();
    d.climbTopY = topY;
    d.position.copy(point).addScaledVector(d.climbNormal, 0.9);
    d.climbForward.set(0, 1, 0);
    audio.playDrakeClawLatch();
    vfx.spawnImpactSparks(point.x, point.y, point.z, '#22d3ee', 10);
  }

  private spawnEnergyBeam(start: THREE.Vector3, end: THREE.Vector3, colorHex: string, life: number) {
    const dir = _tmpV1.subVectors(end, start);
    const len = Math.max(0.5, dir.length());
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedBeamGeo, mat);
    mesh.scale.set(1, len, 1);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(_worldUp, dir.normalize());
    this.scene.add(mesh);
    this.beams.push({ mesh, life, maxLife: life });
  }

  private spawnShockwaveRing(x: number, y: number, z: number, colorHex: string, maxRadius: number) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(maxRadius * 0.25);
    mesh.userData.maxRadius = maxRadius;
    mesh.userData.isRing = true;
    this.scene.add(mesh);
    this.beams.push({ mesh, life: 0.42, maxLife: 0.42 });
  }

  // ==================== MAIN SIMULATION LOOP ====================

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    input: InputState,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    onMountDamaged?: (dmg: number) => void
  ) {
    // 1. Update transient visual beams & shockwave rings
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      } else {
        const t = 1 - b.life / b.maxLife;
        const m = b.mesh.material as THREE.MeshBasicMaterial;
        m.opacity = (1 - t) * 0.85;
        if (b.mesh.userData.isRing) {
          b.mesh.scale.setScalar(THREE.MathUtils.lerp(1.5, b.mesh.userData.maxRadius, t));
        }
      }
    }

    // 2. Step every dinosaur
    const camPos = cameraCtrl.camera.position;
    for (let i = 0; i < this.dinos.length; i++) {
      const d = this.dinos[i];

      // Cooldown ticks
      if (d.primaryCd > 0) d.primaryCd = Math.max(0, d.primaryCd - dt);
      if (d.secondaryCd > 0) d.secondaryCd = Math.max(0, d.secondaryCd - dt);
      if (d.specialCd > 0) d.specialCd = Math.max(0, d.specialCd - dt);
      if (d.ultCd > 0) d.ultCd = Math.max(0, d.ultCd - dt);
      if (d.attackAnim > 0) d.attackAnim = Math.max(0, d.attackAnim - dt * 2.8);
      if (d.specialAnim > 0) d.specialAnim = Math.max(0, d.specialAnim - dt * 2.1);
      if (d.roarAnim > 0) d.roarAnim = Math.max(0, d.roarAnim - dt * 1.4);
      if (d.slowTimer > 0) d.slowTimer = Math.max(0, d.slowTimer - dt);
      if (d.stunTimer > 0) d.stunTimer = Math.max(0, d.stunTimer - dt);
      if (d.roarBuffTimer > 0) d.roarBuffTimer = Math.max(0, d.roarBuffTimer - dt);
      if (d.climbDetachCd > 0) d.climbDetachCd = Math.max(0, d.climbDetachCd - dt);
      if (d.aiAttackCd > 0) d.aiAttackCd = Math.max(0, d.aiAttackCd - dt);
      if (d.aiSpecialCd > 0) d.aiSpecialCd = Math.max(0, d.aiSpecialCd - dt);

      // Dead & Respawn cycle
      if (d.aiState === 'DEAD') {
        d.deathProgress = Math.min(1, d.deathProgress + dt * 1.6);
        d.respawnTimer -= dt;
        animateDinoRig(d.rig, d.species, this.buildAnimState(d), dt);
        if (d.respawnTimer <= 0) {
          d.aiState = 'PASSIVE';
          d.health = d.spec.maxHealth;
          d.stamina = d.spec.maxStamina;
          d.deathProgress = 0;
          d.position.copy(d.homePos);
          d.rig.bodyPivot.rotation.z = 0;
        }
        continue;
      }

      // Skip far distant unmounted AI updates beyond 420m for locked 60FPS!
      const distSqCam = d.position.distanceToSquared(camPos);
      if (!d.isRidden && distSqCam > 420 * 420 && d.aiState === 'PASSIVE') {
        continue;
      }

      if (d.isRidden) {
        this.updateRiddenDino(d, dt, input, cameraCtrl, world, audio, vfx);
      } else {
        this.updateWildDinoAI(d, dt, elapsed, playerPos, world, audio, vfx, onMountDamaged);
      }

      // Smooth stealth cloak ramp & Rock Drake/Managarmr feather flare
      const targetCloak = d.cloaked ? 1 : 0;
      d.cloakAmount = THREE.MathUtils.damp(d.cloakAmount, targetCloak, 6.5, dt);
      if (d.cloaked && d.isRidden) {
        d.stamina = Math.max(0, d.stamina - dt * 5.2);
        if (d.stamina <= 1) d.cloaked = false;
      }
      const targetFlare =
        d.moveMode === 'GLIDING' || d.moveMode === 'DASHING' || d.jetDashTimer > 0 || d.roarAnim > 0.2 ? 1.0 : 0.0;
      d.featherFlare = THREE.MathUtils.damp(d.featherFlare, targetFlare, 7.5, dt);

      // Advance animation cycle & apply transform
      const spdRef = Math.max(1, d.spec.sprintSpeed);
      const speedRatio = d.speedKmh / (spdRef * 3.6);
      const phaseRate =
        d.moveMode === 'FLYING'
          ? 7.2 + speedRatio * 3.2
          : d.moveMode === 'SWIMMING'
          ? 4.6 + speedRatio * 4.5
          : 2.2 + speedRatio * 9.5;
      d.animPhase += dt * phaseRate;

      d.rig.root.position.copy(d.position);
      d.rig.root.quaternion.copy(d.orientationQuat);
      d.boundingSphere.center.set(d.position.x, d.position.y + 1.8, d.position.z);

      if (d.rig.root.visible || d.isRidden) {
        animateDinoRig(d.rig, d.species, this.buildAnimState(d), dt);
      }
    }

    this.spaceWasPressed = input.jump;
  }

  private buildAnimState(d: DinoEntity) {
    const spdRef = Math.max(1, d.spec.sprintSpeed * 3.6);
    return {
      phase: d.animPhase,
      speedRatio: THREE.MathUtils.clamp(d.speedKmh / spdRef, 0, 1.5),
      mode: d.moveMode,
      isSprinting: d.speedKmh > d.spec.walkSpeed * 3.6 * 1.12,
      isFleeing: d.aiState === 'FLEE',
      isDead: d.aiState === 'DEAD',
      deathProgress: d.deathProgress,
      attackTimer: d.attackAnim,
      specialTimer: d.specialAnim,
      roarTimer: d.roarAnim,
      featherFlare: d.featherFlare,
      cloakAmount: d.cloakAmount,
      bankRoll: d.bankRoll,
    };
  }

  // ==================== OPTIMIZED RIDER MOVEMENT & PHYSICS ====================

  private updateRiddenDino(
    d: DinoEntity,
    dt: number,
    input: InputState,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager
  ) {
    const spaceJustPressed = input.jump && !this.spaceWasPressed;
    cameraCtrl.camera.getWorldDirection(_camFwd).normalize();
    _camPos.copy(cameraCtrl.camera.position);

    const camYaw = Math.atan2(_camFwd.x, _camFwd.z);
    const fwdX = Math.sin(camYaw);
    const fwdZ = Math.cos(camYaw);
    const rightX = -Math.cos(camYaw);
    const rightZ = Math.sin(camYaw);

    const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasMove = moveX !== 0 || moveZ !== 0;

    let desiredDirX = fwdX * moveZ + rightX * moveX;
    let desiredDirZ = fwdZ * moveZ + rightZ * moveX;
    const dLen = Math.hypot(desiredDirX, desiredDirZ);
    if (dLen > 0.001) {
      desiredDirX /= dLen;
      desiredDirZ /= dLen;
    }

    // Update center-screen target lock reticle for Rock Drake & Shadowmane
    this.updateRiderReticle(d, world);

    // ----- 1. AQUATIC 3D UNDERWATER SWIMMING (Megalodon & Mosasaurus) -----
    if (d.spec.canSwimOnly) {
      d.moveMode = 'SWIMMING';
      const sprinting = input.sprint && d.stamina > 3 && hasMove;
      const maxSpd = sprinting ? d.spec.sprintSpeed : d.spec.flyOrSwimSpeed * 0.65;
      if (sprinting) d.stamina = Math.max(0, d.stamina - dt * 11);
      else d.stamina = Math.min(d.spec.maxStamina, d.stamina + dt * 18);

      let vy = (input.jump ? 1 : 0) * 14 - (input.crouch ? 1 : 0) * 14;
      if (moveZ > 0) {
        // Pitch-following 3D underwater steering!
        vy += _camFwd.y * maxSpd * 0.85;
      }

      if (hasMove) {
        const targetYaw = Math.atan2(desiredDirX, desiredDirZ);
        d.yaw = lerpAngle(d.yaw, targetYaw, Math.min(1, dt * 6.5));
        d.velocity.x = THREE.MathUtils.damp(d.velocity.x, desiredDirX * maxSpd, 6, dt);
        d.velocity.z = THREE.MathUtils.damp(d.velocity.z, desiredDirZ * maxSpd, 6, dt);
      } else {
        d.velocity.x = THREE.MathUtils.damp(d.velocity.x, 0, 4.5, dt);
        d.velocity.z = THREE.MathUtils.damp(d.velocity.z, 0, 4.5, dt);
      }
      d.velocity.y = THREE.MathUtils.damp(d.velocity.y, vy, 6, dt);

      const nx = d.position.x + d.velocity.x * dt;
      const nz = d.position.z + d.velocity.z * dt;
      const seabed = world.groundHeightAt(nx, nz);
      // Keep aquatic creatures comfortably submerged inside water (prevent stranding on dry land)
      if (seabed < WATER_LEVEL - 1.4) {
        d.position.x = nx;
        d.position.z = nz;
        d.position.y = THREE.MathUtils.clamp(d.position.y + d.velocity.y * dt, seabed + 1.5, WATER_LEVEL - 0.65);
      } else {
        d.velocity.x *= -0.35;
        d.velocity.z *= -0.35;
      }

      const hSpd = Math.hypot(d.velocity.x, d.velocity.z);
      d.pitch = THREE.MathUtils.damp(d.pitch, THREE.MathUtils.clamp(-Math.atan2(d.velocity.y, Math.max(4, hSpd)), -0.75, 0.75), 8, dt);
      d.bankRoll = THREE.MathUtils.damp(d.bankRoll, -moveX * 0.25, 6, dt);
      _euler.set(d.pitch, d.yaw, 0, 'YXZ');
      d.orientationQuat.setFromEuler(_euler);
      d.speedKmh = d.velocity.length() * 3.6;
      return;
    }

    // ----- 2. ROCK DRAKE SPECIAL STATES (CLIMBING / GLIDING / TARGET DASH) -----
    if (d.species === 'rock_drake') {
      if (d.moveMode === 'DASHING') {
        d.dashTimer -= dt;
        const toDest = _tmpV1.subVectors(d.dashDest, d.position);
        const dist = toDest.length();
        const step = 74 * dt;
        if (dist <= step + 1.4 || d.dashTimer <= 0) {
          if (d.dashDestIsWall) {
            this.latchRockDrakeToWall(d, d.dashDestNormal, d.dashDest, d.dashDestTopY, audio, vfx);
          } else {
            d.position.copy(d.dashDest);
            d.moveMode = 'GROUND';
            d.isGrounded = true;
            d.velocity.set(0, 0, 0);
          }
          d.speedKmh = 25;
          return;
        }
        toDest.normalize();
        d.position.addScaledVector(toDest, step);
        d.yaw = Math.atan2(toDest.x, toDest.z);
        _euler.set(-Math.asin(THREE.MathUtils.clamp(toDest.y, -0.95, 0.95)), d.yaw, 0, 'YXZ');
        d.orientationQuat.setFromEuler(_euler);
        d.speedKmh = 74 * 3.6;
        return;
      }

      if (d.moveMode === 'CLIMBING') {
        // Space launches off wall in camera aim direction directly into GLIDING!
        if (spaceJustPressed) {
          d.moveMode = 'GLIDING';
          d.climbDetachCd = 0.38;
          d.glideSpeed = 28;
          d.velocity.copy(_camFwd).multiplyScalar(28);
          d.velocity.y = Math.max(d.velocity.y, 8);
          d.yaw = camYaw;
          audio.playDrakeGlideOpen();
          return;
        }
        // Surface-plane wall climbing aligned to normal!
        const wallRight = _tmpV1.crossVectors(_worldUp, d.climbNormal).normalize();
        const climbSpd = input.sprint ? 16 : 11;
        const moveVert = moveZ;
        const moveLat = moveX;
        const moving = moveVert !== 0 || moveLat !== 0;
        if (moving) {
          d.stamina = Math.max(0, d.stamina - dt * 4.5);
          d.position.y += moveVert * climbSpd * dt;
          d.position.addScaledVector(wallRight, -moveLat * climbSpd * dt);
          if (d.position.y > d.climbTopY + 0.6) {
            // Mantle cleanly over ledge!
            d.position.y = d.climbTopY + 0.4;
            d.position.addScaledVector(d.climbNormal, -1.8);
            d.moveMode = 'GROUND';
            d.isGrounded = true;
            return;
          }
          const gy = world.groundHeightAt(d.position.x, d.position.z);
          if (d.position.y <= gy + 0.45 && moveVert < 0) {
            d.position.y = gy;
            d.moveMode = 'GROUND';
            d.isGrounded = true;
            return;
          }
        }
        if (d.stamina <= 0.5) {
          d.moveMode = 'GROUND';
          return;
        }
        // Align Rock Drake belly flat to wall surface normal
        _basisUp.copy(d.climbNormal);
        _basisFwd.set(0, moveVert < 0 ? -1 : 1, 0).addScaledVector(wallRight, -moveLat * 0.7).normalize();
        _basisRight.crossVectors(_basisUp, _basisFwd).normalize();
        _basisFwd.crossVectors(_basisRight, _basisUp).normalize();
        _basisMat.makeBasis(_basisRight, _basisUp, _basisFwd);
        _targetQuat.setFromRotationMatrix(_basisMat);
        d.orientationQuat.slerp(_targetQuat, Math.min(1, dt * 12));
        d.speedKmh = moving ? climbSpd * 3.6 : 0;
        return;
      }

      if (d.moveMode === 'GLIDING') {
        if (spaceJustPressed) {
          d.moveMode = 'GROUND';
          d.isGrounded = false;
          return;
        }
        const pitchRad = Math.asin(THREE.MathUtils.clamp(_camFwd.y, -0.95, 0.95));
        d.isStalling = pitchRad > 0.32 && d.glideSpeed < 16;
        // Pitch-driven momentum glide: dive accelerates fast, level glides far, steep climb bleeds speed
        if (pitchRad < -0.06) {
          d.glideSpeed = Math.min(58, d.glideSpeed + (-pitchRad) * 44 * dt);
        } else if (pitchRad > 0.14) {
          d.glideSpeed = Math.max(9, d.glideSpeed - pitchRad * 32 * dt);
        } else {
          d.glideSpeed = THREE.MathUtils.damp(d.glideSpeed, 28, 0.35, dt);
        }
        d.yaw = lerpAngle(d.yaw, camYaw, Math.min(1, dt * 5.2));
        const sinP = d.isStalling ? -0.45 : THREE.MathUtils.clamp(Math.sin(pitchRad) - 0.08, -0.82, 0.35);
        const cosP = Math.sqrt(Math.max(0.1, 1 - sinP * sinP));
        d.velocity.set(Math.sin(d.yaw) * cosP * d.glideSpeed, sinP * d.glideSpeed, Math.cos(d.yaw) * cosP * d.glideSpeed);
        d.position.addScaledVector(d.velocity, dt);

        // Auto-latch when gliding into a cliff/building wall!
        if (d.climbDetachCd <= 0) {
          const wall = world.findNearestClimbableSurface(d.position.x, d.position.y + 1.1, d.position.z, 2.3);
          if (wall) {
            this.latchRockDrakeToWall(d, wall.normal, wall.point, wall.topY, audio, vfx);
            return;
          }
        }

        const gy = Math.max(WATER_LEVEL, world.groundHeightAt(d.position.x, d.position.z));
        if (d.position.y <= gy + 0.25) {
          d.position.y = gy;
          d.moveMode = 'GROUND';
          d.isGrounded = true;
          d.velocity.y = 0;
        }
        d.bankRoll = THREE.MathUtils.damp(d.bankRoll, -moveX * 0.38, 6, dt);
        _euler.set(-Math.asin(THREE.MathUtils.clamp(sinP, -0.8, 0.45)), d.yaw, 0, 'YXZ');
        d.orientationQuat.setFromEuler(_euler);
        d.speedKmh = d.velocity.length() * 3.6;
        return;
      }
    }

    // ----- 3. FLYERS (Pteranodon, Argentavis, Griffin Diving-Momentum, Desmodus Omnidirectional Hover) -----
    if (d.spec.canFly && (d.moveMode === 'FLYING' || d.moveMode === 'DIVING' || spaceJustPressed)) {
      if (d.moveMode === 'GROUND' && spaceJustPressed) {
        d.moveMode = 'FLYING';
        d.isGrounded = false;
        d.velocity.y = 13.5;
        audio.playWingFlap();
      }

      if (d.moveMode === 'FLYING' || d.moveMode === 'DIVING') {
        const sprinting = input.sprint && d.stamina > 2;
        if (sprinting && hasMove) d.stamina = Math.max(0, d.stamina - dt * 9.5);
        else if (!hasMove && d.spec.canHover) d.stamina = Math.min(d.spec.maxStamina, d.stamina + dt * 5);
        else d.stamina = Math.max(0, d.stamina - dt * 1.4);

        // Desmodus Omnidirectional Hover Flight (hover, strafe, fly backward freely!)
        if (d.spec.canHover) {
          const flySpd = sprinting ? d.spec.flyOrSwimSpeed * 1.38 : d.spec.flyOrSwimSpeed;
          const targetVx = hasMove ? desiredDirX * flySpd : 0;
          const targetVz = hasMove ? desiredDirZ * flySpd : 0;
          let targetVy = (input.jump ? 1 : 0) * 18 - (input.crouch ? 1 : 0) * 18;
          if (moveZ > 0) targetVy += _camFwd.y * flySpd * 0.72;
          if (moveZ < 0) targetVy -= _camFwd.y * flySpd * 0.45;

          d.yaw = lerpAngle(d.yaw, camYaw, Math.min(1, dt * 8.5));
          d.velocity.x = THREE.MathUtils.damp(d.velocity.x, targetVx, 7.5, dt);
          d.velocity.y = THREE.MathUtils.damp(d.velocity.y, targetVy, 7.5, dt);
          d.velocity.z = THREE.MathUtils.damp(d.velocity.z, targetVz, 7.5, dt);
          d.bankRoll = THREE.MathUtils.damp(d.bankRoll, -moveX * 0.28, 7, dt);
        } else {
          // Griffin / Pteranodon / Argentavis Dynamic Diving-Momentum Flight!
          const pitchRad = Math.asin(THREE.MathUtils.clamp(_camFwd.y, -0.95, 0.95));
          const isDiving = moveZ > 0 && pitchRad < -0.26;
          if (d.species === 'griffin' || d.species === 'pteranodon') {
            if (isDiving) {
              d.moveMode = 'DIVING';
              const diveGain = d.species === 'griffin' ? 42 : 28;
              d.diveMomentum = Math.min(d.species === 'griffin' ? 52 : 30, d.diveMomentum + (-pitchRad) * diveGain * dt);
            } else {
              d.moveMode = 'FLYING';
              // Pulling upward converts dive momentum into an explosive upward swoop boost!
              if (pitchRad > 0.16 && d.diveMomentum > 4) {
                d.velocity.y = Math.max(d.velocity.y, 12 + d.diveMomentum * 0.78);
              }
              d.diveMomentum = Math.max(0, d.diveMomentum - dt * (d.species === 'griffin' ? 8.5 : 12));
            }
          }

          const baseSpd = (sprinting ? d.spec.flyOrSwimSpeed * 1.35 : d.spec.flyOrSwimSpeed) + d.diveMomentum * 0.95;
          if (hasMove) {
            const steerYaw = moveZ < 0 ? camYaw : Math.atan2(desiredDirX, desiredDirZ);
            d.yaw = lerpAngle(d.yaw, steerYaw, Math.min(1, dt * 6.5));
            const dirScale = moveZ < 0 ? 0.55 : 1.0;
            d.velocity.x = THREE.MathUtils.damp(d.velocity.x, desiredDirX * baseSpd * dirScale, 5.5, dt);
            d.velocity.z = THREE.MathUtils.damp(d.velocity.z, desiredDirZ * baseSpd * dirScale, 5.5, dt);
          } else {
            d.velocity.x = THREE.MathUtils.damp(d.velocity.x, 0, 3.8, dt);
            d.velocity.z = THREE.MathUtils.damp(d.velocity.z, 0, 3.8, dt);
          }

          let targetVy = (input.jump ? 1 : 0) * 19 - (input.crouch ? 1 : 0) * 22;
          if (moveZ > 0) targetVy += Math.sin(pitchRad) * baseSpd * 0.85;
          if (d.stamina <= 0.5) targetVy = Math.min(targetVy, -7);
          d.velocity.y = THREE.MathUtils.damp(d.velocity.y, targetVy, 5.5, dt);
          d.bankRoll = THREE.MathUtils.damp(d.bankRoll, -moveX * 0.42, 6, dt);
        }

        d.position.addScaledVector(d.velocity, dt);
        const gy = Math.max(WATER_LEVEL + 0.3, world.groundHeightAt(d.position.x, d.position.z));
        // Clean auto-landing when touching down while descending or not holding jump
        if (d.position.y <= gy + 0.35 && !input.jump) {
          d.position.y = gy;
          d.velocity.y = 0;
          d.moveMode = 'GROUND';
          d.isGrounded = true;
          d.diveMomentum = 0;
        }
        d.position.y = Math.min(285, d.position.y);

        const hSpd = Math.hypot(d.velocity.x, d.velocity.z);
        d.pitch = THREE.MathUtils.damp(d.pitch, THREE.MathUtils.clamp(-Math.atan2(d.velocity.y, Math.max(8, hSpd)), -0.68, 0.55), 8, dt);
        _euler.set(d.pitch, d.yaw, 0, 'YXZ');
        d.orientationQuat.setFromEuler(_euler);
        d.speedKmh = d.velocity.length() * 3.6;
        return;
      }
    }

    // ----- 4. GROUND MOVEMENT, HIGH JUMP, MANAGARMR JET-LAUNCH, TRICERATOPS CHARGE -----
    if (d.jetDashTimer > 0) {
      d.jetDashTimer -= dt;
    } else if (d.chargeTimer > 0) {
      d.chargeTimer -= dt;
      const chargeSpd = d.spec.sprintSpeed * 1.68;
      d.velocity.x = Math.sin(d.yaw) * chargeSpd;
      d.velocity.z = Math.cos(d.yaw) * chargeSpd;
      this.performMeleeArcDamage(d, 5.5, d.spec.specialDamage * dt * 2.2, 16, audio, vfx);
    } else {
      const sprinting = input.sprint && d.stamina > 3 && hasMove;
      const moveSpd = sprinting ? d.spec.sprintSpeed : d.spec.walkSpeed;
      if (sprinting) d.stamina = Math.max(0, d.stamina - dt * 11);
      else if (d.isGrounded) d.stamina = Math.min(d.spec.maxStamina, d.stamina + dt * 24);

      if (hasMove) {
        const targetYaw = Math.atan2(desiredDirX, desiredDirZ);
        d.yaw = lerpAngle(d.yaw, targetYaw, Math.min(1, dt * (d.spec.heavyFootsteps ? 6.5 : 10.5)));
        d.velocity.x = THREE.MathUtils.damp(d.velocity.x, desiredDirX * moveSpd, d.isGrounded ? 10 : 3.2, dt);
        d.velocity.z = THREE.MathUtils.damp(d.velocity.z, desiredDirZ * moveSpd, d.isGrounded ? 10 : 3.2, dt);
      } else if (d.isGrounded) {
        d.velocity.x = THREE.MathUtils.damp(d.velocity.x, 0, 11, dt);
        d.velocity.z = THREE.MathUtils.damp(d.velocity.z, 0, 11, dt);
      }
    }

    // Spacebar: Jump / Managarmr Upward Jet Launch / Rock Drake Mid-Air Glide!
    if (spaceJustPressed) {
      if (d.species === 'rock_drake' && !d.isGrounded) {
        d.moveMode = 'GLIDING';
        d.glideSpeed = Math.max(24, Math.hypot(d.velocity.x, d.velocity.z) + 10);
        audio.playDrakeGlideOpen();
        return;
      } else if (d.species === 'managarmr' && (!d.isGrounded || input.sprint) && d.stamina >= 14) {
        d.stamina -= 14;
        d.velocity.y = d.spec.jumpVel;
        d.isGrounded = false;
        d.moveMode = 'DASHING';
        audio.playJetBoost();
        vfx.spawnImpactSparks(d.position.x, d.position.y + 0.5, d.position.z, '#67e8f9', 12);
      } else if (d.isGrounded) {
        d.velocity.y = d.spec.jumpVel;
        d.isGrounded = false;
      }
    }

    // Gravity & terrain grounding
    const grav = d.diveBombing ? 46 : 26;
    d.velocity.y -= grav * dt;

    const nextX = d.position.x + d.velocity.x * dt;
    const nextZ = d.position.z + d.velocity.z * dt;
    const resolved = world.resolveCircleCollision(nextX, d.position.y + 1.0, nextZ, d.spec.hitRadius * 0.52, null);
    d.position.x = resolved.x;
    d.position.z = resolved.z;
    d.position.y += d.velocity.y * dt;

    const gy = world.groundHeightAt(d.position.x, d.position.z);
    const floorY = Math.max(gy, WATER_LEVEL - 0.6);
    if (d.position.y <= floorY + 0.05) {
      d.position.y = floorY;
      // Managarmr Dive-Bomb explosive frost impact!
      if (d.diveBombing) {
        d.diveBombing = false;
        audio.playExplosion();
        cameraCtrl.addShake(0.7);
        this.spawnShockwaveRing(d.position.x, d.position.y + 0.6, d.position.z, '#38bdf8', 18);
        vfx.spawnImpactSparks(d.position.x, d.position.y + 1.0, d.position.z, '#7dd3fc', 24);
        this.performMeleeArcDamage(d, 16, d.spec.specialDamage * 1.4, 18, audio, vfx, { slow: true, is360: true });
      }
      d.velocity.y = 0;
      d.isGrounded = true;
      d.moveMode = gy < WATER_LEVEL - 1.1 ? 'SWIMMING' : 'GROUND';
    } else {
      d.isGrounded = false;
    }

    // Heavy apex ground-shaking footsteps (T-Rex, Spinosaurus, Triceratops, Stegosaurus)!
    const hSpd = Math.hypot(d.velocity.x, d.velocity.z);
    if (d.spec.heavyFootsteps && d.isGrounded && hSpd > 6) {
      d.stepAccum += hSpd * dt;
      if (d.stepAccum > 5.8) {
        d.stepAccum = 0;
        cameraCtrl.addShake(hSpd > 14 ? 0.24 : 0.12);
      }
    }

    d.pitch = THREE.MathUtils.damp(d.pitch, d.diveBombing ? 0.72 : 0, 8, dt);
    d.bankRoll = THREE.MathUtils.damp(d.bankRoll, -moveX * 0.16, 7, dt);
    _euler.set(d.pitch, d.yaw, 0, 'YXZ');
    d.orientationQuat.setFromEuler(_euler);
    d.speedKmh = hSpd * 3.6;
  }

  private updateRiderReticle(d: DinoEntity, world: WorldManager) {
    this.dashHitCache = null;
    this.teleportTargetCache = null;
    this.activeReticle = null;

    if (d.species === 'rock_drake' && (d.moveMode === 'GLIDING' || d.moveMode === 'CLIMBING')) {
      const hit = world.raycastSurface(_camPos, _camFwd, 6, 85);
      if (hit) {
        this.dashHitCache = hit;
        this.activeReticle = {
          valid: true,
          label: hit.isWall ? 'WALL LATCH DASH' : 'TARGET DASH',
          distance: Math.round(hit.distance),
          isWall: hit.isWall,
          hasStamina: d.stamina >= 18,
        };
      }
      return;
    }

    if (d.species === 'shadowmane') {
      // Find closest creature near camera aim cone within 44m for Teleport Pounce-Strike!
      let best: DinoEntity | null = null;
      let bestScore = Infinity;
      for (const other of this.dinos) {
        if (other === d || other.aiState === 'DEAD') continue;
        const dx = other.position.x - _camPos.x;
        const dy = other.position.y + 1.5 - _camPos.y;
        const dz = other.position.z - _camPos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 48 || dist < 2) continue;
        const dot = (dx * _camFwd.x + dy * _camFwd.y + dz * _camFwd.z) / dist;
        if (dot > 0.88 && dist < bestScore) {
          bestScore = dist;
          best = other;
        }
      }
      if (best) {
        this.teleportTargetCache = best;
        this.activeReticle = {
          valid: true,
          label: `TELEPORT STRIKE · ${best.spec.name.toUpperCase()}`,
          distance: Math.round(best.position.distanceTo(d.position)),
          hasStamina: d.stamina >= 20 && d.secondaryCd <= 0,
        };
      }
    }
  }

  // ==================== STRICT 3-RULE CONDITIONAL AI STATE MACHINE ====================

  private updateWildDinoAI(
    d: DinoEntity,
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    onMountDamaged?: (dmg: number) => void
  ) {
    if (d.stunTimer > 0) {
      d.speedKmh = 0;
      return;
    }
    const slowMult = d.slowTimer > 0 ? 0.5 : 1.0;

    // 1. FLEE STATE (Triggered ONLY by player on-foot attacks — sprints/flies/swims away for 15–20s, NEVER fights back!)
    if (d.aiState === 'FLEE') {
      d.fleeTimer -= dt;
      if (d.fleeTimer <= 0) {
        d.aiState = 'PASSIVE';
      } else {
        const awayYaw = Math.atan2(d.position.x - playerPos.x, d.position.z - playerPos.z);
        d.yaw = lerpAngle(d.yaw, awayYaw, Math.min(1, dt * 6));
        const maxSpd = (d.spec.canFly || d.spec.canSwimOnly ? d.spec.flyOrSwimSpeed * 1.15 : d.spec.sprintSpeed) * slowMult;
        this.advanceWildMotion(d, maxSpd, dt, world, d.spec.canFly ? 24 : 0);
        return;
      }
    }

    // 2. HOSTILE RETALIATION STATE (Triggered ONLY when player's mounted dino damages this dino!)
    if (d.aiState === 'HOSTILE') {
      const targetMount = this.mountedDino;
      if (!targetMount || targetMount.aiState === 'DEAD' || targetMount.cloaked) {
        d.hostileCooldown = d.hostileCooldown > 0 ? d.hostileCooldown - dt : 2.5;
        if (d.hostileCooldown <= 0 || d.position.distanceTo(playerPos) > 56) {
          d.aiState = 'PASSIVE';
        } else {
          d.speedKmh = 0;
        }
        return;
      }

      const dx = targetMount.position.x - d.position.x;
      const dy = targetMount.position.y - d.position.y;
      const dz = targetMount.position.z - d.position.z;
      const dist = Math.hypot(dx, dy, dz);

      if (dist > 85) {
        d.aiState = 'PASSIVE';
        return;
      }

      d.yaw = lerpAngle(d.yaw, Math.atan2(dx, dz), Math.min(1, dt * 7.5));
      const attackReach = d.spec.hitRadius + targetMount.spec.hitRadius + 2.8;

      if (dist > attackReach) {
        const chaseSpd = (d.spec.canFly || d.spec.canSwimOnly ? d.spec.flyOrSwimSpeed : d.spec.sprintSpeed) * 0.92 * slowMult;
        this.advanceWildMotion(d, chaseSpd, dt, world, targetMount.position.y + 1.2);
      } else {
        d.speedKmh = 4;
        // Retaliate with full melee and special abilities!
        if (d.aiAttackCd <= 0) {
          d.aiAttackCd = 1.35;
          d.attackAnim = 1.0;
          const dmg = d.spec.meleeDamage * 0.48;
          targetMount.health = Math.max(0, targetMount.health - dmg);
          onMountDamaged?.(dmg);
          audio.playDinoBite();
          vfx.spawnImpactSparks(targetMount.position.x, targetMount.position.y + 1.8, targetMount.position.z, '#ef4444', 9);
        }
        if (d.aiSpecialCd <= 0) {
          d.aiSpecialCd = 5.5;
          d.roarAnim = 0.9;
          d.specialAnim = 1.0;
          audio.playDinoRoar(d.spec.category === 'apex' ? 0.68 : 1.15, d.spec.heavyFootsteps);
          if (d.species === 'managarmr') {
            _tmpV2.copy(d.position);
            _tmpV2.y += 2;
            _tmpV3.copy(targetMount.position);
            _tmpV3.y += 1.5;
            this.spawnEnergyBeam(_tmpV2, _tmpV3, '#38bdf8', 0.45);
          } else {
            this.spawnShockwaveRing(d.position.x, d.position.y + 1.0, d.position.z, '#f97316', 10);
          }
          const spDmg = d.spec.specialDamage * 0.38;
          targetMount.health = Math.max(0, targetMount.health - spDmg);
          onMountDamaged?.(spDmg);
        }
      }
      return;
    }

    // 3. DEFAULT PASSIVE ROAMING STATE (Completely peaceful — never attacks on sight!)
    d.wanderTimer -= dt;
    if (d.wanderTimer <= 0) {
      d.wanderTimer = 3.5 + Math.random() * 4.5;
      const toHomeX = d.homePos.x - d.position.x;
      const toHomeZ = d.homePos.z - d.position.z;
      if (Math.hypot(toHomeX, toHomeZ) > 58) {
        d.wanderAngle = Math.atan2(toHomeX, toHomeZ) + (Math.random() - 0.5) * 0.6;
      } else {
        d.wanderAngle += (Math.random() - 0.5) * 1.8;
      }
    }

    d.yaw = lerpAngle(d.yaw, d.wanderAngle, Math.min(1, dt * 2.5));
    const roamSpd =
      d.spec.canFly
        ? d.spec.flyOrSwimSpeed * 0.45
        : d.spec.canSwimOnly
        ? d.spec.flyOrSwimSpeed * 0.36
        : d.spec.walkSpeed * 0.46;
    const targetAlt = d.spec.canFly ? d.homePos.y + Math.sin(elapsed * 0.6 + d.animPhase * 0.05) * 4.5 : d.homePos.y;
    this.advanceWildMotion(d, roamSpd * slowMult, dt, world, targetAlt);
  }

  private advanceWildMotion(d: DinoEntity, speed: number, dt: number, world: WorldManager, targetAlt: number) {
    const nx = d.position.x + Math.sin(d.yaw) * speed * dt;
    const nz = d.position.z + Math.cos(d.yaw) * speed * dt;

    if (d.spec.canSwimOnly) {
      // Strictly keep wild Megalodon & Mosasaurus inside deep fjord waters!
      const seabed = world.groundHeightAt(nx, nz);
      if (FjordurRegion.isDeepFjordWater(nx, nz) && seabed < WATER_LEVEL - 3.5) {
        d.position.x = nx;
        d.position.z = nz;
        d.position.y = THREE.MathUtils.damp(
          d.position.y,
          THREE.MathUtils.clamp(targetAlt, seabed + 2.4, WATER_LEVEL - 2.2),
          2.2,
          dt
        );
      } else {
        d.wanderAngle = Math.atan2(d.homePos.x - d.position.x, d.homePos.z - d.position.z);
        d.yaw = lerpAngle(d.yaw, d.wanderAngle, Math.min(1, dt * 6));
      }
      d.moveMode = 'SWIMMING';
    } else if (d.spec.canFly) {
      d.position.x = nx;
      d.position.z = nz;
      const gy = Math.max(WATER_LEVEL + 6, world.groundHeightAt(nx, nz) + 12);
      d.position.y = THREE.MathUtils.damp(d.position.y, Math.max(gy, targetAlt), 1.8, dt);
      d.moveMode = 'FLYING';
    } else {
      const gy = world.groundHeightAt(nx, nz);
      // Avoid wandering into deep water when passive
      if (gy > WATER_LEVEL + 0.35 || d.aiState === 'FLEE') {
        d.position.x = nx;
        d.position.z = nz;
        d.position.y = Math.max(gy, WATER_LEVEL - 0.5);
      } else {
        d.wanderAngle += Math.PI * 0.75;
      }
      d.moveMode = 'GROUND';
    }

    _euler.set(0, d.yaw, 0, 'YXZ');
    d.orientationQuat.setFromEuler(_euler);
    d.speedKmh = speed * 3.6;
  }

  public getHudSnapshot(): DinoHudState | null {
    const d = this.mountedDino;
    if (!d) return null;

    let hostileCount = 0;
    for (const o of this.dinos) {
      if (o.aiState === 'HOSTILE') hostileCount++;
    }

    const abilities: DinoAbilityHudSlot[] = [
      { key: 'LMB', label: d.spec.primaryLabel, cooldown: Number(d.primaryCd.toFixed(1)), maxCooldown: 0.7 },
      {
        key: 'RMB',
        label: d.spec.secondaryLabel,
        cooldown: Number(d.secondaryCd.toFixed(1)),
        maxCooldown: d.species === 'trex' || d.species === 'spinosaurus' ? 5.5 : 3.0,
        active: d.moveMode === 'CLIMBING' || d.frostBeamTimer > 0,
      },
    ];
    if (d.spec.specialLabel) {
      abilities.push({
        key: 'Q',
        label: d.spec.specialLabel,
        cooldown: Number(d.specialCd.toFixed(1)),
        maxCooldown: d.species === 'managarmr' ? 0.75 : 4.0,
        active: d.cloaked || d.nightVision,
      });
    }
    if (d.spec.ultLabel) {
      abilities.push({
        key: 'R',
        label: d.spec.ultLabel,
        cooldown: Number(d.ultCd.toFixed(1)),
        maxCooldown: d.species === 'shadowmane' ? 6.5 : 3.5,
      });
    }

    return {
      id: d.id,
      species: d.species,
      name: d.spec.name,
      category: d.spec.category,
      mode: d.moveMode,
      health: Math.round(d.health),
      maxHealth: d.spec.maxHealth,
      stamina: Math.round(d.stamina),
      maxStamina: d.spec.maxStamina,
      speedKmh: Math.round(d.speedKmh),
      altitudeOrDepth: Math.round(d.position.y - WATER_LEVEL),
      isUnderwater: d.position.y < WATER_LEVEL - 0.3,
      cloaked: d.cloaked,
      nightVision: d.nightVision,
      stalling: d.isStalling,
      hostileCount,
      abilities,
      targetReticle: this.activeReticle ? { ...this.activeReticle } : null,
    };
  }

  public cullDinos(frustum: THREE.Frustum, camPos: THREE.Vector3, insideInterior: boolean, distScale = 1.0) {
    const maxDistSq = 520 * 520 * distScale * distScale;
    for (let i = 0; i < this.dinos.length; i++) {
      const d = this.dinos[i];
      if (insideInterior) {
        d.rig.root.visible = false;
        continue;
      }
      d.rig.root.visible =
        d.isRidden ||
        (camPos.distanceToSquared(d.position) < maxDistSq && frustum.intersectsSphere(d.boundingSphere));
    }
  }

  public dispose() {
    for (const d of this.dinos) {
      this.scene.remove(d.rig.root);
      disposeDinoRig(d.rig);
    }
    for (const b of this.beams) {
      this.scene.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.sharedBeamGeo.dispose();
    this.sharedRingGeo.dispose();
  }
}
