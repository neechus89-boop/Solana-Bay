import {
  AlertTriangle,
  Briefcase,
  Camera,
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  Pause,
  Plane,
  Radio,
  Smartphone,
  Smile,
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
}

const CARDINAL_TICKS: { deg: number; label: string; major?: boolean }[] = [
  { deg: 0, label: 'N', major: true },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E', major: true },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S', major: true },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W', major: true },
  { deg: 315, label: 'NW' },
];

function computeHeadingDegrees(cameraYaw: number): number {
  // In Three.js looking along -Z when yaw=0 => North = 0 deg
  const deg = ((-cameraYaw * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function GameHUD({
  hud,
  zenMode,
  emoteBarOpen,
  phoneOpen,
  touchControlsEnabled,
  onToggleZen,
  onToggleEmotes,
  onTogglePhone,
  onTriggerEmote,
  onCycleRadio,
  onCycleCamera,
  onOpenMap,
  onOpenInventory,
  onOpenPause,
  onInteract,
  onSecondaryAction,
}: GameHUDProps) {
  const healthPct = Math.max(0, Math.min(100, Math.round((hud.health / Math.max(1, hud.maxHealth)) * 100)));
  const staminaPct = Math.max(0, Math.min(100, Math.round((hud.stamina / Math.max(1, hud.maxStamina)) * 100)));
  const hungerPct = Math.max(0, Math.min(100, Math.round((hud.hunger / Math.max(1, hud.maxHunger)) * 100)));

  const cameraLabel =
    hud.cameraMode === 'fpv'
      ? 'FPV'
      : hud.cameraMode === 'chase'
      ? 'Chase'
      : hud.cameraMode === 'hood'
      ? 'Hood'
      : 'Cinema';

  const headingDeg = Math.round(computeHeadingDegrees(hud.cameraYaw));

  // Strictly ONE priority status element in top-center
  const topPriorityBanner = hud.heistState?.active ? (
    <div className="w-56 sm:w-72 rounded-md border border-amber-500/70 bg-zinc-950/88 px-3 py-1.5 shadow-lg backdrop-blur-md">
      <div className="flex items-center justify-between text-[11px] font-display font-bold text-amber-300">
        <span className="truncate">{hud.heistState.shopName}</span>
        <span className="font-mono-tabular ml-2 shrink-0">
          {hud.heistState.progress}% · {hud.heistState.timeLeft}s
        </span>
      </div>
      <div className="mt-1 h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
        <div
          className="h-full bg-amber-400 transition-all duration-100"
          style={{ width: `${hud.heistState.progress}%` }}
        />
      </div>
    </div>
  ) : hud.inMilitaryZone ? (
    <div className="rounded-md border border-red-500/70 bg-red-950/90 px-3 py-1 text-[10px] sm:text-[11px] font-display font-bold tracking-wide text-red-200 shadow-lg flex items-center gap-1.5">
      <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
      <span>FORT SOLANA RESTRICTED</span>
    </div>
  ) : hud.driftCombo.active ? (
    <div className="rounded-md border border-amber-400/60 bg-zinc-950/85 px-3 py-1 text-xs font-display font-bold tracking-wider text-amber-300 shadow-lg font-mono-tabular">
      DRIFT x{hud.driftCombo.multiplier} · {hud.driftCombo.points.toLocaleString()}
    </div>
  ) : hud.stuntBanner ? (
    <div className="rounded-md border border-emerald-400/60 bg-zinc-950/85 px-3 py-1 text-xs font-display font-bold tracking-wide text-emerald-300 shadow-lg">
      {hud.stuntBanner}
    </div>
  ) : null;

  const compassBar = (
    <div className="relative w-52 sm:w-64 h-6 rounded-md border border-white/10 bg-zinc-950/70 backdrop-blur-md overflow-hidden shadow-md">
      {/* Center Heading Marker */}
      <div className="absolute left-1/2 top-0 bottom-0 w-px bg-amber-400/80 -translate-x-1/2 z-10" />
      <div className="relative w-full h-full flex items-center justify-center">
        {CARDINAL_TICKS.map((t) => {
          let delta = t.deg - headingDeg;
          if (delta > 180) delta -= 360;
          if (delta < -180) delta += 360;
          if (Math.abs(delta) > 75) return null;
          const pct = 50 + (delta / 75) * 48;
          return (
            <span
              key={t.label}
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 font-mono-tabular select-none ${
                t.major ? 'text-[10px] font-bold text-white' : 'text-[9px] text-zinc-400'
              }`}
              style={{ left: `${pct}%` }}
            >
              {t.label}
            </span>
          );
        })}
      </div>
      <div className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] font-mono-tabular text-zinc-400 bg-zinc-950/85 px-1 rounded">
        {String(headingDeg).padStart(3, '0')}°
      </div>
    </div>
  );

  const radarCard = (compact: boolean) => (
    <div
      className={`pointer-events-auto rounded-lg border border-white/12 bg-zinc-950/82 backdrop-blur-md p-1.5 shadow-xl ${
        compact ? 'w-[136px]' : 'w-[196px]'
      }`}
    >
      <Minimap hud={hud} onOpenFullMap={onOpenMap} compact={compact} />

      {/* Integrated Slim 3-Segment Vital Bars (Health | Stamina | Hunger) */}
      <div className="mt-1.5 grid grid-cols-12 gap-1">
        <div className="col-span-6 h-1.5 rounded-sm bg-zinc-800/90 overflow-hidden" title={`Health ${healthPct}%`}>
          <div
            className={`h-full transition-all duration-150 ${healthPct < 30 ? 'bg-red-500' : 'bg-emerald-500'}`}
            style={{ width: `${healthPct}%` }}
          />
        </div>
        <div className="col-span-3 h-1.5 rounded-sm bg-zinc-800/90 overflow-hidden" title={`Stamina ${staminaPct}%`}>
          <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${staminaPct}%` }} />
        </div>
        <div className="col-span-3 h-1.5 rounded-sm bg-zinc-800/90 overflow-hidden" title={`Hunger ${hungerPct}%`}>
          <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${hungerPct}%` }} />
        </div>
      </div>

      {/* Quiet District & Clock Footer */}
      <div className="mt-1 px-0.5 flex items-center justify-between text-[9px] sm:text-[10px] text-zinc-400 font-mono-tabular">
        <span className="truncate font-sans text-zinc-200 font-medium">{hud.districtName}</span>
        <span className="shrink-0 ml-1">{hud.timeFormatted}</span>
      </div>
    </div>
  );

  const vehicleTelemetry = hud.inVehicle ? (
    hud.isAircraft ? (
      <div
        className={`rounded-lg border border-white/15 bg-zinc-950/82 backdrop-blur-md shadow-lg ${
          touchControlsEnabled ? 'px-2.5 py-1.5 w-[144px]' : 'w-full p-2.5 space-y-1.5'
        }`}
      >
        <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-sky-400 font-display font-semibold">
          <span className="flex items-center gap-1 truncate">
            <Plane className="w-3 h-3 shrink-0" />
            <span className="truncate">{hud.vehicleName}</span>
          </span>
          <span className="font-mono-tabular ml-1 shrink-0">{hud.gearDown ? 'DN' : 'UP'}</span>
        </div>
        <div className="flex items-baseline justify-between font-mono-tabular mt-0.5">
          <div>
            <span className="text-base sm:text-xl font-bold text-amber-400">{hud.airspeedKnots}</span>
            <span className="text-[9px] text-zinc-400 ml-0.5">KT</span>
          </div>
          <div>
            <span className="text-sm sm:text-base font-semibold text-sky-300">{hud.altitudeMeters}</span>
            <span className="text-[9px] text-zinc-400 ml-0.5">M</span>
          </div>
        </div>
        <div className="mt-1 h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
          <div
            className={`h-full ${hud.vehicleHealth < hud.vehicleMaxHealth * 0.4 ? 'bg-red-500' : 'bg-sky-400'}`}
            style={{ width: `${Math.round((hud.vehicleHealth / Math.max(1, hud.vehicleMaxHealth)) * 100)}%` }}
          />
        </div>
      </div>
    ) : (
      <div
        className={`rounded-lg border border-white/12 bg-zinc-950/82 backdrop-blur-md shadow-lg ${
          touchControlsEnabled ? 'px-2.5 py-1.5 w-[144px]' : 'w-full p-2.5 space-y-1.5'
        }`}
      >
        <div className="flex items-baseline justify-between font-mono-tabular">
          <span className="font-display text-lg sm:text-2xl font-bold text-white leading-none">
            {hud.vehicleSpeedKmh}
          </span>
          <span className="text-[10px] text-zinc-400">KM/H · {hud.vehicleGear}</span>
        </div>
        <div className="flex items-center justify-between text-[10px] text-zinc-300 mt-0.5">
          <span className="truncate">{hud.vehicleName}</span>
          {hud.vehicleHasNitro && (
            <span className="text-sky-400 font-mono-tabular flex items-center gap-0.5 shrink-0 ml-1">
              <Zap className="w-3 h-3" /> {hud.vehicleNitro}%
            </span>
          )}
        </div>
        <div className="mt-1 h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
          <div
            className={`h-full ${hud.vehicleHealth < hud.vehicleMaxHealth * 0.4 ? 'bg-red-500' : 'bg-amber-400'}`}
            style={{ width: `${Math.round((hud.vehicleHealth / Math.max(1, hud.vehicleMaxHealth)) * 100)}%` }}
          />
        </div>
        {!touchControlsEnabled && (
          <div className="text-[9px] text-zinc-400 flex items-center justify-between pt-0.5">
            <span>[E] Exit Vehicle</span>
            <span>[P] View</span>
          </div>
        )}
      </div>
    )
  ) : null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between ${
        touchControlsEnabled ? 'p-2.5 sm:p-3' : 'p-4'
      }`}
      style={{ paddingTop: 'max(0.65rem, env(safe-area-inset-top))' }}
    >
      {/* TOP ROW */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Compact Radar (Touch Mode) OR Single Brief Toast (Desktop Mode) */}
        {touchControlsEnabled ? (
          <div className="flex flex-col items-start gap-1.5 shrink-0">{radarCard(true)}</div>
        ) : (
          <div className="w-72 min-h-[28px]">
            {hud.notification && (
              <div
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium shadow-md leading-snug backdrop-blur-md ${
                  hud.notification.tone === 'success'
                    ? 'border-emerald-500/45 bg-zinc-950/85 text-emerald-300'
                    : hud.notification.tone === 'warning'
                    ? 'border-amber-500/45 bg-zinc-950/85 text-amber-300'
                    : 'border-white/12 bg-zinc-950/80 text-zinc-100'
                }`}
              >
                {hud.notification.text}
              </div>
            )}
          </div>
        )}

        {/* Top-Center: Cardinal Compass + Quick Action Strip (Touch) + Single Priority Banner */}
        <div className="flex flex-col items-center gap-1.5 min-w-0 flex-1">
          {!touchControlsEnabled && !hud.insideInterior && compassBar}

          {touchControlsEnabled && (
            <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/12 bg-zinc-950/82 p-1 shadow-lg backdrop-blur-md">
              <button
                type="button"
                onClick={onTogglePhone}
                aria-label="Open iPhone Duo"
                className={`min-w-[40px] min-h-[38px] px-2 rounded-lg flex items-center justify-center ${
                  phoneOpen
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900/90 active:bg-zinc-800 text-zinc-100'
                }`}
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCycleCamera}
                aria-label="Switch Camera"
                className="min-w-[40px] min-h-[38px] px-2 rounded-lg bg-zinc-900/90 active:bg-zinc-800 text-zinc-200 flex items-center justify-center"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenMap}
                aria-label="Open City Map"
                className="min-w-[40px] min-h-[38px] px-2 rounded-lg bg-zinc-900/90 active:bg-zinc-800 text-zinc-200 flex items-center justify-center"
              >
                <MapIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenInventory}
                aria-label="Open Inventory"
                className="min-w-[40px] min-h-[38px] px-2 rounded-lg bg-zinc-900/90 active:bg-zinc-800 text-zinc-200 flex items-center justify-center"
              >
                <Briefcase className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenPause}
                aria-label="Main Menu"
                className="min-w-[40px] min-h-[38px] px-2 rounded-lg bg-zinc-900/90 active:bg-zinc-800 text-zinc-100 flex items-center justify-center"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          )}

          {topPriorityBanner}

          {touchControlsEnabled && !topPriorityBanner && hud.notification && (
            <div
              className={`max-w-[260px] sm:max-w-xs rounded-md border px-2.5 py-1 text-[11px] font-medium shadow-md leading-snug text-center backdrop-blur-md ${
                hud.notification.tone === 'success'
                  ? 'border-emerald-500/45 bg-zinc-950/85 text-emerald-300'
                  : hud.notification.tone === 'warning'
                  ? 'border-amber-500/45 bg-zinc-950/85 text-amber-300'
                  : 'border-white/12 bg-zinc-950/82 text-zinc-100'
              }`}
            >
              {hud.notification.text}
            </div>
          )}
        </div>

        {/* Top-Right: Minimal Money, Weapon, Compact Mission, and Mobile Speedometer */}
        <div
          className={`flex flex-col items-end gap-1.5 text-right shrink-0 ${
            touchControlsEnabled ? 'max-w-[152px]' : 'max-w-[260px]'
          }`}
        >
          <div className="rounded-lg bg-zinc-950/78 backdrop-blur-md border border-white/10 px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-md">
            <div className="font-mono-tabular text-sm sm:text-lg font-bold text-emerald-400 leading-tight">
              ${hud.wallet.toLocaleString()}
            </div>
            <div className="font-mono-tabular text-[10px] sm:text-[11px] text-zinc-400 leading-tight mt-0.5">
              Bank ${hud.bankBalance.toLocaleString()}
              {hud.dirtyLoot > 0 && (
                <span className="text-amber-400"> · Loot ${hud.dirtyLoot.toLocaleString()}</span>
              )}
            </div>
            {!hud.inVehicle && hud.equippedWeapon !== 'unarmed' && (
              <div className="mt-1 pt-1 border-t border-white/10 flex items-center justify-end gap-1.5 text-[10px] sm:text-[11px] font-mono-tabular">
                <span className="text-zinc-300 font-medium truncate">{hud.weaponName}</span>
                <span className="text-amber-400 shrink-0">
                  {hud.reloading ? 'Reloading' : `${hud.ammoInMag}/${hud.ammoReserve}`}
                </span>
              </div>
            )}
          </div>

          {touchControlsEnabled && vehicleTelemetry}

          {hud.activeMission && (
            <div className="rounded-lg bg-zinc-950/78 backdrop-blur-md border border-amber-500/35 px-2.5 py-1 text-[10px] sm:text-[11px] shadow-md max-w-full">
              <div className="text-amber-300 font-medium truncate">{hud.activeMission.objectiveLabel}</div>
              <div className="text-zinc-400 font-mono-tabular mt-0.5">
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
            <div className="rounded-lg bg-zinc-950/78 backdrop-blur-md border border-sky-400/35 px-2.5 py-1 text-[10px] sm:text-[11px] text-sky-300 font-mono-tabular truncate max-w-full">
              {hud.customWaypoint.label} ·{' '}
              {Math.round(Math.hypot(hud.playerX - hud.customWaypoint.x, hud.playerZ - hud.customWaypoint.z))}m
            </div>
          )}
        </div>
      </div>

      {/* SUBTLE CENTER CROSSHAIR (minimal dot in FPV on foot; precision reticle when aiming/armed) */}
      {!hud.inVehicle && !phoneOpen && (hud.cameraMode === 'fpv' || hud.isAiming || hud.equippedWeapon !== 'unarmed') && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative w-5 h-5 flex items-center justify-center">
            <div
              className={`rounded-full transition-all ${
                hud.isAiming
                  ? 'w-1.5 h-1.5 bg-white shadow'
                  : hud.equippedWeapon !== 'unarmed'
                  ? 'w-1.5 h-1.5 bg-white/85 shadow'
                  : 'w-1 h-1 bg-white/55 ring-1 ring-black/40'
              }`}
            />
            {hud.isAiming && (
              <>
                <div className="absolute top-0 w-0.5 h-1.5 bg-amber-400" />
                <div className="absolute bottom-0 w-0.5 h-1.5 bg-amber-400" />
                <div className="absolute left-0 h-0.5 w-1.5 bg-amber-400" />
                <div className="absolute right-0 h-0.5 w-1.5 bg-amber-400" />
              </>
            )}
          </div>
        </div>
      )}

      {/* BOTTOM ROW: Desktop Minimal Corner HUD */}
      {!touchControlsEnabled && (
        <div className="flex items-end justify-between gap-4">
          {radarCard(false)}

          {/* Bottom-Center: Context Prompt + Foldable iPhone Duo Trigger */}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5">
            {emoteBarOpen && !hud.inVehicle && (
              <div className="rounded-lg border border-white/15 bg-zinc-950/90 backdrop-blur-md p-1.5 flex flex-wrap items-center justify-center gap-1 shadow-xl">
                {EMOTE_CATALOG.map((em) => {
                  const active = hud.activeEmote === em.id;
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => onTriggerEmote(em.id)}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                        active
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700'
                      }`}
                    >
                      {em.label}
                    </button>
                  );
                })}
                {hud.activeEmote !== 'none' && (
                  <button
                    type="button"
                    onClick={() => onTriggerEmote('none')}
                    className="px-2 py-1 rounded text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-rose-300"
                  >
                    Stop
                  </button>
                )}
              </div>
            )}

            {hud.prompt && (
              <div className="rounded-lg border border-white/20 bg-zinc-950/88 backdrop-blur-md px-3.5 py-1.5 shadow-xl flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onInteract}
                  className="flex items-center gap-2 hover:brightness-110"
                >
                  <kbd className="px-1.5 py-0.5 text-[11px] font-mono-tabular font-bold bg-white text-zinc-950 rounded">
                    {hud.prompt.key}
                  </kbd>
                  <span className="text-xs font-medium text-zinc-100">{hud.prompt.label}</span>
                </button>
                {hud.prompt.secondaryKey && hud.prompt.secondaryLabel && (
                  <>
                    <span className="h-3.5 w-px bg-zinc-700" />
                    <button
                      type="button"
                      onClick={onSecondaryAction}
                      className="flex items-center gap-2 hover:brightness-110"
                    >
                      <kbd className="px-1.5 py-0.5 text-[11px] font-mono-tabular font-bold bg-rose-500 text-white rounded">
                        {hud.prompt.secondaryKey}
                      </kbd>
                      <span className="text-xs font-medium text-rose-300">{hud.prompt.secondaryLabel}</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {!zenMode && (
              <div className="rounded-lg border border-white/12 bg-zinc-950/88 backdrop-blur-md px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-1.5 text-xs text-zinc-300 shadow-lg">
                <button
                  type="button"
                  onClick={onCycleRadio}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/80 whitespace-nowrap"
                >
                  <Radio className="w-3.5 h-3.5 text-amber-400" />
                  <span className="max-w-[90px] truncate">{hud.radioStationName}</span>
                </button>
                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/80 whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5 text-zinc-300" />
                  <span>{cameraLabel} [P]</span>
                </button>
                {!hud.inVehicle && (
                  <button
                    type="button"
                    onClick={onToggleEmotes}
                    className={`flex items-center gap-1 px-2 py-1 rounded border whitespace-nowrap ${
                      emoteBarOpen
                        ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold'
                        : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border-zinc-700/80'
                    }`}
                  >
                    <Smile className="w-3.5 h-3.5" />
                    <span>Emotes [G]</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/80 whitespace-nowrap"
                >
                  <MapIcon className="w-3.5 h-3.5 text-sky-400" />
                  <span>Full Map</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenInventory}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/80 whitespace-nowrap"
                >
                  <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                  <span>Gear</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenPause}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/80 whitespace-nowrap"
                >
                  <Pause className="w-3.5 h-3.5 text-zinc-300" />
                  <span>Menu [ESC]</span>
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePhone}
                title="Open Foldable iPhone Duo [Tab / M]"
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[10px] font-medium transition-colors backdrop-blur-md ${
                  phoneOpen
                    ? 'border-white/50 bg-white text-zinc-950 font-semibold'
                    : 'border-white/15 bg-zinc-950/75 text-zinc-200 hover:text-white hover:border-white/30'
                }`}
              >
                <Smartphone className="w-3 h-3" />
                <span>iPhone Duo [Tab / M]</span>
              </button>
              <button
                type="button"
                onClick={onToggleZen}
                title="Toggle Quick Bar [H]"
                className="flex items-center gap-1 rounded-md border border-white/10 bg-zinc-950/70 px-2.5 py-0.5 text-[10px] text-zinc-400 hover:text-zinc-100 transition-colors backdrop-blur-md"
              >
                {zenMode ? (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>Tools [H]</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>Hide [H]</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="w-[196px] flex justify-end">{vehicleTelemetry}</div>
        </div>
      )}
    </div>
  );
}
