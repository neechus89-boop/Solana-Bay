import {
  AlertTriangle,
  Briefcase,
  Camera,
  Flame,
  Fuel,
  Map as MapIcon,
  Maximize2,
  Pause,
  Plane,
  Shield,
  Smartphone,
  Star,
  Trophy,
  UserRound,
  Volume2,
  Zap,
} from 'lucide-react';
import { EMOTE_CATALOG, EmoteId, HUDSnapshot } from '../game/types';
import { Minimap } from './Minimap';

interface GameHUDProps {
  hud: HUDSnapshot;
  zenMode: boolean;
  emoteBarOpen: boolean;
  phoneOpen: boolean;
  touchControlsEnabled: boolean;
  onToggleZen: () => void;
  onToggleEmotes: () => void;
  onTogglePhone: () => void;
  onTriggerEmote: (emote: EmoteId) => void;
  onCycleRadio: () => void;
  onCycleCamera: () => void;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenPause: () => void;
  onInteract: () => void;
  onSecondaryAction: () => void;
  onCallKong: () => void;
  onSwitchProtagonist: () => void;
  onToggleFocus: () => void;
  onToggleDoors: () => void;
  onToggleShoulder: () => void;
  onToggleChauffeur: () => void;
  onToggleFullscreen?: () => void;
  onOpenScoreboard?: () => void;
}

/**
 * Ultra-Clean Classic GTA VI HUD:
 * - Bottom-left: Auto-rotating radar + integrated Health/Overheal/Stamina bars & GTA district label
 * - Top-right: Iconic GTA Cash/Bank readout, 6-star Wanted level, equipped Weapon/Ammo & active Waypoint/Mission
 * - Bottom-right (only when driving/flying): Crisp GTA speedometer & fuel/hull bars
 * - Bottom-center: Strictly contextual [E] prompt (only when near an interactable) & Emotes (only when [G] toggled)
 * All extra menus/controls live inside the enhanced foldable iPhone Duo [Tab] and Pause Menu [Esc].
 */
export function GameHUD({
  hud,
  emoteBarOpen,
  phoneOpen,
  touchControlsEnabled,
  onTogglePhone,
  onTriggerEmote,
  onCycleCamera,
  onOpenMap,
  onOpenInventory,
  onOpenPause,
  onInteract,
  onSecondaryAction,
  onCallKong,
  onSwitchProtagonist,
  onToggleFullscreen,
  onOpenScoreboard,
}: GameHUDProps) {
  const healthPct = Math.max(0, Math.min(100, Math.round((hud.health / Math.max(1, hud.maxHealth)) * 100)));
  const overhealPct = Math.max(0, Math.min(100, Math.round((hud.overheal / Math.max(1, hud.maxOverheal)) * 100)));
  const staminaPct = Math.max(0, Math.min(100, Math.round((hud.stamina / Math.max(1, hud.maxStamina)) * 100)));

  const isHyperMachSpeed = hud.vehicleSpeedKmh >= 1500;
  const isMachSpeed = hud.vehicleSpeedKmh >= 550;
  const isHighSpeed = hud.vehicleSpeedKmh >= 240;

  // Single unobtrusive top-center banner ONLY during active dramatic events
  const eventBanner = hud.heistState?.active ? (
    <div className="w-60 sm:w-72 border border-amber-500/70 bg-zinc-950/92 px-3 py-1.5 shadow-xl">
      <div className="flex items-center justify-between font-gta text-base text-amber-300 leading-none">
        <span className="truncate">{hud.heistState.shopName}</span>
        <span className="font-mono-tabular text-xs ml-2 shrink-0">
          {hud.heistState.progress}% · {hud.heistState.timeLeft}s
        </span>
      </div>
      <div className="mt-1.5 h-1.5 w-full bg-zinc-800 overflow-hidden">
        <div className="h-full bg-amber-400" style={{ width: `${hud.heistState.progress}%` }} />
      </div>
    </div>
  ) : hud.driftCombo.active ? (
    <div className="min-w-[230px] border border-amber-400/80 bg-zinc-950/92 px-3.5 py-1.5 shadow-xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Flame className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-gta text-lg tracking-wider text-amber-300 leading-none">
            {hud.driftCombo.rank || 'PRO DRIFT'}
          </span>
        </div>
        <span className="font-mono-tabular text-xs font-bold text-white">
          x{hud.driftCombo.multiplier} · {hud.driftCombo.points.toLocaleString()}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2 text-[10px] font-mono-tabular text-zinc-300">
        <span className="text-amber-300">{hud.driftCombo.angleDeg}°</span>
        <div className="flex-1 h-1 bg-zinc-800 overflow-hidden">
          <div
            className={`h-full ${hud.driftCombo.boostCharge >= 85 ? 'bg-cyan-400' : 'bg-amber-400'}`}
            style={{ width: `${Math.min(100, hud.driftCombo.boostCharge)}%` }}
          />
        </div>
        <span className="text-cyan-300">{hud.driftCombo.boostCharge}%</span>
      </div>
    </div>
  ) : hud.ridingDino && hud.dinoHud ? (
    (() => {
      const dino = hud.dinoHud;
      const dHealthPct = Math.max(0, Math.min(100, Math.round((dino.health / Math.max(1, dino.maxHealth)) * 100)));
      const dStamPct = Math.max(0, Math.min(100, Math.round((dino.stamina / Math.max(1, dino.maxStamina)) * 100)));
      const modeTone =
        dino.stalling
          ? 'bg-rose-500 text-white'
          : dino.mode === 'DASHING' || dino.mode === 'DIVING'
          ? 'bg-fuchsia-500 text-white'
          : dino.mode === 'FLYING' || dino.mode === 'GLIDING'
          ? 'bg-cyan-400 text-zinc-950'
          : dino.mode === 'SWIMMING'
          ? 'bg-sky-400 text-zinc-950'
          : dino.mode === 'CLIMBING'
          ? 'bg-emerald-400 text-zinc-950'
          : 'bg-amber-400 text-zinc-950';
      const showVertical =
        dino.mode === 'FLYING' || dino.mode === 'DIVING' || dino.mode === 'GLIDING' || dino.mode === 'SWIMMING';
      return (
        <div className="min-w-[260px] sm:min-w-[360px] border border-cyan-400/75 bg-zinc-950/92 px-3 py-2 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-gta text-base sm:text-lg tracking-wider text-amber-300 leading-none truncate">
                {dino.name.toUpperCase()}
              </span>
              <span className={`px-1.5 py-0.5 font-gta text-xs tracking-wider leading-none shrink-0 ${modeTone}`}>
                {dino.stalling ? 'STALL' : dino.mode}
              </span>
              {dino.cloaked && (
                <span className="px-1.5 py-0.5 font-gta text-[10px] tracking-wider leading-none bg-indigo-500 text-white shrink-0">
                  CLOAKED
                </span>
              )}
              {dino.nightVision && (
                <span className="px-1.5 py-0.5 font-gta text-[10px] tracking-wider leading-none bg-emerald-400 text-zinc-950 shrink-0">
                  NV
                </span>
              )}
              {dino.hostileCount > 0 && (
                <span className="px-1.5 py-0.5 font-gta text-[10px] tracking-wider leading-none bg-red-600 text-white shrink-0">
                  HOSTILE ×{dino.hostileCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 font-mono-tabular text-xs font-bold text-white shrink-0">
              <span>{dino.speedKmh} KM/H</span>
              {showVertical && (
                <span className="text-sky-300">
                  {dino.isUnderwater ? `-${Math.abs(dino.altitudeOrDepth)}M` : `${dino.altitudeOrDepth}M`}
                </span>
              )}
            </div>
          </div>

          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-gta text-[10px] tracking-wider text-emerald-300 leading-none">HP</span>
              <div className="flex-1 h-2 bg-zinc-900 border border-zinc-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${dHealthPct < 30 ? 'bg-red-500' : 'bg-emerald-500'}`}
                  style={{ width: `${dHealthPct}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[10px] text-zinc-300 w-9 text-right">
                {Math.round(dino.health)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-gta text-[10px] tracking-wider text-cyan-300 leading-none">STAM</span>
              <div className="flex-1 h-2 bg-zinc-900 border border-zinc-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${dStamPct < 22 ? 'bg-rose-500' : 'bg-cyan-400'}`}
                  style={{ width: `${dStamPct}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[10px] text-zinc-300 w-8 text-right">
                {dStamPct}%
              </span>
            </div>
          </div>

          {!touchControlsEnabled && (
            <div className="hidden sm:flex mt-1.5 flex-wrap items-center justify-center gap-1.5">
              {dino.abilities.map((ab) => (
                <div
                  key={`${ab.key}-${ab.label}`}
                  className={`px-1.5 py-0.5 border text-[10px] font-gta-sub tracking-wider uppercase leading-none flex items-center gap-1 ${
                    ab.active
                      ? 'border-cyan-300 bg-cyan-400 text-zinc-950 font-bold'
                      : ab.cooldown > 0
                      ? 'border-zinc-700 bg-zinc-900/90 text-zinc-400'
                      : 'border-zinc-700 bg-zinc-900/90 text-zinc-200'
                  }`}
                >
                  <span className={ab.active ? 'text-zinc-950' : 'text-amber-300'}>[{ab.key}]</span>
                  <span>{ab.label}</span>
                  {ab.cooldown > 0 && (
                    <span className="font-mono-tabular text-rose-400">{ab.cooldown.toFixed(1)}s</span>
                  )}
                </div>
              ))}
              <div className="px-1.5 py-0.5 border border-zinc-800 bg-zinc-900/80 text-[10px] font-gta-sub tracking-wider uppercase leading-none text-zinc-400">
                <span className="text-rose-400">[F]</span> DISMOUNT
              </div>
            </div>
          )}
        </div>
      );
    })()
  ) : hud.ridingDrake ? (
    (() => {
      const drakeState = hud.drakeState ?? 'GROUND';
      const drakeStam = hud.drakeStamina ?? 100;
      const drakeMaxStam = Math.max(1, hud.drakeMaxStamina ?? 100);
      const drakeStamPct = Math.max(0, Math.min(100, Math.round((drakeStam / drakeMaxStam) * 100)));
      const stateTone =
        drakeState === 'DASHING'
          ? 'bg-fuchsia-500 text-white'
          : drakeState === 'GLIDING'
          ? hud.drakeStalling
            ? 'bg-rose-500 text-white'
            : 'bg-cyan-400 text-zinc-950'
          : drakeState === 'CLIMBING'
          ? 'bg-emerald-400 text-zinc-950'
          : 'bg-zinc-700 text-zinc-100';
      return (
        <div className="min-w-[240px] sm:min-w-[310px] border border-cyan-400/80 bg-zinc-950/92 px-3 py-1.5 shadow-xl">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="font-gta text-base tracking-wider text-cyan-300 leading-none">
                ROCK DRAKE
              </span>
              <span className={`px-1.5 py-0.5 font-gta text-xs tracking-wider leading-none ${stateTone}`}>
                {hud.drakeStalling ? 'STALL' : drakeState}
              </span>
            </div>
            <span className="font-mono-tabular text-xs font-bold text-white">
              {hud.drakeSpeedKmh ?? 0} KM/H
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-gta text-[11px] tracking-wider text-cyan-200 leading-none">STAM</span>
            <div className="flex-1 h-2 bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  drakeStamPct < 22 ? 'bg-rose-500' : 'bg-cyan-400'
                }`}
                style={{ width: `${drakeStamPct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[10px] text-zinc-300 w-9 text-right">
              {drakeStam}%
            </span>
          </div>
          {!touchControlsEnabled && (
            <div className="hidden sm:block mt-1 text-[10px] font-gta-sub tracking-wider text-zinc-400 uppercase text-center">
              [SPACE] GLIDE · [RMB] CLIMB/DETACH · [LMB] TARGET DASH · [E] DISMOUNT
            </div>
          )}
        </div>
      );
    })()
  ) : hud.ridingGodzilla ? (
    <div className="border border-fuchsia-400/80 bg-zinc-950/92 px-3.5 py-1.5 font-gta text-base tracking-wider text-fuchsia-200 shadow-[0_0_24px_rgba(217,70,239,0.28)] flex items-center gap-2">
      <Zap className="w-4 h-4 text-fuchsia-400 shrink-0" />
      <span>
        SPACEGODZILLA · {hud.godzillaSpeedKmh ?? 0} KM/H · CORONA {hud.godzillaAtomicCharge ?? 100}% · [LMB] CORONA BEAM · [RMB/Q] GRAVITY PULSE · [SPACE] LEAP · [F] DISMOUNT
      </span>
    </div>
  ) : hud.ridingKong ? (
    <div className="border border-amber-400/75 bg-zinc-950/92 px-3.5 py-1.5 font-gta text-base tracking-wider text-amber-300 shadow-lg flex items-center gap-2">
      <Zap className="w-4 h-4 text-amber-400 shrink-0" />
      <span>RIDING KING KONG · {hud.kongSpeedKmh} KM/H · [SPACE] LEAP · [CLICK] SMASH · [F] DISMOUNT</span>
    </div>
  ) : hud.inMilitaryZone ? (
    <div className="border border-red-500/80 bg-red-950/92 px-3.5 py-1 font-gta text-base tracking-wider text-red-200 shadow-lg flex items-center gap-1.5">
      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
      <span>RESTRICTED MILITARY ZONE</span>
    </div>
  ) : hud.stuntBanner ? (
    <div className="border border-emerald-400/65 bg-zinc-950/92 px-3.5 py-1 font-gta text-lg tracking-wider text-emerald-300 shadow-lg">
      {hud.stuntBanner}
    </div>
  ) : null;

  const radarCard = (compact: boolean) => (
    <div
      className={`pointer-events-auto border-2 border-zinc-900 bg-zinc-950/92 p-1 shadow-[0_8px_28px_rgba(0,0,0,0.85)] ${
        compact ? 'w-[112px] sm:w-[138px]' : 'w-[208px]'
      }`}
    >
      <Minimap hud={hud} onOpenFullMap={onOpenMap} compact={compact} />

      {/* Classic GTA Health / Overheal / Stamina / Focus Split Bar */}
      <div className="mt-1 grid grid-cols-12 gap-1">
        <div
          className="col-span-6 relative h-2 bg-zinc-900 overflow-hidden"
          title={`Health ${Math.round(hud.health)}/${Math.round(hud.maxHealth)}`}
        >
          <div
            className={`h-full transition-all duration-150 ${healthPct < 30 ? 'bg-red-500' : 'bg-emerald-500'}`}
            style={{ width: `${healthPct}%` }}
          />
          {overhealPct > 0 && (
            <div
              className="absolute inset-y-0 left-0 bg-amber-300/90 transition-all duration-150"
              style={{ width: `${overhealPct}%` }}
            />
          )}
        </div>
        <div className="col-span-3 h-2 bg-zinc-900 overflow-hidden" title={`Stamina ${staminaPct}%`}>
          <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${staminaPct}%` }} />
        </div>
        <div className="col-span-3 h-2 bg-zinc-900 overflow-hidden" title={`Focus ${hud.focusMeter}% [Z]`}>
          <div
            className={`h-full transition-all duration-100 ${hud.focusActive ? 'bg-cyan-300' : 'bg-amber-400'}`}
            style={{ width: `${hud.focusMeter}%` }}
          />
        </div>
      </div>

      {/* GTA District & Clock */}
      <div className="mt-1 px-0.5 flex items-baseline justify-between leading-none">
        <span className="font-gta text-sm tracking-wider text-white truncate">{hud.districtName}</span>
        <span className="font-mono-tabular text-[10px] text-zinc-400 ml-1 shrink-0">{hud.timeFormatted}</span>
      </div>
    </div>
  );

  const vehicleSpeedometer = hud.inVehicle ? (
    hud.isAircraft ? (
      <div className="border border-white/15 bg-zinc-950/90 px-3 py-2 shadow-xl min-w-[168px]">
        <div className="flex items-center justify-between font-gta text-sm tracking-wider text-sky-300">
          <span className="flex items-center gap-1 truncate">
            <Plane className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{hud.vehicleName}</span>
          </span>
          <span className="font-mono-tabular text-[10px] text-zinc-300 ml-2">
            GEAR {hud.gearDown ? 'DN' : 'UP'} [L]
          </span>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <div>
            <span className="font-gta text-3xl text-amber-300 gta-outline leading-none">{hud.airspeedKnots}</span>
            <span className="font-gta text-xs text-zinc-400 ml-1">KT</span>
          </div>
          <div>
            <span className="font-gta text-2xl text-sky-300 leading-none">{hud.altitudeMeters}</span>
            <span className="font-gta text-xs text-zinc-400 ml-1">M</span>
          </div>
        </div>
      </div>
    ) : (
      <div
        className={`border px-3 py-2 shadow-xl min-w-[178px] bg-zinc-950/90 ${
          isHyperMachSpeed
            ? 'border-cyan-300 shadow-[0_0_22px_rgba(34,211,238,0.45)] ring-1 ring-fuchsia-400/50'
            : isMachSpeed
            ? 'border-cyan-400/80'
            : isHighSpeed
            ? 'border-amber-400/65'
            : 'border-white/15'
        }`}
      >
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-gta text-4xl leading-none gta-outline ${
                isHyperMachSpeed
                  ? 'text-cyan-200'
                  : isMachSpeed
                  ? 'text-cyan-300'
                  : isHighSpeed
                  ? 'text-amber-300'
                  : 'text-white'
              }`}
            >
              {hud.vehicleSpeedKmh}
            </span>
            <span className="font-gta text-xs text-zinc-400">KM/H</span>
            {isHyperMachSpeed && (
              <span className="ml-1 font-mono-tabular text-[10px] font-bold text-fuchsia-300">
                MACH {(hud.vehicleSpeedKmh / 1235).toFixed(1)}
              </span>
            )}
          </div>
          <span className="font-gta text-base text-amber-300 leading-none">{hud.vehicleGear}</span>
        </div>

        <div className="flex items-center justify-between text-[11px] font-gta-sub uppercase tracking-wider text-zinc-300 mt-0.5">
          <span className="truncate max-w-[130px]">{hud.vehicleName}</span>
          {hud.chauffeurActive && <span className="text-amber-300 font-bold ml-1">AUTOPILOT</span>}
        </div>

        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <div className="h-1.5 bg-zinc-800 overflow-hidden" title="Vehicle Body">
            <div
              className={`h-full ${hud.vehicleHealth < hud.vehicleMaxHealth * 0.4 ? 'bg-red-500' : 'bg-amber-400'}`}
              style={{ width: `${Math.round((hud.vehicleHealth / Math.max(1, hud.vehicleMaxHealth)) * 100)}%` }}
            />
          </div>
          <div className="h-1.5 bg-zinc-800 overflow-hidden flex items-center" title={hud.vehicleIsEV ? 'EV Charge' : 'Fuel'}>
            <div
              className={`h-full ${
                hud.vehicleFuel < 20 ? 'bg-rose-500' : hud.vehicleIsEV ? 'bg-cyan-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hud.vehicleFuel))}%` }}
            />
          </div>
        </div>
        <div className="mt-1 flex items-center justify-between text-[9px] font-mono-tabular text-zinc-400">
          <span className="flex items-center gap-0.5">
            <Fuel className="w-2.5 h-2.5 text-amber-300" />
            {hud.vehicleFuel}%
          </span>
          <span>{hud.radioStationName}</span>
        </div>
      </div>
    )
  ) : null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between ${
        touchControlsEnabled ? 'p-2' : 'p-4 sm:p-5'
      }`}
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
    >
      {/* DESMODUS NIGHT VISION & DEEP FJORD UNDERWATER ATMOSPHERE OVERLAYS */}
      {hud.ridingDino && hud.dinoHud?.nightVision && (
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'radial-gradient(circle at center, rgba(16, 185, 129, 0.08) 38%, rgba(6, 78, 59, 0.34) 100%)',
          }}
        />
      )}
      {hud.ridingDino && hud.dinoHud?.isUnderwater && (
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'radial-gradient(circle at center, rgba(14, 116, 144, 0.14) 35%, rgba(8, 47, 73, 0.44) 100%)',
          }}
        />
      )}
      {/* TOP ROW — ULTRA-CLEAN GTA LAYOUT */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Only Mobile Radar OR Clean Transient Notification Toast */}
        <div className="flex flex-col items-start gap-1.5 max-w-[160px] sm:max-w-[290px]">
          {touchControlsEnabled && radarCard(true)}

          {hud.notification && (
            <div
              className={`border-l-4 bg-zinc-950/92 px-3 py-2 text-xs font-medium shadow-xl leading-snug ${
                hud.notification.tone === 'success'
                  ? 'border-emerald-400 text-emerald-200'
                  : hud.notification.tone === 'warning'
                  ? 'border-amber-400 text-amber-200'
                  : 'border-white/60 text-zinc-100'
              }`}
            >
              {hud.notification.text}
            </div>
          )}
        </div>

        {/* Top-Center: Touch Toolbar (Mobile ONLY) + Active Event Banner */}
        <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
          {touchControlsEnabled && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 border border-white/15 bg-zinc-950/92 p-1 shadow-lg max-w-full">
              <button
                type="button"
                onClick={onTogglePhone}
                aria-label="Open iPhone Duo"
                className={`min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 flex items-center justify-center ${
                  phoneOpen ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-900 text-zinc-100'
                }`}
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSwitchProtagonist}
                aria-label="Switch Character"
                className="min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 bg-zinc-900 text-emerald-300 flex items-center justify-center"
              >
                <UserRound className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCallKong}
                aria-label="Call King Kong"
                className="min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 bg-zinc-900 text-amber-300 flex items-center justify-center"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCycleCamera}
                aria-label="Switch Camera"
                className="min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 bg-zinc-900 text-zinc-200 flex items-center justify-center"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                aria-label="Open World Map"
                className="min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 bg-zinc-900 text-zinc-200 flex items-center justify-center"
              >
                <MapIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenInventory}
                aria-label="Open Inventory"
                className="hidden sm:flex min-w-[42px] min-h-[42px] px-1.5 bg-zinc-900 text-zinc-200 items-center justify-center"
              >
                <Briefcase className="w-4 h-4" />
              </button>
              {onToggleFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label="Toggle Fullscreen"
                  className="min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 bg-zinc-900 text-sky-300 flex items-center justify-center"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenPause}
                aria-label="Pause Menu"
                className="min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-1.5 bg-zinc-900 text-zinc-100 flex items-center justify-center"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          )}

          {hud.multiplayer?.roomCode && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 border border-cyan-400/55 bg-zinc-950/92 px-3 py-1.5 shadow-xl">
              <div className="flex items-center gap-1.5 text-xs font-mono-tabular">
                <span
                  className={`w-2 h-2 ${
                    hud.multiplayer.connectionState === 'connected'
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                />
                <span className="font-bold text-cyan-300">{hud.multiplayer.roomCode}</span>
                <span className="text-zinc-500">·</span>
                <span className="text-zinc-200">
                  {hud.multiplayer.players.filter((p) => p.connected).length} ONLINE
                </span>
              </div>

              {hud.multiplayer.mode === 'arena_brawl' && (
                <div className="font-mono-tabular text-xs font-bold text-amber-300">
                  {hud.multiplayer.status === 'ended'
                    ? `WINNER: ${hud.multiplayer.winnerName || 'DRAW'}`
                    : `${String(Math.floor(hud.multiplayer.timeLeftSec / 60)).padStart(2, '0')}:${String(
                        Math.floor(hud.multiplayer.timeLeftSec % 60)
                      ).padStart(2, '0')}`}
                </div>
              )}

              {(() => {
                const me = hud.multiplayer.players.find((p) => p.id === hud.multiplayer?.selfId);
                return me ? (
                  <div className="font-mono-tabular text-xs text-zinc-200">
                    <span className="text-emerald-300 font-bold">{me.kills} KO</span>
                    <span className="text-zinc-500 mx-1">·</span>
                    <span className="text-amber-300 font-bold">{me.score} PTS</span>
                  </div>
                ) : null;
              })()}

              {hud.multiplayer.spawnProtectMs > 0 && (
                <div className="flex items-center gap-1 px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-400/60 text-[10px] font-mono-tabular font-bold text-cyan-200">
                  <Shield className="w-3 h-3" />
                  <span>SHIELD {(hud.multiplayer.spawnProtectMs / 1000).toFixed(1)}s</span>
                </div>
              )}

              {onOpenScoreboard && (
                <button
                  type="button"
                  onClick={onOpenScoreboard}
                  className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-[11px] font-gta tracking-wider text-white flex items-center gap-1 cursor-pointer"
                >
                  <Trophy className="w-3 h-3 text-amber-300" />
                  <span>{touchControlsEnabled ? 'BOARD' : 'SCORE [F9]'}</span>
                </button>
              )}
            </div>
          )}

          {eventBanner}

          {/* TITAN KAIJU ARENA: SPACEGODZILLA VS. KING KONG LIVE HEALTH BARS */}
          {hud.arenaState && (
            <div className="w-full max-w-[460px] border border-fuchsia-400/65 bg-zinc-950/92 px-3 py-2 shadow-[0_0_24px_rgba(168,85,247,0.28)]">
              <div className="flex items-center justify-between text-[11px] font-gta tracking-wider leading-none mb-1.5">
                <span className="text-amber-300">
                  KING KONG · {hud.arenaState.kongHp}/{hud.arenaState.kongMaxHp}
                </span>
                <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px]">
                  {hud.arenaState.winner
                    ? `WINNER: ${hud.arenaState.winner.toUpperCase()}`
                    : hud.arenaState.active
                    ? `TITAN CLASH · ${hud.arenaState.distance}M`
                    : 'TITAN ARENA STANDBY'}
                </span>
                <span className="text-fuchsia-300">
                  SPACEGODZILLA · {hud.arenaState.spaceGodzillaHp}/{hud.arenaState.spaceGodzillaMaxHp}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-2.5 bg-zinc-900 border border-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, Math.round((hud.arenaState.kongHp / Math.max(1, hud.arenaState.kongMaxHp)) * 100))
                      )}%`,
                    }}
                  />
                </div>
                <div className="h-2.5 bg-zinc-900 border border-zinc-800 overflow-hidden flex justify-end">
                  <div
                    className="h-full bg-fuchsia-500 transition-all duration-150"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round(
                            (hud.arenaState.spaceGodzillaHp / Math.max(1, hud.arenaState.spaceGodzillaMaxHp)) * 100
                          )
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* AVENGERS SUIT POWER & FLIGHT STRIP */}
          {hud.activeSuit !== 'none' && !hud.inVehicle && hud.suitPowers && (
            <div
              className="w-full max-w-[480px] border bg-zinc-950/92 px-3 py-1.5 shadow-xl"
              style={{ borderColor: hud.suitPowers.accentColor }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-gta text-sm sm:text-base tracking-wider text-white leading-none truncate">
                  {hud.suitName.toUpperCase()}
                </span>
                <span
                  className="px-1.5 py-0.5 font-gta text-[10px] tracking-wider leading-none text-zinc-950 shrink-0"
                  style={{ backgroundColor: hud.suitPowers.accentColor }}
                >
                  {hud.suitPowers.isFlying
                    ? 'FLIGHT ON'
                    : hud.suitPowers.canFly
                    ? 'SPACE: FLY'
                    : hud.suitPowers.mobility.toUpperCase()}
                </span>
              </div>
              {!touchControlsEnabled && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-gta-sub uppercase tracking-wider">
                  <span className="px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 text-zinc-200">
                    <span className="text-amber-300">[LMB]</span> {hud.suitPowers.primary}
                    {hud.suitPowers.primaryCd > 0 && (
                      <span className="ml-1 text-rose-400">{hud.suitPowers.primaryCd}s</span>
                    )}
                  </span>
                  <span className="px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 text-zinc-200">
                    <span className="text-cyan-300">[RMB/Q]</span> {hud.suitPowers.signature}
                    {hud.suitPowers.signatureCd > 0 && (
                      <span className="ml-1 text-rose-400">{hud.suitPowers.signatureCd}s</span>
                    )}
                  </span>
                  <span className="px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 text-zinc-200">
                    <span className="text-fuchsia-300">[R]</span> {hud.suitPowers.ultimate}
                    {hud.suitPowers.ultimateCd > 0 && (
                      <span className="ml-1 text-rose-400">{hud.suitPowers.ultimateCd}s</span>
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* WALKABLE YACHT DECK INDICATOR */}
          {hud.nearBoatDeck && !hud.inVehicle && (
            <div className="border border-sky-400/70 bg-sky-950/90 px-3 py-1 font-gta text-xs tracking-wider text-sky-200 shadow-lg">
              ABOARD LUXURY YACHT DECK · WALK FREE OR PRESS [F] AT HELM TO SAIL
            </div>
          )}
        </div>

        {/* Top-Right: Authentic GTA Cash, Bank, 6-Star Wanted, Weapon & Mission Objective */}
        <div className="flex flex-col items-end gap-1 text-right shrink-0">
          {/* GTA Cash & Bank */}
          <div className="leading-none">
            <div className={`font-gta text-emerald-400 gta-outline tracking-wider ${touchControlsEnabled ? 'text-xl sm:text-3xl' : 'text-3xl sm:text-4xl'}`}>
              ${hud.wallet.toLocaleString()}
            </div>
            <div className={`font-gta-sub text-zinc-200 gta-outline tracking-wider mt-0.5 ${touchControlsEnabled ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm'}`}>
              BANK ${hud.bankBalance.toLocaleString()}
              {hud.dirtyLoot > 0 && (
                <span className="text-amber-300"> · LOOT ${hud.dirtyLoot.toLocaleString()}</span>
              )}
            </div>
          </div>

          {/* Classic 6-Star GTA Wanted Row (only appears when wanted) */}
          {hud.streetHeatLevel > 0 && (
            <div className="flex items-center gap-1 mt-0.5">
              {[1, 2, 3, 4, 5, 6].map((star) => {
                const active = star <= hud.streetHeatLevel;
                return (
                  <Star
                    key={star}
                    className={`w-5 h-5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                      active
                        ? 'text-amber-300 fill-amber-300'
                        : 'text-zinc-700/80 fill-zinc-900/70'
                    }`}
                  />
                );
              })}
            </div>
          )}

          {/* Equipped Weapon & Ammo (only when holding a weapon on foot) */}
          {!hud.inVehicle && hud.equippedWeapon !== 'unarmed' && (
            <div className="font-gta text-lg tracking-wider text-white gta-outline leading-none mt-1">
              {hud.weaponName}{' '}
              <span className="text-amber-300 ml-1">
                {hud.reloading ? 'RELOAD' : `${hud.ammoInMag}/${hud.ammoReserve}`}
              </span>
            </div>
          )}

          {/* Active Mission OR Waypoint Distance */}
          {hud.activeMission && (
            <div className="mt-1 border-r-4 border-amber-400 bg-zinc-950/88 px-3 py-1.5 shadow-lg max-w-[240px]">
              <div className="font-gta text-base tracking-wider text-amber-300 leading-tight truncate">
                {hud.activeMission.objectiveLabel}
              </div>
              <div className="font-mono-tabular text-[11px] text-zinc-300">
                {hud.activeMission.distanceMeters}m
                {hud.activeMission.timeRemaining !== undefined && (
                  <span className={hud.activeMission.timeRemaining < 20 ? ' text-red-400' : ' text-amber-300'}>
                    {' '}· {hud.activeMission.timeRemaining}s
                  </span>
                )}
              </div>
            </div>
          )}

          {!hud.activeMission && hud.customWaypoint && (
            <div className="mt-0.5 border-r-4 border-sky-400 bg-zinc-950/85 px-2.5 py-1 font-gta-sub text-xs text-sky-300 tracking-wider">
              {hud.customWaypoint.label} ·{' '}
              {Math.round(Math.hypot(hud.playerX - hud.customWaypoint.x, hud.playerZ - hud.customWaypoint.z))}m
            </div>
          )}

          {touchControlsEnabled && vehicleSpeedometer}
        </div>
      </div>

      {/* ROCK DRAKE TARGET-DASH RETICLE (only when riding Rock Drake in GLIDING or CLIMBING with valid lock) */}
      {hud.ridingDrake &&
        !phoneOpen &&
        (hud.drakeState === 'GLIDING' || hud.drakeState === 'CLIMBING') &&
        hud.drakeDashTarget?.valid && (
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
            <div className="relative flex flex-col items-center">
              <div
                className={`relative w-12 h-12 flex items-center justify-center ${
                  !hud.drakeDashTarget.hasStamina
                    ? 'text-zinc-400'
                    : hud.drakeDashTarget.isWall
                    ? 'text-cyan-300'
                    : 'text-emerald-300'
                }`}
              >
                <div className="w-8 h-8 rotate-45 border-2 border-current shadow-[0_0_12px_rgba(34,211,238,0.45)]" />
                <div className="absolute w-1.5 h-1.5 bg-current" />
                <div className="absolute -top-1 w-0.5 h-2.5 bg-current" />
                <div className="absolute -bottom-1 w-0.5 h-2.5 bg-current" />
                <div className="absolute -left-1 h-0.5 w-2.5 bg-current" />
                <div className="absolute -right-1 h-0.5 w-2.5 bg-current" />
              </div>
              <div className="mt-2 border border-white/20 bg-zinc-950/90 px-2 py-0.5 font-gta text-xs tracking-wider text-white shadow-lg whitespace-nowrap">
                {hud.drakeDashTarget.hasStamina
                  ? `${hud.drakeDashTarget.isWall ? 'WALL DASH' : 'DASH'} · ${hud.drakeDashTarget.distance}M`
                  : `LOW STAMINA · ${hud.drakeDashTarget.distance}M`}
              </div>
            </div>
          </div>
        )}

      {/* FJORDUR DINO TARGET RETICLE (Shadowmane Teleport Strike & Rock Drake Target Dash) */}
      {hud.ridingDino && !phoneOpen && hud.dinoHud?.targetReticle?.valid && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <div
              className={`relative w-12 h-12 flex items-center justify-center ${
                !hud.dinoHud.targetReticle.hasStamina
                  ? 'text-zinc-400'
                  : hud.dinoHud.species === 'shadowmane'
                  ? 'text-fuchsia-300'
                  : hud.dinoHud.targetReticle.isWall
                  ? 'text-cyan-300'
                  : 'text-emerald-300'
              }`}
            >
              <div className="w-8 h-8 rotate-45 border-2 border-current shadow-[0_0_12px_rgba(34,211,238,0.45)]" />
              <div className="absolute w-1.5 h-1.5 bg-current" />
              <div className="absolute -top-1 w-0.5 h-2.5 bg-current" />
              <div className="absolute -bottom-1 w-0.5 h-2.5 bg-current" />
              <div className="absolute -left-1 h-0.5 w-2.5 bg-current" />
              <div className="absolute -right-1 h-0.5 w-2.5 bg-current" />
            </div>
            <div className="mt-2 border border-white/20 bg-zinc-950/90 px-2 py-0.5 font-gta text-xs tracking-wider text-white shadow-lg whitespace-nowrap">
              {hud.dinoHud.targetReticle.hasStamina
                ? `${hud.dinoHud.targetReticle.label} · ${hud.dinoHud.targetReticle.distance}M`
                : `LOW STAMINA · ${hud.dinoHud.targetReticle.distance}M`}
            </div>
          </div>
        </div>
      )}

      {/* DYNAMIC CENTER CROSSHAIR + 4-COLOR TACTICAL HIT MARKER */}
      {!hud.inVehicle && !hud.ridingDrake && !hud.ridingDino && !hud.ridingKong && !hud.ridingGodzilla && !phoneOpen && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          {(() => {
            const spread = hud.crosshairSpread ?? (hud.isAiming ? 0.1 : 0.35);
            const showCrosshairTicks = hud.isAiming || hud.equippedWeapon !== 'unarmed';
            const gapPx = Math.round((hud.isAiming ? 4 : 7) + spread * 10);
            const tickCol = hud.isAiming ? 'bg-amber-400' : 'bg-white/75';
            return (
              <div className="relative w-12 h-12 flex items-center justify-center">
                <div
                  className={`rounded-full transition-all duration-75 ${
                    hud.isAiming
                      ? 'w-1.5 h-1.5 bg-white shadow'
                      : hud.equippedWeapon !== 'unarmed'
                      ? 'w-1.5 h-1.5 bg-white/90 shadow'
                      : 'w-1 h-1 bg-white/55 ring-1 ring-black/60'
                  }`}
                />
                {showCrosshairTicks && (
                  <>
                    <div
                      className={`absolute w-0.5 h-1.5 ${tickCol} transition-transform duration-75`}
                      style={{ transform: `translateY(-${gapPx}px)` }}
                    />
                    <div
                      className={`absolute w-0.5 h-1.5 ${tickCol} transition-transform duration-75`}
                      style={{ transform: `translateY(${gapPx}px)` }}
                    />
                    <div
                      className={`absolute h-0.5 w-1.5 ${tickCol} transition-transform duration-75`}
                      style={{ transform: `translateX(-${gapPx}px)` }}
                    />
                    <div
                      className={`absolute h-0.5 w-1.5 ${tickCol} transition-transform duration-75`}
                      style={{ transform: `translateX(${gapPx}px)` }}
                    />
                  </>
                )}
                {hud.hitMarker && (
                  <div
                    key={hud.hitMarker.seq}
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    {(() => {
                      const isGold = hud.hitMarker.color === 'gold';
                      const tickColor = isGold
                        ? 'bg-amber-300 shadow-[0_0_8px_rgba(250,204,21,0.9)]'
                        : hud.hitMarker.color === 'red'
                        ? 'bg-red-500'
                        : hud.hitMarker.color === 'yellow'
                        ? 'bg-amber-300'
                        : 'bg-white';
                      const wClass = isGold ? 'w-2.5' : 'w-2';
                      return (
                        <>
                          <div className={`absolute ${wClass} h-0.5 ${tickColor} -translate-x-2 -translate-y-2 rotate-45`} />
                          <div className={`absolute ${wClass} h-0.5 ${tickColor} translate-x-2 -translate-y-2 -rotate-45`} />
                          <div className={`absolute ${wClass} h-0.5 ${tickColor} -translate-x-2 translate-y-2 -rotate-45`} />
                          <div className={`absolute ${wClass} h-0.5 ${tickColor} translate-x-2 translate-y-2 rotate-45`} />
                          {isGold && (
                            <div className="absolute w-7 h-7 rounded-full border border-amber-300/75" />
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* BOTTOM ROW: Classic GTA Radar (Left), Context [E] Prompt (Center), Speedometer (Right) */}
      {!touchControlsEnabled && (
        <div className="flex items-end justify-between gap-4">
          {radarCard(false)}

          {/* Strictly Contextual Bottom-Center Prompt / Emote Strip ONLY */}
          <div className="pointer-events-auto flex flex-col items-center gap-2">
            {emoteBarOpen && !hud.inVehicle && (
              <div className="border border-white/15 bg-zinc-950/94 p-1.5 flex flex-wrap items-center justify-center gap-1 shadow-xl">
                {EMOTE_CATALOG.map((em) => {
                  const active = hud.activeEmote === em.id;
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => onTriggerEmote(em.id)}
                      className={`px-2.5 py-1 text-xs font-gta tracking-wider transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700'
                      }`}
                    >
                      {em.label}
                    </button>
                  );
                })}
              </div>
            )}

            {hud.prompt && (
              <div className="border border-white/25 bg-zinc-950/94 px-4 py-2 shadow-2xl flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onInteract}
                  className="flex items-center gap-2 hover:brightness-110 cursor-pointer"
                >
                  <kbd className="px-2 py-0.5 font-gta text-base bg-white text-zinc-950 leading-none">
                    {hud.prompt.key}
                  </kbd>
                  <span className="font-gta text-lg tracking-wider text-white leading-none">
                    {hud.prompt.label}
                  </span>
                </button>
                {hud.prompt.secondaryKey && hud.prompt.secondaryLabel && (
                  <>
                    <span className="h-4 w-px bg-zinc-700" />
                    <button
                      type="button"
                      onClick={onSecondaryAction}
                      className="flex items-center gap-2 hover:brightness-110 cursor-pointer"
                    >
                      <kbd className="px-2 py-0.5 font-gta text-base bg-rose-500 text-white leading-none">
                        {hud.prompt.secondaryKey}
                      </kbd>
                      <span className="font-gta text-lg tracking-wider text-rose-300 leading-none">
                        {hud.prompt.secondaryLabel}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Bottom-Right: Speedometer when driving, or clean silent space when on foot */}
          <div className="flex flex-col items-end gap-1.5 min-w-[180px]">
            {vehicleSpeedometer}
          </div>
        </div>
      )}
    </div>
  );
}
