import { useEffect, useRef } from 'react';
import { HUDSnapshot } from '../game/types';
import { ROAD_X, ROAD_Z } from '../game/WorldManager';

interface MinimapProps {
  hud: HUDSnapshot;
  onOpenFullMap: () => void;
  compact?: boolean;
}

export function Minimap({ hud, onOpenFullMap, compact = false }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 188;
    const h = 118;
    const halfW = w / 2;
    const halfH = h / 2;
    const scale = 0.58; // pixels per world meter

    ctx.clearRect(0, 0, w, h);

    // Background land
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);

    if (hud.insideInterior) {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(28, 22, w - 56, h - 44);
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(28, 22, w - 56, h - 44);
      ctx.fillStyle = '#f4f4f5';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INTERIOR', halfW, halfH - 4);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Exit at Green Door', halfW, halfH + 12);
      return;
    }

    const toScreenX = (wx: number) => halfW + (wx - hud.playerX) * scale;
    const toScreenY = (wz: number) => halfH + (wz - hud.playerZ) * scale;

    // Ocean & Beach strip on east (x > 170)
    const beachX = toScreenX(170);
    const oceanX = toScreenX(212);
    if (beachX < w) {
      ctx.fillStyle = '#786646';
      ctx.fillRect(Math.max(0, beachX), 0, w - Math.max(0, beachX), h);
    }
    if (oceanX < w) {
      ctx.fillStyle = '#0e4f6e';
      ctx.fillRect(Math.max(0, oceanX), 0, w - Math.max(0, oceanX), h);
    }

    // Pinecrest Forest region (x < -252, z < 138)
    const forestR = toScreenX(-252);
    const forestB = toScreenY(138);
    if (forestR > 0 && forestB > 0) {
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, Math.min(w, forestR), Math.min(h, forestB));
    }

    // Fort Solana Military Airbase (x < -255, z > 140)
    const milR = toScreenX(-255);
    const milT = toScreenY(140);
    if (milR > 0 && milT < h) {
      ctx.fillStyle = '#3f2222';
      ctx.fillRect(0, Math.max(0, milT), Math.min(w, milR), h - Math.max(0, milT));
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, Math.max(0, milT), Math.min(w, milR), h - Math.max(0, milT));
    }

    // Paloma Bluff Safehouse compound (x: 180..345, z: -385..-190)
    const safeL = toScreenX(180);
    const safeT = toScreenY(-385);
    const safeR = toScreenX(345);
    const safeB = toScreenY(-190);
    if (safeR > 0 && safeL < w && safeB > 0 && safeT < h) {
      ctx.fillStyle = '#115e59';
      ctx.fillRect(safeL, safeT, safeR - safeL, safeB - safeT);
    }

    // Road grid
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 7.5;
    for (const rx of ROAD_X) {
      const sx = toScreenX(rx);
      if (sx >= -12 && sx <= w + 12) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
    }
    for (const rz of ROAD_Z) {
      const sy = toScreenY(rz);
      if (sy >= -12 && sy <= h + 12) {
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }
    }

    // Center lines
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 1;
    for (const rx of ROAD_X) {
      const sx = toScreenX(rx);
      if (sx >= -10 && sx <= w + 10) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
    }
    for (const rz of ROAD_Z) {
      const sy = toScreenY(rz);
      if (sy >= -10 && sy <= h + 10) {
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
        ctx.stroke();
      }
    }

    // Entities (markers, vehicles, aircraft, police, hostiles, mission, waypoint)
    for (const e of hud.minimapEntities) {
      let sx = toScreenX(e.x);
      let sy = toScreenY(e.z);

      // Clamp mission & waypoint beacons to radar edge so direction is always clear
      if (e.kind === 'mission' || e.kind === 'waypoint') {
        sx = Math.max(8, Math.min(w - 8, sx));
        sy = Math.max(8, Math.min(h - 8, sy));
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (e.kind === 'marker') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = e.color;
        ctx.fillRect(sx - 2.5, sy - 2.5, 5, 5);
      } else if (e.kind === 'aircraft') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4);
        ctx.lineTo(sx + 3.5, sy);
        ctx.lineTo(sx, sy + 4);
        ctx.lineTo(sx - 3.5, sy);
        ctx.closePath();
        ctx.fill();
      } else if (e.kind === 'police') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'hostile') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = '#a1a1aa';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
    }

    // Player directional triangle at center
    ctx.save();
    ctx.translate(halfW, halfH);
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.4, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // North indicator
    ctx.fillStyle = '#e4e4e7';
    ctx.font = '700 9px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', halfW, 11);
  }, [hud]);

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="Open Full City Map (M)"
      className="group relative block overflow-hidden focus-visible:outline-2 focus-visible:outline-amber-400"
    >
      <canvas
        ref={canvasRef}
        width={188}
        height={118}
        className={compact ? 'block w-[124px] h-[78px]' : 'block w-[188px] h-[118px]'}
      />
      <div className="absolute bottom-1 right-1 px-1.5 py-0.5 text-[9px] font-mono-tabular font-semibold bg-zinc-950/85 text-zinc-300 border border-zinc-700/80 rounded">
        {compact ? 'MAP' : 'M'}
      </div>
    </button>
  );
}
