import * as THREE from 'three';

export interface FacadeTextureBundle {
  map: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

export interface ProceduralTextureSet {
  roadAsphalt: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadCrosswalk: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  grassTurf: THREE.CanvasTexture;
  forestDirt: THREE.CanvasTexture;
  militaryConcrete: THREE.CanvasTexture;
  beachSand: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  runwayTarmac: THREE.CanvasTexture;
  parkingConcrete: THREE.CanvasTexture;
  facades: {
    downtown: FacadeTextureBundle;
    artDeco: FacadeTextureBundle;
    residential: FacadeTextureBundle;
    industrial: FacadeTextureBundle;
    civic: FacadeTextureBundle;
    villa: FacadeTextureBundle;
  };
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAniso, 16);
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Linear colorSpace for normalMap / roughnessMap!
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAniso, 16);
  tex.needsUpdate = true;
  return tex;
}

// Convert a grayscale height canvas into a crisp tangent-space normal map
function createNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hctx = heightCanvas.getContext('2d')!;
  const src = hctx.getImageData(0, 0, w, h).data;

  const [outC, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const d = sample(x, y + 1);
      const dx = (l - r) * strength;
      const dy = (u - d) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return finalizeDataTex(outC, maxAniso, repeatX, repeatY);
}

function createRoadTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const [c, ctx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(512, 512);
  const [rc, rctx] = makeCanvas(512, 512);

  // Base dark asphalt
  ctx.fillStyle = '#23262d';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#d4d4d4'; // ~0.83 dry roughness
  rctx.fillRect(0, 0, 512, 512);

  // Fine asphalt stone aggregate
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 24000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 24 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);

    if (i < 10000) {
      const hv = 100 + Math.floor(rand() * 55);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x * 0.5, y * 0.5, 2, 2);
    }
  }

  // Subtle puddle / polished wear patches in roughness map (creates GTA V wet asphalt sheen!)
  for (let i = 0; i < 36; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rad = 22 + rand() * 54;
    const grad = rctx.createRadialGradient(px, py, 2, px, py, rad);
    grad.addColorStop(0, 'rgba(38, 38, 38, 0.85)');
    grad.addColorStop(1, 'rgba(212, 212, 212, 0)');
    rctx.fillStyle = grad;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  // Tire wear tracks (slightly darker & smoother)
  ctx.fillStyle = 'rgba(12, 14, 18, 0.28)';
  ctx.fillRect(190, 0, 110, size);
  ctx.fillRect(724, 0, 110, size);
  rctx.fillStyle = 'rgba(130, 130, 130, 0.35)';
  rctx.fillRect(95, 0, 55, 512);
  rctx.fillRect(362, 0, 55, 512);

  // Realistic tar repair cracks
  ctx.strokeStyle = 'rgba(14, 15, 19, 0.72)';
  ctx.lineWidth = 3;
  hctx.strokeStyle = '#383838';
  hctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    let cx = 60 + rand() * 900;
    let cy = rand() * size;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx * 0.5, cy * 0.5);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 90;
      cy += 20 + rand() * 55;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx * 0.5, cy * 0.5);
    }
    ctx.stroke();
    hctx.stroke();
  }

  // Storm drain grates along gutter edges
  ctx.fillStyle = '#18181b';
  for (let y = 120; y < size; y += 512) {
    ctx.fillRect(28, y, 22, 46);
    ctx.fillRect(size - 50, y + 256, 22, 46);
    ctx.fillStyle = '#3f3f46';
    for (let gy = 0; gy < 40; gy += 8) {
      ctx.fillRect(30, y + 3 + gy, 18, 3);
      ctx.fillRect(size - 48, y + 259 + gy, 18, 3);
    }
    ctx.fillStyle = '#18181b';
  }

  // Crisp edge white lines
  ctx.fillStyle = '#e4e4e7';
  ctx.fillRect(22, 0, 12, size);
  ctx.fillRect(size - 34, 0, 12, size);

  // Center double yellow lines with slight weathering
  ctx.fillStyle = '#facc15';
  ctx.fillRect(496, 0, 12, size);
  ctx.fillRect(516, 0, 12, size);

  // Dashed lane dividers + reflective road studs (cat's eyes)
  ctx.fillStyle = '#f4f4f5';
  for (let y = 24; y < size; y += 128) {
    ctx.fillRect(264, y, 10, 60);
    ctx.fillRect(750, y, 10, 60);
    // Raised yellow reflector in center
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(508, y + 20, 8, 8);
    ctx.fillStyle = '#f4f4f5';
  }

  return {
    map: finalizeColorTex(c, maxAniso, 1, 1),
    normal: createNormalFromHeight(hc, 2.2, maxAniso, 1, 1),
    roughness: finalizeDataTex(rc, maxAniso, 1, 1),
  };
}

function createCrosswalkTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#23262d';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#f4f4f5';
  for (let x = 32; x < 480; x += 68) {
    ctx.fillRect(x, 42, 38, 428);
  }
  return finalizeColorTex(c, maxAniso, 1, 1);
}

function createSidewalkTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const [hc, hctx] = makeCanvas(256, 256);

  ctx.fillStyle = '#a8aeb8';
  ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#c8c8c8';
  hctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 5000; i++) {
    const v = 148 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v - 3})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Warm Miami/Vice limestone tile grout seams
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 4;
  hctx.strokeStyle = '#303030';
  hctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();

    const hi = i * 0.5;
    hctx.beginPath();
    hctx.moveTo(hi, 0);
    hctx.lineTo(hi, 256);
    hctx.stroke();
    hctx.beginPath();
    hctx.moveTo(0, hi);
    hctx.lineTo(256, hi);
    hctx.stroke();
  }

  return {
    map: finalizeColorTex(c, maxAniso, 1, 1),
    normal: createNormalFromHeight(hc, 1.8, maxAniso, 1, 1),
  };
}

function createWaterNormalTex(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [hc, hctx] = makeCanvas(size, size);
  const img = hctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      // Seamless multi-frequency ocean ripples
      const wave =
        Math.sin(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 3 - v * 5) * 0.25 +
        Math.sin(u * 8 + v * 7) * 0.2 +
        Math.cos(u * 12 - v * 9) * 0.12;
      const val = Math.max(0, Math.min(255, Math.round((wave * 0.5 + 0.5) * 255)));
      const idx = (y * size + x) * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  hctx.putImageData(img, 0, 0);
  return createNormalFromHeight(hc, 2.4, maxAniso, 34, 34);
}

function createGrassTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#33693b';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const g = 88 + Math.floor(Math.random() * 52);
    const r = 42 + Math.floor(Math.random() * 28);
    const b = 42 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
  }
  return finalizeColorTex(c, maxAniso, 14, 14);
}

function createForestDirtTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4e3c29';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const delta = Math.floor((Math.random() - 0.5) * 32);
    ctx.fillStyle = `rgb(${78 + delta},${60 + delta},${41 + delta})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  return finalizeColorTex(c, maxAniso, 18, 18);
}

function createMilitaryConcreteTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4b5058';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#373b42';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Yellow hazard corner markings
  ctx.fillStyle = '#eab308';
  ctx.fillRect(16, 16, 48, 8);
  ctx.fillRect(16, 16, 8, 48);
  return finalizeColorTex(c, maxAniso, 10, 10);
}

function createBeachSandTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#ebd4a7';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle wind-swept sand ripples
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = 'rgba(205, 178, 130, 0.18)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 12000; i++) {
    const delta = Math.floor((Math.random() - 0.5) * 28);
    ctx.fillStyle = `rgb(${232 + delta},${210 + delta},${164 + delta})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  return finalizeColorTex(c, maxAniso, 12, 20);
}

function createRunwayTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#292d35';
  ctx.fillRect(0, 0, 512, 512);
  // Rubber tire skid marks near centerline
  ctx.fillStyle = 'rgba(12, 12, 16, 0.35)';
  ctx.fillRect(185, 0, 40, 512);
  ctx.fillRect(285, 0, 40, 512);

  ctx.fillStyle = '#f4f4f5';
  ctx.fillRect(16, 0, 12, 512);
  ctx.fillRect(484, 0, 12, 512);
  for (let y = 24; y < 512; y += 96) {
    ctx.fillRect(246, y, 20, 56);
  }
  return finalizeColorTex(c, maxAniso, 1, 5);
}

function createParkingConcreteTex(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#474c56';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 64 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, 208, 464);
  ctx.strokeRect(280, 24, 208, 464);
  return finalizeColorTex(c, maxAniso, 4, 4);
}

function createBuildingFacade(
  maxAniso: number,
  opts: {
    wallBase: string;
    trimColor: string;
    windowDayTop: string;
    windowDayBot: string;
    windowNightColors: string[];
    cols: number;
    rows: number;
    litChance: number;
    corrugated?: boolean;
    balconies?: boolean;
    glassTower?: boolean;
  }
): FacadeTextureBundle {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, ectx] = makeCanvas(512, 512);
  const [hc, hctx] = makeCanvas(256, 256);
  const [rc, rctx] = makeCanvas(256, 256);

  ctx.fillStyle = opts.wallBase;
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = '#c0c0c0';
  hctx.fillRect(0, 0, 256, 256);
  // Concrete/stucco walls are matte (roughness ~0.78), glass windows are mirror-glossy (~0.12)!
  rctx.fillStyle = opts.glassTower ? '#707070' : '#c8c8c8';
  rctx.fillRect(0, 0, 256, 256);

  // Subtle architectural wall texture grain
  let seed = opts.cols * 41 + opts.rows * 23;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3200; i++) {
    const a = rand() * 0.08;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }

  if (opts.corrugated) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    hctx.fillStyle = '#707070';
    for (let x = 0; x < 512; x += 16) {
      ctx.fillRect(x, 0, 6, 512);
      hctx.fillRect(x * 0.5, 0, 3, 256);
    }
  }

  const cellW = 512 / opts.cols;
  const cellH = 512 / opts.rows;

  // Floor cornices / spandrel ledges
  ctx.fillStyle = opts.trimColor;
  hctx.fillStyle = '#f5f5f5';
  for (let r = 0; r < opts.rows; r++) {
    ctx.fillRect(0, r * cellH, 512, opts.glassTower ? 7 : 6);
    hctx.fillRect(0, r * cellH * 0.5, 256, 4);
    // Shadow cast under ledge
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, r * cellH + 6, 512, 4);
    ctx.fillStyle = opts.trimColor;
  }

  // Vertical mullions for glass towers
  if (opts.glassTower) {
    ctx.fillStyle = opts.trimColor;
    for (let col = 0; col < opts.cols; col++) {
      ctx.fillRect(col * cellW - 2, 0, 4, 512);
    }
  }

  for (let r = 0; r < opts.rows; r++) {
    for (let col = 0; col < opts.cols; col++) {
      const padX = opts.glassTower ? cellW * 0.08 : cellW * 0.16;
      const padY = opts.glassTower ? cellH * 0.16 : cellH * 0.22;
      const wx = col * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 1.65;

      // Recessed window frame in height map
      hctx.fillStyle = '#484848';
      hctx.fillRect(wx * 0.5, wy * 0.5, ww * 0.5, wh * 0.5);
      // Glossy glass in roughness map
      rctx.fillStyle = '#242424';
      rctx.fillRect(wx * 0.5, wy * 0.5, ww * 0.5, wh * 0.5);

      // Outer frame
      ctx.fillStyle = '#18181b';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      // Day reflective sky-gradient glass
      const grad = ctx.createLinearGradient(wx, wy, wx + ww * 0.3, wy + wh);
      grad.addColorStop(0, opts.windowDayTop);
      grad.addColorStop(0.55, opts.windowDayBot);
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(wx, wy, ww, wh);

      // Interior blinds / curtains hint
      if (rand() < 0.45) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(wx, wy, ww, wh * (0.25 + rand() * 0.35));
      }

      // Diagonal glass sky reflection streak
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.48, wy);
      ctx.lineTo(wx + ww * 0.15, wy + wh);
      ctx.lineTo(wx, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Art Deco / Resort balcony railing
      if (opts.balconies) {
        ctx.fillStyle = opts.trimColor;
        ctx.fillRect(wx - 4, wy + wh - 6, ww + 8, 8);
        hctx.fillStyle = '#ffffff';
        hctx.fillRect((wx - 4) * 0.5, (wy + wh - 6) * 0.5, (ww + 8) * 0.5, 4);
      }

      // Night lit room with warm ceiling glow gradient
      if (rand() < opts.litChance) {
        const nc =
          opts.windowNightColors[Math.floor(rand() * opts.windowNightColors.length)];
        const ngrad = ectx.createLinearGradient(wx, wy, wx, wy + wh);
        ngrad.addColorStop(0, nc);
        ngrad.addColorStop(1, '#332b24');
        ectx.fillStyle = ngrad;
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }
    }
  }

  return {
    map: finalizeColorTex(c, maxAniso, 1, 1),
    emissive: finalizeColorTex(ec, maxAniso, 1, 1),
    normal: createNormalFromHeight(hc, 2.0, maxAniso, 1, 1),
    roughness: finalizeDataTex(rc, maxAniso, 1, 1),
  };
}

export function createNeonSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  // Real-world matte architectural commercial signboard (brushed fascia, subtle framing, zero neon glow)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 160);
  bgGrad.addColorStop(0, bgHex);
  bgGrad.addColorStop(1, '#18181b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle architectural brushed grain
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < 160; y += 8) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Clean metallic / painted border trim
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 136);

  // Crisp real-world painted/mounted storefront lettering
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = accentHex;
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBillboardTexture(
  headline: string,
  tagline: string,
  gradTop: string,
  gradBot: string,
  accent: string
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  // Realistic matte California outdoor print billboard (editorial layout, zero synthwave neon)
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, gradTop);
  grad.addColorStop(1, gradBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Minimal clean architectural diagonal band
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.moveTo(330, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 256);
  ctx.lineTo(260, 256);
  ctx.closePath();
  ctx.fill();

  // Accent bar on left margin
  ctx.fillStyle = accent;
  ctx.fillRect(26, 62, 6, 124);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(headline, 46, 112);

  ctx.fillStyle = accent;
  ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(tagline, 46, 158);

  // Matte steel billboard frame border
  ctx.strokeStyle = 'rgba(24,24,27,0.65)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 246);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const road = createRoadTextures(maxAniso);
  const roadCrosswalk = createCrosswalkTex(maxAniso);
  const sidewalk = createSidewalkTextures(maxAniso);
  const grassTurf = createGrassTex(maxAniso);
  const forestDirt = createForestDirtTex(maxAniso);
  const militaryConcrete = createMilitaryConcreteTex(maxAniso);
  const beachSand = createBeachSandTex(maxAniso);
  const waterNormal = createWaterNormalTex(maxAniso);
  const runwayTarmac = createRunwayTex(maxAniso);
  const parkingConcrete = createParkingConcreteTex(maxAniso);

  const downtown = createBuildingFacade(maxAniso, {
    wallBase: '#3c434d',
    trimColor: '#5c6470',
    windowDayTop: '#6c8094',
    windowDayBot: '#293542',
    windowNightColors: ['#f3dfab', '#dce5ef', '#ead29c', '#e6edf4'],
    cols: 8,
    rows: 10,
    litChance: 0.56,
    glassTower: true,
  });

  const artDeco = createBuildingFacade(maxAniso, {
    wallBase: '#e8dfd1',
    trimColor: '#bfa98e',
    windowDayTop: '#5f7386',
    windowDayBot: '#283440',
    windowNightColors: ['#f3dfb0', '#e8cda0', '#f4ead2'],
    cols: 6,
    rows: 8,
    litChance: 0.58,
    balconies: true,
  });

  const residential = createBuildingFacade(maxAniso, {
    wallBase: '#d8d2c9',
    trimColor: '#9e978d',
    windowDayTop: '#6d7b8a',
    windowDayBot: '#2d3744',
    windowNightColors: ['#f2dca4', '#ebd19e', '#f5ebd0'],
    cols: 5,
    rows: 6,
    litChance: 0.52,
    balconies: true,
  });

  const industrial = createBuildingFacade(maxAniso, {
    wallBase: '#525257',
    trimColor: '#3d3d42',
    windowDayTop: '#4c5662',
    windowDayBot: '#222933',
    windowNightColors: ['#e8c67d', '#e5e7eb'],
    cols: 4,
    rows: 3,
    litChance: 0.35,
    corrugated: true,
  });

  const civic = createBuildingFacade(maxAniso, {
    wallBase: '#e2e5e9',
    trimColor: '#bec5ce',
    windowDayTop: '#677c90',
    windowDayBot: '#2c3c4c',
    windowNightColors: ['#e8eef5', '#f5f5f4', '#dce6f0'],
    cols: 6,
    rows: 5,
    litChance: 0.62,
  });

  const villa = createBuildingFacade(maxAniso, {
    wallBase: '#efe7da',
    trimColor: '#c9b396',
    windowDayTop: '#687d8f',
    windowDayBot: '#2a3947',
    windowNightColors: ['#f3dfab', '#ebd09e'],
    cols: 4,
    rows: 3,
    litChance: 0.56,
    balconies: true,
  });

  const allTextures: THREE.Texture[] = [
    road.map,
    road.normal,
    road.roughness,
    roadCrosswalk,
    sidewalk.map,
    sidewalk.normal,
    grassTurf,
    forestDirt,
    militaryConcrete,
    beachSand,
    waterNormal,
    runwayTarmac,
    parkingConcrete,
    ...[downtown, artDeco, residential, industrial, civic, villa].flatMap((f) => [
      f.map,
      f.emissive,
      f.normal,
      f.roughness,
    ]),
  ];

  return {
    roadAsphalt: road.map,
    roadNormal: road.normal,
    roadRoughness: road.roughness,
    roadCrosswalk,
    sidewalkTile: sidewalk.map,
    sidewalkNormal: sidewalk.normal,
    grassTurf,
    forestDirt,
    militaryConcrete,
    beachSand,
    waterNormal,
    runwayTarmac,
    parkingConcrete,
    facades: { downtown, artDeco, residential, industrial, civic, villa },
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
