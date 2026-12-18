import * as THREE from 'three';
import { VehicleRig, createVehicleRig } from './models';
import { OwnedVehicle, VEHICLE_CATALOG, VehicleSpec } from './types';
import { ROAD_X, ROAD_Z, WATER_LEVEL, WorldManager } from './WorldManager';
import { InputState } from './PlayerController';
import { VFXManager } from './VFXManager';
import { PhysicsWorld } from './PhysicsWorld';
import { LeonidaWorldExpansion } from './LeonidaWorldExpansion';
import { KeralaRegion } from './KeralaRegion';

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
  driftAngleDeg: number;
  driftRank: string;
  driftBoostCharge: number; // 0..100
  driftExitBoostTimer: number;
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
  // Interactive Vehicle Systems: Fuel, Opening Doors & Rear Trunk Storage
  fuel: number; // 0..100
  doorsOpen: boolean;
  doorAngle: number;
  trunkOpen: boolean;
  trunkAngle: number;
  doorPivotL?: THREE.Group;
  doorPivotR?: THREE.Group;
  trunkPivot?: THREE.Group;
  trunkWeapons: import('./types').WeaponId[];
  trunkLoot: number;
  honkCooldown: number;
  destroyedStockReported: boolean;
  chauffeurActive: boolean;
  duckingInCar: boolean;
  engineRunning: boolean;
  airboatFan?: THREE.Object3D;
  ksrtcShuttle?: boolean;
}

export interface VehicleUpdateCallbacks {
  cameraYaw?: number;
  isFpvCamera?: boolean;
  chauffeurTarget?: { x: number; z: number } | null;
  windForce?: { wx: number; wz: number };
  onHighImpactCollision: (impactSpeed: number, hitVehicle: boolean, x: number, y: number, z: number) => void;
  onDriftBank?: (points: number, cashBonus: number) => void;
  onDriftExitBoost?: () => void;
  onStuntLanded?: (rampName: string, airtime: number, cashBonus: number) => void;
  onTrafficHonk?: (x: number, z: number) => void;
  onRivalVehicleHit?: (category: VehicleSpec['category'], destroyed: boolean) => void;
  onDoorSweep?: (cx: number, cz: number, vx: number, vz: number) => void;
  onChauffeurArrived?: () => void;
}

export class VehicleManager {
  public readonly vehicles: VehicleInstance[] = [];
  public playerVehicle: VehicleInstance | null = null;

  private scene: THREE.Scene;
  private uidCounter = 1;
  private vfxAccum = 0;
  private _lastFpvFlag = false;
  private _cullSphere = new THREE.Sphere(new THREE.Vector3(), 8);
  private _activeCallbacks?: VehicleUpdateCallbacks;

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
      // Sheru Bhai VIP Rolls-Royce Phantoms (with uniformed chauffeur) at Boardwalk, Burj Khalifa & Fort Kochi, Kerala!
      { specId: 'rolls_royce_phantom', x: 78, z: 12, yaw: 0, color: '#0f172a', nitro: true },
      { specId: 'rolls_royce_phantom', x: 220, y: 0.6, z: -412, yaw: Math.PI / 2, color: '#f8fafc', nitro: true },
      { specId: 'rolls_royce_phantom', x: 1195, y: 1.2, z: -48, yaw: Math.PI / 2, color: '#111827', nitro: true },

      // Realistic Lamborghini Flagships (Revuelto V12 & Huracán STO) right at Starter Plaza, Dealership, Burj Khalifa & Kerala City!
      { specId: 'lamborghini_revuelto', x: 64, z: 24, yaw: -0.35, color: '#facc15', nitro: true },
      { specId: 'lamborghini_huracan', x: 86, z: 22, yaw: 0.28, color: '#22c55e', nitro: true },
      { specId: 'lamborghini_revuelto', x: 228, y: 0.6, z: -404, yaw: Math.PI / 2, color: '#f97316', nitro: true },
      { specId: 'lamborghini_huracan', x: 38, z: -102, yaw: Math.PI / 2, color: '#ef4444', nitro: true },
      { specId: 'lamborghini_revuelto', x: 1214, y: 1.2, z: -44, yaw: Math.PI / 2, color: '#facc15', nitro: true },

      // 10,000 KM/H Apex Quantum-X + 1000 KM/H Apex Thrust-X right beside starter plaza, 18km Track & Salt Flats!
      { specId: 'apex_mach10000', x: -2380, z: -8400, yaw: 0, color: '#06b6d4', nitro: true }, // Quantum 10,000 KM/H Speedway Start
      { specId: 'apex_mach10000', x: -2380, z: 0, yaw: 0, color: '#7c3aed', nitro: true }, // Quantum 10,000 KM/H Mid-Track Interchange
      { specId: 'apex_mach10000', x: 52, z: 18, yaw: -Math.PI / 2, color: '#06b6d4', nitro: true }, // Starter Plaza Showcase
      { specId: 'apex_mach1000', x: 60, z: 14, yaw: -Math.PI / 2, color: '#0ea5e9', nitro: true },
      { specId: 'apex_mach1000', x: -1160, z: 1020, yaw: Math.PI, color: '#f97316', nitro: true }, // Mach 1000 Runway
      { specId: 'apex_mach1000', x: -1720, z: 1400, yaw: Math.PI, color: '#38bdf8', nitro: true }, // Extended 3.6km Salt Flats Runway
      { specId: 'vipera_hyper', x: 0, z: -640, yaw: Math.PI, color: '#dc2626', nitro: true }, // Midtown Spire Skyline
      { specId: 'drift_skyline', x: 650, z: 240, yaw: 0, color: '#0284c7', nitro: true }, // Harborview Glass Towers
      { specId: 'g_wagon_lux', x: -860, z: -320, yaw: Math.PI / 2, color: '#18181b', nitro: true }, // Westgate Business Park
      { specId: 'baja_trophy', x: -640, z: 960, yaw: 0, color: '#eab308', nitro: true }, // Kong Jungle Sanctuary
      { specId: 'apex_mach1000', x: 840, z: -580, yaw: Math.PI, color: '#e11d48', nitro: true }, // Apex Drift Arena
      { specId: 'apex_s15', x: 826, z: -610, yaw: Math.PI / 2, color: '#a855f7', nitro: true }, // Drift Arena
      { specId: 'drift_skyline', x: 854, z: -610, yaw: -Math.PI / 2, color: '#0284c7', nitro: true }, // Drift Arena
      { specId: 'katana_drift', x: 840, z: -640, yaw: 0, color: '#f59e0b', nitro: true }, // Drift Arena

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

      // Mega Solana Intl. Airport Runways & Hangars (Fleet of Flyable Aircraft)
      { specId: 'skyhawk_prop', x: -28, y: 0, z: 345, yaw: Math.PI / 2, color: '#38bdf8' },
      { specId: 'executive_jet', x: 8, y: 0, z: 365, yaw: Math.PI / 2, color: '#e2e8f0' },
      { specId: 'commercial_airliner', x: -85, y: 0, z: 365, yaw: Math.PI / 2, color: '#f8fafc' },
      { specId: 'commercial_airliner', x: -120, y: 0, z: 445, yaw: Math.PI / 2, color: '#f1f5f9' },
      { specId: 'aurora_jet', x: 65, y: 0, z: 445, yaw: -Math.PI / 2, color: '#0f172a' },
      { specId: 'valkyrie_jet', x: -125, y: 0, z: 292, yaw: Math.PI, color: '#334155' },
      { specId: 'skyhawk_prop', x: -55, y: 0, z: 292, yaw: Math.PI, color: '#0ea5e9' },
      { specId: 'patrol_heli', x: 18, y: 0, z: 315, yaw: 0, color: '#0f172a' },
      { specId: 'patrol_heli', x: 45, y: 0, z: 292, yaw: Math.PI, color: '#1e293b' },

      // Walkable Two-Deck Luxury Yachts (Golden Coast Marina & Kerala Backwaters)
      { specId: 'luxury_yacht', x: 254, y: WATER_LEVEL + 0.14, z: 65, yaw: Math.PI / 2, color: '#f8fafc', nitro: true },
      { specId: 'luxury_yacht', x: 1106, y: WATER_LEVEL + 0.14, z: 48, yaw: -Math.PI / 2, color: '#f8fafc', nitro: true },

      // Parked Drivable KSRTC Super Fast Buses (Kochi Station & Solana Bay)
      { specId: 'ksrtc_bus', x: 1208, y: 1.2, z: -50, yaw: Math.PI / 2, color: '#b91c1c' },
      { specId: 'ksrtc_bus', x: 150, y: 0, z: -50, yaw: -Math.PI / 2, color: '#b91c1c' },

      // Fort Solana Military Airbase (Restricted Hardware)
      { specId: 'rhino_tank', x: -345, y: 0, z: 268, yaw: Math.PI / 2, isMilitary: true },
      { specId: 'rhino_tank', x: -315, y: 0, z: 222, yaw: Math.PI / 3, isMilitary: true },
      { specId: 'valkyrie_jet', x: -395, y: 0, z: 315, yaw: Math.PI, color: '#334155', isMilitary: true },
      { specId: 'patrol_heli', x: -412, y: 0, z: 212, yaw: Math.PI / 2, color: '#3f4a3c', isMilitary: true },

      // State of Leonida Specialty Fleet (Grassrivers Airboat, Port Gellhorn Sheru SUV, Kalaga 4x4, EV & Boardwalk E-Scooter)
      { specId: 'swamp_airboat', x: -186, y: 0.55, z: 626, yaw: Math.PI, color: '#15803d', nitro: true },
      { specId: 'swamp_airboat', x: -198, y: 0.55, z: 634, yaw: Math.PI, color: '#0f766e', nitro: true },
      { specId: 'sheru_armored_suv', x: -736, y: 0.4, z: 336, yaw: Math.PI / 2, color: '#0f172a', nitro: true },
      { specId: 'sheru_armored_suv', x: 84, y: 0, z: 12, yaw: 0, color: '#0f172a', nitro: true },
      { specId: 'mud_truck_4x4', x: -760, y: 9.0, z: -1172, yaw: Math.PI, color: '#b45309', nitro: true },
      { specId: 'mud_truck_4x4', x: -1118, y: 0.4, z: -150, yaw: 0, color: '#991b1b', nitro: true },
      { specId: 'hyper_ev', x: -174, y: 0.2, z: 34, yaw: Math.PI / 2, color: '#06b6d4', nitro: true },
      { specId: 'street_escooter', x: 156, y: 0, z: 10, yaw: Math.PI / 2, color: '#22d3ee', nitro: true },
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

    // 4. Scheduled KSRTC Super Fast Shuttle Buses crossing Kerala Sea Bridge (z = -60, x = 845..1360)
    const ksrtcEast = this.spawnVehicle('ksrtc_bus', {
      x: 920,
      y: KeralaRegion.getGroundHeight(920, -56.8) ?? 1.2,
      z: -56.8,
      yaw: Math.PI / 2,
      isTraffic: true,
      axis: 'x',
      dir: 1,
      laneCoord: -56.8,
      color: '#b91c1c',
    });
    ksrtcEast.ksrtcShuttle = true;

    const ksrtcWest = this.spawnVehicle('ksrtc_bus', {
      x: 1280,
      y: KeralaRegion.getGroundHeight(1280, -63.2) ?? 1.2,
      z: -63.2,
      yaw: -Math.PI / 2,
      isTraffic: true,
      axis: 'x',
      dir: -1,
      laneCoord: -63.2,
      color: '#b91c1c',
    });
    ksrtcWest.ksrtcShuttle = true;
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
      driftAngleDeg: 0,
      driftRank: 'DRIFT',
      driftBoostCharge: 0,
      driftExitBoostTimer: 0,
      cannonCooldown: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      turnSignal: 0,
      turnCooldown: 0,
      axis: opts.axis ?? 'z',
      dir: opts.dir ?? 1,
      laneCoord: opts.laneCoord ?? opts.x,
      parked: Boolean(opts.parked),
      fuel: 100,
      doorsOpen: false,
      doorAngle: 0,
      trunkOpen: false,
      trunkAngle: 0,
      trunkWeapons: [],
      trunkLoot: 0,
      honkCooldown: 0,
      destroyedStockReported: false,
      chauffeurActive: false,
      duckingInCar: false,
      engineRunning: false,
    };

    // Bespoke 3D styling for Leonida Specialty Vehicles (Airboat rear fan cage, Sheru 24K gold armor trim, Hyper EV cyan glow)
    if (spec.isAirboat) {
      const cageMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72 });
      const fanMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35, metalness: 0.45 });
      const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 18), cageMat);
      cageRing.position.set(0, 1.55, -spec.length * 0.42);
      const fanPivot = new THREE.Group();
      fanPivot.position.set(0, 1.55, -spec.length * 0.42);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.16, 0.06), fanMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 0.06), fanMat);
      fanPivot.add(blade1, blade2);
      rig.chassisPivot.add(cageRing, fanPivot);
      inst.airboatFan = fanPivot;
    } else if (spec.id === 'sheru_armored_suv') {
      const goldMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.24, metalness: 0.88 });
      const bullbar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.92, 0.38, 0.22), goldMat);
      bullbar.position.set(0, 0.62, spec.length * 0.52);
      const roofBar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.86, 0.14, spec.length * 0.68), goldMat);
      roofBar.position.set(0, spec.height + 0.08, -0.1);
      rig.chassisPivot.add(bullbar, roofBar);
    } else if (spec.isEV) {
      const evCyan = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 1.1,
        roughness: 0.2,
      });
      const lightbar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, 0.08, 0.14), evCyan);
      lightbar.position.set(0, spec.height * 0.55, spec.length * 0.49);
      rig.chassisPivot.add(lightbar);
    }

    // Attach lightweight animated Left/Right Swing Doors & Rear Trunk Lid on 4-wheel cars!
    if (!spec.isAircraft && !spec.isAirboat && spec.category !== 'boat' && spec.category !== 'motorcycle' && spec.category !== 'tank') {
      const panelMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.34,
        metalness: 0.42,
      });
      const halfW = spec.width * 0.505;
      const doorLen = Math.min(1.45, spec.length * 0.3);
      const doorH = Math.min(0.68, spec.height * 0.48);
      const doorY = spec.height * 0.44;

      const doorPivotL = new THREE.Group();
      doorPivotL.position.set(halfW, doorY, doorLen * 0.45);
      const doorMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorH, doorLen), panelMat);
      doorMeshL.position.set(0.02, 0, -doorLen * 0.5);
      doorPivotL.add(doorMeshL);
      rig.chassisPivot.add(doorPivotL);

      const doorPivotR = new THREE.Group();
      doorPivotR.position.set(-halfW, doorY, doorLen * 0.45);
      const doorMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorH, doorLen), panelMat);
      doorMeshR.position.set(-0.02, 0, -doorLen * 0.5);
      doorPivotR.add(doorMeshR);
      rig.chassisPivot.add(doorPivotR);

      const trunkPivot = new THREE.Group();
      trunkPivot.position.set(0, spec.height * 0.62, -spec.length * 0.32);
      const trunkMesh = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.84, 0.08, spec.length * 0.2),
        panelMat
      );
      trunkMesh.position.set(0, 0.02, -spec.length * 0.1);
      trunkPivot.add(trunkMesh);
      rig.chassisPivot.add(trunkPivot);

      inst.doorPivotL = doorPivotL;
      inst.doorPivotR = doorPivotR;
      inst.trunkPivot = trunkPivot;
    }

    this.vehicles.push(inst);
    return inst;
  }

  public findNearestTrunkVehicle(px: number, pz: number, maxDist = 4.6): VehicleInstance | null {
    let best: VehicleInstance | null = null;
    let bestDist = maxDist;
    for (const v of this.vehicles) {
      if (v.spec.isAircraft || v.spec.category === 'motorcycle' || v.spec.category === 'tank') continue;
      if (Math.abs(v.speed) > 1.8) continue;
      // Rear trunk point behind vehicle
      const rearX = v.x - Math.sin(v.yaw) * (v.spec.length * 0.56);
      const rearZ = v.z - Math.cos(v.yaw) * (v.spec.length * 0.56);
      const d = Math.hypot(px - rearX, pz - rearZ);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  public togglePlayerDoors(): boolean {
    if (!this.playerVehicle || !this.playerVehicle.doorPivotL) return false;
    this.playerVehicle.doorsOpen = !this.playerVehicle.doorsOpen;
    return this.playerVehicle.doorsOpen;
  }

  public refuelPlayerVehicle(): boolean {
    if (!this.playerVehicle) return false;
    this.playerVehicle.fuel = 100;
    return true;
  }

  public payNSprayRepairAndRefuel(newColorHex?: string): { ok: boolean; isEV: boolean; name: string } {
    if (!this.playerVehicle) return { ok: false, isEV: false, name: '' };
    const v = this.playerVehicle;
    v.fuel = 100;
    v.health = v.maxHealth;
    if (newColorHex) {
      v.colorHex = newColorHex;
      v.rig.paintMat.color.set(newColorHex);
    }
    return { ok: true, isEV: Boolean(v.spec.isEV), name: v.spec.name };
  }

  public toggleDuckInCar(): boolean {
    if (!this.playerVehicle) return false;
    this.playerVehicle.duckingInCar = !this.playerVehicle.duckingInCar;
    return this.playerVehicle.duckingInCar;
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
      const reachBoost = v.spec.isAircraft || v.spec.category === 'tank' ? 4.2 : v.spec.category === 'boat' ? 7.5 : 0;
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

  /** Returns walkable yacht deck surface height if the player is standing on a Luxury Yacht! */
  public getWalkableBoatDeckHeight(x: number, y: number, z: number): { y: number; boat: VehicleInstance } | null {
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.spec.isBoat || v.spec.category !== 'boat' || v === this.playerVehicle) continue;
      const dx = x - v.x;
      const dz = z - v.z;
      if (dx * dx + dz * dz > (v.spec.length * 0.72) * (v.spec.length * 0.72)) continue;
      const cos = Math.cos(-v.yaw);
      const sin = Math.sin(-v.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const halfW = v.spec.width * 0.45;
      const halfL = v.spec.length * 0.48;
      if (Math.abs(lx) <= halfW && lz >= -halfL - 0.9 && lz <= halfL) {
        // Upper Flybridge sundeck if player jumped/walked onto upper tier
        if (y >= v.y + 2.25 && Math.abs(lx) <= v.spec.width * 0.34 && lz >= -1.6 && lz <= 2.9) {
          return { y: v.y + 3.06, boat: v };
        }
        // Rear swim platform / transom steps at stern
        if (lz < -halfL + 1.2) {
          return { y: v.y + 0.82, boat: v };
        }
        // Main Teak Aft Deck
        return { y: v.y + 1.66, boat: v };
      }
    }
    return null;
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
    const exitOnBoatDeck = v.spec.isBoat && v.spec.category === 'boat';
    const sideX = exitOnBoatDeck
      ? -Math.sin(v.yaw) * 1.4
      : Math.cos(v.yaw) * (Math.min(3.0, v.spec.width * 0.45) + 1.25);
    const sideZ = exitOnBoatDeck
      ? -Math.cos(v.yaw) * 1.4
      : -Math.sin(v.yaw) * (Math.min(3.0, v.spec.width * 0.45) + 1.25);
    const exitPos = exitOnBoatDeck
      ? { x: v.x + sideX, y: v.y + 1.68, z: v.z + sideZ }
      : { x: v.x + sideX, y: Math.max(0, v.y), z: v.z + sideZ };
    v.parked = true;
    v.isBoosting = false;
    v.isBraking = false;
    v.isDrifting = false;
    v.driftPoints = 0;
    v.driftMultiplier = 1;
    v.driftAngleDeg = 0;
    v.driftBoostCharge = 0;
    v.driftExitBoostTimer = 0;
    v.pitch = 0;
    v.roll = 0;
    v.chauffeurActive = false;
    this.playerVehicle = null;
    return exitPos;
  }

  public resetChauffeurRoute() {
    this.chauffeurPath = [];
    this.chauffeurPathIdx = 0;
    this.chauffeurGoalKey = '';
  }

  public toggleChauffeurDrive(forceEnable?: boolean): { ok: boolean; active: boolean; message: string } {
    const v = this.playerVehicle;
    if (!v) return { ok: false, active: false, message: 'Enter any ground vehicle (or press J on foot for Rolls-Royce) to use Hyper-Driver.' };
    if (v.spec.isAircraft) return { ok: false, active: false, message: 'Hyper-Driver operates ground vehicles only.' };
    const nextActive = forceEnable !== undefined ? forceEnable : !v.chauffeurActive;
    v.chauffeurActive = nextActive;
    if (nextActive) {
      this.resetChauffeurRoute();
    }
    return {
      ok: true,
      active: v.chauffeurActive,
      message: v.chauffeurActive
        ? `Hyper-Driver engaged in ${v.spec.name} — high-speed zero-collision autopilot active! (Hold Shift for Turbo Overdrive)`
        : 'Manual driving control restored.',
    };
  }

  public summonRollsRoyce(px: number, pz: number, yaw: number, world: WorldManager): VehicleInstance {
    // Reuse an existing nearby/parked Rolls-Royce if not driven, otherwise spawn a fresh glossy black VIP Phantom
    const existing = this.vehicles.find((v) => v.spec.id === 'rolls_royce_phantom' && v !== this.playerVehicle);
    const sx = px + Math.cos(yaw) * 7.5 + Math.sin(yaw) * 4.5;
    const sz = pz - Math.sin(yaw) * 7.5 + Math.cos(yaw) * 4.5;
    const sy = Math.max(0, world.groundHeightAt(sx, sz));
    if (existing) {
      existing.x = sx;
      existing.y = sy;
      existing.z = sz;
      existing.yaw = yaw;
      existing.speed = 0;
      existing.velX = 0;
      existing.velZ = 0;
      existing.vy = 0;
      existing.parked = true;
      existing.health = existing.maxHealth;
      existing.fuel = 100;
      existing.rig.root.position.set(sx, sy, sz);
      existing.rig.root.rotation.set(0, yaw, 0);
      return existing;
    }
    return this.spawnVehicle('rolls_royce_phantom', {
      x: sx,
      y: sy,
      z: sz,
      yaw,
      parked: true,
      color: '#0f172a',
      nitroInstalled: true,
    });
  }

  /** Aggressive Frustum + Distance Culling for all city vehicles & aircraft (huge FPS gain!) */
  public cullVehicles(frustum: THREE.Frustum, camPos: THREE.Vector3, distScale = 1.0) {
    const scaleSq = distScale * distScale;
    const carDistSq = 270 * 270 * scaleSq;
    const airDistSq = 640 * 640 * scaleSq;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === this.playerVehicle) {
        v.rig.root.visible = true;
        continue;
      }
      const dx = v.x - camPos.x;
      const dy = v.y - camPos.y;
      const dz = v.z - camPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      const maxSq = v.spec.isAircraft ? airDistSq : carDistSq;
      if (distSq > maxSq) {
        v.rig.root.visible = false;
        continue;
      }
      this._cullSphere.center.set(v.x, v.y + 1.6, v.z);
      this._cullSphere.radius = v.spec.isAircraft ? 16 : 7.5;
      v.rig.root.visible = frustum.intersectsSphere(this._cullSphere);
    }
  }

  /** Playfully bounces nearby parked/traffic vehicles when friendly King Kong performs a Chest-Beat Ground Slam or Mega-Leap landing! */
  public applyKongShockwave(kx: number, kz: number, radius: number, strength = 1.15) {
    const impulse = 19 * strength;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === this.playerVehicle) continue;
      const dx = v.x - kx;
      const dz = v.z - kz;
      const dist = Math.hypot(dx, dz);
      if (dist > radius || dist < 0.01) continue;
      const falloff = 1 - dist / radius;
      const nx = dx / dist;
      const nz = dz / dist;
      v.velX += nx * impulse * falloff;
      v.velZ += nz * impulse * falloff;
      v.vy = Math.max(v.vy, (6.5 + impulse * 0.36) * falloff);
      v.airborne = true;
      v.speed = Math.hypot(v.velX, v.velZ);
      v.parked = false;
      v.isTraffic = false;
    }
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
    this._activeCallbacks = callbacks;
    this._lastFpvFlag = Boolean(callbacks.isFpvCamera);
    if (this.playerVehicle) {
      if (this.playerVehicle.cannonCooldown > 0) {
        this.playerVehicle.cannonCooldown = Math.max(0, this.playerVehicle.cannonCooldown - dt);
      }

      if (this.playerVehicle.spec.isAircraft) {
        this.updatePlayerFlight(dt, input, world, callbacks, vfx);
      } else if (this.playerVehicle.spec.isBoat && this.playerVehicle.spec.category === 'boat') {
        this.updatePlayerBoat(dt, input, world, vfx);
      } else if (this.playerVehicle.chauffeurActive) {
        // If player presses manual steering or brake, seamlessly hand control back (Shift boosts Hyper-Driver!)
        if (input.left || input.right || input.backward) {
          this.playerVehicle.chauffeurActive = false;
          this.resetChauffeurRoute();
          this.updatePlayerDriving(dt, input, world, callbacks, vfx);
        } else {
          this.updateChauffeurDriving(dt, input, world, callbacks, vfx);
        }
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
        // Keep moored Luxury Yachts riding ocean swells gently!
        if (v.spec.isBoat && v.spec.category === 'boat') {
          const waterY = world.getWaterSurfaceHeightAt(v.x, v.z);
          v.y = waterY + 0.14;
          v.pitch = Math.sin(elapsed * 1.4 + v.x * 0.05) * 0.032;
          v.roll = Math.cos(elapsed * 1.1 + v.z * 0.05) * 0.04;
          v.speed = THREE.MathUtils.damp(v.speed, 0, 2.2, dt);
        } else if (v.airborne || Math.abs(v.vy) > 0.1) {
          // Handle vehicles launched into the air by Godzilla/Kong shockwaves!
          v.vy -= 19.6 * dt;
          v.x += v.velX * dt;
          v.z += v.velZ * dt;
          v.y += v.vy * dt;
          v.pitch += dt * 1.6;
          v.roll += dt * 2.1;
          const gy = world.groundHeightAt(v.x, v.z);
          if (v.y <= gy) {
            v.y = gy;
            v.vy = 0;
            v.velX *= 0.45;
            v.velZ *= 0.45;
            v.airborne = false;
            v.pitch = 0;
            v.roll = 0;
          }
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
      }

      // Smooth framerate optimization: skip heavy per-frame rig sync for distant parked cars
      const distSq = (v.x - playerPos.x) * (v.x - playerPos.x) + (v.z - playerPos.z) * (v.z - playerPos.z);
      if (v.parked && !v.airborne && distSq > 260 * 260) {
        continue;
      }
      this.syncVehicleVisuals(v, dt, elapsed, false);
    }
  }

  private updatePlayerBoat(
    dt: number,
    input: InputState,
    world: WorldManager,
    vfx?: VFXManager
  ) {
    const v = this.playerVehicle!;
    const throttle = (input.forward ? 1 : 0) - (input.backward ? 0.6 : 0);
    const boost = input.sprint && input.forward;
    v.isBoosting = boost;
    const topSpd = v.spec.topSpeed * (boost ? 1.38 : 1.0);

    if (throttle > 0) {
      v.speed += v.spec.accel * (boost ? 1.55 : 1.0) * dt;
    } else if (throttle < 0) {
      v.speed -= v.spec.brake * 0.75 * dt;
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 1.35, dt);
    }
    v.speed = THREE.MathUtils.clamp(v.speed, -10, topSpd);

    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const turnDir = v.speed >= -0.5 ? 1 : -1;
    const steerAuthority = Math.max(0.28, Math.min(1, Math.abs(v.speed) / 7));
    v.yaw += steerInput * v.spec.handling * steerAuthority * turnDir * dt;

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const groundAtNext = world.groundHeightAt(nx, nz);
    const waterY = world.getWaterSurfaceHeightAt(nx, nz);

    // Keep deep-draft luxury yacht in navigable water (prevent beaching far inland)
    if (groundAtNext <= waterY + 0.25) {
      v.x = nx;
      v.z = nz;
    } else {
      v.speed *= -0.2;
    }

    const waveY = world.getWaterSurfaceHeightAt(v.x, v.z);
    v.y = waveY + 0.14;
    const planingPitch = -THREE.MathUtils.clamp(v.speed / topSpd, -0.5, 1) * 0.08;
    const bankRoll = steerInput * 0.09 * Math.min(1, Math.abs(v.speed) / 14);
    v.pitch = THREE.MathUtils.damp(v.pitch, planingPitch + Math.sin(performance.now() * 0.0022) * 0.025, 5, dt);
    v.roll = THREE.MathUtils.damp(v.roll, bankRoll + Math.cos(performance.now() * 0.0018) * 0.028, 5, dt);
    v.velX = Math.sin(v.yaw) * v.speed;
    v.velZ = Math.cos(v.yaw) * v.speed;
    v.engineRunning = true;

    if (vfx && Math.abs(v.speed) > 4.5) {
      this.vfxAccum += dt;
      if (this.vfxAccum >= 0.06) {
        this.vfxAccum = 0;
        vfx.spawnWaterSplash(
          v.x - Math.sin(v.yaw) * (v.spec.length * 0.5),
          waveY + 0.05,
          v.z - Math.cos(v.yaw) * (v.spec.length * 0.5)
        );
      }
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

  private chauffeurLoopIndex = 0;
  private chauffeurPath: { x: number; z: number }[] = [];
  private chauffeurPathIdx = 0;
  private chauffeurGoalKey = '';

  private getRegionId(x: number, z: number): 'kerala' | 'drift' | 'harborview' | 'emerald' | 'main' {
    if (x >= 1040) return 'kerala';
    if (x >= 550 && z <= -430) return 'drift';
    if (x >= 355 && x <= 1110 && z >= 235) return 'harborview';
    if (x >= 285 && x <= 515 && z >= -155 && z <= 235) return 'emerald';
    return 'main';
  }

  /** Builds dry bridge/viaduct macro waypoints between water-separated islands/regions */
  private buildMacroWaypoints(
    sx: number,
    sz: number,
    gx: number,
    gz: number
  ): { x: number; z: number }[] {
    const startReg = this.getRegionId(sx, sz);
    const goalReg = this.getRegionId(gx, gz);
    if (startReg === goalReg) {
      return [{ x: gx, z: gz }];
    }

    const pts: { x: number; z: number }[] = [];
    const viaSouth = sz + gz > -220;

    // Exit start island onto Grand Ring / Main arterial
    if (startReg === 'kerala') {
      pts.push({ x: 1150, z: -60 }, { x: 1095, z: -60 }, { x: 840, z: -60 });
      if (goalReg === 'drift') {
        pts.push({ x: 840, z: -720 });
      } else if (goalReg === 'harborview') {
        pts.push({ x: 840, z: 420 });
      } else if (goalReg === 'emerald') {
        pts.push({ x: 840, z: 420 }, { x: 420, z: 420 }, { x: 160, z: 420 }, { x: 160, z: 24 }, { x: 325, z: 24 });
      } else {
        if (gz <= -180) {
          pts.push({ x: 840, z: -720 }, { x: 160, z: -720 });
        } else {
          pts.push({ x: 840, z: 420 }, { x: 420, z: 420 }, { x: 160, z: 420 });
        }
      }
    } else if (startReg === 'emerald') {
      pts.push({ x: 325, z: 24 }, { x: 160, z: 24 });
      if (goalReg === 'kerala') {
        pts.push({ x: 160, z: 420 }, { x: 420, z: 420 }, { x: 840, z: 420 }, { x: 840, z: -60 }, { x: 1095, z: -60 }, { x: 1150, z: -60 });
      } else if (goalReg === 'harborview') {
        pts.push({ x: 160, z: 420 }, { x: 420, z: 420 });
      } else if (goalReg === 'drift') {
        pts.push({ x: 160, z: -720 }, { x: 600, z: -720 });
      }
    } else if (startReg === 'harborview') {
      if (goalReg === 'kerala') {
        pts.push({ x: 840, z: 420 }, { x: 840, z: -60 }, { x: 1095, z: -60 }, { x: 1150, z: -60 });
      } else if (goalReg === 'drift') {
        pts.push({ x: 840, z: 420 }, { x: 840, z: -720 });
      } else if (goalReg === 'emerald') {
        pts.push({ x: 420, z: 420 }, { x: 160, z: 420 }, { x: 160, z: 24 }, { x: 325, z: 24 });
      } else {
        pts.push({ x: 420, z: 420 }, { x: 160, z: 420 });
      }
    } else if (startReg === 'drift') {
      if (goalReg === 'kerala') {
        pts.push({ x: 840, z: -720 }, { x: 840, z: -60 }, { x: 1095, z: -60 }, { x: 1150, z: -60 });
      } else if (goalReg === 'harborview') {
        pts.push({ x: 840, z: -720 }, { x: 840, z: 420 });
      } else if (goalReg === 'emerald') {
        pts.push({ x: 600, z: -720 }, { x: 160, z: -720 }, { x: 160, z: 24 }, { x: 325, z: 24 });
      } else {
        pts.push({ x: 600, z: -720 }, { x: 160, z: -720 });
      }
    } else {
      // startReg === 'main'
      if (goalReg === 'kerala') {
        if (viaSouth) {
          pts.push({ x: 160, z: 420 }, { x: 420, z: 420 }, { x: 840, z: 420 }, { x: 840, z: -60 }, { x: 1095, z: -60 }, { x: 1150, z: -60 });
        } else {
          pts.push({ x: 160, z: -720 }, { x: 600, z: -720 }, { x: 840, z: -720 }, { x: 840, z: -60 }, { x: 1095, z: -60 }, { x: 1150, z: -60 });
        }
      } else if (goalReg === 'harborview') {
        pts.push({ x: 160, z: 420 }, { x: 420, z: 420 });
      } else if (goalReg === 'drift') {
        pts.push({ x: 160, z: -720 }, { x: 600, z: -720 });
      } else if (goalReg === 'emerald') {
        pts.push({ x: 160, z: 24 }, { x: 325, z: 24 });
      }
    }

    pts.push({ x: gx, z: gz });
    return pts;
  }

  /** Fast weighted A* obstacle & water avoidance pathfinder for a single leg + string-pull smoothing */
  private computeObstacleFreeLeg(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    clearRadius: number,
    world: WorldManager
  ): { x: number; z: number }[] {
    if (world.isSegmentClear(ax, az, bx, bz, clearRadius, true, 5.5)) {
      return [{ x: bx, z: bz }];
    }

    const dist = Math.hypot(bx - ax, bz - az);
    const cell = dist > 560 ? 20 : dist > 260 ? 15 : 11;
    const toGrid = (v: number) => Math.round(v / cell);
    const sgx = toGrid(ax);
    const sgz = toGrid(az);
    const ggx = toGrid(bx);
    const ggz = toGrid(bz);

    const keyOf = (gx: number, gz: number) => (gx + 512) * 1024 + (gz + 512);
    const startKey = keyOf(sgx, sgz);
    const goalKey = keyOf(ggx, ggz);

    const gScore = new Map<number, number>();
    const parent = new Map<number, number>();
    const closed = new Set<number>();
    const open: { key: number; gx: number; gz: number; f: number }[] = [];

    const heuristic = (gx: number, gz: number) => Math.hypot(ggx - gx, ggz - gz) * 1.28;

    gScore.set(startKey, 0);
    open.push({ key: startKey, gx: sgx, gz: sgz, f: heuristic(sgx, sgz) });

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let bestKey = startKey;
    let bestH = heuristic(sgx, sgz);
    let reached = false;
    let expansions = 0;
    const maxExpansions = 850;

    while (open.length > 0 && expansions < maxExpansions) {
      let minIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[minIdx].f) minIdx = i;
      }
      const cur = open[minIdx];
      open[minIdx] = open[open.length - 1];
      open.pop();

      if (closed.has(cur.key)) continue;
      closed.add(cur.key);
      expansions++;

      const curH = heuristic(cur.gx, cur.gz);
      if (curH < bestH) {
        bestH = curH;
        bestKey = cur.key;
      }

      if (cur.key === goalKey || Math.hypot(cur.gx - ggx, cur.gz - ggz) <= 1.5) {
        bestKey = cur.key;
        reached = true;
        break;
      }

      const curG = gScore.get(cur.key) ?? Infinity;
      for (let d = 0; d < dirs.length; d++) {
        const ngx = cur.gx + dirs[d][0];
        const ngz = cur.gz + dirs[d][1];
        const nKey = keyOf(ngx, ngz);
        if (closed.has(nKey)) continue;

        const wx = ngx * cell;
        const wz = ngz * cell;
        if (!world.isCircleClear(wx, wz, clearRadius, true)) continue;

        // Slightly reward driving on main boulevards / highways for ultra-clean fast lines
        let roadBonus = 1.0;
        if (Math.abs(wx - 840) < 16 || Math.abs(wz + 60) < 12) {
          roadBonus = 0.78;
        } else if (wx >= -255 && wx <= 175 && wz >= -255 && wz <= 255) {
          for (let r = 0; r < ROAD_X.length; r++) {
            if (Math.abs(wx - ROAD_X[r]) < 9) {
              roadBonus = 0.74;
              break;
            }
          }
          if (roadBonus > 0.8) {
            for (let r = 0; r < ROAD_Z.length; r++) {
              if (Math.abs(wz - ROAD_Z[r]) < 9) {
                roadBonus = 0.74;
                break;
              }
            }
          }
        }

        const tentG = curG + dirs[d][2] * roadBonus;
        if (tentG < (gScore.get(nKey) ?? Infinity)) {
          gScore.set(nKey, tentG);
          parent.set(nKey, cur.key);
          open.push({ key: nKey, gx: ngx, gz: ngz, f: tentG + heuristic(ngx, ngz) });
        }
      }
    }

    // Reconstruct raw grid path
    const raw: { x: number; z: number }[] = [];
    let trace: number | undefined = bestKey;
    while (trace !== undefined && trace !== startKey) {
      const gx = Math.floor(trace / 1024) - 512;
      const gz = (trace % 1024) - 512;
      raw.push({ x: gx * cell, z: gz * cell });
      trace = parent.get(trace);
    }
    raw.reverse();
    if (reached || raw.length === 0) {
      raw.push({ x: bx, z: bz });
    }

    // Greedy line-of-sight string-pulling so paths are silky straight down open roads
    const smoothed: { x: number; z: number }[] = [];
    let anchorX = ax;
    let anchorZ = az;
    let idx = 0;
    while (idx < raw.length) {
      let farthest = idx;
      for (let j = raw.length - 1; j > idx; j--) {
        if (world.isSegmentClear(anchorX, anchorZ, raw[j].x, raw[j].z, clearRadius, true, 5.5)) {
          farthest = j;
          break;
        }
      }
      smoothed.push(raw[farthest]);
      anchorX = raw[farthest].x;
      anchorZ = raw[farthest].z;
      idx = farthest + 1;
    }
    return smoothed;
  }

  private planChauffeurRoute(
    startX: number,
    startZ: number,
    goalX: number,
    goalZ: number,
    clearRadius: number,
    world: WorldManager
  ): { x: number; z: number }[] {
    const safeGoal = world.findNearestClearPoint(goalX, goalZ, clearRadius, 72);
    const macro = this.buildMacroWaypoints(startX, startZ, safeGoal.x, safeGoal.z);
    const fullPath: { x: number; z: number }[] = [];
    let cx = startX;
    let cz = startZ;

    for (let i = 0; i < macro.length; i++) {
      const target = macro[i];
      const leg = this.computeObstacleFreeLeg(cx, cz, target.x, target.z, clearRadius, world);
      for (let k = 0; k < leg.length; k++) {
        fullPath.push(leg[k]);
      }
      cx = target.x;
      cz = target.z;
    }
    return fullPath.length > 0 ? fullPath : [safeGoal];
  }

  private updateChauffeurDriving(
    dt: number,
    input: InputState,
    world: WorldManager,
    callbacks: VehicleUpdateCallbacks,
    vfx?: VFXManager
  ) {
    const v = this.playerVehicle!;
    // Grand VIP scenic route if no custom GPS waypoint is set: Boardwalk -> Burj Khalifa -> Eiffel Tower -> Kerala Bridge -> Fort Kochi
    const scenicLoop = [
      { x: 160, z: 0 },
      { x: 160, z: -240 },
      { x: 220, z: -412 },
      { x: -140, z: -290 },
      { x: 0, z: -160 },
      { x: 840, z: -60 },
      { x: 1195, z: -60 },
    ];

    const isCustomTarget = Boolean(callbacks.chauffeurTarget);
    let rawGoal = callbacks.chauffeurTarget;
    if (!rawGoal) {
      rawGoal = scenicLoop[this.chauffeurLoopIndex % scenicLoop.length];
      if (Math.hypot(rawGoal.x - v.x, rawGoal.z - v.z) < 26) {
        this.chauffeurLoopIndex = (this.chauffeurLoopIndex + 1) % scenicLoop.length;
        rawGoal = scenicLoop[this.chauffeurLoopIndex];
        this.resetChauffeurRoute();
      }
    }

    const carRadius = Math.max(v.spec.width, v.spec.length) * 0.42;
    const clearRadius = carRadius + 1.35;

    // Plan or refresh obstacle-free route whenever destination changes
    const goalKey = `${Math.round(rawGoal.x / 6)}_${Math.round(rawGoal.z / 6)}`;
    if (this.chauffeurGoalKey !== goalKey || this.chauffeurPath.length === 0) {
      this.chauffeurGoalKey = goalKey;
      this.chauffeurPath = this.planChauffeurRoute(v.x, v.z, rawGoal.x, rawGoal.z, clearRadius, world);
      this.chauffeurPathIdx = 0;
    }

    const finalNode = this.chauffeurPath[this.chauffeurPath.length - 1] || rawGoal;
    const distToFinal = Math.hypot(finalNode.x - v.x, finalNode.z - v.z);

    if (isCustomTarget && distToFinal < 8.5) {
      // Smooth precision VIP arrival right at the marked map destination!
      v.chauffeurActive = false;
      this.resetChauffeurRoute();
      v.speed = 0;
      v.velX = 0;
      v.velZ = 0;
      v.isBoosting = false;
      v.isBraking = true;
      v.isDrifting = false;
      callbacks.onChauffeurArrived?.();
      return;
    }

    // Advance along route waypoints dynamically with speed-scaled lookahead
    const curSpeed = Math.max(0, Math.hypot(v.velX, v.velZ));
    const captureRadius = THREE.MathUtils.clamp(curSpeed * 0.55, 13, 38);
    while (this.chauffeurPathIdx < this.chauffeurPath.length - 1) {
      const node = this.chauffeurPath[this.chauffeurPathIdx];
      if (Math.hypot(node.x - v.x, node.z - v.z) < captureRadius) {
        this.chauffeurPathIdx++;
      } else {
        break;
      }
    }

    // Pure-pursuit lookahead target along the active path segment
    let aimX = this.chauffeurPath[this.chauffeurPathIdx].x;
    let aimZ = this.chauffeurPath[this.chauffeurPathIdx].z;
    if (this.chauffeurPathIdx < this.chauffeurPath.length - 1) {
      const nextNode = this.chauffeurPath[this.chauffeurPathIdx + 1];
      const segDist = Math.hypot(aimX - v.x, aimZ - v.z);
      const lookahead = THREE.MathUtils.clamp(curSpeed * 0.48, 16, 48);
      if (segDist < lookahead) {
        const blend = THREE.MathUtils.clamp(1 - segDist / lookahead, 0, 0.72);
        aimX = THREE.MathUtils.lerp(aimX, nextNode.x, blend);
        aimZ = THREE.MathUtils.lerp(aimZ, nextNode.z, blend);
      }
    }

    const desiredYaw = Math.atan2(aimX - v.x, aimZ - v.z);

    // 11-Ray Forward Predictive Sensor Fan (Buildings, Water & Moving Traffic Vehicles!)
    const probeDist = THREE.MathUtils.clamp(curSpeed * 0.68, 15, 58);
    const fanAngles = [0, 0.16, -0.16, 0.34, -0.34, 0.55, -0.55, 0.82, -0.82, 1.12, -1.12];
    let bestYaw = desiredYaw;
    let bestScore = -Infinity;
    let centerClear = true;

    const testRayClearance = (testYaw: number, maxDist: number): number => {
      const rx = Math.sin(testYaw);
      const rz = Math.cos(testYaw);
      const samples = 7;
      for (let s = 1; s <= samples; s++) {
        const d = (maxDist * s) / samples;
        const px = v.x + rx * d;
        const pz = v.z + rz * d;
        if (!world.isCircleClear(px, pz, carRadius + 0.9, true)) {
          return (s - 1) / samples;
        }
        // Predictive dynamic traffic & parked car check
        const predT = Math.min(0.45, d / Math.max(18, curSpeed));
        for (let i = 0; i < this.vehicles.length; i++) {
          const other = this.vehicles[i];
          if (other === v || other.y > v.y + 3) continue;
          const ox = other.x + other.velX * predT;
          const oz = other.z + other.velZ * predT;
          const safeDist = (v.spec.width + other.spec.width) * 0.78 + 1.85;
          const odx = px - ox;
          const odz = pz - oz;
          if (odx * odx + odz * odz < safeDist * safeDist) {
            return Math.max(0, (s - 1) / samples);
          }
        }
      }
      return 1.0;
    };

    for (let a = 0; a < fanAngles.length; a++) {
      const offset = fanAngles[a];
      const candYaw = desiredYaw + offset;
      const clearFrac = testRayClearance(candYaw, probeDist);
      if (a === 0 && clearFrac < 0.99) centerClear = false;
      const score = clearFrac * 2.4 - Math.abs(offset) * 0.65;
      if (score > bestScore) {
        bestScore = score;
        bestYaw = candYaw;
      }
      if (a === 0 && clearFrac >= 0.99) {
        bestYaw = candYaw;
        break;
      }
    }

    // Active VIP Traffic Parting: nearby AI traffic politely yields laterally out of the Hyper-Driver's racing line
    const fxNow = Math.sin(v.yaw);
    const fzNow = Math.cos(v.yaw);
    const rxNow = Math.cos(v.yaw);
    const rzNow = -Math.sin(v.yaw);
    for (let i = 0; i < this.vehicles.length; i++) {
      const other = this.vehicles[i];
      if (other === v || other.y > v.y + 3 || other.spec.isAircraft) continue;
      const odx = other.x - v.x;
      const odz = other.z - v.z;
      const ahead = odx * fxNow + odz * fzNow;
      if (ahead > -4 && ahead < 34) {
        const lateral = odx * rxNow + odz * rzNow;
        if (Math.abs(lateral) < 6.8) {
          const sideSign = lateral >= 0 ? 1 : -1;
          const push = (1 - Math.abs(lateral) / 6.8) * 14 * dt;
          const tx = other.x + rxNow * sideSign * push;
          const tz = other.z + rzNow * sideSign * push;
          if (world.isCircleClear(tx, tz, other.spec.width * 0.65, true)) {
            other.x = tx;
            other.z = tz;
          }
        }
      }
    }

    // Smooth precision steering toward the clearest high-speed racing line
    let yawErr = bestYaw - v.yaw;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;

    const maxTurnRate = THREE.MathUtils.clamp(3.6 + (1 - Math.min(1, curSpeed / 95)) * 2.4, 3.2, 6.2);
    const appliedYawDelta = THREE.MathUtils.clamp(yawErr * 6.5, -maxTurnRate, maxTurnRate) * dt;
    v.yaw += appliedYawDelta;
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, THREE.MathUtils.clamp(yawErr * 1.4, -0.58, 0.58), 14, dt);

    // High-Speed Power Curve: 265–390 km/h on open straights (Shift = Turbo Overdrive!), smooth cornering & arrival braking
    const overdrive = input.sprint ? 1.24 : 1.0;
    const isMach10000 = v.spec.id === 'apex_mach10000';
    const isMach1000 = v.spec.id === 'apex_mach1000';
    const maxHyperSpeed = isMach10000
      ? 240 * overdrive
      : isMach1000
      ? 142 * overdrive // ~510 km/h controlled zero-collision supersonic cruise
      : Math.max(76, v.spec.topSpeed * 1.22) * overdrive; // ~274–360+ km/h high-speed autopilot!

    const turnSeverity = Math.min(1, Math.abs(yawErr) / 1.15);
    const cornerSpeed = THREE.MathUtils.lerp(maxHyperSpeed, 26, turnSeverity * turnSeverity);
    const trafficSpeedCap = centerClear ? maxHyperSpeed : Math.max(32, maxHyperSpeed * 0.62);
    const arrivalSpeed = isCustomTarget
      ? Math.min(maxHyperSpeed, Math.sqrt(2 * 26 * Math.max(0, distToFinal - 5)) + 4.5)
      : maxHyperSpeed;
    const targetSpeed = Math.min(maxHyperSpeed, cornerSpeed, trafficSpeedCap, arrivalSpeed);

    // Rapid high-torque acceleration & crisp ABS braking
    const accelRate = Math.max(46, v.spec.accel * 1.65) * overdrive;
    const brakeRate = Math.max(68, v.spec.brake * 1.55);
    let nextSpeed = curSpeed;
    if (targetSpeed > curSpeed) {
      nextSpeed = Math.min(targetSpeed, curSpeed + accelRate * dt);
      v.isBraking = false;
    } else {
      nextSpeed = Math.max(targetSpeed, curSpeed - brakeRate * dt);
      v.isBraking = curSpeed - targetSpeed > 5.5;
    }

    v.isBoosting = nextSpeed > 42 && !v.isBraking;
    v.isDrifting = false;
    v.driftAngleDeg = 0;
    v.nitroInstalled = true;
    v.nitroCharge = 100;
    v.fuel = Math.max(v.fuel, 85); // VIP Hyper-Driver keeps tank topped up
    v.health = Math.max(v.health, v.maxHealth); // Zero-collision pristine chassis

    const nfx = Math.sin(v.yaw);
    const nfz = Math.cos(v.yaw);
    const nrx = Math.cos(v.yaw);
    const nrz = -Math.sin(v.yaw);
    v.velX = nfx * nextSpeed;
    v.velZ = nfz * nextSpeed;
    v.speed = nextSpeed;

    // Authentic dynamic chassis squat & corner body roll
    const accelRatio = v.isBraking ? -1.1 : v.isBoosting ? 1.25 : 0.65;
    v.bodyPitch = THREE.MathUtils.damp(v.bodyPitch, -accelRatio * 0.045, 9, dt);
    v.bodyRoll = THREE.MathUtils.damp(
      v.bodyRoll,
      THREE.MathUtils.clamp(yawErr * 0.16, -0.14, 0.14),
      10,
      dt
    );

    // Sub-stepped Zero-Collision Glide Integration (guaranteed ZERO crashes, bounces, or sparks!)
    const stepX = v.velX * dt;
    const stepZ = v.velZ * dt;
    const stepDist = Math.hypot(stepX, stepZ);
    const subSteps = stepDist > 2.0 ? Math.min(10, Math.ceil(stepDist / 2.0)) : 1;
    let curX = v.x;
    let curZ = v.z;

    for (let s = 0; s < subSteps; s++) {
      let candX = curX + stepX / subSteps;
      let candZ = curZ + stepZ / subSteps;

      // Smooth tangential wall/building envelope guard (slides cleanly past corners without impact!)
      const res = world.resolveCircleCollision(candX, v.y, candZ, carRadius + 0.45, null);
      candX = res.x;
      candZ = res.z;

      // Smooth vehicle-to-vehicle zero-collision slip envelope
      for (let i = 0; i < this.vehicles.length; i++) {
        const other = this.vehicles[i];
        if (other === v || other.y > v.y + 3) continue;
        const dx = candX - other.x;
        const dz = candZ - other.z;
        const safeDist = (v.spec.width + other.spec.width) * 0.78 + 0.65;
        const dSq = dx * dx + dz * dz;
        if (dSq < safeDist * safeDist && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = safeDist - d;
          candX += (dx / d) * push;
          candZ += (dz / d) * push;
        }
      }

      curX = candX;
      curZ = candZ;
    }

    v.x = curX;
    v.z = curZ;

    // Smooth ground/bridge/hill hugging (no accidental ramp launches or water drops)
    const groundY = world.groundHeightAt(v.x, v.z);
    const waterY = world.getWaterSurfaceHeightAt(v.x, v.z);
    const safeY = Math.max(groundY, waterY + 0.18);
    v.y = THREE.MathUtils.damp(v.y, safeY, 18, dt);
    v.vy = 0;
    v.airborne = false;

    // Terrain slope alignment
    const gFront = world.groundHeightAt(v.x + nfx * 1.8, v.z + nfz * 1.8);
    const gBack = world.groundHeightAt(v.x - nfx * 1.8, v.z - nfz * 1.8);
    const gLeft = world.groundHeightAt(v.x + nrx * 1.3, v.z + nrz * 1.3);
    const gRight = world.groundHeightAt(v.x - nrx * 1.3, v.z - nrz * 1.3);
    v.pitch = THREE.MathUtils.damp(v.pitch, THREE.MathUtils.clamp(Math.atan2(gBack - gFront, 3.6), -0.35, 0.35), 11, dt);
    v.roll = THREE.MathUtils.damp(v.roll, THREE.MathUtils.clamp(Math.atan2(gLeft - gRight, 2.6), -0.25, 0.25), 11, dt);

    // High-speed Nitro flames & supersonic trails VFX
    if (vfx && v.isBoosting) {
      this.vfxAccum += dt;
      if (this.vfxAccum >= 0.036) {
        this.vfxAccum = 0;
        const isTwoWheeler = v.spec.category === 'motorcycle';
        const exZ = -v.spec.length * 0.52;
        const exW = isTwoWheeler ? 0.12 : v.spec.width * 0.25;
        vfx.spawnNitroFlame(v.x + nfx * exZ - nrx * exW, v.y + 0.18, v.z + nfz * exZ - nrz * exW, -nfx, -nfz);
        if (!isTwoWheeler) {
          vfx.spawnNitroFlame(v.x + nfx * exZ + nrx * exW, v.y + 0.18, v.z + nfz * exZ + nrz * exW, -nfx, -nfz);
        }
        if (nextSpeed > 82) {
          vfx.spawnMachTrail(v.x - nfx * v.spec.length * 0.45, v.y + 0.3, v.z - nfz * v.spec.length * 0.45, -nfx, -nfz);
        }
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

    // ENDLESS NITRO + PRO DRIFT EXIT TURBO SURGE!
    if (v.driftExitBoostTimer > 0) {
      v.driftExitBoostTimer = Math.max(0, v.driftExitBoostTimer - dt);
    }
    const wantsNitro = (input.sprint && input.forward) || v.driftExitBoostTimer > 0;
    v.nitroInstalled = true;
    v.nitroCharge = 100;
    v.isBoosting = wantsNitro;

    // Fuel consumption (smooth real-time burn on ground cars; limp mode if tank hits 0!)
    const hasThrottle = input.forward || input.backward;
    if (hasThrottle && !v.airborne) {
      const burnRate = wantsNitro ? 1.55 : 0.62;
      v.fuel = Math.max(0, v.fuel - burnRate * dt);
    }
    const outOfFuel = v.fuel <= 0.1;

    const isMach10000 = v.spec.id === 'apex_mach10000';
    const isMach1000 = v.spec.id === 'apex_mach1000';
    // Apex Quantum-X reaches true 10,000 km/h (2,777.8 m/s) & Thrust-X reaches 1,000 km/h under Endless Nitro!
    const nitroMult = outOfFuel
      ? 0.25
      : isMach10000
      ? wantsNitro
        ? 2.835
        : 1.0
      : isMach1000
      ? 1.56
      : v.driftExitBoostTimer > 0
      ? 1.58
      : wantsNitro
      ? 1.46
      : 1.0;
    const baseTop = isMach10000
      ? Math.min(2780.0, v.spec.topSpeed * engineMult * nitroMult)
      : isMach1000
      ? Math.min(278.5, v.spec.topSpeed * engineMult * nitroMult)
      : v.spec.topSpeed * engineMult * nitroMult;
    const topSpeed = outOfFuel ? Math.min(5.2, baseTop) : baseTop;
    const accel =
      (outOfFuel ? 3.5 : v.spec.accel) *
      engineMult *
      (wantsNitro && !outOfFuel ? (isMach10000 ? 3.15 : isMach1000 ? 2.45 : 2.02) : 1.0);
    const brake = v.spec.brake;
    const maxReverse = -Math.min(28, topSpeed * 0.32);

    // If swinging doors are open while rolling, knock over nearby street props & pedestrians!
    if (v.doorsOpen && Math.abs(v.speed) > 1.8 && callbacks.onDoorSweep) {
      const sideReach = v.spec.width * 0.5 + 1.25;
      const rxS = Math.cos(v.yaw);
      const rzS = -Math.sin(v.yaw);
      callbacks.onDoorSweep(v.x + rxS * sideReach, v.z + rzS * sideReach, v.velX, v.velZ);
      callbacks.onDoorSweep(v.x - rxS * sideReach, v.z - rzS * sideReach, v.velX, v.velZ);
    }

    const fx = Math.sin(v.yaw);
    const fz = Math.cos(v.yaw);
    const rx = Math.cos(v.yaw);
    const rz = -Math.sin(v.yaw);

    // Decompose current world velocity into forward & lateral components for Pro Drift Physics!
    let vForward = v.velX * fx + v.velZ * fz;
    let vLateral = v.velX * rx + v.velZ * rz;

    let accelSignal = 0;
    v.isBraking = false;

    if (!v.airborne) {
      if (input.forward) {
        vForward += accel * dt;
        accelSignal = wantsNitro ? 1.65 : 1.0;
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
        vForward = THREE.MathUtils.damp(vForward, 0, isMach1000 ? 0.55 : 1.25, dt);
      }
    }

    const handbraking = input.jump && !v.airborne;
    if (handbraking) {
      // Pro Drift keeps momentum alive instead of killing speed!
      vForward = THREE.MathUtils.damp(vForward, Math.max(14, vForward * 0.94), 0.75, dt);
      v.isBraking = true;
      accelSignal = -0.65;
    }

    vForward = THREE.MathUtils.clamp(vForward, maxReverse, topSpeed);

    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const targetSteer = steerInput * (handbraking ? 0.88 : 0.58);
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 12.5, dt);

    const speedFactor = Math.min(1, Math.abs(vForward) / 4.0);
    const highSpeedDamp = isMach10000
      ? 1 / (1 + Math.abs(vForward) * 0.045)
      : isMach1000
      ? 1 / (1 + Math.abs(vForward) * 0.028)
      : 1 / (1 + Math.abs(vForward) * 0.016);
    const turnDir = vForward >= 0 ? 1 : -1;
    const driftTurnBoost = handbraking && Math.abs(vForward) > 8 ? 1.78 : Math.abs(vLateral) > 3.5 ? 1.32 : 1.0;

    if (!v.airborne) {
      // Counter-steer stabilization assist: prevents spinning out while holding big 30°-60° slides!
      const slipRatio = Math.atan2(vLateral, Math.max(4, Math.abs(vForward)));
      const counterAssist = handbraking ? 0 : -Math.sign(slipRatio) * Math.min(0.45, Math.abs(slipRatio) * 0.42);
      v.yaw += (v.steerAngle * driftTurnBoost + counterAssist * 0.35) * v.spec.handling * handlingMult * speedFactor * highSpeedDamp * turnDir * dt;

      // Quantum Magnetic Track Assist on the 18km Speedway at extreme speeds (> 1,000 km/h)
      if (isMach10000 && Math.abs(v.x - -2380) < 28 && Math.abs(vForward) > 280 && Math.abs(steerInput) < 0.05) {
        const alignTarget = Math.cos(v.yaw) >= 0 ? 0 : Math.PI;
        let diff = alignTarget - v.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.32) {
          v.yaw += diff * Math.min(1, dt * 6.5);
        }
        v.x = THREE.MathUtils.damp(v.x, THREE.MathUtils.clamp(v.x, -2404, -2356), 5.5, dt);
      }
    }

    const nfx = Math.sin(v.yaw);
    const nfz = Math.cos(v.yaw);
    const nrx = Math.cos(v.yaw);
    const nrz = -Math.sin(v.yaw);

    // Slip angle kick + buttery drift hold in Apex Drift Arena & City streets
    const inDriftArena = v.x >= 560 && v.x <= 1120 && v.z >= -980 && v.z <= -420;
    const onLooseSurface = (v.x < -252 || v.x > 168) && !(v.x >= -2440 && v.x <= -2320);
    const baseGrip = (v.spec.driftGrip ?? 0.8) * (inDriftArena ? 0.58 : onLooseSurface ? 0.72 : 1.0);
    const lateralDamping = handbraking ? 0.95 : THREE.MathUtils.lerp(2.2, 8.2, baseGrip);
    if (!v.airborne) {
      const kickPower = handbraking ? 0.62 : 0.22;
      vLateral -= steerInput * Math.min(48, vForward) * kickPower * dt * 4.2;
      vLateral = THREE.MathUtils.clamp(vLateral, -36, 36);
      vLateral = THREE.MathUtils.damp(vLateral, 0, lateralDamping, dt);
    }

    // Spin airboat propeller fan with throttle
    if (v.airboatFan) {
      v.airboatFan.rotation.z += dt * (8 + Math.abs(vForward) * 1.4);
    }
    v.engineRunning = true;

    // Swamp Mud drag in Grassrivers Wetlands (ignored by Airboats & 4x4 Offroad rigs!)
    const inSwampMud = LeonidaWorldExpansion.isInSwampMud(v.x, v.z);
    if (inSwampMud && !v.spec.isAirboat && !v.spec.isOffroad && !v.airborne) {
      vForward = THREE.MathUtils.damp(vForward, vForward * 0.62, 3.2, dt);
    }

    // Dynamic Storm/Hurricane/Tornado Crosswind Force on ground vehicles
    if (callbacks.windForce && !v.airborne) {
      v.velX = nfx * vForward + nrx * vLateral + callbacks.windForce.wx * dt * 1.65;
      v.velZ = nfz * vForward + nrz * vLateral + callbacks.windForce.wz * dt * 1.65;
    } else {
      v.velX = nfx * vForward + nrx * vLateral;
      v.velZ = nfz * vForward + nrz * vLateral;
    }
    v.speed = vForward;

    // 100x Cooler Pro Drift Scoring, Live Slip Angle, Rank Tier & Drift-Exit Turbo Surge!
    const slipRad = Math.atan2(Math.abs(vLateral), Math.max(3, Math.abs(vForward)));
    const slipDeg = Math.min(82, Math.round(THREE.MathUtils.radToDeg(slipRad)));
    const activelyDrifting =
      !v.airborne && Math.abs(vForward) > 8.5 && (slipDeg >= 13 || (handbraking && Math.abs(steerInput) > 0.15));

    const wasDrifting = v.isDrifting;
    v.isDrifting = activelyDrifting;
    v.driftAngleDeg = activelyDrifting ? slipDeg : Math.max(0, Math.round(v.driftAngleDeg * 0.82));

    if (activelyDrifting) {
      v.driftTimer = 1.75;
      const angleBonus = 1 + slipDeg / 30;
      const gain = (Math.abs(vLateral) * 42 + Math.abs(vForward) * 6.5) * angleBonus * dt;
      v.driftPoints += Math.round(gain * v.driftMultiplier);
      v.driftMultiplier = Math.min(10, Math.max(1, 1 + Math.floor(v.driftPoints / 550)));
      v.driftBoostCharge = Math.min(100, v.driftBoostCharge + dt * (28 + slipDeg * 0.85));
      v.driftRank =
        v.driftPoints >= 12000
          ? 'GODLIKE'
          : v.driftPoints >= 6500
          ? 'DRIFT KING'
          : v.driftPoints >= 3000
          ? 'PRO DRIFT'
          : v.driftPoints >= 1100
          ? 'SUPER DRIFT'
          : 'DRIFT';
    } else {
      // Trigger Drift-Exit Turbo Surge if player built >= 45% Drift Boost Charge and straightened out!
      if (wasDrifting && v.driftBoostCharge >= 45 && input.forward) {
        v.driftExitBoostTimer = 2.6;
        v.driftBoostCharge = 0;
        callbacks.onDriftExitBoost?.();
      } else {
        v.driftBoostCharge = Math.max(0, v.driftBoostCharge - dt * 22);
      }

      if (v.driftTimer > 0) {
        v.driftTimer -= dt;
        if (v.driftTimer <= 0 && v.driftPoints > 0) {
          if (v.driftPoints >= 140 && callbacks.onDriftBank) {
            const bonus = Math.min(3500, Math.round(v.driftPoints * 0.22));
            callbacks.onDriftBank(v.driftPoints, bonus);
          }
          v.driftPoints = 0;
          v.driftMultiplier = 1;
          v.driftRank = 'DRIFT';
        }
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
    const rollMag = isTwoWheeler ? 0.46 : 0.115;
    const targetRoll = steerInput * speedFactor * rollMag * rollSign * (handbraking ? 1.5 : 1);
    v.bodyPitch = THREE.MathUtils.damp(v.bodyPitch, wheeliePitch, isTwoWheeler ? 7.5 : 9, dt);
    v.bodyRoll = THREE.MathUtils.damp(v.bodyRoll, targetRoll, 9, dt);

    const groundYNow = world.groundHeightAt(v.x, v.z);
    const waterYNow = world.getWaterSurfaceHeightAt(v.x, v.z);
    // Swamp Airboats skim buoyantly over water & bayou without bogging down!
    const inWater = !v.spec.isAirboat && groundYNow < waterYNow - 0.14 && v.y <= waterYNow + 0.3;
    if (v.spec.isAirboat && groundYNow < waterYNow) {
      v.y = THREE.MathUtils.damp(v.y, waterYNow + 0.16, 12, dt);
      v.vy = 0;
      v.airborne = false;
    }

    // VFX: Persistent Tire Skidmarks, Thick Drift Smoke, Asphalt Drift Sparks, Mach Vapor Trails & Nitro Flames!
    if (vfx) {
      this.vfxAccum += dt;
      if (this.vfxAccum >= 0.032) {
        this.vfxAccum = 0;
        const rearZ = -v.spec.length * 0.34;
        const halfW = v.spec.width * 0.42;
        const rLx = v.x + nfx * rearZ - nrx * halfW;
        const rLz = v.z + nfz * rearZ - nrz * halfW;
        const rRx = v.x + nfx * rearZ + nrx * halfW;
        const rRz = v.z + nfz * rearZ + nrz * halfW;

        if (inWater && Math.abs(v.speed) > 1.8) {
          vfx.spawnWaterSplash(rLx, waterYNow + 0.06, rLz);
          vfx.spawnWaterSplash(rRx, waterYNow + 0.06, rRz);
        } else if (v.isDrifting) {
          const travelYaw = Math.atan2(v.velX, v.velZ);
          vfx.addSkidMark(rLx, v.y, rLz, travelYaw, isTwoWheeler ? 0.7 : 1.15);
          if (!isTwoWheeler) {
            vfx.addSkidMark(rRx, v.y, rRz, travelYaw, 1.15);
          }
          const smokeScale = 1.15 + Math.min(0.85, v.driftAngleDeg / 45);
          vfx.spawnDriftSmoke(rLx, v.y, rLz, smokeScale);
          if (!isTwoWheeler) vfx.spawnDriftSmoke(rRx, v.y, rRz, smokeScale);
          if (v.driftAngleDeg >= 24) {
            vfx.spawnDriftSparks(rLx, v.y, rLz, -nfx, -nfz);
            if (!isTwoWheeler) vfx.spawnDriftSparks(rRx, v.y, rRz, -nfx, -nfz);
          }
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
        // Supersonic vapor cones above 420 km/h (116 m/s) for Apex Thrust-X 1000!
        if (Math.abs(v.speed) > 116) {
          vfx.spawnMachTrail(v.x - nfx * v.spec.length * 0.45, v.y + 0.3, v.z - nfz * v.spec.length * 0.45, -nfx, -nfz);
        }
      }
    }

    // Move & resolve world collision with Anti-Tunneling Sub-Stepping for 10,000 km/h speeds!
    const stepX = v.velX * dt;
    const stepZ = v.velZ * dt;
    const stepDist = Math.hypot(stepX, stepZ);
    const subSteps = stepDist > 4.0 ? Math.min(12, Math.ceil(stepDist / 4.0)) : 1;
    const radius = Math.max(v.spec.width, v.spec.length) * 0.38;
    let curX = v.x;
    let curZ = v.z;
    let hitWall = false;

    for (let s = 0; s < subSteps; s++) {
      const resolved = world.resolveCircleCollision(curX + stepX / subSteps, v.y, curZ + stepZ / subSteps, radius, null);
      curX = resolved.x;
      curZ = resolved.z;
      if (resolved.collided) {
        hitWall = true;
        break;
      }
    }

    if (hitWall && Math.hypot(v.velX, v.velZ) > 5.5) {
      const impact = Math.hypot(v.velX, v.velZ);
      const dmgMult = v.spec.category === 'tank' ? 0.15 : isMach10000 ? 0.04 : isMach1000 ? 0.25 : 0.65;
      v.health = Math.max(10, v.health - impact * dmgMult);
      v.velX *= -0.22;
      v.velZ *= -0.22;
      v.speed *= -0.22;
      callbacks.onHighImpactCollision(impact, false, curX, v.y, curZ);
    }

    v.x = curX;
    v.z = curZ;

    // 3D Stunt Ramp Launch, Mid-Air Aerodynamics & Buoyant Ocean Water Physics!
    const rampName = world.checkStuntRamp(v.x, v.z);
    if (rampName && Math.abs(vForward) > 13 && !v.airborne) {
      const nitroLaunch = wantsNitro ? 1.24 : 1.0;
      v.vy = Math.max(v.vy, Math.min(28, Math.abs(vForward) * 0.45 * nitroLaunch));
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
          other.health = Math.max(10, other.health - impact * (tankOverride ? 2.2 : 1.45));
          const nowDestroyed = other.health <= 18 && !other.destroyedStockReported;
          if (nowDestroyed) other.destroyedStockReported = true;
          if (callbacks.onRivalVehicleHit && (nowDestroyed || impact > 16)) {
            callbacks.onRivalVehicleHit(other.spec.category, nowDestroyed);
          }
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
    // Dedicated KSRTC Kerala Express Bus Corridor across Sea Bridge (z = -60, x = 845..1360)
    if (v.ksrtcShuttle) {
      const targetSpd = 14.5;
      const pDx = playerPos.x - (v.x + Math.sin(v.yaw) * 10);
      const pDz = playerPos.z - (v.z + Math.cos(v.yaw) * 10);
      const blocked = pDx * pDx + pDz * pDz < 48 && playerPos.y < world.groundHeightAt(v.x, v.z) + 3.5;
      v.isBraking = blocked && v.speed > 0.4;
      v.speed = THREE.MathUtils.damp(v.speed, blocked ? 0 : targetSpd, blocked ? 6 : 2.5, dt);
      v.x += v.dir * v.speed * dt;
      if (v.x > 1360) {
        v.dir = -1;
        v.laneCoord = -63.2;
      } else if (v.x < 848) {
        v.dir = 1;
        v.laneCoord = -56.8;
      }
      v.z = THREE.MathUtils.damp(v.z, v.laneCoord, 4.5, dt);
      v.yaw = v.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      const gxAhead = v.x + v.dir * 3.0;
      const yCur = world.groundHeightAt(v.x, v.z);
      const yAhead = world.groundHeightAt(gxAhead, v.z);
      v.y = yCur;
      v.pitch = THREE.MathUtils.clamp(-Math.atan2(yAhead - yCur, 3.0), -0.22, 0.22);
      return;
    }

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

    // 2. React to player & reckless drivers ahead — brake cleanly and HONK!
    if (v.honkCooldown > 0) v.honkCooldown = Math.max(0, v.honkCooldown - dt);
    const pDx = playerPos.x - aheadX;
    const pDz = playerPos.z - aheadZ;
    const blockedByPlayer = pDx * pDx + pDz * pDz < 62 && playerPos.y < 4;
    if (blockedByPlayer) {
      shouldStop = true;
      if (v.honkCooldown <= 0 && this._activeCallbacks?.onTrafficHonk) {
        v.honkCooldown = 3.2 + Math.random() * 2.2;
        this._activeCallbacks.onTrafficHonk(v.x, v.z);
      }
    }

    // 3. Maintain safe following distance behind other vehicles (skip O(N^2) check when far from player)
    const distPlayerSq = (v.x - playerPos.x) * (v.x - playerPos.x) + (v.z - playerPos.z) * (v.z - playerPos.z);
    if (!shouldStop && distPlayerSq < 240 * 240) {
      for (let j = 0; j < this.vehicles.length; j++) {
        const o = this.vehicles[j];
        if (o === v) continue;
        const dx = o.x - aheadX;
        if (Math.abs(dx) > 7.5) continue;
        const dz = o.z - aheadZ;
        if (Math.abs(dz) > 7.5) continue;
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

    // Smoothly animate Swing Doors & Rear Trunk Lid
    if (v.doorPivotL && v.doorPivotR) {
      const targetDoor = v.doorsOpen ? 1.12 : 0;
      v.doorAngle = THREE.MathUtils.damp(v.doorAngle, targetDoor, 9, dt);
      v.doorPivotL.rotation.y = v.doorAngle;
      v.doorPivotR.rotation.y = -v.doorAngle;
    }
    if (v.trunkPivot) {
      const targetTrunk = v.trunkOpen ? 1.05 : 0;
      v.trunkAngle = THREE.MathUtils.damp(v.trunkAngle, targetTrunk, 8, dt);
      v.trunkPivot.rotation.x = v.trunkAngle;
    }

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
