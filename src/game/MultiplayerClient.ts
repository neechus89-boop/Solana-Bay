import type {
  ChatFeedItem,
  ClientWsMessage,
  CombatEventPayload,
  CrateEventPayload,
  MatchMode,
  PlayerDelta,
  PublicRoomSummary,
  RemotePlayerState,
  RoomStatus,
  ServerWsMessage,
  SupplyCrateState,
} from '../shared/multiplayerTypes';

export type ConnectionState = 'offline' | 'connecting' | 'connected' | 'reconnecting';

export interface LocalPlayerNetSample {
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

export interface MultiplayerCallbacks {
  onStateChange: () => void;
  onCombatEvent: (ev: CombatEventPayload) => void;
  onCrateEvent: (ev: CrateEventPayload) => void;
  onSelfRespawn: (pos: [number, number, number], notice: string) => void;
  onRemoteStateDelta?: (player: RemotePlayerState, serverTime: number) => void;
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

export class MultiplayerClient {
  public connectionState: ConnectionState = 'offline';
  public displayName = 'Player';
  public roomCode: string | null = null;
  public rejoinToken: string | null = null;
  public selfId: string | null = null;
  public mode: MatchMode = 'free_roam';
  public isPrivate = false;
  public status: RoomStatus = 'waiting';
  public targetScore = 10;
  public timeLeftSec = 0;
  public winnerId: string | null = null;
  public winnerName: string | null = null;
  public pingMs = 0;
  public lastError: string | null = null;
  public players = new Map<string, RemotePlayerState>();
  public crates: SupplyCrateState[] = [];
  public chat: ChatFeedItem[] = [];

  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private pendingAction: ClientWsMessage | null = null;
  private intentionalLeave = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private connectTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastSendAt = 0;
  private inputSeq = 1;
  private lastSentSample: LocalPlayerNetSample | null = null;
  private lastServerTimeOffsetMs = 0;
  private localSpawnProtectUntil = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public isInRoom(): boolean {
    return Boolean(this.roomCode && this.selfId);
  }

  public getSelfPlayer(): RemotePlayerState | null {
    return this.selfId ? this.players.get(this.selfId) ?? null : null;
  }

  public getRemainingSpawnProtectMs(): number {
    return Math.max(0, this.localSpawnProtectUntil - Date.now());
  }

  public async fetchPublicRooms(): Promise<PublicRoomSummary[]> {
    try {
      const resp = await fetch('/api/rooms');
      if (!resp.ok) return [];
      const json = (await resp.json()) as { rooms?: PublicRoomSummary[] };
      return Array.isArray(json.rooms) ? json.rooms : [];
    } catch {
      return [];
    }
  }

  public clearError() {
    if (this.lastError) {
      this.lastError = null;
      this.callbacks.onStateChange();
    }
  }

  public createRoom(name: string, mode: MatchMode, isPrivate: boolean, protagonist: string) {
    this.displayName = name.trim() || 'Player';
    this.lastError = null;
    this.intentionalLeave = false;
    this.rejoinToken = null;
    this.roomCode = null;
    this.dispatchWithSocket({
      type: 'create_room',
      name: this.displayName,
      mode,
      isPrivate,
      protagonist,
    });
  }

  public joinRoom(name: string, roomCode: string, protagonist: string) {
    const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!cleanCode) {
      this.lastError = 'Enter a room code to join, or click Quick Play.';
      this.callbacks.onStateChange();
      return;
    }
    this.displayName = name.trim() || 'Player';
    this.lastError = null;
    this.intentionalLeave = false;
    const tokenForSameRoom = this.roomCode === cleanCode ? this.rejoinToken ?? undefined : undefined;
    this.dispatchWithSocket({
      type: 'join_room',
      name: this.displayName,
      roomCode: cleanCode,
      rejoinToken: tokenForSameRoom,
      protagonist,
    });
  }

  public quickPlay(name: string, mode: MatchMode, protagonist: string) {
    this.displayName = name.trim() || 'Player';
    this.lastError = null;
    this.intentionalLeave = false;
    this.rejoinToken = null;
    this.roomCode = null;
    this.dispatchWithSocket({
      type: 'quick_play',
      name: this.displayName,
      mode,
      protagonist,
    });
  }

  public toggleReady(ready?: boolean) {
    this.sendMessage({ type: 'toggle_ready', ready });
  }

  public startMatch() {
    this.sendMessage({ type: 'start_match' });
  }

  public restartMatch() {
    this.sendMessage({ type: 'restart_match' });
  }

  public sendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.sendMessage({ type: 'chat_msg', text: trimmed.slice(0, 180) });
  }

  public claimCrate(crateId: string) {
    if (!this.isInRoom() || this.status !== 'playing') return;
    this.sendMessage({ type: 'claim_crate', crateId });
  }

  public fireShot(payload: Omit<Extract<ClientWsMessage, { type: 'fire_shot' }>, 'type'>) {
    if (!this.isInRoom() || this.status !== 'playing') return;
    this.localSpawnProtectUntil = 0;
    this.sendMessage({
      type: 'fire_shot',
      weapon: payload.weapon,
      suit: payload.suit,
      origin: [round2(payload.origin[0]), round2(payload.origin[1]), round2(payload.origin[2])],
      dir: [round3(payload.dir[0]), round3(payload.dir[1]), round3(payload.dir[2])],
      hitPoint: [round2(payload.hitPoint[0]), round2(payload.hitPoint[1]), round2(payload.hitPoint[2])],
      ...(payload.targetId ? { targetId: payload.targetId } : {}),
      ...(payload.isArea ? { isArea: true, radius: payload.radius } : {}),
    });
  }

  public sendPlayerInput(sample: LocalPlayerNetSample) {
    if (this.connectionState !== 'connected' || !this.isInRoom()) return;
    const now = performance.now();
    if (now - this.lastSendAt < 48) return; // max ~20.8 Hz

    const prev = this.lastSentSample;
    const elapsedKeepalive = now - this.lastSendAt > 360;
    const moved =
      !prev ||
      Math.abs(sample.x - prev.x) > 0.03 ||
      Math.abs(sample.y - prev.y) > 0.03 ||
      Math.abs(sample.z - prev.z) > 0.03 ||
      Math.abs(sample.yaw - prev.yaw) > 0.02 ||
      sample.protagonist !== prev.protagonist ||
      sample.suit !== prev.suit ||
      sample.weapon !== prev.weapon ||
      sample.vehicleSpecId !== prev.vehicleSpecId ||
      sample.inAir !== prev.inAir ||
      sample.isCrouching !== prev.isCrouching ||
      sample.isSwimming !== prev.isSwimming ||
      sample.isSwinging !== prev.isSwinging;

    if (!moved && !elapsedKeepalive) return;

    this.lastSendAt = now;
    this.lastSentSample = { ...sample };

    this.sendMessage({
      type: 'player_input',
      seq: this.inputSeq++,
      x: round2(sample.x),
      y: round2(sample.y),
      z: round2(sample.z),
      yaw: round3(sample.yaw),
      vx: round1(sample.vx),
      vy: round1(sample.vy),
      vz: round1(sample.vz),
      protagonist: sample.protagonist,
      suit: sample.suit,
      weapon: sample.weapon,
      vehicleSpecId: sample.vehicleSpecId,
      vehicleColor: sample.vehicleColor,
      inAir: sample.inAir,
      isCrouching: sample.isCrouching,
      isSwimming: sample.isSwimming,
      isSwinging: sample.isSwinging,
    });
  }

  public leaveRoom() {
    this.intentionalLeave = true;
    this.pendingAction = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendMessage({ type: 'leave_room' });
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.connectionState = 'offline';
    this.roomCode = null;
    this.rejoinToken = null;
    this.selfId = null;
    this.winnerId = null;
    this.winnerName = null;
    this.players.clear();
    this.crates = [];
    this.chat = [];
    this.lastSentSample = null;
    this.callbacks.onStateChange();
  }

  public dispose() {
    this.leaveRoom();
  }

  public getHudState() {
    const self = this.getSelfPlayer();
    return {
      connectionState: this.connectionState,
      roomCode: this.roomCode,
      mode: this.mode,
      isPrivate: this.isPrivate,
      status: this.status,
      selfId: this.selfId,
      isHost: Boolean(self?.isHost),
      timeLeftSec: this.timeLeftSec,
      targetScore: this.targetScore,
      winnerId: this.winnerId,
      winnerName: this.winnerName,
      pingMs: this.pingMs,
      spawnProtectMs: this.getRemainingSpawnProtectMs(),
      players: Array.from(this.players.values()),
      crates: this.crates,
      chat: this.chat,
      lastError: this.lastError,
    };
  }

  private dispatchWithSocket(msg: ClientWsMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendMessage(msg);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      // Queue the latest user choice onto the in-flight socket
      this.pendingAction = msg;
      this.callbacks.onStateChange();
      return;
    }
    this.pendingAction = msg;
    this.openSocket(false);
  }

  private sendMessage(msg: ClientWsMessage) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(msg));
  }

  private openSocket(isReconnect: boolean) {
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      return;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;

    this.connectionState = isReconnect ? 'reconnecting' : 'connecting';
    this.callbacks.onStateChange();

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      this.connectionState = 'offline';
      this.pendingAction = null;
      this.lastError = 'WebSocket blocked or unavailable in this browser.';
      this.callbacks.onStateChange();
      return;
    }
    this.ws = ws;

    this.connectTimer = window.setTimeout(() => {
      if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) {
        this.ws = null;
        this.pendingAction = null;
        this.connectionState = 'offline';
        this.lastError = 'Multiplayer server connection timed out. Tap Join or Quick Play to retry.';
        try {
          ws.onclose = null;
          ws.onerror = null;
          ws.close();
        } catch {
          // ignore close errors
        }
        this.callbacks.onStateChange();
      }
    }, 8000);

    ws.onopen = () => {
      if (this.ws !== ws) return;
      if (this.connectTimer !== null) {
        window.clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      this.connectionState = 'connected';
      this.reconnectAttempts = 0;
      this.lastError = null;
      this.lastSentSample = null;

      if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
      this.sendMessage({ type: 'ping', ts: Date.now() });
      this.pingTimer = window.setInterval(() => {
        this.sendMessage({ type: 'ping', ts: Date.now() });
      }, 4000);

      if (this.pendingAction) {
        this.sendMessage(this.pendingAction);
        this.pendingAction = null;
      } else if (isReconnect && this.roomCode && this.rejoinToken) {
        this.sendMessage({
          type: 'join_room',
          name: this.displayName,
          roomCode: this.roomCode,
          rejoinToken: this.rejoinToken,
        });
      }
      this.callbacks.onStateChange();
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      let msg: ServerWsMessage;
      try {
        msg = JSON.parse(event.data) as ServerWsMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.connectTimer !== null) {
        window.clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.intentionalLeave || !this.roomCode || !this.rejoinToken) {
        if (this.pendingAction) {
          this.pendingAction = null;
          this.lastError = 'Unable to connect to multiplayer server. Please try again.';
        }
        this.connectionState = 'offline';
        this.callbacks.onStateChange();
        return;
      }
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      if (this.ws === ws && !this.lastError && this.connectionState === 'connecting') {
        this.lastError = 'Connecting to multiplayer server failed. Retrying...';
      }
    };
  }

  private scheduleReconnect() {
    if (this.intentionalLeave || !this.roomCode || !this.rejoinToken) return;
    if (this.reconnectAttempts >= 6) {
      this.connectionState = 'offline';
      this.lastError = 'Connection lost. Rejoin room from lobby.';
      this.callbacks.onStateChange();
      return;
    }
    this.connectionState = 'reconnecting';
    const delayMs = Math.min(6000, 750 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts++;
    this.callbacks.onStateChange();
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket(true);
    }, delayMs);
  }

  private handleServerMessage(msg: ServerWsMessage) {
    switch (msg.type) {
      case 'pong': {
        const now = Date.now();
        this.pingMs = Math.max(0, Math.min(999, now - msg.ts));
        this.lastServerTimeOffsetMs = msg.serverTime - now;
        void this.lastServerTimeOffsetMs;
        return;
      }

      case 'error': {
        this.lastError = msg.message;
        if (msg.code === 'ROOM_NOT_FOUND' && this.connectionState === 'reconnecting') {
          this.roomCode = null;
          this.rejoinToken = null;
          this.selfId = null;
          this.connectionState = 'offline';
        }
        this.callbacks.onStateChange();
        return;
      }

      case 'room_snapshot': {
        const isNewRoom = this.roomCode !== msg.roomCode;
        this.selfId = msg.selfId;
        this.rejoinToken = msg.rejoinToken;
        this.roomCode = msg.roomCode;
        this.mode = msg.mode;
        this.isPrivate = msg.isPrivate;
        this.status = msg.status;
        this.targetScore = msg.targetScore;
        this.timeLeftSec = msg.timeLeftSec;
        this.winnerId = msg.winnerId;
        this.winnerName = msg.winnerName;
        this.lastError = null;
        this.crates = msg.crates;
        this.players.clear();

        const now = Date.now();
        for (const p of msg.players) {
          this.players.set(p.id, p);
          if (p.id === msg.selfId) {
            this.localSpawnProtectUntil = now + p.spawnProtectMs;
            if (isNewRoom && msg.mode === 'arena_brawl') {
              this.callbacks.onSelfRespawn(
                [p.x, p.y, p.z],
                `Joined Arena Brawl Room ${msg.roomCode}! 3.5s spawn shield active.`
              );
            }
          } else {
            this.callbacks.onRemoteStateDelta?.(p, msg.serverTime);
          }
        }
        this.callbacks.onStateChange();
        return;
      }

      case 'world_delta': {
        this.status = msg.status;
        this.timeLeftSec = msg.timeLeftSec;
        if (msg.winnerId !== undefined) this.winnerId = msg.winnerId;
        if (msg.winnerName !== undefined) this.winnerName = msg.winnerName;
        if (msg.crates) this.crates = msg.crates;

        if (msg.removedIds) {
          for (const rid of msg.removedIds) {
            this.players.delete(rid);
          }
        }

        if (msg.players) {
          const now = Date.now();
          for (const delta of msg.players) {
            const existing = this.players.get(delta.id);
            const merged = existing
              ? { ...existing, ...delta }
              : this.materializeFromDelta(delta);
            this.players.set(delta.id, merged);

            if (delta.id === this.selfId) {
              if (delta.spawnProtectMs !== undefined) {
                this.localSpawnProtectUntil = now + delta.spawnProtectMs;
              }
            } else {
              this.callbacks.onRemoteStateDelta?.(merged, msg.serverTime);
            }
          }
        }
        this.callbacks.onStateChange();
        return;
      }

      case 'combat_event': {
        if (msg.targetId === this.selfId && msg.killed && msg.respawnPos) {
          this.localSpawnProtectUntil = Date.now() + 3500;
          this.callbacks.onSelfRespawn(
            msg.respawnPos,
            `Eliminated by ${msg.attackerName}! Respawned with 3.5s spawn shield.`
          );
        }
        this.callbacks.onCombatEvent(msg);
        return;
      }

      case 'crate_event': {
        this.callbacks.onCrateEvent(msg);
        return;
      }

      case 'chat_event': {
        this.chat = [
          ...this.chat.slice(-29),
          {
            id: msg.id,
            senderId: msg.senderId,
            senderName: msg.senderName,
            text: msg.text,
            ts: msg.ts,
            system: msg.system,
          },
        ];
        this.callbacks.onStateChange();
        return;
      }
    }
  }

  private materializeFromDelta(delta: PlayerDelta): RemotePlayerState {
    return {
      id: delta.id,
      name: delta.name ?? 'Player',
      isHost: delta.isHost ?? false,
      ready: delta.ready ?? false,
      connected: delta.connected ?? true,
      protagonist: delta.protagonist ?? 'spiderman',
      suit: delta.suit ?? 'none',
      weapon: delta.weapon ?? 'pistol',
      vehicleSpecId: delta.vehicleSpecId ?? null,
      vehicleColor: delta.vehicleColor ?? null,
      x: delta.x ?? 152,
      y: delta.y ?? 0.2,
      z: delta.z ?? 18,
      yaw: delta.yaw ?? 0,
      vx: delta.vx ?? 0,
      vy: delta.vy ?? 0,
      vz: delta.vz ?? 0,
      inAir: delta.inAir ?? false,
      isCrouching: delta.isCrouching ?? false,
      isSwimming: delta.isSwimming ?? false,
      isSwinging: delta.isSwinging ?? false,
      hp: delta.hp ?? 100,
      maxHp: 100,
      kills: delta.kills ?? 0,
      deaths: delta.deaths ?? 0,
      score: delta.score ?? 0,
      pingMs: delta.pingMs ?? 0,
      spawnProtectMs: delta.spawnProtectMs ?? 0,
      seq: delta.seq ?? 0,
    };
  }
}
