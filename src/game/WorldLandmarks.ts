import * as THREE from 'three';
import { AABBCollider, MapMarker } from './types';
import { DestructibleBuilding, SpatialChunk } from './WorldManager';
import { createNeonSignTexture } from './textures';

export interface LandmarkBuildContext {
  worldGroup: THREE.Group;
  colliders: AABBCollider[];
  buildings: DestructibleBuilding[];
  markers: MapMarker[];
  spatialChunks: SpatialChunk[];
  neonMaterials: THREE.MeshStandardMaterial[];
  buildingMaterials: THREE.MeshStandardMaterial[];
}

/**
 * Iconic Global 3D Landmarks:
 * 1. Burj Khalifa Plaza (220, 0, -480) — ~285m sculpted 3-wing Y-plan spiraling supertall tower + reflecting fountain plaza
 * 2. Eiffel Tower Park (-140, 0, -345) — ~188m 4-legged parabolic iron-lattice monument + 3 decks + Champ-de-Mars gardens
 */
export class WorldLandmarks {
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTex: THREE.Texture[] = [];
  private fountainJets: { mesh: THREE.Mesh; baseH: number; phase: number }[] = [];
  private beaconLightMeshes: THREE.Mesh[] = [];

  constructor(ctx: LandmarkBuildContext) {
    this.buildBurjKhalifa(ctx, 220, -480);
    this.buildEiffelTower(ctx, -140, -345);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildBurjKhalifa(ctx: LandmarkBuildContext, cx: number, cz: number) {
    const group = new THREE.Group();
    group.name = 'landmark_burj_khalifa';
    group.position.set(cx, 0, cz);

    // High-contrast reflective silver-blue curtain wall + brushed aluminum mullions
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#a8d5f2',
        emissive: '#38bdf8',
        emissiveIntensity: 0.14,
        roughness: 0.16,
        metalness: 0.78,
      })
    );
    ctx.buildingMaterials.push(glassMat);

    const steelFinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.24,
        metalness: 0.86,
      })
    );

    const podiumStoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e7e2d8',
        roughness: 0.76,
        metalness: 0.08,
      })
    );

    const poolWaterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.86,
      })
    );

    const crownGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#38bdf8',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    ctx.neonMaterials.push(crownGlowMat);

    // 1. Grand Circular Limestone Plaza & Reflecting Lake
    const plazaMesh = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(78, 80, 0.55, 36)), podiumStoneMat);
    plazaMesh.position.y = 0.25;
    plazaMesh.receiveShadow = true;
    group.add(plazaMesh);

    const poolMesh = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(24, 58, 36)), poolWaterMat);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.y = 0.58;
    group.add(poolMesh);

    // Pedestrian causeways crossing the reflecting lake to the tower entrance
    const walkwayGeo = this.trackGeo(new THREE.BoxGeometry(11, 0.45, 76));
    const walkNS = new THREE.Mesh(walkwayGeo, podiumStoneMat);
    walkNS.position.set(0, 0.62, 42);
    walkNS.receiveShadow = true;
    group.add(walkNS);

    const walkEW = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(76, 0.45, 11)), podiumStoneMat);
    walkEW.position.set(42, 0.62, 0);
    walkEW.receiveShadow = true;
    group.add(walkEW);

    // Animated Dubai Fountain Water Jets in the reflecting lake
    const jetMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e0f7ff',
        emissive: '#bae6fd',
        emissiveIntensity: 0.35,
        roughness: 0.25,
        transparent: true,
        opacity: 0.78,
      })
    );
    const jetGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.85, 1, 8));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.22;
      const r = 40;
      const baseH = 9 + (i % 3) * 4.5;
      const jet = new THREE.Mesh(jetGeo, jetMat);
      jet.position.set(Math.cos(a) * r, 0.6 + baseH * 0.5, Math.sin(a) * r);
      jet.scale.set(1, baseH, 1);
      group.add(jet);
      this.fountainJets.push({ mesh: jet, baseH, phase: i * 0.65 });
    }

    // 2. Sculpted Central Hexagonal Core + 3-Wing Y-Plan Spiraling Setbacks (Burj Khalifa silhouette!)
    const coreH = 228;
    const core = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(5.6, 8.8, coreH, 6)), glassMat);
    core.position.y = coreH * 0.5 + 0.5;
    core.castShadow = true;
    core.receiveShadow = true;
    group.add(core);

    // 3 Wings arranged 120 deg apart; each wing has 7 asymmetrically stepped setback tiers (iconic spiral!)
    const wingAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
    const baseTierHeights = [34, 62, 92, 122, 152, 182, 210];
    const wingRadii = [19.5, 16.5, 13.8, 11.4, 9.2, 7.2, 5.4];
    const wingWidths = [9.2, 8.2, 7.2, 6.2, 5.2, 4.3, 3.5];

    const ringBandGeo = this.trackGeo(new THREE.CylinderGeometry(1, 1, 0.75, 12));
    for (let w = 0; w < 3; w++) {
      const ang = wingAngles[w];
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      for (let t = 0; t < baseTierHeights.length; t++) {
        // Stagger height per wing to recreate the authentic spiraling setback sequence!
        const tierTop = baseTierHeights[t] + w * 8.5;
        const tierBottom = t === 0 ? 0.5 : baseTierHeights[t - 1] + w * 8.5;
        const segH = tierTop - tierBottom;
        const reach = wingRadii[t];
        const width = wingWidths[t];

        // Sculpted semi-cylindrical lobe + wing body extending along the Y-arm
        const wingBody = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(width, segH, reach)),
          glassMat
        );
        wingBody.position.set(
          sinA * (reach * 0.5),
          tierBottom + segH * 0.5,
          cosA * (reach * 0.5)
        );
        wingBody.rotation.y = ang;
        wingBody.castShadow = t < 3;
        wingBody.receiveShadow = true;
        group.add(wingBody);

        // Rounded nose bullnose cylinder at the tip of every wing tier
        const nose = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(width * 0.5, width * 0.5, segH, 12)),
          glassMat
        );
        nose.position.set(sinA * reach, tierBottom + segH * 0.5, cosA * reach);
        nose.receiveShadow = true;
        group.add(nose);

        // Brushed stainless-steel terrace cap & horizontal architectural cornice at each setback
        const cap = new THREE.Mesh(ringBandGeo, steelFinMat);
        cap.scale.set(width * 0.56, 1, width * 0.56);
        cap.position.set(sinA * reach, tierTop + 0.35, cosA * reach);
        group.add(cap);

        // Vertical silver steel mullion spine running up the rounded wing nose
        const spine = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.55, segH, 0.75)),
          steelFinMat
        );
        spine.position.set(
          sinA * (reach + width * 0.5),
          tierBottom + segH * 0.5,
          cosA * (reach + width * 0.5)
        );
        spine.rotation.y = ang;
        group.add(spine);
      }
    }

    // Horizontal steel structural belt bands wrapping the core every 28m
    for (let y = 26; y <= 216; y += 28) {
      const r = THREE.MathUtils.lerp(13.5, 5.4, y / 228);
      const belt = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(r, r, 0.8, 12)),
        steelFinMat
      );
      belt.position.y = y;
      group.add(belt);
    }

    // 3. Upper Pinnacle & Telescopic Spire reaching 286m into the sky!
    const upperShaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.9, 4.8, 28, 12)),
      steelFinMat
    );
    upperShaft.position.y = 228 + 14;
    group.add(upperShaft);

    const spire = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 1.5, 34, 10)),
      steelFinMat
    );
    spire.position.y = 256 + 17;
    group.add(spire);

    // Illuminated Sky-Deck Ring & Aviation Beacon at 290m
    const crownRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(4.9, 0.42, 8, 24)),
      crownGlowMat
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 228;
    group.add(crownRing);

    const beacon = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.95, 10, 10)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#ef4444',
          emissiveIntensity: 1.8,
        })
      )
    );
    beacon.position.y = 290.5;
    group.add(beacon);
    this.beaconLightMeshes.push(beacon);

    // Monumental Plaza Signboard facing south toward Downtown
    const signTex = createNeonSignTexture('BURJ KHALIFA PLAZA', 'WORLD TALLEST TOWER • 290M', '#0b1829', '#38bdf8');
    this.disposableTex.push(signTex);
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    );
    const signBoard = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16, 3.6, 0.7)), signMat);
    signBoard.position.set(0, 4.2, 66);
    const signBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(16.8, 2.2, 1.2)), podiumStoneMat);
    signBase.position.set(0, 1.4, 66);
    group.add(signBoard, signBase);

    ctx.worldGroup.add(group);

    // Colliders + Spider-Man climbable/swingable DestructibleBuilding anchor
    const burjCollider: AABBCollider = {
      id: 'burj_khalifa_core',
      minX: cx - 22,
      maxX: cx + 22,
      minY: 0,
      maxY: 288,
      minZ: cz - 22,
      maxZ: cz + 22,
      isBuilding: true,
    };
    ctx.colliders.push(burjCollider);
    ctx.buildings.push({
      id: 'burj_khalifa',
      x: cx,
      z: cz,
      w: 42,
      h: 286,
      d: 42,
      group,
      collider: burjCollider,
      health: 99999,
      maxHealth: 99999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });

    // Register spatial chunk with generous 2400m view distance so Burj Khalifa dominates the skyline!
    ctx.spatialChunks.push({
      id: 'chunk_landmark_burj',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, 120, cz), 210),
      maxDistSq: 2400 * 2400,
    });

    ctx.markers.push({
      id: 'm_burj_khalifa',
      name: 'Burj Khalifa Plaza',
      district: 'burj_plaza',
      x: cx,
      y: 0.6,
      z: cz + 72,
      kind: 'landmark',
      color: '#38bdf8',
    });
  }

  private buildEiffelTower(ctx: LandmarkBuildContext, cx: number, cz: number) {
    const group = new THREE.Group();
    group.name = 'landmark_eiffel_tower';
    group.position.set(cx, 0, cz);

    // Authentic Venetian Bronze / Eiffel Iron Brown metallic material
    const ironMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6b5344',
        roughness: 0.56,
        metalness: 0.68,
      })
    );
    const darkIronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#4a382d',
        roughness: 0.62,
        metalness: 0.72,
      })
    );
    const stonePierMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#d6cfc4',
        roughness: 0.84,
        metalness: 0.04,
      })
    );
    const lawnMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#3f7d45',
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    const gravelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e5dfd3',
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    const goldAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#f59e0b',
        emissiveIntensity: 0.7,
        roughness: 0.3,
      })
    );
    ctx.neonMaterials.push(goldAccentMat);

    // 1. Champ-de-Mars Esplanade Park & Manicured Lawns
    const esplanade = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(118, 0.35, 118)), gravelMat);
    esplanade.position.y = 0.16;
    esplanade.receiveShadow = true;
    group.add(esplanade);

    const lawnGeo = this.trackGeo(new THREE.BoxGeometry(32, 0.42, 32));
    for (const [lx, lz] of [[-38, -38], [38, -38], [-38, 38], [38, 38]]) {
      const lawn = new THREE.Mesh(lawnGeo, lawnMat);
      lawn.position.set(lx, 0.22, lz);
      lawn.receiveShadow = true;
      group.add(lawn);
    }

    // Helper: create a 3D iron beam connecting two 3D points
    const addBeam = (p1: THREE.Vector3, p2: THREE.Vector3, radius: number, mat = ironMat) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      if (len < 0.05) return;
      const geo = this.trackGeo(new THREE.CylinderGeometry(radius * 0.88, radius, len, 6));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      mesh.castShadow = radius >= 0.7;
      mesh.receiveShadow = true;
      group.add(mesh);
    };

    // 2. Parabolic 4-Legged Lattice Structure (Height 188m)
    // Corner signs for the 4 legs: NW, NE, SE, SW
    const corners: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];

    // Parabolic half-span profile at key elevations
    const levels: { y: number; span: number; legR: number }[] = [
      { y: 0.3, span: 23.5, legR: 2.35 },
      { y: 18, span: 18.0, legR: 1.95 },
      { y: 34, span: 13.8, legR: 1.65 }, // 1st Observation Deck
      { y: 54, span: 10.2, legR: 1.35 },
      { y: 74, span: 7.4, legR: 1.15 },  // 2nd Observation Deck
      { y: 102, span: 4.8, legR: 0.92 },
      { y: 130, span: 3.3, legR: 0.75 },
      { y: 156, span: 2.4, legR: 0.62 }, // Top Observation Deck
    ];

    // 4 Masonry Base Piers (keeping the central plaza arch completely walk/drive-through!)
    const pierGeo = this.trackGeo(new THREE.BoxGeometry(8.5, 4.2, 8.5));
    for (const [sx, sz] of corners) {
      const pier = new THREE.Mesh(pierGeo, stonePierMat);
      pier.position.set(sx * 23.5, 2.1, sz * 23.5);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      // Register individual pier colliders so players can drive RIGHT UNDER the Eiffel Tower arches!
      ctx.colliders.push({
        id: `eiffel_pier_${sx}_${sz}`,
        minX: cx + sx * 23.5 - 4.5,
        maxX: cx + sx * 23.5 + 4.5,
        minY: 0,
        maxY: 16,
        minZ: cz + sz * 23.5 - 4.5,
        maxZ: cz + sz * 23.5 + 4.5,
        isBuilding: true,
      });
    }

    // Build all 4 sweeping parabolic legs + X-bracing lattice trusses between adjacent legs
    for (let li = 0; li < levels.length - 1; li++) {
      const cur = levels[li];
      const nxt = levels[li + 1];
      for (let c = 0; c < 4; c++) {
        const [sx, sz] = corners[c];
        const [nx, nz] = corners[(c + 1) % 4];

        const pBot = new THREE.Vector3(sx * cur.span, cur.y, sz * cur.span);
        const pTop = new THREE.Vector3(sx * nxt.span, nxt.y, sz * nxt.span);
        addBeam(pBot, pTop, cur.legR, ironMat);

        // Inner chord strut on lower wide legs for authentic truss thickness
        if (li < 4) {
          const pBotIn = new THREE.Vector3(sx * (cur.span - 3.6), cur.y, sz * (cur.span - 3.6));
          const pTopIn = new THREE.Vector3(sx * (nxt.span - 2.6), nxt.y, sz * (nxt.span - 2.6));
          addBeam(pBotIn, pTopIn, cur.legR * 0.55, darkIronMat);
          addBeam(pBot, pTopIn, 0.42, darkIronMat);
          addBeam(pBotIn, pTop, 0.42, darkIronMat);
        }

        // Cross-bracing X-girders connecting adjacent legs above the 1st deck
        if (li >= 2) {
          const pBotNext = new THREE.Vector3(nx * cur.span, cur.y, nz * cur.span);
          const pTopNext = new THREE.Vector3(nx * nxt.span, nxt.y, nz * nxt.span);
          const braceR = Math.max(0.28, cur.legR * 0.36);
          addBeam(pBot, pTopNext, braceR, darkIronMat);
          addBeam(pBotNext, pTop, braceR, darkIronMat);
          // Horizontal tie girder
          addBeam(pTop, pTopNext, braceR * 1.15, ironMat);
        }
      }
    }

    // Iconic 4 Decorative Base Arches spanning between the 4 legs below the 1st deck!
    const archGeo = this.trackGeo(new THREE.TorusGeometry(14.5, 0.9, 8, 22, Math.PI));
    const archPlacements: [number, number, number][] = [
      [0, 17.5, 0],
      [0, -17.5, 0],
      [17.5, 0, Math.PI / 2],
      [-17.5, 0, Math.PI / 2],
    ];
    for (const [ax, az, rotY] of archPlacements) {
      const arch = new THREE.Mesh(archGeo, darkIronMat);
      arch.position.set(ax, 12.2, az);
      arch.rotation.y = rotY;
      group.add(arch);
    }

    // 3. Three Ornate Observation Decks with golden accent trims
    const addDeck = (y: number, width: number, thick: number) => {
      const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(width, thick, width)), ironMat);
      deck.position.y = y;
      deck.castShadow = true;
      deck.receiveShadow = true;
      const trim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(width + 0.6, 0.55, width + 0.6)),
        goldAccentMat
      );
      trim.position.y = y + thick * 0.45;
      group.add(deck, trim);
    };
    addDeck(34.5, 31.5, 3.6); // 1st Deck
    addDeck(74.5, 18.2, 2.8); // 2nd Deck
    addDeck(156.5, 8.2, 3.2); // Top Deck

    // Cupola & Broadcast Antenna Spire up to 188m
    const cupola = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.8, 3.2, 8.5, 10)), ironMat);
    cupola.position.y = 162.5;
    const spire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 1.0, 22, 8)), darkIronMat);
    spire.position.y = 177.5;
    const topBeacon = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.8, 10, 10)),
      goldAccentMat
    );
    topBeacon.position.y = 188.5;
    group.add(cupola, spire, topBeacon);
    this.beaconLightMeshes.push(topBeacon);

    // Landmark Plaza Plaque
    const plaqueTex = createNeonSignTexture('EIFFEL TOWER PARK', 'CHAMP DE MARS • 188M', '#1f1612', '#fbbf24');
    this.disposableTex.push(plaqueTex);
    const plaqueMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        emissiveMap: plaqueTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.4,
        roughness: 0.42,
      })
    );
    const plaque = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13, 3.0, 0.6)), plaqueMat);
    plaque.position.set(0, 3.5, 52);
    const plaqueBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.6, 1.8, 1.0)), stonePierMat);
    plaqueBase.position.set(0, 1.1, 52);
    group.add(plaque, plaqueBase);

    ctx.worldGroup.add(group);

    // Register upper Eiffel Tower mass as a Spider-Man web-swinging/climbing anchor
    const towerUpperCollider: AABBCollider = {
      id: 'eiffel_upper_shaft',
      minX: cx - 13,
      maxX: cx + 13,
      minY: 32,
      maxY: 186,
      minZ: cz - 13,
      maxZ: cz + 13,
      isBuilding: true,
    };
    ctx.colliders.push(towerUpperCollider);
    ctx.buildings.push({
      id: 'eiffel_tower',
      x: cx,
      z: cz,
      w: 28,
      h: 186,
      d: 28,
      group,
      collider: towerUpperCollider,
      health: 99999,
      maxHealth: 99999,
      destroyed: false,
      collapseProgress: 0,
      tiltX: 0,
      tiltZ: 0,
      shakeTimer: 0,
    });

    ctx.spatialChunks.push({
      id: 'chunk_landmark_eiffel',
      group,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, 85, cz), 155),
      maxDistSq: 2200 * 2200,
    });

    ctx.markers.push({
      id: 'm_eiffel_tower',
      name: 'Eiffel Tower Park',
      district: 'eiffel_park',
      x: cx,
      y: 0.35,
      z: cz + 56,
      kind: 'landmark',
      color: '#fbbf24',
    });
  }

  public update(elapsed: number) {
    // Choreographed Burj Khalifa fountain jets pulsing smoothly
    for (let i = 0; i < this.fountainJets.length; i++) {
      const j = this.fountainJets[i];
      const h = j.baseH * (0.62 + 0.38 * Math.sin(elapsed * 2.1 + j.phase));
      j.mesh.scale.y = h;
      j.mesh.position.y = 0.58 + h * 0.5;
    }
    // Gentle aviation beacon pulse on tower tips
    const pulse = 0.7 + Math.sin(elapsed * 3.8) * 0.45;
    for (let i = 0; i < this.beaconLightMeshes.length; i++) {
      const mat = this.beaconLightMeshes[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.8 + pulse * 1.2;
    }
  }

  public dispose() {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
  }
}
