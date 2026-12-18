import type { ChatFeedItem, MatchMode, RemotePlayerState, RoomStatus, SupplyCrateState } from '../shared/multiplayerTypes';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'tropical_storm' | 'hurricane' | 'tornado';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
export type CameraMode = 'fpv' | 'chase' | 'hood' | 'cinematic';
export type PhoneCameraMode = 'off' | 'rear' | 'selfie';
export type PhotoFilterId = 'natural' | 'golden' | 'cinema' | 'noir' | 'neon_shades' | 'vice_vhs' | 'crown' | 'comic';
export type ProtagonistId = 'spiderman' | 'maya' | 'sheru_bhai';
export type AvengersSuitId =
  | 'none'
  | 'iron_man'
  | 'hulkbuster'
  | 'hulk'
  | 'thor'
  | 'loki'
  | 'doctor_doom'
  | 'spiderman'
  | 'captain_america'
  | 'dr_strange'
  | 'black_panther';

export interface AvengersSuitSpec {
  id: AvengersSuitId;
  name: string;
  alias: string;
  accentColor: string;
  primaryColor: string;
  secondaryColor: string;
  scale: number;
  canFly: boolean;
  superLeap: boolean;
  wallClimb: boolean;
  primaryPower: string;
  signaturePower: string;
  ultimatePower: string;
  mobilityPower: string;
  description: string;
}

export type RockDrakeState = 'GROUND' | 'GLIDING' | 'CLIMBING' | 'DASHING';
export type DinoSpeciesId =
  | 'trex'
  | 'spinosaurus'
  | 'triceratops'
  | 'stegosaurus'
  | 'pteranodon'
  | 'argentavis'
  | 'raptor'
  | 'sabertooth'
  | 'megalodon'
  | 'mosasaurus'
  | 'managarmr'
  | 'griffin'
  | 'shadowmane'
  | 'desmodus'
  | 'rock_drake';
export type DinoAIState = 'PASSIVE' | 'FLEE' | 'HOSTILE' | 'DEAD';
export type DinoMoveMode = 'GROUND' | 'FLYING' | 'GLIDING' | 'DIVING' | 'SWIMMING' | 'CLIMBING' | 'DASHING';

export interface DinoAbilityHudSlot {
  key: string;
  label: string;
  cooldown: number;
  maxCooldown: number;
  active?: boolean;
}

export interface DinoHudState {
  id: string;
  species: DinoSpeciesId;
  name: string;
  category: 'apex' | 'herbivore' | 'flyer' | 'runner' | 'aquatic' | 'special';
  mode: DinoMoveMode;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  speedKmh: number;
  altitudeOrDepth: number;
  isUnderwater: boolean;
  cloaked: boolean;
  nightVision: boolean;
  stalling: boolean;
  hostileCount: number;
  abilities: DinoAbilityHudSlot[];
  targetReticle?: { valid: boolean; label: string; distance: number; isWall?: boolean; hasStamina: boolean } | null;
}

export type StockSymbol = 'APEX' | 'PCGO' | 'SOLT' | 'MIRG' | 'BAYX';

export interface StockQuote {
  symbol: StockSymbol;
  name: string;
  sector: string;
  price: number;
  basePrice: number;
  changePct: number;
  history: number[];
  sharesOwned: number;
  avgCost: number;
  rivalCategories: VehicleCategory[];
  color: string;
}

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
  | 'north_canyon'
  | 'mach_flats'
  | 'drift_arena'
  | 'outer_autobahn'
  | 'midtown_spires'
  | 'harborview_towers'
  | 'westgate_skyline'
  | 'kong_sanctuary'
  | 'neon_boardwalk'
  | 'burj_plaza'
  | 'eiffel_park'
  | 'kerala_kochi'
  | 'munnar_hills'
  | 'leonida_keys'
  | 'grassrivers'
  | 'port_gellhorn'
  | 'ambrosia'
  | 'mount_kalaga'
  | 'fjordur_vardiland'
  | 'fjordur_vannaland'
  | 'fjordur_balheimr'
  | 'fjordur_sound'
  | 'mach_hypersonic'
  | 'avengers_tower'
  | 'titan_arena'
  | 'railway_central'
  | 'yacht_marina';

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
  | 'hangar'
  | 'pharmacy'
  | 'bjp';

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
  | 'helicopter'
  | 'boat';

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
  isEV?: boolean;
  isAirboat?: boolean;
  isBoat?: boolean;
  isOffroad?: boolean;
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
  shop: 'restaurant' | 'convenience' | 'electronics' | 'coffee' | 'nightclub' | 'surplus' | 'arcade' | 'pharmacy' | 'bjp';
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
    | 'landmark'
    | 'kerala'
    | 'flight_school'
    | 'arcade'
    | 'wildlife'
    | 'activity'
    | 'syndicate'
    | 'fjordur'
    | 'transit';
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
  kind: 'vehicle' | 'police' | 'npc' | 'hostile' | 'marker' | 'waypoint' | 'mission' | 'aircraft' | 'king_kong' | 'rock_drake' | 'dino' | 'godzilla' | 'remote_player' | 'supply_crate';
  color: string;
  yaw?: number;
  label?: string;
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
    | 'open_hangar'
    | 'ride_kong'
    | 'ride_drake'
    | 'ride_dino'
    | 'ride_godzilla'
    | 'open_trunk'
    | 'refuel_vehicle'
    | 'alley_disguise'
    | 'kerala_chaya'
    | 'equip_suit'
    | 'arena_control'
    | 'board_train';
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
  angleDeg: number;
  rank: string;
  boostCharge: number; // 0..100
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
  isWallClimbing?: boolean;
  isWebSwinging?: boolean;
  isSpiderFlipping?: boolean;
  ridingKong?: boolean;
  kongDistance?: number;
  kongState?: string;
  kongSpeedKmh?: number;
  kongX?: number;
  kongZ?: number;
  ridingGodzilla?: boolean;
  godzillaDistance?: number;
  godzillaState?: string;
  godzillaSpeedKmh?: number;
  godzillaAtomicCharge?: number;
  godzillaX?: number;
  godzillaZ?: number;
  ridingDrake?: boolean;
  drakeState?: RockDrakeState;
  drakeStamina?: number;
  drakeMaxStamina?: number;
  drakeSpeedKmh?: number;
  drakeGlidePitchDeg?: number;
  drakeStalling?: boolean;
  drakeDashTarget?: { valid: boolean; distance: number; isWall: boolean; hasStamina: boolean } | null;
  ridingDino?: boolean;
  dinoHud?: DinoHudState | null;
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
  // Triple Protagonists & Relationship Meter (Spider-Man, Maya Vance, Sheru Bhai)
  protagonist: ProtagonistId;
  protagonistName: string;
  partnerName: string;
  chauffeurActive?: boolean;
  isRollsRoyce?: boolean;
  bodyguardCount?: number;
  partnerCalledIn: boolean;
  relationshipMeter: number;
  relationshipTier: string;
  // Grounded Combat, Loadout, Shoulder-Swap & Focus
  focusMeter: number;
  focusActive: boolean;
  shoulderSide: 'right' | 'left';
  carriedWeapons: WeaponId[];
  trunkWeapons: WeaponId[];
  trunkLoot: number;
  // Interactive Vehicles (Fuel, Doors, Trunk)
  vehicleFuel: number;
  vehicleDoorsOpen: boolean;
  nearTrunkVehicleId: string | null;
  // Witness-Based Street Reputation & Disguise (Police Disabled)
  streetHeatLevel: number;
  streetHeatProgress: number;
  witnessAlertCount: number;
  cameraAlertActive: boolean;
  profileSpotted: boolean;
  inAlleyHideout: boolean;
  // Headphones On-Foot Radio
  headphonesOn: boolean;
  // State of Leonida Survival, Body RPG, Overheal & 3-Tier Economy
  overheal: number;
  maxOverheal: number;
  muscle: number;
  weight: number;
  fatigue: number;
  hairGrowth: number;
  vaultCash: number;
  // Identity Profiling, Disguise & 5-Tier Criminal Profile
  wearingMask: boolean;
  duckingInCar: boolean;
  isProne: boolean;
  faceRecognized: boolean;
  outfitRecognized: boolean;
  weaponRecognized: boolean;
  vehicleRecognized: boolean;
  criminalKarma: number;
  criminalTier: string;
  sheruRespect: number;
  // Tactical Combat, Grenades & Vehicle Detail
  hitMarker: { color: 'white' | 'yellow' | 'red' | 'gold'; seq: number } | null;
  crosshairSpread?: number;
  grenadeCount: number;
  vehicleIsEV: boolean;
  vehicleEngineRunning: boolean;
  activeWeatherLabel: string;
  nearbyWildlifeLabel: string | null;
  // Avengers Tower, Explorable Suit Armory, SpaceGodzilla vs King Kong Arena & Yacht
  activeSuit: AvengersSuitId;
  suitName: string;
  suitPowers: {
    primary: string;
    signature: string;
    ultimate: string;
    mobility: string;
    primaryCd: number;
    signatureCd: number;
    ultimateCd: number;
    canFly: boolean;
    isFlying: boolean;
    accentColor: string;
  } | null;
  arenaState: {
    active: boolean;
    kongHp: number;
    kongMaxHp: number;
    spaceGodzillaHp: number;
    spaceGodzillaMaxHp: number;
    winner: string | null;
    distance: number;
  } | null;
  nearBoatDeck?: boolean;
  multiplayer?: {
    connectionState: 'offline' | 'connecting' | 'connected' | 'reconnecting';
    roomCode: string | null;
    mode: MatchMode;
    isPrivate: boolean;
    status: RoomStatus;
    selfId: string | null;
    isHost: boolean;
    timeLeftSec: number;
    targetScore: number;
    winnerId: string | null;
    winnerName: string | null;
    pingMs: number;
    spawnProtectMs: number;
    players: RemotePlayerState[];
    crates: SupplyCrateState[];
    chat: ChatFeedItem[];
    lastError: string | null;
  } | null;
}

export const AVENGERS_SUIT_CATALOG: Record<Exclude<AvengersSuitId, 'none'>, AvengersSuitSpec> = {
  iron_man: {
    id: 'iron_man',
    name: 'Iron Man Mark 85',
    alias: 'Tony Stark',
    accentColor: '#38bdf8',
    primaryColor: '#b91c1c',
    secondaryColor: '#facc15',
    scale: 1.04,
    canFly: true,
    superLeap: false,
    wallClimb: false,
    primaryPower: 'Repulsor Blasts',
    signaturePower: 'Micro-Missile Salvo',
    ultimatePower: 'Chest Unibeam Laser',
    mobilityPower: 'Mach Thruster Flight (Hold Space)',
    description: 'Nanotech bleeding-edge armor with arc reactor chest beam, dual palm repulsors, and supersonic flight.',
  },
  hulkbuster: {
    id: 'hulkbuster',
    name: 'Hulkbuster Mark 44',
    alias: 'Veronica Exo-Suit',
    accentColor: '#38bdf8',
    primaryColor: '#991b1b',
    secondaryColor: '#eab308',
    scale: 1.66,
    canFly: true,
    superLeap: true,
    wallClimb: false,
    primaryPower: 'Jackhammer Seismic Punch',
    signaturePower: 'Heavy Repulsor Barrage',
    ultimatePower: 'Veronica Orbital Unibeam',
    mobilityPower: 'Heavy Jump-Jet Flight (Hold Space)',
    description: 'Massive 3.1m Veronica exo-frame built to withstand SpaceGodzilla and Hulk impacts.',
  },
  hulk: {
    id: 'hulk',
    name: 'The Incredible Hulk',
    alias: 'Bruce Banner',
    accentColor: '#4ade80',
    primaryColor: '#15803d',
    secondaryColor: '#4c1d95',
    scale: 1.5,
    canFly: false,
    superLeap: true,
    wallClimb: false,
    primaryPower: 'Gamma Crater Smash',
    signaturePower: 'Sonic Thunderclap',
    ultimatePower: 'Worldbreaker Ground Shatter',
    mobilityPower: 'Gamma Super-Leap (Space)',
    description: 'Unstoppable gamma titan capable of 30m sky-leaps and earth-shattering shockwaves.',
  },
  thor: {
    id: 'thor',
    name: 'Thor Odinson',
    alias: 'God of Thunder',
    accentColor: '#60a5fa',
    primaryColor: '#1e293b',
    secondaryColor: '#dc2626',
    scale: 1.08,
    canFly: true,
    superLeap: false,
    wallClimb: false,
    primaryPower: 'Mjolnir Lightning Strike',
    signaturePower: 'Sky Thunder Call',
    ultimatePower: 'Bifrost Stormbreaker Tempest',
    mobilityPower: 'Mjolnir Spin Flight (Hold Space)',
    description: 'Wields enchanted Mjolnir to summon sky-splitting lightning bolts and soar through storms.',
  },
  loki: {
    id: 'loki',
    name: 'Loki Laufeyson',
    alias: 'God of Mischief',
    accentColor: '#10b981',
    primaryColor: '#064e3b',
    secondaryColor: '#facc15',
    scale: 1.02,
    canFly: false,
    superLeap: true,
    wallClimb: false,
    primaryPower: 'Chitauri Scepter Blast',
    signaturePower: 'Illusion Decoy & Blink',
    ultimatePower: 'Asgardian Emerald Nova',
    mobilityPower: 'Mystic Shadow Leap (Space)',
    description: 'Horned Asgardian sorcerer casting emerald illusions, blink teleports, and scepter bolts.',
  },
  doctor_doom: {
    id: 'doctor_doom',
    name: 'Doctor Doom',
    alias: 'Victor Von Doom',
    accentColor: '#22c55e',
    primaryColor: '#14532d',
    secondaryColor: '#94a3b8',
    scale: 1.07,
    canFly: true,
    superLeap: false,
    wallClimb: false,
    primaryPower: 'Latverian Arcane Bolts',
    signaturePower: 'Doom Force-Field Dome',
    ultimatePower: 'Cosmic Doom Lightning',
    mobilityPower: 'Armored Sorcerer Hover (Hold Space)',
    description: 'Titanium armor fused with dark Latverian sorcery, mystic energy barriers, and arcane lightning.',
  },
  spiderman: {
    id: 'spiderman',
    name: 'Iron Spider Suit',
    alias: 'Peter Parker',
    accentColor: '#facc15',
    primaryColor: '#dc2626',
    secondaryColor: '#1d4ed8',
    scale: 1.0,
    canFly: false,
    superLeap: true,
    wallClimb: true,
    primaryPower: 'Web-Zip & Strike',
    signaturePower: 'Pendulum Web-Swing (RMB/Q)',
    ultimatePower: 'Web-Blossom Shock Surge',
    mobilityPower: 'Wall-Climb & Web-Swing',
    description: 'Stark nanotech Iron Spider armor with wall-crawling, web-swinging, and mechanical gold arms.',
  },
  captain_america: {
    id: 'captain_america',
    name: 'Captain America',
    alias: 'Steve Rogers',
    accentColor: '#3b82f6',
    primaryColor: '#1e3a8a',
    secondaryColor: '#dc2626',
    scale: 1.04,
    canFly: false,
    superLeap: true,
    wallClimb: false,
    primaryPower: 'Vibranium Shield Bash',
    signaturePower: 'Ricochet Shield Throw',
    ultimatePower: 'Star-Spangled Shockwave',
    mobilityPower: 'Super-Soldier Sprint & Vault',
    description: 'Super-soldier agility paired with an indestructible star-spangled Vibranium shield.',
  },
  dr_strange: {
    id: 'dr_strange',
    name: 'Doctor Strange',
    alias: 'Sorcerer Supreme',
    accentColor: '#f97316',
    primaryColor: '#1e3a8a',
    secondaryColor: '#b91c1c',
    scale: 1.02,
    canFly: true,
    superLeap: false,
    wallClimb: false,
    primaryPower: 'Eldritch Mandala Bolts',
    signaturePower: 'Tao Mandala Mystic Shield',
    ultimatePower: 'Images of Ikonn Ring Burst',
    mobilityPower: 'Cloak of Levitation (Hold Space)',
    description: 'Master of the Mystic Arts hovering with the Cloak of Levitation and golden Eldritch mandalas.',
  },
  black_panther: {
    id: 'black_panther',
    name: 'Black Panther',
    alias: 'T’Challa',
    accentColor: '#a855f7',
    primaryColor: '#09090b',
    secondaryColor: '#c084fc',
    scale: 1.02,
    canFly: false,
    superLeap: true,
    wallClimb: true,
    primaryPower: 'Vibranium Claw Slash',
    signaturePower: 'Kinetic Energy Discharge',
    ultimatePower: 'Wakandan Purple Shockwave',
    mobilityPower: 'Panther Leap & Wall-Sprint',
    description: 'Kinetic-absorbing Vibranium habit storing impact energy for violet shockwave bursts.',
  },
};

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
  rolls_royce_phantom: {
    id: 'rolls_royce_phantom',
    name: 'Rolls-Royce Phantom VIP',
    category: 'sedan',
    price: 450000,
    topSpeed: 76, // ~274 km/h effortless twin-turbo V12 glide
    accel: 34,
    brake: 52,
    handling: 2.6,
    driftGrip: 0.78,
    maxHealth: 260,
    defaultColor: 0xf8fafc,
    purchasable: true,
    width: 2.12,
    height: 1.58,
    length: 5.75,
    description: 'Sheru Bhai’s bespoke Pearl-White & Obsidian Phantom with golden Spirit of Ecstasy, Pantheon chrome grille & dedicated Chauffeur Auto-Drive.',
  },
  lamborghini_revuelto: {
    id: 'lamborghini_revuelto',
    name: 'Lamborghini Revuelto V12',
    category: 'hypercar',
    price: 620000,
    topSpeed: 112, // ~403 km/h screaming naturally-aspirated V12 hybrid
    accel: 54,
    brake: 74,
    handling: 3.3,
    driftGrip: 0.72,
    maxHealth: 210,
    defaultColor: 0xfacc15,
    purchasable: true,
    width: 2.18,
    height: 1.12,
    length: 4.94,
    description: 'Flagship Italian V12 hybrid flagship with razor Y-signature LEDs, exposed glass V12 engine bay, carbon aero diffuser & high-mount hexagonal exhausts.',
  },
  lamborghini_huracan: {
    id: 'lamborghini_huracan',
    name: 'Lamborghini Huracán STO',
    category: 'supercar',
    price: 365000,
    topSpeed: 96, // ~345 km/h track-tuned V10/V12 Italian bull
    accel: 46,
    brake: 68,
    handling: 3.45,
    driftGrip: 0.74,
    maxHealth: 190,
    defaultColor: 0x22c55e,
    purchasable: true,
    width: 2.12,
    height: 1.14,
    length: 4.58,
    description: 'Street-legal track supercar with swan-neck carbon GT wing, aggressive front splitter, screaming Italian exhaust pops & razor cornering.',
  },
  apex_mach10000: {
    id: 'apex_mach10000',
    name: 'Apex Quantum-X 10000',
    category: 'hypercar',
    price: 1250000,
    topSpeed: 980, // ~2,778 m/s (10,000 km/h) under Endless Quantum Nitro!
    accel: 245,
    brake: 320,
    handling: 2.95,
    maxHealth: 420,
    width: 2.48,
    height: 1.0,
    length: 6.15,
    defaultColor: 0x06b6d4,
    purchasable: true,
    driftGrip: 0.72,
    description: 'Twin-scramjet quantum land-speed prototype engineered to shatter 10,000 km/h on the 18 km Hypersonic Speedway.',
  },
  apex_mach1000: {
    id: 'apex_mach1000',
    name: 'Apex Thrust-X 1000',
    category: 'hypercar',
    price: 185000,
    topSpeed: 190.5,
    accel: 78,
    brake: 96,
    handling: 3.15,
    maxHealth: 260,
    width: 2.34,
    height: 1.02,
    length: 5.55,
    defaultColor: 0x26262a,
    purchasable: true,
    driftGrip: 0.66,
    description: 'Twin-turbine matte carbon land-speed hyperjet engineered to shatter 1000 km/h on Endless Nitro.',
  },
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
  swamp_airboat: {
    id: 'swamp_airboat',
    name: 'Grassrivers Gator Airboat',
    category: 'buggy',
    price: 18500,
    topSpeed: 38,
    accel: 24,
    brake: 20,
    handling: 3.1,
    maxHealth: 155,
    width: 2.25,
    height: 1.85,
    length: 4.85,
    defaultColor: 0x15803d,
    purchasable: true,
    isAirboat: true,
    isOffroad: true,
    driftGrip: 0.56,
    description: 'Rear-fan flat-bottom swamp airboat built to skim effortlessly across Grassrivers wetlands and mud.',
  },
  mud_truck_4x4: {
    id: 'mud_truck_4x4',
    name: 'Kalaga MudRunner 4x4',
    category: 'pickup',
    price: 32000,
    topSpeed: 39,
    accel: 22,
    brake: 24,
    handling: 2.6,
    maxHealth: 240,
    width: 2.38,
    height: 2.18,
    length: 5.45,
    defaultColor: 0xb45309,
    purchasable: true,
    isOffroad: true,
    driftGrip: 0.72,
    description: 'Lifted off-road mud monster with snorkel intake, built for Mount Kalaga trails and Grassrivers swamp.',
  },
  sheru_armored_suv: {
    id: 'sheru_armored_suv',
    name: 'Sheru Syndicate Armored Gold SUV',
    category: 'suv',
    price: 92000,
    topSpeed: 46,
    accel: 26,
    brake: 31,
    handling: 2.85,
    maxHealth: 420,
    width: 2.32,
    height: 2.02,
    length: 5.4,
    defaultColor: 0x0f172a,
    purchasable: true,
    isOffroad: true,
    driftGrip: 0.78,
    description: 'Bulletproof obsidian syndicate SUV with brushed 24K gold accents commissioned for Sheru Bhai.',
  },
  hyper_ev: {
    id: 'hyper_ev',
    name: 'Leonida Volt-X Hyper EV',
    category: 'hypercar',
    price: 118000,
    topSpeed: 76,
    accel: 46,
    brake: 44,
    handling: 3.65,
    maxHealth: 145,
    width: 2.18,
    height: 1.12,
    length: 4.72,
    defaultColor: 0x06b6d4,
    purchasable: true,
    isEV: true,
    driftGrip: 0.76,
    description: 'Quad-motor all-electric hypercar with instant torque and whisper-sharp EV Supercharger support.',
  },
  street_escooter: {
    id: 'street_escooter',
    name: 'Vice Glide E-Scooter',
    category: 'motorcycle',
    price: 1650,
    topSpeed: 24,
    accel: 18,
    brake: 25,
    handling: 4.4,
    maxHealth: 65,
    width: 0.65,
    height: 1.15,
    length: 1.42,
    defaultColor: 0x22d3ee,
    purchasable: true,
    isEV: true,
    driftGrip: 0.72,
    description: 'Ultra-agile electric boardwalk scooter for weaving through Vice City crowds.',
  },
  luxury_yacht: {
    id: 'luxury_yacht',
    name: 'Solana Sovereign 52 Yacht',
    category: 'boat',
    price: 385000,
    topSpeed: 42,
    accel: 18,
    brake: 22,
    handling: 2.1,
    maxHealth: 450,
    width: 4.8,
    height: 4.4,
    length: 14.5,
    defaultColor: 0xf8fafc,
    purchasable: true,
    isBoat: true,
    driftGrip: 0.7,
    description: 'Walkable two-deck luxury ocean cruiser with teak aft lounge, flybridge helm, and twin marine turbines.',
  },
  ksrtc_bus: {
    id: 'ksrtc_bus',
    name: 'KSRTC Super Fast Express',
    category: 'bus',
    price: 68000,
    topSpeed: 34,
    accel: 14,
    brake: 24,
    handling: 1.9,
    maxHealth: 420,
    width: 2.6,
    height: 3.35,
    length: 11.4,
    defaultColor: 0xb91c1c,
    purchasable: true,
    driftGrip: 0.85,
    description: 'Authentic Kerala State Road Transport red-cream-yellow express coach serving Kochi & Solana Bay.',
  },
  commercial_airliner: {
    id: 'commercial_airliner',
    name: 'Solana A350 Widebody Jet',
    category: 'plane',
    price: 890000,
    topSpeed: 138,
    accel: 34,
    brake: 42,
    handling: 1.35,
    maxHealth: 620,
    width: 22.0,
    height: 6.2,
    length: 22.5,
    defaultColor: 0xf8fafc,
    purchasable: true,
    isAircraft: true,
    aircraftKind: 'jet',
    stallSpeed: 24,
    liftFactor: 1.25,
    rollRate: 1.15,
    description: 'Twin-engine widebody commercial airliner stationed at Solana International Airport gates.',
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
  // Hospital Pharmacy & Dispensary
  {
    id: 'pharmacy_medkit',
    name: 'Clinical Trauma Medkit',
    shop: 'pharmacy',
    price: 120,
    category: 'medical',
    healthRestore: 100,
    description: 'Full sterile emergency medkit restoring 100% health immediately.',
  },
  {
    id: 'pharmacy_overheal',
    name: 'Regenerative Overheal Serum',
    shop: 'pharmacy',
    price: 280,
    category: 'medical',
    healthRestore: 120,
    staminaRestore: 60,
    description: 'Bio-enhanced hospital serum granting full health + bonus overheal shield.',
  },
  {
    id: 'pharmacy_adrenaline',
    name: 'Epinephrine Adrenaline Shot',
    shop: 'pharmacy',
    price: 160,
    category: 'medical',
    healthRestore: 35,
    staminaRestore: 100,
    description: 'Instant medical-grade adrenaline surge restoring 100% stamina and focus.',
  },
  {
    id: 'pharmacy_painkillers',
    name: 'Prescription Painkiller Pack',
    shop: 'pharmacy',
    price: 75,
    category: 'medical',
    healthRestore: 55,
    description: 'Fast-acting clinical pain relief pills from Solana General Pharmacy.',
  },
  {
    id: 'pharmacy_iv_drip',
    name: 'Executive Electrolyte IV Pack',
    shop: 'pharmacy',
    price: 220,
    category: 'medical',
    healthRestore: 85,
    hungerRestore: 60,
    staminaRestore: 100,
    description: 'Complete hydration and nutrient infusion prescribed by ward doctors.',
  },
  {
    id: 'pharmacy_vitamins',
    name: 'Solana Immunity Booster',
    shop: 'pharmacy',
    price: 95,
    category: 'medical',
    healthRestore: 40,
    hungerRestore: 40,
    staminaRestore: 45,
    description: 'Daily high-potency vitamin & mineral capsules.',
  },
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
  // BJP Kerala Mega Emporium (Kochi Main Avenue)
  {
    id: 'bjp_saffron_elixir',
    name: 'Kesar Saffron Vitality Tonic',
    shop: 'bjp',
    price: 45,
    category: 'drink',
    healthRestore: 55,
    staminaRestore: 95,
    description: 'Warm cardamom & Kashmir saffron tonic brewed fresh at BJP Kerala Emporium.',
  },
  {
    id: 'bjp_sadya_box',
    name: 'Royal Kerala Sadya Feast Box',
    shop: 'bjp',
    price: 75,
    category: 'food',
    healthRestore: 70,
    hungerRestore: 100,
    staminaRestore: 45,
    description: 'Banana-leaf Sadya with avial, sambar, payasam & Malabar parotta.',
  },
  {
    id: 'bjp_tea_hamper',
    name: 'Munnar Gold Tea & Spice Box',
    shop: 'bjp',
    price: 110,
    category: 'snack',
    healthRestore: 35,
    hungerRestore: 50,
    staminaRestore: 100,
    description: 'Single-estate Munnar loose-leaf tea, Wayanad pepper & Idukki cardamom.',
  },
  {
    id: 'bjp_munnar_honey',
    name: 'Wild Forest Honey Energy Jar',
    shop: 'bjp',
    price: 140,
    category: 'medical',
    healthRestore: 90,
    staminaRestore: 90,
    description: 'Pure Western Ghats forest honey infused with Ayurvedic recovery herbs.',
  },
  {
    id: 'bjp_armor_jacket',
    name: 'Kochi Shield Tactical Vest',
    shop: 'bjp',
    price: 480,
    category: 'tactical',
    healthRestore: 100,
    staminaRestore: 60,
    description: 'Reinforced carbon-weave street jacket granting full trauma protection.',
  },
  {
    id: 'bjp_quantum_cell',
    name: 'Bharat Quantum Power Pack',
    shop: 'bjp',
    price: 320,
    category: 'electronics',
    staminaRestore: 100,
    healthRestore: 40,
    description: 'High-density pocket booster cell for marathon sprints & long-haul drives.',
  },
  {
    id: 'bjp_hit_spray',
    name: 'HIT Anti-Roach Repellent',
    shop: 'bjp',
    price: 40,
    category: 'tactical',
    staminaRestore: 60,
    healthRestore: 20,
    description: 'Iconic red-nozzle HIT cockroach & pest repellent spray — instant bug-free freshness & burst!',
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
  { id: 'yacht_marina', name: 'Golden Coast Yacht Marina', subtitle: 'Walkable Luxury Yachts & Pier', minX: 200, maxX: 290, minZ: 42, maxZ: 110, color: '#06b6d4' },
  { id: 'beach', name: 'Golden Coast Beach', subtitle: 'Shoreline & Boardwalk', minX: 155, maxX: 320, minZ: -195, maxZ: 180, color: '#fbbf24' },
  { id: 'villas', name: 'Paloma Luxury Villas', subtitle: 'Hillside Estates', minX: 20, maxX: 165, minZ: -260, maxZ: -110, color: '#34d399' },
  { id: 'residential', name: 'Vista Residential', subtitle: 'Apartments & Parks', minX: -185, maxX: -90, minZ: -110, maxZ: 70, color: '#60a5fa' },
  { id: 'suburbs', name: 'Palm Suburbs', subtitle: 'Quiet Neighborhoods', minX: -245, maxX: -90, minZ: -245, maxZ: -110, color: '#4ade80' },
  { id: 'mall', name: 'Bayside Shopping Mall', subtitle: 'Retail & Dealership', minX: -90, maxX: 20, minZ: -220, maxZ: -90, color: '#fb923c' },
  { id: 'railway_central', name: 'Solana Central Railway', subtitle: 'Grand Concourse & Express Trains', minX: -155, maxX: -35, minZ: -285, maxZ: -215, color: '#f59e0b' },
  { id: 'pawn_district', name: 'Bayside Pawn & Arcade', subtitle: 'Fence & Retro Strip', minX: -235, maxX: -90, minZ: 245, maxZ: 340, color: '#f43f5e' },
  { id: 'police_hq', name: 'SBPD Headquarters', subtitle: 'Law Enforcement Precinct', minX: -140, maxX: -50, minZ: 50, maxZ: 135, color: '#3b82f6' },
  { id: 'hospital', name: 'Solana General Hospital', subtitle: 'Trauma & Medical Center', minX: -50, maxX: 60, minZ: 50, maxZ: 145, color: '#f87171' },
  { id: 'neon_boardwalk', name: 'Neon Boardwalk & Market', subtitle: 'Glowing Pier, Shops, ATMs & Street Life', minX: 132, maxX: 196, minZ: -44, maxZ: 92, color: '#ec4899' },
  { id: 'bistro_row', name: 'Bistro & Marina Row', subtitle: 'Dining & Cafes', minX: 40, maxX: 145, minZ: -20, maxZ: 70, color: '#fb7185' },
  { id: 'gas_station', name: 'Expressway Service Hub', subtitle: 'Fuel & Convenience', minX: -225, maxX: -120, minZ: -10, maxZ: 75, color: '#facc15' },
  { id: 'industrial', name: 'Westside Industrial', subtitle: 'Warehouses & Garages', minX: -250, maxX: -90, minZ: 100, maxZ: 245, color: '#94a3b8' },
  { id: 'port', name: 'Solana Commercial Port', subtitle: 'Docks & Cargo Cranes', minX: 40, maxX: 175, minZ: 155, maxZ: 310, color: '#22d3ee' },
  { id: 'airport', name: 'Solana Intl. Airport', subtitle: 'Twin Runways, Gates & Hangars', minX: -240, maxX: 145, minZ: 155, maxZ: 505, color: '#a78bfa' },
  { id: 'military_base', name: 'Fort Solana Airbase', subtitle: 'RESTRICTED MILITARY ZONE', minX: -535, maxX: -258, minZ: 140, maxZ: 510, color: '#ef4444' },
  { id: 'pinecrest_forest', name: 'Pinecrest Coastal Forest', subtitle: 'Wilderness, Trails & Hills', minX: -545, maxX: -255, minZ: -520, maxZ: 138, color: '#15803d' },
  { id: 'underground_parking', name: 'Central Sub-Level Garage', subtitle: 'Underground Parking', minX: -85, maxX: -35, minZ: -85, maxZ: -35, color: '#a1a1aa' },
  { id: 'emerald_cay', name: 'Emerald Cay Island', subtitle: 'Offshore Resort & Causeway Bridge', minX: 275, maxX: 520, minZ: -150, maxZ: 240, color: '#10b981' },
  { id: 'north_canyon', name: 'North Canyon Ridge', subtitle: 'High-Speed Mountain Highway & Turbines', minX: -540, maxX: 200, minZ: -740, maxZ: -310, color: '#d97706' },
  { id: 'avengers_tower', name: 'Avengers Tower & Stark Base', subtitle: 'Hero Armory, Suit Pods & Quinjet Pad', minX: 330, maxX: 465, minZ: -565, maxZ: -415, color: '#38bdf8' },
  { id: 'titan_arena', name: 'Titan Kaiju Battle Arena', subtitle: 'SpaceGodzilla vs. King Kong Stadium', minX: 550, maxX: 785, minZ: -375, maxZ: -135, color: '#e879f9' },
  { id: 'burj_plaza', name: 'Burj Khalifa Waterfront', subtitle: '285m Supertall Spire & Reflecting Lake', minX: 120, maxX: 330, minZ: -610, maxZ: -390, color: '#38bdf8' },
  { id: 'eiffel_park', name: 'Eiffel Tower Champ-de-Mars', subtitle: 'Iconic Iron Lattice Monument & Park', minX: -250, maxX: -30, minZ: -440, maxZ: -255, color: '#fbbf24' },
  { id: 'munnar_hills', name: 'Munnar Misty Tea Hills, Kerala', subtitle: 'Terraced Emerald Tea Plantations of India', minX: 1490, maxX: 1840, minZ: -380, maxZ: 250, color: '#10b981' },
  { id: 'kerala_kochi', name: 'Kerala — Fort Kochi & Alleppey', subtitle: 'Backwaters, Houseboats, KSRTC & BJP Emporium', minX: 1030, maxX: 1520, minZ: -390, maxZ: 260, color: '#22c55e' },
  { id: 'leonida_keys', name: 'Leonida Keys', subtitle: 'Tropical Island Chain, Reefs & Overwater Bridges', minX: 180, maxX: 840, minZ: 1040, maxZ: 1580, color: '#06b6d4' },
  { id: 'grassrivers', name: 'Grassrivers Wetlands', subtitle: 'Cypress Swamp, Alligators & Airboat Bayou', minX: -560, maxX: 170, minZ: 520, maxZ: 1100, color: '#4d7c0f' },
  { id: 'port_gellhorn', name: 'Port Gellhorn Docks', subtitle: 'Gritty Smuggling Harbor & Sheru Bhai Yard', minX: -1040, maxX: -550, minZ: 170, maxZ: 560, color: '#f97316' },
  { id: 'ambrosia', name: 'Ambrosia Heartland', subtitle: 'Farms, Dirt Oval Racetrack & Biker Turf', minX: -1360, maxX: -950, minZ: -580, maxZ: 190, color: '#ca8a04' },
  { id: 'mount_kalaga', name: 'Mount Kalaga National Park', subtitle: 'Wilderness Peak, Pine Trails, Panthers & River', minX: -1000, maxX: -540, minZ: -1600, maxZ: -1060, color: '#16a34a' },
  { id: 'midtown_spires', name: 'Midtown Spire Skyline', subtitle: '70+ Sculpted Skyscrapers & Skybridges', minX: -520, maxX: 520, minZ: -1120, maxZ: -380, color: '#38bdf8' },
  { id: 'harborview_towers', name: 'Harborview Glass Towers', subtitle: 'Curved Coastal High-Rises & Plazas', minX: 340, maxX: 1120, minZ: 240, maxZ: 1020, color: '#14b8a6' },
  { id: 'westgate_skyline', name: 'Westgate Business Park', subtitle: 'Terraced Towers & Domed Pavilions', minX: -1120, maxX: -560, minZ: -860, maxZ: 760, color: '#818cf8' },
  { id: 'kong_sanctuary', name: 'Kong Jungle Sanctuary', subtitle: 'Giant Canyon Ridge & Palm Groves', minX: -1820, maxX: -1120, minZ: -1680, maxZ: -860, color: '#22c55e' },
  { id: 'mach_flats', name: 'Mach 1000 Salt Flats', subtitle: '3.6 km Supersonic Speed Runway', minX: -2060, maxX: -1380, minZ: -1750, maxZ: 1750, color: '#ef4444' },
  { id: 'drift_arena', name: 'Apex Pro Drift Arena', subtitle: 'Giant Skidpad, Hairpins & Apex Curves', minX: 560, maxX: 1180, minZ: -1040, maxZ: -420, color: '#f59e0b' },
  { id: 'fjordur_balheimr', name: 'Fjordur — Balheimr Volcano', subtitle: 'Lava Caverns, Basalt Cliffs & Rising Embers', minX: 1850, maxX: 2300, minZ: -1520, maxZ: -640, color: '#f97316' },
  { id: 'fjordur_vannaland', name: 'Fjordur — Vannaland Peaks', subtitle: 'Snow-Capped Norse Mountains & Alpine Ridges', minX: 1180, maxX: 1880, minZ: -1700, maxZ: -980, color: '#bae6fd' },
  { id: 'fjordur_sound', name: 'Fjordur — Deep Fjord Sound', subtitle: 'Abyssal Fjord Waters, Waterfalls & Natural Bridges', minX: 1560, maxX: 1880, minZ: -1120, maxZ: -520, color: '#0284c7' },
  { id: 'fjordur_vardiland', name: 'Fjordur — Vardiland Valleys', subtitle: 'Viking Longhouses, Runestones & Lush Pine Valleys', minX: 1180, maxX: 1680, minZ: -990, maxZ: -440, color: '#22c55e' },
  { id: 'mach_hypersonic', name: 'Quantum 10,000 KM/H Track', subtitle: '18 km Hypersonic Magnetic Speedway', minX: -2650, maxX: -2110, minZ: -9120, maxZ: 9120, color: '#06b6d4' },
  { id: 'outer_autobahn', name: 'Grand Ring Autobahn', subtitle: '14km Mega-Metropolis Perimeter Loop', minX: -2150, maxX: 2350, minZ: -2150, maxZ: 2150, color: '#71717a' },
  { id: 'highway', name: 'Coastal Expressway', subtitle: 'Ring Highway', minX: -2150, maxX: 2350, minZ: -2150, maxZ: 2150, color: '#71717a' },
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
    id: 'avengers_tower_spawn',
    name: 'Avengers Tower & Hero Suit Armory',
    subtitle: 'Suit up as Iron Man, Hulkbuster, Thor, Hulk, Loki, Doom, Spider-Man & more!',
    x: 395,
    y: 0.2,
    z: -428,
    yaw: Math.PI,
  },
  {
    id: 'titan_arena_spawn',
    name: 'Titan Kaiju Arena — SpaceGodzilla vs. Kong',
    subtitle: 'Watch SpaceGodzilla and King Kong clash live in the Colosseum!',
    x: 665,
    y: 0.2,
    z: -165,
    yaw: Math.PI,
  },
  {
    id: 'railway_central_spawn',
    name: 'Solana Central Railway Station',
    subtitle: 'Dual-track high-speed express trains linking Solana Bay & Kochi Kerala',
    x: -95,
    y: 0.2,
    z: -222,
    yaw: Math.PI,
  },
  {
    id: 'airport_mega_spawn',
    name: 'Solana Mega International Airport',
    subtitle: 'Twin runways, glass concourse, ATC tower & fleet of commercial jets',
    x: -25,
    y: 0.2,
    z: 270,
    yaw: 0,
  },
  {
    id: 'yacht_marina_spawn',
    name: 'Golden Coast Yacht Marina',
    subtitle: 'Walk aboard the two-deck luxury yacht and pilot it across open water',
    x: 214,
    y: 0.2,
    z: 65,
    yaw: -Math.PI / 2,
  },
  {
    id: 'fjordur_vardiland_spawn',
    name: 'Fjordur — Vardiland Viking Valleys',
    subtitle: 'Norse longhouses, glowing runestones, waterfalls & roaming ARK dinosaurs',
    x: 1355,
    y: 5.5,
    z: -725,
    yaw: Math.PI * 0.25,
  },
  {
    id: 'fjordur_vannaland_spawn',
    name: 'Fjordur — Vannaland Snow Peaks',
    subtitle: 'Snow-capped peaks, Managarmr, Griffins, basalt cliffs & light snowfall',
    x: 1470,
    y: 26.0,
    z: -1245,
    yaw: Math.PI * 0.65,
  },
  {
    id: 'fjordur_balheimr_spawn',
    name: 'Fjordur — Balheimr Lava Caverns',
    subtitle: 'Volcanic basalt arches, molten magma rivers, Desmodus & apex predators',
    x: 2030,
    y: 12.0,
    z: -990,
    yaw: -Math.PI * 0.45,
  },
  {
    id: 'leonida_keys_spawn',
    name: 'Leonida Keys — Overwater Bridges & Reefs',
    subtitle: 'Tropical island chain, pink flamingos, fishing piers & turquoise bridges',
    x: 340,
    y: 1.6,
    z: 1160,
    yaw: Math.PI / 2,
  },
  {
    id: 'grassrivers_spawn',
    name: 'Grassrivers Swamp & Airboat Pier',
    subtitle: 'Cypress wetlands, roaming alligators, mud physics & Gator Airboat dock',
    x: -190,
    y: 0.6,
    z: 618,
    yaw: Math.PI,
  },
  {
    id: 'port_gellhorn_spawn',
    name: 'Port Gellhorn — Sheru Bhai Syndicate Docks',
    subtitle: 'Gritty shipping yards, gantry cranes & Sheru Armored Gold SUV HQ',
    x: -740,
    y: 0.4,
    z: 340,
    yaw: Math.PI / 2,
  },
  {
    id: 'ambrosia_spawn',
    name: 'Ambrosia Heartland & Dirt Racetrack',
    subtitle: 'Red barns, grain silos, oval dirt circuit & wild boar country',
    x: -1120,
    y: 0.4,
    z: -140,
    yaw: 0,
  },
  {
    id: 'mount_kalaga_spawn',
    name: 'Mount Kalaga National Park',
    subtitle: 'Wilderness pine peak, fire lookout tower, panthers & off-road trails',
    x: -760,
    y: 10.0,
    z: -1180,
    yaw: Math.PI,
  },
  {
    id: 'mach_10000_spawn',
    name: 'Quantum 10,000 KM/H Speedway',
    subtitle: '18 km Hypersonic Magnetic Track & Apex Quantum-X 10000',
    x: -2380,
    y: 0,
    z: -8400,
    yaw: 0,
  },
  {
    id: 'kerala_bjp_spawn',
    name: 'Kerala — Kochi Metro & BJP Shop',
    subtitle: 'Elevated Kochi Metro, BJP Kerala Mega Emporium, Smart Avenue & Port',
    x: 1278,
    y: 1.4,
    z: -60,
    yaw: Math.PI / 2,
  },
  {
    id: 'kerala_kochi_spawn',
    name: "Kerala City — Dileeshan's Chaya & Milma",
    subtitle: "Kochi MG Road, Dileeshan's Chaya, Milma Booth, Auto-Rickshaws & Backwaters",
    x: 1218,
    y: 1.4,
    z: -60,
    yaw: Math.PI / 2,
  },
  {
    id: 'burj_khalifa_spawn',
    name: 'Burj Khalifa Grand Plaza',
    subtitle: 'Soaring 285m supertall glass spire, sky terraces & reflecting lake',
    x: 220,
    y: 0,
    z: -415,
    yaw: Math.PI,
  },
  {
    id: 'eiffel_tower_spawn',
    name: 'Eiffel Tower Champ-de-Mars Park',
    subtitle: 'Iconic 185m iron lattice monument, golden promenade & views of Midtown',
    x: -140,
    y: 0,
    z: -282,
    yaw: Math.PI,
  },
  {
    id: 'neon_boardwalk_spawn',
    name: 'Neon Boardwalk & Market Street',
    subtitle: 'Clean coastal boardwalk strip with enterable shops, ATMs & ocean views',
    x: 152,
    y: 0,
    z: 18,
    yaw: Math.PI / 2,
  },
  {
    id: 'bistro_plaza',
    name: 'Oceanfront Bistro & Kong Plaza',
    subtitle: 'Friendly King Kong, Apex Thrust-X 1000, Spider-Man & Downtown',
    x: 64,
    y: 0,
    z: 22,
    yaw: -Math.PI / 2,
  },
  {
    id: 'midtown_spires_spawn',
    name: 'Midtown Spire Skyline',
    subtitle: 'Dense Manhattan-style sculpted skyscrapers built for Spider-Man swinging',
    x: 0,
    y: 0,
    z: -620,
    yaw: Math.PI,
  },
  {
    id: 'harborview_spawn',
    name: 'Harborview Glass Towers',
    subtitle: 'Curved cylindrical waterfront high-rises & lively boardwalk crowds',
    x: 620,
    y: 0,
    z: 560,
    yaw: -Math.PI / 2,
  },
  {
    id: 'westgate_spawn',
    name: 'Westgate Business Skyline',
    subtitle: 'Domed convention halls, terraced skyscrapers & West Autobahn',
    x: -820,
    y: 0,
    z: -120,
    yaw: 0,
  },
  {
    id: 'mach_runway_spawn',
    name: 'Mach 1000 Speed Runway',
    subtitle: '3.6 km flat salt-flats runway engineered for 1000 km/h runs',
    x: -1720,
    y: 0,
    z: 1400,
    yaw: Math.PI,
  },
  {
    id: 'drift_arena_spawn',
    name: 'Apex Pro Drift Arena',
    subtitle: 'Massive widebody drift skidpad with clipping zones & sweeping loops',
    x: 820,
    y: 0,
    z: -560,
    yaw: Math.PI,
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
    subtitle: 'Sweeping mountain straightaway & Grand Ring Autobahn interchange',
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
  {
    id: 'sheru_01_gellhorn_dock',
    title: 'Sheru Syndicate: Port Gellhorn Container Hijack',
    category: 'heist',
    giverName: 'Sheru Bhai',
    description:
      'Infiltrate the Port Gellhorn shipping cranes, grab Sheru Bhai’s untraceable gold-bar manifest, and slip cleanly into Grassrivers Bayou.',
    startLocation: { x: -740, z: 340, name: 'Port Gellhorn Syndicate Yard' },
    reward: 9500,
    timeLimit: 165,
    objectives: [
      { id: 'sh1_1', label: 'Meet Sheru Bhai’s Dock Captain at Port Gellhorn', targetX: -740, targetY: 0, targetZ: 340, radius: 18, type: 'goto' },
      { id: 'sh1_2', label: 'Secure the sealed shipping container under Gantry Crane 2', targetX: -845, targetY: 0, targetZ: 420, radius: 18, type: 'goto' },
      { id: 'sh1_3', label: 'Deliver the gold manifest to Grassrivers Airboat Pier', targetX: -190, targetY: 0.5, targetZ: 620, radius: 22, type: 'drive_checkpoint' },
    ],
  },
  {
    id: 'sheru_02_cartel_gold',
    title: 'Sheru Syndicate: Ambrosia Cartel Gold Convoy',
    category: 'heist',
    giverName: 'Sheru Bhai',
    description:
      'Rival smugglers stashed bullion behind the Ambrosia Dirt Oval. Intercept the shipment, race north past Mount Kalaga, and bank it in your Safehouse Vault.',
    startLocation: { x: -1140, z: -180, name: 'Ambrosia Dirt Racetrack' },
    reward: 14000,
    timeLimit: 185,
    objectives: [
      { id: 'sh2_1', label: 'Storm the Ambrosia Dirt Racetrack Paddock', targetX: -1140, targetY: 0, targetZ: -180, radius: 24, type: 'goto' },
      { id: 'sh2_2', label: 'Intercept the rival convoy near Mount Kalaga Trailhead', targetX: -760, targetY: 8, targetZ: -1180, radius: 28, type: 'drive_checkpoint' },
      { id: 'sh2_3', label: 'Bring the bullion back to Paloma Safehouse Vault', targetX: 214, targetY: 2.2, targetZ: -250, radius: 22, type: 'goto' },
    ],
  },
  {
    id: 'sheru_03_vice_penthouse',
    title: 'Sheru Syndicate: Leonida Keys Penthouse Run',
    category: 'heist',
    giverName: 'Sheru Bhai',
    description:
      'Collect a high-value diamond ledger from the Vice City Boardwalk VIP suite, blast across the Leonida Keys Overwater Bridge, and close the deal at Burj Plaza.',
    startLocation: { x: 152, z: 18, name: 'Vice City Neon Boardwalk' },
    reward: 22000,
    timeLimit: 210,
    objectives: [
      { id: 'sh3_1', label: 'Pick up the diamond ledger at Vice City Boardwalk', targetX: 152, targetY: 0, targetZ: 18, radius: 16, type: 'goto' },
      { id: 'sh3_2', label: 'Cross the Leonida Keys Overwater Causeway', targetX: 520, targetY: 2, targetZ: 1240, radius: 32, type: 'drive_checkpoint' },
      { id: 'sh3_3', label: 'Deliver the ledger to Sheru Bhai’s Burj Khalifa Plaza VIP Suite', targetX: 220, targetY: 0, targetZ: -415, radius: 24, type: 'goto' },
    ],
  },
  {
    id: 'campaign_01_avengers_kerala',
    title: 'Cross-Region: Monsoon Ledger (Avengers → Kerala)',
    category: 'heist',
    giverName: 'Tony Stark & Arjun Nair',
    description:
      'Report to Stark Armory at Avengers Tower, race across the bridge to Kochi BJP Mega Emporium in Kerala, clear harbor raiders, and deliver the drive to Solana Central Railway.',
    startLocation: { x: 395, z: -454, name: 'Avengers Tower Plaza' },
    reward: 24000,
    timeLimit: 280,
    objectives: [
      { id: 'ck_1', label: 'Report to Stark Armory Plaza at Avengers Tower', targetX: 395, targetY: 0.2, targetZ: -454, radius: 18, type: 'goto' },
      { id: 'ck_2', label: 'Cross into Kerala & reach Kochi BJP Mega Emporium', targetX: 1278, targetY: 1.4, targetZ: -60, radius: 20, type: 'goto' },
      { id: 'ck_3', label: 'Neutralize 3 Harbor Raiders along Kochi MG Road', targetX: 1245, targetY: 1.4, targetZ: -75, radius: 55, type: 'neutralize', requiredCount: 3 },
      { id: 'ck_4', label: 'Deliver the ledger to Solana Central Railway Station', targetX: -95, targetY: 0.2, targetZ: -222, radius: 22, type: 'drive_checkpoint' },
    ],
  },
  {
    id: 'campaign_02_stark_avenger',
    title: 'Cross-Region: Avengers Perimeter Defense',
    category: 'story',
    giverName: 'Avengers Command',
    description:
      'Suit up in the Stark Armory, eliminate hostile strike mercenaries around Avengers Tower, inspect the Titan Kaiju Arena console, and rally at Burj Khalifa Plaza.',
    startLocation: { x: 395, z: -456, name: 'Avengers Tower Armory' },
    reward: 28000,
    timeLimit: 240,
    objectives: [
      { id: 'av_1', label: 'Mobilize at Avengers Tower Plaza Entrance', targetX: 395, targetY: 0.2, targetZ: -456, radius: 18, type: 'goto' },
      { id: 'av_2', label: 'Neutralize 3 Strike Mercenaries around Avengers Plaza', targetX: 415, targetY: 0.2, targetZ: -455, radius: 56, type: 'neutralize', requiredCount: 3 },
      { id: 'av_3', label: 'Inspect the Titan Kaiju Arena Control Console', targetX: 665, targetY: 0.2, targetZ: -165, radius: 22, type: 'goto' },
      { id: 'av_4', label: 'Regroup at Burj Khalifa Grand Plaza', targetX: 220, targetY: 0.2, targetZ: -415, radius: 22, type: 'goto' },
    ],
  },
  {
    id: 'campaign_03_fjordur_runes',
    title: 'Cross-Region: Fjordur Runestone Expedition',
    category: 'exploration',
    giverName: 'Valkyrie Scout',
    description:
      'Journey from Vardiland Viking Longhouses up to Vannaland Snow Peaks, defeat Balheimr volcanic marauders, and recover the Nordic relic from the lava caverns.',
    startLocation: { x: 1355, z: -725, name: 'Fjordur — Vardiland' },
    reward: 32000,
    objectives: [
      { id: 'fj_1', label: 'Explore Vardiland Viking Longhouses & Drake Ridge', targetX: 1355, targetY: 5.5, targetZ: -725, radius: 24, type: 'goto' },
      { id: 'fj_2', label: 'Ascend to the Vannaland Snow Peaks Runestone', targetX: 1470, targetY: 26.0, targetZ: -1245, radius: 28, type: 'drive_checkpoint' },
      { id: 'fj_3', label: 'Defeat 3 Balheimr Volcanic Marauders', targetX: 2010, targetY: 12.0, targetZ: -985, radius: 58, type: 'neutralize', requiredCount: 3 },
      { id: 'fj_4', label: 'Recover the Relic in Balheimr Lava Caverns', targetX: 2030, targetY: 12.0, targetZ: -990, radius: 24, type: 'goto' },
    ],
  },
  {
    id: 'campaign_04_apex_grand_tour',
    title: 'Cross-Region: Mach-10000 Grand Tour',
    category: 'race',
    giverName: 'Rico Alvarez',
    description:
      'Unleash the Apex Quantum-X across the 18 km Hypersonic Track, tear through the Apex Pro Drift Arena, and sprint to the Neon Boardwalk Finish Arch.',
    startLocation: { x: -2380, z: -8400, name: 'Quantum 10,000 KM/H Track' },
    reward: 45000,
    timeLimit: 260,
    objectives: [
      { id: 'gt_1', label: 'Launch from Quantum 10,000 KM/H Speedway Gate', targetX: -2380, targetY: 0, targetZ: -8400, radius: 36, type: 'drive_checkpoint' },
      { id: 'gt_2', label: 'Blast through Mid-Track Hypersonic Sensor Gate', targetX: -2380, targetY: 0, targetZ: 0, radius: 48, type: 'drive_checkpoint' },
      { id: 'gt_3', label: 'Sweep through Apex Pro Drift Arena', targetX: 820, targetY: 0, targetZ: -560, radius: 36, type: 'drive_checkpoint' },
      { id: 'gt_4', label: 'Cross the Neon Boardwalk Finish Arch', targetX: 152, targetY: 0, targetZ: 18, radius: 26, type: 'drive_checkpoint' },
    ],
  },
];

export type QuickLaunchPresetId =
  | 'vice_hustle'
  | 'avengers_patrol'
  | 'kerala_hypertrack'
  | 'fjordur_drake'
  | 'titan_clash'
  | 'sheru_drift';

export interface QuickLaunchPreset {
  id: QuickLaunchPresetId;
  title: string;
  region: string;
  summary: string;
  accent: string;
}

export const QUICK_LAUNCH_PRESETS: QuickLaunchPreset[] = [
  {
    id: 'vice_hustle',
    title: 'Vice City Street Hustle',
    region: 'Neon Boardwalk',
    summary: 'Solaris GT parked curb-side · Chapter 1 active',
    accent: 'border-amber-400/50 text-amber-300',
  },
  {
    id: 'avengers_patrol',
    title: 'Avengers Tower Air Patrol',
    region: 'Stark Armory',
    summary: 'Iron Man Mk 85 equipped · Perimeter Defense mission',
    accent: 'border-sky-400/50 text-sky-300',
  },
  {
    id: 'kerala_hypertrack',
    title: 'Kerala BJP & Quantum-X',
    region: 'Kochi MG Road',
    summary: 'Apex Quantum-X 10000 ready · Monsoon Ledger job',
    accent: 'border-emerald-400/50 text-emerald-300',
  },
  {
    id: 'fjordur_drake',
    title: 'Fjordur Rock Drake Expedition',
    region: 'Vardiland',
    summary: 'Rock Drake summoned · Runestone Expedition active',
    accent: 'border-cyan-400/50 text-cyan-300',
  },
  {
    id: 'titan_clash',
    title: 'SpaceGodzilla vs King Kong',
    region: 'Titan Kaiju Arena',
    summary: 'Live heavyweight arena match ringside',
    accent: 'border-rose-400/50 text-rose-300',
  },
  {
    id: 'sheru_drift',
    title: 'Sheru Bhai Pro Drift',
    region: 'Apex Drift Arena',
    summary: 'Sheru Bhai + Bodyguards + Drift Skyline + Rolls VIP',
    accent: 'border-fuchsia-400/50 text-fuchsia-300',
  },
];

export interface SaveSlotSummary {
  slot: 1 | 2 | 3;
  exists: boolean;
  savedAt?: string;
  wallet?: number;
  bankBalance?: number;
  outfitId?: string;
}

