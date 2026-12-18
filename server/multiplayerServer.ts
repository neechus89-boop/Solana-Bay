import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ClientWsMessage,
  CrateKind,
  MatchMode,
  PlayerDelta,
  PublicRoomSummary,
  RemotePlayerState,
  RoomStatus,
  ServerWsMessage,
  SupplyCrateState,
} from '../src/shared/multiplayerTypes.ts';

const MAX_PLAYERS_PER_ROOM = 12;
const ARENA_DURATION_SEC = 300;
const ARENA_TARGET_KILLS = 10;
const SPAWN_PROTECTION_MS = 3500;
const RECONNECT_GRACE_MS = 18_000;
const EMPTY_ROOM_TTL_MS = 60_000;
const CRATE_RESPAWN_MS = 24_000;
const TICK_MS = 50; // 20 Hz authoritative simulation + delta broadcast

const SPAWN_POINTS: readonly [number, number, number, number][] = [
  [152, 0.2, 18, Math.PI / 2],      // Vice City Boardwalk
  [112, 0.2, -14, -Math.PI / 2],    // Vice City Midtown
  [395, 0.2, -430, 0],              // Avengers Tower Plaza
  [-18, 0.2, 232, Math.PI],         // Solana Airport Terminal
  [1240, 0.4, -44, -Math.PI / 2],   // Kerala Fort Kochi
  [1415, 1.5, -715, 0],             // Fjordur Vardiland
];

interface CrateSeed {
  id: string;
  label: string;
  kind: CrateKind;
  x: number;
  y: number;
  z: number;
}

const CRATE_SEEDS: readonly CrateSeed[] = [
  { id: 'crate_boardwalk', label: 'Boardwalk Armor Drop', kind: 'armor', x: 162, y: 0.7, z: 42 },
  { id: 'crate_avengers', label: 'Stark Overcharge Core', kind: 'overcharge', x: 395, y: 0.7, z: -475 },
  { id: 'crate_airport', label: 'Runway Bounty Stash', kind: 'bounty', x: -55, y: 0.7, z: 365 },
  { id: 'crate_kerala', label: 'Kochi Spice Bounty', kind: 'bounty', x: 1286, y: 0.7, z: -60 },
  { id: 'crate_drift', label: 'Apex Drift Armor', kind: 'armor', x: 840, y: 0.7, z: -720 },
  { id: 'crate_fjordur', label: 'Fjordur Runic Core', kind: 'overcharge', x: 1410, y: 2.2, z: -720 },
];

const WEAPON_STATS: Record<string, { damage: number; range: number; cooldownMs: number }> = {
  unarmed: { damage: 14, range: 4.5, cooldownMs: 360 },
  stun_baton: { damage: 22, range: 5.2, cooldownMs: 420 },
  pistol: { damage: 22, range: 115, cooldownMs: 210 },
  shotgun: { damage: 46, range: 44, cooldownMs: 560 },
  smg: { damage: 15, range: 95, cooldownMs: 85 },
  rifle: { damage: 27, range: 175, cooldownMs: 115 },
  grenade: { damage: 55, range: 36, cooldownMs: 850 },
  tank_cannon: { damage: 68, range: 190, cooldownMs: 900 },
  aircraft_cannon: { damage: 34, range: 220, cooldownMs: 240 },
  suit_power: { damage: 42, range: 140, cooldownMs: 220 },
};

const VALID_PROTAGONISTS = new Set(['spiderman', 'maya', 'sheru_bhai']);

interface ServerCrate extends SupplyCrateState {
  respawnAt: number;
}

interface ServerPlayer extends RemotePlayerState {
  rejoinToken: string;
  ws: WebSocket | null;
  spawnProtectedUntil: number;
  disconnectedAt: number;
  lastShotAt: number;
  lastInputAt: number;
  inputCountWindowStart: number;
  inputCountInWindow: number;
  lastBroadcast: RemotePlayerState | null;
}

interface GameRoom {
  code: string;
  mode: MatchMode;
  isPrivate: boolean;
  status: RoomStatus;
  targetScore: number;
  timeLeftSec: number;
  winnerId: string | null;
  winnerName: string | null;
  players: Map<string, ServerPlayer>;
  crates: ServerCrate[];
  removedIdsPending: string[];
  cratesDirty: boolean;
  matchMetaDirty: boolean;
  nextPlayerNum: number;
  combatSeq: number;
  createdAt: number;
  emptySince: number | null;
  lastTickAt: number;
}

interface SocketMeta {
  ws: WebSocket;
  roomCode: string | null;
  playerId: string | null;
  alive: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 20);
  return cleaned || 'Player';
}

function sanitizeShortToken(raw: unknown, fallback: string, maxLen = 36): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9_#-]/g, '').slice(0, maxLen);
  return cleaned || fallback;
}

function isFiniteTuple3(val: unknown): val is [number, number, number] {
  return (
    Array.isArray(val) &&
    val.length === 3 &&
    typeof val[0] === 'number' &&
    Number.isFinite(val[0]) &&
    typeof val[1] === 'number' &&
    Number.isFinite(val[1]) &&
    typeof val[2] === 'number' &&
    Number.isFinite(val[2])
  );
}

function generateRoomCode(existing: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export class MultiplayerCoordinator {
  private rooms = new Map<string, GameRoom>();
  private socketMeta = new Map<WebSocket, SocketMeta>();
  private wss: WebSocketServer;
  private tickTimer: ReturnType<typeof setInterval>;
  private heartbeatTimer: ReturnType<typeof setInterval>;

  constructor(server: http.Server) {
    this.wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

    this.wss.on('connection', (ws) => {
      const meta: SocketMeta = { ws, roomCode: null, playerId: null, alive: true };
      this.socketMeta.set(ws, meta);

      ws.on('pong', () => {
        meta.alive = true;
      });

      ws.on('message', (raw) => {
        if (typeof raw !== 'string' && !Buffer.isBuffer(raw)) return;
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 8192) return;
        let msg: ClientWsMessage;
        try {
          msg = JSON.parse(text) as ClientWsMessage;
        } catch {
          this.send(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message format.' });
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;
        this.handleClientMessage(meta, msg);
      });

      ws.on('close', () => {
        this.handleSocketDisconnect(meta);
        this.socketMeta.delete(ws);
      });

      ws.on('error', () => {
        this.handleSocketDisconnect(meta);
        this.socketMeta.delete(ws);
      });
    });

    this.tickTimer = setInterval(() => this.tickRooms(), TICK_MS);
    this.heartbeatTimer = setInterval(() => this.runHeartbeat(), 25_000);
  }

  public getPublicRooms(): PublicRoomSummary[] {
    const out: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPrivate) continue;
      let connectedCount = 0;
      let hostName = 'Host';
      for (const p of room.players.values()) {
        if (p.connected) connectedCount++;
        if (p.isHost) hostName = p.name;
      }
      if (connectedCount === 0) continue;
      out.push({
        roomCode: room.code,
        hostName,
        mode: room.mode,
        status: room.status,
        playerCount: connectedCount,
        maxPlayers: MAX_PLAYERS_PER_ROOM,
      });
    }
    return out.sort((a, b) => b.playerCount - a.playerCount).slice(0, 20);
  }

  public dispose() {
    clearInterval(this.tickTimer);
    clearInterval(this.heartbeatTimer);
    this.wss.close();
  }

  private send(ws: WebSocket | null, payload: ServerWsMessage) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }

  private broadcastRoom(room: GameRoom, payload: ServerWsMessage, excludePlayerId?: string) {
    const raw = JSON.stringify(payload);
    for (const p of room.players.values()) {
      if (excludePlayerId && p.id === excludePlayerId) continue;
      if (p.connected && p.ws && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(raw);
      }
    }
  }

  private toPublicPlayerState(p: ServerPlayer, now: number): RemotePlayerState {
    return {
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      ready: p.ready,
      connected: p.connected,
      protagonist: p.protagonist,
      suit: p.suit,
      weapon: p.weapon,
      vehicleSpecId: p.vehicleSpecId,
      vehicleColor: p.vehicleColor,
      x: round2(p.x),
      y: round2(p.y),
      z: round2(p.z),
      yaw: round3(p.yaw),
      vx: round1(p.vx),
      vy: round1(p.vy),
      vz: round1(p.vz),
      inAir: p.inAir,
      isCrouching: p.isCrouching,
      isSwimming: p.isSwimming,
      isSwinging: p.isSwinging,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
      pingMs: p.pingMs,
      spawnProtectMs: Math.max(0, p.spawnProtectedUntil - now),
      seq: p.seq,
    };
  }

  private sendSnapshotToPlayer(room: GameRoom, player: ServerPlayer) {
    const now = Date.now();
    const players: RemotePlayerState[] = [];
    for (const p of room.players.values()) {
      players.push(this.toPublicPlayerState(p, now));
    }
    this.send(player.ws, {
      type: 'room_snapshot',
      selfId: player.id,
      rejoinToken: player.rejoinToken,
      roomCode: room.code,
      mode: room.mode,
      isPrivate: room.isPrivate,
      status: room.status,
      targetScore: room.targetScore,
      timeLeftSec: Math.ceil(room.timeLeftSec),
      winnerId: room.winnerId,
      winnerName: room.winnerName,
      serverTime: now,
      players,
      crates: room.crates.map((c) => ({
        id: c.id,
        label: c.label,
        kind: c.kind,
        x: c.x,
        y: c.y,
        z: c.z,
        active: c.active,
      })),
    });
  }

  private createRoomEntity(mode: MatchMode, isPrivate: boolean): GameRoom {
    const existingCodes = new Set(this.rooms.keys());
    const code = generateRoomCode(existingCodes);
    const now = Date.now();
    const room: GameRoom = {
      code,
      mode,
      isPrivate,
      status: mode === 'free_roam' ? 'playing' : 'waiting',
      targetScore: ARENA_TARGET_KILLS,
      timeLeftSec: mode === 'arena_brawl' ? ARENA_DURATION_SEC : 0,
      winnerId: null,
      winnerName: null,
      players: new Map(),
      crates: CRATE_SEEDS.map((s) => ({
        id: s.id,
        label: s.label,
        kind: s.kind,
        x: s.x,
        y: s.y,
        z: s.z,
        active: true,
        respawnAt: 0,
      })),
      removedIdsPending: [],
      cratesDirty: false,
      matchMetaDirty: false,
      nextPlayerNum: 1,
      combatSeq: 1,
      createdAt: now,
      emptySince: null,
      lastTickAt: now,
    };
    this.rooms.set(code, room);
    return room;
  }

  private createPlayerInRoom(
    room: GameRoom,
    ws: WebSocket,
    name: string,
    protagonistRaw?: string,
    isHost = false
  ): ServerPlayer {
    const idx = (room.nextPlayerNum - 1) % SPAWN_POINTS.length;
    const [sx, sy, sz, syaw] = SPAWN_POINTS[idx];
    const id = `p${room.nextPlayerNum++}`;
    const now = Date.now();
    const protagonist = protagonistRaw && VALID_PROTAGONISTS.has(protagonistRaw) ? protagonistRaw : 'spiderman';

    const player: ServerPlayer = {
      id,
      name,
      isHost,
      ready: isHost || room.mode === 'free_roam',
      connected: true,
      protagonist,
      suit: 'none',
      weapon: 'pistol',
      vehicleSpecId: null,
      vehicleColor: null,
      x: sx + (room.players.size % 3) * 2.2,
      y: sy,
      z: sz,
      yaw: syaw,
      vx: 0,
      vy: 0,
      vz: 0,
      inAir: false,
      isCrouching: false,
      isSwimming: false,
      isSwinging: false,
      hp: 100,
      maxHp: 100,
      kills: 0,
      deaths: 0,
      score: 0,
      pingMs: 0,
      spawnProtectMs: SPAWN_PROTECTION_MS,
      seq: 0,
      rejoinToken: crypto.randomBytes(12).toString('hex'),
      ws,
      spawnProtectedUntil: now + SPAWN_PROTECTION_MS,
      disconnectedAt: 0,
      lastShotAt: 0,
      lastInputAt: 0,
      inputCountWindowStart: now,
      inputCountInWindow: 0,
      lastBroadcast: null,
    };
    room.players.set(id, player);
    room.emptySince = null;
    return player;
  }

  private attachSocketToPlayer(meta: SocketMeta, room: GameRoom, player: ServerPlayer) {
    meta.roomCode = room.code;
    meta.playerId = player.id;
    player.ws = meta.ws;
    player.connected = true;
    player.disconnectedAt = 0;
  }

  private detachAndRemovePlayer(room: GameRoom, playerId: string, reason: string) {
    const target = room.players.get(playerId);
    if (!target) return;
    const wasHost = target.isHost;
    room.players.delete(playerId);
    room.removedIdsPending.push(playerId);

    this.broadcastSystemChat(room, `${target.name} ${reason}.`);

    if (wasHost) {
      let nextHost: ServerPlayer | null = null;
      for (const candidate of room.players.values()) {
        if (candidate.connected) {
          nextHost = candidate;
          break;
        }
      }
      if (!nextHost) {
        for (const candidate of room.players.values()) {
          nextHost = candidate;
          break;
        }
      }
      if (nextHost) {
        nextHost.isHost = true;
        this.broadcastSystemChat(room, `${nextHost.name} is now room host.`);
      }
    }

    let anyConnected = false;
    for (const p of room.players.values()) {
      if (p.connected) {
        anyConnected = true;
        break;
      }
    }
    if (!anyConnected) {
      room.emptySince = Date.now();
    }
  }

  private leaveCurrentRoom(meta: SocketMeta, explicit: boolean) {
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    const pid = meta.playerId;
    meta.roomCode = null;
    meta.playerId = null;
    if (!room) return;
    const player = room.players.get(pid);
    if (!player) return;

    if (explicit) {
      player.ws = null;
      this.detachAndRemovePlayer(room, pid, 'left the room');
    } else {
      player.ws = null;
      player.connected = false;
      player.disconnectedAt = Date.now();
      let anyConnected = false;
      for (const p of room.players.values()) {
        if (p.connected) {
          anyConnected = true;
          break;
        }
      }
      if (!anyConnected) {
        room.emptySince = Date.now();
      }
    }
  }

  private handleSocketDisconnect(meta: SocketMeta) {
    this.leaveCurrentRoom(meta, false);
  }

  private broadcastSystemChat(room: GameRoom, text: string) {
    this.broadcastRoom(room, {
      type: 'chat_event',
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'server',
      senderName: 'SOLANA NETWORK',
      text,
      ts: Date.now(),
      system: true,
    });
  }

  private handleClientMessage(meta: SocketMeta, msg: ClientWsMessage) {
    switch (msg.type) {
      case 'ping': {
        if (typeof msg.ts !== 'number' || !Number.isFinite(msg.ts)) return;
        const now = Date.now();
        if (meta.roomCode && meta.playerId) {
          const room = this.rooms.get(meta.roomCode);
          const player = room?.players.get(meta.playerId);
          if (player) {
            const rtt = Math.max(0, Math.min(999, Math.round(now - msg.ts)));
            if (rtt < 950) player.pingMs = rtt;
          }
        }
        this.send(meta.ws, { type: 'pong', ts: msg.ts, serverTime: now });
        return;
      }

      case 'create_room': {
        this.leaveCurrentRoom(meta, true);
        const mode: MatchMode = msg.mode === 'arena_brawl' ? 'arena_brawl' : 'free_roam';
        const isPrivate = Boolean(msg.isPrivate);
        const name = sanitizeName(msg.name);
        const room = this.createRoomEntity(mode, isPrivate);
        const player = this.createPlayerInRoom(room, meta.ws, name, msg.protagonist, true);
        this.attachSocketToPlayer(meta, room, player);
        this.sendSnapshotToPlayer(room, player);
        this.broadcastSystemChat(room, `${player.name} created ${mode === 'arena_brawl' ? 'Arena Brawl' : 'Free Roam'} room ${room.code}.`);
        return;
      }

      case 'join_room': {
        const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase().slice(0, 8) : '';
        const room = this.rooms.get(code);
        if (!room) {
          this.send(meta.ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: `Room ${code || '?'} not found or expired.` });
          return;
        }
        const name = sanitizeName(msg.name);

        // Seamless Rejoin if valid rejoinToken matches existing disconnected/reconnecting slot!
        if (typeof msg.rejoinToken === 'string' && msg.rejoinToken.length > 0) {
          for (const existing of room.players.values()) {
            if (existing.rejoinToken === msg.rejoinToken) {
              if (meta.roomCode && meta.roomCode !== room.code) {
                this.leaveCurrentRoom(meta, true);
              }
              existing.name = name;
              this.attachSocketToPlayer(meta, room, existing);
              room.emptySince = null;
              this.sendSnapshotToPlayer(room, existing);
              this.broadcastSystemChat(room, `${existing.name} reconnected.`);
              return;
            }
          }
        }

        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          this.send(meta.ws, { type: 'error', code: 'ROOM_FULL', message: `Room ${code} is full (${MAX_PLAYERS_PER_ROOM} players max).` });
          return;
        }

        this.leaveCurrentRoom(meta, true);
        const isHost = room.players.size === 0;
        const player = this.createPlayerInRoom(room, meta.ws, name, msg.protagonist, isHost);
        this.attachSocketToPlayer(meta, room, player);
        this.sendSnapshotToPlayer(room, player);
        this.broadcastSystemChat(room, `${player.name} joined the match.`);
        return;
      }

      case 'quick_play': {
        this.leaveCurrentRoom(meta, true);
        const desiredMode: MatchMode = msg.mode === 'arena_brawl' ? 'arena_brawl' : 'free_roam';
        const name = sanitizeName(msg.name);

        let targetRoom: GameRoom | null = null;
        for (const candidate of this.rooms.values()) {
          if (candidate.isPrivate) continue;
          if (candidate.status === 'ended') continue;
          if (msg.mode && candidate.mode !== desiredMode) continue;
          if (candidate.players.size < MAX_PLAYERS_PER_ROOM) {
            targetRoom = candidate;
            break;
          }
        }

        const created = !targetRoom;
        if (!targetRoom) {
          targetRoom = this.createRoomEntity(desiredMode, false);
        }
        const isHost = targetRoom.players.size === 0;
        const player = this.createPlayerInRoom(targetRoom, meta.ws, name, msg.protagonist, isHost);
        this.attachSocketToPlayer(meta, targetRoom, player);
        this.sendSnapshotToPlayer(targetRoom, player);
        this.broadcastSystemChat(
          targetRoom,
          created ? `${player.name} opened public room ${targetRoom.code}.` : `${player.name} joined via Quick Play.`
        );
        return;
      }

      case 'leave_room': {
        this.leaveCurrentRoom(meta, true);
        return;
      }
    }

    // All remaining messages require being inside a room
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    const player = room?.players.get(meta.playerId);
    if (!room || !player) return;

    switch (msg.type) {
      case 'toggle_ready': {
        player.ready = typeof msg.ready === 'boolean' ? msg.ready : !player.ready;
        return;
      }

      case 'start_match': {
        if (!player.isHost) {
          this.send(meta.ws, { type: 'error', code: 'NOT_HOST', message: 'Only the room host can start the match.' });
          return;
        }
        if (room.status === 'waiting') {
          this.resetMatchState(room, 'playing');
          this.broadcastSystemChat(room, 'Match started! First to 10 KOs or highest score wins.');
        }
        return;
      }

      case 'restart_match': {
        if (!player.isHost) {
          this.send(meta.ws, { type: 'error', code: 'NOT_HOST', message: 'Only the room host can restart the match.' });
          return;
        }
        this.resetMatchState(room, 'playing');
        this.broadcastSystemChat(room, 'Rematch started! Scores and spawns reset.');
        return;
      }

      case 'player_input': {
        const now = Date.now();
        if (now - player.inputCountWindowStart > 1000) {
          player.inputCountWindowStart = now;
          player.inputCountInWindow = 0;
        }
        player.inputCountInWindow++;
        if (player.inputCountInWindow > 40) return; // gentle rate cap

        if (
          typeof msg.x !== 'number' || !Number.isFinite(msg.x) ||
          typeof msg.y !== 'number' || !Number.isFinite(msg.y) ||
          typeof msg.z !== 'number' || !Number.isFinite(msg.z) ||
          typeof msg.yaw !== 'number' || !Number.isFinite(msg.yaw) ||
          typeof msg.vx !== 'number' || !Number.isFinite(msg.vx) ||
          typeof msg.vy !== 'number' || !Number.isFinite(msg.vy) ||
          typeof msg.vz !== 'number' || !Number.isFinite(msg.vz)
        ) {
          return;
        }

        // Anti-out-of-bounds clamp covering Vice City, Kerala, Fjordur, and 10,000km Speedway
        player.x = clamp(msg.x, -3000, 3000);
        player.y = clamp(msg.y, -40, 1400);
        player.z = clamp(msg.z, -9500, 9500);
        player.yaw = msg.yaw;
        player.vx = clamp(msg.vx, -3200, 3200);
        player.vy = clamp(msg.vy, -400, 400);
        player.vz = clamp(msg.vz, -3200, 3200);
        player.protagonist = VALID_PROTAGONISTS.has(msg.protagonist) ? msg.protagonist : player.protagonist;
        player.suit = sanitizeShortToken(msg.suit, 'none', 24);
        player.weapon = sanitizeShortToken(msg.weapon, 'pistol', 24);
        player.vehicleSpecId = msg.vehicleSpecId ? sanitizeShortToken(msg.vehicleSpecId, '', 36) : null;
        player.vehicleColor =
          typeof msg.vehicleColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.vehicleColor)
            ? msg.vehicleColor
            : null;
        player.inAir = Boolean(msg.inAir);
        player.isCrouching = Boolean(msg.isCrouching);
        player.isSwimming = Boolean(msg.isSwimming);
        player.isSwinging = Boolean(msg.isSwinging);
        player.seq = typeof msg.seq === 'number' && Number.isFinite(msg.seq) ? Math.floor(msg.seq) : player.seq + 1;
        player.lastInputAt = now;
        return;
      }

      case 'fire_shot': {
        this.handleFireShot(room, player, msg);
        return;
      }

      case 'claim_crate': {
        this.handleClaimCrate(room, player, msg.crateId);
        return;
      }

      case 'chat_msg': {
        if (typeof msg.text !== 'string') return;
        const clean = msg.text.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 180);
        if (!clean) return;
        this.broadcastRoom(room, {
          type: 'chat_event',
          id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: player.id,
          senderName: player.name,
          text: clean,
          ts: Date.now(),
        });
        return;
      }
    }
  }

  private resetMatchState(room: GameRoom, nextStatus: RoomStatus) {
    const now = Date.now();
    room.status = nextStatus;
    room.timeLeftSec = room.mode === 'arena_brawl' ? ARENA_DURATION_SEC : 0;
    room.winnerId = null;
    room.winnerName = null;
    room.matchMetaDirty = true;

    let idx = 0;
    for (const p of room.players.values()) {
      const [sx, sy, sz, syaw] = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.x = sx + (idx % 3) * 2.2;
      p.y = sy;
      p.z = sz;
      p.yaw = syaw;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.hp = p.maxHp;
      p.kills = 0;
      p.deaths = 0;
      p.score = 0;
      p.spawnProtectedUntil = now + SPAWN_PROTECTION_MS;
      idx++;
    }
    for (const c of room.crates) {
      c.active = true;
      c.respawnAt = 0;
    }
    room.cratesDirty = true;

    for (const p of room.players.values()) {
      if (p.connected) this.sendSnapshotToPlayer(room, p);
    }
  }

  private handleClaimCrate(room: GameRoom, player: ServerPlayer, crateIdRaw: unknown) {
    if (room.status !== 'playing') return;
    if (typeof crateIdRaw !== 'string') return;
    const crate = room.crates.find((c) => c.id === crateIdRaw);
    if (!crate || !crate.active) return;

    const dist = Math.hypot(player.x - crate.x, player.z - crate.z);
    if (dist > 6.5 || Math.abs(player.y - crate.y) > 6.5) return;

    crate.active = false;
    crate.respawnAt = Date.now() + CRATE_RESPAWN_MS;
    room.cratesDirty = true;

    const points = crate.kind === 'bounty' ? 150 : 90;
    const heal = crate.kind === 'armor' ? 45 : 25;
    player.score += points;
    player.hp = Math.min(player.maxHp, player.hp + heal);

    this.broadcastRoom(room, {
      type: 'crate_event',
      crateId: crate.id,
      collectorId: player.id,
      collectorName: player.name,
      kind: crate.kind,
      points,
      heal,
    });
  }

  private handleFireShot(
    room: GameRoom,
    attacker: ServerPlayer,
    msg: Extract<ClientWsMessage, { type: 'fire_shot' }>
  ) {
    if (room.status !== 'playing') return;
    if (!isFiniteTuple3(msg.origin) || !isFiniteTuple3(msg.dir) || !isFiniteTuple3(msg.hitPoint)) return;

    const now = Date.now();
    const weaponKey = sanitizeShortToken(msg.weapon, 'pistol', 24);
    const stat = WEAPON_STATS[weaponKey] || WEAPON_STATS.pistol;

    // Server-enforced fire-rate cooldown (15% grace for jitter)
    if (now - attacker.lastShotAt < stat.cooldownMs * 0.85) return;
    attacker.lastShotAt = now;

    // Firing cancels shooter's own spawn shield immediately for fairness
    if (attacker.spawnProtectedUntil > now) {
      attacker.spawnProtectedUntil = 0;
    }

    // Validate shot origin against attacker's authoritative server coordinates
    const originDist = Math.hypot(
      msg.origin[0] - attacker.x,
      msg.origin[1] - (attacker.y + 1.3),
      msg.origin[2] - attacker.z
    );
    const safeOrigin: [number, number, number] =
      originDist <= 12
        ? [round2(msg.origin[0]), round2(msg.origin[1]), round2(msg.origin[2])]
        : [round2(attacker.x), round2(attacker.y + 1.35), round2(attacker.z)];

    const dLen = Math.hypot(msg.dir[0], msg.dir[1], msg.dir[2]) || 1;
    const dx = msg.dir[0] / dLen;
    const dy = msg.dir[1] / dLen;
    const dz = msg.dir[2] / dLen;

    let hitDamage: number | undefined;
    let killed = false;
    let blockedBySpawnShield = false;
    let targetName: string | undefined;
    let targetId: string | undefined;
    let respawnPos: [number, number, number] | undefined;

    if (typeof msg.targetId === 'string' && msg.targetId !== attacker.id) {
      const target = room.players.get(msg.targetId);
      if (target && target.connected && target.hp > 0) {
        targetId = target.id;
        targetName = target.name;

        if (target.spawnProtectedUntil > now) {
          blockedBySpawnShield = true;
        } else {
          // Authoritative hit check against server-stored target position
          const tx = target.x - safeOrigin[0];
          const ty = target.y + 1.05 - safeOrigin[1];
          const tz = target.z - safeOrigin[2];
          const distToTarget = Math.hypot(tx, ty, tz);

          let validHit = false;
          if (msg.isArea) {
            const areaR = clamp(typeof msg.radius === 'number' && Number.isFinite(msg.radius) ? msg.radius : 12, 2, 18);
            const blastDist = Math.hypot(msg.hitPoint[0] - target.x, msg.hitPoint[2] - target.z);
            validHit = distToTarget <= stat.range + areaR && blastDist <= areaR + 2.5;
          } else {
            const proj = tx * dx + ty * dy + tz * dz;
            if (proj >= 0 && proj <= stat.range + 6) {
              const cx = tx - dx * proj;
              const cy = ty - dy * proj;
              const cz = tz - dz * proj;
              const perpDistSq = cx * cx + cy * cy + cz * cz;
              const hitRadius = target.vehicleSpecId ? 3.2 : 1.75;
              validHit = perpDistSq <= hitRadius * hitRadius;
            }
          }

          if (validHit) {
            const dmg = target.vehicleSpecId ? Math.round(stat.damage * 0.72) : stat.damage;
            hitDamage = dmg;
            target.hp = Math.max(0, target.hp - dmg);

            if (target.hp <= 0) {
              killed = true;
              attacker.kills += 1;
              attacker.score += 100;
              target.deaths += 1;

              // Pick spawn point furthest from attacker
              let bestSpawn = SPAWN_POINTS[0];
              let bestDist = -1;
              for (const sp of SPAWN_POINTS) {
                const sd = Math.hypot(sp[0] - attacker.x, sp[2] - attacker.z);
                if (sd > bestDist) {
                  bestDist = sd;
                  bestSpawn = sp;
                }
              }
              target.x = bestSpawn[0];
              target.y = bestSpawn[1];
              target.z = bestSpawn[2];
              target.yaw = bestSpawn[3];
              target.vx = 0;
              target.vy = 0;
              target.vz = 0;
              target.hp = target.maxHp;
              target.vehicleSpecId = null;
              target.spawnProtectedUntil = now + SPAWN_PROTECTION_MS;
              respawnPos = [bestSpawn[0], bestSpawn[1], bestSpawn[2]];

              if (room.mode === 'arena_brawl' && attacker.kills >= room.targetScore) {
                room.status = 'ended';
                room.winnerId = attacker.id;
                room.winnerName = attacker.name;
                room.matchMetaDirty = true;
                this.broadcastSystemChat(room, `${attacker.name} won Arena Brawl (${attacker.kills} KOs)!`);
              }
            }
          }
        }
      }
    }

    this.broadcastRoom(room, {
      type: 'combat_event',
      seq: room.combatSeq++,
      attackerId: attacker.id,
      attackerName: attacker.name,
      weapon: weaponKey,
      origin: safeOrigin,
      hitPoint: [round2(msg.hitPoint[0]), round2(msg.hitPoint[1]), round2(msg.hitPoint[2])],
      targetId,
      targetName,
      damage: hitDamage,
      killed,
      blockedBySpawnShield,
      respawnPos,
    });
  }

  private tickRooms() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const dtSec = Math.max(0.01, Math.min(0.25, (now - room.lastTickAt) / 1000));
      room.lastTickAt = now;

      // Evict expired disconnected players beyond reconnect grace window
      for (const [pid, p] of room.players.entries()) {
        if (!p.connected && now - p.disconnectedAt > RECONNECT_GRACE_MS) {
          this.detachAndRemovePlayer(room, pid, 'timed out');
        }
      }

      // Clean up empty stale rooms
      if (room.players.size === 0 || (room.emptySince !== null && now - room.emptySince > EMPTY_ROOM_TTL_MS)) {
        this.rooms.delete(code);
        continue;
      }

      // Match countdown timer for Arena Brawl
      if (room.mode === 'arena_brawl' && room.status === 'playing') {
        room.timeLeftSec = Math.max(0, room.timeLeftSec - dtSec);
        if (room.timeLeftSec <= 0) {
          let best: ServerPlayer | null = null;
          for (const p of room.players.values()) {
            if (!best || p.score > best.score || (p.score === best.score && p.kills > best.kills)) {
              best = p;
            }
          }
          room.status = 'ended';
          room.winnerId = best?.id ?? null;
          room.winnerName = best?.name ?? null;
          room.matchMetaDirty = true;
          this.broadcastSystemChat(
            room,
            best ? `Time up! ${best.name} wins with ${best.score} pts (${best.kills} KOs)!` : 'Match ended!'
          );
        }
      }

      // Respawn collected Supply Crates
      for (const crate of room.crates) {
        if (!crate.active && now >= crate.respawnAt) {
          crate.active = true;
          crate.respawnAt = 0;
          room.cratesDirty = true;
        }
      }

      // Compute minimal per-player quantized deltas
      const playerDeltas: PlayerDelta[] = [];
      for (const p of room.players.values()) {
        const cur = this.toPublicPlayerState(p, now);
        const prev = p.lastBroadcast;
        if (!prev) {
          p.lastBroadcast = cur;
          playerDeltas.push(cur);
          continue;
        }
        const delta: PlayerDelta = { id: cur.id };
        let changed = false;

        if (cur.name !== prev.name) { delta.name = cur.name; changed = true; }
        if (cur.isHost !== prev.isHost) { delta.isHost = cur.isHost; changed = true; }
        if (cur.ready !== prev.ready) { delta.ready = cur.ready; changed = true; }
        if (cur.connected !== prev.connected) { delta.connected = cur.connected; changed = true; }
        if (cur.protagonist !== prev.protagonist) { delta.protagonist = cur.protagonist; changed = true; }
        if (cur.suit !== prev.suit) { delta.suit = cur.suit; changed = true; }
        if (cur.weapon !== prev.weapon) { delta.weapon = cur.weapon; changed = true; }
        if (cur.vehicleSpecId !== prev.vehicleSpecId) { delta.vehicleSpecId = cur.vehicleSpecId; changed = true; }
        if (cur.vehicleColor !== prev.vehicleColor) { delta.vehicleColor = cur.vehicleColor; changed = true; }
        if (cur.x !== prev.x) { delta.x = cur.x; changed = true; }
        if (cur.y !== prev.y) { delta.y = cur.y; changed = true; }
        if (cur.z !== prev.z) { delta.z = cur.z; changed = true; }
        if (cur.yaw !== prev.yaw) { delta.yaw = cur.yaw; changed = true; }
        if (cur.vx !== prev.vx) { delta.vx = cur.vx; changed = true; }
        if (cur.vy !== prev.vy) { delta.vy = cur.vy; changed = true; }
        if (cur.vz !== prev.vz) { delta.vz = cur.vz; changed = true; }
        if (cur.inAir !== prev.inAir) { delta.inAir = cur.inAir; changed = true; }
        if (cur.isCrouching !== prev.isCrouching) { delta.isCrouching = cur.isCrouching; changed = true; }
        if (cur.isSwimming !== prev.isSwimming) { delta.isSwimming = cur.isSwimming; changed = true; }
        if (cur.isSwinging !== prev.isSwinging) { delta.isSwinging = cur.isSwinging; changed = true; }
        if (cur.hp !== prev.hp) { delta.hp = cur.hp; changed = true; }
        if (cur.kills !== prev.kills) { delta.kills = cur.kills; changed = true; }
        if (cur.deaths !== prev.deaths) { delta.deaths = cur.deaths; changed = true; }
        if (cur.score !== prev.score) { delta.score = cur.score; changed = true; }
        if (cur.pingMs !== prev.pingMs) { delta.pingMs = cur.pingMs; changed = true; }
        if ((cur.spawnProtectMs > 0) !== (prev.spawnProtectMs > 0) || cur.spawnProtectMs > 0) {
          delta.spawnProtectMs = cur.spawnProtectMs;
          if ((cur.spawnProtectMs > 0) !== (prev.spawnProtectMs > 0)) changed = true;
        }

        if (changed) {
          delta.seq = cur.seq;
          p.lastBroadcast = cur;
          playerDeltas.push(delta);
        }
      }

      const hasRemoved = room.removedIdsPending.length > 0;
      const shouldBroadcast =
        playerDeltas.length > 0 ||
        hasRemoved ||
        room.cratesDirty ||
        room.matchMetaDirty ||
        (room.mode === 'arena_brawl' && room.status === 'playing' && Math.floor(now / 1000) !== Math.floor((now - TICK_MS) / 1000));

      if (shouldBroadcast) {
        const msg: ServerWsMessage = {
          type: 'world_delta',
          serverTime: now,
          timeLeftSec: Math.ceil(room.timeLeftSec),
          status: room.status,
          ...(room.matchMetaDirty ? { winnerId: room.winnerId, winnerName: room.winnerName } : {}),
          ...(playerDeltas.length > 0 ? { players: playerDeltas } : {}),
          ...(hasRemoved ? { removedIds: room.removedIdsPending } : {}),
          ...(room.cratesDirty
            ? {
                crates: room.crates.map((c) => ({
                  id: c.id,
                  label: c.label,
                  kind: c.kind,
                  x: c.x,
                  y: c.y,
                  z: c.z,
                  active: c.active,
                })),
              }
            : {}),
        };
        this.broadcastRoom(room, msg);
        room.removedIdsPending = [];
        room.cratesDirty = false;
        room.matchMetaDirty = false;
      }
    }
  }

  private runHeartbeat() {
    for (const [ws, meta] of this.socketMeta.entries()) {
      if (!meta.alive) {
        ws.terminate();
        continue;
      }
      meta.alive = false;
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }
  }
}
