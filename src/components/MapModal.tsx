import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { HUDSnapshot, MapMarker } from '../game/types';
import { ROAD_X, ROAD_Z } from '../game/WorldManager';

interface MapModalProps {
  hud: HUDSnapshot;
  markers: MapMarker[];
  activeMissionTarget: { x: number; z: number; title: string } | null;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onAutoDriveToWaypoint: (x: number, z: number, label: string) => void;
  onClearWaypoint: () => void;
  onClose: () => void;
}

interface MapLabelItem {
  text: string;
  x: number;
  z: number;
  color: string;
  priority: 1 | 2 | 3; // 1 = always high priority, 2 = medium zoom, 3 = close zoom detail
  minZoom: number;
  fontSize?: number;
}

const WORLD_SPAN = 4100; // -2150..1950
const CANVAS_SIZE = 620;

const MAP_LABELS: MapLabelItem[] = [
  // Priority 1: Major World Regions (Always crisp, spaced apart)
  { text: 'VICE CITY', x: -30, z: -20, color: '#f8fafc', priority: 1, minZoom: 0.8, fontSize: 11 },
  { text: 'KERALA, INDIA', x: 1320, z: -30, color: '#86efac', priority: 1, minZoom: 0.8, fontSize: 11 },
  { text: 'MOUNT KALAGA', x: -770, z: -1330, color: '#a7f3d0', priority: 1, minZoom: 0.8, fontSize: 10 },
  { text: 'GRASSRIVERS SWAMP', x: -140, z: 830, color: '#5eead4', priority: 1, minZoom: 0.8, fontSize: 10 },
  { text: 'LEONIDA KEYS', x: 520, z: 1270, color: '#6ee7b7', priority: 1, minZoom: 0.8, fontSize: 10 },
  { text: 'PORT GELLHORN', x: -790, z: 360, color: '#fde68a', priority: 1, minZoom: 0.8, fontSize: 10 },
  { text: 'AMBROSIA', x: -1140, z: -180, color: '#fdba74', priority: 1, minZoom: 0.8, fontSize: 10 },
  { text: 'MACH 1000 RUNWAY', x: -1720, z: 0, color: '#7dd3fc', priority: 1, minZoom: 0.8, fontSize: 9.5 },
  { text: '10,000 KM/H TRACK', x: -2380, z: -260, color: '#22d3ee', priority: 1, minZoom: 0.55, fontSize: 10 },

  // Priority 2: Iconic Landmarks & Kerala Attractions (revealed cleanly with collision avoidance)
  { text: 'BURJ KHALIFA', x: 220, z: -495, color: '#38bdf8', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'EIFFEL TOWER', x: -140, z: -355, color: '#fcd34d', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'MUNNAR TEA HILLS', x: 1645, z: -115, color: '#4ade80', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'PRO DRIFT ARENA', x: 840, z: -720, color: '#fbbf24', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'HARBORVIEW ISLAND', x: 670, z: 260, color: '#e4e4e7', priority: 2, minZoom: 1.0, fontSize: 9.5 },
  { text: 'KONG SANCTUARY', x: -670, z: 980, color: '#86efac', priority: 2, minZoom: 1.0, fontSize: 9.5 },
  { text: 'BJP SHOP', x: 1286, z: -80, color: '#fb923c', priority: 2, minZoom: 1.15, fontSize: 9.5 },
  { text: "DILEESHAN'S CHAYA", x: 1238, z: -38, color: '#fde047', priority: 2, minZoom: 1.25, fontSize: 9.5 },
  { text: 'MILMA BOOTH', x: 1202, z: -84, color: '#38bdf8', priority: 2, minZoom: 1.25, fontSize: 9.5 },
  { text: 'ALLEPPEY BACKWATERS', x: 1365, z: -195, color: '#5eead4', priority: 2, minZoom: 1.25, fontSize: 9.5 },
  { text: 'KOCHI METRO', x: 1225, z: -60, color: '#38bdf8', priority: 3, minZoom: 1.5, fontSize: 9 },
  { text: 'VALLARPADAM PORT', x: 1185, z: -322, color: '#cbd5e1', priority: 3, minZoom: 1.5, fontSize: 9 },

  // Priority 3: Detailed Sub-Districts (only shown when zoomed in so map is never crowded!)
  { text: 'FORT KOCHI CITY', x: 1180, z: 25, color: '#bbf7d0', priority: 3, minZoom: 1.65, fontSize: 9 },
  { text: 'KOCHI SEA BRIDGE', x: 965, z: -60, color: '#e2e8f0', priority: 3, minZoom: 1.55, fontSize: 9 },
  { text: 'PALOMA BLUFF VILLA', x: 260, z: -285, color: '#99f6e4', priority: 3, minZoom: 1.55, fontSize: 9 },
  { text: 'FORT SOLANA AIRBASE', x: -400, z: 320, color: '#fca5a5', priority: 3, minZoom: 1.45, fontSize: 9 },
  { text: 'PINECREST FOREST', x: -400, z: -200, color: '#86efac', priority: 3, minZoom: 1.45, fontSize: 9 },
  { text: 'SOLANA INTL AIRPORT', x: -10, z: 375, color: '#bae6fd', priority: 2, minZoom: 1.0, fontSize: 9.5 },
  { text: 'AVENGERS TOWER', x: 395, z: -490, color: '#38bdf8', priority: 2, minZoom: 0.9, fontSize: 9.5 },
  { text: 'TITAN BATTLE ARENA', x: 665, z: -255, color: '#f43f5e', priority: 2, minZoom: 0.9, fontSize: 9.5 },
  { text: 'SOLANA CENTRAL RAIL', x: -95, z: -255, color: '#22d3ee', priority: 2, minZoom: 1.1, fontSize: 9 },
  { text: 'KOCHI RAIL STATION', x: 1180, z: -165, color: '#facc15', priority: 2, minZoom: 1.15, fontSize: 9 },
  { text: 'YACHT MARINA', x: 224, z: 65, color: '#38bdf8', priority: 3, minZoom: 1.4, fontSize: 9 },
  { text: 'SOLANA GENERAL HOSPITAL', x: 26, z: 124, color: '#f87171', priority: 2, minZoom: 1.15, fontSize: 9.5 },
  { text: 'WESTGATE VILLAS', x: -272, z: -120, color: '#d9f99d', priority: 3, minZoom: 1.55, fontSize: 9 },
  { text: 'NEON BOARDWALK', x: 158, z: 24, color: '#fde68a', priority: 3, minZoom: 1.85, fontSize: 9 },

  // Fjordur Norse Archipelago & Regions
  { text: 'FJORDUR', x: 1680, z: -1060, color: '#38bdf8', priority: 1, minZoom: 0.8, fontSize: 11 },
  { text: 'VARDILAND', x: 1410, z: -720, color: '#86efac', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'VANNALAND PEAKS', x: 1510, z: -1340, color: '#e2e8f0', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'BALHEIMR VOLCANO', x: 2085, z: -1025, color: '#fb923c', priority: 2, minZoom: 0.95, fontSize: 9.5 },
  { text: 'DEEP FJORD SOUND', x: 1755, z: -810, color: '#7dd3fc', priority: 3, minZoom: 1.4, fontSize: 9 },
];

export function MapModal({
  hud,
  markers,
  activeMissionTarget,
  onSetWaypoint,
  onAutoDriveToWaypoint,
  onClearWaypoint,
  onClose,
}: MapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Interactive Scroll/Pan + Zoom + Auto-Rotate state
  const [zoom, setZoom] = useState(1.25);
  const [centerX, setCenterX] = useState(() => hud.playerX);
  const [centerZ, setCenterZ] = useState(() => hud.playerZ);
  const [autoRotate, setAutoRotate] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origCenterX: number;
    origCenterZ: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origCenterX: 0, origCenterZ: 0 });

  const baseScale = CANVAS_SIZE / WORLD_SPAN;
  const scale = baseScale * zoom;
  const mapRot = autoRotate ? hud.playerYaw - Math.PI : 0;

  const filteredMarkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return markers;
    return markers.filter(
      (m) => m.name.toLowerCase().includes(q) || m.kind.toLowerCase().includes(q) || m.district.toLowerCase().includes(q)
    );
  }, [markers, searchQuery]);

  // Helper: convert world (wx, wz) <-> canvas (sx, sy) under current zoom, pan & rotation
  const worldToScreen = (wx: number, wz: number) => {
    const dx = (wx - centerX) * scale;
    const dy = (wz - centerZ) * scale;
    const c = Math.cos(mapRot);
    const s = Math.sin(mapRot);
    return {
      sx: CANVAS_SIZE / 2 + dx * c - dy * s,
      sy: CANVAS_SIZE / 2 + dx * s + dy * c,
    };
  };

  const screenToWorld = (sx: number, sy: number) => {
    const rx = sx - CANVAS_SIZE / 2;
    const ry = sy - CANVAS_SIZE / 2;
    const c = Math.cos(-mapRot);
    const s = Math.sin(-mapRot);
    const dx = rx * c - ry * s;
    const dy = rx * s + ry * c;
    return {
      wx: centerX + dx / scale,
      wz: centerZ + dy / scale,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(CANVAS_SIZE * dpr) || canvas.height !== Math.round(CANVAS_SIZE * dpr)) {
      canvas.width = Math.round(CANVAS_SIZE * dpr);
      canvas.height = Math.round(CANVAS_SIZE * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Realistic Bathymetric Ocean Background
    const oceanGrad = ctx.createRadialGradient(
      CANVAS_SIZE / 2,
      CANVAS_SIZE / 2,
      40,
      CANVAS_SIZE / 2,
      CANVAS_SIZE / 2,
      CANVAS_SIZE * 0.78
    );
    oceanGrad.addColorStop(0, '#0e4f73');
    oceanGrad.addColorStop(0.65, '#0a3a57');
    oceanGrad.addColorStop(1, '#07273d');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Subtle nautical latitude/longitude grid in screen space
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.05)';
    ctx.lineWidth = 1;
    for (let g = 62; g < CANVAS_SIZE; g += 62) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, CANVAS_SIZE);
      ctx.moveTo(0, g);
      ctx.lineTo(CANVAS_SIZE, g);
      ctx.stroke();
    }

    // 2. Transform into Pan + Zoom + Auto-Rotated World Layer
    ctx.save();
    ctx.translate(CANVAS_SIZE / 2, CANVAS_SIZE / 2);
    ctx.rotate(mapRot);

    const lx = (wx: number) => (wx - centerX) * scale;
    const ly = (wz: number) => (wz - centerZ) * scale;

    const fillLand = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      fill: string,
      coastGlow?: string
    ) => {
      const rx = lx(x1);
      const ry = ly(z1);
      const rw = (x2 - x1) * scale;
      const rh = (z2 - z1) * scale;
      if (coastGlow) {
        ctx.fillStyle = coastGlow;
        ctx.fillRect(rx - 3, ry - 3, rw + 6, rh + 6);
      }
      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, rw, rh);
    };

    // Main Solana Bay / Leonida Landmass with realistic shallow turquoise coastal shelf
    fillLand(-1950, -1800, 174, 1800, '#23272d', 'rgba(56, 189, 248, 0.2)');
    // Harborview East Island
    fillLand(410, -50, 930, 600, '#2a2f36', 'rgba(56, 189, 248, 0.22)');
    // Kong Jungle Sanctuary
    fillLand(-1120, 580, -220, 1380, '#184e30');
    // Extended 3.6 km Mach 1000 Salt Flats & Inner Salt Flats
    fillLand(-1860, -1800, -1580, 1800, '#6b7280');
    fillLand(-1755, -1760, -1685, 1760, '#27272a');
    fillLand(-1260, -1180, -1060, 1180, '#4b5563');

    // 18 km Quantum 10,000 KM/H Hypersonic Speedway & Twin Connectors
    fillLand(-2450, -9000, -2310, 9000, '#0f172a', 'rgba(34, 211, 238, 0.3)');
    fillLand(-2425, -9000, -2335, 9000, '#1e293b');
    fillLand(-2380, -14, -1720, 14, '#334155');
    fillLand(-2380, 1146, -1720, 1174, '#334155');

    // Apex Pro Drift Arena Island
    fillLand(620, -940, 1060, -500, '#2d323a', 'rgba(56, 189, 248, 0.2)');
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1.5, 10 * scale);
    ctx.beginPath();
    ctx.arc(lx(840), ly(-720), 175 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Pinecrest Coastal Forest
    fillLand(-550, -530, -252, 138, '#1a4731');
    // Fort Solana Military Airbase
    fillLand(-545, 140, -255, 515, '#3b2525');
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(lx(-545), ly(140), 290 * scale, 375 * scale);

    // Golden Beach Sand & Dunes Cape
    fillLand(170, -560, 214, 560, '#b59a6a');
    fillLand(170, 170, 285, 465, '#b59a6a');

    // Paloma Bluff Safehouse Peninsula
    fillLand(180, -385, 345, -190, '#165b46', 'rgba(56, 189, 248, 0.18)');

    // STATE OF LEONIDA BIOMES
    // Mount Kalaga Topographic Elevation Rings
    for (const [rad, col] of [
      [255, '#164e31'],
      [185, '#1f643c'],
      [115, '#3f6e33'],
      [55, '#6b7d4b'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(lx(-770), ly(-1330), rad * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grassrivers Swamp & Wetlands Bayou
    fillLand(-380, 630, 110, 1020, '#115e59');
    // Port Gellhorn Industrial Docks
    fillLand(-940, 210, -640, 510, '#3a3d45');
    // Ambrosia Agricultural Heartland & Dirt Oval
    fillLand(-1310, -360, -970, 10, '#6d4c23');
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1.5, 8 * scale);
    ctx.beginPath();
    ctx.ellipse(lx(-1140), ly(-180), 120 * scale, 72 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Leonida Keys Tropical Island Chain + Overwater Bridges
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(2.5, 16 * scale);
    ctx.beginPath();
    ctx.moveTo(lx(185), ly(1140));
    ctx.lineTo(lx(320), ly(1200));
    ctx.lineTo(lx(520), ly(1290));
    ctx.lineTo(lx(720), ly(1380));
    ctx.stroke();
    for (const [ix, iz, ir] of [
      [320, 1200, 82],
      [520, 1290, 88],
      [720, 1380, 76],
    ]) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(lx(ix), ly(iz), (ir + 16) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f7a44';
      ctx.beginPath();
      ctx.arc(lx(ix), ly(iz), ir * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // KERALA, INDIA PENINSULA (Kochi City, Dileeshan's Chaya, Milma, Alleppey Backwaters, Munnar Hills)
    // Kochi-Solana Cable-Stayed Sea Bridge
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(3.5, 22 * scale);
    ctx.beginPath();
    ctx.moveTo(lx(840), ly(-60));
    ctx.lineTo(lx(1090), ly(-60));
    ctx.stroke();

    fillLand(1060, -385, 1785, 265, '#1f7041', 'rgba(56, 189, 248, 0.25)');
    // Munnar Emerald Terraced Tea Hills (elevation bands)
    fillLand(1510, -360, 1780, 245, '#14532d');
    fillLand(1590, -300, 1755, 185, '#166534');
    // Alleppey Backwaters Turquoise Lagoon
    fillLand(1255, -265, 1475, -115, '#0e7490');
    // Kerala Kochi MG Road, Marine Drive & Southern Smart Boulevard
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(2.5, 16 * scale);
    ctx.beginPath();
    ctx.moveTo(lx(1085), ly(-60));
    ctx.lineTo(lx(1655), ly(-60));
    ctx.moveTo(lx(1165), ly(-310));
    ctx.lineTo(lx(1165), ly(200));
    ctx.moveTo(lx(1165), ly(32));
    ctx.lineTo(lx(1435), ly(32));
    ctx.moveTo(lx(1365), ly(-60));
    ctx.lineTo(lx(1365), ly(32));
    ctx.stroke();

    // FJORDUR NORSE ARCHIPELAGO (Vardiland, Vannaland Snow Peaks, Deep Fjord Sound, Balheimr Volcano)
    fillLand(1180, -960, 1620, -490, '#1f6a44', 'rgba(56, 189, 248, 0.24)');
    fillLand(1210, -1660, 1790, -960, '#475569', 'rgba(148, 163, 184, 0.25)');
    // Vannaland Snow-Capped Mountain Elevation Bands
    for (const [cx, cz, rad, col] of [
      [1500, -1330, 240, '#64748b'],
      [1500, -1330, 170, '#cbd5e1'],
      [1500, -1330, 95, '#f8fafc'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(lx(cx), ly(cz), rad * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    // Deep Fjord Sound Glacial Channel
    fillLand(1610, -1100, 1900, -520, '#072a42');
    // Balheimr Volcanic Obsidian Island + Molten Lava Caldera
    fillLand(1890, -1340, 2280, -720, '#27272a', 'rgba(234, 88, 12, 0.28)');
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.arc(lx(2085), ly(-1025), 110 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(lx(2085), ly(-1025), 62 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Fjordur Bridges (Drift Arena Norse Bridge, Kerala Sea-Arch Bridge, & 2 Internal Fjord Spans)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(3, 18 * scale);
    ctx.beginPath();
    ctx.moveTo(lx(1055), ly(-720));
    ctx.lineTo(lx(1235), ly(-720));
    ctx.moveTo(lx(1505), ly(-375));
    ctx.lineTo(lx(1505), ly(-510));
    ctx.moveTo(lx(1590), ly(-860));
    ctx.lineTo(lx(1920), ly(-860));
    ctx.moveTo(lx(1650), ly(-1160));
    ctx.lineTo(lx(1940), ly(-1120));
    ctx.stroke();

    // 9km Grand Ring Autobahn Loop
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(2.6, 18 * scale);
    ctx.strokeRect(lx(-1160), ly(-1020), 2200 * scale, 2040 * scale);

    // Avengers Tower Stark Plaza (395, -490)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(lx(395), ly(-490), 58 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.5, 5 * scale);
    ctx.stroke();

    // Titan Kaiju Battle Arena Stadium (665, -255)
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(lx(665), ly(-255), 104 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = Math.max(2, 8 * scale);
    ctx.stroke();

    // Expanded Solana International Airport Twin Runways
    fillLand(-200, 345, 135, 385, '#334155');
    fillLand(-200, 425, 135, 465, '#334155');

    // Golden Coast Yacht Marina Pier
    fillLand(195, 50, 248, 80, '#475569');

    // Dual-Track Express Railway Viaduct (z = -242, x: -260..1200) + Kochi Spur
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = Math.max(1.8, 6 * scale);
    ctx.beginPath();
    ctx.moveTo(lx(-260), ly(-242));
    ctx.lineTo(lx(1200), ly(-242));
    ctx.lineTo(lx(1180), ly(-165));
    ctx.stroke();

    // Core Vice City / Solana Bay Road Network
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(2, 13 * scale);
    for (const rx of ROAD_X) {
      const cx = lx(rx);
      ctx.beginPath();
      ctx.moveTo(cx, ly(-255));
      ctx.lineTo(cx, ly(255));
      ctx.stroke();
    }
    for (const rz of ROAD_Z) {
      const cy = ly(rz);
      ctx.beginPath();
      ctx.moveTo(lx(-255), cy);
      ctx.lineTo(lx(168), cy);
      ctx.stroke();
    }

    // Active GPS Waypoint Route Line
    if (hud.customWaypoint) {
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(lx(hud.playerX), ly(hud.playerZ));
      ctx.lineTo(lx(hud.customWaypoint.x), ly(hud.customWaypoint.z));
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // end rotated world geometry

    // 3. Draw Landmark Pins in Upright Screen Space
    for (const m of markers) {
      const { sx, sy } = worldToScreen(m.x, m.z);
      if (sx < -12 || sx > CANVAS_SIZE + 12 || sy < -12 || sy > CANVAS_SIZE + 12) continue;
      const isHighlight =
        m.id === 'm_dileeshan_chaya' ||
        m.id === 'm_milma_booth' ||
        m.id === 'm_kerala_bjp' ||
        m.id === 'm_mach_10000';
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(sx, sy, isHighlight ? 5 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 3b. Roaming Fjordur Dinosaurs (visible when zoomed in or scanning Fjordur)
    if (zoom >= 1.15) {
      for (const e of hud.minimapEntities) {
        if (e.kind !== 'dino') continue;
        const { sx, sy } = worldToScreen(e.x, e.z);
        if (sx < -8 || sx > CANVAS_SIZE + 8 || sy < -8 || sy > CANVAS_SIZE + 8) continue;
        ctx.fillStyle = e.color || '#38bdf8';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 4. Decluttered Upright Labels with Strict Bounding-Box Collision Avoidance!
    const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const sortedLabels = [...MAP_LABELS].sort((a, b) => a.priority - b.priority);

    const tryDrawLabel = (text: string, sx: number, sy: number, color: string, size: number, force = false) => {
      if (sx < 24 || sx > CANVAS_SIZE - 24 || sy < 20 || sy > CANVAS_SIZE - 20) return false;
      ctx.font = `700 ${size}px "Plus Jakarta Sans", sans-serif`;
      const metrics = ctx.measureText(text);
      const padX = 7;
      const padY = 5;
      const bw = metrics.width + padX * 2;
      const bh = size + padY * 2;
      const box = {
        x1: sx - bw / 2,
        y1: sy - bh / 2,
        x2: sx + bw / 2,
        y2: sy + bh / 2,
      };
      if (!force) {
        for (const other of placedBoxes) {
          if (box.x1 < other.x2 && box.x2 > other.x1 && box.y1 < other.y2 && box.y2 > other.y1) {
            return false; // Skip overlapping label so map text NEVER looks crowded!
          }
        }
      }
      placedBoxes.push(box);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(9, 9, 11, 0.92)';
      ctx.strokeText(text, sx, sy);
      ctx.fillStyle = color;
      ctx.fillText(text, sx, sy);
      return true;
    };

    for (const lbl of sortedLabels) {
      if (zoom < lbl.minZoom) continue;
      const { sx, sy } = worldToScreen(lbl.x, lbl.z);
      tryDrawLabel(lbl.text, sx, sy, lbl.color, lbl.fontSize ?? 9.5);
    }

    // Friendly King Kong Marker
    if (typeof hud.kongX === 'number' && typeof hud.kongZ === 'number') {
      const { sx, sy } = worldToScreen(hud.kongX, hud.kongZ);
      if (sx > -16 && sx < CANVAS_SIZE + 16 && sy > -16 && sy < CANVAS_SIZE + 16) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        tryDrawLabel('KING KONG', sx, sy - 15, '#fbbf24', 9, true);
      }
    }

    // Godzilla Kaiju Marker
    if (typeof hud.godzillaX === 'number' && typeof hud.godzillaZ === 'number') {
      const { sx, sy } = worldToScreen(hud.godzillaX, hud.godzillaZ);
      if (sx > -16 && sx < CANVAS_SIZE + 16 && sy > -16 && sy < CANVAS_SIZE + 16) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#cffafe';
        ctx.beginPath();
        ctx.arc(sx, sy, 4.8, 0, Math.PI * 2);
        ctx.fill();
        tryDrawLabel('SPACEGODZILLA', sx, sy - 16, '#e879f9', 9, true);
      }
    }

    // Live Online Multiplayer Players & Supply Crates
    for (const e of hud.minimapEntities) {
      if (e.kind === 'supply_crate') {
        const { sx, sy } = worldToScreen(e.x, e.z);
        if (sx < -16 || sx > CANVAS_SIZE + 16 || sy < -16 || sy > CANVAS_SIZE + 16) continue;
        ctx.fillStyle = e.color || '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 6);
        ctx.lineTo(sx + 6, sy);
        ctx.lineTo(sx, sy + 6);
        ctx.lineTo(sx - 6, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (e.kind === 'remote_player') {
        const { sx, sy } = worldToScreen(e.x, e.z);
        if (sx < -16 || sx > CANVAS_SIZE + 16 || sy < -16 || sy > CANVAS_SIZE + 16) continue;
        ctx.fillStyle = e.color || '#22d3ee';
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        if (e.label) {
          tryDrawLabel(e.label.toUpperCase(), sx, sy - 12, '#67e8f9', 8.5, true);
        }
      }
    }

    // Active Mission Marker
    if (activeMissionTarget) {
      const { sx, sy } = worldToScreen(activeMissionTarget.x, activeMissionTarget.z);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Custom GPS Waypoint Pin
    if (hud.customWaypoint) {
      const { sx, sy } = worldToScreen(hud.customWaypoint.x, hud.customWaypoint.z);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
      ctx.fill();
      tryDrawLabel(hud.customWaypoint.label.toUpperCase(), sx, sy - 16, '#67e8f9', 9, true);
    }

    // Live Player Directional Arrow
    const { sx: px, sy: py } = worldToScreen(hud.playerX, hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(autoRotate ? 0 : -hud.playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp Rotating Compass Rose (Top-Right of Map Canvas)
    const compassX = CANVAS_SIZE - 34;
    const compassY = 34;
    ctx.save();
    ctx.translate(compassX, compassY);
    ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.rotate(mapRot);
    // North needle (red/gold)
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#71717a';
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 8px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -16);
    ctx.restore();

    ctx.restore();
  }, [hud, markers, activeMissionTarget, zoom, centerX, centerZ, autoRotate, mapRot, scale]);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => Math.max(0.55, Math.min(4.8, Number((z * factor).toFixed(3)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origCenterX: centerX,
      origCenterZ: centerZ,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dsx = ((e.clientX - d.startX) / rect.width) * CANVAS_SIZE;
    const dsy = ((e.clientY - d.startY) / rect.height) * CANVAS_SIZE;
    if (Math.hypot(dsx, dsy) > 5) {
      d.moved = true;
    }
    if (!d.moved) return;

    // Rotate screen drag delta back into world coordinates so scrolling feels 1:1 natural even when auto-rotated!
    const c = Math.cos(-mapRot);
    const s = Math.sin(-mapRot);
    const worldDx = (dsx * c - dsy * s) / scale;
    const worldDz = (dsx * s + dsy * c) / scale;
    setCenterX(Math.max(-2650, Math.min(2350, d.origCenterX - worldDx)));
    setCenterZ(Math.max(-9050, Math.min(9050, d.origCenterZ - worldDz)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    const wasMoved = d.moved;
    d.active = false;
    setIsDragging(false);

    if (!wasMoved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
      const sy = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
      const { wx, wz } = screenToWorld(sx, sy);
      const rx = Math.round(wx);
      const rz = Math.round(wz);
      onSetWaypoint(rx, rz, `GPS Pin (${rx}, ${rz})`);
    }
  };

  const focusLocation = (x: number, z: number, targetZoom = 2.4) => {
    setCenterX(x);
    setCenterZ(z);
    setZoom(targetZoom);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/90 p-2.5 sm:p-5">
      <div className="w-full max-w-6xl rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-zinc-800">
          <div className="min-w-0">
            <h2 className="font-gta text-2xl sm:text-3xl tracking-wider text-zinc-100 truncate leading-none">
              LEONIDA, VICE CITY, KERALA &amp; FJORDUR GPS
            </h2>
            <p className="font-gta-sub text-xs text-zinc-400 tracking-wide mt-0.5">
              Drag to scroll · Mouse wheel to zoom · Click anywhere to drop a pin &amp; launch Hyper-Driver
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hud.customWaypoint && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onAutoDriveToWaypoint(
                      hud.customWaypoint!.x,
                      hud.customWaypoint!.z,
                      hud.customWaypoint!.label
                    )
                  }
                  className="px-3 py-1.5 text-xs font-bold rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-950 flex items-center gap-1.5 whitespace-nowrap shadow-md cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>Hyper-Drive Here [J]</span>
                </button>
                <button
                  type="button"
                  onClick={onClearWaypoint}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 whitespace-nowrap"
                >
                  Clear Pin
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden">
          {/* Interactive Scrollable, Zoomable, Auto-Rotating Satellite Map */}
          <div className="relative flex-1 flex flex-col items-center justify-center p-3 sm:p-4 bg-zinc-900/50 shrink-0 gap-2.5">
            {/* Crisp Map Controls Bar */}
            <div className="w-full max-w-[560px] flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAutoRotate((r) => !r)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                    autoRotate
                      ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{autoRotate ? 'Auto-Rotate' : 'North-Up'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(hud.playerX, hud.playerZ, Math.max(zoom, 1.5))}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Me</span>
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(26, 102, 2.8)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-red-500/45 bg-red-950/60 hover:bg-red-900/70 text-red-200 text-[11px] font-semibold cursor-pointer"
                >
                  Hospital
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(1225, -58, 2.7)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-emerald-500/40 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                >
                  Kerala
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(1286, -70, 2.8)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-orange-500/45 bg-orange-950/60 hover:bg-orange-900/70 text-orange-200 text-[11px] font-semibold cursor-pointer"
                >
                  BJP Kerala
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(-2380, -8400, 1.3)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-cyan-500/45 bg-cyan-950/65 hover:bg-cyan-900/75 text-cyan-200 text-[11px] font-semibold cursor-pointer"
                >
                  10K Track
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(1650, -980, 1.45)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-sky-500/45 bg-sky-950/65 hover:bg-sky-900/75 text-sky-200 text-[11px] font-semibold cursor-pointer"
                >
                  Fjordur
                </button>
                <button
                  type="button"
                  onClick={() => focusLocation(0, 0, 1.0)}
                  className="min-h-[36px] px-2.5 py-1 rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-[11px] font-semibold cursor-pointer"
                >
                  World
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.55, Number((z / 1.25).toFixed(2))))}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 cursor-pointer"
                  aria-label="Zoom Out"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-1.5 text-[11px] font-mono-tabular text-zinc-300 min-w-[40px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(4.8, Number((z * 1.25).toFixed(2))))}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 cursor-pointer"
                  aria-label="Zoom In"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              onWheel={handleWheel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full max-w-[340px] sm:max-w-[560px] aspect-square rounded-lg border border-zinc-700 shadow-inner touch-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            />
          </div>

          {/* Searchable Landmark Directory */}
          <div className="w-full lg:w-84 border-t lg:border-t-0 lg:border-l border-zinc-800 flex flex-col lg:overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 space-y-2">
              <div className="font-gta text-base tracking-wider text-zinc-200 flex items-center justify-between">
                <span>HOSPITAL, SHOPS &amp; LANDMARKS</span>
                <span className="font-mono-tabular text-xs text-zinc-500">{filteredMarkers.length}</span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Hospital, Pharmacy, Dileeshan..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/70"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {filteredMarkers.map((m) => (
                <div
                  key={m.id}
                  className="w-full px-2.5 py-2 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800/80 flex items-center justify-between gap-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      focusLocation(m.x, m.z, 2.6);
                      onSetWaypoint(m.x, m.z, m.name);
                    }}
                    className="flex-1 text-left flex items-center gap-2.5 min-w-0 cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-100 truncate">{m.name}</div>
                      <div className="text-[11px] text-zinc-400 capitalize">
                        {m.kind.replace('_', ' ')} {m.interiorId ? '· Enterable' : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAutoDriveToWaypoint(m.x, m.z, m.name)}
                    title={`High-Speed Zero-Collision Auto-Drive to ${m.name}`}
                    className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-400 hover:text-zinc-950 text-amber-300 border border-amber-400/40 text-[10px] font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Go</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      focusLocation(m.x, m.z, 2.6);
                      onSetWaypoint(m.x, m.z, m.name);
                    }}
                    title={`Pin & Focus ${m.name}`}
                    className="p-1 text-zinc-400 hover:text-white shrink-0 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="px-4 py-2.5 border-t border-zinc-800 text-[11px] text-zinc-400 flex items-center gap-4">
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
