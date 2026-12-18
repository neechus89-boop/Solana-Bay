import * as THREE from 'three';
import { AABBCollider, MapMarker } from './types';
import { DestructibleBuilding, SpatialChunk, WATER_LEVEL } from './WorldManager';
import { ProceduralTextureSet } from './textures';

export interface FjordurBuildContext {
  worldGroup: THREE.Group;
  colliders: AABBCollider[];
  buildings: DestructibleBuilding[];
  markers: MapMarker[];
  spatialChunks: SpatialChunk[];
  neonMaterials: THREE.MeshStandardMaterial[];
  textures: ProceduralTextureSet;
}

export type FjordurSubBiome = 'vardiland' | 'vannaland' | 'balheimr' | 'fjord_water' | null;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * ARK: Survival Evolved — Fjordur Norse Archipelago & Mainland
 * Seamlessly placed in the Northeast Ocean Quadrant (x: 1180..2280, z: -1680..-460)
 * adjacent to Apex Pro Drift Arena (West), Kerala / Munnar (South), and Vice City (Southwest).
 *
 * Connected via:
 *  - Norse Timber & Basalt Bridge from Apex Drift Arena (x: 1055..1235, z = -720)
 *  - Natural Sea-Arch Stone Bridge from Northern Kerala (x = 1505, z: -505..-375)
 *  - Internal Natural Basalt Bridges connecting Vardiland <-> Vannaland <-> Balheimr
 *
 * Sub-Zones:
 *  1. Vardiland (Lush green valleys, Viking longhouses, glowing runestones, waterfalls)
 *  2. Vannaland (Snow-capped alpine peaks, basalt cliffs, Norse stone ruins, snowfall)
 *  3. Deep Fjord Sound (Seabed plunging to -22m for Megalodon & Mosasaurus 3D swimming)
 *  4. Balheimr (Volcanic obsidian island, lava-filled caverns, magma rivers, rising embers)
 */
export class FjordurRegion {
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTex: THREE.Texture[] = [];
  private waterfallTex: THREE.CanvasTexture | null = null;
  private lavaMats: THREE.MeshStandardMaterial[] = [];
  private runeRings: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private mistRings: { mesh: THREE.Mesh; phase: number }[] = [];

  constructor(ctx: FjordurBuildContext) {
    this.buildConnectorBridges(ctx);
    this.buildFjordurTerrainAndWater(ctx);
    this.buildVardilandLandmarks(ctx);
    this.buildVannalandPeaksAndRuins(ctx);
    this.buildBalheimrVolcanicCaverns(ctx);
    this.buildWaterfallsAndRunestones(ctx);
    this.buildInstancedNordicPines(ctx);
    this.registerMapMarkers(ctx);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  /**
   * Exact analytical terrain height for Fjordur + bridges.
   * Returns null outside Fjordur so existing Vice City, Drift Arena, Kerala, and Leonida terrain is untouched.
   */
  public static getGroundHeight(x: number, z: number): number | null {
    // 1. Norse Timber & Basalt Connector Bridge from Apex Pro Drift Arena (x: 1055..1235, z: -735..-705)
    if (x >= 1055 && x <= 1235 && z >= -735 && z <= -705) {
      const t = (x - 1055) / 180;
      const arch = Math.sin(t * Math.PI) * 5.2;
      return THREE.MathUtils.lerp(0.0, 5.2, t) + arch;
    }

    // 2. Natural Sea-Arch Bridge from Northern Kerala (x: 1480..1530, z: -510..-375)
    if (x >= 1480 && x <= 1530 && z >= -510 && z <= -375) {
      const t = (-375 - z) / 135; // 0 at Kerala north edge -> 1 at Vardiland south bluff
      const arch = Math.sin(t * Math.PI) * 6.5;
      return THREE.MathUtils.lerp(1.2, 5.4, t) + arch;
    }

    // 3. Internal Natural Basalt Bridge: Vardiland <-> Balheimr (x: 1605..1900, z: -832..-796)
    if (x >= 1605 && x <= 1900 && z >= -832 && z <= -796) {
      const t = (x - 1605) / 295;
      const arch = Math.sin(t * Math.PI) * 9.5;
      return 6.2 + arch;
    }

    // 4. Internal Natural Basalt Bridge: Vannaland <-> Balheimr (x: 1745..1925, z: -1192..-1154)
    if (x >= 1745 && x <= 1925 && z >= -1192 && z <= -1154) {
      const t = (x - 1745) / 180;
      const arch = Math.sin(t * Math.PI) * 8.0;
      return 8.5 + arch;
    }

    // 5. Main Fjordur Archipelago & Mainland Bounding Box (x: 1170..2290, z: -1690..-455)
    if (x < 1170 || x > 2290 || z < -1690 || z > -455) {
      return null;
    }

    return FjordurRegion.computeBaseTerrainHeight(x, z);
  }

  /**
   * Underlying terrain height WITHOUT bridges (used to sculpt the continuous Fjordur seabed & mountains
   * cleanly beneath natural arches so swimmers can glide underneath the bridges!).
   */
  public static computeBaseTerrainHeight(x: number, z: number): number {
    // Deep fjord seabed baseline (-22m below sea level so Megalodon & Mosasaurus have huge 3D depth)
    let h = -22.0;

    // A) VARDILAND — Lush emerald Norse valley island (center ~1405, -735, radius ~230x235)
    const vDx = (x - 1405) / 228;
    const vDz = (z - -735) / 238;
    const vDist = Math.hypot(vDx, vDz);
    if (vDist < 1.18) {
      const mask = 1 - smoothstep(0.62, 1.15, vDist);
      const ridge =
        Math.sin(x * 0.017) * Math.cos(z * 0.016) * 4.8 +
        Math.sin((x + z) * 0.028) * 2.1;
      // Keep central Viking Village clearing gently flat around (1355, -725)
      const villageFlat = 1 - smoothstep(40, 110, Math.hypot(x - 1355, z - -725));
      const vHeight = THREE.MathUtils.lerp(6.8 + ridge + (1 - vDist) * 7.2, 5.4, villageFlat * 0.72);
      h = Math.max(h, THREE.MathUtils.lerp(-22, vHeight, mask));
    }

    // B) VANNALAND — Towering snow-capped northern mainland peaks (center ~1510, -1330)
    const nDx = (x - 1510) / 345;
    const nDz = (z - -1330) / 315;
    const nDist = Math.hypot(nDx, nDz);
    if (nDist < 1.16) {
      const mask = 1 - smoothstep(0.58, 1.14, nDist);
      // Twin jagged Norse alpine summits + glacial saddle valley
      const peak1 = Math.exp(-((x - 1375) * (x - 1375) + (z + 1410) * (z + 1410)) / (145 * 145)) * 66;
      const peak2 = Math.exp(-((x - 1665) * (x - 1665) + (z + 1355) * (z + 1355)) / (138 * 138)) * 58;
      const peak3 = Math.exp(-((x - 1490) * (x - 1490) + (z + 1155) * (z + 1155)) / (115 * 115)) * 28;
      const crags =
        Math.abs(Math.sin(x * 0.023) * Math.cos(z * 0.021)) * 9.5 +
        Math.sin(x * 0.055 - z * 0.042) * 2.8;
      const nHeight = 8.5 + peak1 + peak2 + peak3 + crags;
      h = Math.max(h, THREE.MathUtils.lerp(-22, nHeight, mask));
    }

    // Smooth overland mountain pass connecting Vardiland & Vannaland on the west (x: 1320..1460, z: -1060..-910)
    const passDist = Math.hypot((x - 1385) / 88, (z - -985) / 105);
    if (passDist < 1.15) {
      const pMask = 1 - smoothstep(0.55, 1.12, passDist);
      const passH = 10.5 + Math.sin(x * 0.03) * 2.0;
      h = Math.max(h, THREE.MathUtils.lerp(-22, passH, pMask));
    }

    // C) BALHEIMR — Volcanic obsidian island & lava caldera (center ~2060, -1045)
    const bDx = (x - 2060) / 210;
    const bDz = (z - -1045) / 360;
    const bDist = Math.hypot(bDx, bDz);
    if (bDist < 1.15) {
      const mask = 1 - smoothstep(0.62, 1.12, bDist);
      // Volcanic rim surrounding a glowing magma caldera cavern valley centered at (2065, -1010)
      const caldDist = Math.hypot((x - 2065) / 115, (z - -1010) / 135);
      const rimBump = Math.exp(-Math.pow(caldDist - 1.05, 2) / 0.24) * 38;
      const northVolcano = Math.exp(-((x - 2075) * (x - 2075) + (z + 1270) * (z + 1270)) / (125 * 125)) * 54;
      const cavernFloor = caldDist < 0.78 ? 9.5 : 13.0;
      const jagged = Math.sin(x * 0.034) * Math.cos(z * 0.031) * 4.2;
      const bHeight = cavernFloor + rimBump + northVolcano + jagged;
      h = Math.max(h, THREE.MathUtils.lerp(-22, bHeight, mask));
    }

    // D) Carve the central Deep Fjord Sound trench so aquatic giants always have wide, deep open water
    const fjordDist = Math.hypot((x - 1725) / 118, (z - -820) / 260);
    if (fjordDist < 1.0) {
      const trench = 1 - smoothstep(0.35, 1.0, fjordDist);
      h = THREE.MathUtils.lerp(h, -22.5, trench * 0.92);
    }

    return h;
  }

  /**
   * Returns which Fjordur atmospheric micro-biome the coordinates belong to (for snowfall, mist & embers).
   */
  public static getSubBiome(x: number, z: number): FjordurSubBiome {
    if (x < 1160 || x > 2310 || z < -1710 || z > -440) return null;
    if (x >= 1860 && z >= -1500 && z <= -640) return 'balheimr';
    const baseH = FjordurRegion.computeBaseTerrainHeight(x, z);
    if (baseH < WATER_LEVEL - 1.2) return 'fjord_water';
    if (z < -975 || baseH > 24) return 'vannaland';
    return 'vardiland';
  }

  public static isDeepFjordWater(x: number, z: number): boolean {
    if (x < 1180 || x > 2280 || z < -1680 || z > -460) return false;
    return FjordurRegion.computeBaseTerrainHeight(x, z) < WATER_LEVEL - 4.0;
  }

  private createRuneTexture(bgHex: string, glowHex: string, glyph: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 512);

    // Chiseled granite grain speckles
    for (let i = 0; i < 650; i++) {
      const gx = Math.random() * 256;
      const gy = Math.random() * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(gx, gy, 4, 4);
    }

    // Glowing Norse knotwork border & central Elder Futhark rune
    ctx.strokeStyle = glowHex;
    ctx.shadowColor = glowHex;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 7;
    ctx.strokeRect(24, 28, 208, 456);

    ctx.beginPath();
    ctx.moveTo(128, 84);
    ctx.lineTo(128, 428);
    if (glyph === 'ansuz') {
      ctx.moveTo(128, 120);
      ctx.lineTo(192, 178);
      ctx.moveTo(128, 196);
      ctx.lineTo(192, 254);
      ctx.moveTo(128, 310);
      ctx.lineTo(74, 370);
    } else if (glyph === 'othala') {
      ctx.moveTo(128, 110);
      ctx.lineTo(186, 198);
      ctx.lineTo(128, 286);
      ctx.lineTo(70, 198);
      ctx.closePath();
      ctx.moveTo(128, 286);
      ctx.lineTo(188, 400);
      ctx.moveTo(128, 286);
      ctx.lineTo(68, 400);
    } else {
      ctx.moveTo(128, 130);
      ctx.lineTo(190, 200);
      ctx.lineTo(128, 260);
      ctx.moveTo(128, 130);
      ctx.lineTo(66, 200);
      ctx.lineTo(128, 260);
      ctx.moveTo(74, 345);
      ctx.lineTo(182, 345);
    }
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTex.push(tex);
    return tex;
  }

  private createWaterfallTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(186,230,253,0.18)');
    grad.addColorStop(0.25, 'rgba(224,242,254,0.85)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.75, 'rgba(224,242,254,0.85)');
    grad.addColorStop(1, 'rgba(186,230,253,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);

    for (let i = 0; i < 65; i++) {
      const sx = 12 + Math.random() * 104;
      const sy = Math.random() * 256;
      const sh = 18 + Math.random() * 48;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(56,189,248,0.35)';
      ctx.fillRect(sx, sy, 3 + Math.random() * 5, sh);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.disposableTex.push(tex);
    this.waterfallTex = tex;
    return tex;
  }

  private buildConnectorBridges(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_bridges';

    const basaltMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9, metalness: 0.06 }));
    const timberMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.86, metalness: 0.02 }));
    const mossStoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#3f5243', roughness: 0.92, metalness: 0.02 }));
    const torchGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f97316', emissiveIntensity: 1.4, roughness: 0.3 })
    );

    // 1. Norse Timber & Basalt Bridge: Apex Drift Arena (x=1055) -> Vardiland (x=1235) at z = -720
    const segs1 = 18;
    const len1 = 180 / segs1;
    for (let i = 0; i < segs1; i++) {
      const x0 = 1055 + i * len1;
      const x1 = x0 + len1;
      const y0 = FjordurRegion.getGroundHeight(x0, -720) ?? 0;
      const y1 = FjordurRegion.getGroundHeight(x1, -720) ?? 0;
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      const pitch = Math.atan2(y1 - y0, len1);
      const hyp = Math.hypot(len1, y1 - y0) + 0.25;

      const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(hyp, 1.35, 26)), timberMat);
      deck.position.set(midX, midY - 0.68, -720);
      deck.rotation.z = pitch;
      deck.receiveShadow = true;
      group.add(deck);

      for (const rz of [-732.5, -707.5]) {
        const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(hyp, 1.4, 0.95)), basaltMat);
        rail.position.set(midX, midY + 0.65, rz);
        rail.rotation.z = pitch;
        group.add(rail);
      }

      if (i % 4 === 2) {
        for (const rz of [-732.2, -707.8]) {
          const pier = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.5, 2.2, midY + 14, 7)), basaltMat);
          pier.position.set(midX, midY * 0.5 - 7, rz);
          const brazier = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.68, 0)), torchGlowMat);
          brazier.position.set(midX, midY + 2.4, rz);
          group.add(pier, brazier);
        }
      }
    }

    // 2. Natural Sea-Arch Stone Bridge: Northern Kerala (z=-375) -> Vardiland South Bluff (z=-510) at x = 1505
    const segs2 = 15;
    const len2 = 135 / segs2;
    for (let i = 0; i < segs2; i++) {
      const z0 = -375 - i * len2;
      const z1 = z0 - len2;
      const y0 = FjordurRegion.getGroundHeight(1505, z0) ?? 1.2;
      const y1 = FjordurRegion.getGroundHeight(1505, z1) ?? 1.2;
      const midZ = (z0 + z1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      const pitch = Math.atan2(y1 - y0, len2);
      const hyp = Math.hypot(len2, y1 - y0) + 0.35;

      const archSpan = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28 + Math.sin((i / segs2) * Math.PI) * 8, 2.8, hyp)), mossStoneMat);
      archSpan.position.set(1505, midY - 1.4, midZ);
      archSpan.rotation.x = pitch;
      archSpan.receiveShadow = true;
      group.add(archSpan);
    }

    // 3. Internal Natural Basalt Bridge: Vardiland <-> Balheimr (x: 1605..1900, z = -814)
    const buildNaturalArch = (xStart: number, xEnd: number, zCenter: number, width: number, segments: number) => {
      const segLen = (xEnd - xStart) / segments;
      for (let i = 0; i < segments; i++) {
        const x0 = xStart + i * segLen;
        const x1 = x0 + segLen;
        const y0 = FjordurRegion.getGroundHeight(x0, zCenter) ?? 6;
        const y1 = FjordurRegion.getGroundHeight(x1, zCenter) ?? 6;
        const midX = (x0 + x1) * 0.5;
        const midY = (y0 + y1) * 0.5;
        const pitch = Math.atan2(y1 - y0, segLen);
        const hyp = Math.hypot(segLen, y1 - y0) + 0.4;
        const thickness = 3.6 + Math.abs(i / segments - 0.5) * 4.5;

        const span = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(hyp, thickness, width)), basaltMat);
        span.position.set(midX, midY - thickness * 0.5, zCenter);
        span.rotation.z = pitch;
        span.receiveShadow = true;
        span.castShadow = true;
        group.add(span);
      }
      // Natural stone abutments anchoring arch ends into the cliffs
      for (const ax of [xStart + 10, xEnd - 10]) {
        const abutment = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(width * 0.45, width * 0.68, 28, 7)), basaltMat);
        abutment.position.set(ax, -7, zCenter);
        group.add(abutment);
      }
    };

    buildNaturalArch(1605, 1900, -814, 28, 20);
    buildNaturalArch(1745, 1925, -1173, 26, 14);

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_bridges',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(1540, 12, -820), 620),
      maxDistSq: 2400 * 2400,
    });
  }

  private buildFjordurTerrainAndWater(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_terrain';

    const width = 1120; // x: 1170..2290
    const depth = 1235; // z: -1690..-455
    const centerX = 1730;
    const centerZ = -1072.5;

    const geo = this.trackGeo(new THREE.PlaneGeometry(width, depth, 96, 104));
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const cDeepSea = new THREE.Color('#062436');
    const cShoreRock = new THREE.Color('#3d464d');
    const cLushValley = new THREE.Color('#2d6b38');
    const cMeadowBright = new THREE.Color('#4d8c3e');
    const cAlpineRock = new THREE.Color('#475569');
    const cSnow = new THREE.Color('#e8f1f8');
    const cVolcanicBasalt = new THREE.Color('#1f2228');
    const cVolcanicAsh = new THREE.Color('#3b3230');
    const cLavaGlow = new THREE.Color('#ea580c');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + centerX;
      const wz = pos.getZ(i) + centerZ;
      const h = FjordurRegion.computeBaseTerrainHeight(wx, wz);
      pos.setY(i, h);

      const isBalheimr = wx > 1860 && wz > -1490 && wz < -650;
      const isVannaland = wz < -975 && !isBalheimr;

      if (h < -2.2) {
        tmp.copy(cDeepSea);
      } else if (h < 1.8) {
        tmp.copy(cShoreRock);
      } else if (isBalheimr) {
        const caldDist = Math.hypot((wx - 2065) / 100, (wz - -1010) / 120);
        if (caldDist < 0.72 && h < 12.5) {
          tmp.copy(cVolcanicAsh).lerp(cLavaGlow, (1 - caldDist / 0.72) * 0.55);
        } else {
          const ashMix = smoothstep(14, 48, h);
          tmp.copy(cVolcanicBasalt).lerp(cVolcanicAsh, ashMix * 0.55);
        }
      } else if (isVannaland) {
        if (h > 29) {
          tmp.copy(cAlpineRock).lerp(cSnow, smoothstep(29, 41, h));
        } else if (h > 15) {
          tmp.copy(cLushValley).lerp(cAlpineRock, smoothstep(15, 29, h));
        } else {
          tmp.copy(cLushValley).lerp(cAlpineRock, 0.32);
        }
      } else {
        // Vardiland lush green valleys
        const meadowNoise = Math.sin(wx * 0.025) * Math.cos(wz * 0.025) * 0.5 + 0.5;
        tmp.copy(cLushValley).lerp(cMeadowBright, meadowNoise * 0.55);
        if (h > 17) tmp.lerp(cAlpineRock, smoothstep(17, 25, h) * 0.65);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.position.set(centerX, 0, centerZ);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // Subtle deep-emerald Nordic Fjord water tint layer sitting cleanly inside the fjord channel
    // (slightly above ocean floor, visually enriching the fjord water without Z-fighting oceanMesh)
    const fjordWaterTintMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#074359',
        roughness: 0.25,
        metalness: 0.12,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    const fjordOverlay = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(520, 740)), fjordWaterTintMat);
    fjordOverlay.rotation.x = -Math.PI / 2;
    fjordOverlay.position.set(1745, WATER_LEVEL + 0.06, -860);
    group.add(fjordOverlay);

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_terrain',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(centerX, 18, centerZ), 880),
      maxDistSq: 2700 * 2700,
    });
  }

  private buildVardilandLandmarks(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_vardiland';

    const logMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#54351f', roughness: 0.88 }));
    const darkWoodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#331f12', roughness: 0.85 }));
    const thatchMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5c5346', roughness: 0.94 }));
    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5b636e', roughness: 0.92 }));
    const hearthMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.15, roughness: 0.4 })
    );
    const shieldRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.65, metalness: 0.15 }));
    const shieldBlueMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e40af', roughness: 0.65, metalness: 0.15 }));

    // 5 Authentic Wooden Viking Longhouses in Vardiland Valley
    const longhouses: [number, number, number, number, number][] = [
      [1345, -700, 18, 10, 0.18],
      [1390, -752, 22, 11, -0.35],
      [1312, -762, 16, 9.5, 0.92],
      [1442, -685, 19, 10.5, -0.15],
      [1478, -605, 17, 9.5, 0.48],
    ];

    for (let i = 0; i < longhouses.length; i++) {
      const [hx, hz, len, wid, yaw] = longhouses[i];
      const hy = FjordurRegion.computeBaseTerrainHeight(hx, hz);
      const house = new THREE.Group();
      house.position.set(hx, hy - 0.6, hz);
      house.rotation.y = yaw;

      // Stone foundation plinth
      const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(wid + 1.2, 1.5, len + 1.4)), stoneMat);
      base.position.y = 0.75;
      base.receiveShadow = true;

      // Timber walls
      const walls = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(wid, 3.6, len)), logMat);
      walls.position.y = 3.2;
      walls.castShadow = true;
      walls.receiveShadow = true;

      // Steep Norse A-frame shingled roof (extruded prism via 3-sided cylinder)
      const roofGeo = this.trackGeo(new THREE.CylinderGeometry(wid * 0.76, wid * 0.76, len + 2.6, 3));
      roofGeo.rotateX(Math.PI / 2);
      roofGeo.rotateZ(Math.PI);
      const roof = new THREE.Mesh(roofGeo, thatchMat);
      roof.scale.set(1.02, 0.78, 1);
      roof.position.y = 6.95;
      roof.castShadow = true;

      // Carved Viking Dragon-Prow Gable Crossbeams on both ends
      for (const endZ of [-(len * 0.5 + 1.15), len * 0.5 + 1.15]) {
        for (const side of [-1, 1]) {
          const horn = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.38, 3.1, 0.38)), darkWoodMat);
          horn.position.set(side * 0.7, 9.5, endZ);
          horn.rotation.z = side * -0.45;
          house.add(horn);
        }
      }

      // Warm glowing hearth doorway & side windows
      const door = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 2.9, 0.35)), hearthMat);
      door.position.set(0, 2.6, len * 0.5 + 0.08);
      for (const side of [-1, 1]) {
        for (let w = -1; w <= 1; w++) {
          const win = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.25, 1.1, 1.3)), hearthMat);
          win.position.set(side * (wid * 0.5 + 0.05), 3.3, w * (len * 0.28));
          house.add(win);
          // Hanging round Viking shields along eaves!
          const shield = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 10)),
            (w + i) % 2 === 0 ? shieldRedMat : shieldBlueMat
          );
          shield.rotation.z = Math.PI / 2;
          shield.position.set(side * (wid * 0.5 + 0.16), 2.35, w * (len * 0.24) + 1.1);
          house.add(shield);
        }
      }

      house.add(base, walls, roof, door);
      group.add(house);

      const halfR = Math.max(wid, len) * 0.52;
      ctx.colliders.push({
        id: `fjordur_longhouse_${i}`,
        minX: hx - halfR,
        maxX: hx + halfR,
        minY: hy - 1,
        maxY: hy + 9.5,
        minZ: hz - halfR,
        maxZ: hz + halfR,
        isBuilding: true,
      });
    }

    // Ancient Norse Stone Circle Ruins in Vardiland Meadow (1495, -775)
    const rx = 1495;
    const rz = -775;
    const ry = FjordurRegion.computeBaseTerrainHeight(rx, rz);
    const ruinGroup = new THREE.Group();
    ruinGroup.position.set(rx, ry - 0.5, rz);
    const altar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(4.2, 5.2, 1.6, 8)), stoneMat);
    altar.position.y = 0.8;
    ruinGroup.add(altar);

    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const px = Math.cos(a) * 16;
      const pz = Math.sin(a) * 16;
      const ph = 7.5 + (p % 3) * 2.4;
      const pillar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.4, ph, 2.2)), stoneMat);
      pillar.position.set(px, ph * 0.5, pz);
      pillar.rotation.y = -a;
      pillar.castShadow = true;
      ruinGroup.add(pillar);

      if (p % 2 === 0) {
        const nextA = ((p + 1) / 8) * Math.PI * 2;
        const lintel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.5, 1.7, 2.4)), stoneMat);
        lintel.position.set((px + Math.cos(nextA) * 16) * 0.5, ph + 0.5, (pz + Math.sin(nextA) * 16) * 0.5);
        lintel.rotation.y = -(a + nextA) * 0.5 + Math.PI / 2;
        ruinGroup.add(lintel);
      }
    }
    group.add(ruinGroup);

    // Vardiland Wooden Pier extending into the Deep Fjord Sound (easy swim access to Megalodon & Mosasaurus!)
    const dock = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(44, 0.7, 9.5)), logMat);
    dock.position.set(1602, WATER_LEVEL + 1.85, -710);
    dock.receiveShadow = true;
    group.add(dock);
    for (let d = 0; d < 6; d++) {
      for (const dz of [-714.2, -705.8]) {
        const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 9, 6)), darkWoodMat);
        post.position.set(1584 + d * 7.2, WATER_LEVEL - 1.5, dz);
        group.add(post);
      }
    }

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_vardiland',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(1430, 12, -720), 340),
      maxDistSq: 2100 * 2100,
    });
  }

  private buildVannalandPeaksAndRuins(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_vannaland';

    const basaltMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.9, metalness: 0.08 }));
    const snowRockMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.85 }));
    const ruinStoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92 }));

    // Climbable Hexagonal Basalt Cliff Buttresses along Vannaland & Fjord faces (Rock Drake can climb these!)
    const basaltCliffs: [number, number, number, number, number][] = [
      [1485, -1045, 22, 34, 18],
      [1560, -1095, 24, 38, 20],
      [1625, -1180, 26, 42, 22],
      [1345, -1210, 24, 36, 20],
      [1715, -1265, 22, 34, 18],
      [1525, -1385, 28, 46, 24],
    ];

    for (let i = 0; i < basaltCliffs.length; i++) {
      const [cx, cz, cw, ch, cd] = basaltCliffs[i];
      const cy = FjordurRegion.computeBaseTerrainHeight(cx, cz);

      // Sculpted hexagonal basalt column cluster
      const cluster = new THREE.Group();
      cluster.position.set(cx, cy - 2, cz);
      const core = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(cw * 0.48, cw * 0.56, ch, 6)), basaltMat);
      core.position.y = ch * 0.5;
      core.castShadow = true;
      core.receiveShadow = true;
      const cap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(cw * 0.45, cw * 0.49, 2.4, 6)), snowRockMat);
      cap.position.y = ch + 0.8;
      cluster.add(core, cap);

      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI * 2 + 0.4;
        const subH = ch * (0.55 + (s % 2) * 0.24);
        const col = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(cw * 0.22, cw * 0.26, subH, 6)), basaltMat);
        col.position.set(Math.cos(a) * cw * 0.38, subH * 0.5, Math.sin(a) * cd * 0.38);
        cluster.add(col);
      }
      group.add(cluster);

      ctx.colliders.push({
        id: `fjordur_basalt_cliff_${i}`,
        minX: cx - cw * 0.52,
        maxX: cx + cw * 0.52,
        minY: cy - 3,
        maxY: cy + ch + 1,
        minZ: cz - cd * 0.52,
        maxZ: cz + cd * 0.52,
        isBuilding: true,
      });
    }

    // Ancient Norse Mountain Citadel Archway Ruins on Vannaland Plateau (1485, -1255)
    const sx = 1485;
    const sz = -1255;
    const sy = FjordurRegion.computeBaseTerrainHeight(sx, sz);
    const citadel = new THREE.Group();
    citadel.position.set(sx, sy - 0.8, sz);

    const floor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 1.8, 36)), ruinStoneMat);
    floor.position.y = 0.9;
    citadel.add(floor);
    for (const side of [-1, 1]) {
      for (let k = -1; k <= 1; k++) {
        const col = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 12.5, 2.6)), ruinStoneMat);
        col.position.set(side * 11, 7.2, k * 11);
        col.castShadow = true;
        citadel.add(col);
      }
      const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.8, 2.2, 26)), ruinStoneMat);
      beam.position.set(side * 11, 14.2, 0);
      citadel.add(beam);
    }
    const frontArch = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(10.5, 1.65, 7, 16, Math.PI)), ruinStoneMat);
    frontArch.position.set(0, 11.5, 11);
    citadel.add(frontArch);
    group.add(citadel);

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_vannaland',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(1510, 35, -1320), 420),
      maxDistSq: 2300 * 2300,
    });
  }

  private buildBalheimrVolcanicCaverns(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_balheimr';

    const obsidianMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#17191f', roughness: 0.72, metalness: 0.22 }));
    const scorchedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#2b2525', roughness: 0.9, metalness: 0.08 }));
    const lavaMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ff6a00',
        emissive: '#ff3b00',
        emissiveIntensity: 1.8,
        roughness: 0.25,
        metalness: 0.05,
      })
    );
    this.lavaMats.push(lavaMat);

    // 1. Glowing Molten Lava Caldera Pool & Magma Rivers inside Balheimr (2065, -1010)
    const lavaPool = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(72, 24)), lavaMat);
    lavaPool.rotation.x = -Math.PI / 2;
    lavaPool.position.set(2065, 10.1, -1010);
    group.add(lavaPool);

    // 2 flowing lava stream channels radiating down to the coast
    const river1 = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(16, 130)), lavaMat);
    river1.rotation.x = -Math.PI / 2;
    river1.rotation.z = 0.25;
    river1.position.set(2015, 10.4, -890);
    const river2 = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(14, 115)), lavaMat);
    river2.rotation.x = -Math.PI / 2;
    river2.rotation.z = -0.35;
    river2.position.set(2135, 10.8, -1120);
    group.add(river1, river2);

    // 2. Monumental Open-Ended Volcanic Basalt Cavern Arches (Desmodus & Rock Drake roosting caverns!)
    //    Wide 46m interior span so players can ride T-Rex or fly Desmodus/Griffin right through the lava caverns!
    const archPositions: [number, number, number][] = [
      [2045, -945, 0.12],
      [2065, -1005, -0.08],
      [2080, -1068, 0.22],
    ];
    for (let i = 0; i < archPositions.length; i++) {
      const [ax, az, rotY] = archPositions[i];
      const ay = 9.5;
      const arch = new THREE.Group();
      arch.position.set(ax, ay, az);
      arch.rotation.y = rotY;

      // Huge vaulted obsidian cavern roof arch
      const vault = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(34, 8.2, 7, 16, Math.PI)),
        obsidianMat
      );
      vault.position.y = 4;
      vault.castShadow = true;
      vault.receiveShadow = true;
      arch.add(vault);

      // Left & right massive climbable volcanic cavern buttress piers
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(7.2, 10.5, 30, 7)), scorchedMat);
        pier.position.set(side * 34, 12, 0);
        pier.castShadow = true;
        arch.add(pier);

        // Hanging basalt stalactites inside the cavern arch
        const stal = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(2.4, 9.5, 6)), obsidianMat);
        stal.rotation.x = Math.PI;
        stal.position.set(side * 14, 29, 0);
        arch.add(stal);

        const wx = ax + Math.cos(rotY) * side * 34;
        const wz = az - Math.sin(rotY) * side * 34;
        ctx.colliders.push({
          id: `balheimr_cavern_pier_${i}_${side}`,
          minX: wx - 8.5,
          maxX: wx + 8.5,
          minY: ay - 2,
          maxY: ay + 34,
          minZ: wz - 8.5,
          maxZ: wz + 8.5,
          isBuilding: true,
        });
      }
      group.add(arch);
    }

    // 3. Volcanic Jagged Obsidian Spires around Balheimr rim
    const spireCoords: [number, number, number][] = [
      [1965, -960, 42],
      [2168, -945, 48],
      [2185, -1085, 52],
      [1975, -1145, 44],
      [2075, -1255, 62],
    ];
    for (let i = 0; i < spireCoords.length; i++) {
      const [sx, sz, sh] = spireCoords[i];
      const sy = FjordurRegion.computeBaseTerrainHeight(sx, sz);
      const spire = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(14, sh, 6)), obsidianMat);
      spire.position.set(sx, sy + sh * 0.42, sz);
      spire.castShadow = true;
      group.add(spire);
    }

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_balheimr',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(2065, 25, -1040), 380),
      maxDistSq: 2300 * 2300,
    });
  }

  private buildWaterfallsAndRunestones(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_fx_landmarks';

    // 1. 3 Cascading Nordic Waterfalls plunging into the Deep Fjord Sound!
    const wfTex = this.createWaterfallTexture();
    const wfMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: wfTex,
        emissiveMap: wfTex,
        emissive: '#bae6fd',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.86,
        roughness: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const mistMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );

    const waterfalls: [number, number, number, number, number][] = [
      [1578, -985, 36, 16, Math.PI * 0.35], // Vannaland ridge cascading into Fjord Sound
      [1642, -1065, 42, 18, Math.PI * 0.18], // Alpine glacier waterfall
      [1552, -625, 18, 12, Math.PI * 0.42],  // Vardiland emerald bluff waterfall
    ];
    for (let i = 0; i < waterfalls.length; i++) {
      const [wx, wz, height, width, yaw] = waterfalls[i];
      const fall = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(width, height)), wfMat);
      fall.position.set(wx, WATER_LEVEL + height * 0.48, wz);
      fall.rotation.y = yaw;
      group.add(fall);

      // Rising mist foam ring at waterfall plunge pool
      const mist = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(width * 0.55, 2.2, 6, 16)), mistMat);
      mist.rotation.x = Math.PI / 2;
      mist.position.set(wx, WATER_LEVEL + 0.7, wz);
      group.add(mist);
      this.mistRings.push({ mesh: mist, phase: i * 2.1 });
    }

    // 2. 10 Glowing Blue & Green Norse Runestones scattered across Vardiland, Vannaland & Balheimr
    const texCyan = this.createRuneTexture('#1e293b', '#22d3ee', 'ansuz');
    const texGreen = this.createRuneTexture('#1c2a24', '#34d399', 'othala');
    const texAmber = this.createRuneTexture('#291d1b', '#fb923c', 'ingwaz');

    const runeMatCyan = this.trackMat(
      new THREE.MeshStandardMaterial({ map: texCyan, emissiveMap: texCyan, emissive: '#38bdf8', emissiveIntensity: 0.85, roughness: 0.55 })
    );
    const runeMatGreen = this.trackMat(
      new THREE.MeshStandardMaterial({ map: texGreen, emissiveMap: texGreen, emissive: '#34d399', emissiveIntensity: 0.85, roughness: 0.55 })
    );
    const runeMatAmber = this.trackMat(
      new THREE.MeshStandardMaterial({ map: texAmber, emissiveMap: texAmber, emissive: '#f97316', emissiveIntensity: 0.95, roughness: 0.55 })
    );
    ctx.neonMaterials.push(runeMatCyan, runeMatGreen, runeMatAmber);

    const ringCyanMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    const ringGreenMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    const ringAmberMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.6, side: THREE.DoubleSide }));

    const runestones: [number, number, 'cyan' | 'green' | 'amber'][] = [
      [1262, -720, 'cyan'],  // Vardiland Bridge Gateway
      [1370, -728, 'green'], // Viking Village Center
      [1495, -775, 'cyan'],  // Stone Circle Altar
      [1505, -525, 'green'], // Kerala Sea-Arch Gateway
      [1385, -985, 'cyan'],  // Vannaland Mountain Pass
      [1485, -1240, 'cyan'], // Vannaland Citadel
      [1645, -1290, 'green'],// Alpine Summit Trail
      [1945, -830, 'amber'], // Balheimr Bridge Landing
      [2030, -965, 'amber'], // Balheimr Cavern Entrance
      [2125, -1045, 'amber'],// Balheimr Magma Shrine
    ];

    const monolithGeo = this.trackGeo(new THREE.BoxGeometry(2.1, 6.8, 0.95));
    const haloGeo = this.trackGeo(new THREE.TorusGeometry(2.1, 0.08, 6, 20));

    for (let i = 0; i < runestones.length; i++) {
      const [rx, rz, tone] = runestones[i];
      const ry = FjordurRegion.computeBaseTerrainHeight(rx, rz);
      const stoneMat = tone === 'cyan' ? runeMatCyan : tone === 'green' ? runeMatGreen : runeMatAmber;
      const ringMat = tone === 'cyan' ? ringCyanMat : tone === 'green' ? ringGreenMat : ringAmberMat;

      const stone = new THREE.Mesh(monolithGeo, stoneMat);
      stone.position.set(rx, ry + 3.1, rz);
      stone.rotation.y = (i * 0.9) % Math.PI;
      stone.castShadow = true;
      group.add(stone);

      const halo = new THREE.Mesh(haloGeo, ringMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(rx, ry + 5.6, rz);
      group.add(halo);
      this.runeRings.push({ mesh: halo, baseY: ry + 5.6, phase: i * 0.85 });
    }

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_fx',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(1680, 18, -980), 650),
      maxDistSq: 2200 * 2200,
    });
  }

  private buildInstancedNordicPines(ctx: FjordurBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_fjordur_pines';

    // Collect valid land spots across Vardiland & Vannaland (skipping Viking village center, water & Balheimr lava)
    const spots: { x: number; y: number; z: number; scale: number; snowy: boolean }[] = [];
    let seed = 918273;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let attempt = 0; attempt < 900 && spots.length < 230; attempt++) {
      const tx = 1205 + rand() * 640;
      const tz = -1590 + rand() * 1070;
      // Leave village plaza and stone circle clear
      if (Math.hypot(tx - 1370, tz + 725) < 75) continue;
      if (Math.hypot(tx - 1495, tz + 775) < 28) continue;
      if (Math.hypot(tx - 1485, tz + 1255) < 30) continue;

      const ty = FjordurRegion.computeBaseTerrainHeight(tx, tz);
      if (ty < 3.0 || ty > 46) continue;

      const snowy = tz < -980 || ty > 22;
      spots.push({ x: tx, y: ty, z: tz, scale: 0.78 + rand() * 0.65, snowy });
    }

    if (spots.length === 0) return;

    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.52, 5.2, 6));
    trunkGeo.translate(0, 2.6, 0);
    const trunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#452b18', roughness: 0.94 }));

    // 2-tier conical Nordic spruce silhouette merged into one instanced geometry per layer
    const crownLowerGeo = this.trackGeo(new THREE.ConeGeometry(3.1, 8.8, 7));
    crownLowerGeo.translate(0, 7.6, 0);
    const crownUpperGeo = this.trackGeo(new THREE.ConeGeometry(2.15, 6.8, 7));
    crownUpperGeo.translate(0, 12.2, 0);
    const foliageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    const crown1Inst = new THREE.InstancedMesh(crownLowerGeo, foliageMat, spots.length);
    const crown2Inst = new THREE.InstancedMesh(crownUpperGeo, foliageMat, spots.length);

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const greenA = new THREE.Color('#1a4a2e');
    const greenB = new THREE.Color('#276138');
    const snowTint = new THREE.Color('#c8dce8');

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      dummy.position.set(sp.x, sp.y - 0.3, sp.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sp.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      crown1Inst.setMatrixAt(i, dummy.matrix);
      crown2Inst.setMatrixAt(i, dummy.matrix);

      col.copy(greenA).lerp(greenB, rand());
      if (sp.snowy) {
        crown1Inst.setColorAt(i, col.clone().lerp(snowTint, 0.35));
        crown2Inst.setColorAt(i, col.clone().lerp(snowTint, 0.68));
      } else {
        crown1Inst.setColorAt(i, col);
        crown2Inst.setColorAt(i, col.clone().offsetHSL(0, 0.04, 0.05));
      }
    }

    trunkInst.instanceMatrix.needsUpdate = true;
    crown1Inst.instanceMatrix.needsUpdate = true;
    crown2Inst.instanceMatrix.needsUpdate = true;
    if (crown1Inst.instanceColor) crown1Inst.instanceColor.needsUpdate = true;
    if (crown2Inst.instanceColor) crown2Inst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crown1Inst.computeBoundingSphere();
    crown2Inst.computeBoundingSphere();

    group.add(trunkInst, crown1Inst, crown2Inst);
    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_fjordur_pines',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(1500, 22, -1040), 620),
      maxDistSq: 2000 * 2000,
    });
  }

  private registerMapMarkers(ctx: FjordurBuildContext) {
    ctx.markers.push(
      {
        id: 'm_fjordur_vardiland',
        name: 'Fjordur — Vardiland Viking Village',
        district: 'fjordur_vardiland',
        x: 1355,
        y: 5.5,
        z: -725,
        kind: 'fjordur',
        color: '#22c55e',
      },
      {
        id: 'm_fjordur_vannaland',
        name: 'Fjordur — Vannaland Snow Peaks',
        district: 'fjordur_vannaland',
        x: 1485,
        y: 26,
        z: -1245,
        kind: 'fjordur',
        color: '#7dd3fc',
      },
      {
        id: 'm_fjordur_sound',
        name: 'Fjordur — Deep Fjord Sound (Megalodon / Mosasaurus)',
        district: 'fjordur_sound',
        x: 1715,
        y: -1.2,
        z: -780,
        kind: 'fjordur',
        color: '#0284c7',
      },
      {
        id: 'm_fjordur_balheimr',
        name: 'Fjordur — Balheimr Volcanic Lava Caverns',
        district: 'fjordur_balheimr',
        x: 2045,
        y: 11,
        z: -990,
        kind: 'fjordur',
        color: '#f97316',
      }
    );
  }

  public update(dt: number, elapsed: number) {
    // Scroll cascading waterfall foam downward
    if (this.waterfallTex) {
      this.waterfallTex.offset.y = (this.waterfallTex.offset.y + dt * 0.85) % 1;
    }

    // Subtle volcanic lava pulse
    const lavaPulse = 1.65 + Math.sin(elapsed * 2.4) * 0.35;
    for (let i = 0; i < this.lavaMats.length; i++) {
      this.lavaMats[i].emissiveIntensity = lavaPulse;
    }

    // Float & spin Norse runestone halos
    for (let i = 0; i < this.runeRings.length; i++) {
      const r = this.runeRings[i];
      r.mesh.position.y = r.baseY + Math.sin(elapsed * 1.9 + r.phase) * 0.32;
      r.mesh.rotation.z = elapsed * 0.65 + r.phase;
    }

    // Expand waterfall plunge mist softly
    for (let i = 0; i < this.mistRings.length; i++) {
      const m = this.mistRings[i];
      const s = 0.92 + Math.sin(elapsed * 2.2 + m.phase) * 0.14;
      m.mesh.scale.set(s, s, 1);
    }
  }

  public dispose() {
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    for (const t of this.disposableTex) t.dispose();
  }
}
