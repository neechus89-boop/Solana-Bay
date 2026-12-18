import { useEffect, useRef } from 'react';
import { HUDSnapshot } from '../game/types';
import { ROAD_X, ROAD_Z } from '../game/WorldManager';

interface MinimapProps {
  hud: HUDSnapshot;
  onOpenFullMap: () => void;
  compact?: boolean;
}

/**
 * Auto-rotating Heading-Up Satellite GPS Minimap:
 * Smoothly rotates the world around the player's live heading so forward is always UP,
 * renders realistic coastal bathymetry, biomes (Vice City, Leonida, Kerala), roads,
 * live waypoint route line, and an orbiting North compass indicator with zero text clutter.
 */
export function Minimap({ hud, onOpenFullMap, compact = false }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 196;
    const h = 124;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const halfW = w / 2;
    const halfH = h / 2;
    const scale = hud.inVehicle ? 0.44 : 0.62; // zoom out slightly when driving fast for clearer lookahead
    const mapRot = hud.playerYaw - Math.PI; // rotates world so player heading always points UP

    // Deep realistic satellite ocean base
    const oceanGrad = ctx.createRadialGradient(halfW, halfH, 10, halfW, halfH, w * 0.85);
    oceanGrad.addColorStop(0, '#0c4a6e');
    oceanGrad.addColorStop(1, '#082f49');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, w, h);

    if (hud.insideInterior) {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(30, 22, w - 60, h - 44);
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(30, 22, w - 60, h - 44);
      ctx.fillStyle = '#f4f4f5';
      ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INTERIOR', halfW, halfH - 4);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '9.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Exit at Green Door', halfW, halfH + 11);
      ctx.restore();
      return;
    }

    // Helper: draw world-space geometry in auto-rotated heading-up space
    const wxToLocal = (wx: number) => (wx - hud.playerX) * scale;
    const wzToLocal = (wz: number) => (wz - hud.playerZ) * scale;

    ctx.save();
    ctx.translate(halfW, halfH);
    ctx.rotate(mapRot);

    // 1. Main Solana Bay & State of Leonida Landmass
    const drawRect = (x1: number, z1: number, x2: number, z2: number, fill: string, stroke?: string) => {
      const rx = wxToLocal(x1);
      const ry = wzToLocal(z1);
      const rw = (x2 - x1) * scale;
      const rh = (z2 - z1) * scale;
      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, rw, rh);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, ry, rw, rh);
      }
    };

    // Main urban peninsula
    drawRect(-1950, -1800, 174, 1800, '#272a2e');
    // Golden coastal beach strip
    drawRect(168, -560, 214, 560, '#a68d60');
    drawRect(168, 170, 286, 465, '#a68d60');
    // Pinecrest Coastal Forest
    drawRect(-550, -530, -252, 138, '#1b4332');
    // Fort Solana Military Base
    drawRect(-545, 140, -255, 515, '#3b2525', '#ef4444');
    // Paloma Bluff Safehouse Peninsula
    drawRect(180, -385, 345, -190, '#14532d');
    // Harborview East Island
    drawRect(410, -50, 930, 600, '#2c3036');
    // Apex Pro Drift Arena
    drawRect(620, -940, 1060, -500, '#2e3138');
    // Kong Jungle Sanctuary
    drawRect(-1120, 580, -220, 1380, '#14532d');
    // Grassrivers Swamp Bayou
    drawRect(-380, 630, 110, 1020, '#115e59');
    // Port Gellhorn Industrial Docks
    drawRect(-940, 210, -640, 510, '#3f3f46');
    // Ambrosia Heartland
    drawRect(-1310, -360, -970, 10, '#6b4c24');

    // Mount Kalaga Peak
    ctx.fillStyle = '#1b4332';
    ctx.beginPath();
    ctx.arc(wxToLocal(-770), wzToLocal(-1330), 210 * scale, 0, Math.PI * 2);
    ctx.fill();

    // 18 km Quantum 10,000 KM/H Hypersonic Speedway & Connectors (x = -2380, z = -9000..9000)
    drawRect(-2430, -9000, -2330, 9000, '#1e293b', '#22d3ee');
    drawRect(-2380, -14, -1720, 14, '#334155');
    drawRect(-2380, 1146, -1720, 1174, '#334155');

    // Kochi-Solana Cable-Stayed Sea Bridge
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = Math.max(4, 14 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToLocal(840), wzToLocal(-60));
    ctx.lineTo(wxToLocal(1090), wzToLocal(-60));
    ctx.stroke();

    // Kerala, India Peninsula + Munnar Tea Hills + Alleppey Backwaters Lagoon
    drawRect(1060, -385, 1785, 265, '#1f6f3f');
    drawRect(1510, -360, 1780, 245, '#14532d');
    drawRect(1255, -265, 1475, -115, '#0e7490');

    // Kerala Main Kochi Avenue, Marine Drive & Southern Smart Boulevard
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = Math.max(3.5, 12 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToLocal(1085), wzToLocal(-60));
    ctx.lineTo(wxToLocal(1560), wzToLocal(-60));
    ctx.moveTo(wxToLocal(1165), wzToLocal(-310));
    ctx.lineTo(wxToLocal(1165), wzToLocal(200));
    ctx.moveTo(wxToLocal(1165), wzToLocal(32));
    ctx.lineTo(wxToLocal(1435), wzToLocal(32));
    ctx.moveTo(wxToLocal(1365), wzToLocal(-60));
    ctx.lineTo(wxToLocal(1365), wzToLocal(32));
    ctx.stroke();

    // Fjordur Norse Archipelago (Vardiland, Vannaland Snow Peaks, Deep Fjord Sound, Balheimr Volcano)
    drawRect(1180, -960, 1620, -490, '#1f6a44');
    drawRect(1210, -1660, 1790, -960, '#475569');
    drawRect(1290, -1580, 1710, -1040, '#cbd5e1');
    drawRect(1610, -1100, 1900, -520, '#082f49');
    drawRect(1890, -1340, 2280, -720, '#27272a');
    drawRect(2015, -1120, 2155, -940, '#ea580c');

    // Fjordur Bridges (Drift Arena Norse Bridge, Kerala Sea-Arch Bridge, 2 Internal Basalt Spans)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(3, 12 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToLocal(1055), wzToLocal(-720));
    ctx.lineTo(wxToLocal(1235), wzToLocal(-720));
    ctx.moveTo(wxToLocal(1505), wzToLocal(-375));
    ctx.lineTo(wxToLocal(1505), wzToLocal(-510));
    ctx.moveTo(wxToLocal(1590), wzToLocal(-860));
    ctx.lineTo(wxToLocal(1920), wzToLocal(-860));
    ctx.moveTo(wxToLocal(1650), wzToLocal(-1160));
    ctx.lineTo(wxToLocal(1940), wzToLocal(-1120));
    ctx.stroke();

    // Leonida Keys Overwater Bridges & Islands
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wxToLocal(185), wzToLocal(1140));
    ctx.lineTo(wxToLocal(320), wzToLocal(1200));
    ctx.lineTo(wxToLocal(520), wzToLocal(1290));
    ctx.lineTo(wxToLocal(720), wzToLocal(1380));
    ctx.stroke();

    // 2. Core City Road Grid (asphalt casing + dashed centerlines)
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(5.5, 15 * scale);
    for (const rx of ROAD_X) {
      const lx = wxToLocal(rx);
      ctx.beginPath();
      ctx.moveTo(lx, wzToLocal(-260));
      ctx.lineTo(lx, wzToLocal(260));
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const ly = wzToLocal(rz);
      ctx.beginPath();
      ctx.moveTo(wxToLocal(-260), ly);
      ctx.lineTo(wxToLocal(172), ly);
      ctx.stroke();
    }

    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = Math.max(3.6, 11 * scale);
    for (const rx of ROAD_X) {
      const lx = wxToLocal(rx);
      ctx.beginPath();
      ctx.moveTo(lx, wzToLocal(-260));
      ctx.lineTo(lx, wzToLocal(260));
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const ly = wzToLocal(rz);
      ctx.beginPath();
      ctx.moveTo(wxToLocal(-260), ly);
      ctx.lineTo(wxToLocal(172), ly);
      ctx.stroke();
    }

    // 9km Grand Ring Autobahn Loop
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(3, 9 * scale);
    ctx.strokeRect(wxToLocal(-1160), wzToLocal(-1020), 2200 * scale, 2040 * scale);

    // Avengers Tower Stark Plaza (395, -490)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(wxToLocal(395), wzToLocal(-490), 58 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.5, 4 * scale);
    ctx.stroke();

    // Titan Kaiju Battle Arena Stadium (665, -255)
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(wxToLocal(665), wzToLocal(-255), 104 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = Math.max(2, 6 * scale);
    ctx.stroke();

    // Expanded Solana International Airport Twin Runways
    drawRect(-200, 345, 135, 385, '#334155', '#e2e8f0');
    drawRect(-200, 425, 135, 465, '#334155', '#e2e8f0');

    // Golden Coast Yacht Marina Pier
    drawRect(195, 50, 248, 80, '#475569', '#38bdf8');

    // Dual-Track Express Railway Viaduct (z = -242, x: -260..1200) + Kochi Spur
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = Math.max(1.8, 5 * scale);
    ctx.beginPath();
    ctx.moveTo(wxToLocal(-260), wzToLocal(-242));
    ctx.lineTo(wxToLocal(1200), wzToLocal(-242));
    ctx.lineTo(wxToLocal(1180), wzToLocal(-165));
    ctx.stroke();

    // Active GPS Waypoint Route Line
    if (hud.customWaypoint) {
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(wxToLocal(hud.customWaypoint.x), wzToLocal(hud.customWaypoint.z));
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end rotated terrain layer

    // 3. Screen-Space Rotated Entities (clamped cleanly to radar border for beacons)
    const cosR = Math.cos(mapRot);
    const sinR = Math.sin(mapRot);
    const toRotScreen = (wx: number, wz: number) => {
      const dx = (wx - hud.playerX) * scale;
      const dy = (wz - hud.playerZ) * scale;
      return {
        sx: halfW + dx * cosR - dy * sinR,
        sy: halfH + dx * sinR + dy * cosR,
      };
    };

    for (const e of hud.minimapEntities) {
      let { sx, sy } = toRotScreen(e.x, e.z);
      if (e.kind === 'godzilla') {
        sx = Math.max(9, Math.min(w - 9, sx));
        sy = Math.max(9, Math.min(h - 9, sy));
        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.arc(sx, sy, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#cffafe';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (e.kind === 'king_kong') {
        sx = Math.max(9, Math.min(w - 9, sx));
        sy = Math.max(9, Math.min(h - 9, sy));
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (e.kind === 'rock_drake') {
        sx = Math.max(9, Math.min(w - 9, sx));
        sy = Math.max(9, Math.min(h - 9, sy));
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 5.5);
        ctx.lineTo(sx + 4.8, sy);
        ctx.lineTo(sx, sy + 5.5);
        ctx.lineTo(sx - 4.8, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (e.kind === 'mission' || e.kind === 'waypoint') {
        sx = Math.max(8, Math.min(w - 8, sx));
        sy = Math.max(8, Math.min(h - 8, sy));
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (e.kind === 'marker') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else if (e.kind === 'aircraft') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4);
        ctx.lineTo(sx + 3.4, sy);
        ctx.lineTo(sx, sy + 4);
        ctx.lineTo(sx - 3.4, sy);
        ctx.closePath();
        ctx.fill();
      } else if (e.kind === 'police') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'hostile') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'dino') {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (e.kind === 'remote_player') {
        sx = Math.max(7, Math.min(w - 7, sx));
        sy = Math.max(7, Math.min(h - 7, sy));
        ctx.fillStyle = e.color || '#22d3ee';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (e.kind === 'supply_crate') {
        sx = Math.max(7, Math.min(w - 7, sx));
        sy = Math.max(7, Math.min(h - 7, sy));
        ctx.fillStyle = e.color || '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4.4);
        ctx.lineTo(sx + 4.4, sy);
        ctx.lineTo(sx, sy + 4.4);
        ctx.lineTo(sx - 4.4, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) continue;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(sx - 1.4, sy - 1.4, 2.8, 2.8);
      }
    }

    // 4. Fixed Upward Player Navigation Chevron (Heading-Up!) + Subtle Forward FOV Cone
    const coneGrad = ctx.createRadialGradient(halfW, halfH, 2, halfW, halfH, 34);
    coneGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
    coneGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(halfW, halfH);
    ctx.arc(halfW, halfH, 34, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(halfW, halfH);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 5);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-4.8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5. Orbiting Auto-Rotated North Compass Pill on Radar Rim
    const northDirX = Math.sin(mapRot);
    const northDirY = -Math.cos(mapRot);
    // Project ray onto inset rectangle border
    const padX = halfW - 11;
    const padY = halfH - 10;
    const tx = Math.abs(northDirX) > 0.001 ? padX / Math.abs(northDirX) : 999;
    const ty = Math.abs(northDirY) > 0.001 ? padY / Math.abs(northDirY) : 999;
    const edgeT = Math.min(tx, ty);
    const nx = halfW + northDirX * edgeT;
    const ny = halfH + northDirY * edgeT;

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(nx, ny, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 8.5px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    ctx.restore();
  }, [hud]);

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="Open Interactive Scrollable Map (M)"
      className="group relative block overflow-hidden focus-visible:outline-2 focus-visible:outline-amber-400"
    >
      <canvas
        ref={canvasRef}
        className={compact ? 'block w-[128px] h-[82px]' : 'block w-[196px] h-[124px]'}
      />
      <div className="absolute bottom-1 right-1 px-1.5 py-0.5 text-[9px] font-mono-tabular font-semibold bg-zinc-950/90 text-zinc-200 border border-zinc-700/80 rounded">
        {compact ? 'MAP' : 'M'}
      </div>
    </button>
  );
}
