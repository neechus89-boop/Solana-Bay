import { useState } from 'react';
import {
  Camera,
  Compass,
  FolderOpen,
  Gamepad2,
  Globe,
  MapPin,
  Monitor,
  Play,
  Rocket,
  RotateCcw,
  Save,
  Sliders,
  Smartphone,
  Sun,
  Volume2,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import {
  CameraMode,
  GraphicsQuality,
  HUDSnapshot,
  ProtagonistId,
  QUICK_LAUNCH_PRESETS,
  QuickLaunchPresetId,
  SPAWN_DISTRICTS,
} from '../game/types';
import viceSupercarsImg from '../assets/images/gta_vice_supercars_1796921055808.jpg';
import keralaKochiImg from '../assets/images/gta_kerala_kochi_1796921056599.jpg';
import hospitalSkylineImg from '../assets/images/gta_hospital_skyline_1796921053898.jpg';
import leonidaCoastImg from '../assets/images/gta_leonida_coast_1796921057889.jpg';

const SHOWCASE_PICTURES = [
  { src: viceSupercarsImg, title: 'Vice City Exotics', tag: 'Lambo & Rolls VIP' },
  { src: hospitalSkylineImg, title: 'Solana Hospital', tag: '5-Wing Medical Center' },
  { src: keralaKochiImg, title: 'Fort Kochi Kerala', tag: "Dileeshan's Chaya" },
  { src: leonidaCoastImg, title: 'Leonida Villas', tag: 'Real Houses & Shops' },
];

interface MainMenuProps {
  engine: GameEngine;
  hud: HUDSnapshot;
  isPauseMode: boolean;
  hasSavedSession: boolean;
  touchControlsEnabled: boolean;
  revision: number;
  onToggleTouchControls: () => void;
  onPlayOrResume: () => void;
  onNewGame: () => void;
  onOpenMultiplayer: () => void;
}

type MenuTab = 'play' | 'districts' | 'graphics' | 'controls' | 'settings';

const QUALITY_OPTIONS: {
  id: GraphicsQuality;
  label: string;
  desc: string;
}[] = [
  { id: 'low', label: 'Low', desc: '1x native scale, shadows off, maximum frame rate' },
  { id: 'medium', label: 'Medium', desc: 'Crisp native MSAA, 1024px sharp shadows, smooth 60 FPS' },
  { id: 'high', label: 'High', desc: 'Full native DPR + MSAA, sharp daylight textures, zero bloom blur' },
  { id: 'ultra', label: 'Ultra', desc: 'High DPR + hardware MSAA, crisp shadows & Contact AO, zero blur' },
  { id: 'cinematic', label: 'Ultra-Clean 4K', desc: 'Max 2x sharp DPR, 2048px shadows, 8-tap Contact AO, zero bloom blur' },
];

const HERO_ROSTER: {
  id: ProtagonistId;
  name: string;
  role: string;
  badge: string;
  portrait?: string;
}[] = [
  { id: 'spiderman', name: 'Spider-Man', role: 'Web-Swing · Wall Climb', badge: 'HERO' },
  { id: 'maya', name: 'Maya Vance', role: 'Tactical · Disguise Pro', badge: 'PARTNER' },
  {
    id: 'sheru_bhai',
    name: 'Sheru Bhai',
    role: '4 Bodyguards · Rolls-Royce VIP',
    badge: 'BOSS',
    portrait: '/assets/aistudio/image_9d462f33.png',
  },
];

const TIME_PRESETS: { id: 'morning' | 'noon' | 'golden' | 'overcast'; label: string; sub: string }[] = [
  { id: 'morning', label: 'Morning', sub: '07:35 · Crisp Sun' },
  { id: 'noon', label: 'Midday', sub: '12:35 · Clear Sky' },
  { id: 'golden', label: 'Golden Hour', sub: '17:35 · Late Sun' },
  { id: 'overcast', label: 'Overcast', sub: '14:10 · Soft Cloud' },
];

export function MainMenu({
  engine,
  hud,
  isPauseMode,
  hasSavedSession,
  touchControlsEnabled,
  revision,
  onToggleTouchControls,
  onPlayOrResume,
  onNewGame,
  onOpenMultiplayer,
}: MainMenuProps) {
  void revision;
  const [tab, setTab] = useState<MenuTab>('play');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(SPAWN_DISTRICTS[0].id);
  const [settings, setSettings] = useState(() => ({
    ...engine.settings,
    audio: { ...engine.settings.audio },
  }));

  const updateSettings = (next: typeof settings) => {
    setSettings(next);
    engine.applySettings(next);
  };

  const [slotTick, setSlotTick] = useState(0);
  void slotTick;
  const slotSummaries = engine.getSaveSlotSummaries();

  const handleDeployDistrict = (d: (typeof SPAWN_DISTRICTS)[number]) => {
    setSelectedDistrictId(d.id);
    engine.teleportToDistrict(d.x, d.y, d.z, d.yaw, d.name);
    onPlayOrResume();
  };

  const handleQuickLaunch = (presetId: QuickLaunchPresetId) => {
    engine.launchPreset(presetId);
    onPlayOrResume();
  };

  const navItems: { id: MenuTab; label: string; icon: typeof Play }[] = [
    { id: 'play', label: isPauseMode ? 'Session' : 'Overview', icon: Compass },
    { id: 'districts', label: 'District Spawn', icon: MapPin },
    { id: 'graphics', label: 'Graphics', icon: Monitor },
    { id: 'controls', label: 'Controls', icon: Gamepad2 },
    { id: 'settings', label: 'Audio & Look', icon: Sliders },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 lg:p-12 bg-gradient-to-r from-zinc-950/92 via-zinc-950/65 to-zinc-950/25 overflow-y-auto"
      style={{
        paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 max-w-5xl w-full">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
            <Compass className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="font-display text-sm sm:text-base font-bold tracking-wider uppercase text-white leading-none">
              Project Vice City
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              Solana Bay · {hud.districtName} · {hud.timeFormatted}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTouchControls}
          className={`min-h-[42px] flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors shrink-0 ${
            touchControlsEnabled
              ? 'bg-amber-400/20 border-amber-400/70 text-amber-200'
              : 'bg-zinc-950/92 hover:bg-zinc-900 border-white/15 text-zinc-200'
          }`}
        >
          {touchControlsEnabled ? (
            <>
              <Smartphone className="w-4 h-4 text-amber-400" />
              <span>Mobile Touch: ON</span>
            </>
          ) : (
            <>
              <Monitor className="w-4 h-4 text-zinc-300" />
              <span>Desktop Input</span>
            </>
          )}
        </button>
      </div>

      {/* Main Content Split: Left Glass Menu + Open Right Viewport */}
      <div className="my-auto py-3 sm:py-4 max-w-3xl w-full">
        <div className="rounded-2xl border border-white/14 bg-zinc-950/95 shadow-2xl overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left Navigation Rail (compact horizontal scrollable strip on phones) */}
            <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 p-3 sm:p-4 flex flex-col justify-between gap-3 bg-black/25">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onPlayOrResume}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-100 active:scale-[0.99] text-zinc-950 font-gta text-lg tracking-wider transition-all shadow-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{isPauseMode ? 'RESUME CITY' : hasSavedSession ? 'CONTINUE SESSION' : 'ENTER SOLANA BAY'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenMultiplayer}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-cyan-400/70 bg-cyan-500/18 hover:bg-cyan-500/28 text-cyan-200 font-gta text-base tracking-wider transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>
                    {hud.multiplayer?.roomCode
                      ? `ONLINE · ${hud.multiplayer.roomCode} (${hud.multiplayer.players.length})`
                      : 'ONLINE MULTIPLAYER'}
                  </span>
                </button>

                <div className="flex md:flex-col gap-1 overflow-x-auto pb-0.5 md:pb-0 md:pt-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`min-h-[42px] shrink-0 md:w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left whitespace-nowrap ${
                          active
                            ? 'bg-white/14 text-white border border-white/15'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-zinc-500'}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 space-y-1.5">
                {isPauseMode ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => engine.saveGame(true)}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-zinc-200 text-xs font-medium border border-white/10"
                    >
                      <Save className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        engine.loadGame(true);
                        onPlayOrResume();
                      }}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-zinc-200 text-xs font-medium border border-white/10"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
                      <span>Load</span>
                    </button>
                  </div>
                ) : null}

                {(isPauseMode || hasSavedSession) && (
                  <button
                    type="button"
                    onClick={onNewGame}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-zinc-900/80 hover:bg-rose-950/70 text-zinc-300 hover:text-rose-200 text-xs font-medium border border-white/10 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Fresh Start</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Tab Content Panel */}
            <div className="md:col-span-8 p-5 sm:p-6 min-h-[340px] max-h-[65vh] overflow-y-auto">
              {tab === 'play' && (
                <div className="space-y-5">
                  <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                      {isPauseMode ? 'Game Paused' : 'State of Leonida · Kerala · Sheru Syndicate'}
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 leading-relaxed">
                      Roam Vice City, Avengers Tower, Titan Arena, Kerala, and Fjordur with dynamic lighting, crisp gunplay, and multi-region missions.
                    </p>
                  </div>

                  {/* Quick-Launch Scenarios */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span className="flex items-center gap-1.5">
                        <Rocket className="w-3.5 h-3.5 text-amber-400" />
                        <span>Quick-Launch Presets</span>
                      </span>
                      <span className="text-zinc-500">Instant Region + Gear</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {QUICK_LAUNCH_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleQuickLaunch(preset.id)}
                          className={`min-h-[68px] p-2.5 rounded-xl border bg-white/5 hover:bg-white/12 text-left transition-colors cursor-pointer ${preset.accent}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">{preset.title}</span>
                            <span className="text-[10px] font-medium shrink-0 opacity-85">{preset.region}</span>
                          </div>
                          <div className="text-[10px] text-zinc-400 mt-1 leading-snug">{preset.summary}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Local Save Slots (3 Browser Slots + Auto-Save) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span className="flex items-center gap-1.5">
                        <Save className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Local Save Slots</span>
                      </span>
                      <span className="text-zinc-500">Saved on this device</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {slotSummaries.map((s) => (
                        <div
                          key={s.slot}
                          className="p-2.5 rounded-xl border border-white/10 bg-white/5 flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-white">Slot {s.slot}</span>
                            <span className="font-mono-tabular text-[10px] text-zinc-400">
                              {s.exists
                                ? `$${((s.wallet ?? 0) + (s.bankBalance ?? 0)).toLocaleString()}`
                                : 'Empty'}
                            </span>
                          </div>
                          {s.exists && s.savedAt ? (
                            <div className="text-[10px] text-zinc-500 truncate">
                              {new Date(s.savedAt).toLocaleDateString()} · {new Date(s.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          ) : (
                            <div className="text-[10px] text-zinc-500">Ready to store progress</div>
                          )}
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                engine.saveToSlot(s.slot);
                                setSlotTick((n) => n + 1);
                              }}
                              className="min-h-[32px] px-2 py-1 rounded-lg bg-white/10 hover:bg-emerald-500/25 border border-white/10 text-[11px] font-medium text-zinc-100 cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              disabled={!s.exists}
                              onClick={() => {
                                if (engine.loadFromSlot(s.slot)) {
                                  setSlotTick((n) => n + 1);
                                  onPlayOrResume();
                                }
                              }}
                              className={`min-h-[32px] px-2 py-1 rounded-lg border text-[11px] font-medium ${
                                s.exists
                                  ? 'bg-white/10 hover:bg-sky-500/25 border-white/10 text-zinc-100 cursor-pointer'
                                  : 'bg-white/5 border-white/5 text-zinc-600 cursor-not-allowed'
                              }`}
                            >
                              Load
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 3-Character Playable Protagonist Picker */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span>Select Playable Character</span>
                      <span className="font-mono-tabular text-amber-300">Switch Anytime [N]</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {HERO_ROSTER.map((hero) => {
                        const active = hud.protagonist === hero.id;
                        return (
                          <button
                            key={hero.id}
                            type="button"
                            onClick={() => engine.switchProtagonist(hero.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                              active
                                ? 'bg-amber-500/20 border-amber-400/80 shadow-md'
                                : 'bg-white/5 border-white/10 hover:bg-white/10'
                            }`}
                          >
                            {hero.portrait ? (
                              <img
                                src={hero.portrait}
                                alt={hero.name}
                                className="w-10 h-10 rounded-lg object-cover object-top border border-amber-400/60 shrink-0"
                              />
                            ) : (
                              <div
                                className={`w-10 h-10 rounded-lg flex items-center justify-center font-display font-black text-xs shrink-0 border ${
                                  hero.id === 'spiderman'
                                    ? 'bg-red-500/20 border-red-400/50 text-red-300'
                                    : 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                                }`}
                              >
                                {hero.id === 'spiderman' ? 'SM' : 'MV'}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-white truncate">{hero.name}</span>
                                <span className="text-[8.5px] px-1 rounded bg-white/10 text-amber-300 font-mono-tabular">
                                  {hero.badge}
                                </span>
                              </div>
                              <div className="text-[10px] text-zinc-400 truncate mt-0.5">{hero.role}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Matte Photorealistic Showcase Pictures */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SHOWCASE_PICTURES.map((pic) => (
                      <div
                        key={pic.title}
                        className="rounded-xl overflow-hidden border border-white/12 bg-zinc-900"
                      >
                        <img
                          src={pic.src}
                          alt={pic.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-16 object-cover"
                        />
                        <div className="px-2 py-1.5">
                          <div className="text-[10px] font-semibold text-zinc-100 truncate">{pic.title}</div>
                          <div className="text-[9px] text-zinc-400 truncate">{pic.tag}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Atmosphere Quick Presets */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      <span>Lighting & Time of Day</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {TIME_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => engine.setTimePreset(p.id)}
                          className="p-2.5 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 text-left transition-colors"
                        >
                          <div className="text-xs font-semibold text-zinc-100">{p.label}</div>
                          <div className="text-[10px] text-zinc-400 mt-0.5">{p.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Extreme Leonida Dynamic Weather Controls */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <span>Extreme Dynamic Weather</span>
                      <span className="font-mono-tabular text-sky-300">{hud.activeWeatherLabel}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {(
                        [
                          { id: 'clear', label: 'Clear' },
                          { id: 'rain', label: 'Rain' },
                          { id: 'tropical_storm', label: 'Trop. Storm' },
                          { id: 'hurricane', label: 'Hurricane' },
                          { id: 'tornado', label: '3D Tornado' },
                        ] as const
                      ).map((w) => {
                        const active = hud.weather === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => engine.setWeather(w.id)}
                            className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-sky-500/25 border-sky-400/80 text-sky-200'
                                : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                            }`}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Camera View Selector */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <Camera className="w-3.5 h-3.5 text-zinc-300" />
                      <span>Camera Perspective</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'fpv', label: 'First-Person' },
                          { id: 'chase', label: '3rd-Person' },
                          { id: 'hood', label: 'Hood View' },
                          { id: 'cinematic', label: 'Cinematic' },
                        ] as { id: CameraMode; label: string }[]
                      ).map((c) => {
                        const active = hud.cameraMode === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => engine.setCameraMode(c.id)}
                            className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                                : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                            }`}
                          >
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Compact Session Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="rounded-xl bg-white/5 border border-white/8 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">Cash</div>
                      <div className="font-mono-tabular text-sm font-bold text-emerald-400 mt-0.5">
                        ${hud.wallet.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 border border-white/8 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">Bank</div>
                      <div className="font-mono-tabular text-sm font-bold text-zinc-100 mt-0.5">
                        ${hud.bankBalance.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 border border-white/8 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">Vault Stash</div>
                      <div className="font-mono-tabular text-sm font-bold text-amber-300 mt-0.5">
                        ${hud.vaultCash.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 border border-white/8 p-2.5">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">Region</div>
                      <div className="text-xs font-semibold text-zinc-200 mt-1 truncate">{hud.districtName}</div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'districts' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">District Spawn Selector</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Deploy immediately into any neighborhood across Solana Bay.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SPAWN_DISTRICTS.map((d) => {
                      const active = selectedDistrictId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => handleDeployDistrict(d)}
                          className={`p-3.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/70'
                              : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">{d.name}</span>
                            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{d.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'graphics' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">Graphics Quality</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Adjust real-time shadow cascades, PBR texture sharpness, SSAO, and anti-aliasing.
                    </p>
                  </div>
                  <div className="space-y-2">
                    {QUALITY_OPTIONS.map((q) => {
                      const active = !settings.lowPerformanceMode && settings.graphicsQuality === q.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() =>
                            updateSettings({
                              ...settings,
                              graphicsQuality: q.id,
                              lowPerformanceMode: q.id === 'low',
                            })
                          }
                          className={`w-full p-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/70'
                              : 'bg-white/5 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold uppercase tracking-wider text-white">{q.label}</div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">{q.desc}</div>
                          </div>
                          <div
                            className={`w-3.5 h-3.5 rounded-full border shrink-0 ${
                              active ? 'bg-amber-400 border-amber-300' : 'border-zinc-600'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'controls' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-gta text-2xl text-white tracking-wider">ZERO-CONFLICT 1-TO-1 CONTROLS</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Every single key has ONE dedicated action—zero shared or overlapping buttons.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1.5">
                      <div className="font-gta text-sm tracking-wider text-amber-400">
                        MOVEMENT, WORLD &amp; MENUS
                      </div>
                      <div className="flex justify-between text-zinc-300"><span>Move / Drive</span><span className="font-mono-tabular text-white">W A S D</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Sprint / Nitro</span><span className="font-mono-tabular text-white">Shift</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Jump / Handbrake Drift</span><span className="font-mono-tabular text-white">Space</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Interact (Shops / Hospital / Chaya)</span><span className="font-mono-tabular text-amber-300">E</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Enter / Exit Vehicle &amp; Dismount Kong</span><span className="font-mono-tabular text-amber-300">F</span></div>
                      <div className="flex justify-between text-zinc-300"><span>iPhone Duo / Fold Screen</span><span className="font-mono-tabular text-white">Tab / \</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Full Map / Inventory / Camera</span><span className="font-mono-tabular text-white">M / I / P</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Sheru Bhai Official Track</span><span className="font-mono-tabular text-amber-300">F8</span></div>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-1.5">
                      <div className="font-gta text-sm tracking-wider text-rose-400">
                        HEROES, COMBAT &amp; VEHICLES
                      </div>
                      <div className="flex justify-between text-zinc-300"><span>Attack / Cannon / Kong Smash</span><span className="font-mono-tabular text-white">Left-Click</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Aim / Switch Shoulder / Reload</span><span className="font-mono-tabular text-white">RMB / [ / R</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Web Swing / Web Zip</span><span className="font-mono-tabular text-white">Q / V</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Switch Hero / Summon King Kong</span><span className="font-mono-tabular text-amber-300">N / K</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Hyper-Driver / Summon Rolls VIP</span><span className="font-mono-tabular text-amber-300">J / =</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Horn / Doors / Trunk / Radio</span><span className="font-mono-tabular text-white">H / O / T / ]</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Mask / Frag / Focus / Crouch / Duck</span><span className="font-mono-tabular text-white">B / X / Z / C / Ctrl</span></div>
                      <div className="flex justify-between text-zinc-300"><span>Rob / Pickpocket / Hug / Landing Gear</span><span className="font-mono-tabular text-white">, / . / ; / L</span></div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'settings' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">Audio & Mouse Sensitivity</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Fine-tune look speed and urban ambience levels.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs text-zinc-300 mb-1">
                        <span>Mouse Look Sensitivity</span>
                        <span className="font-mono-tabular text-amber-400">{settings.mouseSensitivity.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.3}
                        max={2.4}
                        step={0.1}
                        value={settings.mouseSensitivity}
                        onChange={(e) => updateSettings({ ...settings, mouseSensitivity: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>

                    <div className="pt-2 border-t border-white/10 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                        <span>Audio Mix</span>
                      </div>
                      {(
                        [
                          ['master', 'Master Volume'],
                          ['sfx', 'Vehicle & World SFX'],
                          ['ambience', 'City Ambience'],
                          ['music', 'Radio & Music'],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key}>
                          <div className="flex justify-between text-xs text-zinc-300 mb-0.5">
                            <span>{label}</span>
                            <span className="font-mono-tabular text-zinc-400">
                              {Math.round(settings.audio[key] * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.audio[key]}
                            onChange={(e) =>
                              updateSettings({
                                ...settings,
                                audio: { ...settings.audio, [key]: Number(e.target.value) },
                              })
                            }
                            className="w-full accent-amber-400"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 max-w-5xl w-full">
        <span>Tab iPhone Duo · M Map · F Vehicle · E Interact · N Hero · = Rolls VIP · J Hyper-Driver · K Kong · F8 Sheru Song</span>
        <span className="font-mono-tabular text-zinc-500">Solana Bay &amp; Kerala · Zero-Conflict 60FPS Realism Engine</span>
      </div>
    </div>
  );
}
