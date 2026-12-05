import * as THREE from 'three';
import { VehicleRig, createVehicleRig } from './models';
import { OwnedVehicle, VEHICLE_CATALOG, VehicleSpec } from './types';
import { ROAD_X, ROAD_Z, WATER_LEVEL, WorldManager } from './WorldManager';
import { InputState } from './PlayerController';
import { VFXManager } from './VFXManager';
import { PhysicsWorld } from './PhysicsWorld';

export interface VehicleInstance {
  id: string;
  spec: VehicleSpec;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  velX: number;
  velZ: number;
  vy: number;
  airborne: boolean;
  airtime: number;
  maxJumpHeight: number;
  lastRampName: string | null;
  gearDown: boolean;
  steerAngle: number;
  health: number;
  maxHealth: number;
  isTraffic: boolean;
  isPolice: boolean;
  isMilitary: boolean;
  isOwned: boolean;
  ownedUid?: string;
  colorHex: string;
  engineLevel: number;
  handlingLevel: number;
  armorLevel: number;
  underglowHex?: string | null;
  nitroInstalled: boolean;
  rimColor?: string;
  nitroCharge: number; // 0..100
  isBoosting: boolean;
  isBraking: boolean;
  isDrifting: boolean;
  driftPoints: number;
  driftMultiplier: number;
  driftTimer: number;
  cannonCooldown: number;
  bodyPitch: number;
  bodyRoll: number;
  turnSignal: -1 | 0 | 1; // -1 right, 0 off, 1 left
  turnCooldown: number;
  // Traffic AI state
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  parked: boolean;
}

export interface VehicleUpdateCallbacks {
  cameraYaw?: number;
  isFpvCamera?: boolean;
  onHighImpactCollision: (impactSpeed: number, hitVehicle: boolean, x: number, y: number, z: number) => void;
  onDriftBank?: (points: number, cashBonus: number) => void;
  onStuntLanded?: (rampName: string, airtime: number, cashBonus: number) => void;
}

export class VehicleManager {
  public readonly vehicles: VehicleInstance[] = [];
  public playerVehicle: VehicleInstance | null = null;

  private scene: THREE.Scene;
  private uidCounter = 1;
  private vfxAccum = 0;
  private _lastFpvFlag = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.spawnInitialCityVehicles();
  }

  private spawnInitialCityVehicles() {
    // 1. Starter parked Sports Car near Oceanfront Bistro Plaza (clean realistic GTA V clearcoat)
    this.spawnVehicle('solaris_gt', {
      x: 72,
      z: 18,
      yaw: 0,
      parked: true,
      color: '#dc2626',
      nitroInstalled: true,
    });

    // 2. Showcase parked cars, hypercars, muscle, rally trucks, tanks & aircraft across Solana Bay
    const parkedShowcase: {
      specId: string;
      x: number;
      z: number;
      y?: number;
      yaw: number;
      color?: string;
      underglow?: string;
      nitro?: boolean;
      isMilitary?: boolean;
    }[] = [
      // Brand-New Bikes, Activa 6G Scooter & Cars across Solana Bay, Emerald Cay & North Canyon
      { specId: 'activa_scooter', x: 68, z: 20, yaw: -Math.PI / 6, color: '#e2e8f0', nitro: true }, // Right beside spawn!
      { specId: 'ducati_superbike', x: 77, z: 26, yaw: 0.25, color: '#dc2626', nitro: true },
      { specId: 'royal_cruiser', x: 152, z: -12, yaw: Math.PI / 2, color: '#14532d', nitro: true },
      { specId: 'dirt_motocross', x: -266, z: -68, yaw: -Math.PI / 2, color: '#ea580c', nitro: true },
      { specId: 'g_wagon_lux', x: -16, z: -16, yaw: 0, color: '#18181b', nitro: true },
      { specId: 'classic_roadster', x: 162, z: -24, yaw: Math.PI, color: '#cbd5e1', nitro: true },
      { specId: 'gt3_track', x: 382, y: 1.4, z: 24, yaw: -Math.PI / 2, color: '#facc15', nitro: true }, // Emerald Cay Island
      { specId: 'hyper_f1', x: 392, y: 1.4, z: 34, yaw: -Math.PI / 2, color: '#dc2626', nitro: true }, // Emerald Cay Island
      { specId: 'drift_skyline', x: -10, z: -410, yaw: Math.PI, color: '#1e3a8a', nitro: true }, // North Canyon Expressway

      { specId: 'solaris_spyder', x: 146, z: 12, yaw: 0, color: '#e11d48', nitro: true },
      { specId: 'katana_drift', x: 96, z: 108, yaw: -Math.PI / 4, color: '#0284c7', nitro: true },
      { specId: 'apex_s15', x: -168, z: 266, yaw: Math.PI / 2, color: '#7c3aed', nitro: true }, // Bayside Pawn & Arcade
      { specId: 'phantom_v8', x: -214, z: 268, yaw: Math.PI / 2, color: '#ea580c', nitro: true },
      { specId: 'vipera_hyper', x: 32, z: -102, yaw: Math.PI / 2, color: '#f59e0b', nitro: true }, // Dealership front
      { specId: 'cyber_roadster', x: -24, z: -178, yaw: 0, color: '#e2e8f0', nitro: true }, // Electronics plaza
      { specId: 'baja_trophy', x: -272, z: -72, yaw: -Math.PI / 2, color: '#eab308', nitro: true }, // Pinecrest Trailhead
      { specId: 'dune_prowler', x: 164, z: -76, yaw: Math.PI / 2, color: '#65a30d', nitro: true }, // Iron Coast Gym
      { specId: 'sovereign_exec', x: -24, z: 10, yaw: Math.PI / 2, color: '#18181b' }, // Solana Realty
      { specId: 'zephyr_r6', x: 66, z: 26, yaw: Math.PI / 4, color: '#0284c7', nitro: true },
      { specId: 'g_wagon_lux', x: -102, z: 98, yaw: Math.PI / 2, color: '#141418', nitro: true },
      { specId: 'phantom_v8', x: -128, z: 98, yaw: Math.PI / 2, color: '#18181b', nitro: true },
      { specId: 'med_ambulance', x: 10, z: 98, yaw: 0 },
      { specId: 'bay_taxi', x: -20, z: 170, yaw: Math.PI / 2 },
      { specId: 'kodiak_suv', x: 96, z: -124, yaw: Math.PI },
      { specId: 'rancher_4x4', x: -180, z: 104, yaw: 0 },
      { specId: 'cargo_hauler', x: 96, z: 196, yaw: Math.PI / 2 },
      { specId: 'meridian_lx', x: -56, z: -56, yaw: 0, color: '#2563eb' },
      { specId: 'solaris_gt', x: -64, z: -56, yaw: 0, color: '#059669', nitro: true },
      { specId: 'meridian_lx', x: -108, z: -16, yaw: 0, color: '#64748b' },
      { specId: 'compact_hatch', x: 52, z: 32, yaw: 0, color: '#2563eb' },
      { specId: 'coastal_van', x: 112, z: 36, yaw: Math.PI / 2, color: '#f1f5f9' },

      // Paloma Bluff Safehouse Compound (y = 2.2) — Private Garage Cars + Coastal Hangar Plane & Heli
      { specId: 'vipera_hyper', x: 210, y: 2.2, z: -236, yaw: Math.PI, color: '#dc2626', nitro: true },
      { specId: 'baja_trophy', x: 218, y: 2.2, z: -236, yaw: Math.PI, color: '#eab308', nitro: true },
      { specId: 'skyhawk_prop', x: 280, y: 2.2, z: -260, yaw: Math.PI, color: '#f8fafc' },
      { specId: 'patrol_heli', x: 278, y: 2.2, z: -298, yaw: Math.PI, color: '#0f172a' },

      // Solana Intl. Airport Runways
      { specId: 'skyhawk_prop', x: -28, y: 0, z: 345, yaw: Math.PI / 2, color: '#38bdf8' },
      { specId: 'executive_jet', x: 8, y: 0, z: 365, yaw: Math.PI / 2, color: '#e2e8f0' },
      { specId: 'patrol_heli', x: 18, y: 0, z: 315, yaw: 0, color: '#0f172a' },

      // Fort Solana Military Airbase (Restricted Hardware)
      { specId: 'rhino_tank', x: -345, y: 0, z: 268, yaw: Math.PI / 2, isMilitary: true },
      { specId: 'rhino_tank', x: -315, y: 0, z: 222, yaw: Math.PI / 3, isMilitary: true },
      { specId: 'valkyrie_jet', x: -395, y: 0, z: 315, yaw: Math.PI, color: '#334155', isMilitary: true },
      { specId: 'patrol_heli', x: -412, y: 0, z: 212, yaw: Math.PI / 2, color: '#3f4a3c', isMilitary: true },
    ];

    for (const p of parkedShowcase) {
      this.spawnVehicle(p.specId, {
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        parked: true,
        color: p.color,
        underglowHex: p.underglow,
        nitroInstalled: true,
        isMilitary: p.isMilitary,
      });
    }

    // 3. Active AI Traffic across NS and EW avenues (all everyday, scooter, bike & luxury classes)
    const trafficPool = [
      'activa_scooter',
      'meridian_lx',
      'compact_hatch',
      'bay_taxi',
      'kodiak_suv',
      'g_wagon_lux',
      'coastal_van',
      'solaris_gt',
      'drift_skyline',
      'royal_cruiser',
      'apex_s15',
      'phantom_v8',
      'cyber_roadster',
      'rancher_4x4',
      'metro_bus',
      'cargo_hauler',
      'ducati_superbike',
      'zephyr_r6',
      'classic_roadster',
      'solaris_spyder',
      'baja_trophy',
    ];
    const trafficColors = ['#3b82f6', '#ef4444', '#10b981', '#e4e4e7', '#6366f1', '#f97316', '#14b8a6', '#eab308'];

    let idx = 0;
    for (const rx of [-240, -160, -80, 0, 80, 160]) {
      for (const dir of [1, -1] as const) {
        const specId = trafficPool[idx % trafficPool.length];
        const laneOffset = dir === 1 ? -3.4 : 3.4;
        const z = -220 + ((idx * 73) % 420);
        this.spawnVehicle(specId, {
          x: rx + laneOffset,
          z,
          yaw: dir === 1 ? 0 : Math.PI,
          isTraffic: true,
          axis: 'z',
          dir,
          laneCoord: rx + laneOffset,
          color:
            specId === 'bay_taxi' || specId === 'metro_bus' || specId === 'cargo_hauler'
              ? undefined
              : trafficColors[idx % trafficColors.length],
        });
        idx++;
      }
    }

    for (const rz of [-240, -160, -80, 0, 80, 160, 240]) {
      for (const dir of [1, -1] as const) {
        const specId = trafficPool[(idx + 3) % trafficPool.length];
        const laneOffset = dir === 1 ? 3.4 : -3.4;
        const x = -220 + ((idx * 67) % 360);
        this.spawnVehicle(specId, {
          x,
          z: rz + laneOffset,
          yaw: dir === 1 ? Math.PI / 2 : -Math.PI / 2,
          isTraffic: true,
          axis: 'x',
          dir,
          laneCoord: rz + laneOffset,
          color:
            specId === 'bay_taxi' || specId === 'metro_bus' || specId === 'cargo_hauler'
              ? undefined
              : trafficColors[idx % trafficColors.length],
        });
        idx++;
      }
    }
  }

  public spawnVehicle(
    specId: string,
    opts: {
      x: number;
      z: number;
      y?: number;
      yaw?: number;
      parked?: boolean;
      isTraffic?: boolean;
      isPolice?: boolean;
      isMilitary?: boolean;
      isOwned?: boolean;
      ownedUid?: string;
      color?: string;
      axis?: 'x' | 'z';
      dir?: 1 | -1;
      laneCoord?: number;
      engineLevel?: number;
      handlingLevel?: number;
      armorLevel?: number;
      underglowHex?: string | null;
      nitroInstalled?: boolean;
      rimColor?: string;
    }
  ): VehicleInstance {
    const spec = VEHICLE_CATALOG[specId] || VEHICLE_CATALOG.meridian_lx;
    const colorHex = opts.color || '#' + spec.defaultColor.toString(16).padStart(6, '0');
    const rig = createVehicleRig(spec, colorHex, opts.underglowHex, opts.rimColor);
    const y = opts.y ?? 0;
    rig.root.position.set(opts.x, y, opts.z);
    rig.root.rotation.y = opts.yaw ?? 0;
    this.scene.add(rig.root);

    const armorLevel = opts.armorLevel ?? 0;
    const maxHealth = Math.round(spec.maxHealth * (1 + armorLevel * 0.25));

    const inst: VehicleInstance = {
      id: `veh_${this.uidCounter++}`,
      spec,
      rig,
      x: opts.x,
      y,
      z: opts.z,
      yaw: opts.yaw ?? 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      velX: 0,
      velZ: 0,
      vy: 0,
      airborne: false,
      airtime: 0,
      maxJumpHeight: 0,
      lastRampName: null,
      gearDown: true,
      steerAngle: 0,
      health: maxHealth,
      maxHealth,
      isTraffic: Boolean(opts.isTraffic),
      isPolice: Boolean(opts.isPolice || spec.category === 'police'),
      isMilitary: Boolean(opts.isMilitary),
      isOwned: Boolean(opts.isOwned),
      ownedUid: opts.ownedUid,
      colorHex,
      engineLevel: opts.engineLevel ?? 0,
      handlingLevel: opts.handlingLevel ?? 0,
      armorLevel,
      underglowHex: opts.underglowHex || null,
      nitroInstalled: true, // Endless Nitro installed on all Solana Bay vehicles
      rimColor: opts.rimColor || '#e4e4e7',
      nitroCharge: 100,
      isBoosting: false,
      isBraking: false,
      isDrifting: false,
      driftPoints: 0,
      driftMultiplier: 1,
      driftTimer: 0,
      cannonCooldown: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      turnSignal: 0,
      turnCooldown: 0,
      axis: opts.axis ?? 'z',
      dir: opts.dir ?? 1,
      laneCoord: opts.laneCoord ?? opts.x,
      parked: Boolean(opts.parked),
    };
    this.vehicles.push(inst);
    return inst;
  }

  public spawnVehicleNearPlayer(
    specId: string,
    px: number,
    pz: number,
    yaw: number,
    world: WorldManager,
    colorHex?: string
  ): VehicleInstance {
    const spec = VEHICLE_CATALOG[specId] || VEHICLE_CATALOG.solaris_gt;
    const dist = spec.isAircraft ? 12.5 : 6.4;
    const rawX = px + Math.sin(yaw) * dist;
    const rawZ = pz + Math.cos(yaw) * dist;
    const resolved = world.resolveCircleCollision(rawX, 0, rawZ, Math.max(2.2, spec.width * 0.55), null, true);
    const groundY = world.groundHeightAt(resolved.x, resolved.z);

    // Keep total spawned mobile-delivery cars bounded so performance stays high
    const deliveryCars = this.vehicles.filter((v) => v.ownedUid?.startsWith('phone_drop_') && v !== this.playerVehicle);
    if (deliveryCars.length >= 6) {
      this.removeVehicle(deliveryCars[0]);
    }

    return this.spawnVehicle(specId, {
      x: resolved.x,
      y: Math.max(0, groundY),
      z: resolved.z,
      yaw: yaw + Math.PI / 2,
      parked: true,
      ownedUid: `phone_drop_${this.uidCounter}`,
      color: colorHex,
      nitroInstalled: true,
    });
  }

  public summonAircraft(specId: string, x: number, y: number, z: number, yaw: number): VehicleInstance {
    const existing = this.vehicles.find((v) => v.spec.id === specId && !v.isTraffic && !v.isMilitary && v !== this.playerVehicle);
    if (existing) {
      existing.x = x;
      existing.y = y;
      existing.z = z;
      existing.yaw = yaw;
      existing.pitch = 0;
      existing.roll = 0;
      existing.speed = 0;
      existing.vy = 0;
      existing.gearDown = true;
      existing.health = existing.maxHealth;
      existing.parked = true;
      return existing;
    }
    return this.spawnVehicle(specId, { x, y, z, yaw, parked: true, isOwned: true });
  }

  public spawnOrSummonOwnedVehicle(owned: OwnedVehicle, nearX: number, nearZ: number, yaw: number, groundY = 0): VehicleInstance {
    const existing = this.vehicles.find((v) => v.ownedUid === owned.uid);
    const spawnX = nearX + Math.sin(yaw) * 5.2;
    const spawnZ = nearZ + Math.cos(yaw) * 5.2;
    if (existing) {
      existing.x = spawnX;
      existing.z = spawnZ;
      existing.y = groundY;
      existing.yaw = yaw;
      existing.speed = 0;
      existing.velX = 0;
      existing.velZ = 0;
      existing.vy = 0;
      existing.health = existing.maxHealth;
      existing.rig.paintMat.color.set(owned.colorHex);
      existing.colorHex = owned.colorHex;
      existing.engineLevel = owned.engineLevel;
      existing.handlingLevel = owned.handlingLevel;
      existing.armorLevel = owned.armorLevel;
      existing.underglowHex = owned.underglowHex || null;
      existing.nitroInstalled = Boolean(owned.nitroInstalled ?? existing.nitroInstalled);
      if (owned.underglowHex) {
        existing.rig.underglowMat.color.set(owned.underglowHex);
        existing.rig.underglowMesh.visible = true;
      } else {
        existing.rig.underglowMesh.visible = false;
      }
      if (owned.rimColor) {
        existing.rimColor = owned.rimColor;
        existing.rig.rimMat.color.set(owned.rimColor);
      }
      existing.rig.root.position.set(existing.x, existing.y, existing.z);
      existing.rig.root.rotation.y = existing.yaw;
      return existing;
    }
    return this.spawnVehicle(owned.specId, {
      x: spawnX,
      y: groundY,
      z: spawnZ,
      yaw,
      parked: true,
      isOwned: true,
      ownedUid: owned.uid,
      color: owned.colorHex,
      engineLevel: owned.engineLevel,
      handlingLevel: owned.handlingLevel,
      armorLevel: owned.armorLevel,
      underglowHex: owned.underglowHex,
      nitroInstalled: owned.nitroInstalled,
      rimColor: owned.rimColor,
    });
  }

  public removeVehicle(veh: VehicleInstance) {
    const idx = this.vehicles.indexOf(veh);
    if (idx !== -1) {
      this.vehicles.splice(idx, 1);
      this.scene.remove(veh.rig.root);
    }
  }

  public findNearestVehicle(x: number, z: number, maxDist = 5.5): VehicleInstance | null {
    let best: VehicleInstance | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const v of this.vehicles) {
      const dx = v.x - x;
      const dz = v.z - z;
      const dSq = dx * dx + dz * dz;
      const reachBoost = v.spec.isAircraft || v.spec.category === 'tank' ? 4.2 : 0;
      const effectiveMaxSq = (maxDist + reachBoost) * (maxDist + reachBoost);
      if (dSq < Math.min(effectiveMaxSq, bestDistSq + reachBoost * 4)) {
        if (dSq < bestDistSq || best === null) {
          bestDistSq = dSq;
          best = v;
        }
      }
    }
    return best;
  }

  public getNearbyVehicles(
    x: number,
    z: number,
    maxCount = 8
  ): { id: string; specId: string; name: string; category: string; colorHex: string; x: number; z: number; distance: number; isParked: boolean }[] {
    return this.vehicles
      .filter((v) => v !== this.playerVehicle && !v.spec.isAircraft)
      .map((v) => ({
        id: v.id,
        specId: v.spec.id,
        name: v.spec.name,
        category: v.spec.category,
        colorHex: v.colorHex,
        x: v.x,
        z: v.z,
        distance: Math.round(Math.hypot(v.x - x, v.z - z)),
        isParked: v.parked,
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, maxCount);
  }

  public enterVehicle(veh: VehicleInstance) {
    this.playerVehicle = veh;
    veh.isTraffic = false;
    veh.parked = false;
    veh.velX = Math.sin(veh.yaw) * veh.speed;
    veh.velZ = Math.cos(veh.yaw) * veh.speed;
  }

  public toggleLandingGear(): boolean | null {
    if (!this.playerVehicle || !this.playerVehicle.spec.isAircraft) return null;
    this.playerVehicle.gearDown = !this.playerVehicle.gearDown;
    return this.playerVehicle.gearDown;
  }

  public exitVehicle(): { x: number; y: number; z: number } | null {
    if (!this.playerVehicle) return null;
    const v = this.playerVehicle;
    const sideX = Math.cos(v.yaw) * (Math.min(3.0, v.spec.width * 0.45) + 1.25);
    const sideZ = -Math.sin(v.yaw) * (Math.min(3.0, v.spec.width * 0.45) + 1.25);
    const exitPos = { x: v.x + sideX, y: Math.max(0, v.y), z: v.z + sideZ };
    v.parked = true;
    v.isBoosting = false;
    v.isBraking = false;
    v.isDrifting = false;
    v.driftPoints = 0;
    v.driftMultiplier = 1;
    v.pitch = 0;
    v.roll = 0;
    this.playerVehicle = null;
    return exitPos;
  }

  public applyCustomizationToActiveOrNearest(
    opts: {
      colorHex?: string | null;
      repair?: boolean;
      upgrade?: 'engine' | 'handling' | 'armor' | 'nitro';
      underglowHex?: string | null;
      rimColor?: string;
    },
    nearX?: number,
    nearZ?: number
  ): VehicleInstance | null {
    const v =
      this.playerVehicle ||
      (nearX !== undefined && nearZ !== undefined ? this.findNearestVehicle(nearX, nearZ, 28) : null);
    if (!v) return null;
    if (opts.colorHex) {
      v.colorHex = opts.colorHex;
      v.rig.paintMat.color.set(opts.colorHex);
    }
    if (opts.repair) {
      v.health = v.maxHealth;
    }
    if (opts.upgrade === 'engine') v.engineLevel = Math.min(3, v.engineLevel + 1);
    if (opts.upgrade === 'handling') v.handlingLevel = Math.min(3, v.handlingLevel + 1);
    if (opts.upgrade === 'armor') {
      v.armorLevel = Math.min(3, v.armorLevel + 1);
      v.maxHealth = Math.round(v.spec.maxHealth * (1 + v.armorLevel * 0.25));
      v.health = v.maxHealth;
    }
    if (opts.upgrade === 'nitro') {
      v.nitroInstalled = true;
      v.nitroCharge = 100;
    }
    if (opts.underglowHex !== undefined) {
      v.underglowHex = opts.underglowHex;
      if (opts.underglowHex) {
        v.rig.underglowMat.color.set(opts.underglowHex);
        v.rig.underglowMesh.visible = true;
      } else {
        v.rig.underglowMesh.visible = false;
      }
    }
    if (opts.rimColor) {
      v.rimColor = opts.rimColor;
      v.rig.rimMat.color.set(opts.rimColor);
    }
    return v;
  }

  public update(
    dt: number,
    elapsed: number,
    input: InputState,
    world: WorldManager,
    playerPos: THREE.Vector3,
    callbacks: VehicleUpdateCallbacks,
    vfx?: VFXManager,
    physics?: PhysicsWorld
  ) {
    this._lastFpvFlag = Boolean(callbacks.isFpvCamera);
    if (this.playerVehicle) {
      if (this.playerVehicle.cannonCooldown > 0) {
        this.playerVehicle.cannonCooldown = Math.max(0, this.playerVehicle.cannonCooldown - dt);
      }

      if (this.playerVehicle.spec.isAircraft) {
        this.updatePlayerFlight(dt, input, world, callbacks, vfx);
      } else {
        this.updatePlayerDriving(dt, input, world, callbacks, vfx);
      }

      if (physics) {
        const pv = this.playerVehicle;
        physics.updateVehicleKinematics(
          true,
          pv.x,
          pv.y,
          pv.z,
          pv.yaw,
          pv.pitch + pv.bodyPitch,
          pv.roll + pv.bodyRoll,
          pv.spec.width * 0.45,
          pv.spec.height * 0.45,
          pv.spec.length * 0.45
        );
      }
    } else if (physics) {
      physics.updateVehicleKinematics(false, 0, -50, 0, 0, 0, 0);
    }

    if (physics) {
      physics.step(dt);
    }

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === this.playerVehicle) {
        this.syncVehicleVisuals(v, dt, elapsed, true, callbacks.cameraYaw);
        continue;
      }

      if (v.isTraffic && !v.parked) {
        this.updateTrafficVehicle(v, dt, world, playerPos);
      } else {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 3.5, dt);
        v.isBraking = false;
        v.isBoosting = false;
        v.isDrifting = false;
        if (!v.spec.isAircraft && Math.abs(v.speed) > 0.05) {
          v.x += Math.sin(v.yaw) * v.speed * dt;
          v.z += Math.cos(v.yaw) * v.speed * dt;
          v.y = world.groundHeightAt(v.x, v.z);
        }
      }

      this.syncVehicleVisuals(v, dt, elapsed, false);
    }
  }

  private updatePlayerFlight(
    dt: number,
    input: InputState,
    world: WorldManager,
    callbacks: VehicleUpdateCallbacks,
    vfx?: VFXManager
  ) {
    const v = this.playerVehicle!;
    const kind = v.spec.aircraftKind || 'prop';
    const isHeli = kind === 'heli';
    const isJet = kind === 'jet';

    // Endless Afterburner / Turbo Flight Boost (never drains!)
    const wantsAfterburner = input.sprint && input.forward;
    v.isBoosting = wantsAfterburner;
    v.nitroInstalled = true;
    v.nitroCharge = 100;

    const groundY = world.groundHeightAt(v.x, v.z);
    const altAboveGround = v.y - groundY;

    if (isHeli) {
      // Helicopter: Space ascends, C (input.crouch) descends, W/S forward/reverse, A/D yaw
      const climbInput = (input.jump ? 1 : 0) - (input.crouch ? 1 : 0);
      const targetVy = climbInput > 0 ? 15 : climbInput < 0 ? -12 : 0;
      v.vy = THREE.MathUtils.damp(v.vy, targetVy, climbInput === 0 ? 4.2 : 3.0, dt);

      const throttleInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      const maxSpd = v.spec.topSpeed * (input.sprint ? 1.25 : 1.0);
      if (throttleInput > 0) v.speed += v.spec.accel * 1.4 * dt;
      else if (throttleInput < 0) v.speed -= v.spec.accel * 1.1 * dt;
      else v.speed = THREE.MathUtils.damp(v.speed, 0, 1.4, dt);
      v.speed = THREE.MathUtils.clamp(v.speed, -14, maxSpd);

      const yawInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      v.yaw += yawInput * v.spec.handling * dt;

      // Tilt helicopter nose forward with speed and bank on turn
      const targetPitch = -throttleInput * 0.22;
      const targetRoll = yawInput * 0.28;
      v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 5.5, dt);
      v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 5.5, dt);

      v.x += Math.sin(v.yaw) * v.speed * dt;
      v.z += Math.cos(v.yaw) * v.speed * dt;
      v.y += v.vy * dt;
    } else {
      // Fixed-Wing Prop Plane or Stealth Jet
      const stall = v.spec.stallSpeed ?? 18;
      const topSpd = v.spec.topSpeed * (wantsAfterburner ? 1.38 : 1.0);
      const accel = v.spec.accel * (wantsAfterburner ? 1.8 : 1.0);

      if (input.forward) {
        v.speed += accel * dt;
      } else if (input.backward) {
        v.speed -= v.spec.brake * dt;
      } else {
        v.speed = THREE.MathUtils.damp(v.speed, altAboveGround > 2 ? Math.max(stall * 0.9, v.speed * 0.99) : 0, 0.45, dt);
      }
      v.speed = THREE.MathUtils.clamp(v.speed, -6, topSpd);

      const bankInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      const pitchInput = (input.jump ? 1 : 0) - (input.crouch ? 1 : 0);

      if (altAboveGround <= 0.35 && pitchInput <= 0) {
        // Taxiing / Runway roll
        const turnFactor = Math.min(1, Math.abs(v.speed) / 8);
        v.yaw += bankInput * 1.45 * turnFactor * dt;
        v.roll = THREE.MathUtils.damp(v.roll, 0, 6, dt);
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 6, dt);
      } else {
        // Full 3D Flight
        const rollRate = v.spec.rollRate ?? 1.7;
        const targetRoll = bankInput * 0.68;
        v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 4.5, dt);
        v.yaw += (bankInput * 0.85 + Math.sin(v.roll) * 0.65) * rollRate * 0.58 * dt;

        const targetPitch = pitchInput * 0.56;
        v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 4.2, dt);
      }

      // Aerodynamic lift vs gravity
      const cosPitch = Math.cos(v.pitch);
      const sinPitch = Math.sin(v.pitch);
      v.x += Math.sin(v.yaw) * cosPitch * v.speed * dt;
      v.z += Math.cos(v.yaw) * cosPitch * v.speed * dt;

      const liftRatio = Math.min(1.35, v.speed / Math.max(1, stall));
      if (altAboveGround > 0.25 || (v.speed >= stall && pitchInput > 0)) {
        const climbVel = sinPitch * v.speed * (v.spec.liftFactor ?? 1.15);
        const stallGravity = liftRatio < 0.78 ? -(1 - liftRatio) * 14 : 0;
        v.vy = THREE.MathUtils.damp(v.vy, climbVel + stallGravity, 5.5, dt);
        v.y += v.vy * dt;
      } else {
        v.vy = 0;
      }
    }

    // Atmospheric wind-gust turbulence at altitude
    if (v.y > groundY + 12) {
      const gustTime = performance.now() * 0.001;
      const gustX = Math.sin(gustTime * 0.75 + v.z * 0.01) * 1.4;
      const gustY = Math.cos(gustTime * 1.15 + v.x * 0.01) * 0.55;
      v.x += gustX * dt;
      v.y += gustY * dt;
    }

    // Airspace ceiling & safe ground contact / water splashdown physics
    v.y = Math.min(340, v.y);
    const newGroundY = world.groundHeightAt(v.x, v.z);
    const waterSurfaceY = world.getWaterSurfaceHeightAt(v.x, v.z);
    const minSurfaceY = Math.max(newGroundY, waterSurfaceY + 0.15);

    if (v.y <= minSurfaceY) {
      const overWater = newGroundY < waterSurfaceY - 0.1;
      if (overWater && vfx && Math.abs(v.speed) > 4) {
        vfx.spawnWaterSplash(v.x, waterSurfaceY + 0.08, v.z);
      }
      if (v.vy < -14 && !v.gearDown && !overWater) {
        const impact = Math.abs(v.vy);
        v.health = Math.max(15, v.health - impact * 2.1);
        v.vy = 6.5;
        v.y = minSurfaceY + 0.4;
        callbacks.onHighImpactCollision(impact, false, v.x, v.y, v.z);
      } else {
        v.y = minSurfaceY;
        v.vy = Math.max(0, v.vy);
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 8, dt);
        v.roll = THREE.MathUtils.damp(v.roll, 0, 8, dt);
      }
    }

    v.airborne = v.y > minSurfaceY + 1.2;

    // Collisions against tall buildings only when low enough to hit them
    const resolved = world.resolveCircleCollision(v.x, v.y, v.z, Math.max(2.2, v.spec.width * 0.32), null, true);
    if (resolved.collided && Math.abs(v.speed) > 8) {
      const impact = Math.abs(v.speed);
      v.health = Math.max(15, v.health - impact * 0.8);
      v.speed *= 0.35;
      callbacks.onHighImpactCollision(impact, false, resolved.x, v.y, resolved.z);
    }
    v.x = resolved.x;
    v.z = resolved.z;

    // Afterburner jet exhaust VFX
    if (vfx && isJet && (v.isBoosting || v.speed > 26)) {
      this.vfxAccum += dt;
      if (this.vfxAccum >= 0.035) {
        this.vfxAccum = 0;
        const bx = -Math.sin(v.yaw) * Math.cos(v.pitch);
        const by = -Math.sin(v.pitch);
        const bz = -Math.cos(v.yaw) * Math.cos(v.pitch);
        const rx = Math.cos(v.yaw);
        const rz = -Math.sin(v.yaw);
        const exDist = v.spec.length * 0.52;
        vfx.spawnAfterburner(v.x + bx * exDist - rx * 0.42, v.y + 0.8 + by * exDist, v.z + bz * exDist - rz * 0.42, bx, by, bz);
        vfx.spawnAfterburner(v.x + bx * exDist + rx * 0.42, v.y + 0.8 + by * exDist, v.z + bz * exDist + rz * 0.42, bx, by, bz);
      }
    }
  }

  private updatePlayerDriving(
    dt: number,
    input: InputState,
    world: WorldManager,
    callbacks: VehicleUpdateCallbacks,
    vfx?: VFXManager
  ) {
    const v = this.playerVehicle!;
    const engineMult = 1 + v.engineLevel * 0.14;
    const handlingMult = 1 + v.handlingLevel * 0.12;

    // ENDLESS NITRO Turbo Boost on Shift (infinite charge, works on all cars, bikes & Activa scooter!)
    const wantsNitro = input.sprint && input.forward;
    v.nitroInstalled = true;
    v.nitroCharge = 100;
    v.isBoosting = wantsNitro;

    const nitroMult = wantsNitro ? 1.46 : 1.0;
    const topSpeed = v.spec.topSpeed * engineMult * nitroMult;
    const accel = v.spec.accel * engineMult * (wantsNitro ? 1.98 : 1.0);
    const brake = v.spec.brake;
    const maxReverse = -topSpeed * 0.35;

    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    const rx = Math.cos(v.yaw);
    const rz = -Math.sin(v.yaw);

    // Decompose current world velocity into forward & lateral components for true Drift Physics!
    let vForward = v.velX * fx + v.velZ * fz;
    let vLateral = v.velX * rx + v.velZ * rz;

    let accelSignal = 0;
    v.isBraking = false;

    if (!v.airborne) {
      if (input.forward) {
        vForward += accel * dt;
        accelSignal = wantsNitro ? 1.6 : 1.0;
      } else if (input.backward) {
        if (vForward > 1.2) {
          vForward -= brake * dt;
          v.isBraking = true;
          accelSignal = -1.4;
        } else {
          vForward -= accel * 0.65 * dt;
          accelSignal = -0.5;
        }
      } else {
        vForward = THREE.MathUtils.damp(vForward, 0, 1.35, dt);
      }
    }

    const handbraking = input.jump && !v.airborne;
    if (handbraking) {
      vForward = THREE.MathUtils.damp(vForward, 0, 1.65, dt);
      v.isBraking = true;
      accelSignal = -0.8;
    }

    vForward = THREE.MathUtils.clamp(vForward, maxReverse, topSpeed);

    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const targetSteer = steerInput * (handbraking ? 0.78 : 0.56);
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 11, dt);

    const speedFactor = Math.min(1, Math.abs(vForward) / 4.0);
    const highSpeedDamp = 1 / (1 + Math.abs(vForward) * 0.018);
    const turnDir = vForward >= 0 ? 1 : -1;
    const driftTurnBoost = handbraking && Math.abs(vForward) > 8 ? 1.52 : 1.0;

    if (!v.airborne) {
      v.yaw += v.steerAngle * v.spec.handling * handlingMult * speedFactor * highSpeedDamp * driftTurnBoost * turnDir * dt;
    }

    // Recompute heading basis after yaw turn, then apply lateral tire grip!
    const nfx = Math.sin(v.yaw);
    const nfz = Math.cos(v.yaw);
    const nrx = Math.cos(v.yaw);
    const nrz = -Math.sin(v.yaw);

    // Slip angle kick when steering or handbraking
    const onLooseSurface = v.x < -252 || v.x > 168;
    const baseGrip = (v.spec.driftGrip ?? 0.82) * (onLooseSurface ? 0.72 : 1.0);
    const lateralDamping = handbraking ? 1.65 : THREE.MathUtils.lerp(2.8, 9.2, baseGrip);
    if (!v.airborne) {
      vLateral -= steerInput * vForward * (handbraking ? 0.42 : 0.16) * dt * 3.8;
      vLateral = THREE.MathUtils.damp(vLateral, 0, lateralDamping, dt);
    }

    v.velX = nfx * vForward + nrx * vLateral;
    v.velZ = nfz * vForward + nrz * vLateral;
    v.speed = vForward;

    // Drift Combo Scoring
    const activelyDrifting =
      !v.airborne && Math.abs(vForward) > 10 && (Math.abs(vLateral) > 2.9 || (handbraking && Math.abs(steerInput) > 0.2));
    v.isDrifting = activelyDrifting;
    if (activelyDrifting) {
      v.driftTimer = 1.45;
      const gain = (Math.abs(vLateral) * 28 + Math.abs(vForward) * 4.5) * dt;
      v.driftPoints += Math.round(gain * v.driftMultiplier);
      v.driftMultiplier = Math.min(5, Math.max(1, 1 + Math.floor(v.driftPoints / 450)));
    } else if (v.driftTimer > 0) {
      v.driftTimer -= dt;
      if (v.driftTimer <= 0 && v.driftPoints > 0) {
        if (v.driftPoints >= 140 && callbacks.onDriftBank) {
          const bonus = Math.min(1200, Math.round(v.driftPoints * 0.15));
          callbacks.onDriftBank(v.driftPoints, bonus);
        }
        v.driftPoints = 0;
        v.driftMultiplier = 1;
      }
    }

    // Dynamic Suspension Body Pitch, Roll & Authentic Bike/Scooter Wheelies under Endless Nitro!
    const isTwoWheeler = v.spec.category === 'motorcycle';
    const wheeliePitch =
      isTwoWheeler && !v.airborne && wantsNitro && vForward > 4
        ? -0.34
        : isTwoWheeler && !v.airborne && accelSignal > 0.6 && vForward > 3 && vForward < 18
        ? -0.16
        : -accelSignal * (isTwoWheeler ? 0.09 : 0.052);
    const rollSign = isTwoWheeler ? -1 : 1;
    const rollMag = isTwoWheeler ? 0.46 : 0.095;
    const targetRoll = steerInput * speedFactor * rollMag * rollSign * (handbraking ? 1.45 : 1);
    v.bodyPitch = THREE.MathUtils.damp(v.bodyPitch, wheeliePitch, isTwoWheeler ? 7.5 : 9, dt);
    v.bodyRoll = THREE.MathUtils.damp(v.bodyRoll, targetRoll, 9, dt);

    // Check water surface & buoyancy state
    const groundYNow = world.groundHeightAt(v.x, v.z);
    const waterYNow = world.getWaterSurfaceHeightAt(v.x, v.z);
    const inWater = groundYNow < waterYNow - 0.14 && v.y <= waterYNow + 0.3;

    // VFX: Drift Smoke, Sand/Dirt Dust, Water Splash Wakes & Endless Nitro Flames
    if (vfx) {
      this.vfxAccum += dt;
      if (this.vfxAccum >= 0.038) {
        this.vfxAccum = 0;
        if (inWater && Math.abs(v.speed) > 1.8) {
          const halfW = v.spec.width * 0.55;
          vfx.spawnWaterSplash(v.x - nrx * halfW, waterYNow + 0.06, v.z - nrz * halfW);
          vfx.spawnWaterSplash(v.x + nrx * halfW, waterYNow + 0.06, v.z + nrz * halfW);
        } else if (v.isDrifting) {
          const rearZ = -v.spec.length * 0.34;
          const halfW = v.spec.width * 0.44;
          vfx.spawnDriftSmoke(v.x + nfx * rearZ - nrx * halfW, v.y, v.z + nfz * rearZ - nrz * halfW, 1.05);
          vfx.spawnDriftSmoke(v.x + nfx * rearZ + nrx * halfW, v.y, v.z + nfz * rearZ + nrz * halfW, 1.05);
        } else if (onLooseSurface && Math.abs(v.speed) > 9 && !v.airborne) {
          vfx.spawnSandDust(v.x - nfx * v.spec.length * 0.35, v.y, v.z - nfz * v.spec.length * 0.35);
        }
        if (v.isBoosting) {
          const exZ = -v.spec.length * 0.52;
          const exW = isTwoWheeler ? 0.12 : v.spec.width * 0.25;
          vfx.spawnNitroFlame(v.x + nfx * exZ - nrx * exW, v.y + 0.18, v.z + nfz * exZ - nrz * exW, -nfx, -nfz);
          if (!isTwoWheeler) {
            vfx.spawnNitroFlame(v.x + nfx * exZ + nrx * exW, v.y + 0.18, v.z + nfz * exZ + nrz * exW, -nfx, -nfz);
          }
        }
      }
    }

    // Move & resolve world collision
    const nextX = v.x + v.velX * dt;
    const nextZ = v.z + v.velZ * dt;
    const radius = Math.max(v.spec.width, v.spec.length) * 0.38;
    const resolved = world.resolveCircleCollision(nextX, v.y, nextZ, radius, null);

    if (resolved.collided && Math.hypot(v.velX, v.velZ) > 5.5) {
      const impact = Math.hypot(v.velX, v.velZ);
      const dmgMult = v.spec.category === 'tank' ? 0.15 : 0.65;
      v.health = Math.max(10, v.health - impact * dmgMult);
      v.velX *= -0.25;
      v.velZ *= -0.25;
      v.speed *= -0.25;
      callbacks.onHighImpactCollision(impact, false, resolved.x, v.y, resolved.z);
    }

    v.x = resolved.x;
    v.z = resolved.z;

    // 3D Stunt Ramp Launch, Mid-Air Aerodynamics & Buoyant Ocean Water Physics!
    const rampName = world.checkStuntRamp(v.x, v.z);
    if (rampName && Math.abs(vForward) > 13 && !v.airborne) {
      const nitroLaunch = wantsNitro ? 1.24 : 1.0;
      v.vy = Math.max(v.vy, Math.min(22, Math.abs(vForward) * 0.45 * nitroLaunch));
      v.lastRampName = rampName;
    }

    const groundY = world.groundHeightAt(v.x, v.z);
    const waterY = world.getWaterSurfaceHeightAt(v.x, v.z);
    const waterFloatY = waterY - 0.24;
    const supportY = groundY < waterY - 0.14 ? Math.max(groundY, waterFloatY) : groundY;
    const isFloatingOnWater = groundY < waterY - 0.14 && v.y <= waterY + 0.28 && v.vy <= 1.5;

    if (isFloatingOnWater) {
      // Real buoyant water physics: bobbing spring + wave slope pitch/roll + hydro drag + amphibious propulsion
      const prevAirborne = v.airborne;
      v.airborne = false;
      v.airtime = 0;
      v.maxJumpHeight = 0;
      v.lastRampName = null;

      if (prevAirborne && vfx) {
        vfx.spawnWaterSplash(v.x, waterY + 0.12, v.z);
        vfx.spawnWaterSplash(v.x + 0.8, waterY + 0.12, v.z - 0.8);
      }

      const depthError = waterFloatY - v.y;
      v.vy += depthError * 24 * dt;
      v.vy = THREE.MathUtils.damp(v.vy, 0, 4.5, dt);
      v.y += v.vy * dt;

      // Hydrodynamic drag & water steering propulsion
      v.velX = THREE.MathUtils.damp(v.velX, 0, 1.45, dt);
      v.velZ = THREE.MathUtils.damp(v.velZ, 0, 1.45, dt);
      if (input.forward) {
        const hydroBoost = wantsNitro ? 24 : 12.5;
        v.velX += nfx * hydroBoost * dt;
        v.velZ += nfz * hydroBoost * dt;
      } else if (input.backward) {
        v.velX -= nfx * 7.5 * dt;
        v.velZ -= nfz * 7.5 * dt;
      }
      v.yaw += steerInput * 1.45 * dt;
      v.speed = v.velX * nfx + v.velZ * nfz;

      // Wave-slope pitch & roll so vehicle rides swells convincingly
      const wFront = world.getWaterSurfaceHeightAt(v.x + nfx * 2.0, v.z + nfz * 2.0);
      const wBack = world.getWaterSurfaceHeightAt(v.x - nfx * 2.0, v.z - nfz * 2.0);
      const wLeft = world.getWaterSurfaceHeightAt(v.x + nrx * 1.4, v.z + nrz * 1.4);
      const wRight = world.getWaterSurfaceHeightAt(v.x - nrx * 1.4, v.z - nrz * 1.4);
      v.pitch = THREE.MathUtils.damp(v.pitch, THREE.MathUtils.clamp((wBack - wFront) * 0.25, -0.3, 0.3), 7, dt);
      v.roll = THREE.MathUtils.damp(v.roll, THREE.MathUtils.clamp((wRight - wLeft) * 0.28, -0.32, 0.32), 7, dt);
    } else if (v.y > supportY + 0.18 || v.vy > 0.2) {
      // Mid-Air Aerodynamic Physics + Pitch/Roll Trim + Endless Nitro Air Thrust!
      v.airborne = true;
      v.airtime += dt;
      v.maxJumpHeight = Math.max(v.maxJumpHeight, v.y - supportY);
      v.vy -= 19.6 * dt;
      v.y += v.vy * dt;

      // Aerodynamic air drag
      v.velX *= 1 - 0.14 * dt;
      v.velZ *= 1 - 0.14 * dt;

      // Mid-air Endless Nitro thruster + glide lift
      if (wantsNitro) {
        v.velX += nfx * 11.5 * dt;
        v.velZ += nfz * 11.5 * dt;
        v.vy += 4.2 * dt;
      }

      // Mid-air pilot pitch & roll control (W/S pitches, A/D banks)
      const airPitchCmd = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      const targetAirPitch = THREE.MathUtils.clamp(-v.vy * 0.024 + airPitchCmd * 0.24, -0.52, 0.52);
      v.pitch = THREE.MathUtils.damp(v.pitch, targetAirPitch, 4.5, dt);
      v.roll = THREE.MathUtils.damp(v.roll, steerInput * 0.36, 4.5, dt);
    } else if (v.y <= groundY) {
      if (v.airborne && v.airtime > 0.5 && v.lastRampName && callbacks.onStuntLanded) {
        const cashBonus = Math.min(1800, Math.round(v.airtime * 340 + v.maxJumpHeight * 38));
        callbacks.onStuntLanded(v.lastRampName, v.airtime, cashBonus);
      }
      if (v.airborne && v.airtime > 0.38) {
        // Tactile suspension landing impact compression
        v.bodyPitch = Math.min(0.24, v.bodyPitch + 0.14);
        if (vfx) vfx.spawnCollisionSparks(v.x, groundY, v.z, 7);
      }
      v.y = groundY;
      v.vy = 0;
      v.airborne = false;
      v.airtime = 0;
      v.maxJumpHeight = 0;
      v.lastRampName = null;
      // Align vehicle pitch & roll smoothly to terrain slopes
      const gFront = world.groundHeightAt(v.x + nfx * 1.6, v.z + nfz * 1.6);
      const gBack = world.groundHeightAt(v.x - nfx * 1.6, v.z - nfz * 1.6);
      const gLeft = world.groundHeightAt(v.x + nrx * 1.2, v.z + nrz * 1.2);
      const gRight = world.groundHeightAt(v.x - nrx * 1.2, v.z - nrz * 1.2);
      const slopePitch = Math.atan2(gBack - gFront, 3.2);
      const slopeRoll = Math.atan2(gLeft - gRight, 2.4);
      v.pitch = THREE.MathUtils.damp(v.pitch, THREE.MathUtils.clamp(slopePitch, -0.45, 0.45), 10, dt);
      v.roll = THREE.MathUtils.damp(v.roll, THREE.MathUtils.clamp(slopeRoll, -0.32, 0.32), 10, dt);
    }

    // Vehicle-to-vehicle collisions
    for (let i = 0; i < this.vehicles.length; i++) {
      const other = this.vehicles[i];
      if (other === v || other.y > v.y + 3) continue;
      const dx = v.x - other.x;
      const dz = v.z - other.z;
      const minDist = (v.spec.width + other.spec.width) * 0.72;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;
        const tankOverride = v.spec.category === 'tank';
        v.x += nx * overlap * (tankOverride ? 0.15 : 0.55);
        v.z += nz * overlap * (tankOverride ? 0.15 : 0.55);
        other.x -= nx * overlap * (tankOverride ? 0.85 : 0.45);
        other.z -= nz * overlap * (tankOverride ? 0.85 : 0.45);

        const impact = Math.abs(v.speed);
        if (impact > 4.5) {
          v.health = Math.max(10, v.health - impact * (tankOverride ? 0.1 : 0.55));
          other.health = Math.max(10, other.health - impact * (tankOverride ? 2.2 : 0.9));
          if (!tankOverride) {
            v.velX *= 0.55;
            v.velZ *= 0.55;
            v.speed *= 0.55;
          }
          callbacks.onHighImpactCollision(impact, true, (v.x + other.x) * 0.5, v.y, (v.z + other.z) * 0.5);
        }
      }
    }
  }

  private updateTrafficVehicle(
    v: VehicleInstance,
    dt: number,
    world: WorldManager,
    playerPos: THREE.Vector3
  ) {
    const cruiseSpeed =
      v.spec.category === 'bus' || v.spec.category === 'truck' || v.spec.category === 'van' ? 8.8 : 12.5;
    let shouldStop = false;
    if (v.turnCooldown > 0) v.turnCooldown -= dt;

    const aheadX = v.x + Math.sin(v.yaw) * 11.5;
    const aheadZ = v.z + Math.cos(v.yaw) * 11.5;

    // 1. Obey live intersection traffic signals
    if (v.axis === 'z' && !world.nsGreen) {
      for (const rz of ROAD_Z) {
        if (Math.abs(rz) <= 160 && Math.abs(aheadZ - rz) < 5.5 && Math.abs(v.z - rz) > 6) {
          shouldStop = true;
          break;
        }
      }
    } else if (v.axis === 'x' && world.nsGreen) {
      for (const rx of ROAD_X) {
        if (Math.abs(rx) <= 160 && Math.abs(aheadX - rx) < 5.5 && Math.abs(v.x - rx) > 6) {
          shouldStop = true;
          break;
        }
      }
    }

    // 2. React to player & obstacles ahead
    const pDx = playerPos.x - aheadX;
    const pDz = playerPos.z - aheadZ;
    if (pDx * pDx + pDz * pDz < 48 && playerPos.y < 4) shouldStop = true;

    // 3. Maintain safe following distance behind other vehicles
    if (!shouldStop) {
      for (let j = 0; j < this.vehicles.length; j++) {
        const o = this.vehicles[j];
        if (o === v) continue;
        const dx = o.x - aheadX;
        const dz = o.z - aheadZ;
        if (dx * dx + dz * dz < 48) {
          shouldStop = true;
          break;
        }
      }
    }

    // 4. Intelligent intersection turns (with blinking turn signal!)
    if (!shouldStop && v.turnCooldown <= 0 && v.spec.category !== 'bus') {
      if (v.axis === 'z') {
        for (const rz of [-160, -80, 0, 80, 160]) {
          if (Math.abs(v.z - rz) < 2.2) {
            const canTurnLeft = v.x < 120;
            const canTurnRight = v.x > -200;
            if ((canTurnLeft || canTurnRight) && Math.random() < 0.24) {
              const nextDir: 1 | -1 = Math.random() < 0.5 && canTurnLeft ? 1 : -1;
              v.axis = 'x';
              v.dir = nextDir;
              v.laneCoord = rz + (nextDir === 1 ? 3.4 : -3.4);
              v.turnSignal = nextDir === v.dir ? 1 : -1;
              v.turnCooldown = 6.5;
              break;
            } else {
              v.turnCooldown = 2.8;
            }
          }
        }
      } else {
        for (const rx of [-160, -80, 0, 80]) {
          if (Math.abs(v.x - rx) < 2.2) {
            if (Math.random() < 0.24) {
              const nextDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
              v.axis = 'z';
              v.dir = nextDir;
              v.laneCoord = rx + (nextDir === 1 ? -3.4 : 3.4);
              v.turnSignal = nextDir === 1 ? -1 : 1;
              v.turnCooldown = 6.5;
              break;
            } else {
              v.turnCooldown = 2.8;
            }
          }
        }
      }
    }
    if (v.turnCooldown < 4.2) v.turnSignal = 0;

    v.isBraking = shouldStop && v.speed > 0.4;
    const targetSpd = shouldStop ? 0 : cruiseSpeed;
    v.speed = THREE.MathUtils.damp(v.speed, targetSpd, shouldStop ? 6.2 : 2.6, dt);

    const targetYaw =
      v.axis === 'z' ? (v.dir === 1 ? 0 : Math.PI) : v.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    let yawDiff = ((targetYaw - v.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    v.yaw += yawDiff * (1 - Math.exp(-5.5 * dt));

    if (v.axis === 'z') {
      v.z += v.dir * v.speed * dt;
      v.x = THREE.MathUtils.damp(v.x, v.laneCoord, 4.2, dt);
      if (v.z > 248) v.z = -248;
      if (v.z < -248) v.z = 248;
    } else {
      v.x += v.dir * v.speed * dt;
      v.z = THREE.MathUtils.damp(v.z, v.laneCoord, 4.2, dt);
      if (v.x > 164) v.x = -244;
      if (v.x < -244) v.x = 164;
    }
    v.y = 0;
  }

  private syncVehicleVisuals(
    v: VehicleInstance,
    dt: number,
    elapsed: number,
    isPlayer: boolean,
    cameraYaw?: number
  ) {
    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.order = 'YXZ';
    v.rig.root.rotation.y = v.yaw;
    v.rig.root.rotation.x = v.pitch;
    v.rig.root.rotation.z = v.roll;

    // Suspension chassis pitch & roll
    v.rig.chassisPivot.rotation.x = isPlayer && !v.spec.isAircraft ? v.bodyPitch : v.isBraking ? 0.025 : 0;
    v.rig.chassisPivot.rotation.z = isPlayer && !v.spec.isAircraft ? v.bodyRoll : 0;

    // Dynamic Brake Lights, Reverse Lights & Functional Amber Turn Indicators
    v.rig.taillightMat.emissiveIntensity = v.isBraking ? 2.8 : 0.65;
    v.rig.reverseLightMat.emissiveIntensity = v.speed < -0.5 ? 2.2 : 0;

    const blinkOn = Math.sin(elapsed * 9.5) > 0;
    const playerTurn = isPlayer && Math.abs(v.speed) > 1.5 ? (v.steerAngle > 0.24 ? 1 : v.steerAngle < -0.24 ? -1 : 0) : 0;
    const activeTurn = isPlayer ? playerTurn : v.turnSignal;
    v.rig.leftTurnMat.emissiveIntensity = activeTurn === 1 && blinkOn ? 2.4 : 0;
    v.rig.rightTurnMat.emissiveIntensity = activeTurn === -1 && blinkOn ? 2.4 : 0;

    // Spin wheels proportionally to linear speed
    const wheelSpin = v.speed * dt * 2.6;
    for (let i = 0; i < v.rig.wheels.length; i++) {
      v.rig.wheels[i].rotation.x += wheelSpin;
    }
    for (let i = 0; i < v.rig.frontWheelPivots.length; i++) {
      v.rig.frontWheelPivots[i].rotation.y = isPlayer ? v.steerAngle : v.turnSignal * 0.24;
    }

    // FPV Interior Cockpit visibility, steering wheel rotation & speedometer needle
    if (v.rig.cockpitGroup) {
      const showCockpit = Boolean(isPlayer && this._lastFpvFlag);
      v.rig.cockpitGroup.visible = showCockpit;
      if (v.rig.exteriorRoofGroup) {
        v.rig.exteriorRoofGroup.visible = !showCockpit;
      }
      if (showCockpit) {
        if (v.rig.steeringWheelMesh) {
          v.rig.steeringWheelMesh.rotation.z = -v.steerAngle * 2.6;
        }
        if (v.rig.speedNeedleMesh) {
          const speedNorm = Math.min(1, Math.abs(v.speed) / Math.max(12, v.spec.topSpeed));
          v.rig.speedNeedleMesh.rotation.z = 1.9 - speedNorm * 3.8;
        }
      }
    }

    // Tank rotating turret follows camera look direction when driven
    if (v.rig.turretPivot && isPlayer && cameraYaw !== undefined) {
      const targetTurretYaw = cameraYaw + Math.PI - v.yaw;
      v.rig.turretPivot.rotation.y = targetTurretYaw;
    }

    // Propellers, Helicopter Rotors, Retractable Landing Gear & Jet Afterburner glow
    if (v.rig.propellerMesh) {
      const propSpin = isPlayer ? 10 + Math.abs(v.speed) * 0.75 : 0.5;
      v.rig.propellerMesh.rotation.z += propSpin * dt;
    }
    if (v.rig.rotorMain) {
      const rotorSpin = isPlayer ? 24 : 0.2;
      v.rig.rotorMain.rotation.y += rotorSpin * dt;
    }
    if (v.rig.rotorTail) {
      const rotorSpin = isPlayer ? 28 : 0.2;
      v.rig.rotorTail.rotation.x += rotorSpin * dt;
    }
    if (v.rig.gearGroup) {
      v.rig.gearGroup.visible = v.gearDown;
    }
    if (v.rig.afterburnerMat) {
      v.rig.afterburnerMat.emissiveIntensity = isPlayer ? (v.isBoosting ? 3.5 : v.speed > 18 ? 1.8 : 0.5) : 0.35;
    }

    // Smoke damage indicator when health < 45%
    const damaged = v.health < v.maxHealth * 0.45;
    v.rig.smokeGroup.visible = damaged;
    if (damaged) {
      v.rig.smokeGroup.rotation.y = elapsed * 2.5;
    }

    // Police/Ambulance siren lightbar strobe
    if (v.rig.sirenRedMat && v.rig.sirenBlueMat) {
      const flash = Math.sin(elapsed * 14) > 0;
      const active = v.isPolice || v.spec.category === 'ambulance';
      v.rig.sirenRedMat.emissiveIntensity = active ? (flash ? 2.8 : 0.2) : 0.2;
      v.rig.sirenBlueMat.emissiveIntensity = active ? (flash ? 0.2 : 2.8) : 0.2;
    }
  }
}
