import * as THREE from 'three';
import { MapMarker } from './types';
import { createNeonSignTexture } from './textures';

export interface SecurityCameraNode {
  id: string;
  x: number;
  y: number;
  z: number;
  baseYaw: number;
  currentYaw: number;
  sweepRange: number;
  sweepSpeed: number;
  range: number;
  fovCos: number;
  headMesh: THREE.Object3D;
  coneMat: THREE.MeshBasicMaterial;
  alertTimer: number;
}

export interface DestructibleStreetProp {
  id: string;
  kind: 'cafe_table' | 'crate' | 'umbrella' | 'cone' | 'hydrant' | 'neon_sign';
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  vrx: number;
  vrz: number;
  radius: number;
  toppled: boolean;
  hitCooldown: number;
}

export interface GasStationBay {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface AlleyDisguiseZone {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

/**
 * Dense GTA VI Vice City "Neon Boardwalk & Market Street" Hub built inside Solana Bay:
 * - Glowing neon promenade arches, storefronts, enterable shops & 4 interactive sidewalk ATMs
 * - Instanced glossy wet street puddles catching pink/cyan neon & sunset sky reflections
 * - Sweeping Street Security Cameras for the Witness-Based Street Reputation system
 * - 48 physics-reactive Destructible Street Props (toppled by cars, swinging doors, or shots)
 * - Shaded Alleyway Disguise Hideouts & Gas Station Refuel Bays
 */
export class NeonBoardwalkDistrict {
  public readonly group = new THREE.Group();
  public readonly cameras: SecurityCameraNode[] = [];
  public readonly props: DestructibleStreetProp[] = [];
  public readonly gasStations: GasStationBay[] = [];
  public readonly alleyHideouts: AlleyDisguiseZone[] = [];
  public readonly boundingSphere = new THREE.Sphere(new THREE.Vector3(156, 8, 22), 115);

  private hydrantSprays: { mesh: THREE.Mesh; baseY: number; active: boolean; timer: number }[] = [];
  private _dummy = new THREE.Object3D();

  constructor(
    parentGroup: THREE.Group,
    neonMaterials: THREE.MeshStandardMaterial[],
    markers: MapMarker[]
  ) {
    this.buildPromenadeAndStorefronts(neonMaterials, markers);
    this.buildWetStreetPuddles();
    this.buildSecurityCameras();
    this.buildGasAndAlleyZones(neonMaterials);
    this.buildDestructibleProps(neonMaterials);
    parentGroup.add(this.group);
  }

  private makeNeonMat(hex: string, neonMaterials: THREE.MeshStandardMaterial[]): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.08,
    });
    neonMaterials.push(mat);
    return mat;
  }

  private buildPromenadeAndStorefronts(
    neonMaterials: THREE.MeshStandardMaterial[],
    markers: MapMarker[]
  ) {
    const pinkNeon = this.makeNeonMat('#ff2a85', neonMaterials);
    const cyanNeon = this.makeNeonMat('#06b6d4', neonMaterials);
    const violetNeon = this.makeNeonMat('#a855f7', neonMaterials);
    const amberNeon = this.makeNeonMat('#f59e0b', neonMaterials);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#47362b', roughness: 0.78, metalness: 0.05 });
    const stuccoMat = new THREE.MeshStandardMaterial({ color: '#f1e7dc', roughness: 0.82, metalness: 0.04 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.45, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#0e2438',
      emissive: '#082f49',
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.8,
    });

    // Raised wooden boardwalk deck running along the ocean edge (x=166..182, z=-34..84)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.24, 118), woodMat);
    deck.position.set(174, 0.12, 25);
    deck.receiveShadow = true;
    this.group.add(deck);

    // 2 Clean Coastal Boardwalk Arches (keeps Golden Coast Beach open & scenic, never crowded!)
    const archZs = [-24, 68];
    const archMats = [pinkNeon, cyanNeon];
    for (let i = 0; i < archZs.length; i++) {
      const az = archZs[i];
      const nMat = archMats[i % archMats.length];
      const archG = new THREE.Group();
      archG.position.set(174, 0, az);

      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.2, 8), darkTrimMat);
      postL.position.set(-5.8, 3.1, 0);
      const postR = postL.clone();
      postR.position.x = 5.8;

      const beam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.55, 0.55), darkTrimMat);
      beam.position.set(0, 6.2, 0);

      const tube = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.16, 0.62), nMat);
      tube.position.set(0, 5.9, 0);

      const signTex = createNeonSignTexture(
        i === 0 ? 'VICE BOARDWALK' : i === 1 ? 'NIGHT MARKET' : i === 2 ? 'SOLANA PIER' : 'SUNSET STRIP',
        'SOLANA BAY • OPEN 24/7',
        '#140b24',
        i % 2 === 0 ? '#ff2a85' : '#06b6d4'
      );
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.6, 1.35),
        new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
      );
      signMesh.position.set(0, 6.2, 0.34);

      const signBack = signMesh.clone();
      signBack.rotation.y = Math.PI;
      signBack.position.z = -0.34;

      archG.add(postL, postR, beam, tube, signMesh, signBack);
      this.group.add(archG);
    }

    // 4 Vibrant Enterable Market Street Storefronts along x = 144 (facing east toward boardwalk x = 160)
    const storefronts: {
      id: string;
      name: string;
      z: number;
      signColor: string;
      neonMat: THREE.MeshStandardMaterial;
      kind: MapMarker['kind'];
      interiorId: MapMarker['interiorId'];
      shopType: MapMarker['shopType'];
      robbable?: boolean;
    }[] = [
      {
        id: 'nb_vice_threads',
        name: 'Vice Threads Disguise Boutique',
        z: -16,
        signColor: '#ff2a85',
        neonMat: pinkNeon,
        kind: 'clothing',
        interiorId: 'clothing',
        shopType: 'clothing',
      },
      {
        id: 'nb_market_bites',
        name: 'Boardwalk Night Market',
        z: 10,
        signColor: '#06b6d4',
        neonMat: cyanNeon,
        kind: 'convenience',
        interiorId: 'convenience',
        shopType: 'convenience',
        robbable: true,
      },
      {
        id: 'nb_neon_tech',
        name: 'Neon Tech & Cyber Den',
        z: 36,
        signColor: '#a855f7',
        neonMat: violetNeon,
        kind: 'electronics',
        interiorId: 'arcade',
        shopType: 'electronics',
        robbable: true,
      },
      {
        id: 'nb_armory_vault',
        name: 'Bayfront Tactical Vault',
        z: 62,
        signColor: '#f59e0b',
        neonMat: amberNeon,
        kind: 'armory',
        interiorId: 'surplus',
        shopType: 'armory',
      },
    ];

    for (const s of storefronts) {
      const shopG = new THREE.Group();
      shopG.position.set(143.5, 0, s.z);

      // Stylized pastel Art Deco storefront pavilion
      const body = new THREE.Mesh(new THREE.BoxGeometry(8.4, 5.4, 12.6), stuccoMat);
      body.position.set(0, 2.7, 0);
      body.castShadow = true;
      body.receiveShadow = true;

      // Glowing awning & neon fascia strip
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 11.8), darkTrimMat);
      awning.position.set(5.1, 3.6, 0);
      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 12.2), s.neonMat);
      neonStrip.position.set(6.55, 3.56, 0);

      // Walk-in glass storefront window + open neon doorway
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 9.8), glassMat);
      win.position.set(4.25, 1.85, 0);
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 2.3), s.neonMat);
      doorFrame.position.set(4.32, 1.45, 0);

      const signTex = createNeonSignTexture(
        s.name.split(' ').slice(0, 2).join(' ').toUpperCase(),
        'BOARDWALK DISTRICT',
        '#161124',
        s.signColor
      );
      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(6.8, 1.3),
        new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
      );
      signBoard.rotation.y = Math.PI / 2;
      signBoard.position.set(4.36, 4.55, 0);

      shopG.add(body, awning, neonStrip, win, doorFrame, signBoard);
      this.group.add(shopG);

      // Register enterable marker right at the doorway
      markers.push({
        id: s.id,
        name: s.name,
        district: 'neon_boardwalk',
        x: 150.2,
        y: 0,
        z: s.z,
        kind: s.kind,
        interiorId: s.interiorId,
        shopType: s.shopType,
        robbable: s.robbable,
        maxRobLoot: s.robbable ? 2400 : undefined,
        color: s.signColor,
      });
    }

    // 4 Interactive Glowing Sidewalk ATMs along Market Street (deposit/withdraw OR high-risk skim!)
    const atmSpots = [
      { id: 'nb_atm_1', name: 'Boardwalk North ATM', x: 149.2, z: -4 },
      { id: 'nb_atm_2', name: 'Night Market ATM', x: 149.2, z: 22 },
      { id: 'nb_atm_3', name: 'Sunset Strip ATM', x: 149.2, z: 48 },
      { id: 'nb_atm_4', name: 'Pier Promenade ATM', x: 168.4, z: 18 },
    ];
    const atmBodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.55 });
    const atmScreenMat = this.makeNeonMat('#22d3ee', neonMaterials);
    for (const a of atmSpots) {
      const atm = new THREE.Group();
      atm.position.set(a.x, 0, a.z);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.85, 0.9), atmBodyMat);
      box.position.y = 0.92;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.58), atmScreenMat);
      screen.position.set(0.45, 1.32, 0);
      const topper = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.94), cyanNeon);
      topper.position.y = 1.86;
      atm.add(box, screen, topper);
      this.group.add(atm);

      markers.push({
        id: a.id,
        name: a.name,
        district: 'neon_boardwalk',
        x: a.x + 0.9,
        y: 0,
        z: a.z,
        kind: 'atm',
        shopType: 'atm',
        robbable: true,
        maxRobLoot: 1850,
        color: '#22d3ee',
      });
    }

    // Overhead bulb grid intentionally removed so Golden Coast Beach stays open, crisp, and glare-free!
  }

  /**
   * Glossy instanced damp Vice City street puddles along Neon Boardwalk, Bistro Row, and Downtown
   * so neon signs, headlights, and sunset skies reflect crisply off the wet asphalt!
   */
  private buildWetStreetPuddles() {
    const puddleGeo = new THREE.CircleGeometry(1, 14);
    puddleGeo.rotateX(-Math.PI / 2);
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#1b2436',
      roughness: 0.06,
      metalness: 0.78,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const coords: [number, number, number, number][] = [
      // Neon Boardwalk Avenue (x ~ 157..163)
      [158, -24, 3.8, 2.1], [162, -10, 4.4, 2.4], [157, 4, 3.5, 2.2],
      [161, 18, 5.1, 2.5], [158, 32, 4.2, 2.0], [162, 46, 4.8, 2.3],
      [159, 60, 3.9, 2.1], [161, 74, 4.5, 2.2],
      // Bistro Row & Club Mirage wet sheen
      [82, 16, 4.8, 2.6], [78, 38, 4.1, 2.2], [84, 88, 5.2, 2.8],
      [104, 108, 4.4, 2.4], [96, 122, 4.8, 2.5],
      // Downtown & Bank Plaza wet reflection zones
      [2, -14, 5.0, 2.7], [-4, 18, 4.4, 2.3], [24, 2, 4.2, 2.1],
      [-78, -6, 4.5, 2.4], [76, -24, 4.6, 2.2],
    ];

    const inst = new THREE.InstancedMesh(puddleGeo, puddleMat, coords.length);
    for (let i = 0; i < coords.length; i++) {
      const [px, pz, sx, sz] = coords[i];
      this._dummy.position.set(px, 0.032, pz);
      this._dummy.rotation.set(0, (i * 1.17) % Math.PI, 0);
      this._dummy.scale.set(sx, 1, sz);
      this._dummy.updateMatrix();
      inst.setMatrixAt(i, this._dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  /**
   * 8 Pole-Mounted Sweeping Street Security Cameras that spot crimes inside their sight cones
   */
  private buildSecurityCameras() {
    const camSpecs = [
      { id: 'cam_nb_1', x: 151, z: -12, yaw: 1.4 },
      { id: 'cam_nb_3', x: 151, z: 48, yaw: 1.6 },
      { id: 'cam_bistro', x: 86, z: 18, yaw: -1.1 },
      { id: 'cam_mirage', x: 96, z: 112, yaw: 2.2 },
      { id: 'cam_bank', x: 18, z: -12, yaw: 0.4 },
      { id: 'cam_downtown', x: -6, z: 8, yaw: 0.8 },
    ];

    const poleMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.5, metalness: 0.6 });
    const housingMat = new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.4, metalness: 0.35 });
    const lensMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

    for (const c of camSpecs) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 5.2, 6), poleMat);
      pole.position.set(c.x, 2.6, c.z);
      this.group.add(pole);

      const head = new THREE.Group();
      head.position.set(c.x, 5.15, c.z);
      head.rotation.y = c.yaw;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.58), housingMat);
      body.position.z = 0.2;
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), lensMat);
      lens.position.set(0, 0, 0.52);

      // Subtle translucent scanning vision cone on the ground ahead of camera
      const coneMat = new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(6.5, 16, 10, 1, true), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(0, -2.6, 8.2);

      head.add(body, lens, cone);
      this.group.add(head);

      this.cameras.push({
        id: c.id,
        x: c.x,
        y: 5.15,
        z: c.z,
        baseYaw: c.yaw,
        currentYaw: c.yaw,
        sweepRange: 0.82,
        sweepSpeed: 0.72 + (this.cameras.length % 3) * 0.18,
        range: 24,
        fovCos: Math.cos(0.55),
        headMesh: head,
        coneMat,
        alertTimer: 0,
      });
    }
  }

  /**
   * Gas Station Refuel Bays & Shaded Alleyway Disguise Hideout Duffel Spots
   */
  private buildGasAndAlleyZones(neonMaterials: THREE.MeshStandardMaterial[]) {
    this.gasStations.push(
      { id: 'gas_boardwalk', name: 'Vice Coast Fuel Bay', x: 146, z: -42, radius: 11 },
      { id: 'gas_expressway', name: 'Expressway Service Hub', x: -168, z: 22, radius: 13 },
      { id: 'gas_downtown', name: 'Downtown Metro Fuel', x: -64, z: 74, radius: 11 }
    );

    // Build visual Neon Boardwalk Gas Canopy at (146, -42)
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.45, metalness: 0.4 });
    const gasNeon = this.makeNeonMat('#fbbf24', neonMaterials);
    const gasG = new THREE.Group();
    gasG.position.set(146, 0, -42);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10, 0.55, 7), canopyMat);
    roof.position.y = 4.4;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.16, 7.2), gasNeon);
    rim.position.y = 4.16;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 0.45), canopyMat);
    p1.position.set(-4.2, 2.2, -2.5);
    const p2 = p1.clone(); p2.position.set(4.2, 2.2, -2.5);
    const p3 = p1.clone(); p3.position.set(-4.2, 2.2, 2.5);
    const p4 = p1.clone(); p4.position.set(4.2, 2.2, 2.5);
    const pump1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.7, 0.6), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35 }));
    pump1.position.set(-1.6, 0.85, 0);
    const pump2 = pump1.clone();
    pump2.position.x = 1.6;
    gasG.add(roof, rim, p1, p2, p3, p4, pump1, pump2);
    this.group.add(gasG);

    // 4 Shaded Alleyway Disguise Hideouts (duck inside out of sight to swap outfits & clear profile!)
    this.alleyHideouts.push(
      { id: 'alley_boardwalk', name: 'Boardwalk Back-Alley Stash', x: 134, z: 24, radius: 7.5 },
      { id: 'alley_mirage', name: 'Club Mirage Shadow Alley', x: 118, z: 96, radius: 7.5 },
      { id: 'alley_downtown', name: 'Downtown Loading Alley', x: -34, z: 36, radius: 7.5 },
      { id: 'alley_bistro', name: 'Marina Courtyard Alley', x: 64, z: 48, radius: 7.5 }
    );

    const duffelMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.72 });
    const ringMat = new THREE.MeshBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    for (const al of this.alleyHideouts) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.52), duffelMat);
      bag.position.set(al.x, 0.24, al.z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.38, 18), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(al.x, 0.04, al.z);
      this.group.add(bag, ring);
    }
  }

  /**
   * 48 Physics-Reactive Destructible Street Props along Neon Boardwalk & Bistro Strip
   * (Café tables, market crates, beach umbrellas, cones, fire hydrants with water geysers!)
   */
  private buildDestructibleProps(neonMaterials: THREE.MeshStandardMaterial[]) {
    const crateMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.85 });
    const tableMat = new THREE.MeshStandardMaterial({ color: '#f4f4f5', roughness: 0.55 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.5, metalness: 0.4 });
    const coneMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.5 });
    const hydrantMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.35 });
    const umbColors = ['#ec4899', '#06b6d4', '#f59e0b', '#a855f7'];
    const signNeon = this.makeNeonMat('#ff2a85', neonMaterials);

    const spawnList: { kind: DestructibleStreetProp['kind']; x: number; z: number }[] = [];

    // Cleanly spaced café tables & crates (decluttered Golden Coast Beach!)
    for (let i = 0; i < 4; i++) {
      spawnList.push({ kind: 'cafe_table', x: 153.2, z: -18 + i * 28 });
      spawnList.push({ kind: 'crate', x: 166.8, z: -10 + i * 28 });
    }
    // Tastefully spaced beach umbrellas along the oceanfront edge
    for (let i = 0; i < 4; i++) {
      spawnList.push({ kind: 'umbrella', x: 182.0, z: -16 + i * 32 });
    }
    // 4 Fire hydrants (hitting them triggers an animated water geyser!)
    const hydrantPts: [number, number][] = [
      [154.5, -16], [154.5, 48], [76, 14], [86, 62],
    ];
    for (const [hx, hz] of hydrantPts) {
      spawnList.push({ kind: 'hydrant', x: hx, z: hz });
    }

    const sprayMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.65,
    });

    for (let i = 0; i < spawnList.length; i++) {
      const item = spawnList[i];
      const g = new THREE.Group();
      g.position.set(item.x, 0, item.z);
      let radius = 0.75;

      if (item.kind === 'cafe_table') {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 10), tableMat);
        top.position.y = 0.85;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 6), legMat);
        post.position.y = 0.42;
        g.add(top, post);
        radius = 0.75;
      } else if (item.kind === 'crate') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.85), crateMat);
        box.position.y = 0.36;
        g.add(box);
        radius = 0.65;
      } else if (item.kind === 'umbrella') {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6), legMat);
        pole.position.y = 1.18;
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(1.45, 0.55, 8),
          new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.75 })
        );
        canopy.position.y = 2.35;
        g.add(pole, canopy);
        radius = 0.85;
      } else if (item.kind === 'cone') {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 8), coneMat);
        cone.position.y = 0.34;
        g.add(cone);
        radius = 0.42;
      } else if (item.kind === 'neon_sign') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.15, 0.14), legMat);
        frame.position.y = 0.58;
        const face = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.88, 0.16), signNeon);
        face.position.y = 0.62;
        g.add(frame, face);
        radius = 0.55;
      } else if (item.kind === 'hydrant') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.78, 8), hydrantMat);
        body.position.y = 0.39;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 6, 6), hydrantMat);
        cap.position.y = 0.82;
        g.add(body, cap);
        radius = 0.46;

        // Hidden water spray jet activated when knocked over!
        const spray = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.08, 4.4, 8), sprayMat);
        spray.position.set(item.x, 2.2, item.z);
        spray.visible = false;
        this.group.add(spray);
        this.hydrantSprays.push({ mesh: spray, baseY: 2.2, active: false, timer: 0 });
      }

      this.group.add(g);
      this.props.push({
        id: `nb_prop_${i}`,
        kind: item.kind,
        mesh: g,
        x: item.x,
        y: 0,
        z: item.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        rz: 0,
        vrx: 0,
        vrz: 0,
        radius,
        toppled: false,
        hitCooldown: 0,
      });
    }
  }

  /**
   * Apply physical impulse to nearby destructible props (from vehicles, swinging car doors, or explosions/shots)
   * Returns count of props newly knocked over!
   */
  public knockPropsInRadius(
    cx: number,
    cz: number,
    radius: number,
    impulseX: number,
    impulseZ: number,
    upward = 4.6
  ): number {
    let hitCount = 0;
    let hydrantIdx = 0;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      const isHydrant = p.kind === 'hydrant';
      const curHydrantIdx = isHydrant ? hydrantIdx++ : -1;
      if (p.hitCooldown > 0) continue;

      const dx = p.x - cx;
      const dz = p.z - cz;
      const rr = radius + p.radius;
      if (dx * dx + dz * dz <= rr * rr) {
        const dist = Math.max(0.25, Math.hypot(dx, dz));
        p.vx = impulseX * 0.65 + (dx / dist) * 6.5;
        p.vz = impulseZ * 0.65 + (dz / dist) * 6.5;
        p.vy = upward + Math.random() * 2.4;
        p.vrx = (Math.random() - 0.5) * 9;
        p.vrz = (Math.random() - 0.5) * 9;
        p.toppled = true;
        p.hitCooldown = 0.55;
        hitCount++;

        if (isHydrant && curHydrantIdx >= 0 && curHydrantIdx < this.hydrantSprays.length) {
          const sp = this.hydrantSprays[curHydrantIdx];
          sp.active = true;
          sp.timer = 12;
          sp.mesh.visible = true;
        }
      }
    }
    return hitCount;
  }

  public isPlayerInAlley(x: number, z: number): AlleyDisguiseZone | null {
    for (const a of this.alleyHideouts) {
      const dx = x - a.x;
      const dz = z - a.z;
      if (dx * dx + dz * dz <= a.radius * a.radius) return a;
    }
    return null;
  }

  public findNearestGasStation(x: number, z: number): GasStationBay | null {
    for (const g of this.gasStations) {
      const dx = x - g.x;
      const dz = z - g.z;
      if (dx * dx + dz * dz <= g.radius * g.radius) return g;
    }
    return null;
  }

  /**
   * Checks if any sweeping security camera currently has the player in sight cone
   */
  public checkSecurityCameraSight(px: number, pz: number, triggerAlert: boolean): boolean {
    let spotted = false;
    for (const c of this.cameras) {
      const dx = px - c.x;
      const dz = pz - c.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > c.range * c.range) continue;
      const dist = Math.max(0.1, Math.sqrt(distSq));
      const fwdX = Math.sin(c.currentYaw);
      const fwdZ = Math.cos(c.currentYaw);
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot >= c.fovCos) {
        spotted = true;
        if (triggerAlert) {
          c.alertTimer = 4.5;
        }
      }
    }
    return spotted;
  }

  public update(dt: number, elapsed: number, frustum: THREE.Frustum, camPos: THREE.Vector3) {
    // Frustum & distance cull the entire boardwalk hub when far away
    const dxC = this.boundingSphere.center.x - camPos.x;
    const dzC = this.boundingSphere.center.z - camPos.z;
    const inRange = dxC * dxC + dzC * dzC < 650 * 650 && frustum.intersectsSphere(this.boundingSphere);
    this.group.visible = inRange;
    if (!inRange) return;

    // Sweep security cameras & tint cones red during alert
    for (const c of this.cameras) {
      c.currentYaw = c.baseYaw + Math.sin(elapsed * c.sweepSpeed) * c.sweepRange;
      c.headMesh.rotation.y = c.currentYaw;
      if (c.alertTimer > 0) {
        c.alertTimer = Math.max(0, c.alertTimer - dt);
        c.coneMat.color.setHex(0xef4444);
        c.coneMat.opacity = 0.22 + Math.sin(elapsed * 14) * 0.08;
      } else {
        c.coneMat.color.setHex(0x22d3ee);
        c.coneMat.opacity = 0.07;
      }
    }

    // Simulate toppled destructible props cleanly (zero physics overhead when stationary!)
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
      if (!p.toppled) continue;
      if (Math.abs(p.vx) + Math.abs(p.vz) + Math.abs(p.vy) + p.y > 0.02) {
        p.vy -= 18 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.rz += p.vrz * dt;
        if (p.y <= 0) {
          p.y = 0;
          p.vy = Math.abs(p.vy) > 1.8 ? -p.vy * 0.32 : 0;
          p.vx *= Math.exp(-6.5 * dt);
          p.vz *= Math.exp(-6.5 * dt);
          p.vrx *= Math.exp(-7 * dt);
          p.vrz *= Math.exp(-7 * dt);
          p.rx = THREE.MathUtils.clamp(p.rx, -Math.PI * 0.48, Math.PI * 0.48);
          p.rz = THREE.MathUtils.clamp(p.rz, -Math.PI * 0.48, Math.PI * 0.48);
        }
        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.set(p.rx, 0, p.rz);
      }
    }

    // Animate broken fire hydrant water geysers
    for (const sp of this.hydrantSprays) {
      if (!sp.active) continue;
      sp.timer -= dt;
      if (sp.timer <= 0) {
        sp.active = false;
        sp.mesh.visible = false;
      } else {
        const pulse = 0.85 + Math.sin(elapsed * 22) * 0.2;
        sp.mesh.scale.set(pulse, 0.9 + Math.sin(elapsed * 16) * 0.14, pulse);
      }
    }
  }
}
