import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Send,
  Shield,
  Swords,
  Trophy,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { GameEngine } from '../game/GameEngine';
import type { HUDSnapshot } from '../game/types';
import type { MatchMode, PublicRoomSummary } from '../shared/multiplayerTypes';

interface MultiplayerModalProps {
  engine: GameEngine;
  hud: HUDSnapshot;
  initialView?: 'lobby' | 'scoreboard';
  initialRoomCode?: string;
  onEnterCity: () => void;
  onClose: () => void;
}

const NAME_STORAGE_KEY = 'solana_mp_display_name';

function formatMatchClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function MultiplayerModal({
  engine,
  hud,
  initialView = 'lobby',
  initialRoomCode = '',
  onEnterCity,
  onClose,
}: MultiplayerModalProps) {
  const mp = engine.multiplayer.getHudState();
  const inRoom = Boolean(mp.roomCode);

  const [displayName, setDisplayName] = useState<string>(() => {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || 'Agent Vice';
    } catch {
      return 'Agent Vice';
    }
  });
  const [selectedMode, setSelectedMode] = useState<MatchMode>('arena_brawl');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [chatText, setChatText] = useState('');
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const joinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const refreshRooms = async () => {
    setLoadingRooms(true);
    const list = await engine.multiplayer.fetchPublicRooms();
    setPublicRooms(list);
    setLoadingRooms(false);
  };

  useEffect(() => {
    if (inRoom) return;
    void refreshRooms();
    const id = window.setInterval(() => {
      void refreshRooms();
    }, 4000);
    return () => window.clearInterval(id);
  }, [inRoom]);

  const persistName = (val: string) => {
    setDisplayName(val);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, val);
    } catch {
      // ignore storage errors
    }
  };

  const handleJoinByCode = () => {
    const clean = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) {
      setLocalNotice('Enter a room code (e.g. A7K9P2), pick a room on the right, or click Quick Play.');
      joinInputRef.current?.focus();
      return;
    }
    setLocalNotice(null);
    engine.multiplayer.joinRoom(displayName, clean, hud.protagonist);
  };

  const handleQuickPlay = () => {
    setLocalNotice(null);
    engine.multiplayer.quickPlay(displayName, selectedMode, hud.protagonist);
  };

  const handleCreateRoom = () => {
    setLocalNotice(null);
    engine.multiplayer.createRoom(displayName, selectedMode, isPrivate, hud.protagonist);
  };

  const handleCopyInvite = async () => {
    if (!mp.roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', mp.roomCode);
    const inviteText = url.toString();
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      try {
        const tmp = document.createElement('textarea');
        tmp.value = inviteText;
        tmp.style.position = 'fixed';
        tmp.style.left = '-9999px';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
        setCopiedInvite(true);
        window.setTimeout(() => setCopiedInvite(false), 1800);
      } catch {
        setLocalNotice(`Share this room code with friends: ${mp.roomCode}`);
      }
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    engine.multiplayer.sendChat(chatText);
    setChatText('');
  };

  const sortedPlayers = [...mp.players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return a.deaths - b.deaths;
  });

  const selfPlayer = mp.players.find((p) => p.id === mp.selfId) ?? null;
  const activeBannerError = localNotice || mp.lastError;
  const isConnecting = mp.connectionState === 'connecting';

  return (
    <div className="fixed inset-0 z-[60] pointer-events-auto bg-zinc-950/90 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl border border-white/15 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/12 bg-zinc-900/75">
          <div className="flex items-center gap-3 min-w-0">
            <Globe className="w-5 h-5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-white truncate">
                {inRoom
                  ? initialView === 'scoreboard'
                    ? `LIVE SCOREBOARD · ROOM ${mp.roomCode}`
                    : `MULTIPLAYER LOBBY · ROOM ${mp.roomCode}`
                  : 'SOLANA BAY ONLINE MULTIPLAYER'}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {inRoom
                  ? `${mp.mode === 'arena_brawl' ? 'Arena Brawl (10 KO Target)' : 'Open World Free Roam'} · ${mp.players.length} Connected`
                  : 'Real-time WebSocket servers · Authoritative PvP & Supply Drops'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 border border-white/10 bg-zinc-900 text-xs font-mono-tabular text-zinc-200">
              <span
                className={`w-2 h-2 ${
                  mp.connectionState === 'connected'
                    ? 'bg-emerald-400'
                    : mp.connectionState === 'reconnecting' || mp.connectionState === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-zinc-500'
                }`}
              />
              <span>
                {mp.connectionState === 'connected'
                  ? `${mp.pingMs} ms`
                  : mp.connectionState === 'offline'
                  ? 'READY'
                  : mp.connectionState.toUpperCase()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Multiplayer"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-white/15 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Error / Validation Alert */}
        {activeBannerError && (
          <div className="px-4 sm:px-6 py-2.5 bg-rose-950/90 border-b border-rose-500/45 text-xs text-rose-100 flex items-center justify-between gap-2">
            <span>{activeBannerError}</span>
            <button
              type="button"
              onClick={() => {
                setLocalNotice(null);
                engine.multiplayer.clearError();
              }}
              aria-label="Dismiss Notice"
              className="p-1 text-rose-200 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {!inRoom ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Profile + Create / Quick Play */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <label
                    htmlFor="mp-display-name"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5"
                  >
                    Display Name
                  </label>
                  <input
                    id="mp-display-name"
                    type="text"
                    maxLength={20}
                    value={displayName}
                    onChange={(e) => persistName(e.target.value)}
                    placeholder="Enter callsign..."
                    className="w-full min-h-[44px] px-3.5 bg-zinc-900 border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Match Mode
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedMode('arena_brawl')}
                      className={`min-h-[68px] p-3 border text-left transition-colors cursor-pointer ${
                        selectedMode === 'arena_brawl'
                          ? 'bg-amber-500/18 border-amber-400 text-white'
                          : 'bg-zinc-900/70 border-white/10 text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
                        <Swords className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Arena Brawl</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        First to 10 KOs or 5:00 timer · Supply Drops
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedMode('free_roam')}
                      className={`min-h-[68px] p-3 border text-left transition-colors cursor-pointer ${
                        selectedMode === 'free_roam'
                          ? 'bg-cyan-500/18 border-cyan-400 text-white'
                          : 'bg-zinc-900/70 border-white/10 text-zinc-300 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider">
                        <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>Free Roam City</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        Drop-in sandbox across Vice City, Kerala & Fjordur
                      </div>
                    </button>
                  </div>
                </div>

                {/* Primary Quick Play & Create Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleQuickPlay}
                    className="min-h-[46px] px-4 bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] text-zinc-950 font-gta text-lg tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isConnecting ? 'CONNECTING...' : 'QUICK PLAY'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    className="min-h-[46px] px-4 bg-white hover:bg-zinc-200 active:scale-[0.99] text-zinc-950 font-gta text-lg tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>{isConnecting ? 'CONNECTING...' : `CREATE ${isPrivate ? 'PRIVATE' : 'PUBLIC'} ROOM`}</span>
                  </button>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="w-4 h-4 accent-cyan-400"
                  />
                  <Lock className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Private Room (invite code / link required, hidden from public directory)</span>
                </label>

                {/* Join by Code */}
                <div className="pt-3 border-t border-white/10">
                  <label
                    htmlFor="mp-join-code"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5"
                  >
                    Join by Room Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      ref={joinInputRef}
                      id="mp-join-code"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(e.target.value.toUpperCase());
                        if (localNotice) setLocalNotice(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleJoinByCode();
                        }
                      }}
                      placeholder="E.G. A7K9P2"
                      className="flex-1 min-h-[44px] px-3.5 bg-zinc-900 border border-white/15 font-mono-tabular text-sm tracking-widest uppercase text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={handleJoinByCode}
                      className="min-h-[44px] px-5 bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-zinc-950 font-gta text-base tracking-wider cursor-pointer"
                    >
                      {isConnecting ? 'JOINING...' : 'JOIN ROOM'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Public Rooms Directory */}
              <div className="lg:col-span-5 border border-white/12 bg-zinc-900/50 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      Open Public Matches
                    </span>
                    <button
                      type="button"
                      onClick={refreshRooms}
                      className="min-h-[34px] px-2.5 border border-white/15 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="py-10 px-3 text-center text-xs text-zinc-400 border border-dashed border-white/10 space-y-2">
                      <div>No public rooms active right now.</div>
                      <div className="text-[11px] text-zinc-500">
                        Click <strong className="text-cyan-300">QUICK PLAY</strong> or{' '}
                        <strong className="text-white">CREATE PUBLIC ROOM</strong> to start a live session.
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[260px] overflow-y-auto">
                      {publicRooms.map((r) => (
                        <div
                          key={r.roomCode}
                          className="p-2.5 border border-white/12 bg-zinc-950 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-bold text-white">
                              <span className="font-mono-tabular text-cyan-300">{r.roomCode}</span>
                              <span className="truncate">{r.hostName}</span>
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5 font-mono-tabular">
                              {r.mode === 'arena_brawl' ? 'Arena Brawl' : 'Free Roam'} · {r.playerCount}/{r.maxPlayers} ·{' '}
                              {r.status.toUpperCase()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setLocalNotice(null);
                              engine.multiplayer.joinRoom(displayName, r.roomCode, hud.protagonist);
                            }}
                            className="min-h-[36px] px-3.5 bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-gta text-sm tracking-wider shrink-0 cursor-pointer"
                          >
                            JOIN
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="text-[11px] text-zinc-400 border-t border-white/10 pt-2.5 leading-relaxed">
                  Share your room code or invite link so friends on other devices spawn into the same city in real time.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top Room Controls & Invite Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 border border-white/12 bg-zinc-900/70">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Room Code</div>
                    <div className="font-mono-tabular text-lg font-bold tracking-widest text-cyan-300">
                      {mp.roomCode}
                    </div>
                  </div>
                  <div className="h-7 w-px bg-white/10 hidden sm:block" />
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">Status</div>
                    <div className="font-mono-tabular text-sm font-bold text-white">
                      {mp.status === 'ended'
                        ? `WINNER: ${mp.winnerName || 'DRAW'}`
                        : mp.status === 'playing'
                        ? mp.mode === 'arena_brawl'
                          ? `LIVE · ${formatMatchClock(mp.timeLeftSec)}`
                          : 'LIVE FREE ROAM'
                        : 'WAITING FOR PLAYERS'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="min-h-[40px] px-3 border border-white/15 bg-zinc-950 hover:bg-zinc-800 text-xs font-medium text-zinc-100 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
                    <span>{copiedInvite ? 'Invite Copied' : 'Copy Invite Link'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => engine.multiplayer.leaveRoom()}
                    className="min-h-[40px] px-3 border border-rose-500/40 bg-rose-950/50 hover:bg-rose-900/60 text-xs font-medium text-rose-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Leave Room</span>
                  </button>
                </div>
              </div>

              {/* Match Winner Banner */}
              {mp.status === 'ended' && (
                <div className="p-4 border border-amber-400/70 bg-amber-950/40 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Trophy className="w-6 h-6 text-amber-300 shrink-0" />
                    <div>
                      <div className="font-gta text-xl tracking-wider text-amber-200 leading-none">
                        MATCH COMPLETE · {mp.winnerName ? `${mp.winnerName.toUpperCase()} WINS` : 'TIME UP'}
                      </div>
                      <div className="text-xs text-zinc-300 mt-1">
                        Final standings below. Host can launch a rematch anytime.
                      </div>
                    </div>
                  </div>
                  {mp.isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        engine.multiplayer.restartMatch();
                        onEnterCity();
                      }}
                      className="min-h-[42px] px-4 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-gta text-base tracking-wider cursor-pointer"
                    >
                      PLAY AGAIN
                    </button>
                  )}
                </div>
              )}

              {/* Roster + Scoreboard Table & Room Chat */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 border border-white/12 bg-zinc-900/40 overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 bg-zinc-900/80 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Player</th>
                        <th className="py-2.5 px-3 text-right">KOs</th>
                        <th className="py-2.5 px-3 text-right">Deaths</th>
                        <th className="py-2.5 px-3 text-right">Score</th>
                        <th className="py-2.5 px-3 text-right">Ping</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 text-xs">
                      {sortedPlayers.map((p, idx) => {
                        const isSelf = p.id === mp.selfId;
                        return (
                          <tr key={p.id} className={isSelf ? 'bg-cyan-500/12' : 'hover:bg-white/4'}>
                            <td className="py-2.5 px-3 font-mono-tabular text-zinc-400">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-medium text-white">
                              <div className="flex items-center gap-1.5">
                                {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                                <span className="truncate max-w-[140px]">{p.name}</span>
                                {isSelf && <span className="text-[10px] text-cyan-300 font-semibold">(YOU)</span>}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-emerald-300 font-bold">
                              {p.kills}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-zinc-300">{p.deaths}</td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-amber-300 font-bold">
                              {p.score}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-zinc-400">
                              <span className="inline-flex items-center gap-1">
                                <Wifi className="w-3 h-3" />
                                {p.pingMs}ms
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-[11px]">
                              {!p.connected ? (
                                <span className="text-amber-300">RECONNECTING</span>
                              ) : p.spawnProtectMs > 0 ? (
                                <span className="inline-flex items-center gap-1 text-cyan-300">
                                  <Shield className="w-3 h-3" />
                                  SHIELD
                                </span>
                              ) : mp.status === 'waiting' ? (
                                <span className={p.ready ? 'text-emerald-400' : 'text-zinc-400'}>
                                  {p.ready ? 'READY' : 'WAITING'}
                                </span>
                              ) : (
                                <span className="text-emerald-400">IN MATCH</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Room Chat Panel */}
                <div className="lg:col-span-4 border border-white/12 bg-zinc-900/40 flex flex-col h-[240px] lg:h-auto lg:min-h-[240px]">
                  <div className="px-3 py-2 border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Room Comms
                  </div>
                  <div className="flex-1 p-3 space-y-1.5 overflow-y-auto text-xs">
                    {mp.chat.length === 0 ? (
                      <div className="text-zinc-500">No messages yet. Say hello or coordinate a drop.</div>
                    ) : (
                      mp.chat.map((c) => (
                        <div key={c.id} className={c.system ? 'text-cyan-300' : 'text-zinc-200'}>
                          <span className="font-semibold text-amber-300 mr-1.5">
                            {c.system ? 'SYS' : c.senderName}:
                          </span>
                          <span>{c.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendChat} className="p-2 border-t border-white/10 flex gap-1.5">
                    <input
                      type="text"
                      maxLength={180}
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Send message..."
                      className="flex-1 min-h-[38px] px-2.5 bg-zinc-950 border border-white/15 text-xs text-white focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      aria-label="Send Chat"
                      className="min-w-[38px] min-h-[38px] bg-cyan-400 hover:bg-cyan-300 text-zinc-950 flex items-center justify-center cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </div>

              {/* Footer Action Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2">
                  {mp.status === 'waiting' && (
                    <button
                      type="button"
                      onClick={() => engine.multiplayer.toggleReady()}
                      className={`min-h-[44px] px-4 font-gta text-base tracking-wider border cursor-pointer ${
                        selfPlayer?.ready
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-zinc-900 border-white/15 text-zinc-200 hover:bg-zinc-800'
                      }`}
                    >
                      {selfPlayer?.ready ? 'READY CHECKED' : 'MARK READY'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  {mp.isHost && mp.status === 'waiting' && (
                    <button
                      type="button"
                      onClick={() => {
                        engine.multiplayer.startMatch();
                        onEnterCity();
                      }}
                      className="min-h-[44px] px-6 bg-amber-400 hover:bg-amber-300 text-zinc-950 font-gta text-lg tracking-wider flex items-center gap-2 cursor-pointer"
                    >
                      <Swords className="w-4 h-4" />
                      <span>START MATCH</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onEnterCity}
                    className="min-h-[44px] px-6 bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-gta text-lg tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{hud.started ? 'RETURN TO MATCH' : 'DEPLOY INTO CITY'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
