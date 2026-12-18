export type MatchMode = 'arena_brawl' | 'free_roam';
export type RoomStatus = 'waiting' | 'playing' | 'ended';
export type CrateKind = 'armor' | 'bounty' | 'overcharge';

export interface SupplyCrateState {
  id: string;
  label: string;
  kind: CrateKind;
  x: number;
  y: number;
  z: number;
  active: boolean;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  protagonist: string;
  suit: string;
  weapon: string;
  vehicleSpecId: string | null;
  vehicleColor: string | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  inAir: boolean;
  isCrouching: boolean;
  isSwimming: boolean;
  isSwinging: boolean;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  score: number;
  pingMs: number;
  spawnProtectMs: number;
  seq: number;
}

export interface PlayerDelta {
  id: string;
  name?: string;
  isHost?: boolean;
  ready?: boolean;
  connected?: boolean;
  protagonist?: string;
  suit?: string;
  weapon?: string;
  vehicleSpecId?: string | null;
  vehicleColor?: string | null;
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  inAir?: boolean;
  isCrouching?: boolean;
  isSwimming?: boolean;
  isSwinging?: boolean;
  hp?: number;
  kills?: number;
  deaths?: number;
  score?: number;
  pingMs?: number;
  spawnProtectMs?: number;
  seq?: number;
}

export interface PublicRoomSummary {
  roomCode: string;
  hostName: string;
  mode: MatchMode;
  status: RoomStatus;
  playerCount: number;
  maxPlayers: number;
}

export interface ChatFeedItem {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  ts: number;
  system?: boolean;
}

export interface CombatEventPayload {
  seq: number;
  attackerId: string;
  attackerName: string;
  weapon: string;
  origin: [number, number, number];
  hitPoint: [number, number, number];
  targetId?: string;
  targetName?: string;
  damage?: number;
  killed?: boolean;
  blockedBySpawnShield?: boolean;
  respawnPos?: [number, number, number];
}

export interface CrateEventPayload {
  crateId: string;
  collectorId: string;
  collectorName: string;
  kind: CrateKind;
  points: number;
  heal: number;
}

export type ClientWsMessage =
  | {
      type: 'create_room';
      name: string;
      mode: MatchMode;
      isPrivate: boolean;
      protagonist?: string;
    }
  | {
      type: 'join_room';
      name: string;
      roomCode: string;
      rejoinToken?: string;
      protagonist?: string;
    }
  | {
      type: 'quick_play';
      name: string;
      mode?: MatchMode;
      protagonist?: string;
    }
  | { type: 'leave_room' }
  | { type: 'toggle_ready'; ready?: boolean }
  | { type: 'start_match' }
  | { type: 'restart_match' }
  | {
      type: 'player_input';
      seq: number;
      x: number;
      y: number;
      z: number;
      yaw: number;
      vx: number;
      vy: number;
      vz: number;
      protagonist: string;
      suit: string;
      weapon: string;
      vehicleSpecId: string | null;
      vehicleColor: string | null;
      inAir: boolean;
      isCrouching: boolean;
      isSwimming: boolean;
      isSwinging: boolean;
    }
  | {
      type: 'fire_shot';
      weapon: string;
      suit: string;
      origin: [number, number, number];
      dir: [number, number, number];
      hitPoint: [number, number, number];
      targetId?: string;
      isArea?: boolean;
      radius?: number;
    }
  | { type: 'claim_crate'; crateId: string }
  | { type: 'chat_msg'; text: string }
  | { type: 'ping'; ts: number };

export type ServerWsMessage =
  | {
      type: 'room_snapshot';
      selfId: string;
      rejoinToken: string;
      roomCode: string;
      mode: MatchMode;
      isPrivate: boolean;
      status: RoomStatus;
      targetScore: number;
      timeLeftSec: number;
      winnerId: string | null;
      winnerName: string | null;
      serverTime: number;
      players: RemotePlayerState[];
      crates: SupplyCrateState[];
    }
  | {
      type: 'world_delta';
      serverTime: number;
      timeLeftSec: number;
      status: RoomStatus;
      winnerId?: string | null;
      winnerName?: string | null;
      players?: PlayerDelta[];
      removedIds?: string[];
      crates?: SupplyCrateState[];
    }
  | ({ type: 'combat_event' } & CombatEventPayload)
  | ({ type: 'crate_event' } & CrateEventPayload)
  | ({ type: 'chat_event' } & ChatFeedItem)
  | { type: 'pong'; ts: number; serverTime: number }
  | { type: 'error'; code: string; message: string };
