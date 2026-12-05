export type WeatherType = 'clear' | 'cloudy' | 'rain';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type CameraMode = 'fpv' | 'chase' | 'hood' | 'cinematic';
export type PhoneCameraMode = 'off' | 'rear' | 'selfie';
export type PhotoFilterId = 'natural' | 'golden' | 'cinema' | 'noir';

export interface PhonePhoto {
  id: string;
  dataUrl: string;
  timestamp: string;
  district: string;
  mode: 'rear' | 'selfie';
  filter: PhotoFilterId;
}

export interface SolanaGramPost {
  id: string;
  handle: string;
  displayName: string;
  avatarColor: string;
  district: string;
  caption: string;
  imageDataUrl?: string;
  cardGradient?: string;
  likes: number;
  liked: boolean;
  comments: { id: string; handle: string; text: string }[];
  timestamp: string;
}

export type EmoteId = 'none' | 'wave' | 'dance' | 'phone' | 'flex' | 'celebrate' | 'hands_up';
export type RadioStationId = 'off' | 'sunset_fm' | 'bay_bass' | 'coast_chill' | 'express_rock';

export type HairStyleId = 'short' | 'fade' | 'pompadour' | 'afro' | 'long';
export type ChainStyleId = 'none' | 'gold' | 'diamond' | 'obsidian';
export type WatchStyleId = 'none' | 'gold' | 'cyber';

export interface PlayerAppearance {
  hairStyle: HairStyleId;
  hairColor: string;
  shadesColor: string | null;
  chainStyle: ChainStyleId;
  watchStyle: WatchStyleId;
  tattooSleeve: boolean;
}

export interface PlayerStats {
  maxHealthBonus: number;
  maxStaminaBonus: number;
  sprintBonus: number;
  gymSessions: number;
}

export type DistrictId =
  | 'downtown'
  | 'residential'
  | 'villas'
  | 'industrial'
  | 'airport'
  | 'police_hq'
  | 'hospital'
  | 'mall'
  | 'gas_station'
  | 'bank_plaza'
  | 'bistro_row'
  | 'hotel_strip'
  | 'beach'
  | 'port'
  | 'suburbs'
  | 'highway'
  | 'underground_parking'
  | 'nightclub'
  | 'pinecrest_forest'
  | 'military_base'
  | 'safehouse_villa'
  | 'dunes_cape'
  | 'lighthouse_point'
  | 'pawn_district'
  | 'emerald_cay'
  | 'north_canyon';

export type InteriorId =
  | 'bank'
  | 'clothing'
  | 'restaurant'
  | 'hospital'
  | 'police'
  | 'garage'
  | 'apartment'
  | 'convenience'
  | 'barber'
  | 'coffee'
  | 'jewelry'
  | 'gym'
  | 'nightclub'
  | 'realty'
  | 'safehouse'
  | 'pawn'
  | 'surplus'
  | 'flight_school'
  | 'arcade'
  | 'hangar';

export type ShopType =
  | 'clothing'
  | 'dealership'
  | 'restaurant'
  | 'convenience'
  | 'garage'
  | 'electronics'
  | 'armory'
  | 'bank'
  | 'atm'
  | 'barber'
  | 'coffee'
  | 'jewelry'
  | 'gym'
  | 'nightclub'
  | 'realty'
  | 'safehouse'
  | 'pawn'
  | 'surplus'
  | 'flight_school'
  | 'arcade'
  | 'hangar';

export type VehicleCategory =
  | 'sports'
  | 'supercar'
  | 'hypercar'
  | 'muscle'
  | 'sedan'
  | 'hatchback'
  | 'suv'
  | 'van'
  | 'pickup'
  | 'motorcycle'
  | 'bus'
  | 'taxi'
  | 'police'
  | 'ambulance'
  | 'truck'
  | 'convertible'
  | 'buggy'
  | 'tank'
  | 'plane'
  | 'jet'
  | 'helicopter';

export type NPCCategory =
  | 'pedestrian'
  | 'shopkeeper'
  | 'bank_employee'
  | 'police'
  | 'security'
  | 'taxi_driver'
  | 'bus_driver'
  | 'restaurant_worker'
  | 'hospital_staff'
  | 'mechanic'
  | 'gang'
  | 'crew'
  | 'tourist'
  | 'military'
  | 'ranger';

export type WeaponId = 'unarmed' | 'pistol' | 'shotgun' | 'smg' | 'rifle' | 'stun_baton';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'melee' | 'sidearm' | 'shotgun' | 'smg' | 'rifle';
  damage: number;
  range: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  spread: number;
  pellets: number;
  nonLethal: boolean;
  price: number;
  ammoPrice: number;
  ammoPack: number;
  color: string;
  description: string;
}

export interface WeaponInventorySlot {
  id: WeaponId;
  owned: boolean;
  ammoInMag: number;
  ammoReserve: number;
}

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  price: number;
  topSpeed: number;
  accel: number;
  brake: number;
  handling: number;
  maxHealth: number;
  width: number;
  height: number;
  length: number;
  defaultColor: number;
  purchasable: boolean;
  description: string;
  isAircraft?: boolean;
  aircraftKind?: 'prop' | 'jet' | 'heli';
  stallSpeed?: number;
  liftFactor?: number;
  rollRate?: number;
  driftGrip?: number; // Lower = easier / wider drift slide
}

export interface OwnedVehicle {
  uid: string;
  specId: string;
  colorHex: string;
  engineLevel: number;
  handlingLevel: number;
  armorLevel: number;
  underglowHex?: string | null;
  nitroInstalled?: boolean;
  rimColor?: string;
}

export interface OutfitSpec {
  id: string;
  name: string;
  price: number;
  jacketColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  hairColor: string;
  hatColor: string | null;
  description: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'food' | 'snack' | 'medical' | 'electronics' | 'drink' | 'tactical';
  quantity: number;
  healthRestore?: number;
  hungerRestore?: number;
  staminaRestore?: number;
  description: string;
}

export interface ShopItem {
  id: string;
  name: string;
  shop: 'restaurant' | 'convenience' | 'electronics' | 'coffee' | 'nightclub' | 'surplus' | 'arcade';
  price: number;
  category: 'food' | 'snack' | 'medical' | 'electronics' | 'drink' | 'tactical';
  healthRestore?: number;
  hungerRestore?: number;
  staminaRestore?: number;
  description: string;
}

export interface PropertySpec {
  id: string;
  name: string;
  district: string;
  price: number;
  dailyIncome: number;
  x: number;
  z: number;
  description: string;
}

export interface RadioStationSpec {
  id: RadioStationId;
  name: string;
  genre: string;
  accent: string;
  bpm: number;
}

export interface BankTransaction {
  id: string;
  timestamp: string;
  type: 'deposit' | 'withdraw' | 'purchase' | 'reward' | 'fine' | 'heist';
  amount: number;
  description: string;
  balanceAfter: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isBuilding?: boolean;
}

export interface MapMarker {
  id: string;
  name: string;
  district: DistrictId;
  x: number;
  y: number;
  z: number;
  kind:
    | 'bank'
    | 'atm'
    | 'clothing'
    | 'dealership'
    | 'restaurant'
    | 'convenience'
    | 'garage'
    | 'electronics'
    | 'armory'
    | 'hospital'
    | 'police'
    | 'apartment'
    | 'nightclub'
    | 'airport'
    | 'port'
    | 'beach'
    | 'parking'
    | 'mission'
    | 'barber'
    | 'coffee'
    | 'jewelry'
    | 'gym'
    | 'realty'
    | 'safehouse'
    | 'hangar'
    | 'military'
    | 'forest'
    | 'pawn'
    | 'surplus'
    | 'flight_school'
    | 'arcade';
  interiorId?: InteriorId;
  shopType?: ShopType;
  robbable?: boolean;
  maxRobLoot?: number;
  color: string;
}

export interface DistrictZone {
  id: DistrictId;
  name: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  color: string;
}

export interface MissionObjective {
  id: string;
  label: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  radius: number;
  type: 'goto' | 'drive_checkpoint' | 'interact' | 'neutralize' | 'evade_police';
  completed: boolean;
  requiredCount?: number;
  currentCount?: number;
}

export interface MissionDef {
  id: string;
  title: string;
  category: 'story' | 'delivery' | 'race' | 'taxi' | 'exploration' | 'heist' | 'flight';
  giverName: string;
  description: string;
  startLocation: { x: number; z: number; name: string };
  reward: number;
  timeLimit?: number;
  objectives: Omit<MissionObjective, 'completed' | 'currentCount'>[];
}

export interface MissionRuntimeState {
  id: string;
  status: 'available' | 'active' | 'completed';
  currentObjectiveIndex: number;
  objectiveProgress: number;
  timeRemaining?: number;
}

export interface NPCDialogueState {
  npcId: string;
  name: string;
  category: NPCCategory;
  personality: string;
  greeting: string;
  responses: { label: string; reply: string; action?: 'mission_hint' | 'give_tip' | 'close' }[];
  currentReply?: string;
}

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  lowPerformanceMode: boolean;
  audio: AudioSettings;
  mouseSensitivity: number;
  timeScale: number;
}

export interface SaveData {
  version: number;
  savedAt: string;
  playerPos: { x: number; y: number; z: number; yaw: number };
  health: number;
  stamina: number;
  hunger: number;
  wallet: number;
  bankBalance: number;
  dirtyLoot?: number;
  transactions: BankTransaction[];
  currentOutfitId: string;
  ownedOutfits: string[];
  ownedVehicles: OwnedVehicle[];
  ownedAircraft?: string[];
  activeOwnedVehicleUid: string | null;
  weapons: Record<WeaponId, WeaponInventorySlot>;
  equippedWeapon: WeaponId;
  inventory: InventoryItem[];
  missions: Record<string, MissionRuntimeState>;
  activeMissionId: string | null;
  discoveredDistricts: DistrictId[];
  timeOfDay: number;
  weather: WeatherType;
  settings: GameSettings;
  appearance?: PlayerAppearance;
  stats?: PlayerStats;
  ownedProperties?: string[];
  safehouseUpgrades?: string[];
  radioStation?: RadioStationId;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'vehicle' | 'police' | 'npc' | 'hostile' | 'marker' | 'waypoint' | 'mission' | 'aircraft';
  color: string;
  yaw?: number;
}

export interface InteractionPrompt {
  key: string;
  label: string;
  secondaryKey?: string;
  secondaryLabel?: string;
  actionType:
    | 'enter_vehicle'
    | 'enter_interior'
    | 'exit_interior'
    | 'open_shop'
    | 'open_bank'
    | 'open_atm'
    | 'talk_npc'
    | 'rest_apartment'
    | 'rest_safehouse'
    | 'start_mission'
    | 'open_hangar';
  targetId: string;
}

export interface SocialPost {
  id: number;
  handle: string;
  text: string;
  likes: number;
  district: string;
}

export interface HeistHudState {
  active: boolean;
  shopName: string;
  progress: number; // 0..100
  lootValue: number;
  timeLeft: number;
}

export interface DriftHudState {
  active: boolean;
  points: number;
  multiplier: number;
}

export interface HUDSnapshot {
  started: boolean;
  paused: boolean;
  insideInterior: InteriorId | null;
  interiorLabel: string | null;
  districtName: string;
  timeFormatted: string;
  timeOfDay: number;
  weather: WeatherType;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  maxHunger: number;
  wallet: number;
  bankBalance: number;
  dirtyLoot: number;
  wantedLevel: number;
  wantedHeat: number;
  policeSearching: boolean;
  inMilitaryZone: boolean;
  equippedWeapon: WeaponId;
  weaponName: string;
  ammoInMag: number;
  ammoReserve: number;
  reloading: boolean;
  isAiming: boolean;
  inVehicle: boolean;
  isAircraft: boolean;
  aircraftKind?: 'prop' | 'jet' | 'heli';
  isTank: boolean;
  vehicleName: string;
  vehicleSpeedKmh: number;
  vehicleHealth: number;
  vehicleMaxHealth: number;
  vehicleGear: string;
  vehicleNitro: number;
  vehicleHasNitro: boolean;
  vehicleDrifting: boolean;
  altitudeMeters: number;
  airspeedKnots: number;
  gearDown: boolean;
  driftCombo: DriftHudState;
  stuntBanner: string | null;
  heistState: HeistHudState | null;
  radioStationName: string;
  radioStationId: RadioStationId;
  cameraMode: CameraMode;
  activeEmote: EmoteId;
  isRolling: boolean;
  isSwimming: boolean;
  isCrouching: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  prompt: InteractionPrompt | null;
  activeMission: {
    id: string;
    title: string;
    objectiveLabel: string;
    distanceMeters: number;
    timeRemaining?: number;
    stepText: string;
  } | null;
  customWaypoint: { x: number; z: number; label: string } | null;
  notification: { id: number; text: string; tone: 'info' | 'success' | 'warning' } | null;
  socialPost: SocialPost | null;
  ownedPropertyCount: number;
  physicsReady: boolean;
  minimapEntities: MinimapEntity[];
  fps: number;
}

// ---------- STATIC GAME CATALOGS ----------

export const DEFAULT_APPEARANCE: PlayerAppearance = {
  hairStyle: 'fade',
  hairColor: '#1c1917',
  shadesColor: '#09090b',
  chainStyle: 'none',
  watchStyle: 'none',
  tattooSleeve: false,
};

export const DEFAULT_STATS: PlayerStats = {
  maxHealthBonus: 0,
  maxStaminaBonus: 0,
  sprintBonus: 0,
  gymSessions: 0,
};

export const RADIO_STATIONS: RadioStationSpec[] = [
  { id: 'sunset_fm', name: 'Solana Sunset FM', genre: 'Vice Synthwave', accent: '#f472b6', bpm: 112 },
  { id: 'bay_bass', name: 'Bay Bass 98.4', genre: 'Mirage Club House', accent: '#c084fc', bpm: 126 },
  { id: 'coast_chill', name: 'Coastline Chill', genre: 'Sunset Lo-Fi', accent: '#38bdf8', bpm: 88 },
  { id: 'express_rock', name: 'Expressway Drive', genre: 'Outrun Pulse', accent: '#f59e0b', bpm: 134 },
  { id: 'off', name: 'Radio Off', genre: 'City Ambience', accent: '#71717a', bpm: 0 },
];

export const EMOTE_CATALOG: { id: EmoteId; label: string; keyHint: string }[] = [
  { id: 'wave', label: 'Coastal Wave', keyHint: '1' },
  { id: 'dance', label: 'Club Mirage Groove', keyHint: '2' },
  { id: 'phone', label: 'Check Solana Snap', keyHint: '3' },
  { id: 'flex', label: 'Beach Gym Flex', keyHint: '4' },
  { id: 'celebrate', label: 'Victory Cheer', keyHint: '5' },
  { id: 'hands_up', label: 'Hands Up', keyHint: '6' },
];

export const PROPERTIES_CATALOG: PropertySpec[] = [
  {
    id: 'prop_paloma_safehouse',
    name: 'Paloma Bluff Safehouse & Hangar',
    district: 'Paloma Bluff Compound',
    price: 0,
    dailyIncome: 1800,
    x: 218,
    z: -268,
    description: 'Included oceanfront Villa safehouse with 4-bay custom garage and coastal runway hangar.',
  },
  {
    id: 'prop_paloma_villa',
    name: 'Paloma Cliffside Villa',
    district: 'Paloma Luxury Villas',
    price: 38000,
    dailyIncome: 2200,
    x: 112,
    z: -112,
    description: 'Mediterranean ocean-view estate with infinity pool and private driveway.',
  },
  {
    id: 'prop_downtown_penthouse',
    name: 'Azure Tower Sky Penthouse',
    district: 'Downtown Financial',
    price: 52000,
    dailyIncome: 3400,
    x: -20,
    z: 26,
    description: 'Panoramic high-rise penthouse overlooking Solana Bank Plaza and the coastline.',
  },
  {
    id: 'prop_marina_berth',
    name: 'Golden Coast Marina Slip',
    district: 'Bistro & Marina Row',
    price: 24000,
    dailyIncome: 1450,
    x: 162,
    z: 30,
    description: 'Prime beachfront lounge access and charter docking yield.',
  },
  {
    id: 'prop_mirage_stake',
    name: 'Club Mirage VIP Partnership',
    district: 'Club Mirage District',
    price: 44000,
    dailyIncome: 2900,
    x: 102,
    z: 118,
    description: 'Silent partner equity in Solana Bay’s premier neon nightlife venue.',
  },
];

export const WEAPON_CATALOG: Record<WeaponId, WeaponSpec> = {
  unarmed: {
    id: 'unarmed',
    name: 'Unarmed',
    category: 'melee',
    damage: 16,
    range: 2.8,
    fireRate: 2.3,
    magSize: 0,
    reloadTime: 0,
    spread: 0,
    pellets: 1,
    nonLethal: true,
    price: 0,
    ammoPrice: 0,
    ammoPack: 0,
    color: '#a1a1aa',
    description: 'Bare hands for close-quarters melee combos.',
  },
  stun_baton: {
    id: 'stun_baton',
    name: 'Arc Stun Baton',
    category: 'melee',
    damage: 38,
    range: 3.6,
    fireRate: 1.9,
    magSize: 20,
    reloadTime: 1.2,
    spread: 0.01,
    pellets: 1,
    nonLethal: true,
    price: 350,
    ammoPrice: 40,
    ammoPack: 20,
    color: '#38bdf8',
    description: 'Non-lethal kinetic shock baton used by Solana security.',
  },
  pistol: {
    id: 'pistol',
    name: 'Viper 9 Pulse Pistol',
    category: 'sidearm',
    damage: 26,
    range: 58,
    fireRate: 3.6,
    magSize: 12,
    reloadTime: 1.25,
    spread: 0.016,
    pellets: 1,
    nonLethal: false,
    price: 600,
    ammoPrice: 60,
    ammoPack: 24,
    color: '#f59e0b',
    description: 'Compact semi-automatic tactical sidearm.',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Breaker 12 Pump',
    category: 'shotgun',
    damage: 16,
    range: 30,
    fireRate: 1.15,
    magSize: 6,
    reloadTime: 2.0,
    spread: 0.072,
    pellets: 6,
    nonLethal: false,
    price: 1400,
    ammoPrice: 95,
    ammoPack: 12,
    color: '#ef4444',
    description: 'Close-quarters spread scattergun with heavy impact.',
  },
  smg: {
    id: 'smg',
    name: 'Spectre PDW',
    category: 'smg',
    damage: 18,
    range: 48,
    fireRate: 9.8,
    magSize: 30,
    reloadTime: 1.65,
    spread: 0.034,
    pellets: 1,
    nonLethal: false,
    price: 1950,
    ammoPrice: 120,
    ammoPack: 60,
    color: '#a855f7',
    description: 'High-cadence submachine gun suited for urban pursuits.',
  },
  rifle: {
    id: 'rifle',
    name: 'Apex M4 Carbine',
    category: 'rifle',
    damage: 32,
    range: 92,
    fireRate: 6.8,
    magSize: 28,
    reloadTime: 1.9,
    spread: 0.014,
    pellets: 1,
    nonLethal: false,
    price: 3200,
    ammoPrice: 160,
    ammoPack: 56,
    color: '#22c55e',
    description: 'Long-range precision tactical carbine.',
  },
};

export const VEHICLE_CATALOG: Record<string, VehicleSpec> = {
  solaris_gt: {
    id: 'solaris_gt',
    name: 'Solaris GT Coupe',
    category: 'sports',
    price: 18500,
    topSpeed: 38,
    accel: 20,
    brake: 29,
    handling: 2.85,
    maxHealth: 120,
    width: 2.08,
    height: 1.24,
    length: 4.55,
    defaultColor: 0xe11d48,
    purchasable: true,
    driftGrip: 0.78,
    description: 'Agile twin-turbo coastal coupe tuned for Boulevard drifts.',
  },
  solaris_spyder: {
    id: 'solaris_spyder',
    name: 'Vice Coast Spyder',
    category: 'convertible',
    price: 29500,
    topSpeed: 42,
    accel: 23,
    brake: 31,
    handling: 3.0,
    maxHealth: 110,
    width: 2.12,
    height: 1.16,
    length: 4.62,
    defaultColor: 0xf43f5e,
    purchasable: true,
    driftGrip: 0.8,
    description: 'Open-top sunset roadster built for Oceanfront Hotel Strip cruising.',
  },
  katana_drift: {
    id: 'katana_drift',
    name: 'Katana RX Widebody',
    category: 'sports',
    price: 24000,
    topSpeed: 40,
    accel: 22.5,
    brake: 30,
    handling: 3.35,
    maxHealth: 115,
    width: 2.16,
    height: 1.22,
    length: 4.58,
    defaultColor: 0x06b6d4,
    purchasable: true,
    driftGrip: 0.56,
    description: 'Tuner widebody street coupe with ultra-responsive drift geometry.',
  },
  apex_s15: {
    id: 'apex_s15',
    name: 'Apex S15 Drift Spec',
    category: 'sports',
    price: 26800,
    topSpeed: 41,
    accel: 23.5,
    brake: 30,
    handling: 3.45,
    maxHealth: 115,
    width: 2.12,
    height: 1.22,
    length: 4.54,
    defaultColor: 0xa855f7,
    purchasable: true,
    driftGrip: 0.5,
    description: 'Pro-angle rear-wheel drift chassis built for infinite tire-smoking combos.',
  },
  phantom_v8: {
    id: 'phantom_v8',
    name: 'Phantom Hellfire V8',
    category: 'muscle',
    price: 22500,
    topSpeed: 42,
    accel: 24,
    brake: 28,
    handling: 2.65,
    maxHealth: 155,
    width: 2.18,
    height: 1.32,
    length: 4.78,
    defaultColor: 0xf97316,
    purchasable: true,
    driftGrip: 0.62,
    description: 'Supercharged American coastal muscle beast with brutal torque and tail-happy drifts.',
  },
  hyperion_v10: {
    id: 'hyperion_v10',
    name: 'Hyperion V10 Apex',
    category: 'supercar',
    price: 48000,
    topSpeed: 50,
    accel: 28,
    brake: 36,
    handling: 3.2,
    maxHealth: 110,
    width: 2.18,
    height: 1.12,
    length: 4.7,
    defaultColor: 0xf59e0b,
    purchasable: true,
    driftGrip: 0.85,
    description: 'Mid-engine Solana flagship supercar with razor-sharp aero.',
  },
  vipera_hyper: {
    id: 'vipera_hyper',
    name: 'Vipera Carbon Hypercar',
    category: 'hypercar',
    price: 78000,
    topSpeed: 58,
    accel: 33,
    brake: 40,
    handling: 3.35,
    maxHealth: 120,
    width: 2.22,
    height: 1.08,
    length: 4.76,
    defaultColor: 0xec4899,
    purchasable: true,
    driftGrip: 0.86,
    description: 'Track-bred twin-hybrid hypercar dominating the Coastal Expressway.',
  },
  cyber_roadster: {
    id: 'cyber_roadster',
    name: 'Volturi Zero Hyper-EV',
    category: 'hypercar',
    price: 64000,
    topSpeed: 54,
    accel: 36,
    brake: 38,
    handling: 3.25,
    maxHealth: 130,
    width: 2.16,
    height: 1.12,
    length: 4.65,
    defaultColor: 0x38bdf8,
    purchasable: true,
    driftGrip: 0.88,
    description: 'Instant-torque quad-motor electric hypercar with cybernetic aero.',
  },
  baja_trophy: {
    id: 'baja_trophy',
    name: 'Pinecrest Baja Trophy',
    category: 'pickup',
    price: 27500,
    topSpeed: 39,
    accel: 22,
    brake: 28,
    handling: 2.95,
    maxHealth: 210,
    width: 2.24,
    height: 1.72,
    length: 4.95,
    defaultColor: 0xeab308,
    purchasable: true,
    driftGrip: 0.68,
    description: 'Long-travel desert & forest rally trophy truck tuned for dunes and stunt ramps.',
  },
  dune_prowler: {
    id: 'dune_prowler',
    name: 'Golden Coast Buggy',
    category: 'buggy',
    price: 12800,
    topSpeed: 34,
    accel: 21,
    brake: 26,
    handling: 3.25,
    maxHealth: 135,
    width: 1.95,
    height: 1.42,
    length: 3.8,
    defaultColor: 0x84cc16,
    purchasable: true,
    driftGrip: 0.72,
    description: 'Roll-cage sand & boardwalk off-roader with springy suspension.',
  },
  sovereign_exec: {
    id: 'sovereign_exec',
    name: 'Sovereign Armored VIP',
    category: 'suv',
    price: 34000,
    topSpeed: 34,
    accel: 17.5,
    brake: 25,
    handling: 2.25,
    maxHealth: 280,
    width: 2.28,
    height: 1.88,
    length: 5.15,
    defaultColor: 0x18181b,
    purchasable: true,
    driftGrip: 0.9,
    description: 'Reinforced executive luxury cruiser that shrugs off roadblocks.',
  },
  meridian_lx: {
    id: 'meridian_lx',
    name: 'Meridian LX Sedan',
    category: 'sedan',
    price: 6500,
    topSpeed: 27,
    accel: 13.5,
    brake: 22,
    handling: 2.25,
    maxHealth: 120,
    width: 1.95,
    height: 1.42,
    length: 4.6,
    defaultColor: 0x3b82f6,
    purchasable: true,
    driftGrip: 0.85,
    description: 'Dependable four-door commuter sedan.',
  },
  compact_hatch: {
    id: 'compact_hatch',
    name: 'Bayside GT-Hatch',
    category: 'hatchback',
    price: 7800,
    topSpeed: 31,
    accel: 16.5,
    brake: 25,
    handling: 2.75,
    maxHealth: 115,
    width: 1.88,
    height: 1.42,
    length: 4.05,
    defaultColor: 0x2563eb,
    purchasable: true,
    driftGrip: 0.82,
    description: 'Nimble turbocharged 5-door hot hatchback ideal for tight downtown streets.',
  },
  coastal_van: {
    id: 'coastal_van',
    name: 'Solana Touring Van',
    category: 'van',
    price: 11800,
    topSpeed: 25,
    accel: 12,
    brake: 19,
    handling: 1.85,
    maxHealth: 195,
    width: 2.12,
    height: 2.02,
    length: 5.15,
    defaultColor: 0xe2e8f0,
    purchasable: true,
    driftGrip: 0.88,
    description: 'Spacious coastal passenger & crew van built for highway hauls.',
  },
  kodiak_suv: {
    id: 'kodiak_suv',
    name: 'Kodiak Horizon SUV',
    category: 'suv',
    price: 14000,
    topSpeed: 29,
    accel: 14.5,
    brake: 21,
    handling: 2.05,
    maxHealth: 175,
    width: 2.2,
    height: 1.82,
    length: 4.9,
    defaultColor: 0x10b981,
    purchasable: true,
    driftGrip: 0.88,
    description: 'Heavy luxury utility cruiser built to soak up impacts.',
  },
  rancher_4x4: {
    id: 'rancher_4x4',
    name: 'Rancher 4x4 Pickup',
    category: 'pickup',
    price: 11200,
    topSpeed: 28,
    accel: 15,
    brake: 20,
    handling: 2.1,
    maxHealth: 165,
    width: 2.15,
    height: 1.75,
    length: 5.1,
    defaultColor: 0xd97706,
    purchasable: true,
    driftGrip: 0.82,
    description: 'Rugged flatbed utility truck for industrial and beach runs.',
  },
  zephyr_r6: {
    id: 'zephyr_r6',
    name: 'Zephyr R6 Streetbike',
    category: 'motorcycle',
    price: 9200,
    topSpeed: 44,
    accel: 27,
    brake: 31,
    handling: 3.7,
    maxHealth: 75,
    width: 0.9,
    height: 1.15,
    length: 2.3,
    defaultColor: 0x06b6d4,
    purchasable: true,
    driftGrip: 0.82,
    description: 'Ultra-nimble sport motorcycle that leans deep into city corners.',
  },
  activa_scooter: {
    id: 'activa_scooter',
    name: 'Activa 6G Scooter',
    category: 'motorcycle',
    price: 2400,
    topSpeed: 31,
    accel: 19.5,
    brake: 26,
    handling: 4.15,
    maxHealth: 85,
    width: 0.78,
    height: 1.12,
    length: 1.92,
    defaultColor: 0xe2e8f0,
    purchasable: true,
    driftGrip: 0.76,
    description: 'Iconic step-through Activa 6G commuter scooter with razor-sharp traffic agility and endless nitro.',
  },
  ducati_superbike: {
    id: 'ducati_superbike',
    name: 'Corsa V4 Superbike',
    category: 'motorcycle',
    price: 21500,
    topSpeed: 56,
    accel: 34,
    brake: 36,
    handling: 3.9,
    maxHealth: 82,
    width: 0.88,
    height: 1.14,
    length: 2.26,
    defaultColor: 0xdc2626,
    purchasable: true,
    driftGrip: 0.85,
    description: 'Aero-winged V4 superbike engineered for blistering coastal highway sprints.',
  },
  royal_cruiser: {
    id: 'royal_cruiser',
    name: 'Heritage 350 Cruiser',
    category: 'motorcycle',
    price: 7400,
    topSpeed: 37,
    accel: 21,
    brake: 27,
    handling: 3.35,
    maxHealth: 105,
    width: 0.94,
    height: 1.16,
    length: 2.38,
    defaultColor: 0x1c1917,
    purchasable: true,
    driftGrip: 0.78,
    description: 'Classic chrome-trimmed 350cc thumper cruiser built for sunlit coastal rides.',
  },
  dirt_motocross: {
    id: 'dirt_motocross',
    name: 'Enduro 450 Dirtbike',
    category: 'motorcycle',
    price: 8900,
    topSpeed: 41,
    accel: 28,
    brake: 29,
    handling: 4.05,
    maxHealth: 95,
    width: 0.86,
    height: 1.24,
    length: 2.24,
    defaultColor: 0x16a34a,
    purchasable: true,
    driftGrip: 0.65,
    description: 'High-suspension motocross trail bike tuned for canyon hills, dunes, and big-air ramps.',
  },
  gt3_track: {
    id: 'gt3_track',
    name: 'Valkyrie GT3 RS',
    category: 'supercar',
    price: 56000,
    topSpeed: 54,
    accel: 31,
    brake: 39,
    handling: 3.45,
    maxHealth: 130,
    width: 2.18,
    height: 1.14,
    length: 4.66,
    defaultColor: 0x15803d,
    purchasable: true,
    driftGrip: 0.84,
    description: 'Motorsport flat-six track coupe with swan-neck GT wing and razor-sharp cornering.',
  },
  drift_skyline: {
    id: 'drift_skyline',
    name: 'R34 Midnight GTR',
    category: 'sports',
    price: 34500,
    topSpeed: 47,
    accel: 27.5,
    brake: 33,
    handling: 3.55,
    maxHealth: 135,
    width: 2.08,
    height: 1.24,
    length: 4.62,
    defaultColor: 0x1d4ed8,
    purchasable: true,
    driftGrip: 0.54,
    description: 'Twin-turbo inline-six street icon calibrated for endless high-angle drifts.',
  },
  g_wagon_lux: {
    id: 'g_wagon_lux',
    name: 'Monarch G63 4x4',
    category: 'suv',
    price: 44000,
    topSpeed: 39,
    accel: 22,
    brake: 28,
    handling: 2.55,
    maxHealth: 295,
    width: 2.26,
    height: 1.94,
    length: 4.92,
    defaultColor: 0x27272a,
    purchasable: true,
    driftGrip: 0.86,
    description: 'Twin-turbo V8 executive off-roader with commanding road presence and unstoppable durability.',
  },
  classic_roadster: {
    id: 'classic_roadster',
    name: 'Monaco 250 Spyder',
    category: 'convertible',
    price: 38000,
    topSpeed: 44,
    accel: 24.5,
    brake: 31,
    handling: 3.1,
    maxHealth: 115,
    width: 2.02,
    height: 1.14,
    length: 4.52,
    defaultColor: 0x991b1b,
    purchasable: true,
    driftGrip: 0.78,
    description: 'Timeless open-top Italian coastal grand tourer finished in deep clearcoat lacquer.',
  },
  hyper_f1: {
    id: 'hyper_f1',
    name: 'Apex Monza V12',
    category: 'hypercar',
    price: 92000,
    topSpeed: 62,
    accel: 37,
    brake: 42,
    handling: 3.55,
    maxHealth: 125,
    width: 2.24,
    height: 1.06,
    length: 4.82,
    defaultColor: 0xf59e0b,
    purchasable: true,
    driftGrip: 0.88,
    description: 'Flagship V12 carbon track hypercar capable of shattering 300+ km/h with endless nitro.',
  },
  metro_bus: {
    id: 'metro_bus',
    name: 'Solana Transit Bus',
    category: 'bus',
    price: 35000,
    topSpeed: 21,
    accel: 9,
    brake: 16,
    handling: 1.45,
    maxHealth: 290,
    width: 2.55,
    height: 2.85,
    length: 9.2,
    defaultColor: 0x0ea5e9,
    purchasable: false,
    description: 'Full-size municipal passenger coach.',
  },
  bay_taxi: {
    id: 'bay_taxi',
    name: 'Solana Cab',
    category: 'taxi',
    price: 8500,
    topSpeed: 29,
    accel: 15.5,
    brake: 24,
    handling: 2.45,
    maxHealth: 135,
    width: 1.98,
    height: 1.48,
    length: 4.65,
    defaultColor: 0xeab308,
    purchasable: true,
    description: 'Iconic yellow city taxi ready for passenger shifts.',
  },
  sbpd_interceptor: {
    id: 'sbpd_interceptor',
    name: 'SBPD Interceptor',
    category: 'police',
    price: 0,
    topSpeed: 40,
    accel: 22,
    brake: 30,
    handling: 2.85,
    maxHealth: 195,
    width: 2.08,
    height: 1.5,
    length: 4.8,
    defaultColor: 0x18181b,
    purchasable: false,
    description: 'High-pursuit Solana Bay Police Department cruiser.',
  },
  med_ambulance: {
    id: 'med_ambulance',
    name: 'Solana EMS Unit',
    category: 'ambulance',
    price: 0,
    topSpeed: 26,
    accel: 13,
    brake: 20,
    handling: 1.85,
    maxHealth: 220,
    width: 2.35,
    height: 2.45,
    length: 5.9,
    defaultColor: 0xf8fafc,
    purchasable: false,
    description: 'Emergency medical response ambulance.',
  },
  cargo_hauler: {
    id: 'cargo_hauler',
    name: 'Pacific Delivery Truck',
    category: 'truck',
    price: 16000,
    topSpeed: 23,
    accel: 10,
    brake: 17,
    handling: 1.6,
    maxHealth: 250,
    width: 2.4,
    height: 2.65,
    length: 6.6,
    defaultColor: 0xe2e8f0,
    purchasable: true,
    description: 'Box-frame logistics truck serving the Port and Mall.',
  },
  rhino_tank: {
    id: 'rhino_tank',
    name: 'Rhino-X Heavy Tank',
    category: 'tank',
    price: 0,
    topSpeed: 20,
    accel: 11,
    brake: 24,
    handling: 1.35,
    maxHealth: 850,
    width: 3.4,
    height: 2.55,
    length: 6.4,
    defaultColor: 0x3f4a3c,
    purchasable: false,
    driftGrip: 0.95,
    description: 'Fort Solana composite-armored battle tank with rotating turret & high-explosive cannon (Left Click / Q).',
  },
  skyhawk_prop: {
    id: 'skyhawk_prop',
    name: 'Skyhawk Coastal Prop',
    category: 'plane',
    price: 45000,
    topSpeed: 64,
    accel: 16,
    brake: 18,
    handling: 1.8,
    maxHealth: 180,
    width: 7.4,
    height: 2.3,
    length: 6.2,
    defaultColor: 0xf8fafc,
    purchasable: true,
    isAircraft: true,
    aircraftKind: 'prop',
    stallSpeed: 18,
    liftFactor: 1.15,
    rollRate: 1.75,
    description: 'Agile coastal bush & stunt prop plane. Needs a short runway roll to lift off cleanly.',
  },
  executive_jet: {
    id: 'executive_jet',
    name: 'Solana Premier Jet',
    category: 'jet',
    price: 88000,
    topSpeed: 92,
    accel: 24,
    brake: 22,
    handling: 1.6,
    maxHealth: 240,
    width: 8.6,
    height: 2.8,
    length: 8.4,
    defaultColor: 0xe2e8f0,
    purchasable: true,
    isAircraft: true,
    aircraftKind: 'jet',
    stallSpeed: 24,
    liftFactor: 1.25,
    rollRate: 1.55,
    description: 'Twin-turbine executive jet cruising high above Golden Coast & Pinecrest peaks.',
  },
  valkyrie_jet: {
    id: 'valkyrie_jet',
    name: 'Valkyrie F-22 Stealth Jet',
    category: 'jet',
    price: 0,
    topSpeed: 122,
    accel: 34,
    brake: 25,
    handling: 2.3,
    maxHealth: 320,
    width: 9.0,
    height: 2.7,
    length: 9.2,
    defaultColor: 0x334155,
    purchasable: false,
    isAircraft: true,
    aircraftKind: 'jet',
    stallSpeed: 22,
    liftFactor: 1.45,
    rollRate: 2.4,
    description: 'Supersonic Fort Solana stealth air-superiority fighter with dual afterburners (Shift).',
  },
  patrol_heli: {
    id: 'patrol_heli',
    name: 'Coastline Rotorcraft',
    category: 'helicopter',
    price: 62000,
    topSpeed: 54,
    accel: 18,
    brake: 18,
    handling: 2.1,
    maxHealth: 210,
    width: 3.2,
    height: 2.8,
    length: 7.4,
    defaultColor: 0x0f172a,
    purchasable: true,
    isAircraft: true,
    aircraftKind: 'heli',
    stallSpeed: 0,
    liftFactor: 1.0,
    rollRate: 1.4,
    description: 'Vertical-takeoff twin-turbine helicopter. Hold Space to ascend, C to descend.',
  },
};

export const OUTFIT_CATALOG: OutfitSpec[] = [
  {
    id: 'coastal_casual',
    name: 'Solana Starter',
    price: 0,
    jacketColor: '#2c3e50',
    shirtColor: '#f5f2eb',
    pantsColor: '#1f2937',
    shoeColor: '#d6d3d1',
    hairColor: '#1c1917',
    hatColor: null,
    description: 'Slate coastal overshirt with off-white tee and dark denim.',
  },
  {
    id: 'sunset_linen',
    name: 'Sunset Linen Suit',
    price: 450,
    jacketColor: '#f4f4f5',
    shirtColor: '#fb7185',
    pantsColor: '#e4e4e7',
    shoeColor: '#78350f',
    hairColor: '#1c1917',
    hatColor: null,
    description: 'Crisp white resort blazer over coral silk.',
  },
  {
    id: 'vice_tropical',
    name: 'Vice Beach Silk',
    price: 620,
    jacketColor: '#ec4899',
    shirtColor: '#22d3ee',
    pantsColor: '#f8fafc',
    shoeColor: '#f472b6',
    hairColor: '#1c1917',
    hatColor: null,
    description: 'Signature flamingo-pink coastal jacket with cyan resort tee.',
  },
  {
    id: 'midnight_driver',
    name: 'Midnight Driver',
    price: 750,
    jacketColor: '#18181b',
    shirtColor: '#f59e0b',
    pantsColor: '#27272a',
    shoeColor: '#09090b',
    hairColor: '#1c1917',
    hatColor: '#18181b',
    description: 'Matte obsidian leather jacket and amber tee.',
  },
  {
    id: 'marina_preppy',
    name: 'Yacht Club Blazer',
    price: 1100,
    jacketColor: '#1e3a8a',
    shirtColor: '#ffffff',
    pantsColor: '#d6d3d1',
    shoeColor: '#7c2d12',
    hairColor: '#451a03',
    hatColor: '#f8fafc',
    description: 'Tailored navy marina blazer with cream chinos.',
  },
  {
    id: 'street_runner',
    name: 'Bayside Techwear',
    price: 920,
    jacketColor: '#0f766e',
    shirtColor: '#18181b',
    pantsColor: '#3f3f46',
    shoeColor: '#2dd4bf',
    hairColor: '#09090b',
    hatColor: '#0f766e',
    description: 'Weatherproof utility windbreaker and tactical cargos.',
  },
  {
    id: 'club_mirage',
    name: 'Mirage Velvet',
    price: 1650,
    jacketColor: '#7e22ce',
    shirtColor: '#18181b',
    pantsColor: '#09090b',
    shoeColor: '#fafafa',
    hairColor: '#1c1917',
    hatColor: null,
    description: 'VIP nightclub velvet jacket for the Neon Strip.',
  },
  {
    id: 'executive_gold',
    name: 'Financial Executive',
    price: 2400,
    jacketColor: '#334155',
    shirtColor: '#e0f2fe',
    pantsColor: '#1e293b',
    shoeColor: '#0f172a',
    hairColor: '#1c1917',
    hatColor: null,
    description: 'Sharp charcoal three-piece Downtown tailored suit.',
  },
  {
    id: 'gym_athletic',
    name: 'Iron Coast Athletics',
    price: 540,
    jacketColor: '#dc2626',
    shirtColor: '#18181b',
    pantsColor: '#18181b',
    shoeColor: '#f97316',
    hairColor: '#1c1917',
    hatColor: '#dc2626',
    description: 'Lightweight beachfront training tracksuit and running kicks.',
  },
  {
    id: 'fort_tac_ops',
    name: 'Fort Solana Flight Suit',
    price: 1850,
    jacketColor: '#3f4a3c',
    shirtColor: '#18181b',
    pantsColor: '#3f4a3c',
    shoeColor: '#09090b',
    hairColor: '#1c1917',
    hatColor: '#27272a',
    description: 'Olive tactical pilot jumpsuit issued at Fort Solana Airbase.',
  },
];

export const SHOP_ITEM_CATALOG: ShopItem[] = [
  // Restaurant
  {
    id: 'bistro_paella',
    name: 'Coastal Seafood Paella',
    shop: 'restaurant',
    price: 38,
    category: 'food',
    healthRestore: 35,
    hungerRestore: 65,
    description: 'Fresh saffron rice with grilled snapper and prawns.',
  },
  {
    id: 'bistro_steak',
    name: 'Prime Ribeye & Greens',
    shop: 'restaurant',
    price: 55,
    category: 'food',
    healthRestore: 55,
    hungerRestore: 85,
    description: 'Char-grilled ribeye that fully restores energy.',
  },
  {
    id: 'bistro_espresso',
    name: 'Solana Roast Espresso',
    shop: 'restaurant',
    price: 14,
    category: 'food',
    staminaRestore: 100,
    hungerRestore: 15,
    description: 'Double-shot coastal roast for instant sprint stamina.',
  },
  {
    id: 'bistro_tacos',
    name: 'Baja Fish Tacos',
    shop: 'restaurant',
    price: 22,
    category: 'food',
    healthRestore: 20,
    hungerRestore: 45,
    description: 'Crispy Mahi tacos with lime crema.',
  },
  // Vice Beach Coffee & Juice Bar
  {
    id: 'coffee_coldbrew',
    name: 'Vice Nitro Cold Brew',
    shop: 'coffee',
    price: 16,
    category: 'drink',
    staminaRestore: 100,
    hungerRestore: 15,
    healthRestore: 10,
    description: 'Velvety nitro-infused espresso poured over crystal ice.',
  },
  {
    id: 'coffee_mango',
    name: 'Solana Sunset Smoothie',
    shop: 'coffee',
    price: 19,
    category: 'drink',
    healthRestore: 30,
    hungerRestore: 35,
    staminaRestore: 60,
    description: 'Chilled mango, passionfruit, and coconut beach blend.',
  },
  {
    id: 'coffee_matcha',
    name: 'Iced Coastal Matcha',
    shop: 'coffee',
    price: 18,
    category: 'drink',
    staminaRestore: 90,
    healthRestore: 20,
    hungerRestore: 20,
    description: 'Ceremonial green tea latte popular along the Boardwalk.',
  },
  {
    id: 'coffee_croissant',
    name: 'Almond Butter Croissant',
    shop: 'coffee',
    price: 12,
    category: 'food',
    hungerRestore: 40,
    healthRestore: 15,
    description: 'Warm flaky pastry baked every morning at sunrise.',
  },
  // Club Mirage VIP Bar
  {
    id: 'club_mocktail',
    name: 'Neon Mirage Spritz',
    shop: 'nightclub',
    price: 45,
    category: 'drink',
    healthRestore: 35,
    staminaRestore: 100,
    hungerRestore: 20,
    description: 'Signature glowing citrus elixir from the Club Mirage VIP lounge.',
  },
  {
    id: 'club_bottle',
    name: 'Solana Gold Reserve Service',
    shop: 'nightclub',
    price: 280,
    category: 'drink',
    healthRestore: 100,
    staminaRestore: 100,
    hungerRestore: 80,
    description: 'Full VIP table service restoring health, stamina, and morale.',
  },
  // Convenience store
  {
    id: 'snack_bar',
    name: 'Protein Trail Bar',
    shop: 'convenience',
    price: 12,
    category: 'snack',
    hungerRestore: 30,
    staminaRestore: 40,
    description: 'Portable nutrition bar stored in your inventory.',
  },
  {
    id: 'energy_volt',
    name: 'Volt Surge Drink',
    shop: 'convenience',
    price: 18,
    category: 'snack',
    staminaRestore: 100,
    hungerRestore: 10,
    description: 'Instant stamina refill when sprinting across town.',
  },
  {
    id: 'first_aid',
    name: 'Compact Medkit',
    shop: 'convenience',
    price: 85,
    category: 'medical',
    healthRestore: 65,
    description: 'Field trauma bandages to restore 65 HP anytime.',
  },
  // Electronics store
  {
    id: 'elec_phone',
    name: 'Solana OS Pro Phone',
    shop: 'electronics',
    price: 650,
    category: 'electronics',
    description: 'Encrypted handheld with citywide waypoint telemetry & Solana Snap.',
  },
  {
    id: 'elec_scanner',
    name: 'SBPD Radio Scanner',
    shop: 'electronics',
    price: 1200,
    category: 'electronics',
    description: 'Displays police patrols clearly on your city radar.',
  },
  {
    id: 'elec_kevlar',
    name: 'Composite Armor Vest',
    shop: 'electronics',
    price: 950,
    category: 'medical',
    healthRestore: 100,
    description: 'Reinforces vitality and heals you to full capacity.',
  },
  {
    id: 'elec_audio',
    name: 'Studio Wireless Deck',
    shop: 'electronics',
    price: 420,
    category: 'electronics',
    description: 'High-fidelity coastal synthwave audio unit.',
  },
  // Military Surplus Store
  {
    id: 'surplus_trauma',
    name: 'Combat Field Trauma Kit',
    shop: 'surplus',
    price: 160,
    category: 'tactical',
    healthRestore: 100,
    staminaRestore: 60,
    description: 'Military-grade restorative trauma pack for intense firefights.',
  },
  {
    id: 'surplus_ration',
    name: 'Spec-Ops MRE Pack',
    shop: 'surplus',
    price: 45,
    category: 'tactical',
    hungerRestore: 100,
    staminaRestore: 80,
    description: 'High-calorie tactical ration that tops up hunger and stamina.',
  },
  {
    id: 'surplus_adrenaline',
    name: 'Valkyrie Stamina Injector',
    shop: 'surplus',
    price: 110,
    category: 'tactical',
    staminaRestore: 100,
    healthRestore: 35,
    description: 'Instant emergency endurance boost.',
  },
  // Neon Coast Arcade
  {
    id: 'arcade_soda',
    name: 'Pixel Fizz Berry Soda',
    shop: 'arcade',
    price: 10,
    category: 'drink',
    staminaRestore: 85,
    hungerRestore: 20,
    description: 'Retro neon energy soda served at Neon Coast Arcade.',
  },
  {
    id: 'arcade_pizza',
    name: 'Neon Slice Combo',
    shop: 'arcade',
    price: 20,
    category: 'food',
    healthRestore: 25,
    hungerRestore: 60,
    description: 'Hot pepperoni slices straight from the arcade counter.',
  },
];

export const DISTRICT_ZONES: DistrictZone[] = [
  { id: 'downtown', name: 'Downtown Financial', subtitle: 'Skyscrapers & Commerce', minX: -90, maxX: 60, minZ: -90, maxZ: 50, color: '#38bdf8' },
  { id: 'bank_plaza', name: 'Solana Bank Plaza', subtitle: 'Central Financial Core', minX: -25, maxX: 35, minZ: -35, maxZ: 25, color: '#eab308' },
  { id: 'hotel_strip', name: 'Oceanfront Hotel Strip', subtitle: 'Art Deco Resorts', minX: 60, maxX: 155, minZ: -110, maxZ: 70, color: '#f472b6' },
  { id: 'nightclub', name: 'Club Mirage District', subtitle: 'Neon Nightlife', minX: 60, maxX: 145, minZ: 70, maxZ: 155, color: '#c084fc' },
  { id: 'safehouse_villa', name: 'Paloma Bluff Safehouse', subtitle: 'Private Villa, Garage & Hangar', minX: 180, maxX: 340, minZ: -380, maxZ: -195, color: '#2dd4bf' },
  { id: 'dunes_cape', name: 'Golden Dunes Cape', subtitle: 'Rolling Coastal Sand Dunes', minX: 185, maxX: 280, minZ: 180, maxZ: 340, color: '#f59e0b' },
  { id: 'lighthouse_point', name: 'Lighthouse Point', subtitle: 'Southern Coastal Beacon', minX: 175, maxX: 275, minZ: 340, maxZ: 450, color: '#fde047' },
  { id: 'beach', name: 'Golden Coast Beach', subtitle: 'Shoreline & Boardwalk', minX: 155, maxX: 320, minZ: -195, maxZ: 180, color: '#fbbf24' },
  { id: 'villas', name: 'Paloma Luxury Villas', subtitle: 'Hillside Estates', minX: 20, maxX: 165, minZ: -260, maxZ: -110, color: '#34d399' },
  { id: 'residential', name: 'Vista Residential', subtitle: 'Apartments & Parks', minX: -185, maxX: -90, minZ: -110, maxZ: 70, color: '#60a5fa' },
  { id: 'suburbs', name: 'Palm Suburbs', subtitle: 'Quiet Neighborhoods', minX: -245, maxX: -90, minZ: -245, maxZ: -110, color: '#4ade80' },
  { id: 'mall', name: 'Bayside Shopping Mall', subtitle: 'Retail & Dealership', minX: -90, maxX: 20, minZ: -220, maxZ: -90, color: '#fb923c' },
  { id: 'pawn_district', name: 'Bayside Pawn & Arcade', subtitle: 'Fence & Retro Strip', minX: -235, maxX: -90, minZ: 245, maxZ: 340, color: '#f43f5e' },
  { id: 'police_hq', name: 'SBPD Headquarters', subtitle: 'Law Enforcement Precinct', minX: -140, maxX: -50, minZ: 50, maxZ: 135, color: '#3b82f6' },
  { id: 'hospital', name: 'Solana General Hospital', subtitle: 'Trauma & Medical Center', minX: -50, maxX: 60, minZ: 50, maxZ: 145, color: '#f87171' },
  { id: 'bistro_row', name: 'Bistro & Marina Row', subtitle: 'Dining & Cafes', minX: 40, maxX: 145, minZ: -20, maxZ: 70, color: '#fb7185' },
  { id: 'gas_station', name: 'Expressway Service Hub', subtitle: 'Fuel & Convenience', minX: -225, maxX: -120, minZ: -10, maxZ: 75, color: '#facc15' },
  { id: 'industrial', name: 'Westside Industrial', subtitle: 'Warehouses & Garages', minX: -250, maxX: -90, minZ: 100, maxZ: 245, color: '#94a3b8' },
  { id: 'port', name: 'Solana Commercial Port', subtitle: 'Docks & Cargo Cranes', minX: 40, maxX: 175, minZ: 155, maxZ: 310, color: '#22d3ee' },
  { id: 'airport', name: 'Solana Intl. Airport', subtitle: 'Runways & Aviation Charter', minX: -90, maxX: 40, minZ: 155, maxZ: 455, color: '#a78bfa' },
  { id: 'military_base', name: 'Fort Solana Airbase', subtitle: 'RESTRICTED MILITARY ZONE', minX: -535, maxX: -258, minZ: 140, maxZ: 510, color: '#ef4444' },
  { id: 'pinecrest_forest', name: 'Pinecrest Coastal Forest', subtitle: 'Wilderness, Trails & Hills', minX: -545, maxX: -255, minZ: -520, maxZ: 138, color: '#15803d' },
  { id: 'underground_parking', name: 'Central Sub-Level Garage', subtitle: 'Underground Parking', minX: -85, maxX: -35, minZ: -85, maxZ: -35, color: '#a1a1aa' },
  { id: 'emerald_cay', name: 'Emerald Cay Island', subtitle: 'Offshore Resort & Causeway Bridge', minX: 275, maxX: 520, minZ: -150, maxZ: 240, color: '#10b981' },
  { id: 'north_canyon', name: 'North Canyon Ridge', subtitle: 'High-Speed Mountain Highway & Turbines', minX: -540, maxX: 200, minZ: -740, maxZ: -310, color: '#d97706' },
  { id: 'highway', name: 'Coastal Expressway', subtitle: 'Ring Highway', minX: -780, maxX: 540, minZ: -780, maxZ: 760, color: '#71717a' },
];

export interface DistrictSpawnPreset {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export const SPAWN_DISTRICTS: DistrictSpawnPreset[] = [
  {
    id: 'bistro_plaza',
    name: 'Oceanfront Bistro & Marina',
    subtitle: 'Coastal boulevard, Activa scooter & starter sports car',
    x: 64,
    y: 0,
    z: 22,
    yaw: -Math.PI / 2,
  },
  {
    id: 'emerald_cay_spawn',
    name: 'Emerald Cay Island',
    subtitle: 'Offshore tropical island, bridge causeway & mega jump',
    x: 375,
    y: 1.5,
    z: 24,
    yaw: Math.PI / 2,
  },
  {
    id: 'north_canyon_spawn',
    name: 'North Canyon Expressway',
    subtitle: 'Sweeping mountain straightaway & wind ridge overlook',
    x: 0,
    y: 0,
    z: -420,
    yaw: 0,
  },
  {
    id: 'downtown_core',
    name: 'Downtown Financial Core',
    subtitle: 'High-rise avenues & Bank Plaza',
    x: -12,
    y: 0,
    z: -14,
    yaw: 0,
  },
  {
    id: 'waterfront_beach',
    name: 'Golden Coast Promenade',
    subtitle: 'Ocean boardwalk, surf & coastal highway',
    x: 164,
    y: 0,
    z: -18,
    yaw: 0,
  },
  {
    id: 'industrial_port',
    name: 'Westside Industrial & Docks',
    subtitle: 'Warehouses, alleys & customs garage',
    x: -176,
    y: 0,
    z: 112,
    yaw: Math.PI,
  },
  {
    id: 'paloma_overlook',
    name: 'Paloma Bluff Overlook',
    subtitle: 'Hillside villas & coastal hangar',
    x: 206,
    y: 2.2,
    z: -242,
    yaw: Math.PI,
  },
];

export const MISSIONS_CATALOG: MissionDef[] = [
  {
    id: 'story_01_arrival',
    title: 'Chapter 1: Solana Welcome',
    category: 'story',
    giverName: 'Elena Vance',
    description:
      'Meet your contact Elena Vance near the Marina Bistro, verify your account at Solana National Bank, and check in at your Paloma Bluff Safehouse Villa.',
    startLocation: { x: 82, z: 22, name: 'Oceanfront Bistro Plaza' },
    reward: 2800,
    objectives: [
      { id: 'obj_1', label: 'Meet Elena Vance at Oceanfront Bistro Plaza', targetX: 82, targetY: 0, targetZ: 22, radius: 9, type: 'goto' },
      { id: 'obj_2', label: 'Visit Solana National Bank in Downtown to verify your account', targetX: 24, targetY: 0, targetZ: -12, radius: 10, type: 'goto' },
      { id: 'obj_3', label: 'Drive north along the beach road to your Paloma Safehouse Villa', targetX: 214, targetY: 2.2, targetZ: -250, radius: 12, type: 'goto' },
    ],
  },
  {
    id: 'story_02_courier',
    title: 'Chapter 2: Encrypted Courier',
    category: 'story',
    giverName: 'Marcus Chen',
    description:
      'Collect the sealed ledger case from Solana National Bank and deliver it to the Commercial Port shipping office before time expires.',
    startLocation: { x: 24, z: -12, name: 'Solana National Bank' },
    reward: 4800,
    timeLimit: 130,
    objectives: [
      { id: 'obj_1', label: 'Pick up the encrypted drive at Solana Bank Plaza', targetX: 24, targetY: 0, targetZ: -12, radius: 10, type: 'goto' },
      { id: 'obj_2', label: 'Pass the Downtown Checkpoint near Hospital Avenue', targetX: 40, targetY: 0, targetZ: 80, radius: 14, type: 'drive_checkpoint' },
      { id: 'obj_3', label: 'Deliver the drive to Solana Commercial Port Pier 4', targetX: 112, targetY: 0, targetZ: 205, radius: 13, type: 'goto' },
    ],
  },
  {
    id: 'story_03_circuit',
    title: 'Chapter 3: Midnight Expressway',
    category: 'race',
    giverName: 'Sora Takahashi',
    description:
      'Prove your driving skill in an underground checkpoint circuit sweeping from Club Mirage through the Villas and back to Downtown.',
    startLocation: { x: 105, z: 105, name: 'Club Mirage Strip' },
    reward: 6500,
    timeLimit: 115,
    objectives: [
      { id: 'rc_1', label: 'Checkpoint 1: Oceanfront Boulevard North', targetX: 120, targetY: 0, targetZ: -40, radius: 15, type: 'drive_checkpoint' },
      { id: 'rc_2', label: 'Checkpoint 2: Paloma Luxury Villas Overlook', targetX: 80, targetY: 0, targetZ: -160, radius: 15, type: 'drive_checkpoint' },
      { id: 'rc_3', label: 'Checkpoint 3: Bayside Mall Straightaway', targetX: -40, targetY: 0, targetZ: -160, radius: 15, type: 'drive_checkpoint' },
      { id: 'rc_4', label: 'Checkpoint 4: Vista West Avenue', targetX: -160, targetY: 0, targetZ: -40, radius: 15, type: 'drive_checkpoint' },
      { id: 'rc_5', label: 'Finish Line: Club Mirage Plaza', targetX: 105, targetY: 0, targetZ: 105, radius: 16, type: 'drive_checkpoint' },
    ],
  },
  {
    id: 'story_04_harbor',
    title: 'Chapter 4: Harbor Standoff',
    category: 'story',
    giverName: 'Elena Vance',
    description:
      'The Crimson Tide crew hijacked a shipment in Westside Industrial. Neutralize their sentries, secure the manifest, and return to Club Mirage.',
    startLocation: { x: -160, z: 180, name: 'Westside Industrial Yard' },
    reward: 9500,
    objectives: [
      { id: 'hb_1', label: 'Infiltrate the Westside Industrial Container Yard', targetX: -160, targetY: 0, targetZ: 180, radius: 18, type: 'goto' },
      { id: 'hb_2', label: 'Neutralize 3 Crimson Tide sentries at the yard', targetX: -160, targetY: 0, targetZ: 180, radius: 48, type: 'neutralize', requiredCount: 3 },
      { id: 'hb_3', label: 'Return the recovered manifest to Club Mirage', targetX: 102, targetY: 0, targetZ: 118, radius: 12, type: 'goto' },
    ],
  },
  {
    id: 'story_05_mirage_vip',
    title: 'Chapter 5: Mirage VIP Escort',
    category: 'story',
    giverName: 'Sora Takahashi',
    description:
      'Pick up a high-profile music producer from Grand Palm Hotel, swing past Aurelia Jewelers, and arrive at Club Mirage VIP entrance in style.',
    startLocation: { x: 105, z: -42, name: 'Grand Palm Hotel' },
    reward: 7800,
    timeLimit: 110,
    objectives: [
      { id: 'vip_1', label: 'Meet the VIP guest at Grand Palm Hotel', targetX: 105, targetY: 0, targetZ: -42, radius: 14, type: 'goto' },
      { id: 'vip_2', label: 'Stop by Aurelia Luxury Jewelers on Downtown Strip', targetX: 38, targetY: 0, targetZ: -46, radius: 14, type: 'goto' },
      { id: 'vip_3', label: 'Drop off the VIP at Club Mirage Nightclub', targetX: 102, targetY: 0, targetZ: 118, radius: 14, type: 'goto' },
    ],
  },
  {
    id: 'story_06_military_heist',
    title: 'Chapter 6: Operation Valkyrie',
    category: 'heist',
    giverName: 'Elena Vance',
    description:
      'Breach the restricted Fort Solana Military Airbase, steal the prototype Valkyrie F-22 Stealth Jet off the main runway, and fly it back to your Paloma Coastal Hangar.',
    startLocation: { x: -275, z: 220, name: 'Fort Solana North Gate' },
    reward: 22000,
    objectives: [
      { id: 'mil_1', label: 'Breach Fort Solana Restricted Airbase perimeter', targetX: -340, targetY: 0, targetZ: 245, radius: 22, type: 'goto' },
      { id: 'mil_2', label: 'Reach the Valkyrie Stealth Jet on Fort Solana Runway', targetX: -395, targetY: 0, targetZ: 315, radius: 16, type: 'goto' },
      { id: 'mil_3', label: 'Fly over Golden Coast airspace (south cape check)', targetX: 215, targetY: 45, targetZ: 180, radius: 45, type: 'drive_checkpoint' },
      { id: 'mil_4', label: 'Land at Paloma Bluff Coastal Hangar', targetX: 280, targetY: 2.2, targetZ: -270, radius: 28, type: 'goto' },
    ],
  },
  {
    id: 'side_forest_rally',
    title: 'Rally: Pinecrest Forest Trails',
    category: 'race',
    giverName: 'Ranger Boone',
    description:
      'Tear through the rolling dirt switchbacks, wooden bridges, and pine ridges of Pinecrest Coastal Forest.',
    startLocation: { x: -285, z: -60, name: 'Pinecrest Trailhead' },
    reward: 6200,
    timeLimit: 120,
    objectives: [
      { id: 'fr_1', label: 'Pass Ranger Cabin Ridge', targetX: -355, targetY: 4, targetZ: -120, radius: 18, type: 'drive_checkpoint' },
      { id: 'fr_2', label: 'Cross Pinecrest Canyon Bridge', targetX: -435, targetY: 5, targetZ: -250, radius: 18, type: 'drive_checkpoint' },
      { id: 'fr_3', label: 'Summit North Pine Overlook', targetX: -360, targetY: 6, targetZ: -385, radius: 18, type: 'drive_checkpoint' },
      { id: 'fr_4', label: 'Sprint back to Pinecrest Trailhead', targetX: -275, targetY: 0, targetZ: -160, radius: 20, type: 'drive_checkpoint' },
    ],
  },
  {
    id: 'side_sky_express',
    title: 'Aviation: Coastal Air Charter',
    category: 'flight',
    giverName: 'Captain Vance',
    description:
      'Grab a plane or helicopter at Solana Airport or your Safehouse Hangar and hit aerial waypoints along Lighthouse Point and Pinecrest Peak.',
    startLocation: { x: -10, z: 330, name: 'Solana Aviation Charter' },
    reward: 8500,
    timeLimit: 150,
    objectives: [
      { id: 'sky_1', label: 'Take off over Solana Airport South Runway', targetX: 40, targetY: 28, targetZ: 380, radius: 34, type: 'drive_checkpoint' },
      { id: 'sky_2', label: 'Buzz Golden Coast Lighthouse Point', targetX: 222, targetY: 36, targetZ: 395, radius: 38, type: 'drive_checkpoint' },
      { id: 'sky_3', label: 'Bank north over Paloma Bluff Coastal Hangar', targetX: 280, targetY: 32, targetZ: -270, radius: 38, type: 'drive_checkpoint' },
    ],
  },
  {
    id: 'side_drift_showdown',
    title: 'Challenge: Vice Beach Drift Showdown',
    category: 'race',
    giverName: 'Rico Alvarez',
    description:
      'Unleash nitro and handbrake drifts from Apex Customs through the Coastal Boardwalk to Iron Coast Gym!',
    startLocation: { x: -196, z: 104, name: 'Apex Customs Garage' },
    reward: 5400,
    timeLimit: 95,
    objectives: [
      { id: 'dr_1', label: 'Hit Expressway South Straight', targetX: -80, targetY: 0, targetZ: 160, radius: 16, type: 'drive_checkpoint' },
      { id: 'dr_2', label: 'Sweep through Club Mirage Neon Bend', targetX: 80, targetY: 0, targetZ: 120, radius: 16, type: 'drive_checkpoint' },
      { id: 'dr_3', label: 'Blaze past Vice Beach Coffee & Boardwalk', targetX: 160, targetY: 0, targetZ: 20, radius: 16, type: 'drive_checkpoint' },
      { id: 'dr_4', label: 'Finish at Iron Coast Beachfront Gym', targetX: 158, targetY: 0, targetZ: -86, radius: 16, type: 'drive_checkpoint' },
    ],
  },
  {
    id: 'side_realty_tour',
    title: 'Side Job: Luxury Property Scout',
    category: 'exploration',
    giverName: 'Solana Realty',
    description: 'Inspect prime coastal real estate opportunities for Solana Realty & Brokerage.',
    startLocation: { x: -34, z: 12, name: 'Solana Realty Office' },
    reward: 3600,
    objectives: [
      { id: 'rl_1', label: 'Inspect Solana Realty Downtown Showroom', targetX: -34, targetY: 0, targetZ: 12, radius: 12, type: 'goto' },
      { id: 'rl_2', label: 'Survey Paloma Cliffside Villa', targetX: 112, targetY: 0, targetZ: -112, radius: 15, type: 'goto' },
      { id: 'rl_3', label: 'Survey Golden Coast Marina Strip', targetX: 162, targetY: 0, targetZ: 30, radius: 15, type: 'goto' },
    ],
  },
  {
    id: 'side_delivery_bistro',
    title: 'Side Job: Bistro Express',
    category: 'delivery',
    giverName: 'Chef Mateo',
    description: 'Deliver hot seafood orders from Oceanfront Bistro to VIP guests in the Luxury Villas.',
    startLocation: { x: 102, z: 24, name: 'Oceanfront Bistro' },
    reward: 1800,
    timeLimit: 90,
    objectives: [
      { id: 'dl_1', label: 'Collect orders at Oceanfront Bistro', targetX: 102, targetY: 0, targetZ: 24, radius: 10, type: 'goto' },
      { id: 'dl_2', label: 'Deliver to Villa Del Sol', targetX: 95, targetY: 0, targetZ: -175, radius: 13, type: 'goto' },
      { id: 'dl_3', label: 'Deliver to Sunset Hotel Porte-Cochere', targetX: 112, targetY: 0, targetZ: -45, radius: 13, type: 'goto' },
    ],
  },
  {
    id: 'side_taxi_shift',
    title: 'Side Job: Solana Taxi Dispatch',
    category: 'taxi',
    giverName: 'Dispatch Control',
    description: 'Ferry passengers between Solana Airport, Downtown Hospital, and Bayside Shopping Mall.',
    startLocation: { x: -20, z: 185, name: 'Solana Airport Terminal' },
    reward: 2400,
    timeLimit: 125,
    objectives: [
      { id: 'tx_1', label: 'Pick up traveler at Solana Airport Terminal', targetX: -20, targetY: 0, targetZ: 185, radius: 14, type: 'goto' },
      { id: 'tx_2', label: 'Drop off at Solana General Hospital', targetX: 26, targetY: 0, targetZ: 102, radius: 14, type: 'goto' },
      { id: 'tx_3', label: 'Drop off next fare at Bayside Shopping Mall', targetX: -36, targetY: 0, targetZ: -135, radius: 14, type: 'goto' },
    ],
  },
  {
    id: 'side_explorer',
    title: 'Exploration: Tour of Solana Bay',
    category: 'exploration',
    giverName: 'City Guide',
    description: 'Visit iconic landmarks across the coast including the Underground Parking Garage, Lighthouse Cape, and Pinecrest Forest.',
    startLocation: { x: 175, z: 0, name: 'Golden Coast Beach' },
    reward: 3500,
    objectives: [
      { id: 'ex_1', label: 'Explore Golden Coast Beachfront', targetX: 175, targetY: 0, targetZ: 0, radius: 18, type: 'goto' },
      { id: 'ex_2', label: 'Drive into the Underground Parking Garage', targetX: -56, targetY: -3.8, targetZ: -56, radius: 14, type: 'goto' },
      { id: 'ex_3', label: 'Visit Golden Dunes Lighthouse Point', targetX: 222, targetY: 2, targetZ: 395, radius: 22, type: 'goto' },
    ],
  },
];
