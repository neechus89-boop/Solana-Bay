import * as THREE from 'three';
import { AABBCollider, MapMarker } from './types';
import { DestructibleBuilding, SpatialChunk } from './WorldManager';
import { ProceduralTextureSet, createNeonSignTexture } from './textures';

export interface KeralaBuildContext {
  worldGroup: THREE.Group;
  colliders: AABBCollider[];
  buildings: DestructibleBuilding[];
  markers: MapMarker[];
  spatialChunks: SpatialChunk[];
  neonMaterials: THREE.MeshStandardMaterial[];
  textures: ProceduralTextureSet;
  palmWindUniforms: { uTime: { value: number } };
}

/**
 * India — Kerala "God's Own Country" Coastal Peninsula & Munnar Tea Hills (x: 1060..1780, z: -380..260)
 * Connected to the East Coastal Autobahn (x = 840) via the Kochi-Solana Cable-Stayed Sea Bridge (z = -60).
 * Features:
 * - Cable-stayed Sea Bridge with twin A-frame pylons & fan stay cables
 * - India Gate Welcome Arch with Indian Tricolor flags
 * - Fort Kochi Shoreline & 5 authentic cantilevered Chinese Fishing Nets (Cheena Vala)
 * - Alleppey Backwaters Lagoon with bobbing Kettuvallam Houseboats & Kerala Snake Boat
 * - Traditional Nalukettu terracotta-roof homes & Kochi Spice Market / Malabar Chaya Kada
 * - Tiered Kerala Temple Gopuram & sacred temple tank
 * - Terraced emerald Munnar Tea Plantation Hills with viewpoint pavilion & 110 instanced coconut palms
 */
export class KeralaRegion {
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTex: THREE.Texture[] = [];
  private houseboats: { group: THREE.Group; baseY: number; phase: number }[] = [];
  private tricolorFlags: THREE.Mesh[] = [];
  private metroTrain: THREE.Group | null = null;
  private cruisingBoat: THREE.Group | null = null;
  private fishingNets: { rig: THREE.Group; net: THREE.Mesh; baseNetY: number; phase: number }[] = [];
  private waterfallStrips: THREE.Mesh[] = [];

  constructor(ctx: KeralaBuildContext) {
    this.buildSeaBridge(ctx);
    this.buildKeralaPeninsula(ctx);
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
   * Exact analytical terrain height matching the visual Sea Bridge, Fort Kochi, Backwaters & Munnar Tea Hills.
   * Returns null if (x, z) is outside the bridge + Kerala region.
   */
  public static getGroundHeight(x: number, z: number): number | null {
    // 1. Kochi-Solana Cable-Stayed Sea Bridge (x: 840..1090, z: -72..-48)
    if (x >= 840 && x <= 1090 && z >= -72 && z <= -48) {
      const t = (x - 840) / 250; // 0..1
      const arch = Math.sin(t * Math.PI) * 4.9;
      return THREE.MathUtils.lerp(0, 1.2, t) + arch;
    }

    // 2. Kerala Peninsula Mainland (x: 1060..1795, z: -385..265)
    if (x >= 1060 && x <= 1795 && z >= -385 && z <= 265) {
      // Edge coastal beach ramp down to sea level at borders
      const edgeX = Math.min(x - 1060, 1795 - x);
      const edgeZ = Math.min(z - -385, 265 - z);
      const border = Math.min(edgeX, edgeZ);
      const coastBase = border >= 18 ? 1.2 : THREE.MathUtils.lerp(-1.4, 1.2, border / 18);

      // Alleppey Backwaters Lagoon depression (x: 1255..1475, z: -265..-115)
      if (x >= 1255 && x <= 1475 && z >= -265 && z <= -115) {
        const inX = Math.min(x - 1255, 1475 - x);
        const inZ = Math.min(z - -265, -115 - z);
        const bank = Math.min(inX, inZ);
        if (bank >= 10) return -1.8;
        return THREE.MathUtils.lerp(1.2, -1.8, bank / 10);
      }

      // Lush Rolling Munnar Tea Plantation Hills on the eastern rise (x: 1510..1785)
      if (x > 1510 && border >= 18) {
        const riseT = THREE.MathUtils.clamp((x - 1510) / 160, 0, 1);
        const smooth = riseT * riseT * (3 - 2 * riseT);
        const hillUndulation =
          18.5 * smooth +
          Math.sin((x - 1510) * 0.022) * 3.8 * smooth +
          Math.cos(z * 0.018) * 4.2 * smooth;
        // Keep the winding hill road corridor smoothly graded near z = -60
        const roadFade = Math.abs(z + 60) < 16 ? 0.65 : 1.0;
        return coastBase + Math.max(0, hillUndulation * roadFade);
      }

      return coastBase;
    }

    return null;
  }

  private buildSeaBridge(ctx: KeralaBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_kerala_sea_bridge';

    const deckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: ctx.textures.roadAsphalt,
        roughness: 0.78,
        metalness: 0.06,
      })
    );
    const pylonMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f1f5f9',
        roughness: 0.42,
        metalness: 0.25,
      })
    );
    const railMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.45,
        metalness: 0.55,
      })
    );
    const cableMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.3,
        metalness: 0.78,
      })
    );

    // Segmented curved bridge deck matching getGroundHeight() seamlessly (25 spans x 10m = 250m)
    const segCount = 25;
    const segLen = 250 / segCount;
    for (let i = 0; i < segCount; i++) {
      const x0 = 840 + i * segLen;
      const x1 = x0 + segLen;
      const y0 = KeralaRegion.getGroundHeight(x0, -60) ?? 0;
      const y1 = KeralaRegion.getGroundHeight(x1, -60) ?? 0;
      const midX = (x0 + x1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      const pitch = Math.atan2(y1 - y0, segLen);
      const hyp = Math.hypot(segLen, y1 - y0) + 0.15;

      const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(hyp, 0.9, 23)), deckMat);
      deck.position.set(midX, midY - 0.45, -60);
      deck.rotation.z = pitch;
      deck.receiveShadow = true;
      group.add(deck);

      // Left & right guard rails
      for (const rz of [-71.2, -48.8]) {
        const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(hyp, 1.15, 0.55)), railMat);
        rail.position.set(midX, midY + 0.55, rz);
        rail.rotation.z = pitch;
        group.add(rail);
      }
    }

    // Twin Iconic Cable-Stayed A-Frame Pylons at x = 915 & x = 1015
    const addCable = (p1: THREE.Vector3, p2: THREE.Vector3) => {
      const d = new THREE.Vector3().subVectors(p2, p1);
      const mesh = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, d.length(), 5)),
        cableMat
      );
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      group.add(mesh);
    };

    for (const px of [915, 1015]) {
      const deckY = KeralaRegion.getGroundHeight(px, -60) ?? 4.5;
      const topY = deckY + 42;

      // Two inclined legs meeting in an A-frame above the roadway
      for (const side of [-1, 1]) {
        const base = new THREE.Vector3(px, -3.5, -60 + side * 12.2);
        const peak = new THREE.Vector3(px, topY, -60 + side * 1.4);
        const v = new THREE.Vector3().subVectors(peak, base);
        const leg = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.95, 1.55, v.length(), 8)),
          pylonMat
        );
        leg.position.copy(base).add(peak).multiplyScalar(0.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
        leg.castShadow = true;
        group.add(leg);

        // Fan of 8 taut stay cables per side
        for (let c = 1; c <= 4; c++) {
          for (const dir of [-1, 1]) {
            const anchorX = px + dir * c * 15;
            const anchorY = KeralaRegion.getGroundHeight(anchorX, -60) ?? 2;
            const pylonAttachY = topY - (4 - c) * 3.6;
            addCable(
              new THREE.Vector3(px, pylonAttachY, -60 + side * (1.8 + (4 - c) * 0.6)),
              new THREE.Vector3(anchorX, anchorY + 0.5, -60 + side * 10.8)
            );
          }
        }
      }

      // Cross-beams uniting the A-frame pylon
      const beamMid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 1.8, 17)), pylonMat);
      beamMid.position.set(px, deckY + 14, -60);
      const beamTop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.4, 2.2, 6)), pylonMat);
      beamTop.position.set(px, topY - 2, -60);
      group.add(beamMid, beamTop);
    }

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_kerala_bridge',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(965, 18, -60), 180),
      maxDistSq: 1900 * 1900,
    });
  }

  private buildKeralaPeninsula(ctx: KeralaBuildContext) {
    const group = new THREE.Group();
    group.name = 'chunk_india_kerala';

    // 1. Sculpted Kerala Mainland + Munnar Tea Hills Continuous Terrain Mesh
    const terrainW = 740; // x: 1060..1800
    const terrainD = 660; // z: -390..270
    const terrainGeo = this.trackGeo(new THREE.PlaneGeometry(terrainW, terrainD, 64, 56));
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color('#e6d2a8');
    const cCoastGrass = new THREE.Color('#2d7a42');
    const cTeaGreen = new THREE.Color('#15803d');
    const cHighTea = new THREE.Color('#22c55e');
    const cBank = new THREE.Color('#4d6b47');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + 1430;
      const wz = pos.getZ(i) - 60;
      const h = KeralaRegion.getGroundHeight(wx, wz) ?? -2.0;
      pos.setY(i, h);

      if (h < 0.35) {
        tmpCol.copy(cSand);
      } else if (wx > 1510) {
        // Lush emerald terraced Munnar tea plantations with subtle contour stripes
        const stripe = Math.sin(h * 1.65) * 0.5 + 0.5;
        tmpCol.copy(cTeaGreen).lerp(cHighTea, stripe * 0.55 + THREE.MathUtils.clamp((h - 4) / 26, 0, 0.45));
      } else if (wx >= 1245 && wx <= 1485 && wz >= -275 && wz <= -105) {
        tmpCol.copy(cBank);
      } else {
        tmpCol.copy(cCoastGrass);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.set(1430, 0, -60);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // 2. Main Fort Kochi Boulevard & Coastal Promenade Roads
    const roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: ctx.textures.roadAsphalt,
        roughness: 0.84,
        metalness: 0.03,
      })
    );
    // Main East-West Kerala Avenue (x: 1085..1520, z = -60)
    const mainRoad = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(436, 0.16, 18)), roadMat);
    mainRoad.position.set(1303, 1.26, -60);
    mainRoad.receiveShadow = true;
    group.add(mainRoad);

    // North-South Fort Kochi Heritage Marine Drive (x = 1165, z: -310..200)
    const marineDrive = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 0.16, 510)), roadMat);
    marineDrive.position.set(1165, 1.26, -55);
    marineDrive.receiveShadow = true;
    group.add(marineDrive);

    // Southern Kochi Smart Boulevard (z = 32, x: 1165..1435) + East Smart Connector (x = 1365, z: -60..32)
    const southAve = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(272, 0.16, 12)), roadMat);
    southAve.position.set(1300, 1.26, 32);
    southAve.receiveShadow = true;
    const eastConn = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 0.16, 94)), roadMat);
    eastConn.position.set(1365, 1.26, -14);
    eastConn.receiveShadow = true;
    group.add(southAve, eastConn);

    // Fort Kochi Heritage Roundabout & Illuminated Fountain at (1165, 1.2, 32)
    this.buildKochiRoundabout(group, ctx, 1165, 1.2, 32, roadMat);

    // Munnar Winding Hill Road climbing up to the Munnar Tea Overlook (x: 1515..1665, z = -60)
    for (let s = 0; s < 15; s++) {
      const sx0 = 1515 + s * 10;
      const sx1 = sx0 + 10;
      const sy0 = KeralaRegion.getGroundHeight(sx0, -60) ?? 1.2;
      const sy1 = KeralaRegion.getGroundHeight(sx1, -60) ?? 1.2;
      const seg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(Math.hypot(10, sy1 - sy0) + 0.2, 0.2, 13)),
        roadMat
      );
      seg.position.set((sx0 + sx1) * 0.5, (sy0 + sy1) * 0.5 + 0.08, -60);
      seg.rotation.z = Math.atan2(sy1 - sy0, 10);
      seg.receiveShadow = true;
      group.add(seg);
    }

    // 3. Monumental INDIA GATE Welcome Arch at (1118, 1.2, -60) + Tricolor Flags
    this.buildIndiaGateArch(group, ctx, 1118, 1.2, -60);

    // 4. Alleppey Backwaters Emerald Water Surface + Kettuvallam Houseboats + Snake Boat
    const backwaterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0d7a6f',
        roughness: 0.18,
        metalness: 0.22,
        transparent: true,
        opacity: 0.9,
      })
    );
    const lagoonWater = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(216, 146)), backwaterMat);
    lagoonWater.rotation.x = -Math.PI / 2;
    lagoonWater.position.set(1365, 0.18, -190);
    group.add(lagoonWater);

    // Wooden Alleppey Boat Jetty Pier
    const teakMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.88 }));
    const jetty = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8, 0.45, 22)), teakMat);
    jetty.position.set(1315, 1.1, -124);
    jetty.receiveShadow = true;
    group.add(jetty);

    // 3 Traditional Kerala Kettuvallam Houseboats floating in the Backwaters (1 actively cruising!)
    this.cruisingBoat = this.buildHouseboat(group, 1345, 0.25, -188, 0.25, 0);
    this.buildHouseboat(group, 1395, 0.25, -210, -0.45, 1.8);
    this.buildHouseboat(group, 1430, 0.25, -155, 2.3, 3.4);

    // Traditional Chundan Vallam (Kerala Snake Boat) racing hull
    this.buildSnakeBoat(group, 1358, 0.22, -182, 0.08);

    // 5. Fort Kochi Iconic Cantilevered Chinese Fishing Nets (Cheena Vala) along west shore
    const netLineMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.85,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
      })
    );
    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.92 }));
    for (let i = 0; i < 5; i++) {
      const nz = -230 + i * 95;
      if (Math.abs(nz + 60) < 35) continue; // Keep Sea Bridge landing clear
      this.buildChineseFishingNet(group, 1076, 1.0, nz, i * 1.4, teakMat, netLineMat, stoneMat);
    }

    // 5B. Vallarpadam Container Terminal & Gantry Cranes (north shore x: 1125..1245, z: -345..-295)
    this.buildVallarpadamPort(group, ctx, 1185, 1.2, -322);

    // 6. Real Kerala City Streetscape (Kochi MG Road / Town Centre):
    //    - Authentic "Dileeshan's Chaya" Tea Stall (brass Samovar, hanging Nendran bananas, Pazhampori glass case)
    //    - Iconic "Milma" Dairy & Chaya Parlour (blue-white curved canopy, stacked blue milk crates, cooler)
    //    - Flagship "BJP" Kerala Mega Emporium (saffron/white/emerald storefront + Lotus emblem)
    //    - Kochi Metro Elevated Viaduct + "MG ROAD KOCHI METRO" Sky-Station + Live Metro Train
    //    - Multi-story pastel Kerala commercial town buildings, KSRTC Bus Shelter & Yellow-Black Auto-Rickshaws!
    const stuccoMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.86 }));
    const terracottaMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#b8432a', roughness: 0.78 }));
    const darkWoodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#4a2c18', roughness: 0.84 }));

    // Build iconic interactive Chaya & Mega Shops right along Kochi Main Avenue (z = -60)
    this.buildDileeshansChaya(group, ctx, 1238, 1.2, -41);
    this.buildMilmaBooth(group, ctx, 1202, 1.2, -79);
    this.buildBjpShop(group, ctx, 1286, 1.2, -80);

    // Elevated Kochi Metro Viaduct & Animated 3-Car Metro Train
    this.buildKochiMetro(group, ctx);

    // Build Real Kerala Multi-Story Town Commercial Arcades along Kochi MG Road & Marine Drive
    const keralaCityBlocks: {
      id: string;
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      yaw: number;
      wallColor: string;
      trimColor: string;
      title: string;
      subtitle: string;
      signBg: string;
      signAccent: string;
    }[] = [
      {
        id: 'kerala_city_silks',
        x: 1272,
        z: -36,
        w: 22,
        h: 14,
        d: 14,
        yaw: 0,
        wallColor: '#fef3c7',
        trimColor: '#b45309',
        title: 'KOCHI SILKS & TEXTILES',
        subtitle: 'KASAVU SAREES • MUNDUS • WEDDING CENTRE',
        signBg: '#7f1d1d',
        signAccent: '#fde047',
      },
      {
        id: 'kerala_city_bakery',
        x: 1308,
        z: -36,
        w: 20,
        h: 11,
        d: 13,
        yaw: 0,
        wallColor: '#e0f2fe',
        trimColor: '#0369a1',
        title: 'COCHIN BAKERY & HALWA',
        subtitle: 'BANANA CHIPS • KOZHIKODE HALWA • PLUM CAKE',
        signBg: '#0c4a6e',
        signAccent: '#7dd3fc',
      },
      {
        id: 'kerala_city_jewels',
        x: 1244,
        z: -84,
        w: 24,
        h: 15,
        d: 14,
        yaw: Math.PI,
        wallColor: '#fffbeb',
        trimColor: '#ca8a04',
        title: 'MALABAR GOLD & JEWELS',
        subtitle: '916 HALLMARK • KOCHI TOWN CENTRE',
        signBg: '#422006',
        signAccent: '#facc15',
      },
      {
        id: 'kerala_city_hotel',
        x: 1348,
        z: -36,
        w: 22,
        h: 16,
        d: 15,
        yaw: 0,
        wallColor: '#dcfce7',
        trimColor: '#15803d',
        title: 'TRAVANCORE HOTEL & MEALS',
        subtitle: 'SADYA • POROTTA & BEEF • KARIMEEN POLLICHATHU',
        signBg: '#064e3b',
        signAccent: '#86efac',
      },
      {
        id: 'kerala_city_ayurveda',
        x: 1142,
        z: 8,
        w: 18,
        h: 11,
        d: 14,
        yaw: Math.PI / 2,
        wallColor: '#f5f5f4',
        trimColor: '#166534',
        title: 'KERALA AYURVEDA VAIDYASALA',
        subtitle: 'HERBAL PHARMACY • PANCHAKARMA • FORT KOCHI',
        signBg: '#14532d',
        signAccent: '#bbf7d0',
      },
      {
        id: 'kerala_city_supermarket',
        x: 1142,
        z: -116,
        w: 20,
        h: 13,
        d: 14,
        yaw: Math.PI / 2,
        wallColor: '#ffe4e6',
        trimColor: '#be123c',
        title: 'ERNAKULAM SUPERMARKET',
        subtitle: 'SPICES • BLACK PEPPER • CARDAMOM • TEA',
        signBg: '#881337',
        signAccent: '#fda4af',
      },
    ];
    for (const b of keralaCityBlocks) {
      this.buildKeralaCityBuilding(group, ctx, b);
    }

    // Iconic Red & Yellow KSRTC Bus Shelter + 5 Kerala Yellow-and-Black Auto-Rickshaws!
    this.buildKsrtcBusShelter(group, ctx, 1184, 1.2, -43);
    const autoSpots: [number, number, number][] = [
      [1224, -49, Math.PI * 0.42],
      [1252, -49, Math.PI * 0.52],
      [1192, -71, -Math.PI * 0.48],
      [1175, -18, 0.08],
      [1294, -49, Math.PI * 0.46],
    ];
    for (const [ax, az, ayaw] of autoSpots) {
      this.buildKeralaAutoRickshaw(group, ax, 1.22, az, ayaw);
    }

    // Traditional Kerala Nalukettu Homes in residential lanes behind the Kochi Town Strip
    const nalukettuSpots: [number, number, number, number, number][] = [
      [1222, 52, 22, 16, 0.15],
      [1288, 66, 20, 15, -0.1],
      [1220, 128, 21, 15, 0],
      [1455, -12, 20, 14, 0],
      [1398, -14, 18, 13, 0],
    ];
    for (let i = 0; i < nalukettuSpots.length; i++) {
      const [hx, hz, hw, hd, yaw] = nalukettuSpots[i];
      this.buildNalukettuHome(group, ctx, `kerala_home_${i}`, hx, 1.2, hz, hw, hd, yaw, stuccoMat, terracottaMat, darkWoodMat);
    }

    // Vibrant Kerala City Welcome & Backwaters Signage
    this.addKeralaSign(group, ctx, 'KOCHI CITY • KERALA', 'DILEESHANS CHAYA • MILMA • FORT KOCHI', 1142, 6.2, -42, Math.PI / 2, '#064e3b', '#fde047', 12.5, 2.8);
    this.addKeralaSign(group, ctx, 'ALLEPPEY BACKWATERS', 'HOUSEBOATS • SNAKE BOAT JETTY', 1315, 5.2, -108, 0, '#0f766e', '#5eead4', 11, 2.3);

    // 7. Ornate Tiered Kerala Temple Gopuram at (1375, 1.2, 68)
    this.buildKeralaTemple(group, ctx, 1375, 1.2, 68);

    // 8. Munnar Hilltop Tea Estate Viewpoint Pavilion at (1665, hillY, -60)
    const munnarY = KeralaRegion.getGroundHeight(1665, -60) ?? 18;
    const pavDeck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(11, 12, 1.2, 12)), stoneMat);
    pavDeck.position.set(1665, munnarY + 0.5, -60);
    pavDeck.receiveShadow = true;
    const pavRoof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(10.5, 4.2, 8)), terracottaMat);
    pavRoof.position.set(1665, munnarY + 7.2, -60);
    pavRoof.castShadow = true;
    group.add(pavDeck, pavRoof);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      const col = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 5.5, 8)), darkWoodMat);
      col.position.set(1665 + Math.cos(a) * 7.5, munnarY + 3.4, -60 + Math.sin(a) * 7.5);
      group.add(col);
    }
    this.addKeralaSign(group, ctx, 'MUNNAR TEA HILLS', 'WESTERN GHATS SCENIC OVERLOOK', 1652, munnarY + 6.4, -46, -Math.PI / 2, '#14532d', '#86efac', 11, 2.4);

    // 8B. Munnar Cascading Waterfall & Heritage Tea Processing Factory
    this.buildMunnarWaterfallAndFactory(group, ctx, terracottaMat, stuccoMat);

    // 8C. Smart Kerala LED Streetlights along Main Avenue & Southern Boulevard
    this.buildKeralaStreetlights(group);

    // 9. 110 Instanced Swaying Kerala Coconut Palms (ONLY 2 draw calls for 60FPS!)
    this.buildInstancedCoconutPalms(group, ctx);

    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id: 'chunk_kerala_peninsula',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(1430, 15, -60), 540),
      maxDistSq: 2200 * 2200,
    });

    // Map Markers for GPS & Fast Travel (including BJP Shop, Dileeshan's Chaya & Milma Dairy Booth!)
    ctx.markers.push(
      {
        id: 'm_kerala_kochi',
        name: 'Kochi City & Metro (Kerala)',
        district: 'kerala_kochi',
        x: 1195,
        y: 1.2,
        z: -60,
        kind: 'kerala',
        color: '#10b981',
      },
      {
        id: 'm_kerala_bjp',
        name: 'BJP — Kerala Mega Emporium',
        district: 'kerala_kochi',
        x: 1286,
        y: 1.2,
        z: -70,
        kind: 'kerala',
        shopType: 'bjp',
        color: '#ea580c',
      },
      {
        id: 'm_dileeshan_chaya',
        name: "Dileeshan's Chaya (Kerala Tea Stall)",
        district: 'kerala_kochi',
        x: 1238,
        y: 1.2,
        z: -45,
        kind: 'kerala',
        color: '#f59e0b',
      },
      {
        id: 'm_milma_booth',
        name: 'Milma Dairy & Chaya Booth (Kerala)',
        district: 'kerala_kochi',
        x: 1202,
        y: 1.2,
        z: -74,
        kind: 'kerala',
        color: '#0284c7',
      },
      {
        id: 'm_munnar_hills',
        name: 'Munnar Tea Hills & Waterfall (Kerala)',
        district: 'munnar_hills',
        x: 1640,
        y: munnarY,
        z: -60,
        kind: 'kerala',
        color: '#22c55e',
      }
    );
  }

  /**
   * Returns which iconic Kerala Chaya shop the player is currently standing near (for [E] interaction).
   */
  public static getNearbyChayaShop(px: number, pz: number): 'dileeshan' | 'milma' | null {
    if (Math.hypot(px - 1238, pz - -46) < 11.5) return 'dileeshan';
    if (Math.hypot(px - 1202, pz - -74) < 11.5) return 'milma';
    return null;
  }

  private buildBjpShop(group: THREE.Group, ctx: KeralaBuildContext, x: number, y: number, z: number) {
    const shop = new THREE.Group();
    shop.position.set(x, y, z);

    const saffronMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.42, metalness: 0.12 }));
    const emeraldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.48, metalness: 0.1 }));
    const ivoryMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fafaf9', roughness: 0.62 }));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.25, metalness: 0.85 }));
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#fff7ed', roughness: 0.12, metalness: 0.28, emissive: '#fdba74', emissiveIntensity: 0.28 })
    );
    const warmFloorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78 }));

    // Paved forecourt & entrance steps facing south (+z) toward Kochi Main Avenue (z = -60)
    const forecourt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(24.5, 0.36, 17.5)), warmFloorMat);
    forecourt.position.set(0, 0.18, 0.8);
    forecourt.receiveShadow = true;

    // 2-story Flagship Emporium Structure (22m wide x 11.5m tall x 14m deep)
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22, 11.5, 14)), ivoryMat);
    body.position.set(0, 5.95, 0);
    body.castShadow = true;
    body.receiveShadow = true;

    // Iconic Saffron & Emerald Kerala architectural bands
    const saffronBand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22.4, 2.2, 14.3)), saffronMat);
    saffronBand.position.set(0, 10.7, 0);
    const emeraldTrim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22.5, 0.75, 14.4)), emeraldMat);
    emeraldTrim.position.set(0, 4.4, 0);
    const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22.4, 0.9, 14.3)), emeraldMat);
    plinth.position.set(0, 0.65, 0);

    // Front Glass Display Windows & Double Entrance Doors (+z = 7.05)
    const glassLeft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.4, 3.2, 0.25)), glassMat);
    glassLeft.position.set(-6.6, 2.5, 7.06);
    const glassRight = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.4, 3.2, 0.25)), glassMat);
    glassRight.position.set(6.6, 2.5, 7.06);
    const doorCenter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 3.5, 0.3)), glassMat);
    doorCenter.position.set(0, 2.55, 7.12);

    // Grand Saffron Cantilever Entrance Canopy
    const canopy = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(21.6, 0.45, 3.6)), saffronMat);
    canopy.position.set(0, 4.65, 8.6);
    canopy.castShadow = true;
    for (const px of [-9.5, -3.2, 3.2, 9.5]) {
      const pillar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 4.4, 8)), goldMat);
      pillar.position.set(px, 2.4, 10.1);
      shop.add(pillar);
    }

    // Upper floor panoramic showroom glazing
    const upperGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(18.5, 3.0, 0.24)), glassMat);
    upperGlass.position.set(0, 7.6, 7.06);

    // Sculptural 3D Lotus Emblem atop the BJP Facade Crown
    const lotusGroup = new THREE.Group();
    lotusGroup.position.set(0, 14.3, 6.2);
    const lotusBase = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.5, 1.9, 0.5, 10)), emeraldMat);
    lotusGroup.add(lotusBase);
    for (let p = 0; p < 7; p++) {
      const ang = ((p - 3) / 3) * 0.72;
      const petal = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.55, 2.1, 6)), p % 2 === 0 ? saffronMat : goldMat);
      petal.position.set(Math.sin(ang) * 1.15, 0.9 + Math.cos(ang) * 0.45, 0);
      petal.rotation.z = -ang * 0.85;
      lotusGroup.add(petal);
    }

    // Bold Illuminated "BJP" Rooftop & Canopy Signboards facing Kochi Main Avenue (+z)
    const mainSignTex = createNeonSignTexture('BJP', 'KERALA MEGA EMPORIUM • KOCHI CITY', '#9a3412', '#fef08a');
    this.disposableTex.push(mainSignTex);
    const mainSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: mainSignTex,
        emissiveMap: mainSignTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.58,
        roughness: 0.28,
      })
    );
    ctx.neonMaterials.push(mainSignMat);

    const roofSign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15.5, 3.2, 0.55)), mainSignMat);
    roofSign.position.set(0, 12.6, 7.25);

    const canopySign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.2, 1.65, 0.35)), mainSignMat);
    canopySign.position.set(0, 5.5, 10.2);

    shop.add(
      forecourt,
      body,
      saffronBand,
      emeraldTrim,
      plinth,
      glassLeft,
      glassRight,
      doorCenter,
      canopy,
      upperGlass,
      lotusGroup,
      roofSign,
      canopySign
    );
    group.add(shop);

    const collider: AABBCollider = {
      id: 'kerala_bjp_shop',
      minX: x - 11.2,
      maxX: x + 11.2,
      minY: y,
      maxY: y + 16.5,
      minZ: z - 7.2,
      maxZ: z + 7.2,
      isBuilding: true,
    };
    ctx.colliders.push(collider);
    ctx.buildings.push({
      id: 'kerala_bjp_shop',
      x,
      z,
      w: 22,
      h: 13,
      d: 14,
      group: shop,
      collider,
      health: 99999,
      maxHealth: 99999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });
  }

  private buildKochiMetro(group: THREE.Group, ctx: KeralaBuildContext) {
    const concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 }));
    const tealMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0891b2', roughness: 0.38, metalness: 0.25 }));
    const railMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.42, metalness: 0.78 }));
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.14, metalness: 0.25, emissive: '#38bdf8', emissiveIntensity: 0.24, transparent: true, opacity: 0.72 })
    );

    const deckY = 12.8;
    // Continuous elevated Metro Viaduct running along Kochi Main Avenue (z = -60, x: 1095..1525)
    const viaduct = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(430, 1.35, 7.6)), concreteMat);
    viaduct.position.set(1310, deckY - 0.65, -60);
    viaduct.castShadow = true;
    const trimL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(430, 0.42, 0.35)), tealMat);
    trimL.position.set(1310, deckY + 0.1, -63.9);
    const trimR = trimL.clone();
    trimR.position.z = -56.1;
    const trackL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(428, 0.22, 0.24)), railMat);
    trackL.position.set(1310, deckY + 0.12, -61.2);
    const trackR = trackL.clone();
    trackR.position.z = -58.8;
    group.add(viaduct, trimL, trimR, trackL, trackR);

    // Side-straddle portal piers positioned cleanly OUTSIDE the 18m roadway (z = -49.5 & z = -70.5)
    const pierXs = [1106, 1152, 1218, 1266, 1326, 1386, 1446, 1506];
    for (const px of pierXs) {
      const cap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 1.1, 22.8)), concreteMat);
      cap.position.set(px, deckY - 1.75, -60);
      group.add(cap);
      for (const pz of [-70.5, -49.5]) {
        const col = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.75, 0.95, deckY - 2.0, 10)), concreteMat);
        col.position.set(px, (deckY - 2.0) * 0.5 + 1.2, pz);
        group.add(col);
      }
    }

    // "MG ROAD KOCHI METRO" Sky-Station at x = 1225
    const stGroup = new THREE.Group();
    stGroup.position.set(1225, deckY, -60);
    const platform = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36, 0.55, 13.5)), concreteMat);
    platform.position.y = 0.2;
    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(7.2, 7.6, 36, 12, 1, false, 0, Math.PI)),
      glassMat
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.scale.set(0.55, 1, 1);
    canopy.position.y = 4.6;
    const stSignTex = createNeonSignTexture('KOCHI METRO • MG ROAD', 'ALUVA • EDAPPALLY • FORT KOCHI • VYTTILA', '#0e7490', '#e0f2fe');
    this.disposableTex.push(stSignTex);
    const stSignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: stSignTex, emissiveMap: stSignTex, emissive: '#ffffff', emissiveIntensity: 0.48 })
    );
    ctx.neonMaterials.push(stSignMat);
    for (const sz of [-6.9, 6.9]) {
      const sign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(18, 1.9, 0.3)), stSignMat);
      sign.position.set(0, 3.6, sz);
      if (sz < 0) sign.rotation.y = Math.PI;
      stGroup.add(sign);
    }
    stGroup.add(platform, canopy);
    group.add(stGroup);

    // Live Animated 3-Car Kochi Metro Train
    const train = new THREE.Group();
    train.position.set(1250, deckY + 1.55, -60);
    const trainWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.2 }));
    const headLightMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 1.5 }));
    for (let c = -1; c <= 1; c++) {
      const car = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.5, 2.8, 3.0)), trainWhiteMat);
      car.position.x = c * 14.4;
      const stripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.55, 0.55, 3.08)), tealMat);
      stripe.position.set(c * 14.4, -0.5, 0);
      const win = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.6, 1.0, 3.06)), glassMat);
      win.position.set(c * 14.4, 0.45, 0);
      train.add(car, stripe, win);
    }
    for (const endX of [-21.2, 21.2]) {
      const lamp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.2, 0.45, 1.8)), headLightMat);
      lamp.position.set(endX, -0.3, 0);
      train.add(lamp);
    }
    group.add(train);
    this.metroTrain = train;
  }

  private buildKochiRoundabout(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    x: number,
    y: number,
    z: number,
    roadMat: THREE.Material
  ) {
    const rb = new THREE.Group();
    rb.position.set(x, y, z);

    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 }));
    const waterMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.14, emissive: '#0891b2', emissiveIntensity: 0.25 }));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.78, roughness: 0.25 }));

    const apron = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(14.5, 14.5, 0.18, 24)), roadMat);
    apron.position.y = 0.08;
    const basinRim = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(4.4, 4.8, 1.1, 18)), stoneMat);
    basinRim.position.y = 0.55;
    const pool = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.8, 3.8, 0.2, 16)), waterMat);
    pool.position.y = 1.05;
    const spire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.45, 0.9, 3.4, 12)), stoneMat);
    spire.position.y = 2.4;
    const kalash = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.85, 12, 10)), goldMat);
    kalash.position.y = 4.35;
    const jet = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(1.1, 2.2, 10)), waterMat);
    jet.position.y = 5.4;

    rb.add(apron, basinRim, pool, spire, kalash, jet);
    group.add(rb);
    ctx.colliders.push({
      id: 'kerala_kochi_roundabout_fountain',
      minX: x - 3.6,
      maxX: x + 3.6,
      minY: y,
      maxY: y + 6,
      minZ: z - 3.6,
      maxZ: z + 3.6,
      isBuilding: true,
    });
  }

  private buildVallarpadamPort(group: THREE.Group, ctx: KeralaBuildContext, x: number, y: number, z: number) {
    const port = new THREE.Group();
    port.position.set(x, y, z);

    const concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.88 }));
    const craneRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.35 }));
    const craneWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }));
    const shipHullMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 }));
    const boxColors = ['#0284c7', '#ea580c', '#15803d', '#b91c1c', '#d97706'].map((c) =>
      this.trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.68 }))
    );

    const quay = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(118, 1.4, 52)), concreteMat);
    quay.position.y = 0.6;
    quay.receiveShadow = true;
    port.add(quay);

    // 3 Towering Ship-to-Shore Container Gantry Cranes overlooking northern bay
    for (let g = -1; g <= 1; g++) {
      const gx = g * 34;
      for (const lx of [-4.2, 4.2]) {
        for (const lz of [-4.2, 4.2]) {
          const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 24, 0.9)), craneRedMat);
          leg.position.set(gx + lx, 12.5, -16 + lz);
          port.add(leg);
        }
      }
      const boom = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 1.8, 36)), craneWhiteMat);
      boom.position.set(gx, 23.2, -24);
      const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.6, 2.8, 4.8)), craneRedMat);
      cabin.position.set(gx, 21.4, -22);
      port.add(boom, cabin);
    }

    // Stacked colorful shipping containers
    for (let r = 0; r < 6; r++) {
      for (let h = 0; h < 2 + (r % 2); h++) {
        const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 2.7, 3.2)), boxColors[(r + h) % boxColors.length]);
        box.position.set(-42 + r * 16.5, 2.65 + h * 2.75, 10 + (r % 2) * 5);
        port.add(box);
      }
    }

    // Container Feeder Ship moored right off the northern quay edge
    const ship = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(62, 4.2, 13)), shipHullMat);
    ship.position.set(0, 0.2, -38);
    const bridge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.5, 8.5, 10.5)), craneWhiteMat);
    bridge.position.set(22, 6.2, -38);
    port.add(ship, bridge);

    const signTex = createNeonSignTexture('VALLARPADAM PORT', 'COCHIN INTERNATIONAL CONTAINER TERMINAL', '#1e3a8a', '#38bdf8');
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: '#ffffff', emissiveIntensity: 0.42 }));
    ctx.neonMaterials.push(signMat);
    const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 2.6, 0.4)), signMat);
    board.position.set(0, 5.2, 24);
    port.add(board);

    group.add(port);
    ctx.colliders.push({
      id: 'kerala_vallarpadam_containers',
      minX: x - 52,
      maxX: x + 52,
      minY: y,
      maxY: y + 12,
      minZ: z + 4,
      maxZ: z + 24,
      isBuilding: true,
    });
  }

  private buildMunnarWaterfallAndFactory(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    terracottaMat: THREE.Material,
    stuccoMat: THREE.Material
  ) {
    // 1. Cascading Munnar Waterfall at (1548, hillY, 28)
    const fallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.35,
        roughness: 0.15,
        transparent: true,
        opacity: 0.86,
      })
    );
    const rockMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 }));
    const wfGroup = new THREE.Group();
    const topY = KeralaRegion.getGroundHeight(1595, 28) ?? 15;
    wfGroup.position.set(1555, 1.2, 28);

    const cliff = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(8.5, 1)), rockMat);
    cliff.scale.set(1.2, 1.6, 1.6);
    cliff.position.set(14, topY * 0.45, 0);
    const plungePool = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(11, 11, 0.35, 18)), fallMat);
    plungePool.position.set(-2, 0.25, 0);
    wfGroup.add(cliff, plungePool);

    for (let s = -1; s <= 1; s++) {
      const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.4, topY + 4, 2.4)), fallMat);
      strip.position.set(7.5, topY * 0.48, s * 2.6);
      strip.rotation.z = 0.42;
      wfGroup.add(strip);
      this.waterfallStrips.push(strip);
    }
    group.add(wfGroup);

    // 2. Heritage Munnar Tea Processing Factory at (1548, hillY, -112)
    const fy = KeralaRegion.getGroundHeight(1548, -112) ?? 7.5;
    const fac = new THREE.Group();
    fac.position.set(1548, fy, -112);
    const hall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(24, 7.5, 15)), stuccoMat);
    hall.position.y = 3.75;
    hall.castShadow = true;
    const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(16, 4.2, 4)), terracottaMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.25, 1, 0.78);
    roof.position.y = 9.5;
    const chimney = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.65, 0.95, 9, 10)), terracottaMat);
    chimney.position.set(8, 9.5, -4);
    fac.add(hall, roof, chimney);
    group.add(fac);

    this.addKeralaSign(group, ctx, 'MUNNAR TEA ESTATE', 'FRESH LEAF PROCESSING • HIGH RANGE', 1548, fy + 6.4, -104, 0, '#14532d', '#86efac', 12, 2.2);
    ctx.colliders.push({
      id: 'kerala_munnar_factory',
      minX: 1536,
      maxX: 1560,
      minY: fy,
      maxY: fy + 12,
      minZ: -120,
      maxZ: -104,
      isBuilding: true,
    });
  }

  private buildKeralaStreetlights(group: THREE.Group) {
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.35 }));
    const lampMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 1.4, roughness: 0.2 })
    );
    const coords: [number, number][] = [];
    for (let lx = 1130; lx <= 1500; lx += 38) {
      coords.push([lx, -50.2], [lx + 16, -69.8]);
    }
    for (let lx = 1185; lx <= 1420; lx += 44) {
      coords.push([lx, 25.5]);
    }
    for (const [lx, lz] of coords) {
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6)), poleMat);
      pole.position.set(lx, 4.3, lz);
      const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.22, 0.45)), lampMat);
      head.position.set(lx, 7.45, lz);
      group.add(pole, head);
    }
  }

  private buildDileeshansChaya(group: THREE.Group, ctx: KeralaBuildContext, x: number, y: number, z: number) {
    const shop = new THREE.Group();
    shop.position.set(x, y, z);

    const wallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fef9e7', roughness: 0.82 }));
    const tealMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.72 }));
    const tinRoofMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.48, metalness: 0.55 }));
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#6b3e1f', roughness: 0.85 }));
    const brassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.22, metalness: 0.92 }));
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.45 })
    );
    const bananaMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.65 }));
    const snackMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.78 }));
    const stoolRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.55 }));
    const stoolBlueMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.55 }));
    const warmInteriorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0.45 })
    );

    // Concrete platform apron & main rustic tea-stall structure (faces north toward z = -60 road)
    const apron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(14.5, 0.35, 11.5)), this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.9 })));
    apron.position.set(0, 0.17, -1.0);
    apron.receiveShadow = true;
    const backRoom = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.2, 4.4, 6.2)), wallMat);
    backRoom.position.set(0, 2.4, 1.4);
    backRoom.castShadow = true;
    backRoom.receiveShadow = true;
    const lowerBand = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.35, 1.35, 6.35)), tealMat);
    lowerBand.position.set(0, 0.9, 1.4);
    const warmBack = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(9.6, 3.2)), warmInteriorMat);
    warmBack.position.set(0, 2.5, -1.72);
    warmBack.rotation.y = Math.PI;

    // Sloped corrugated tin roof extending over the front veranda & tea counter
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.8, 0.24, 10.2)), tinRoofMat);
    roof.position.set(0, 4.95, -0.3);
    roof.rotation.x = -0.14;
    roof.castShadow = true;

    // Front wooden veranda posts
    for (const px of [-6.0, -2.0, 2.0, 6.0]) {
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 4.4, 8)), woodMat);
      post.position.set(px, 2.35, -4.4);
      shop.add(post);
    }

    // Authentic Kerala Tea Counter + Gleaming Brass SAMOVAR Tea Boiler + Kettle!
    const counter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 1.15, 1.2)), woodMat);
    counter.position.set(-1.2, 0.92, -2.2);
    const samovarBase = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.95, 14)), brassMat);
    samovarBase.position.set(-3.2, 1.95, -2.2);
    const samovarChimney = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 0.55, 12)), brassMat);
    samovarChimney.position.set(-3.2, 2.65, -2.2);
    const kettle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 12)), tinRoofMat);
    kettle.position.set(-2.2, 1.65, -2.2);

    // Warm-Lit Glass Snack Showcase (Pazhampori, Parippu Vada & Unniyappam trays!)
    const snackFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.8, 1.05, 0.82)), glassMat);
    snackFrame.position.set(0.5, 2.02, -2.2);
    for (let t = 0; t < 3; t++) {
      const tray = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.18, 0.56)), snackMat);
      tray.position.set(-0.35 + t * 0.84, 1.72, -2.2);
      shop.add(tray);
    }

    // Hanging Nendran Banana Bunches (Kola) right along the front eaves!
    for (const bx of [-4.4, -0.6, 3.6]) {
      const stalk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6)), tealMat);
      stalk.position.set(bx, 3.85, -4.15);
      shop.add(stalk);
      for (let b = 0; b < 5; b++) {
        const bunch = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 8, 7)), bananaMat);
        bunch.scale.set(1.15, 0.65, 1.15);
        bunch.position.set(bx, 3.72 - b * 0.16, -4.15);
        shop.add(bunch);
      }
    }

    // Classic Wooden Tea Bench & Colorful Roadside Plastic Stools
    const bench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 0.52, 0.72)), woodMat);
    bench.position.set(3.4, 0.6, -3.5);
    const table = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.6, 0.85, 1.2)), woodMat);
    table.position.set(3.4, 0.76, -2.2);
    shop.add(apron, backRoom, lowerBand, warmBack, roof, counter, samovarBase, samovarChimney, kettle, snackFrame, bench, table);

    const stoolPositions: [number, number, boolean][] = [
      [-3.5, -3.8, true],
      [-2.1, -3.9, false],
      [-0.6, -3.8, true],
      [1.2, -3.9, false],
    ];
    for (const [sx, sz, isRed] of stoolPositions) {
      const stool = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.52, 8)),
        isRed ? stoolRedMat : stoolBlueMat
      );
      stool.position.set(sx, 0.6, sz);
      shop.add(stool);
    }

    // Bold Illuminated Signboard: "DILEESHAN'S CHAYA • ദിലീഷന്റെ ചായ"
    const signTex = createNeonSignTexture("DILEESHAN'S CHAYA", 'HOT CHAYA • PAZHAMPORI • SULAYMANI • VADA', '#7c2d12', '#fde047');
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.42,
        roughness: 0.38,
      })
    );
    ctx.neonMaterials.push(signMat);
    const signBoard = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12.2, 2.1, 0.4)), signMat);
    signBoard.position.set(0, 5.85, -4.45);
    signBoard.rotation.y = Math.PI;
    shop.add(signBoard);

    group.add(shop);
    ctx.colliders.push({
      id: 'kerala_dileeshans_chaya',
      minX: x - 6.4,
      maxX: x + 6.4,
      minY: y,
      maxY: y + 6.5,
      minZ: z - 2.0,
      maxZ: z + 4.8,
      isBuilding: true,
    });
  }

  private buildMilmaBooth(group: THREE.Group, ctx: KeralaBuildContext, x: number, y: number, z: number) {
    const booth = new THREE.Group();
    booth.position.set(x, y, z);

    const milmaBlueMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.42, metalness: 0.14 }));
    const milmaWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.52 }));
    const milmaRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }));
    const crateBlueMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.65 }));
    const coolerGlassMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.14, metalness: 0.22, emissive: '#e0f2fe', emissiveIntensity: 0.25 })
    );

    // Concrete pad & iconic crisp-white + royal-blue Milma Kiosk (faces south toward z = -60 main road)
    const pad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(12.5, 0.35, 10.2)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.88 }))
    );
    pad.position.set(0, 0.17, 0.8);
    pad.receiveShadow = true;

    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.4, 3.6, 5.4)), milmaWhiteMat);
    body.position.set(0, 2.0, -0.8);
    body.castShadow = true;
    body.receiveShadow = true;

    const blueLower = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.52, 1.3, 5.52)), milmaBlueMat);
    blueLower.position.set(0, 0.9, -0.8);

    const redStripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.58, 0.24, 5.58)), milmaRedMat);
    redStripe.position.set(0, 1.62, -0.8);

    // Iconic Curved Blue-and-White Milma Fiberglass Canopy
    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(3.4, 3.6, 10.6, 14, 1, false, 0, Math.PI)),
      milmaBlueMat
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.scale.set(0.45, 1, 1.15);
    canopy.position.set(0, 3.85, 0.5);
    canopy.castShadow = true;

    // Front Serving Window Counter + Chilled Dairy Cooler
    const counter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.8, 0.22, 0.95)), milmaBlueMat);
    counter.position.set(0, 1.5, 2.25);
    const windowGlass = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(5.2, 1.7)), coolerGlassMat);
    windowGlass.position.set(0, 2.55, 1.94);

    // Stacked Blue Plastic Milma Milk Crates right beside the booth!
    for (let cx = 0; cx < 2; cx++) {
      for (let cy = 0; cy < 3; cy++) {
        const crate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.75, 0.42, 0.62)), crateBlueMat);
        crate.position.set(-4.9 + cx * 0.85, 0.55 + cy * 0.43, 1.1);
        booth.add(crate);
      }
    }

    // Blue-and-White Milma Patio Umbrella Table for Chaya & Sip-Up breaks
    const umbPole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 8)), milmaWhiteMat);
    umbPole.position.set(4.5, 1.65, 2.6);
    const umbTop = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(1.85, 0.72, 10)), milmaBlueMat);
    umbTop.position.set(4.5, 3.1, 2.6);
    const roundTbl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 12)), milmaWhiteMat);
    roundTbl.position.set(4.5, 1.05, 2.6);

    // Bold Iconic MILMA Signboard facing the road
    const signTex = createNeonSignTexture('MILMA • KERALA DAIRY', 'FRESH MILK • CHAYA • PEDA • SIP-UP • ICE CREAM', '#0369a1', '#ffffff');
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.44,
        roughness: 0.35,
      })
    );
    ctx.neonMaterials.push(signMat);
    const signBoard = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.6, 2.0, 0.4)), signMat);
    signBoard.position.set(0, 5.15, 2.15);

    booth.add(pad, body, blueLower, redStripe, canopy, counter, windowGlass, umbPole, umbTop, roundTbl, signBoard);
    group.add(booth);

    ctx.colliders.push({
      id: 'kerala_milma_booth',
      minX: x - 5.2,
      maxX: x + 5.2,
      minY: y,
      maxY: y + 6.0,
      minZ: z - 3.8,
      maxZ: z + 2.4,
      isBuilding: true,
    });
  }

  private buildKeralaCityBuilding(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    b: {
      id: string;
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      yaw: number;
      wallColor: string;
      trimColor: string;
      title: string;
      subtitle: string;
      signBg: string;
      signAccent: string;
    }
  ) {
    const bldg = new THREE.Group();
    bldg.position.set(b.x, 1.2, b.z);
    bldg.rotation.y = b.yaw;

    const wallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.82 }));
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.65 }));
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.18, metalness: 0.6 }));

    const main = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w, b.h, b.d)), wallMat);
    main.position.y = b.h * 0.5;
    main.castShadow = true;
    main.receiveShadow = true;
    bldg.add(main);

    // Rooftop parapet trim + floor slab cornice bands + Kerala commercial window ribbons
    const parapet = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w + 0.6, 0.9, b.d + 0.6)), trimMat);
    parapet.position.y = b.h + 0.35;
    bldg.add(parapet);

    const floors = Math.max(2, Math.floor(b.h / 4));
    for (let fl = 1; fl < floors; fl++) {
      const fy = fl * 3.8;
      const band = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w + 0.5, 0.36, b.d + 0.5)), trimMat);
      band.position.y = fy;
      const win = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w * 0.84, 1.65, 0.25)), glassMat);
      win.position.set(0, fy + 1.6, -b.d * 0.5 - 0.04);
      bldg.add(band, win);
    }

    // Ground-floor glowing storefront glass + awning facing the road (-z in local space)
    const shopFront = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w * 0.86, 2.9, 0.25)), glassMat);
    shopFront.position.set(0, 1.6, -b.d * 0.5 - 0.06);
    const awning = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(b.w + 0.6, 0.28, 2.2)), trimMat);
    awning.position.set(0, 3.6, -b.d * 0.5 - 1.0);
    bldg.add(shopFront, awning);

    // Bold Kerala town commercial signboard mounted above the ground floor awning
    const signTex = createNeonSignTexture(b.title, b.subtitle, b.signBg, b.signAccent);
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.35,
        roughness: 0.4,
      })
    );
    ctx.neonMaterials.push(signMat);
    const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(Math.min(b.w * 0.92, 16), 2.1, 0.38)), signMat);
    board.position.set(0, 4.9, -b.d * 0.5 - 0.35);
    board.rotation.y = Math.PI;
    bldg.add(board);

    group.add(bldg);
    const halfX = Math.abs(Math.cos(b.yaw)) > 0.5 ? b.w * 0.5 : b.d * 0.5;
    const halfZ = Math.abs(Math.cos(b.yaw)) > 0.5 ? b.d * 0.5 : b.w * 0.5;
    const collider: AABBCollider = {
      id: b.id,
      minX: b.x - halfX,
      maxX: b.x + halfX,
      minY: 1.2,
      maxY: 1.2 + b.h + 1,
      minZ: b.z - halfZ,
      maxZ: b.z + halfZ,
      isBuilding: true,
    };
    ctx.colliders.push(collider);
    ctx.buildings.push({
      id: b.id,
      x: b.x,
      z: b.z,
      w: halfX * 2,
      h: b.h,
      d: halfZ * 2,
      group: bldg,
      collider,
      health: 9999,
      maxHealth: 9999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });
  }

  private buildKsrtcBusShelter(group: THREE.Group, ctx: KeralaBuildContext, x: number, y: number, z: number) {
    const stop = new THREE.Group();
    stop.position.set(x, y, z);

    const redMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.52 }));
    const yellowMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 }));
    const metalMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.48, metalness: 0.65 }));

    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.2, 2.9, 0.25)), yellowMat);
    backWall.position.set(0, 1.55, 1.3);
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.8, 0.28, 3.2)), redMat);
    roof.position.set(0, 3.15, 0.1);
    const bench = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.4, 0.45, 0.72)), metalMat);
    bench.position.set(0, 0.5, 0.75);
    for (const px of [-3.8, 3.8]) {
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8)), metalMat);
      pole.position.set(px, 1.5, -1.1);
      stop.add(pole);
    }
    stop.add(backWall, roof, bench);

    const signTex = createNeonSignTexture('KSRTC BUS STOP', 'FORT KOCHI • ERNAKULAM • ALLEPPEY • MUNNAR', '#991b1b', '#fef08a');
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: '#ffffff', emissiveIntensity: 0.34 }));
    ctx.neonMaterials.push(signMat);
    const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.8, 1.25, 0.3)), signMat);
    board.position.set(0, 3.9, -1.1);
    board.rotation.y = Math.PI;
    stop.add(board);

    group.add(stop);
  }

  private buildKeralaAutoRickshaw(group: THREE.Group, x: number, y: number, z: number, yaw: number) {
    const auto = new THREE.Group();
    auto.position.set(x, y, z);
    auto.rotation.y = yaw;

    const yellowMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.38, metalness: 0.22 }));
    const blackMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.58 }));
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#93c5fd', roughness: 0.14, metalness: 0.4 }));
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.9 }));
    const headMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.9 }));

    // Classic Kerala Yellow-and-Black 3-Wheeler Auto-Rickshaw body
    const lowerBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.42, 0.72, 2.55)), yellowMat);
    lowerBody.position.set(0, 0.62, 0);
    lowerBody.castShadow = true;
    const upperCanopy = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.38, 0.88, 1.85)), blackMat);
    upperCanopy.position.set(0, 1.38, -0.25);
    upperCanopy.castShadow = true;
    const frontShield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.22, 0.68, 0.14)), glassMat);
    frontShield.position.set(0, 1.28, 0.88);
    frontShield.rotation.x = -0.2;
    const nose = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.55)), yellowMat);
    nose.position.set(0, 0.62, 1.32);
    const headlamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10)), headMat);
    headlamp.rotation.x = Math.PI / 2;
    headlamp.position.set(0, 0.74, 1.62);

    // 3 Wheels (1 front + 2 rear)
    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10));
    wheelGeo.rotateZ(Math.PI / 2);
    const wFront = new THREE.Mesh(wheelGeo, tireMat);
    wFront.position.set(0, 0.24, 1.24);
    const wRL = new THREE.Mesh(wheelGeo, tireMat);
    wRL.position.set(-0.68, 0.24, -0.9);
    const wRR = wRL.clone();
    wRR.position.x = 0.68;

    auto.add(lowerBody, upperCanopy, frontShield, nose, headlamp, wFront, wRL, wRR);
    group.add(auto);
  }

  private buildIndiaGateArch(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    x: number,
    y: number,
    z: number
  ) {
    const sandstoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#d8a66e', roughness: 0.82 }));
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#c0874c', roughness: 0.78 }));

    const archGroup = new THREE.Group();
    archGroup.position.set(x, y, z);

    // Left & Right Monumental Piers straddling the 18m roadway (open 22m drive-through span!)
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.5, 22, 6.2)), sandstoneMat);
      pier.position.set(0, 11, side * 14.5);
      pier.castShadow = true;
      pier.receiveShadow = true;
      archGroup.add(pier);

      ctx.colliders.push({
        id: `india_gate_pier_${side}`,
        minX: x - 3.6,
        maxX: x + 3.6,
        minY: y,
        maxY: y + 24,
        minZ: z + side * 14.5 - 3.4,
        maxZ: z + side * 14.5 + 3.4,
        isBuilding: true,
      });
    }

    // Grand Entablature, Stepped Attic & Arch Vault above road
    const lintel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 6.2, 35.5)), sandstoneMat);
    lintel.position.set(0, 21.8, 0);
    lintel.castShadow = true;
    const cornice = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.4, 1.4, 37.2)), trimMat);
    cornice.position.set(0, 25.4, 0);
    const crown = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.0, 2.8, 28)), sandstoneMat);
    crown.position.set(0, 27.4, 0);

    // Decorative semi-arch beneath lintel
    const vault = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(11.2, 1.35, 8, 20, Math.PI)),
      trimMat
    );
    vault.rotation.y = Math.PI / 2;
    vault.position.set(0, 12.2, 0);
    archGroup.add(lintel, cornice, crown, vault);

    // Crisp "INDIA • KERALA" Signboard on both west & east faces of the arch
    const signTex = createNeonSignTexture('INDIA • KERALA', 'WELCOME TO GODS OWN COUNTRY', '#451a03', '#fbbf24');
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.35,
        roughness: 0.45,
      })
    );
    for (const face of [-1, 1]) {
      const plaque = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(18, 4.2)), signMat);
      plaque.position.set(face * 3.72, 22.0, 0);
      plaque.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
      archGroup.add(plaque);
    }

    // Twin Indian Tricolor Flags atop the arch!
    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 256;
    flagCanvas.height = 160;
    const fctx = flagCanvas.getContext('2d')!;
    fctx.fillStyle = '#ff9933';
    fctx.fillRect(0, 0, 256, 53);
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 53, 256, 54);
    fctx.fillStyle = '#138808';
    fctx.fillRect(0, 107, 256, 53);
    fctx.strokeStyle = '#000080';
    fctx.lineWidth = 4;
    fctx.beginPath();
    fctx.arc(128, 80, 18, 0, Math.PI * 2);
    fctx.stroke();
    const flagTex = new THREE.CanvasTexture(flagCanvas);
    flagTex.colorSpace = THREE.SRGBColorSpace;
    this.disposableTex.push(flagTex);
    const flagMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.7, side: THREE.DoubleSide })
    );
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8, roughness: 0.25 }));

    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 10, 8)), poleMat);
      pole.position.set(0, 33.5, side * 12);
      const flag = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(5.6, 3.5)), flagMat);
      flag.position.set(2.8, 36.4, side * 12);
      archGroup.add(pole, flag);
      this.tricolorFlags.push(flag);
    }

    group.add(archGroup);
  }

  private buildHouseboat(
    group: THREE.Group,
    x: number,
    y: number,
    z: number,
    yaw: number,
    phase: number
  ): THREE.Group {
    const boat = new THREE.Group();
    boat.position.set(x, y, z);
    boat.rotation.y = yaw;

    const hullMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.82 }));
    const bambooMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#c49a56', roughness: 0.92 }));
    const deckMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#855834', roughness: 0.86 }));
    const lanternMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 0.95,
      })
    );

    // Long curved wooden Kettuvallam hull
    const hull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.4, 1.4, 18.5)), hullMat);
    hull.position.y = 0.5;
    hull.castShadow = true;
    const bow = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(3.2, 4.2, 4)), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.85, 10.8);
    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.0, 0.25, 17.5)), deckMat);
    deck.position.y = 1.25;

    // Arched woven coir/bamboo Kettuvallam roof vault
    const roof = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.75, 2.75, 11.5, 12, 1, false, 0, Math.PI)),
      bambooMat
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.set(0, 1.35, -1.0);
    roof.castShadow = true;

    // Warm bow lantern
    const lantern = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.32, 8, 8)), lanternMat);
    lantern.position.set(0, 2.5, 7.6);

    boat.add(hull, bow, deck, roof, lantern);
    group.add(boat);
    this.houseboats.push({ group: boat, baseY: y, phase });
    return boat;
  }

  private buildSnakeBoat(group: THREE.Group, x: number, y: number, z: number, yaw: number) {
    const boat = new THREE.Group();
    boat.position.set(x, y, z);
    boat.rotation.y = yaw;
    const mat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#2b1a10', roughness: 0.72 }));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.75, roughness: 0.3 }));

    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.6, 0.7, 24)), mat);
    body.position.y = 0.3;
    // Soaring curved Chundan Vallam stern ("cobra hood")
    const stern = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 5.2, 1.4)), mat);
    stern.position.set(0, 2.4, -12.6);
    stern.rotation.x = -0.35;
    const brassTip = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.55, 8, 8)), goldMat);
    brassTip.position.set(0, 4.8, -13.5);
    boat.add(body, stern, brassTip);
    group.add(boat);
    this.houseboats.push({ group: boat, baseY: y, phase: 4.1 });
  }

  private buildChineseFishingNet(
    group: THREE.Group,
    x: number,
    y: number,
    z: number,
    phase: number,
    woodMat: THREE.Material,
    netMat: THREE.Material,
    stoneMat: THREE.Material
  ) {
    const rig = new THREE.Group();
    rig.position.set(x, y, z);

    // Timber platform & twin leaning cantilever booms reaching westward out over the Arabian Sea!
    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5, 0.4, 5)), woodMat);
    deck.position.y = 0.6;
    const mainMast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 11.5, 6)), woodMat);
    mainMast.position.set(-2.2, 5.6, 0);
    mainMast.rotation.z = 0.42;

    const armL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 14.5, 6)), woodMat);
    armL.position.set(-8.6, 8.2, -2.8);
    armL.rotation.z = 1.15;
    armL.rotation.y = 0.22;

    const armR = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 14.5, 6)), woodMat);
    armR.position.set(-8.6, 8.2, 2.8);
    armR.rotation.z = 1.15;
    armR.rotation.y = -0.22;

    // Suspended square fishing net dipping toward the ocean
    const net = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(5.6, 3.8, 4, 1, true)), netMat);
    net.rotation.x = Math.PI;
    net.rotation.y = Math.PI / 4;
    net.position.set(-14.2, 4.4, 0);

    // Hanging boulder counterweights on shore end
    const rock = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.85, 0)), stoneMat);
    rock.position.set(2.2, 2.2, 0);

    rig.add(deck, mainMast, armL, armR, net, rock);
    group.add(rig);
    this.fishingNets.push({ rig, net, baseNetY: 4.4, phase });
  }

  private buildNalukettuHome(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    id: string,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    yaw: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material,
    woodMat: THREE.Material
  ) {
    const home = new THREE.Group();
    home.position.set(x, y, z);
    home.rotation.y = yaw;

    // Raised granite plinth & whitewashed walls
    const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 1.4, 0.85, d + 1.4)), woodMat);
    plinth.position.y = 0.42;
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 1.6, 5.2, d - 1.6)), wallMat);
    body.position.y = 3.4;
    body.castShadow = true;
    body.receiveShadow = true;

    // Pillared Front Veranda (Charupadi)
    const pillarGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 7));
    for (let px = -w * 0.44; px <= w * 0.45; px += w * 0.22) {
      const p = new THREE.Mesh(pillarGeo, woodMat);
      p.position.set(px, 3.2, d * 0.48);
      home.add(p);
    }

    // Iconic Sloped Terracotta Mangalore-Tile Roof with deep overhanging wooden eaves!
    const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 4.6, 4)), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    roof.position.y = 8.1;
    roof.castShadow = true;

    // Decorative wooden ridge finial (Mukhappu)
    const ridge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.45, 0.55, 0.55)), woodMat);
    ridge.position.y = 10.3;

    home.add(plinth, body, roof, ridge);
    group.add(home);

    const collider: AABBCollider = {
      id,
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y,
      maxY: y + 10.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      isBuilding: true,
    };
    ctx.colliders.push(collider);
    ctx.buildings.push({
      id,
      x,
      z,
      w,
      h: 10,
      d,
      group: home,
      collider,
      health: 9999,
      maxHealth: 9999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });
  }

  private buildKeralaTemple(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    x: number,
    y: number,
    z: number
  ) {
    const temple = new THREE.Group();
    temple.position.set(x, y, z);

    const goldStoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e6b85c', roughness: 0.62, metalness: 0.22 }));
    const carvedCreamMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f5e6c8', roughness: 0.76 }));
    const copperGoldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.28, metalness: 0.78 }));
    const tankWaterMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0d9488', roughness: 0.2, metalness: 0.15 }));

    // Base compound plinth
    const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(28, 2.2, 22)), carvedCreamMat);
    base.position.y = 1.1;
    base.receiveShadow = true;
    temple.add(base);

    // 6-Tiered Stepped Dravidian / Padmanabha Gopuram Tower
    for (let t = 0; t < 6; t++) {
      const tw = 18 - t * 2.1;
      const td = 12 - t * 1.3;
      const ty = 2.2 + t * 3.4 + 1.7;
      const tier = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(tw, 3.1, td)),
        t % 2 === 0 ? goldStoneMat : carvedCreamMat
      );
      tier.position.y = ty;
      tier.castShadow = t < 3;
      tier.receiveShadow = true;
      temple.add(tier);

      const cornice = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(tw + 0.8, 0.45, td + 0.8)), copperGoldMat);
      cornice.position.y = ty + 1.65;
      temple.add(cornice);
    }

    // Ornate Barrel-Vaulted Shala Roof & 5 Golden Kalasam Finials
    const shala = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.4, 2.8, 8.2, 10)), copperGoldMat);
    shala.rotation.z = Math.PI / 2;
    shala.position.y = 24.4;
    temple.add(shala);

    for (let k = -2; k <= 2; k++) {
      const kalasam = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.42, 1.8, 8)), copperGoldMat);
      kalasam.position.set(k * 1.7, 27.6, 0);
      temple.add(kalasam);
    }

    // Sacred Stepped Temple Pond (Padmatheertham) beside the Gopuram
    const tankRim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(24, 0.7, 18)), carvedCreamMat);
    tankRim.position.set(32, 0.35, 0);
    const tankWater = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(20, 14)), tankWaterMat);
    tankWater.rotation.x = -Math.PI / 2;
    tankWater.position.set(32, 0.74, 0);
    temple.add(tankRim, tankWater);

    group.add(temple);

    const collider: AABBCollider = {
      id: 'kerala_temple_gopuram',
      minX: x - 14,
      maxX: x + 14,
      minY: y,
      maxY: y + 28,
      minZ: z - 11,
      maxZ: z + 11,
      isBuilding: true,
    };
    ctx.colliders.push(collider);
    ctx.buildings.push({
      id: 'kerala_temple_gopuram',
      x,
      z,
      w: 26,
      h: 28,
      d: 20,
      group: temple,
      collider,
      health: 99999,
      maxHealth: 99999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });
  }

  private addKeralaSign(
    group: THREE.Group,
    ctx: KeralaBuildContext,
    title: string,
    subtitle: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    bg: string,
    accent: string,
    w: number,
    h: number
  ) {
    const tex = createNeonSignTexture(title, subtitle, bg, accent);
    this.disposableTex.push(tex);
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: '#ffffff',
        emissiveIntensity: 0.38,
        roughness: 0.4,
      })
    );
    ctx.neonMaterials.push(mat);
    const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, 0.45)), mat);
    board.position.set(x, y, z);
    board.rotation.y = yaw;
    group.add(board);
  }

  private buildInstancedCoconutPalms(group: THREE.Group, ctx: KeralaBuildContext) {
    const palmCoords: [number, number][] = [];
    let seed = 8842;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Place 110 lush Kerala coconut palms around coastline, backwaters & Munnar foothills
    for (let i = 0; i < 150 && palmCoords.length < 110; i++) {
      const px = 1082 + rand() * 640;
      const pz = -355 + rand() * 590;
      // Avoid main roads, Alleppey water center, and temple footprint
      if (Math.abs(pz + 60) < 22) continue;
      if (Math.abs(px - 1165) < 18) continue;
      if (px > 1252 && px < 1478 && pz > -268 && pz < -112) continue;
      if (px > 1350 && px < 1435 && pz > 44 && pz < 92) continue;
      if (px > 1195 && px < 1340 && pz > -34 && pz < 2) continue;
      palmCoords.push([px, pz]);
    }

    const count = palmCoords.length;
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.38, 10.5, 6));
    trunkGeo.translate(0, 5.25, 0);
    const crownGeo = this.trackGeo(new THREE.ConeGeometry(3.8, 2.6, 7));
    crownGeo.translate(0, 10.2, 0);

    const trunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#78583e', roughness: 0.92 }));
    const frondMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.82 }));
    frondMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = ctx.palmWindUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float sway = sin(uTime * 1.8 + instanceMatrix[3][0] * 0.12 + instanceMatrix[3][2] * 0.12) * 0.35;
           transformed.x += sway * max(0.0, (position.y - 8.5) * 0.45);`
        );
    };

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns = new THREE.InstancedMesh(crownGeo, frondMat, count);
    trunks.castShadow = false;
    crowns.castShadow = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const [px, pz] = palmCoords[i];
      const py = KeralaRegion.getGroundHeight(px, pz) ?? 1.2;
      dummy.position.set(px, py - 0.15, pz);
      dummy.rotation.set((rand() - 0.5) * 0.22, rand() * Math.PI * 2, (rand() - 0.5) * 0.22);
      const sc = 0.85 + rand() * 0.55;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();

    group.add(trunks, crowns);
  }

  public update(elapsed: number) {
    // Gentle Alleppey Backwaters houseboat & snake-boat buoyancy bobbing
    for (let i = 0; i < this.houseboats.length; i++) {
      const b = this.houseboats[i];
      b.group.position.y = b.baseY + Math.sin(elapsed * 1.45 + b.phase) * 0.14;
      b.group.rotation.z = Math.sin(elapsed * 1.15 + b.phase) * 0.035;
    }
    // Actively cruising Backwaters Kettuvallam Houseboat
    if (this.cruisingBoat) {
      const a = elapsed * 0.16;
      const nx = 1345 + Math.cos(a) * 52;
      const nz = -188 + Math.sin(a) * 32;
      const dx = -Math.sin(a) * 52;
      const dz = Math.cos(a) * 32;
      this.cruisingBoat.position.x = nx;
      this.cruisingBoat.position.z = nz;
      this.cruisingBoat.rotation.y = Math.atan2(dx, dz);
    }
    // Live Kochi Metro 3-car train gliding smoothly along the elevated MG Road viaduct
    if (this.metroTrain) {
      const t = elapsed * 0.14;
      const mx = 1310 + Math.sin(t) * 182;
      this.metroTrain.position.x = mx;
    }
    // Gentle dipping & raising of Fort Kochi Chinese Fishing Nets
    for (let i = 0; i < this.fishingNets.length; i++) {
      const f = this.fishingNets[i];
      const dip = Math.sin(elapsed * 0.65 + f.phase);
      f.net.position.y = f.baseNetY + dip * 1.35;
    }
    // Shimmering Munnar Waterfall pulse
    for (let i = 0; i < this.waterfallStrips.length; i++) {
      this.waterfallStrips[i].scale.x = 0.92 + Math.sin(elapsed * 9 + i * 2.1) * 0.12;
    }
    // Gentle coastal breeze flutter on Indian Tricolor flags
    for (let i = 0; i < this.tricolorFlags.length; i++) {
      this.tricolorFlags[i].rotation.y = Math.sin(elapsed * 3.4 + i * 1.2) * 0.18;
    }
  }

  public dispose() {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
  }
}
