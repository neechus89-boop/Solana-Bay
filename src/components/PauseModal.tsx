import { CloudRain, RotateCcw, Save, Smartphone, Sun, Upload, Volume2, X } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { GraphicsQuality, WeatherType } from '../game/types';

interface PauseModalProps {
  engine: GameEngine;
  revision: number;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onResume: () => void;
}

export function PauseModal({
  engine,
  touchControlsEnabled,
  onToggleTouchControls,
  onResume,
}: PauseModalProps) {
  const s = engine.settings;

  const updateAudio = (key: keyof typeof s.audio, value: number) => {
    engine.applySettings({
      audio: { ...s.audio, [key]: value },
    });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/88 p-3 sm:p-6">
      <div className="w-full max-w-4xl rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-zinc-800">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-100">Game Paused</h2>
            <p className="text-xs text-zinc-400">
              Project Vice City · Solana Bay Settings, Save Management & Controls
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResume}
              className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold whitespace-nowrap"
            >
              Resume Game
            </button>
            <button
              type="button"
              onClick={onResume}
              className="p-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700"
              aria-label="Close Pause Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Column 1: Save/Load + Environment + Graphics */}
          <div className="space-y-5">
            <section className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold text-zinc-100">Save & Progress</h3>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => engine.saveGame(true)}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
                <button
                  type="button"
                  onClick={() => engine.loadGame(true)}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-xs font-semibold"
                >
                  <Upload className="w-3.5 h-3.5" /> Load
                </button>
                <button
                  type="button"
                  onClick={() => engine.resetSave()}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-800/70 text-xs font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>
              <p className="text-[11px] text-zinc-400">
                Progress auto-saves every 30 seconds and after every purchase or mission completion.
              </p>
            </section>

            <section className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-400" /> Time & Weather Control
              </h3>
              <div>
                <div className="text-xs text-zinc-400 mb-1.5">Time of Day</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Sunrise', h: 6.5 },
                    { label: 'Noon', h: 12.5 },
                    { label: 'Sunset', h: 18.0 },
                    { label: 'Night', h: 22.5 },
                  ].map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => engine.setTimeOfDay(t.h)}
                      className="py-1.5 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium"
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5" /> Weather State
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['clear', 'cloudy', 'rain'] as WeatherType[]).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => engine.setWeather(w)}
                      className={`py-1.5 px-2 rounded text-xs font-medium capitalize ${
                        engine.weather.weather === w
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold text-zinc-100">Graphics & Performance</h3>
              <div className="grid grid-cols-4 gap-1.5">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => engine.applySettings({ graphicsQuality: q, lowPerformanceMode: q === 'low' })}
                    className={`py-1.5 px-2 rounded text-xs font-medium capitalize ${
                      s.graphicsQuality === q
                        ? 'bg-amber-500 text-zinc-950 font-semibold'
                        : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer pt-1">
                <span>Low-Performance Mode (Disables dynamic shadows)</span>
                <input
                  type="checkbox"
                  checked={s.lowPerformanceMode}
                  onChange={(e) => engine.applySettings({ lowPerformanceMode: e.target.checked })}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer pt-1 border-t border-zinc-800/80">
                <span className="flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-amber-400" />
                  <span>On-Screen Mobile Touch Controls</span>
                </span>
                <input
                  type="checkbox"
                  checked={touchControlsEnabled}
                  onChange={onToggleTouchControls}
                  className="accent-amber-500 w-4 h-4"
                />
              </label>
            </section>
          </div>

          {/* Column 2: Audio Mix + Controls Guide */}
          <div className="space-y-5">
            <section className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
              <h3 className="font-display text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-sky-400" /> Independent Audio Mixer
              </h3>
              {(
                [
                  ['master', 'Master Volume'],
                  ['music', 'Synthwave Music'],
                  ['sfx', 'Engines, Weapons & SFX'],
                  ['ambience', 'City & Rain Ambience'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300">{label}</span>
                    <span className="font-mono-tabular text-zinc-400">
                      {Math.round(s.audio[key] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={s.audio[key]}
                    onChange={(e) => updateAudio(key, Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-4">
              <h3 className="font-display text-sm font-semibold text-zinc-100 mb-3">
                Desktop Controls Guide
              </h3>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                {[
                  ['W / A / S / D', 'Move / Drive / Thrust & Roll'],
                  ['Shift', 'Sprint / Nitro Boost'],
                  ['Space / C', 'Jump / Drift / Plane Pitch'],
                  ['L', 'Aircraft Landing Gear'],
                  ['E', 'Interact / Hijack / Pilot'],
                  ['T / K', 'Rob Store / Pickpocket'],
                  ['F', 'Exit Vehicle / Aircraft'],
                  ['Right Click / Q', 'Aim Weapon'],
                  ['Left Click', 'Fire / Tank & Jet Cannon'],
                  ['1 – 6 / Scroll', 'Switch Weapon'],
                  ['R / V / G', 'Reload / Dodge Roll / Emotes'],
                  ['M / TAB / ESC', 'Map / Hub / Pause'],
                ].map(([k, desc]) => (
                  <div key={k} className="flex items-center justify-between gap-2 border-b border-zinc-800/70 pb-1">
                    <span className="font-mono-tabular font-semibold text-amber-400">{k}</span>
                    <span className="text-zinc-300 text-right">{desc}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
