import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Gauge,
  Hand,
  LogOut,
  PlaneLanding,
  RefreshCw,
  RotateCw,
  Shield,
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
      className={`touch-none select-none flex flex-col items-center justify-center transition-transform duration-75 ${className} ${
        pressed ? activeClassName : ''
      }`}
    >
      {children}
      {label && <span className="text-[10px] font-display font-bold tracking-wide leading-none mt-0.5">{label}</span>}
      {sublabel && <span className="text-[8px] opacity-75 leading-none mt-0.5">{sublabel}</span>}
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
      className={`touch-none select-none flex flex-col items-center justify-center active:scale-95 transition-transform duration-75 ${className}`}
    >
      {children}
      {label && <span className="text-[10px] font-display font-bold tracking-wide leading-none mt-0.5">{label}</span>}
    </button>
  );
}

interface VirtualJoystickProps {
  onVectorChange: (x: number, y: number, sprinting: boolean) => void;
}

function VirtualJoystick({ onVectorChange }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false, sprint: false });
  const onVectorRef = useRef(onVectorChange);
  onVectorRef.current = onVectorChange;

  const maxRadius = 42;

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
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const nx = dx / maxRadius;
    const ny = dy / maxRadius;
    const mag = Math.min(1, dist / maxRadius);
    const sprinting = mag > 0.78 && ny < -0.25;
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
      aria-label="Movement Joystick"
      aria-valuenow={Math.round(Math.hypot(knob.x, knob.y))}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-none select-none relative w-[124px] h-[124px] rounded-full border-2 flex items-center justify-center backdrop-blur-sm transition-colors ${
        knob.sprint
          ? 'bg-zinc-950/65 border-amber-400/70'
          : knob.active
          ? 'bg-zinc-950/65 border-zinc-400/70'
          : 'bg-zinc-950/45 border-zinc-600/55'
      }`}
    >
      {/* Subtle directional guides */}
      <ChevronUp className="absolute top-1.5 w-3.5 h-3.5 text-zinc-400/70 pointer-events-none" />
      <ChevronDown className="absolute bottom-1.5 w-3.5 h-3.5 text-zinc-400/70 pointer-events-none" />
      <ArrowLeft className="absolute left-2 w-3 h-3 text-zinc-400/60 pointer-events-none" />
      <ArrowRight className="absolute right-2 w-3 h-3 text-zinc-400/60 pointer-events-none" />

      {/* Center ring */}
      <div className="w-12 h-12 rounded-full border border-zinc-700/60 pointer-events-none" />

      {/* Draggable thumbstick nub */}
      <div
        className={`absolute w-[50px] h-[50px] rounded-full border-2 shadow-lg pointer-events-none flex items-center justify-center ${
          knob.sprint
            ? 'bg-amber-400/90 border-amber-200 text-zinc-950'
            : knob.active
            ? 'bg-zinc-100/90 border-white text-zinc-900'
            : 'bg-zinc-200/70 border-zinc-300/80 text-zinc-900'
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
  const isDriving = hud.inVehicle && !hud.isAircraft;
  const isFlying = hud.inVehicle && hud.isAircraft;
  const isArmedAircraft = isFlying && (hud.aircraftKind === 'jet' || hud.aircraftKind === 'heli');
  const showFirearmControls = !hud.inVehicle && !hud.insideInterior;

  // Clear directional/action inputs whenever switching between On-Foot / Driving / Flying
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
  }, [hud.inVehicle, hud.isAircraft, engine]);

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

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 sm:px-5 pb-3 sm:pb-5"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      {/* LEFT THUMB ZONE */}
      <div className="pointer-events-auto flex flex-col items-start gap-2.5">
        {/* Contextual Vehicle Exit / Utility Row */}
        {hud.inVehicle && (
          <div className="flex items-center gap-2">
            <TouchTapButton
              ariaLabel="Exit Vehicle"
              label="EXIT"
              onTap={() => engine.triggerExitVehicle()}
              className="w-12 h-12 rounded-xl border border-rose-500/60 bg-zinc-950/75 text-rose-300 backdrop-blur-sm shadow-lg"
            >
              <LogOut className="w-4 h-4" />
            </TouchTapButton>
            {isDriving && (
              <TouchTapButton
                ariaLabel="Honk Horn"
                label="HORN"
                onTap={() => engine.triggerHorn()}
                className="w-12 h-12 rounded-xl border border-zinc-600/70 bg-zinc-950/70 text-zinc-200 backdrop-blur-sm shadow-lg"
              >
                <Volume2 className="w-4 h-4" />
              </TouchTapButton>
            )}
            {isFlying && (
              <TouchTapButton
                ariaLabel="Toggle Landing Gear"
                label={hud.gearDown ? 'GEAR DN' : 'GEAR UP'}
                onTap={() => engine.toggleLandingGear()}
                className={`px-2.5 h-12 rounded-xl border backdrop-blur-sm shadow-lg ${
                  hud.gearDown
                    ? 'border-sky-400/70 bg-sky-950/75 text-sky-200'
                    : 'border-zinc-600/70 bg-zinc-950/70 text-zinc-200'
                }`}
              >
                <PlaneLanding className="w-4 h-4" />
              </TouchTapButton>
            )}
          </div>
        )}

        {/* On-Foot Virtual Analog Joystick */}
        {!hud.inVehicle && <VirtualJoystick onVectorChange={handleJoystick} />}

        {/* Ground Vehicle Left/Right Steering */}
        {isDriving && (
          <div className="flex items-center gap-2.5">
            <TouchHoldButton
              ariaLabel="Steer Left"
              onPressChange={(p) => engine.setTouchInput({ left: p })}
              className="w-16 h-16 rounded-2xl border border-zinc-500/65 bg-zinc-950/70 text-zinc-100 backdrop-blur-sm shadow-lg"
              activeClassName="scale-95 bg-amber-500/85 text-zinc-950 border-amber-300"
            >
              <ArrowLeft className="w-7 h-7" />
            </TouchHoldButton>
            <TouchHoldButton
              ariaLabel="Steer Right"
              onPressChange={(p) => engine.setTouchInput({ right: p })}
              className="w-16 h-16 rounded-2xl border border-zinc-500/65 bg-zinc-950/70 text-zinc-100 backdrop-blur-sm shadow-lg"
              activeClassName="scale-95 bg-amber-500/85 text-zinc-950 border-amber-300"
            >
              <ArrowRight className="w-7 h-7" />
            </TouchHoldButton>
          </div>
        )}

        {/* Aircraft Bank + Throttle Cluster */}
        {isFlying && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <TouchHoldButton
                ariaLabel="Throttle Up"
                label="THR +"
                onPressChange={(p) => engine.setTouchInput({ forward: p })}
                className="w-14 h-12 rounded-xl border border-emerald-500/60 bg-emerald-950/70 text-emerald-200 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-emerald-500 text-zinc-950"
              >
                <ChevronUp className="w-4 h-4" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Throttle Down"
                label="THR -"
                onPressChange={(p) => engine.setTouchInput({ backward: p })}
                className="w-14 h-12 rounded-xl border border-zinc-600/70 bg-zinc-950/70 text-zinc-200 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-zinc-300 text-zinc-950"
              >
                <ChevronDown className="w-4 h-4" />
              </TouchHoldButton>
            </div>
            <div className="flex items-center gap-2">
              <TouchHoldButton
                ariaLabel="Bank Left"
                onPressChange={(p) => engine.setTouchInput({ left: p })}
                className="w-14 h-14 rounded-2xl border border-sky-500/60 bg-zinc-950/70 text-sky-200 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-sky-400 text-zinc-950"
              >
                <ArrowLeft className="w-6 h-6" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Bank Right"
                onPressChange={(p) => engine.setTouchInput({ right: p })}
                className="w-14 h-14 rounded-2xl border border-sky-500/60 bg-zinc-950/70 text-sky-200 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-sky-400 text-zinc-950"
              >
                <ArrowRight className="w-6 h-6" />
              </TouchHoldButton>
            </div>
          </div>
        )}
      </div>

      {/* CENTER-BOTTOM CONTEXTUAL INTERACTION BUTTONS (Enter Car, Shop, Rob, Pickpocket) */}
      {hud.prompt && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 mb-1 max-w-[46vw]">
          <TouchTapButton
            ariaLabel={hud.prompt.label}
            onTap={() => engine.triggerInteract()}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-amber-400/85 bg-amber-500/95 text-zinc-950 shadow-xl"
          >
            <span className="text-xs font-display font-bold tracking-wide whitespace-nowrap max-w-[175px] truncate">
              {hud.prompt.label}
            </span>
          </TouchTapButton>
          {hud.prompt.secondaryKey && hud.prompt.secondaryLabel && (
            <TouchTapButton
              ariaLabel={hud.prompt.secondaryLabel}
              onTap={() => engine.triggerSecondaryAction()}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-400/80 bg-rose-600/95 text-white shadow-xl"
            >
              <span className="text-xs font-display font-bold tracking-wide whitespace-nowrap">
                {hud.prompt.secondaryLabel}
              </span>
            </TouchTapButton>
          )}
        </div>
      )}

      {/* RIGHT THUMB ZONE */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* ON-FOOT CONTROLS */}
        {!hud.inVehicle && (
          <>
            {/* Top Utility Row: Weapon Switch, Reload, Aim, Roll */}
            <div className="flex items-center gap-1.5">
              {showFirearmControls && (
                <TouchTapButton
                  ariaLabel="Switch Weapon"
                  label="WEP"
                  onTap={() => engine.cycleWeapon(1)}
                  className="w-12 h-12 rounded-xl border border-zinc-600/70 bg-zinc-950/75 text-zinc-100 backdrop-blur-sm shadow-lg"
                >
                  <RefreshCw className="w-4 h-4 text-amber-400" />
                </TouchTapButton>
              )}
              {showFirearmControls && hud.equippedWeapon !== 'unarmed' && hud.equippedWeapon !== 'stun_baton' && (
                <TouchTapButton
                  ariaLabel="Reload Weapon"
                  label="RLD"
                  onTap={() => engine.triggerReload()}
                  className="w-12 h-12 rounded-xl border border-zinc-600/70 bg-zinc-950/75 text-zinc-100 backdrop-blur-sm shadow-lg"
                >
                  <RotateCw className="w-4 h-4 text-sky-400" />
                </TouchTapButton>
              )}
              {showFirearmControls && (
                <TouchTapButton
                  ariaLabel="Toggle Aim"
                  label="AIM"
                  onTap={() => engine.toggleAim()}
                  className={`w-12 h-12 rounded-xl border backdrop-blur-sm shadow-lg ${
                    hud.isAiming
                      ? 'border-amber-400 bg-amber-500 text-zinc-950'
                      : 'border-zinc-600/70 bg-zinc-950/75 text-zinc-100'
                  }`}
                >
                  <Crosshair className="w-4 h-4" />
                </TouchTapButton>
              )}
              <TouchTapButton
                ariaLabel="Dodge Roll"
                label="ROLL"
                onTap={() => engine.triggerDodgeRoll()}
                className="w-12 h-12 rounded-xl border border-zinc-600/70 bg-zinc-950/75 text-zinc-100 backdrop-blur-sm shadow-lg"
              >
                <Shield className="w-4 h-4 text-emerald-400" />
              </TouchTapButton>
            </div>

            {/* Bottom Primary Row: Crouch, Jump, Fire/Attack */}
            <div className="flex items-end gap-2">
              <TouchTapButton
                ariaLabel="Toggle Crouch"
                label="CROUCH"
                onTap={() => engine.toggleCrouch()}
                className={`w-12 h-12 rounded-xl border backdrop-blur-sm shadow-lg ${
                  hud.isCrouching
                    ? 'border-sky-400 bg-sky-500 text-zinc-950'
                    : 'border-zinc-600/70 bg-zinc-950/75 text-zinc-200'
                }`}
              >
                <ChevronDown className="w-4 h-4" />
              </TouchTapButton>

              <TouchHoldButton
                ariaLabel="Jump"
                label={hud.isSwimming ? 'SWIM' : 'JUMP'}
                onPressChange={(p) => engine.setTouchInput({ jump: p })}
                className="w-14 h-14 rounded-2xl border border-zinc-500/70 bg-zinc-950/75 text-zinc-100 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-sky-400 text-zinc-950 border-sky-200"
              >
                <ArrowUp className="w-5 h-5" />
              </TouchHoldButton>

              {showFirearmControls && (
                <TouchHoldButton
                  ariaLabel={hud.equippedWeapon === 'unarmed' ? 'Punch' : 'Fire Weapon'}
                  label={hud.equippedWeapon === 'unarmed' ? 'HIT' : 'FIRE'}
                  onPressChange={(p) => engine.setTouchInput({ fire: p })}
                  className="w-[68px] h-[68px] rounded-full border-2 border-amber-400/85 bg-amber-500/85 text-zinc-950 shadow-xl backdrop-blur-sm"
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
            <div className="flex items-center gap-2">
              {hud.isTank && (
                <TouchTapButton
                  ariaLabel="Fire Tank Cannon"
                  label="FIRE"
                  onTap={() => engine.triggerVehicleFire()}
                  className="w-13 h-12 rounded-xl border border-red-400/80 bg-red-600/90 text-white shadow-lg"
                >
                  <Flame className="w-4 h-4" />
                </TouchTapButton>
              )}
              {hud.vehicleHasNitro && (
                <TouchHoldButton
                  ariaLabel="Nitro Boost"
                  label="NITRO"
                  onPressChange={(p) => engine.setTouchInput({ sprint: p })}
                  className="w-14 h-12 rounded-xl border border-sky-400/75 bg-sky-950/80 text-sky-200 backdrop-blur-sm shadow-lg"
                  activeClassName="scale-95 bg-sky-400 text-zinc-950"
                >
                  <Zap className="w-4 h-4" />
                </TouchHoldButton>
              )}
              <TouchHoldButton
                ariaLabel="Drift Handbrake"
                label="DRIFT"
                onPressChange={(p) => engine.setTouchInput({ jump: p })}
                className="w-14 h-12 rounded-xl border border-amber-400/75 bg-zinc-950/75 text-amber-300 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-amber-400 text-zinc-950"
              >
                <Gauge className="w-4 h-4" />
              </TouchHoldButton>
            </div>

            <div className="flex items-end gap-2.5">
              <TouchHoldButton
                ariaLabel="Brake or Reverse"
                label="REV"
                onPressChange={(p) => engine.setTouchInput({ backward: p })}
                className="w-15 h-16 rounded-2xl border border-rose-500/70 bg-rose-950/80 text-rose-200 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-rose-500 text-white"
              >
                <ArrowDown className="w-5 h-5" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Accelerate"
                label="GAS"
                onPressChange={(p) => engine.setTouchInput({ forward: p })}
                className="w-16 h-[74px] rounded-2xl border-2 border-emerald-400/80 bg-emerald-600/85 text-zinc-950 backdrop-blur-sm shadow-xl"
                activeClassName="scale-95 bg-emerald-400 text-zinc-950"
              >
                <ArrowUp className="w-6 h-6" />
              </TouchHoldButton>
            </div>
          </>
        )}

        {/* AIRCRAFT FLIGHT CONTROLS */}
        {isFlying && (
          <>
            <div className="flex items-center gap-2">
              {isArmedAircraft && (
                <TouchTapButton
                  ariaLabel="Fire Aircraft Cannon"
                  label="FIRE"
                  onTap={() => engine.triggerVehicleFire()}
                  className="w-14 h-12 rounded-xl border border-red-400/80 bg-red-600/90 text-white shadow-lg"
                >
                  <Flame className="w-4 h-4" />
                </TouchTapButton>
              )}
              <TouchHoldButton
                ariaLabel="Afterburner Boost"
                label="BOOST"
                onPressChange={(p) => engine.setTouchInput({ sprint: p })}
                className="w-14 h-12 rounded-xl border border-amber-400/75 bg-amber-950/80 text-amber-200 backdrop-blur-sm shadow-lg"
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
                className="w-15 h-15 rounded-2xl border border-zinc-500/70 bg-zinc-950/75 text-zinc-200 backdrop-blur-sm shadow-lg"
                activeClassName="scale-95 bg-zinc-200 text-zinc-950"
              >
                <ArrowDown className="w-5 h-5" />
              </TouchHoldButton>
              <TouchHoldButton
                ariaLabel="Pitch Up or Ascend"
                label="UP"
                onPressChange={(p) => engine.setTouchInput({ jump: p })}
                className="w-16 h-16 rounded-2xl border-2 border-sky-400/80 bg-sky-600/85 text-white backdrop-blur-sm shadow-xl"
                activeClassName="scale-95 bg-sky-400 text-zinc-950"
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
