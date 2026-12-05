import { useState } from 'react';
import {
  Camera,
  Compass,
  FolderOpen,
  Gamepad2,
  MapPin,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Smartphone,
  Sun,
  Volume2,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { CameraMode, GraphicsQuality, HUDSnapshot, SPAWN_DISTRICTS } from '../game/types';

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
}

type MenuTab = 'play' | 'districts' | 'graphics' | 'controls' | 'settings';

const QUALITY_OPTIONS: {
  id: GraphicsQuality;
  label: string;
  desc: string;
}[] = [
  { id: 'low', label: 'Low', desc: '1x scale, flat shadows off, maximum frame rate' },
  { id: 'medium', label: 'Medium', desc: '1024px soft shadows, depth AO, balanced clarity' },
  { id: 'high', label: 'High', desc: '2048px shadows, SSAO, SMAA anti-aliasing, subtle DoF' },
  { id: 'ultra', label: 'Ultra', desc: 'Full crisp DPR, 2048px soft shadows, full SSAO + DoF + SMAA' },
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

  const handleDeployDistrict = (d: (typeof SPAWN_DISTRICTS)[number]) => {
    setSelectedDistrictId(d.id);
    engine.teleportToDistrict(d.x, d.y, d.z, d.yaw, d.name);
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
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 lg:p-12 bg-gradient-to-r from-zinc-950/90 via-zinc-950/60 to-zinc-950/25 backdrop-blur-[2px] overflow-y-auto"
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
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-950/75 hover:bg-zinc-900/90 border border-white/15 text-xs font-medium text-zinc-200 transition-colors backdrop-blur-md"
        >
          {touchControlsEnabled ? (
            <>
              <Smartphone className="w-3.5 h-3.5 text-amber-400" />
              <span>Touch Controls: On</span>
            </>
          ) : (
            <>
              <Monitor className="w-3.5 h-3.5 text-zinc-300" />
              <span>Desktop Input</span>
            </>
          )}
        </button>
      </div>

      {/* Main Content Split: Left Glass Menu + Open Right Viewport */}
      <div className="my-auto py-4 max-w-3xl w-full">
        <div className="rounded-2xl border border-white/12 bg-zinc-950/78 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left Navigation Rail */}
            <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/10 p-4 flex flex-col justify-between gap-4 bg-black/25">
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={onPlayOrResume}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-100 active:scale-[0.99] text-zinc-950 font-display font-bold text-sm tracking-wide transition-all shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{isPauseMode ? 'Resume City' : hasSavedSession ? 'Continue Session' : 'Enter Solana Bay'}</span>
                </button>

                <div className="pt-2 space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left ${
                          active
                            ? 'bg-white/14 text-white border border-white/15'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-amber-400' : 'text-zinc-500'}`} />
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
                      {isPauseMode ? 'Game Paused' : 'Solana Bay Open World'}
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 leading-relaxed">
                      First-person urban sandbox with live rigid-body physics, interior vehicle cockpits,
                      dynamic traffic, and your foldable iPhone Duo operating system.
                    </p>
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
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="rounded-xl bg-white/5 border border-white/8 p-3">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">Wallet</div>
                      <div className="font-mono-tabular text-sm font-bold text-emerald-400 mt-0.5">
                        ${hud.wallet.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 border border-white/8 p-3">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">Bank</div>
                      <div className="font-mono-tabular text-sm font-bold text-zinc-100 mt-0.5">
                        ${hud.bankBalance.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 border border-white/8 p-3">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">District</div>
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
                    <h2 className="font-display text-lg font-bold text-white">Controls Guide</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Click the viewport to lock mouse look. Press Escape or Tab to release cursor.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                        On Foot (FPV)
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Move</span>
                        <span className="font-mono-tabular text-zinc-100">W A S D</span>
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Sprint / Jump / Crouch</span>
                        <span className="font-mono-tabular text-zinc-100">Shift / Space / C</span>
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Interact / Enter Car</span>
                        <span className="font-mono-tabular text-zinc-100">E</span>
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Switch Camera</span>
                        <span className="font-mono-tabular text-zinc-100">P</span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-white/10 p-3.5 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                        Vehicles & iPhone Duo
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Drive / Brake / Drift</span>
                        <span className="font-mono-tabular text-zinc-100">WASD / Space</span>
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Exit Vehicle</span>
                        <span className="font-mono-tabular text-zinc-100">E or F</span>
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Open iPhone Duo</span>
                        <span className="font-mono-tabular text-zinc-100">Tab or M</span>
                      </div>
                      <div className="flex justify-between text-zinc-300">
                        <span>Unfold / Fold Phone</span>
                        <span className="font-mono-tabular text-zinc-100">F (Phone Open)</span>
                      </div>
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
        <span>WASD Move · Shift Sprint · C Crouch · E Enter/Exit · Tab/M iPhone Duo · P Camera</span>
        <span className="font-mono-tabular text-zinc-500">Solana Bay 3D Physics Engine</span>
      </div>
    </div>
  );
}
