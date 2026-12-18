import * as THREE from 'three';
import { AABBCollider, MapMarker } from './types';
import { SpatialChunk } from './WorldManager';
import { ProceduralTextureSet, createNeonSignTexture } from './textures';

export interface LeonidaBuildContext {
  worldGroup: THREE.Group;
  colliders: AABBCollider[];
  markers: MapMarker[];
  spatialChunks: SpatialChunk[];
  neonMaterials: THREE.MeshStandardMaterial[];
  textures: ProceduralTextureSet;
}

export type WildlifeSpecies = 'alligator' | 'flamingo' | 'shark' | 'boar' | 'panther' | 'tropical_bird';

interface WildlifeAgent {
  id: string;
  species: WildlifeSpecies;
  label: string;
  group: THREE.Group;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  phase: number;
  alive: boolean;
  respawnTimer: number;
  reward: number;
  wingL?: THREE.Object3D;
  wingR?: THREE.Object3D;
  tail?: THREE.Object3D;
  isAquatic?: boolean;
  isFlying?: boolean;
  flightAlt?: number;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _rayToAnimal = new THREE.Vector3();

/**
 * State of Leonida World Expansion & Living 3D Wildlife Ecosystem:
 * - Mount Kalaga National Park (x: -980..-560, z: -1580..-1080)
 * - Grassrivers Swamp & Wetlands (x: -540..150, z: 540..1080)
 * - Leonida Keys Island Chain & Overwater Bridges (x: 190..820, z: 1060..1560)
 * - Port Gellhorn Docks & Sheru Bhai Syndicate Harbor (x: -1020..-560, z: 180..540)
 * - Ambrosia Heartland, Farms & Dirt Racetrack (x: -1350..-960, z: -560..180)
 * - Vice City Streetball Basketball Court & Pay 'n' Spray / EV Supercharger Plaza
 * - 37 animated composite 3D wildlife agents (Alligators, Flamingos, Sharks, Boars, Panthers, Birds)
 */
export class LeonidaWorldExpansion {
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTex: THREE.Texture[] = [];
  private wildlife: WildlifeAgent[] = [];
  private wildlifeGroup = new THREE.Group();

  constructor(ctx: LeonidaBuildContext) {
    this.buildMountKalaga(ctx);
    this.buildGrassriversSwamp(ctx);
    this.buildLeonidaKeys(ctx);
    this.buildPortGellhorn(ctx);
    this.buildAmbrosiaHeartland(ctx);
    this.buildViceActivityVenues(ctx);
    this.buildWildlifeEcosystem(ctx);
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
   * Exact analytical terrain height for Mount Kalaga, Grassrivers, and Leonida Keys + Bridges.
   * Returns null when (x, z) is outside the Leonida custom-elevation footprints.
   */
  public static getGroundHeight(x: number, z: number): number | null {
    // 1. Mount Kalaga National Park Peak & Ridges (x: -990..-550, z: -1590..-1070)
    if (x >= -990 && x <= -550 && z >= -1590 && z <= -1070) {
      const cx = -770;
      const cz = -1330;
      const dx = (x - cx) / 195;
      const dz = (z - cz) / 225;
      const r2 = dx * dx + dz * dz;
      if (r2 < 1.15) {
        const bell = Math.exp(-r2 * 2.45);
        const ridge = Math.sin(x * 0.025) * Math.cos(z * 0.022) * 3.8 * bell;
        const edgeFade = THREE.MathUtils.clamp((1.15 - r2) / 0.28, 0, 1);
        return Math.max(0, (44.0 * bell + ridge) * edgeFade);
      }
      return 0;
    }

    // 2. Grassrivers Wetlands & Swamp Basin (x: -540..150, z: 540..1080)
    if (x >= -540 && x <= 150 && z >= 540 && z <= 1080) {
      // Airboat Pier solid wooden platform at (-190, 620)
      if (x >= -222 && x <= -158 && z >= 596 && z <= 644) {
        return 0.55;
      }
      // Raised causeway entry road from north
      if (x >= -202 && x <= -178 && z >= 540 && z <= 605) {
        return 0.45;
      }
      const edgeX = Math.min(x - -540, 150 - x);
      const edgeZ = Math.min(z - 540, 1080 - z);
      const border = Math.min(edgeX, edgeZ);
      const hummock = Math.sin(x * 0.028) * Math.cos(z * 0.031) * 0.95;
      if (border < 22) {
        return THREE.MathUtils.lerp(0, -0.55 + hummock, border / 22);
      }
      return -0.55 + hummock;
    }

    // 3. Leonida Keys Overwater Bridges & 3 Tropical Islands (x: 180..840, z: 1040..1580)
    if (x >= 180 && x <= 840 && z >= 1040 && z <= 1580) {
      // Approach bridge from mainland harborview south edge (x: 268..294, z: 1000..1140)
      if (x >= 268 && x <= 294 && z >= 1040 && z <= 1140) {
        const t = (z - 1040) / 100;
        return 1.4 + Math.sin(t * Math.PI) * 3.8;
      }
      // Overwater Bridge 1: Key Westgate (280, 1180) -> Coral Key (510, 1260)
      const b1 = LeonidaWorldExpansion.segmentBridgeHeight(x, z, 330, 1196, 455, 1242, 11.5, 1.5, 5.2);
      if (b1 !== null) return b1;
      // Overwater Bridge 2: Coral Key (510, 1260) -> Sunset Key (720, 1380)
      const b2 = LeonidaWorldExpansion.segmentBridgeHeight(x, z, 565, 1292, 668, 1352, 11.5, 1.5, 5.4);
      if (b2 !== null) return b2;

      // 3 Tropical Islands (elliptical sand-to-palm plateaus)
      const islands: [number, number, number, number][] = [
        [285, 1185, 78, 62],
        [512, 1265, 84, 66],
        [720, 1385, 82, 68],
      ];
      for (const [ix, iz, rx, rz] of islands) {
        const nx = (x - ix) / rx;
        const nz = (z - iz) / rz;
        const d = Math.hypot(nx, nz);
        if (d <= 1.05) {
          if (d < 0.72) return 1.55;
          const t = (d - 0.72) / 0.33;
          return THREE.MathUtils.lerp(1.55, -2.0, t);
        }
      }
      return -2.2;
    }

    return null;
  }

  private static segmentBridgeHeight(
    px: number,
    pz: number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    halfWidth: number,
    baseY: number,
    archHeight: number
  ): number | null {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1) return null;
    const t = ((px - ax) * abx + (pz - az) * abz) / lenSq;
    if (t < 0 || t > 1) return null;
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const dist = Math.hypot(px - cx, pz - cz);
    if (dist > halfWidth) return null;
    return baseY + Math.sin(t * Math.PI) * archHeight;
  }

  public static isInSwampMud(x: number, z: number): boolean {
    if (x < -530 || x > 140 || z < 555 || z > 1065) return false;
    // Exclude solid wooden pier & entry road
    if (x >= -222 && x <= -158 && z >= 540 && z <= 644) return false;
    return true;
  }

  private registerChunk(ctx: LeonidaBuildContext, id: string, group: THREE.Group, cx: number, cy: number, cz: number, radius: number, maxDist: number) {
    ctx.worldGroup.add(group);
    ctx.spatialChunks.push({
      id,
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, cy, cz), radius),
      maxDistSq: maxDist * maxDist,
    });
  }

  // ---------- 1. MOUNT KALAGA NATIONAL PARK ----------
  private buildMountKalaga(ctx: LeonidaBuildContext) {
    const group = new THREE.Group();
    const w = 440;
    const d = 520;
    const segsX = 36;
    const segsZ = 40;
    const geo = this.trackGeo(new THREE.PlaneGeometry(w, d, segsX, segsZ));
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const centerX = -770;
    const centerZ = -1330;

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = centerZ + pos.getZ(i);
      const h = LeonidaWorldExpansion.getGroundHeight(wx, wz) ?? 0;
      pos.setY(i, h);

      // Rich natural elevation shading: forest floor -> pine slope -> granite rock -> misty summit
      if (h > 34) {
        _tmpColor.set('#cbd5e1');
      } else if (h > 22) {
        _tmpColor.set('#64748b');
      } else if (h > 6) {
        _tmpColor.set('#2d5a27');
      } else {
        _tmpColor.set('#3f6212');
      }
      colors[i * 3] = _tmpColor.r;
      colors[i * 3 + 1] = _tmpColor.g;
      colors[i * 3 + 2] = _tmpColor.b;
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
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.position.set(centerX, 0, centerZ);
    terrain.receiveShadow = true;
    group.add(terrain);

    // Mountain cascading river strip running down the southern slope
    const riverMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0284c7',
        roughness: 0.16,
        metalness: 0.28,
      })
    );
    for (let i = 0; i < 10; i++) {
      const rz = -1240 + i * 16;
      const rx = -755 + Math.sin(i * 0.55) * 14;
      const ry = (LeonidaWorldExpansion.getGroundHeight(rx, rz) ?? 0) + 0.12;
      const seg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.5, 0.25, 18)), riverMat);
      seg.position.set(rx, ry, rz);
      seg.rotation.y = Math.cos(i * 0.55) * 0.28;
      group.add(seg);
    }

    // Instanced Mountain Pine Forest (90 crisp layered pines!)
    const pineCount = 90;
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.45, 5.2, 6));
    const trunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#4b3621', roughness: 0.92 }));
    const foliageGeo = this.trackGeo(new THREE.ConeGeometry(2.8, 9.5, 7));
    const foliageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.85 }));

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
    const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, pineCount);

    let placed = 0;
    for (let i = 0; i < 220 && placed < pineCount; i++) {
      const ang = i * 2.39996;
      const dist = 38 + ((i * 37) % 165);
      const px = centerX + Math.cos(ang) * dist;
      const pz = centerZ + Math.sin(ang) * dist * 1.15;
      // Keep trailhead clear
      if (Math.hypot(px - -760, pz - -1180) < 22) continue;
      const py = LeonidaWorldExpansion.getGroundHeight(px, pz) ?? 0;
      if (py > 32) continue;
      const s = 0.85 + ((i * 19) % 45) / 100;

      _dummy.position.set(px, py + 2.5 * s, pz);
      _dummy.scale.set(s, s, s);
      _dummy.rotation.set(0, ang, 0);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(placed, _dummy.matrix);

      _dummy.position.set(px, py + 7.8 * s, pz);
      _dummy.updateMatrix();
      foliageInst.setMatrixAt(placed, _dummy.matrix);
      placed++;
    }
    trunkInst.count = placed;
    foliageInst.count = placed;
    trunkInst.computeBoundingSphere();
    foliageInst.computeBoundingSphere();
    group.add(trunkInst, foliageInst);

    // Summit Fire Lookout Tower (composite 8-part structure)
    const summitY = LeonidaWorldExpansion.getGroundHeight(centerX, centerZ) ?? 40;
    const tower = new THREE.Group();
    tower.position.set(centerX, summitY - 0.5, centerZ);
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.86 }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.48, metalness: 0.55 }));
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.14, metalness: 0.35 }));
    const roofMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.65 }));

    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 11, 0.45));
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-2.4, 2.4]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(lx, 5.5, lz);
        tower.add(leg);
      }
    }
    const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7.2, 0.45, 7.2)), woodMat);
    deck.position.y = 11;
    const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.0, 3.2, 5.0)), glassMat);
    cabin.position.y = 12.8;
    const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(4.6, 2.3, 4)), roofMat);
    roof.position.y = 15.5;
    roof.rotation.y = Math.PI / 4;
    const antenna = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.5, 6)), steelMat);
    antenna.position.y = 18.2;
    tower.add(deck, cabin, roof, antenna);
    group.add(tower);

    // National Park Trailhead Welcome Arch at (-760, -1165)
    const archY = LeonidaWorldExpansion.getGroundHeight(-760, -1165) ?? 0;
    const arch = new THREE.Group();
    arch.position.set(-760, archY, -1165);
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.45, 0.52, 7.5, 8));
    const pL = new THREE.Mesh(postGeo, woodMat);
    pL.position.set(-6.5, 3.75, 0);
    const pR = new THREE.Mesh(postGeo, woodMat);
    pR.position.set(6.5, 3.75, 0);
    const beam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15.2, 1.3, 0.9)), woodMat);
    beam.position.set(0, 7.1, 0);
    const signTex = createNeonSignTexture('MOUNT KALAGA', 'NATIONAL PARK • NORTHERN WILDERNESS', '#14532d', '#fde047');
    this.disposableTex.push(signTex);
    const sign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(12.2, 1.4)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 }))
    );
    sign.position.set(0, 7.1, 0.48);
    arch.add(pL, pR, beam, sign);
    group.add(arch);

    ctx.markers.push({
      id: 'mk_mount_kalaga',
      name: 'Mount Kalaga Lookout Peak',
      district: 'mount_kalaga',
      x: centerX,
      y: summitY,
      z: centerZ,
      kind: 'wildlife',
      color: '#16a34a',
    });

    this.registerChunk(ctx, 'chunk_mount_kalaga', group, centerX, 20, centerZ, 360, 1650);
  }

  // ---------- 2. GRASSRIVERS SWAMP & WETLANDS ----------
  private buildGrassriversSwamp(ctx: LeonidaBuildContext) {
    const group = new THREE.Group();
    const cx = -195;
    const cz = 810;

    // Murky emerald-olive bayou water plane
    const swampWater = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(680, 530)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#2b4228',
          roughness: 0.22,
          metalness: 0.16,
        })
      )
    );
    swampWater.rotation.x = -Math.PI / 2;
    swampWater.position.set(cx, -0.52, cz);
    group.add(swampWater);

    // Mud flats beneath shallow areas
    const mudMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#3b2f21', roughness: 0.94 }));
    const mudFloor = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(690, 540)), mudMat);
    mudFloor.rotation.x = -Math.PI / 2;
    mudFloor.position.set(cx, -0.82, cz);
    group.add(mudFloor);

    // Wooden Airboat Pier & Stilt Bait Shack at (-190, 620)
    const plankMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#6b4f35', roughness: 0.88 }));
    const tinRoofMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.52, metalness: 0.55 }));

    const pier = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(62, 0.55, 46)), plankMat);
    pier.position.set(-190, 0.25, 620);
    pier.receiveShadow = true;
    group.add(pier);

    // Entry causeway road into Grassrivers Pier
    const causeway = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(22, 0.5, 65)), plankMat);
    causeway.position.set(-190, 0.2, 572);
    group.add(causeway);

    // Stilt Bayou Shack on west end of pier
    const shack = new THREE.Group();
    shack.position.set(-208, 0.55, 616);
    const shackBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.5, 4.2, 7.2)), plankMat);
    shackBody.position.y = 2.1;
    const shackRoof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(10.8, 0.35, 8.4)), tinRoofMat);
    shackRoof.position.y = 4.35;
    shackRoof.rotation.z = 0.08;
    const swampSignTex = createNeonSignTexture('GRASSRIVERS AIRBOATS', 'WETLANDS TOURS & BAIT', '#14532d', '#86efac');
    this.disposableTex.push(swampSignTex);
    const swampSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(8.5, 1.5)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: swampSignTex, roughness: 0.45 }))
    );
    swampSign.position.set(0, 3.6, 3.66);
    shack.add(shackBody, shackRoof, swampSign);
    group.add(shack);
    ctx.colliders.push({
      id: 'col_grassrivers_shack',
      minX: -213,
      maxX: -203,
      minY: 0,
      maxY: 5,
      minZ: 612,
      maxZ: 620,
      isBuilding: true,
    });

    // Instanced Bald Cypress Trees with flared buttress trunks & Spanish moss crowns (78 trees)
    const cypressCount = 78;
    const cTrunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.85, 8.5, 7));
    const cTrunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5c4d3c', roughness: 0.92 }));
    const cCrownGeo = this.trackGeo(new THREE.DodecahedronGeometry(3.8, 1));
    const cCrownMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#3f6212', roughness: 0.86 }));

    const cTrunkInst = new THREE.InstancedMesh(cTrunkGeo, cTrunkMat, cypressCount);
    const cCrownInst = new THREE.InstancedMesh(cCrownGeo, cCrownMat, cypressCount);

    let idx = 0;
    for (let i = 0; i < 160 && idx < cypressCount; i++) {
      const tx = -510 + ((i * 97) % 620);
      const tz = 585 + ((i * 131) % 455);
      // Keep airboat pier & launch channel open
      if (tx > -245 && tx < -135 && tz < 690) continue;
      const sc = 0.8 + ((i * 23) % 50) / 100;
      _dummy.position.set(tx, 3.2 * sc, tz);
      _dummy.scale.set(sc, sc, sc);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.updateMatrix();
      cTrunkInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(tx, 7.6 * sc, tz);
      _dummy.scale.set(sc * 1.25, sc * 0.75, sc * 1.25);
      _dummy.updateMatrix();
      cCrownInst.setMatrixAt(idx, _dummy.matrix);
      idx++;
    }
    cTrunkInst.count = idx;
    cCrownInst.count = idx;
    cTrunkInst.computeBoundingSphere();
    cCrownInst.computeBoundingSphere();
    group.add(cTrunkInst, cCrownInst);

    ctx.markers.push({
      id: 'mk_grassrivers_pier',
      name: 'Grassrivers Airboat Dock & Bayou',
      district: 'grassrivers',
      x: -190,
      y: 0.6,
      z: 620,
      kind: 'wildlife',
      color: '#4d7c0f',
    });

    this.registerChunk(ctx, 'chunk_grassrivers', group, cx, 4, cz, 450, 1550);
  }

  // ---------- 3. LEONIDA KEYS & OVERWATER BRIDGES ----------
  private buildLeonidaKeys(ctx: LeonidaBuildContext) {
    const group = new THREE.Group();
    const sandMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f6d7a7', roughness: 0.88 }));
    const grassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.84 }));
    const concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.76 }));
    const railMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45, metalness: 0.25 }));
    const reefMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        roughness: 0.2,
        metalness: 0.12,
        transparent: true,
        opacity: 0.55,
      })
    );

    const islands: { name: string; x: number; z: number; rx: number; rz: number; houseColor: string }[] = [
      { name: 'Key Westgate', x: 285, z: 1185, rx: 78, rz: 62, houseColor: '#fb7185' },
      { name: 'Coral Reef Key', x: 512, z: 1265, rx: 84, rz: 66, houseColor: '#38bdf8' },
      { name: 'Sunset Paradise Key', x: 720, z: 1385, rx: 82, rz: 68, houseColor: '#fbbf24' },
    ];

    const palmTrunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 8.8, 6));
    const palmTrunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#785a3a', roughness: 0.9 }));
    const palmCrownGeo = this.trackGeo(new THREE.ConeGeometry(3.4, 2.2, 7));
    const palmCrownMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.75 }));
    const palmTotal = 54;
    const pTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmTotal);
    const pCrownInst = new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmTotal);
    let pIdx = 0;

    for (const isl of islands) {
      // Turquoise reef halo
      const reef = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1, 1.12, 0.3, 24)), reefMat);
      reef.scale.set(isl.rx * 1.18, 1, isl.rz * 1.18);
      reef.position.set(isl.x, -1.1, isl.z);
      group.add(reef);

      // Sandy island base + lush green crown
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.88, 1.04, 3.6, 24)), sandMat);
      base.scale.set(isl.rx, 1, isl.rz);
      base.position.set(isl.x, -0.35, isl.z);
      base.receiveShadow = true;
      group.add(base);

      const turf = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.72, 0.78, 0.35, 22)), grassMat);
      turf.scale.set(isl.rx, 1, isl.rz);
      turf.position.set(isl.x, 1.48, isl.z);
      turf.receiveShadow = true;
      group.add(turf);

      // Pastel Conch Cottage on each Key
      const cottage = new THREE.Group();
      cottage.position.set(isl.x - 16, 1.55, isl.z - 18);
      const wall = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(11, 4.8, 8.5)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: isl.houseColor, roughness: 0.72 }))
      );
      wall.position.y = 2.4;
      const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(8.2, 2.8, 4)), railMat);
      roof.position.y = 6.1;
      roof.rotation.y = Math.PI / 4;
      const porch = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 0.35, 3.2)), concreteMat);
      porch.position.set(0, 0.18, 5.2);
      cottage.add(wall, roof, porch);
      group.add(cottage);

      ctx.colliders.push({
        id: `col_key_cottage_${isl.x}`,
        minX: isl.x - 22,
        maxX: isl.x - 10,
        minY: 1,
        maxY: 7,
        minZ: isl.z - 22.5,
        maxZ: isl.z - 13.5,
        isBuilding: true,
      });

      // Fishing Pier sticking out into turquoise reef
      const pier = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(5.5, 0.35, 26)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: '#8c6239', roughness: 0.88 }))
      );
      pier.position.set(isl.x + 12, 1.15, isl.z + isl.rz * 0.75);
      group.add(pier);

      // Ring of coconut palms around island perimeter
      for (let k = 0; k < 18 && pIdx < palmTotal; k++) {
        const ang = (k / 18) * Math.PI * 2;
        const px = isl.x + Math.cos(ang) * isl.rx * 0.68;
        const pz = isl.z + Math.sin(ang) * isl.rz * 0.68;
        const s = 0.88 + (k % 4) * 0.1;
        _dummy.position.set(px, 1.5 + 4.2 * s, pz);
        _dummy.scale.set(s, s, s);
        _dummy.rotation.set(0.08 * Math.cos(ang), ang, 0.08 * Math.sin(ang));
        _dummy.updateMatrix();
        pTrunkInst.setMatrixAt(pIdx, _dummy.matrix);

        _dummy.position.set(px, 1.5 + 8.6 * s, pz);
        _dummy.scale.set(s * 1.1, s, s * 1.1);
        _dummy.updateMatrix();
        pCrownInst.setMatrixAt(pIdx, _dummy.matrix);
        pIdx++;
      }
    }
    pTrunkInst.count = pIdx;
    pCrownInst.count = pIdx;
    pTrunkInst.computeBoundingSphere();
    pCrownInst.computeBoundingSphere();
    group.add(pTrunkInst, pCrownInst);

    // Build 3 iconic Leonida Keys Overwater Arched Bridges with piers & guardrails
    const buildOverwaterBridge = (ax: number, az: number, bx: number, bz: number, archH: number) => {
      const steps = 10;
      const dx = bx - ax;
      const dz = bz - az;
      const totalLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const segLen = totalLen / steps + 0.6;

      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const tm = (t0 + t1) * 0.5;
        const y0 = 1.5 + Math.sin(t0 * Math.PI) * archH;
        const y1 = 1.5 + Math.sin(t1 * Math.PI) * archH;
        const ym = (y0 + y1) * 0.5;
        const pitch = -Math.atan2(y1 - y0, totalLen / steps);
        const mx = ax + dx * tm;
        const mz = az + dz * tm;

        const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(19, 0.9, segLen)), concreteMat);
        deck.position.set(mx, ym - 0.45, mz);
        deck.rotation.order = 'YXZ';
        deck.rotation.y = yaw;
        deck.rotation.x = pitch;
        deck.receiveShadow = true;
        group.add(deck);

        // White concrete guardrails on both edges
        for (const side of [-9.1, 9.1]) {
          const rx = mx + Math.cos(yaw) * side;
          const rz = mz - Math.sin(yaw) * side;
          const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.55, 1.05, segLen)), railMat);
          rail.position.set(rx, ym + 0.48, rz);
          rail.rotation.order = 'YXZ';
          rail.rotation.y = yaw;
          rail.rotation.x = pitch;
          group.add(rail);
        }

        // Bridge support columns extending into deep water every 2 segments
        if (i % 2 === 1) {
          const colH = ym + 5.5;
          const col = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, colH, 2.2)), concreteMat);
          col.position.set(mx, ym - colH * 0.5 - 0.5, mz);
          col.rotation.y = yaw;
          group.add(col);
        }
      }
    };

    buildOverwaterBridge(281, 1040, 281, 1140, 3.8);
    buildOverwaterBridge(330, 1196, 455, 1242, 5.2);
    buildOverwaterBridge(565, 1292, 668, 1352, 5.4);

    ctx.markers.push({
      id: 'mk_leonida_keys',
      name: 'Leonida Keys Overwater Bridges',
      district: 'leonida_keys',
      x: 512,
      y: 2,
      z: 1265,
      kind: 'beach',
      color: '#06b6d4',
    });

    this.registerChunk(ctx, 'chunk_leonida_keys', group, 505, 6, 1285, 420, 1750);
  }

  // ---------- 4. PORT GELLHORN DOCKS (SHERU BHAI SYNDICATE HARBOR) ----------
  private buildPortGellhorn(ctx: LeonidaBuildContext) {
    const group = new THREE.Group();
    const cx = -790;
    const cz = 360;

    // Industrial concrete wharf apron
    const concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 }));
    const wharf = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(440, 0.4, 340)), concreteMat);
    wharf.position.set(cx, -0.18, cz);
    wharf.receiveShadow = true;
    group.add(wharf);

    // Instanced Multi-Color Stacked Shipping Containers (56 containers!)
    const containerGeo = this.trackGeo(new THREE.BoxGeometry(12.2, 2.9, 2.8));
    const containerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0.35 }));
    const cCount = 56;
    const cInst = new THREE.InstancedMesh(containerGeo, containerMat, cCount);
    const palette = ['#b91c1c', '#1d4ed8', '#d97706', '#0f766e', '#334155', '#7c2d12'];

    let ci = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const stacks = (row + col) % 2 === 0 ? 2 : 1;
        for (let st = 0; st < stacks && ci < cCount; st++) {
          const x = -920 + col * 34;
          const z = 250 + row * 56;
          // Keep Sheru HQ driveway (-740, 340) open!
          if (Math.hypot(x - -740, z - 340) < 38) continue;
          _dummy.position.set(x, 1.45 + st * 2.95, z);
          _dummy.scale.set(1, 1, 1);
          _dummy.rotation.set(0, col % 3 === 0 ? Math.PI / 2 : 0, 0);
          _dummy.updateMatrix();
          cInst.setMatrixAt(ci, _dummy.matrix);
          _tmpColor.set(palette[ci % palette.length]);
          cInst.setColorAt(ci, _tmpColor);
          if (st === 0) {
            const halfW = col % 3 === 0 ? 1.8 : 6.4;
            const halfD = col % 3 === 0 ? 6.4 : 1.8;
            ctx.colliders.push({
              id: `col_gellhorn_cont_${ci}`,
              minX: x - halfW,
              maxX: x + halfW,
              minY: 0,
              maxY: stacks * 3.1,
              minZ: z - halfD,
              maxZ: z + halfD,
              isBuilding: true,
            });
          }
          ci++;
        }
      }
    }
    cInst.count = ci;
    cInst.computeBoundingSphere();
    group.add(cInst);

    // Twin Steel Gantry Cargo Cranes (composite 7-part structures)
    const craneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.45, metalness: 0.55 }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.65 }));
    for (const [gx, gz] of [
      [-845, 420],
      [-695, 455],
    ]) {
      const crane = new THREE.Group();
      crane.position.set(gx, 0, gz);
      const legGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 24, 1.4));
      for (const lx of [-8, 8]) {
        for (const lz of [-5, 5]) {
          const leg = new THREE.Mesh(legGeo, craneMat);
          leg.position.set(lx, 12, lz);
          crane.add(leg);
        }
      }
      const boom = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(36, 2.2, 4.2)), craneMat);
      boom.position.set(2, 24.5, 0);
      const cab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.5, 3.2, 4.5)), steelMat);
      cab.position.set(4, 21.5, 0);
      const cable = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 12, 6)), steelMat);
      cable.position.set(4, 14.5, 0);
      crane.add(boom, cab, cable);
      group.add(crane);
    }

    // Sheru Bhai Port Gellhorn Smuggling Warehouse (black & brushed gold trim)
    const hq = new THREE.Group();
    hq.position.set(-740, 0, 312);
    const hqBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(28, 10.5, 18)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.72, metalness: 0.25 }))
    );
    hqBody.position.y = 5.25;
    const goldTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(28.6, 0.65, 18.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.82 }))
    );
    goldTrim.position.y = 10.6;
    const hqSignTex = createNeonSignTexture('SHERU BHAI SYNDICATE', 'PORT GELLHORN DOCKS HQ', '#09090b', '#fde047');
    this.disposableTex.push(hqSignTex);
    const hqSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(22, 2.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: hqSignTex, roughness: 0.35 }))
    );
    hqSign.position.set(0, 8.2, 9.12);
    hq.add(hqBody, goldTrim, hqSign);
    group.add(hq);
    ctx.colliders.push({
      id: 'col_sheru_gellhorn_hq',
      minX: -754.5,
      maxX: -725.5,
      minY: 0,
      maxY: 11,
      minZ: 302.5,
      maxZ: 321.5,
      isBuilding: true,
    });

    ctx.markers.push({
      id: 'mk_port_gellhorn_sheru',
      name: 'Port Gellhorn • Sheru Bhai Docks',
      district: 'port_gellhorn',
      x: -740,
      y: 0.5,
      z: 340,
      kind: 'syndicate',
      color: '#f97316',
    });

    this.registerChunk(ctx, 'chunk_port_gellhorn', group, cx, 14, cz, 320, 1550);
  }

  // ---------- 5. AMBROSIA HEARTLAND & DIRT RACETRACK ----------
  private buildAmbrosiaHeartland(ctx: LeonidaBuildContext) {
    const group = new THREE.Group();
    const cx = -1140;
    const cz = -180;

    // Terracotta Dirt Oval Racetrack
    const dirtOuter = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(118, 120, 0.24, 36)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#9a5b32', roughness: 0.94 }))
    );
    dirtOuter.scale.set(1.0, 1, 1.48);
    dirtOuter.position.set(cx, 0.04, cz);
    dirtOuter.receiveShadow = true;
    group.add(dirtOuter);

    const infield = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(74, 74, 0.28, 32)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.9 }))
    );
    infield.scale.set(1.0, 1, 1.48);
    infield.position.set(cx, 0.08, cz);
    infield.receiveShadow = true;
    group.add(infield);

    // Classic Red Barn + Twin Cylindrical Grain Silos at (-1025, -355)
    const barn = new THREE.Group();
    barn.position.set(-1025, 0, -355);
    const barnRed = this.trackMat(new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.82 }));
    const whiteTrim = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 }));
    const siloMetal = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.34, metalness: 0.72 }));

    const barnBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(20, 9, 28)), barnRed);
    barnBody.position.y = 4.5;
    const barnRoof = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(10.8, 10.8, 29, 4)), barnRed);
    barnRoof.rotation.x = Math.PI / 2;
    barnRoof.rotation.y = Math.PI / 4;
    barnRoof.scale.set(1.0, 1, 0.55);
    barnRoof.position.y = 9.5;
    const doorFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.5, 6.2, 0.4)), whiteTrim);
    doorFrame.position.set(0, 3.1, 14.1);
    barn.add(barnBody, barnRoof, doorFrame);

    for (const sz of [-6, 6]) {
      const silo = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 18, 14)), siloMetal);
      silo.position.set(16, 9, sz);
      const dome = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(4.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), siloMetal);
      dome.position.set(16, 18, sz);
      barn.add(silo, dome);
    }
    group.add(barn);
    ctx.colliders.push({
      id: 'col_ambrosia_barn',
      minX: -1036,
      maxX: -1004,
      minY: 0,
      maxY: 18,
      minZ: -370,
      maxZ: -340,
      isBuilding: true,
    });

    // Ambrosia Dirt Track Banner Sign
    const ambTex = createNeonSignTexture('AMBROSIA SPEEDWAY', 'HEARTLAND DIRT OVAL', '#7c2d12', '#fde047');
    this.disposableTex.push(ambTex);
    const ambBanner = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(18, 2.8)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: ambTex, roughness: 0.45 }))
    );
    ambBanner.position.set(cx, 7.2, cz - 175);
    group.add(ambBanner);

    ctx.markers.push({
      id: 'mk_ambrosia_track',
      name: 'Ambrosia Dirt Oval & Farms',
      district: 'ambrosia',
      x: cx,
      y: 0.5,
      z: cz,
      kind: 'activity',
      color: '#ca8a04',
    });

    this.registerChunk(ctx, 'chunk_ambrosia', group, cx, 10, cz, 340, 1550);
  }

  // ---------- 6. VICE CITY STREETBALL COURT & PAY 'N' SPRAY / EV PLAZA ----------
  private buildViceActivityVenues(ctx: LeonidaBuildContext) {
    const group = new THREE.Group();

    // A) Vice City Streetball Basketball Court at (125, -95)
    const court = new THREE.Group();
    court.position.set(125, 0.06, -95);
    const courtFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(24, 0.14, 15)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#0369a1', roughness: 0.78 }))
    );
    const keyPaint = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(18, 0.16, 11)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.8 }))
    );
    court.add(courtFloor, keyPaint);

    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.65 }));
    const boardMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.1 }));
    const rimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4, metalness: 0.5 }));

    for (const sx of [-11.2, 11.2]) {
      const dir = sx < 0 ? 1 : -1;
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 8)), poleMat);
      post.position.set(sx, 1.9, 0);
      const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 1.25, 1.85)), boardMat);
      board.position.set(sx + dir * 0.55, 3.45, 0);
      const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.32, 0.04, 6, 14)), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sx + dir * 0.96, 3.05, 0);
      court.add(post, board, rim);
    }
    group.add(court);

    ctx.markers.push({
      id: 'mk_vice_basketball',
      name: 'Vice Streetball Court (Focus Workout)',
      district: 'hotel_strip',
      x: 125,
      y: 0.2,
      z: -95,
      kind: 'activity',
      color: '#f97316',
    });

    // B) Pay 'n' Spray & Leonida EV Supercharger Plaza at (-178, 32)
    const plaza = new THREE.Group();
    plaza.position.set(-178, 0, 32);
    const canopyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.45 }));
    const evGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      })
    );
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(18, 0.55, 12)), canopyMat);
    roof.position.y = 5.2;
    plaza.add(roof);

    for (const px of [-7.5, 7.5]) {
      for (const pz of [-4.5, 4.5]) {
        const col = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 8)), canopyMat);
        col.position.set(px, 2.6, pz);
        plaza.add(col);
      }
    }
    for (const cx2 of [-4, 0, 4]) {
      const charger = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.85, 2.2, 0.65)), canopyMat);
      charger.position.set(cx2, 1.1, -3.5);
      const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 1.4, 0.7)), evGlowMat);
      strip.position.set(cx2, 1.2, -3.5);
      plaza.add(charger, strip);
    }
    const pnsTex = createNeonSignTexture("PAY 'N' SPRAY", 'PLATE SWAP & EV SUPERCHARGER', '#0f172a', '#22d3ee');
    this.disposableTex.push(pnsTex);
    const pnsSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(14, 1.6)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: pnsTex, roughness: 0.35 }))
    );
    pnsSign.position.set(0, 5.2, 6.08);
    plaza.add(pnsSign);
    group.add(plaza);

    ctx.markers.push({
      id: 'mk_pay_n_spray_ev',
      name: "Pay 'n' Spray & EV Supercharger",
      district: 'gas_station',
      x: -178,
      y: 0.2,
      z: 32,
      kind: 'garage',
      color: '#22d3ee',
    });

    this.registerChunk(ctx, 'chunk_vice_activities', group, -26, 4, -32, 260, 950);
  }

  // ---------- 7. LIVING 3D WILDLIFE ECOSYSTEM ----------
  private buildWildlifeEcosystem(ctx: LeonidaBuildContext) {
    ctx.worldGroup.add(this.wildlifeGroup);

    // 6 Alligators patrolling Grassrivers Wetlands
    const gatorSpots: [number, number][] = [
      [-140, 680],
      [-260, 725],
      [-85, 790],
      [-350, 860],
      [-180, 930],
      [25, 740],
    ];
    gatorSpots.forEach(([x, z], i) => this.spawnAnimal('alligator', `gator_${i}`, 'Leonida Alligator', x, z, 28, 2.6, 380, true));

    // 8 Pink Flamingos wading in Leonida Keys & Grassrivers
    const flamingoSpots: [number, number][] = [
      [255, 1145],
      [312, 1212],
      [485, 1235],
      [540, 1295],
      [692, 1360],
      [742, 1412],
      [-120, 650],
      [-245, 665],
    ];
    flamingoSpots.forEach(([x, z], i) => this.spawnAnimal('flamingo', `flamingo_${i}`, 'Pink Flamingo', x, z, 14, 1.6, 220, false));

    // 4 Reef Sharks circling Leonida Keys & Golden Coast offshore
    const sharkSpots: [number, number][] = [
      [395, 1170],
      [615, 1320],
      [285, 1080],
      [255, 155],
    ];
    sharkSpots.forEach(([x, z], i) => this.spawnAnimal('shark', `shark_${i}`, 'Coastal Reef Shark', x, z, 36, 4.4, 520, true));

    // 6 Wild Boars roaming Ambrosia & Mount Kalaga foothills
    const boarSpots: [number, number][] = [
      [-1045, -120],
      [-1210, -280],
      [-1090, -340],
      [-840, -1140],
      [-695, -1180],
      [-880, -1260],
    ];
    boarSpots.forEach(([x, z], i) => this.spawnAnimal('boar', `boar_${i}`, 'Wild Boar', x, z, 24, 3.8, 340, false));

    // 3 Florida Panthers stalking Mount Kalaga National Park
    const pantherSpots: [number, number][] = [
      [-740, -1255],
      [-820, -1355],
      [-710, -1390],
    ];
    pantherSpots.forEach(([x, z], i) => this.spawnAnimal('panther', `panther_${i}`, 'Kalaga Panther', x, z, 32, 6.2, 750, false));

    // 10 Tropical Birds soaring over Vice City, Keys & Grassrivers
    const birdSpots: [number, number, number][] = [
      [155, 10, 26],
      [180, -60, 30],
      [-190, 640, 24],
      [-140, 780, 28],
      [285, 1185, 25],
      [512, 1265, 29],
      [720, 1385, 26],
      [-770, -1330, 58],
      [-1140, -180, 24],
      [220, -450, 38],
    ];
    birdSpots.forEach(([x, z, alt], i) => this.spawnAnimal('tropical_bird', `bird_${i}`, 'Tropical Macaw', x, z, 48, 8.5, 180, false, true, alt));
  }

  private spawnAnimal(
    species: WildlifeSpecies,
    id: string,
    label: string,
    x: number,
    z: number,
    patrolRadius: number,
    speed: number,
    reward: number,
    isAquatic = false,
    isFlying = false,
    flightAlt = 26
  ) {
    const group = new THREE.Group();
    let wingL: THREE.Object3D | undefined;
    let wingR: THREE.Object3D | undefined;
    let tail: THREE.Object3D | undefined;

    if (species === 'alligator') {
      const skin = this.trackMat(new THREE.MeshStandardMaterial({ color: '#365314', roughness: 0.76 }));
      const belly = this.trackMat(new THREE.MeshStandardMaterial({ color: '#84a98c', roughness: 0.85 }));
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.9, 0.42, 2.2)), skin);
      body.position.y = 0.34;
      const snout = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.54, 0.28, 1.1)), skin);
      snout.position.set(0, 0.3, 1.55);
      const jaw = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.5, 0.14, 1.0)), belly);
      jaw.position.set(0, 0.16, 1.5);
      tail = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.38, 1.85, 5)), skin);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, 0.3, -1.95);
      const legGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.35));
      for (const lx of [-0.52, 0.52]) {
        for (const lz of [-0.65, 0.65]) {
          const leg = new THREE.Mesh(legGeo, skin);
          leg.position.set(lx, 0.16, lz);
          group.add(leg);
        }
      }
      group.add(body, snout, jaw, tail);
    } else if (species === 'flamingo') {
      const pink = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.65 }));
      const legMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.7 }));
      const beakMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4 }));
      const body = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.32, 10, 8)), pink);
      body.scale.set(0.85, 0.78, 1.35);
      body.position.y = 1.05;
      const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6));
      const legL = new THREE.Mesh(legGeo, legMat);
      legL.position.set(-0.09, 0.48, 0);
      const legR = new THREE.Mesh(legGeo, legMat);
      legR.position.set(0.09, 0.48, 0);
      const neck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.78, 6)), pink);
      neck.position.set(0, 1.48, 0.28);
      neck.rotation.x = 0.28;
      const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), pink);
      head.position.set(0, 1.84, 0.4);
      const beak = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.055, 0.22, 6)), beakMat);
      beak.rotation.x = Math.PI * 0.72;
      beak.position.set(0, 1.78, 0.52);
      group.add(body, legL, legR, neck, head, beak);
    } else if (species === 'shark') {
      const grey = this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.34, metalness: 0.22 }));
      const belly = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.48 }));
      const torso = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.52, 3.2, 8)), grey);
      torso.rotation.x = Math.PI / 2;
      const under = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.55, 0.22, 1.9)), belly);
      under.position.y = -0.25;
      const dorsal = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.24, 0.85, 4)), grey);
      dorsal.position.set(0, 0.65, 0.15);
      dorsal.rotation.x = -0.3;
      const finL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.4, 0.08, 0.45)), grey);
      finL.position.set(0, -0.1, 0.25);
      tail = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.35, 1.05, 4)), grey);
      tail.position.set(0, 0.1, -1.75);
      tail.rotation.x = -Math.PI * 0.42;
      group.add(torso, under, dorsal, finL, tail);
    } else if (species === 'boar') {
      const fur = this.trackMat(new THREE.MeshStandardMaterial({ color: '#4a3728', roughness: 0.92 }));
      const tuskMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.42 }));
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.62, 1.25)), fur);
      body.position.y = 0.62;
      const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.45, 0.56)), fur);
      head.position.set(0, 0.64, 0.78);
      for (const tx of [-0.18, 0.18]) {
        const tusk = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.04, 0.24, 5)), tuskMat);
        tusk.position.set(tx, 0.54, 1.08);
        tusk.rotation.x = 0.45;
        group.add(tusk);
      }
      const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.065, 0.42, 6));
      for (const lx of [-0.22, 0.22]) {
        for (const lz of [-0.42, 0.42]) {
          const leg = new THREE.Mesh(legGeo, fur);
          leg.position.set(lx, 0.21, lz);
          group.add(leg);
        }
      }
      group.add(body, head);
    } else if (species === 'panther') {
      const coat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.76 }));
      const eyeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 0.8 }));
      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.55, 0.52, 1.48)), coat);
      body.position.y = 0.74;
      const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.38, 0.36, 0.44)), coat);
      head.position.set(0, 0.92, 0.88);
      for (const ex of [-0.09, 0.09]) {
        const eye = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.04, 0.04)), eyeMat);
        eye.position.set(ex, 0.96, 1.11);
        group.add(eye);
      }
      tail = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 0.95, 6)), coat);
      tail.rotation.x = -0.85;
      tail.position.set(0, 0.72, -1.05);
      const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 6));
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.52, 0.52]) {
          const leg = new THREE.Mesh(legGeo, coat);
          leg.position.set(lx, 0.31, lz);
          group.add(leg);
        }
      }
      group.add(body, head, tail);
    } else {
      // Tropical Bird with flapping wings
      const bodyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.6 }));
      const wingMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.55 }));
      const body = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.18, 0.75, 6)), bodyMat);
      body.rotation.x = Math.PI / 2;
      const wL = new THREE.Group();
      const wLMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.05, 0.34)), wingMat);
      wLMesh.position.x = -0.48;
      wL.add(wLMesh);
      const wR = new THREE.Group();
      const wRMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.05, 0.34)), wingMat);
      wRMesh.position.x = 0.48;
      wR.add(wRMesh);
      wingL = wL;
      wingR = wR;
      group.add(body, wL, wR);
    }

    const baseY = isFlying
      ? flightAlt
      : isAquatic
      ? species === 'shark'
        ? -1.45
        : -0.58
      : Math.max(0, LeonidaWorldExpansion.getGroundHeight(x, z) ?? 0);

    group.position.set(x, baseY, z);
    this.wildlifeGroup.add(group);

    this.wildlife.push({
      id,
      species,
      label,
      group,
      homeX: x,
      homeZ: z,
      patrolRadius,
      x,
      y: baseY,
      z,
      yaw: Math.random() * Math.PI * 2,
      speed,
      phase: Math.random() * Math.PI * 2,
      alive: true,
      respawnTimer: 0,
      reward,
      wingL,
      wingR,
      tail,
      isAquatic,
      isFlying,
      flightAlt,
    });
  }

  public update(dt: number, elapsed: number, playerX?: number, playerZ?: number) {
    for (let i = 0; i < this.wildlife.length; i++) {
      const a = this.wildlife[i];
      if (!a.alive) {
        a.respawnTimer -= dt;
        if (a.respawnTimer <= 0) {
          a.alive = true;
          a.x = a.homeX;
          a.z = a.homeZ;
          a.group.visible = true;
        }
        continue;
      }

      // Skip heavy math for very distant non-flying wildlife
      if (playerX !== undefined && playerZ !== undefined) {
        const dSq = (a.x - playerX) * (a.x - playerX) + (a.z - playerZ) * (a.z - playerZ);
        if (dSq > 750 * 750) {
          a.group.visible = false;
          continue;
        }
        a.group.visible = true;
      }

      a.phase += dt * (a.isFlying ? 6.5 : 2.2);
      const orbitSpeed = a.speed / Math.max(8, a.patrolRadius);
      const angle = elapsed * orbitSpeed + a.phase * 0.15;
      const targetX = a.homeX + Math.cos(angle) * a.patrolRadius;
      const targetZ = a.homeZ + Math.sin(angle * 0.85) * a.patrolRadius;
      const dx = targetX - a.x;
      const dz = targetZ - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const step = Math.min(dist, a.speed * dt);
        a.x += (dx / dist) * step;
        a.z += (dz / dist) * step;
        a.yaw = Math.atan2(dx, dz);
      }

      if (a.isFlying) {
        a.y = (a.flightAlt ?? 26) + Math.sin(elapsed * 1.4 + i) * 2.2;
        if (a.wingL && a.wingR) {
          const flap = Math.sin(elapsed * 8.5 + i) * 0.55;
          a.wingL.rotation.z = flap;
          a.wingR.rotation.z = -flap;
        }
      } else if (a.isAquatic) {
        a.y = (a.species === 'shark' ? -1.42 : -0.56) + Math.sin(elapsed * 2.2 + i) * 0.08;
        if (a.tail) a.tail.rotation.y = Math.sin(elapsed * 4.5 + i) * 0.35;
      } else {
        const gh = LeonidaWorldExpansion.getGroundHeight(a.x, a.z);
        a.y = gh !== null ? Math.max(-0.5, gh) : 0;
        if (a.tail) a.tail.rotation.y = Math.sin(elapsed * 3.8 + i) * 0.28;
      }

      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;
    }
  }

  public tryHuntNearestWildlife(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number
  ): { hit: boolean; label: string; reward: number; pos: THREE.Vector3 } | null {
    let best: WildlifeAgent | null = null;
    let bestDist = range;

    for (let i = 0; i < this.wildlife.length; i++) {
      const a = this.wildlife[i];
      if (!a.alive) continue;
      _rayToAnimal.set(a.x - origin.x, a.y + 0.55 - origin.y, a.z - origin.z);
      const proj = _rayToAnimal.dot(dir);
      if (proj < 0 || proj > bestDist) continue;
      const perpSq = _rayToAnimal.lengthSq() - proj * proj;
      const hitRadius = a.species === 'alligator' || a.species === 'shark' ? 1.85 : 1.35;
      if (perpSq <= hitRadius * hitRadius) {
        bestDist = proj;
        best = a;
      }
    }

    if (!best) return null;
    best.alive = false;
    best.respawnTimer = 45;
    best.group.visible = false;
    return {
      hit: true,
      label: best.label,
      reward: best.reward,
      pos: new THREE.Vector3(best.x, best.y + 0.6, best.z),
    };
  }

  public getNearestWildlifeLabel(px: number, pz: number): string | null {
    let closest: WildlifeAgent | null = null;
    let bestSq = 46 * 46;
    for (let i = 0; i < this.wildlife.length; i++) {
      const a = this.wildlife[i];
      if (!a.alive) continue;
      const dSq = (a.x - px) * (a.x - px) + (a.z - pz) * (a.z - pz);
      if (dSq < bestSq) {
        bestSq = dSq;
        closest = a;
      }
    }
    return closest ? `${closest.label} (${Math.round(Math.sqrt(bestSq))}m)` : null;
  }

  public dispose() {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
  }
}
