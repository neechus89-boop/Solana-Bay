import { useEffect, useRef } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import { DISTRICT_ZONES, HUDSnapshot, MapMarker } from '../game/types';
import { ROAD_X, ROAD_Z } from '../game/WorldManager';

interface MapModalProps {
  hud: HUDSnapshot;
  markers: MapMarker[];
  activeMissionTarget: { x: number; z: number; title: string } | null;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onClearWaypoint: () => void;
  onClose: () => void;
}

export function MapModal({
  hud,
  markers,
  activeMissionTarget,
  onSetWaypoint,
  onClearWaypoint,
  onClose,
}: MapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const worldMin = -560;
  const worldMax = 560;
  const span = worldMax - worldMin;
  const canvasSize = 560;

  const toCanvas = (v: number) => ((v - worldMin) / span) * canvasSize;
  const toWorld = (px: number) => worldMin + (px / canvasSize) * span;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Ocean base
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    // Main urban landmass (-560..170)
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, toCanvas(170), canvasSize);

    // Pinecrest Coastal Forest (northwest)
    ctx.fillStyle = '#14532d';
    ctx.fillRect(
      toCanvas(-550),
      toCanvas(-530),
      toCanvas(-252) - toCanvas(-550),
      toCanvas(138) - toCanvas(-530)
    );

    // Fort Solana Military Airbase (southwest)
    ctx.fillStyle = '#292524';
    ctx.fillRect(
      toCanvas(-545),
      toCanvas(140),
      toCanvas(-255) - toCanvas(-545),
      toCanvas(515) - toCanvas(140)
    );

    // Beach sand & Golden Dunes Cape
    ctx.fillStyle = '#856e4b';
    ctx.fillRect(toCanvas(170), 0, toCanvas(212) - toCanvas(170), canvasSize);
    ctx.fillRect(
      toCanvas(170),
      toCanvas(170),
      toCanvas(285) - toCanvas(170),
      toCanvas(465) - toCanvas(170)
    );

    // Paloma Bluff Safehouse peninsula
    ctx.fillStyle = '#115e59';
    ctx.fillRect(
      toCanvas(180),
      toCanvas(-385),
      toCanvas(345) - toCanvas(180),
      toCanvas(-190) - toCanvas(-385)
    );

    // Subtle District Zones
    for (const d of DISTRICT_ZONES) {
      if (d.id === 'highway') continue;
      const x1 = toCanvas(d.minX);
      const y1 = toCanvas(d.minZ);
      const w = toCanvas(d.maxX) - x1;
      const h = toCanvas(d.maxZ) - y1;
      ctx.fillStyle = `${d.color}18`;
      ctx.fillRect(x1, y1, w, h);
      ctx.strokeStyle = `${d.color}44`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x1, y1, w, h);
    }

    // Roads
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 4.5;
    for (const rx of ROAD_X) {
      const cx = toCanvas(rx);
      ctx.beginPath();
      ctx.moveTo(cx, toCanvas(-255));
      ctx.lineTo(cx, toCanvas(255));
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const cy = toCanvas(rz);
      ctx.beginPath();
      ctx.moveTo(toCanvas(-255), cy);
      ctx.lineTo(toCanvas(168), cy);
      ctx.stroke();
    }

    // District names
    ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const d of DISTRICT_ZONES) {
      if (d.id === 'highway' || d.id === 'bank_plaza') continue;
      ctx.fillStyle = 'rgba(244, 244, 245, 0.78)';
      ctx.fillText(d.name, toCanvas((d.minX + d.maxX) / 2), toCanvas((d.minZ + d.maxZ) / 2));
    }

    // Map markers
    for (const m of markers) {
      const mx = toCanvas(m.x);
      const my = toCanvas(m.z);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Active Mission marker
    if (activeMissionTarget) {
      const mx = toCanvas(activeMissionTarget.x);
      const my = toCanvas(activeMissionTarget.z);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Custom Waypoint
    if (hud.customWaypoint) {
      const wx = toCanvas(hud.customWaypoint.x);
      const wy = toCanvas(hud.customWaypoint.z);
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(wx, wy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(wx, wy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player marker
    const px = toCanvas(hud.playerX);
    const py = toCanvas(hud.playerZ);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [hud, markers, activeMissionTarget]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * canvasSize;
    const sy = ((e.clientY - rect.top) / rect.height) * canvasSize;
    const wx = Math.round(toWorld(sx));
    const wz = Math.round(toWorld(sy));
    onSetWaypoint(wx, wz, `GPS Pin (${wx}, ${wz})`);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/88 p-2.5 sm:p-6">
      <div className="w-full max-w-5xl rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-zinc-800">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-100 truncate">Solana Bay City Map</h2>
            <p className="text-[11px] sm:text-xs text-zinc-400">
              Tap anywhere on the map or pick a landmark to set a live 3D GPS beacon
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hud.customWaypoint && (
              <button
                type="button"
                onClick={onClearWaypoint}
                className="px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 whitespace-nowrap"
              >
                Clear Pin
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden">
          {/* Interactive Vector Map */}
          <div className="flex-1 flex items-center justify-center p-3 sm:p-5 bg-zinc-900/50 shrink-0">
            <canvas
              ref={canvasRef}
              width={canvasSize}
              height={canvasSize}
              onClick={handleCanvasClick}
              className="w-full max-w-[320px] sm:max-w-[520px] aspect-square rounded-lg border border-zinc-700 cursor-crosshair shadow-inner"
            />
          </div>

          {/* Landmark Directory */}
          <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-zinc-800 flex flex-col lg:overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 text-xs font-semibold text-zinc-300 flex items-center justify-between">
              <span>City Landmarks & Services</span>
              <span className="font-mono-tabular text-zinc-500">{markers.length} locations</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {markers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSetWaypoint(m.x, m.z, m.name)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/80 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: m.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-100 truncate">{m.name}</div>
                      <div className="text-[11px] text-zinc-400 capitalize">
                        {m.kind.replace('_', ' ')} {m.interiorId ? '· Enterable' : ''}
                      </div>
                    </div>
                  </div>
                  <Navigation className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                </button>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-zinc-800 text-[11px] text-zinc-400 flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-white" /> You
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400" /> Mission
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" /> GPS Pin
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
