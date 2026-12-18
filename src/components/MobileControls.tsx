import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Flame,
  Gauge,
  Hand,
  LogOut,
  Navigation,
  PlaneLanding,
  Radio,
  RefreshCw,
  RotateCw,
  Shield,
  SlidersHorizontal,
  Volume2,
  Zap,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { HUDSnapshot } from '../game/types';

interface MobileControlsProps {
  hud: HUDSnapshot;
  engine: GameEngine;
}

interface TouchHoldButtonProps {
  label?: string;
  sublabel?: string;
  onPressChange: (pressed: boolean) => void;
  className?: string;
  activeClassName?: string;
  children?: React.ReactNode;
  ariaLabel: string;
}

function TouchHoldButton({
  label,
  sublabel,
  onPressChange,
  className = '',
  activeClassName = 'scale-95 brightness-125',
  children,
  ariaLabel,
}: TouchHoldButtonProps) {
  const [pressed, setPressed] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const onPressChangeRef = useRef(onPressChange);
  onPressChangeRef.current = onPressChange;

  useEffect(() => {
    return () => {
      if (pointerIdRef.current !== null) {
        pointerIdRef.current = null;
        onPressChangeRef.current(false);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    setPressed(true);
    onPressChangeRef.current(true);
  };

  const release = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setPressed(false);
    onPressChangeRef.current(false);
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-none select-none min-w-[44px] min-h-[44px] flex flex-col items-center justify-center transition-transform duration-75 ${className} ${
        pressed ? activeClassName : ''
      }`}
    >
      {children}
      {label && (
        <span className="font-gta text-[11px] tracking-wider leading-none mt-0.5">{label}</span>
      )}
      {sublabel && <span className="text-[8px] opacity-80 leading-none mt-0.5">{sublabel}</span>}
    </button>
  );
}

interface TouchTapButtonProps {
  label?: string;
  onTap: () => void;
  className?: string;
  children?: React.ReactNode;
  ariaLabel: string;
}

function TouchTapButton({ label, onTap, className = '', children, ariaLabel }: TouchTapButtonProps) {
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onTap();
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-none select-none min-w-[44px] min-h-[44px] flex flex-col items-center justify-center active:scale-95 transition-transform duration-75 ${className}`}
    >
      {children}
      {label && (
        <span className="font-gta text-[11px] tracking-wider leading-none mt-0.5">{label}</span>
      )}
    </button>
  );
}

interface VirtualJoystickProps {
  onVectorChange: (x: number, y: number, sprinting: boolean) => void;
  mode?: 'move' | 'steer';
}

function VirtualJoystick({ onVectorChange, mode = 'move' }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false, sprint: false });
  const onVectorRef = useRef(onVectorChange);
  onVectorRef.current = onVectorChange;

  const maxRadius = 40;

  useEffect(() => {
    return () => {
      onVectorRef.current(0, 0, false);
    };
  }, []);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = mode === 'steer' ? 0 : clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const nx = dx / maxRadius;
    const ny = dy / maxRadius;
    const mag = Math.min(1, dist / maxRadius);
    const sprinting = mode === 'move' && mag > 0.78 && ny < -0.25;
    setKnob({ x: dx, y: dy, active: true, sprint: sprinting });
    onVectorRef.current(nx, ny, sprinting);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    pointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setKnob({ x: 0, y: 0, active: false, sprint: false });
    onVectorRef.current(0, 0, false);
  };

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label={mode === 'steer' ? 'Steering Joystick' : 'Movement Joystick'}
      aria-valuenow={Math.round(Math.hypot(knob.x, knob.y))}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-none select-none relative w-[112px] h-[112px] sm:w-[126px] sm:h-[126px] rounded-full border-2 flex items-center justify-center transition-colors shadow-xl ${
        knob.sprint
          ? 'bg-zinc-950/86 border-amber-400/85'
          : knob.active
          ? 'bg-zinc-950/86 border-zinc-300/85'
          : 'bg-zinc-950/76 border-zinc-500/70'
      }`}
    >
      {mode === 'move' && (
        <>
          <ChevronUp className="absolute top-1.5 w-3.5 h-3.5 text-zinc-400/75 pointer-events-none" />
          <ChevronDown className="absolute bottom-1.5 w-3.5 h-3.5 text-zinc-400/75 pointer-events-none" />
        </>
      )}
      <ArrowLeft className="absolute left-2 w-3.5 h-3.5 text-zinc-400/70 pointer-events-none" />
      <ArrowRight className="absolute right-2 w-3.5 h-3.5 text-zinc-400/70 pointer-events-none" />

      <div className="w-11 h-11 rounded-full border border-zinc-700/70 pointer-events-none" />

      <div
        className={`absolute w-[48px] h-[48px] rounded-full border-2 shadow-lg pointer-events-none flex items-center justify-center ${
          knob.sprint
            ? 'bg-amber-400 border-amber-200 text-zinc-950'
            : knob.active
            ? 'bg-white border-white text-zinc-950'
            : 'bg-zinc-200/85 border-zinc-300 text-zinc-950'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      >
        {knob.sprint && <Zap className="w-4 h-4 fill-current" />}
      </div>
    </div>
  );
}

export function MobileControls({ hud, engine }: MobileControlsProps) {
  const [driveSteerMode, setDriveSteerMode] = useState<'buttons' | 'stick'>('buttons');
  const isDriving = hud.inVehicle && !hud.isAircraft;
  const isFlying = hud.inVehicle && hud.isAircraft;
  const isArmedAircraft = isFlying && (hud.aircraftKind === 'jet' || hud.aircraftKind === 'heli');
  const showFirearmControls = !hud.inVehicle && !hud.insideInterior;

  // Clear directional/action inputs whenever switching between On-Foot / Driving / Flying / Steer mode
  useEffect(() => {
    engine.setTouchInput({
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      jump: false,
      crouch: false,
      fire: false,
    });
  }, [hud.inVehicle, hud.isAircraft, hud.ridingDrake, hud.ridingDino, hud.ridingGodzilla, driveSteerMode, engine]);

  const handleJoystick = (nx: number, ny: number, sprinting: boolean) => {
    const deadzone = 0.2;
    engine.setTouchInput({
      forward: ny < -deadzone,
      backward: ny > deadzone,
      left: nx < -deadzone,
      right: nx > deadzone,
      sprint: sprinting,
    });
  };

  const handleDriveStick = (nx: number) => {
    const deadzone = 0.2;
    engine.setTouchInput({
      left: nx < -deadzone,
      right: nx > deadzone,
    });
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* LEFT THUMB ZONE */}
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        {/* Contextual Vehicle / King Kong / Godzilla / Rock Drake / Fjordur Dino Utility Row */}
        {(hud.inVehicle || hud.ridingKong || hud.ridingGodzilla || hud.ridingDrake || hud.ridingDino) && (
          <div className="flex items-center gap-1.5 flex-wrap max-w-[46vw]">
            <TouchTapButton
              ariaLabel={
                hud.ridingGodzilla
                  ? 'Dismount Godzilla'
                  : hud.ridingDino
                  ? 'Dismount Dinosaur'
                  : hud.ridingDrake
                  ? 'Dismount Rock Drake'
                  : hud.ridingKong
                  ? 'Dismount King Kong'
                  : 'Exit Vehicle'
              }
              label={hud.ridingGodzilla || hud.ridingDino || hud.ridingDrake || hud.ridingKong ? 'GET OFF' : 'EXIT'}
              onTap={() =>
                hud.ridingGodzilla
                  ? engine.mountOrDismountGodzilla()
                  : hud.ridingDino
                  ? engine.mountOrDismountDino()
                  : hud.ridingDrake
                  ? engine.mountOrDismountDrake()
                  : hud.ridingKong
                  ? engine.mountOrDismountKong()
                  : engine.triggerExitVehicle()
              }
              className="w-[52px] h-[46px] rounded-xl border border-rose-500/80 bg-zinc-950/90 text-rose-300 shadow-lg"
            >
              <LogOut className="w-4 h-4" />
            </TouchTapButton>
            {isDriving && (
              <>
                <TouchTapButton
                  ariaLabel="Honk Horn"
                  label="HORN"
                  onTap={() => engine.triggerHorn()}
                  className="w-[46px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/88 text-zinc-200 shadow-lg"
                >
                  <Volume2 className="w-4 h-4" />
                </TouchTapButton>
                <TouchTapButton
                  ariaLabel="Cycle Radio Station"
                  label="RADIO"
                  onTap={() => engine.cycleRadioStation()}
                  className="w-[46px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/88 text-zinc-200 shadow-lg"
                >
                  <Radio className="w-4 h-4 text-amber-300" />
                </TouchTapButton>
                <TouchTapButton
                  ariaLabel="Switch Steering Mode"
                  label={driveSteerMode === 'buttons' ? 'STICK' : 'PADS'}
                  onTap={() => setDriveSteerMode((m) => (m === 'buttons' ? 'stick' : 'buttons'))}
                  className="w-[46px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/88 text-sky-300 shadow-lg"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </TouchTapButton>
                {(hud.customWaypoint || hud.chauffeurActive) && (
                  <TouchTapButton
                    ariaLabel="Toggle Hyper-Driver Autopilot"
                    label={hud.chauffeurActive ? 'STOP AI' : 'AUTO'}
                    onTap={() => engine.triggerHyperDriverToWaypoint()}
                    className={`w-[52px] h-[46px] rounded-xl border shadow-lg ${
                      hud.chauffeurActive
                        ? 'border-amber-300 bg-amber-400 text-zinc-950'
                        : 'border-cyan-400/80 bg-cyan-950/90 text-cyan-200'
                    }`}
                  >
                    <Navigation className="w-4 h-4" />
                  </TouchTapButton>
                )}
              </>
            )}
            {isFlying && (
              <TouchTapButton
                ariaLabel="Toggle Landing Gear"
                label={hud.gearDown ? 'GEAR DN' : 'GEAR UP'}
                onTap={() => engine.toggleLandingGear()}
                className={`px-2.5 h-[46px] rounded-xl border shadow-lg ${
                  hud.gearDown
                    ? 'border-sky-400/80 bg-sky-950/90 text-sky-200'
                    : 'border-zinc-600/80 bg-zinc-950/88 text-zinc-200'
                }`}
              >
                <PlaneLanding className="w-4 h-4" />
              </TouchTapButton>
            )}
          </div>
        )}

        {/* On-Foot Virtual Analog Joystick */}
        {!hud.inVehicle && <VirtualJoystick onVectorChange={handleJoystick} mode="move" />}

        {/* Ground Vehicle Steering (Buttons OR Analog Stick) */}
        {isDriving &&
          (driveSteerMode === 'buttons' ? (
            <div className="flex items-center gap-2">
              <TouchHoldButton
                ariaLabel="Steer Left"
                onPressChange={(p) => engine.setTouchInput({ left: p })}
                className="w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-2xl border border-zinc-500/80 bg-zinc-950/88 text-zinc-100 shadow-lg"
                activeClassName="scale-95 bg-amber-400 text-zinc-950 border-amber-200"
              >
                <ArrowLeft className="w-7 h-7" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Steer Right"
                onPressChange={(p) => engine.setTouchInput({ right: p })}
                className="w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-2xl border border-zinc-500/80 bg-zinc-950/88 text-zinc-100 shadow-lg"
                activeClassName="scale-95 bg-amber-400 text-zinc-950 border-amber-200"
              >
                <ArrowRight className="w-7 h-7" />
              </TouchHoldButton>
            </div>
          ) : (
            <VirtualJoystick onVectorChange={(nx) => handleDriveStick(nx)} mode="steer" />
          ))}

        {/* Aircraft Bank + Throttle Cluster */}
        {isFlying && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <TouchHoldButton
                ariaLabel="Throttle Up"
                label="THR +"
                onPressChange={(p) => engine.setTouchInput({ forward: p })}
                className="w-[54px] h-[46px] rounded-xl border border-emerald-500/75 bg-emerald-950/90 text-emerald-200 shadow-lg"
                activeClassName="scale-95 bg-emerald-400 text-zinc-950"
              >
                <ChevronUp className="w-4 h-4" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Throttle Down"
                label="THR -"
                onPressChange={(p) => engine.setTouchInput({ backward: p })}
                className="w-[54px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/88 text-zinc-200 shadow-lg"
                activeClassName="scale-95 bg-zinc-200 text-zinc-950"
              >
                <ChevronDown className="w-4 h-4" />
              </TouchHoldButton>
            </div>
            <div className="flex items-center gap-1.5">
              <TouchHoldButton
                ariaLabel="Bank Left"
                onPressChange={(p) => engine.setTouchInput({ left: p })}
                className="w-[56px] h-[56px] rounded-2xl border border-sky-500/75 bg-zinc-950/88 text-sky-200 shadow-lg"
                activeClassName="scale-95 bg-sky-400 text-zinc-950"
              >
                <ArrowLeft className="w-6 h-6" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Bank Right"
                onPressChange={(p) => engine.setTouchInput({ right: p })}
                className="w-[56px] h-[56px] rounded-2xl border border-sky-500/75 bg-zinc-950/88 text-sky-200 shadow-lg"
                activeClassName="scale-95 bg-sky-400 text-zinc-950"
              >
                <ArrowRight className="w-6 h-6" />
              </TouchHoldButton>
            </div>
          </div>
        )}
      </div>

      {/* CENTER-BOTTOM CONTEXTUAL INTERACTION BUTTONS (Enter Car, Hospital, Shop, Rob, Trunk) */}
      {hud.prompt && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 mb-1 max-w-[44vw]">
          <TouchTapButton
            ariaLabel={hud.prompt.label}
            onTap={() => engine.triggerInteract()}
            className="min-h-[46px] px-3.5 py-2 rounded-xl border-2 border-amber-300 bg-amber-400 text-zinc-950 shadow-2xl"
          >
            <span className="font-gta text-sm tracking-wider whitespace-nowrap max-w-[165px] truncate">
              {hud.prompt.label}
            </span>
          </TouchTapButton>
          {hud.prompt.secondaryKey && hud.prompt.secondaryLabel && (
            <TouchTapButton
              ariaLabel={hud.prompt.secondaryLabel}
              onTap={() => engine.triggerSecondaryAction()}
              className="min-h-[46px] px-3 py-2 rounded-xl border border-rose-400 bg-rose-600 text-white shadow-xl"
            >
              <span className="font-gta text-xs tracking-wider whitespace-nowrap">
                {hud.prompt.secondaryLabel}
              </span>
            </TouchTapButton>
          )}
        </div>
      )}

      {/* RIGHT THUMB ZONE */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* RIDING ROCK DRAKE CONTROLS */}
        {!hud.inVehicle && hud.ridingDrake && (
          <div className="flex items-end gap-2">
            <TouchTapButton
              ariaLabel={hud.drakeState === 'CLIMBING' ? 'Detach from Wall' : 'Latch Wall Climb'}
              label={hud.drakeState === 'CLIMBING' ? 'DETACH' : 'CLIMB'}
              onTap={() => engine.triggerDrakeClimbToggle()}
              className={`w-[58px] h-[58px] rounded-2xl border-2 shadow-xl ${
                hud.drakeState === 'CLIMBING'
                  ? 'border-emerald-300 bg-emerald-400 text-zinc-950'
                  : 'border-emerald-400/80 bg-zinc-950/90 text-emerald-300'
              }`}
            >
              <Hand className="w-5 h-5" />
            </TouchTapButton>
            <TouchHoldButton
              ariaLabel="Rock Drake Jump or Glide"
              label={
                hud.drakeState === 'GLIDING'
                  ? 'DROP'
                  : hud.drakeState === 'CLIMBING'
                  ? 'LAUNCH'
                  : 'GLIDE'
              }
              onPressChange={(p) => engine.setTouchInput({ jump: p })}
              className="w-[62px] h-[62px] rounded-2xl border-2 border-sky-400/85 bg-sky-950/90 text-sky-200 shadow-xl"
              activeClassName="scale-95 bg-sky-400 text-zinc-950"
            >
              <ArrowUp className="w-6 h-6" />
            </TouchHoldButton>
            <TouchTapButton
              ariaLabel="Rock Drake Target Dash"
              label="DASH"
              onTap={() => engine.triggerDrakeDash()}
              className={`w-[68px] h-[68px] rounded-full border-2 shadow-xl ${
                hud.drakeDashTarget?.valid && hud.drakeDashTarget.hasStamina
                  ? 'border-cyan-200 bg-cyan-400 text-zinc-950'
                  : 'border-zinc-500/80 bg-zinc-950/90 text-cyan-300'
              }`}
            >
              <Crosshair className="w-6 h-6" />
            </TouchTapButton>
          </div>
        )}

        {/* RIDING KING KONG CONTROLS */}
        {!hud.inVehicle && !hud.ridingDrake && hud.ridingKong && (
          <div className="flex items-end gap-2">
            <TouchHoldButton
              ariaLabel="Kong Mega Leap"
              label="LEAP"
              onPressChange={(p) => engine.setTouchInput({ jump: p })}
              className="w-[62px] h-[62px] rounded-2xl border-2 border-sky-400/85 bg-sky-950/90 text-sky-200 shadow-xl"
              activeClassName="scale-95 bg-sky-400 text-zinc-950"
            >
              <ArrowUp className="w-6 h-6" />
            </TouchHoldButton>
            <TouchTapButton
              ariaLabel="King Kong Ground Smash"
              label="SMASH"
              onTap={() => engine.triggerKongSmash()}
              className="w-[70px] h-[70px] rounded-full border-2 border-amber-300 bg-amber-400 text-zinc-950 shadow-xl"
            >
              <Flame className="w-6 h-6 fill-current" />
            </TouchTapButton>
          </div>
        )}

        {/* RIDING GODZILLA CONTROLS */}
        {!hud.inVehicle && !hud.ridingDrake && !hud.ridingKong && hud.ridingGodzilla && (
          <div className="flex items-end gap-2">
            <TouchTapButton
              ariaLabel="Godzilla Nuclear Pulse"
              label="PULSE"
              onTap={() => engine.triggerGodzillaPulse()}
              className="w-[58px] h-[58px] rounded-2xl border-2 border-fuchsia-400/85 bg-fuchsia-950/90 text-fuchsia-200 shadow-xl"
            >
              <Zap className="w-5 h-5" />
            </TouchTapButton>
            <TouchHoldButton
              ariaLabel="Godzilla Titan Leap"
              label="LEAP"
              onPressChange={(p) => engine.setTouchInput({ jump: p })}
              className="w-[60px] h-[60px] rounded-2xl border-2 border-sky-400/85 bg-sky-950/90 text-sky-200 shadow-xl"
              activeClassName="scale-95 bg-sky-400 text-zinc-950"
            >
              <ArrowUp className="w-6 h-6" />
            </TouchHoldButton>
            <TouchTapButton
              ariaLabel="Godzilla Atomic Breath"
              label="ATOMIC"
              onTap={() => engine.triggerGodzillaBreath()}
              className="w-[70px] h-[70px] rounded-full border-2 border-cyan-300 bg-cyan-400 text-zinc-950 shadow-xl"
            >
              <Flame className="w-6 h-6 fill-current" />
            </TouchTapButton>
          </div>
        )}

        {/* RIDING FJORDUR DINOSAUR CONTROLS */}
        {!hud.inVehicle && !hud.ridingDrake && !hud.ridingKong && !hud.ridingGodzilla && hud.ridingDino && hud.dinoHud && (() => {
          const dino = hud.dinoHud;
          const abPrimary = dino.abilities[0];
          const abSecondary = dino.abilities[1];
          const abSpecial = dino.abilities[2];
          const abUlt = dino.abilities[3];
          const hasVerticalControl =
            dino.category === 'flyer' ||
            dino.category === 'aquatic' ||
            dino.species === 'managarmr' ||
            dino.species === 'griffin' ||
            dino.species === 'desmodus' ||
            dino.species === 'rock_drake';
          return (
            <>
              <div className="flex items-center justify-end gap-1.5 flex-wrap max-w-[56vw]">
                {abSecondary && (
                  <TouchTapButton
                    ariaLabel={abSecondary.label}
                    label={abSecondary.cooldown > 0 ? `${abSecondary.cooldown.toFixed(0)}s` : abSecondary.label.slice(0, 7)}
                    onTap={() => engine.triggerDinoSecondary()}
                    className={`min-w-[54px] h-[48px] px-1.5 rounded-xl border shadow-lg ${
                      abSecondary.active
                        ? 'border-cyan-200 bg-cyan-400 text-zinc-950'
                        : 'border-cyan-400/80 bg-zinc-950/90 text-cyan-200'
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                  </TouchTapButton>
                )}
                {abSpecial && (
                  <TouchTapButton
                    ariaLabel={abSpecial.label}
                    label={abSpecial.cooldown > 0 ? `${abSpecial.cooldown.toFixed(0)}s` : abSpecial.label.slice(0, 7)}
                    onTap={() => engine.triggerDinoSpecial()}
                    className={`min-w-[54px] h-[48px] px-1.5 rounded-xl border shadow-lg ${
                      abSpecial.active
                        ? 'border-emerald-200 bg-emerald-400 text-zinc-950'
                        : 'border-emerald-400/80 bg-zinc-950/90 text-emerald-200'
                    }`}
                  >
                    <Eye className="w-4 h-4" />
                  </TouchTapButton>
                )}
                {abUlt && (
                  <TouchTapButton
                    ariaLabel={abUlt.label}
                    label={abUlt.cooldown > 0 ? `${abUlt.cooldown.toFixed(0)}s` : abUlt.label.slice(0, 7)}
                    onTap={() => engine.triggerDinoUlt()}
                    className={`min-w-[54px] h-[48px] px-1.5 rounded-xl border shadow-lg ${
                      abUlt.active
                        ? 'border-fuchsia-200 bg-fuchsia-400 text-zinc-950'
                        : 'border-fuchsia-400/80 bg-zinc-950/90 text-fuchsia-200'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                  </TouchTapButton>
                )}
              </div>

              <div className="flex items-end gap-2">
                {hasVerticalControl && (
                  <TouchHoldButton
                    ariaLabel="Dive or Descend"
                    label={dino.isUnderwater ? 'DIVE' : 'DOWN'}
                    onPressChange={(p) => engine.setTouchInput({ crouch: p })}
                    className="w-[54px] h-[54px] rounded-2xl border border-zinc-500/85 bg-zinc-950/90 text-zinc-200 shadow-lg"
                    activeClassName="scale-95 bg-zinc-200 text-zinc-950"
                  >
                    <ArrowDown className="w-5 h-5" />
                  </TouchHoldButton>
                )}
                <TouchHoldButton
                  ariaLabel="Jump Ascend or Fly"
                  label={
                    dino.isUnderwater
                      ? 'RISE'
                      : dino.mode === 'FLYING' || dino.mode === 'GLIDING'
                      ? 'UP'
                      : 'JUMP'
                  }
                  onPressChange={(p) => engine.setTouchInput({ jump: p })}
                  className="w-[58px] h-[58px] rounded-2xl border-2 border-sky-400/85 bg-sky-950/90 text-sky-200 shadow-xl"
                  activeClassName="scale-95 bg-sky-400 text-zinc-950"
                >
                  <ArrowUp className="w-6 h-6" />
                </TouchHoldButton>
                <TouchTapButton
                  ariaLabel={abPrimary ? abPrimary.label : 'Primary Dino Attack'}
                  label={abPrimary ? abPrimary.label.slice(0, 6) : 'ATTACK'}
                  onTap={() => engine.triggerDinoPrimary()}
                  className="w-[68px] h-[68px] rounded-full border-2 border-amber-300 bg-amber-400 text-zinc-950 shadow-xl"
                >
                  <Flame className="w-6 h-6 fill-current" />
                </TouchTapButton>
              </div>
            </>
          );
        })()}

        {/* ON-FOOT CONTROLS */}
        {!hud.inVehicle && !hud.ridingKong && !hud.ridingGodzilla && !hud.ridingDrake && !hud.ridingDino && (
          <>
            {/* AVENGERS SUIT MOVIE-POWER TOUCH CONTROLS */}
            {hud.activeSuit !== 'none' && hud.suitPowers && (
              <div className="flex items-center justify-end gap-1.5 flex-wrap max-w-[56vw]">
                <TouchTapButton
                  ariaLabel="Avengers Primary Power"
                  label={hud.suitPowers.primaryCd > 0 ? `${hud.suitPowers.primaryCd}s` : 'PWR 1'}
                  onTap={() => engine.triggerSuitPower('primary')}
                  className="min-w-[54px] h-[48px] px-2 rounded-xl border-2 border-amber-300 bg-amber-400 text-zinc-950 shadow-lg"
                >
                  <Zap className="w-4 h-4" />
                </TouchTapButton>
                <TouchTapButton
                  ariaLabel="Avengers Signature Power"
                  label={hud.suitPowers.signatureCd > 0 ? `${hud.suitPowers.signatureCd}s` : 'PWR 2'}
                  onTap={() => engine.triggerSuitPower('signature')}
                  className="min-w-[54px] h-[48px] px-2 rounded-xl border-2 border-cyan-400 bg-cyan-950/90 text-cyan-200 shadow-lg"
                >
                  <Flame className="w-4 h-4" />
                </TouchTapButton>
                <TouchTapButton
                  ariaLabel="Avengers Ultimate Power"
                  label={hud.suitPowers.ultimateCd > 0 ? `${hud.suitPowers.ultimateCd}s` : 'ULT'}
                  onTap={() => engine.triggerSuitPower('ultimate')}
                  className="min-w-[54px] h-[48px] px-2 rounded-xl border-2 border-fuchsia-400 bg-fuchsia-950/90 text-fuchsia-200 shadow-lg"
                >
                  <Crosshair className="w-4 h-4" />
                </TouchTapButton>
                <TouchTapButton
                  ariaLabel="Toggle Suit Flight"
                  label={hud.suitPowers.isFlying ? 'LAND' : hud.suitPowers.canFly ? 'FLY' : 'LEAP'}
                  onTap={() => engine.toggleSuitFlight()}
                  className={`min-w-[54px] h-[48px] px-2 rounded-xl border-2 shadow-lg ${
                    hud.suitPowers.isFlying
                      ? 'border-sky-200 bg-sky-400 text-zinc-950'
                      : 'border-sky-400/80 bg-zinc-950/90 text-sky-200'
                  }`}
                >
                  <ArrowUp className="w-4 h-4" />
                </TouchTapButton>
              </div>
            )}

            {/* Top Action Row: Web-Swing/Zip (Spider-Man/Outdoors), Focus, Weapon, Reload, Roll */}
            <div className="flex items-center justify-end gap-1.5 flex-wrap max-w-[52vw]">
              {!hud.insideInterior && hud.protagonist === 'spiderman' && (
                <>
                  <TouchHoldButton
                    ariaLabel="Spider-Man Web Swing"
                    label="SWING"
                    onPressChange={(p) => engine.setTouchInput({ webSwing: p })}
                    className="w-[50px] h-[46px] rounded-xl border border-red-400/85 bg-red-950/92 text-red-100 shadow-lg"
                    activeClassName="scale-95 bg-red-500 text-white border-white"
                  >
                    <Zap className="w-4 h-4" />
                  </TouchHoldButton>
                  <TouchTapButton
                    ariaLabel="Spider-Man Web Zip"
                    label="ZIP"
                    onTap={() => engine.triggerWebZipAction()}
                    className="w-[46px] h-[46px] rounded-xl border border-sky-400/85 bg-zinc-950/90 text-sky-200 shadow-lg"
                  >
                    <Crosshair className="w-4 h-4" />
                  </TouchTapButton>
                </>
              )}
              <TouchTapButton
                ariaLabel="Toggle Focus Slow-Mo"
                label="FOCUS"
                onTap={() => engine.toggleFocus()}
                className={`w-[46px] h-[46px] rounded-xl border shadow-lg ${
                  hud.focusActive
                    ? 'border-cyan-300 bg-cyan-400 text-zinc-950'
                    : 'border-zinc-600/80 bg-zinc-950/90 text-cyan-300'
                }`}
              >
                <Eye className="w-4 h-4" />
              </TouchTapButton>
              {showFirearmControls && (
                <TouchTapButton
                  ariaLabel="Switch Weapon"
                  label="WEP"
                  onTap={() => engine.cycleWeapon(1)}
                  className="w-[46px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/90 text-zinc-100 shadow-lg"
                >
                  <RefreshCw className="w-4 h-4 text-amber-400" />
                </TouchTapButton>
              )}
              {showFirearmControls && hud.equippedWeapon !== 'unarmed' && hud.equippedWeapon !== 'stun_baton' && (
                <>
                  <TouchTapButton
                    ariaLabel="Toggle Aim"
                    label="AIM"
                    onTap={() => engine.toggleAim()}
                    className={`w-[46px] h-[46px] rounded-xl border shadow-lg ${
                      hud.isAiming
                        ? 'border-amber-300 bg-amber-400 text-zinc-950'
                        : 'border-zinc-600/80 bg-zinc-950/90 text-zinc-100'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                  </TouchTapButton>
                  <TouchTapButton
                    ariaLabel="Reload Weapon"
                    label="RLD"
                    onTap={() => engine.triggerReload()}
                    className="w-[46px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/90 text-zinc-100 shadow-lg"
                  >
                    <RotateCw className="w-4 h-4 text-sky-400" />
                  </TouchTapButton>
                </>
              )}
              <TouchTapButton
                ariaLabel="Dodge Roll"
                label="ROLL"
                onTap={() => engine.triggerDodgeRoll()}
                className="w-[46px] h-[46px] rounded-xl border border-zinc-600/80 bg-zinc-950/90 text-zinc-100 shadow-lg"
              >
                <Shield className="w-4 h-4 text-emerald-400" />
              </TouchTapButton>
            </div>

            {/* Bottom Primary Row: Crouch, Jump, Fire/Hit */}
            <div className="flex items-end gap-2">
              <TouchTapButton
                ariaLabel="Toggle Crouch"
                label="DUCK"
                onTap={() => engine.toggleCrouch()}
                className={`w-[46px] h-[46px] rounded-xl border shadow-lg ${
                  hud.isCrouching
                    ? 'border-sky-300 bg-sky-400 text-zinc-950'
                    : 'border-zinc-600/80 bg-zinc-950/90 text-zinc-200'
                }`}
              >
                <ChevronDown className="w-4 h-4" />
              </TouchTapButton>

              <TouchHoldButton
                ariaLabel="Jump"
                label={hud.isSwimming ? 'SWIM' : hud.isWallClimbing ? 'LEAP' : 'JUMP'}
                onPressChange={(p) => engine.setTouchInput({ jump: p })}
                className="w-[54px] h-[54px] rounded-2xl border border-zinc-500/85 bg-zinc-950/90 text-zinc-100 shadow-lg"
                activeClassName="scale-95 bg-sky-400 text-zinc-950 border-sky-200"
              >
                <ArrowUp className="w-5 h-5" />
              </TouchHoldButton>

              {showFirearmControls && (
                <TouchHoldButton
                  ariaLabel={hud.equippedWeapon === 'unarmed' ? 'Punch' : 'Fire Weapon'}
                  label={hud.equippedWeapon === 'unarmed' ? 'HIT' : 'FIRE'}
                  onPressChange={(p) => engine.setTouchInput({ fire: p })}
                  className="w-[66px] h-[66px] rounded-full border-2 border-amber-300 bg-amber-400 text-zinc-950 shadow-xl"
                  activeClassName="scale-95 bg-red-500 border-red-200 text-white"
                >
                  {hud.equippedWeapon === 'unarmed' ? (
                    <Hand className="w-6 h-6" />
                  ) : (
                    <Flame className="w-6 h-6 fill-current" />
                  )}
                </TouchHoldButton>
              )}
            </div>
          </>
        )}

        {/* GROUND VEHICLE DRIVING PEDALS */}
        {isDriving && (
          <>
            <div className="flex items-center gap-1.5">
              {hud.isTank && (
                <TouchTapButton
                  ariaLabel="Fire Tank Cannon"
                  label="FIRE"
                  onTap={() => engine.triggerVehicleFire()}
                  className="w-[52px] h-[46px] rounded-xl border border-red-400/85 bg-red-600 text-white shadow-lg"
                >
                  <Flame className="w-4 h-4" />
                </TouchTapButton>
              )}
              {hud.vehicleHasNitro && (
                <TouchHoldButton
                  ariaLabel="Nitro Boost"
                  label="NITRO"
                  onPressChange={(p) => engine.setTouchInput({ sprint: p })}
                  className="w-[54px] h-[46px] rounded-xl border border-sky-400/80 bg-sky-950/90 text-sky-200 shadow-lg"
                  activeClassName="scale-95 bg-sky-400 text-zinc-950"
                >
                  <Zap className="w-4 h-4" />
                </TouchHoldButton>
              )}
              <TouchHoldButton
                ariaLabel="Drift Handbrake"
                label="DRIFT"
                onPressChange={(p) => engine.setTouchInput({ jump: p })}
                className="w-[54px] h-[46px] rounded-xl border border-amber-400/80 bg-zinc-950/90 text-amber-300 shadow-lg"
                activeClassName="scale-95 bg-amber-400 text-zinc-950"
              >
                <Gauge className="w-4 h-4" />
              </TouchHoldButton>
            </div>

            <div className="flex items-end gap-2">
              <TouchHoldButton
                ariaLabel="Brake or Reverse"
                label="REV"
                onPressChange={(p) => engine.setTouchInput({ backward: p })}
                className="w-[58px] h-[62px] rounded-2xl border border-rose-500/80 bg-rose-950/90 text-rose-200 shadow-lg"
                activeClassName="scale-95 bg-rose-500 text-white"
              >
                <ArrowDown className="w-5 h-5" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Accelerate"
                label="GAS"
                onPressChange={(p) => engine.setTouchInput({ forward: p })}
                className="w-[64px] h-[72px] rounded-2xl border-2 border-emerald-300 bg-emerald-500 text-zinc-950 shadow-xl"
                activeClassName="scale-95 bg-emerald-300 text-zinc-950"
              >
                <ArrowUp className="w-6 h-6" />
              </TouchHoldButton>
            </div>
          </>
        )}

        {/* AIRCRAFT FLIGHT CONTROLS */}
        {isFlying && (
          <>
            <div className="flex items-center gap-1.5">
              {isArmedAircraft && (
                <TouchTapButton
                  ariaLabel="Fire Aircraft Cannon"
                  label="FIRE"
                  onTap={() => engine.triggerVehicleFire()}
                  className="w-[54px] h-[46px] rounded-xl border border-red-400/85 bg-red-600 text-white shadow-lg"
                >
                  <Flame className="w-4 h-4" />
                </TouchTapButton>
              )}
              <TouchHoldButton
                ariaLabel="Afterburner Boost"
                label="BOOST"
                onPressChange={(p) => engine.setTouchInput({ sprint: p })}
                className="w-[54px] h-[46px] rounded-xl border border-amber-400/80 bg-amber-950/90 text-amber-200 shadow-lg"
                activeClassName="scale-95 bg-amber-400 text-zinc-950"
              >
                <Zap className="w-4 h-4" />
              </TouchHoldButton>
            </div>

            <div className="flex items-end gap-2">
              <TouchHoldButton
                ariaLabel="Pitch Down or Descend"
                label="DOWN"
                onPressChange={(p) => engine.setTouchInput({ crouch: p })}
                className="w-[58px] h-[58px] rounded-2xl border border-zinc-500/80 bg-zinc-950/90 text-zinc-200 shadow-lg"
                activeClassName="scale-95 bg-zinc-200 text-zinc-950"
              >
                <ArrowDown className="w-5 h-5" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Pitch Up or Ascend"
                label="UP"
                onPressChange={(p) => engine.setTouchInput({ jump: p })}
                className="w-[64px] h-[64px] rounded-2xl border-2 border-sky-300 bg-sky-500 text-white shadow-xl"
                activeClassName="scale-95 bg-sky-300 text-zinc-950"
              >
                <ArrowUp className="w-6 h-6" />
              </TouchHoldButton>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
