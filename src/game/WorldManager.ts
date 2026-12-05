import * as THREE from 'three';
import { ProceduralTextureSet, createBillboardTexture, createNeonSignTexture } from './textures';
import { CharacterRig, animateCharacterRig, createCharacterRig } from './models';
import {
  AABBCollider,
  DISTRICT_ZONES,
  DistrictId,
  InteriorId,
  MapMarker,
  ShopType,
} from './types';

export interface BenchSpot {
  x: number;
  z: number;
  yaw: number;
}

export interface TrafficSignal {
  x: number;
  z: number;
  meshNSRed: THREE.Mesh;
  meshNSGreen: THREE.Mesh;
  meshEWRed: THREE.Mesh;
  meshEWGreen: THREE.Mesh;
}

export interface InteriorConfig {
  id: InteriorId;
  name: string;
  origin: THREE.Vector3;
  spawnPos: THREE.Vector3;
  exitDoorPos: THREE.Vector3;
  counterPos: THREE.Vector3;
  counterActionLabel: string;
  shopType?: ShopType;
  returnPos: THREE.Vector3;
  width: number;
  depth: number;
}

export const ROAD_X = [-240, -160, -80, 0, 80, 160];
export const ROAD_Z = [-240, -160, -80, 0, 80, 160, 240];
export const ROAD_WIDTH = 14;
export const WATER_LEVEL = -1.2;

export class WorldManager {
  public readonly worldGroup = new THREE.Group();
  public readonly interiorGroup = new THREE.Group();
  public readonly colliders: AABBCollider[] = [];
  public readonly interiorColliders: Map<InteriorId, AABBCollider[]> = new Map();
  public readonly markers: MapMarker[] = [];
  public readonly benches: BenchSpot[] = [];
  public readonly interiors: Map<InteriorId, InteriorConfig> = new Map();

  // Dynamic materials adjusted by WeatherManager
  public readonly roadMaterial: THREE.MeshStandardMaterial;
  public readonly roadUniforms = { uTime: { value: 0 }, uWetness: { value: 0.25 } };
  public readonly buildingMaterials: THREE.MeshStandardMaterial[] = [];
  public readonly lampBulbMaterial: THREE.MeshStandardMaterial;
  public readonly neonMaterials: THREE.MeshStandardMaterial[] = [];
  public waterMaterial!: THREE.MeshStandardMaterial;
  public waterUniforms = { uTime: { value: 0 } };

  // Stunt Jump Ramps
  public readonly stuntRamps: { id: string; name: string; x: number; z: number; yaw: number; width: number; length: number; height: number }[] = [];

  // Traffic light phase
  public trafficTimer = 0;
  public nsGreen = true;
  private trafficSignals: TrafficSignal[] = [];

  // Waypoint & Mission beacons
  private missionBeacon: THREE.Group;
  private waypointBeacon: THREE.Group;

  // Animated environment elements
  private oceanMesh!: THREE.Mesh;
  private surfWaves: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; phase: number; speed: number; zCenter: number }[] = [];
  private palmWindUniforms = { uTime: { value: 0 } };
  private clubLights: THREE.PointLight[] = [];
  private clubDancers: CharacterRig[] = [];
  private radarDish?: THREE.Group;
  private lighthouseBeam?: THREE.Group;
  private watchtowerBeams: THREE.Group[] = [];
  private windTurbineBlades: THREE.Object3D[] = [];
  private floatingBoats: { group: THREE.Group; baseX: number; baseZ: number; baseYaw: number; phase: number }[] = [];

  private textures: ProceduralTextureSet;
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTex: THREE.Texture[] = [];

  constructor(scene: THREE.Scene, textures: ProceduralTextureSet) {
    this.textures = textures;

    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: textures.roadAsphalt,
      normalMap: textures.roadNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.roadRoughness,
      roughness: 0.84,
      metalness: 0.09,
    });
    this.roadMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uWetness = this.roadUniforms.uWetness;
      shader.uniforms.uTime = this.roadUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRoadWorldPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWetness;
           uniform float uTime;
           varying vec3 vRoadWorldPos;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float puddleNoise = sin(vRoadWorldPos.x * 0.14) * cos(vRoadWorldPos.z * 0.14) + sin((vRoadWorldPos.x + vRoadWorldPos.z) * 0.07) * 0.6;
           float puddleMask = smoothstep(0.35 - uWetness * 0.65, 0.95 - uWetness * 0.55, puddleNoise);
           roughnessFactor = mix(roughnessFactor, 0.06, clamp(puddleMask * uWetness * 1.15, 0.0, 0.92));`
        );
    };
    this.lampBulbMaterial = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    this.disposableMats.push(this.roadMaterial, this.lampBulbMaterial);

    scene.add(this.worldGroup);
    scene.add(this.interiorGroup);
    this.interiorGroup.visible = false;

    this.buildTerrainAndOcean();
    this.buildRoadNetwork();
    this.buildUndergroundParking();
    this.buildAllDistrictBuildings();
    this.buildPinecrestForest();
    this.buildFortSolanaMilitaryBase();
    this.buildSafehouseAndHangar();
    this.buildDunesAndLighthouse();
    this.buildStuntRamps();
    this.buildWorldExpansion();
    this.buildAirportAndPortProps();
    this.buildInstancedCityProps();
    this.buildInteriors();

    this.missionBeacon = this.createBeacon('#f59e0b', 46);
    this.missionBeacon.visible = false;
    this.worldGroup.add(this.missionBeacon);

    this.waypointBeacon = this.createBeacon('#06b6d4', 42);
    this.waypointBeacon.visible = false;
    this.worldGroup.add(this.waypointBeacon);
  }

  private createBeacon(colorHex: string, height: number): THREE.Group {
    const group = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(beamMat, ringMat);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, height * 0.72, 16, 1, true), beamMat);
    beam.position.y = (height * 0.72) / 2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(beam, ring);
    return group;
  }

  public setMissionBeacon(pos: { x: number; y: number; z: number } | null) {
    if (!pos) {
      this.missionBeacon.visible = false;
      return;
    }
    this.missionBeacon.visible = true;
    this.missionBeacon.position.set(pos.x, pos.y, pos.z);
  }

  public setWaypointBeacon(pos: { x: number; z: number } | null) {
    if (!pos) {
      this.waypointBeacon.visible = false;
      return;
    }
    this.waypointBeacon.visible = true;
    this.waypointBeacon.position.set(pos.x, this.groundHeightAt(pos.x, pos.z), pos.z);
  }

  /**
   * Builds a smooth beveled/rounded rectangular prism centered at (0,0,0) with clean
   * world-scaled architectural UVs so buildings and street props never look like raw sharp blocks.
   */
  private createRoundedBoxGeometry(
    w: number,
    h: number,
    d: number,
    radius = 0.55,
    bevel = 0.14,
    uvTileSize = 14
  ): THREE.BufferGeometry {
    const bw = Math.max(0.2, w - bevel * 2);
    const bd = Math.max(0.2, d - bevel * 2);
    const bh = Math.max(0.12, h - bevel * 2);
    const r = Math.min(radius, bw * 0.42, bd * 0.42);
    const hw = bw * 0.5;
    const hd = bd * 0.5;

    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: bh,
      bevelEnabled: bevel > 0.005,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -bh * 0.5, 0);

    // Recompute clean tri-planar architectural UVs so facade windows map crisply without stretching
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    if (pos && norm && uv) {
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const pz = pos.getZ(i);
        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        const nz = Math.abs(norm.getZ(i));
        if (ny > nx && ny > nz) {
          uv.setXY(i, (px + w * 0.5) / uvTileSize, (pz + d * 0.5) / uvTileSize);
        } else if (nx >= nz) {
          uv.setXY(i, (pz + d * 0.5) / uvTileSize, (py + h * 0.5) / uvTileSize);
        } else {
          uv.setXY(i, (px + w * 0.5) / uvTileSize, (py + h * 0.5) / uvTileSize);
        }
      }
      uv.needsUpdate = true;
    }

    this.disposableGeos.push(geo);
    return geo;
  }

  private buildTerrainAndOcean() {
    // Extended island base trimmed cleanly at x = 167 (eliminates coplanar beach Z-fighting / white glare!)
    const grassMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassTurf,
      roughness: 0.94,
      metalness: 0.0,
    });
    const landBase = new THREE.Mesh(new THREE.BoxGeometry(777, 4, 1400), grassMat);
    landBase.position.set(-221.5, -2.02, -100);
    landBase.receiveShadow = true;
    this.worldGroup.add(landBase);

    // Distant western mountain ridge silhouette outside map bounds (smooth organic peaks)
    const hillMat = new THREE.MeshStandardMaterial({
      color: '#1e3f28',
      roughness: 0.94,
      metalness: 0.0,
    });
    for (let i = 0; i < 18; i++) {
      const radius = 78 + (i % 4) * 32;
      const height = 42 + (i % 3) * 24;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hillMat);
      hill.scale.set(1, height / radius, 1.15);
      hill.position.set(-645 - (i % 3) * 28, -4, -680 + i * 76);
      this.worldGroup.add(hill);
    }

    // Single Continuous Contoured Golden Coast Beach (x = 167..258, z = -340..460)
    // Smooth vertex colors from warm dry golden sand -> dark damp swash zone -> underwater seabed.
    // Matte roughness (0.96) + zero overlapping boxes eliminates the white lighting glitch completely!
    const beachWidth = 92;
    const beachLen = 800;
    const beachCenterX = 167 + beachWidth * 0.5; // 213
    const beachCenterZ = 60;
    const beachGeo = new THREE.PlaneGeometry(beachWidth, beachLen, 36, 80);
    beachGeo.rotateX(-Math.PI / 2);

    const bPos = beachGeo.attributes.position;
    const bColors = new Float32Array(bPos.count * 3);
    const drySand = new THREE.Color('#d8c39b');
    const wetSand = new THREE.Color('#9c835a');
    const seaSand = new THREE.Color('#5a5b48');
    const cTmp = new THREE.Color();

    for (let i = 0; i < bPos.count; i++) {
      const lx = bPos.getX(i);
      const lz = bPos.getZ(i);
      const wx = lx + beachCenterX;
      const wz = lz + beachCenterZ;

      // Exact height match with groundHeightAt()
      let wy = -0.015;
      if (wx > 202) {
        wy = Math.max(-4.2, -0.075 * (wx - 202));
      } else {
        // Subtle natural wind-rippled beach berm micro-contour on dry sand
        const berm = Math.sin(wz * 0.035) * 0.045 * Math.sin(THREE.MathUtils.clamp((wx - 167) / 35, 0, 1) * Math.PI);
        wy = -0.015 + berm;
      }
      bPos.setY(i, wy);

      // Smooth natural sand moisture tint across shoreline (swash line around x = 213..220)
      if (wx < 206) {
        cTmp.copy(drySand);
      } else if (wx < 220) {
        const t = (wx - 206) / 14;
        cTmp.copy(drySand).lerp(wetSand, t);
      } else {
        const t = THREE.MathUtils.clamp((wx - 220) / 18, 0, 1);
        cTmp.copy(wetSand).lerp(seaSand, t);
      }
      bColors[i * 3] = cTmp.r;
      bColors[i * 3 + 1] = cTmp.g;
      bColors[i * 3 + 2] = cTmp.b;
    }
    beachGeo.setAttribute('color', new THREE.BufferAttribute(bColors, 3));
    beachGeo.computeVertexNormals();

    const beachMat = new THREE.MeshStandardMaterial({
      map: this.textures.beachSand,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    });
    const beachMesh = new THREE.Mesh(beachGeo, beachMat);
    beachMesh.position.set(beachCenterX, 0, beachCenterZ);
    beachMesh.receiveShadow = true;
    this.worldGroup.add(beachMesh);
    this.disposableGeos.push(beachGeo);

    // Ocean seabed
    const seabed = new THREE.Mesh(
      new THREE.PlaneGeometry(4600, 4600),
      new THREE.MeshStandardMaterial({ color: '#083344', roughness: 0.96, metalness: 0.0 })
    );
    seabed.rotation.x = -Math.PI / 2;
    seabed.position.y = -4.5;
    this.worldGroup.add(seabed);

    // Realistic PBR Pacific Ocean Water — balanced daylight reflectance (no white blowout) + rolling wave swells
    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: '#0d6e8f',
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.24,
      metalness: 0.16,
      transparent: true,
      opacity: 0.9,
    });
    this.waterMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vOceanPos;\nvarying vec3 vWorldOceanPos;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 wPos0 = modelMatrix * vec4(transformed, 1.0);
           float shoreFactor = smoothstep(208.0, 260.0, wPos0.x);
           float wave1 = sin(wPos0.x * 0.095 + uTime * 1.95) * (0.20 + 0.14 * (1.0 - shoreFactor));
           float wave2 = cos(wPos0.z * 0.055 + uTime * 1.25) * 0.14 * shoreFactor;
           float wave3 = sin((wPos0.x * 0.14 - wPos0.z * 0.06) + uTime * 2.3) * 0.08;
           transformed.z += wave1 + wave2 + wave3;
           vOceanPos = transformed;
           vWorldOceanPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vOceanPos;\nvarying vec3 vWorldOceanPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float shallow = 1.0 - smoothstep(214.0, 275.0, vWorldOceanPos.x);
           vec3 turquoise = vec3(0.08, 0.49, 0.56);
           diffuseColor.rgb = mix(diffuseColor.rgb, turquoise, shallow * 0.65);
           float swell = sin(vWorldOceanPos.x * 0.095 + uTime * 1.95) * 0.22 + sin((vWorldOceanPos.x * 0.14 - vWorldOceanPos.z * 0.06) + uTime * 2.3) * 0.08;
           float crest = smoothstep(0.19, 0.34, swell);
           float shoreLineFoam = smoothstep(223.0, 215.5, vWorldOceanPos.x) * (0.45 + 0.35 * sin(vWorldOceanPos.z * 0.18 + uTime * 2.4));
           float foamAmt = clamp(crest * 0.22 + shoreLineFoam * 0.45, 0.0, 0.55);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.90, 0.92), foamAmt);`
        );
    };

    const waterGeo = new THREE.PlaneGeometry(4400, 4400, 110, 110);
    this.oceanMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(360, WATER_LEVEL, -60);
    this.oceanMesh.receiveShadow = true;
    this.worldGroup.add(this.oceanMesh);

    // Real Rolling Shoreline Surf Waves (6 elongated curved foam wave ridges washing smoothly up the beach)
    const surfGeo = new THREE.CylinderGeometry(0.45, 0.95, 580, 10, 28, true, 0, Math.PI);
    surfGeo.rotateX(Math.PI / 2);
    // Add organic coastal sinuosity along the wave line
    const sPos = surfGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const sz = sPos.getZ(i);
      sPos.setX(i, sPos.getX(i) + Math.sin(sz * 0.025) * 2.6 + Math.cos(sz * 0.06) * 1.1);
    }
    surfGeo.computeVertexNormals();
    this.disposableGeos.push(surfGeo);

    for (let w = 0; w < 5; w++) {
      const surfMat = new THREE.MeshStandardMaterial({
        color: '#e6f2f5',
        roughness: 0.72,
        metalness: 0.0,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      this.disposableMats.push(surfMat);
      const surfMesh = new THREE.Mesh(surfGeo, surfMat);
      surfMesh.scale.set(2.4, 0.42, 1);
      surfMesh.position.set(224, WATER_LEVEL + 0.06, 20);
      this.worldGroup.add(surfMesh);
      this.surfWaves.push({
        mesh: surfMesh,
        mat: surfMat,
        phase: w / 5,
        speed: 0.145,
        zCenter: 20,
      });
    }

    // Coastal Lifeguard Watchtower (rounded cedar cabin on angled pilings) + Surfboards on Golden Coast Beach
    const towerGroup = new THREE.Group();
    const cedarMat = new THREE.MeshStandardMaterial({ color: '#b8895a', roughness: 0.84 });
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 });
    const redRescueMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45 });
    this.disposableMats.push(cedarMat, whiteTrimMat, redRescueMat);

    for (const [px, pz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.6, 8), cedarMat);
      piling.position.set(px, 1.75, pz);
      piling.castShadow = true;
      towerGroup.add(piling);
    }
    const deck = new THREE.Mesh(this.createRoundedBoxGeometry(4.6, 0.28, 4.6, 0.35, 0.06), cedarMat);
    deck.position.y = 3.55;
    deck.castShadow = true;
    const cabin = new THREE.Mesh(this.createRoundedBoxGeometry(3.2, 2.5, 3.2, 0.35, 0.08), whiteTrimMat);
    cabin.position.y = 4.9;
    cabin.castShadow = true;
    const roof = new THREE.Mesh(this.createRoundedBoxGeometry(4.0, 0.32, 4.0, 0.4, 0.08), redRescueMat);
    roof.position.y = 6.3;
    const rescueRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 16), redRescueMat);
    rescueRing.position.set(1.66, 4.7, 0);
    rescueRing.rotation.y = Math.PI / 2;
    towerGroup.add(deck, cabin, roof, rescueRing);
    towerGroup.position.set(194, -0.02, -4);
    this.worldGroup.add(towerGroup);

    // Planted Coastal Surfboards beside the Lifeguard Tower
    const boardColors = ['#0284c7', '#e11d48', '#eab308', '#0d9488'];
    for (let sb = 0; sb < 4; sb++) {
      const bMat = new THREE.MeshStandardMaterial({ color: boardColors[sb], roughness: 0.32, metalness: 0.1 });
      this.disposableMats.push(bMat);
      const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.55, 6, 10), bMat);
      board.scale.set(0.26, 1, 1.0);
      board.position.set(197.5, 0.85, -10 - sb * 1.15);
      board.rotation.set(0.12, 0.35 + sb * 0.15, -0.14);
      board.castShadow = true;
      this.worldGroup.add(board);
    }

    this.disposableMats.push(grassMat, hillMat, beachMat, this.waterMaterial);
  }

  private buildRoadNetwork() {
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkTile,
      normalMap: this.textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.85,
      metalness: 0.03,
    });
    const crosswalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadCrosswalk,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const intersectionMat = new THREE.MeshStandardMaterial({
      color: '#25272d',
      roughness: 0.82,
      metalness: 0.08,
    });
    this.disposableMats.push(sidewalkMat, crosswalkMat, intersectionMat);

    // North-South roads
    for (const rx of ROAD_X) {
      const length = 500;
      const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, length);
      const uv = roadGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setY(i, uv.getY(i) * (length / 18));
      }
      const road = new THREE.Mesh(roadGeo, this.roadMaterial);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.02, 0);
      road.receiveShadow = true;
      this.worldGroup.add(road);

      // Sidewalks flanking NS road
      const swL = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, length), sidewalkMat);
      swL.position.set(rx - ROAD_WIDTH / 2 - 1.75, 0.06, 0);
      swL.receiveShadow = true;
      const swR = swL.clone();
      swR.position.x = rx + ROAD_WIDTH / 2 + 1.75;
      this.worldGroup.add(swL, swR);
    }

    // East-West roads
    for (const rz of ROAD_Z) {
      const length = 420;
      const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, length);
      const uv = roadGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setY(i, uv.getY(i) * (length / 18));
      }
      const road = new THREE.Mesh(roadGeo, this.roadMaterial);
      road.rotation.x = -Math.PI / 2;
      road.rotation.z = Math.PI / 2;
      road.position.set(-40, 0.025, rz);
      road.receiveShadow = true;
      this.worldGroup.add(road);
    }

    // Intersections, crosswalks, and working traffic signals
    const poleMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.4, metalness: 0.75 });
    this.disposableMats.push(poleMat);

    for (const rx of ROAD_X) {
      for (const rz of ROAD_Z) {
        const box = new THREE.Mesh(
          new THREE.PlaneGeometry(ROAD_WIDTH + 0.4, ROAD_WIDTH + 0.4),
          intersectionMat
        );
        box.rotation.x = -Math.PI / 2;
        box.position.set(rx, 0.032, rz);
        box.receiveShadow = true;
        this.worldGroup.add(box);

        // Crosswalks on central intersections
        if (Math.abs(rx) <= 160 && Math.abs(rz) <= 160) {
          const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH - 1.5, 3.2), crosswalkMat);
          cw1.rotation.x = -Math.PI / 2;
          cw1.position.set(rx, 0.04, rz + ROAD_WIDTH / 2 + 1.8);
          const cw2 = cw1.clone();
          cw2.position.z = rz - ROAD_WIDTH / 2 - 1.8;
          this.worldGroup.add(cw1, cw2);
        }

        // Traffic signals at major downtown/midtown intersections
        if (Math.abs(rx) <= 80 && Math.abs(rz) <= 80) {
          const sigGroup = new THREE.Group();
          sigGroup.position.set(rx + ROAD_WIDTH / 2 + 1.3, 0, rz + ROAD_WIDTH / 2 + 1.3);

          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8), poleMat);
          pole.position.y = 2.7;
          const arm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 0.14), poleMat);
          arm.position.set(-1.6, 5.1, 0);
          const housing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.45), poleMat);
          housing.position.set(-2.6, 4.7, 0);

          const nsRedMat = new THREE.MeshStandardMaterial({ color: '#450a0a', emissive: '#ef4444', emissiveIntensity: 0 });
          const nsGreenMat = new THREE.MeshStandardMaterial({ color: '#052e16', emissive: '#22c55e', emissiveIntensity: 1.5 });
          const ewRedMat = new THREE.MeshStandardMaterial({ color: '#450a0a', emissive: '#ef4444', emissiveIntensity: 1.5 });
          const ewGreenMat = new THREE.MeshStandardMaterial({ color: '#052e16', emissive: '#22c55e', emissiveIntensity: 0 });

          const lampGeo = new THREE.SphereGeometry(0.14, 8, 8);
          const meshNSRed = new THREE.Mesh(lampGeo, nsRedMat);
          meshNSRed.position.set(-2.6, 4.96, 0.22);
          const meshNSGreen = new THREE.Mesh(lampGeo, nsGreenMat);
          meshNSGreen.position.set(-2.6, 4.46, 0.22);
          const meshEWRed = new THREE.Mesh(lampGeo, ewRedMat);
          meshEWRed.position.set(-2.36, 4.96, 0);
          const meshEWGreen = new THREE.Mesh(lampGeo, ewGreenMat);
          meshEWGreen.position.set(-2.36, 4.46, 0);

          sigGroup.add(pole, arm, housing, meshNSRed, meshNSGreen, meshEWRed, meshEWGreen);
          this.worldGroup.add(sigGroup);
          this.trafficSignals.push({
            x: rx,
            z: rz,
            meshNSRed,
            meshNSGreen,
            meshEWRed,
            meshEWGreen,
          });
        }
      }
    }

    // Coastal Boardwalk along Golden Coast Beach (x = 171)
    const woodMat = new THREE.MeshStandardMaterial({ color: '#926743', roughness: 0.85 });
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.28, 420), woodMat);
    boardwalk.position.set(171.5, 0.12, 0);
    boardwalk.receiveShadow = true;
    this.worldGroup.add(boardwalk);
    this.disposableMats.push(woodMat);
  }

  private buildUndergroundParking() {
    // Accessible Sub-Level Parking Garage centered at x = -56, z = -56 (entrance ramp from z = -26 down to z = -44)
    const concreteMat = new THREE.MeshStandardMaterial({
      map: this.textures.parkingConcrete,
      roughness: 0.85,
      metalness: 0.05,
    });
    const wallMat = new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 0.8 });
    const lightStripMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#e0f2fe',
      emissiveIntensity: 1.4,
    });
    this.disposableMats.push(concreteMat, wallMat, lightStripMat);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.5, 36), concreteMat);
    floor.position.set(-56, -4.05, -58);
    floor.receiveShadow = true;
    this.worldGroup.add(floor);

    // Ceiling / Plaza deck above parking (leaves ramp opening at z = -40..-24)
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(42, 0.6, 36), wallMat);
    ceiling.position.set(-56, 0.25, -58);
    ceiling.receiveShadow = true;
    this.worldGroup.add(ceiling);

    // Ramp descending from z = -26 (y=0) to z = -40 (y=-3.8)
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 15.5), concreteMat);
    ramp.position.set(-56, -1.9, -33);
    ramp.rotation.x = Math.atan2(3.8, 14);
    ramp.receiveShadow = true;
    this.worldGroup.add(ramp);

    // Pillars & overhead fluorescent strips
    for (let px = -70; px <= -42; px += 14) {
      for (let pz = -70; pz <= -46; pz += 12) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.1, 1.1), wallMat);
        pillar.position.set(px, -1.9, pz);
        this.worldGroup.add(pillar);
        this.colliders.push({
          id: `pg_pillar_${px}_${pz}`,
          minX: px - 0.65,
          maxX: px + 0.65,
          minY: -4.2,
          maxY: 0.2,
          minZ: pz - 0.65,
          maxZ: pz + 0.65,
        });
      }
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 28), lightStripMat);
      strip.position.set(px + 6, -0.15, -58);
      this.worldGroup.add(strip);
    }

    // Underground Parking entrance architectural sign
    this.addNeonSign('SUB-LEVEL PARKING', '24H PUBLIC GARAGE', -56, 4.2, -25, 0, '#272a30', '#d1d5db', 7.5, 2.2);

    this.markers.push({
      id: 'marker_parking',
      name: 'Central Underground Parking',
      district: 'underground_parking',
      x: -56,
      y: -3.8,
      z: -56,
      kind: 'parking',
      color: '#a1a1aa',
    });
  }

  private addBuilding(opts: {
    id: string;
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    style: 'downtown' | 'artDeco' | 'residential' | 'industrial' | 'civic' | 'villa';
    tintHex?: string;
    roofType?: 'flat_hvac' | 'spire' | 'pitched' | 'artdeco_crown' | 'canopy';
    accentColor?: string;
  }) {
    const facade = this.textures.facades[opts.style];
    const mat = new THREE.MeshStandardMaterial({
      map: facade.map,
      emissiveMap: facade.emissive,
      normalMap: facade.normal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: facade.roughness,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.04,
      color: opts.tintHex ? new THREE.Color(opts.tintHex) : new THREE.Color('#ffffff'),
      roughness: opts.style === 'downtown' ? 0.55 : opts.style === 'industrial' ? 0.82 : 0.78,
      metalness: opts.style === 'downtown' ? 0.62 : opts.style === 'industrial' ? 0.42 : 0.12,
    });
    this.buildingMaterials.push(mat);
    this.disposableMats.push(mat);

    const group = new THREE.Group();
    group.position.set(opts.x, 0, opts.z);

    // 1. Rounded Base plinth / ground floor lobby trim
    const trimMat = new THREE.MeshStandardMaterial({
      color: opts.accentColor || '#27272a',
      roughness: 0.48,
      metalness: 0.3,
    });
    const cornerRadius = Math.min(1.6, Math.min(opts.w, opts.d) * 0.11);
    const base = new THREE.Mesh(
      this.createRoundedBoxGeometry(opts.w + 0.65, 3.2, opts.d + 0.65, cornerRadius + 0.2, 0.14),
      trimMat
    );
    base.position.y = 1.6;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // 2. Main tower body with smooth rounded architectural corners & chamfered edges
    const body = new THREE.Mesh(
      this.createRoundedBoxGeometry(opts.w, opts.h, opts.d, cornerRadius, 0.16, 16),
      mat
    );
    body.position.y = opts.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 3. Rounded Architectural roof & parapet detail
    const roofParapet = new THREE.Mesh(
      this.createRoundedBoxGeometry(opts.w + 0.55, 0.85, opts.d + 0.55, cornerRadius + 0.18, 0.12),
      trimMat
    );
    roofParapet.position.y = opts.h + 0.42;
    group.add(roofParapet);

    if (opts.roofType === 'spire') {
      const crown = new THREE.Mesh(
        this.createRoundedBoxGeometry(opts.w * 0.62, opts.h * 0.16, opts.d * 0.62, cornerRadius * 0.8, 0.14),
        trimMat
      );
      crown.position.y = opts.h + opts.h * 0.08;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.55, 11, 10), trimMat);
      spire.position.y = opts.h + opts.h * 0.16 + 5.5;
      group.add(crown, spire);
    } else if (opts.roofType === 'artdeco_crown') {
      const step1 = new THREE.Mesh(
        this.createRoundedBoxGeometry(opts.w * 0.74, 2.8, opts.d * 0.74, cornerRadius * 0.9, 0.14),
        trimMat
      );
      step1.position.y = opts.h + 1.4;
      const step2 = new THREE.Mesh(
        this.createRoundedBoxGeometry(opts.w * 0.46, 1.8, opts.d * 0.46, cornerRadius * 0.7, 0.12),
        trimMat
      );
      step2.position.y = opts.h + 3.6;
      const corniceMat = new THREE.MeshStandardMaterial({
        color: '#d4d4d8',
        roughness: 0.52,
        metalness: 0.25,
      });
      this.disposableMats.push(corniceMat);
      const cornice = new THREE.Mesh(
        this.createRoundedBoxGeometry(opts.w + 0.8, 0.48, opts.d + 0.8, cornerRadius + 0.25, 0.1),
        corniceMat
      );
      cornice.position.y = opts.h + 0.65;
      group.add(step1, step2, cornice);
    } else if (opts.roofType === 'pitched') {
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.74, 4.0, 8),
        new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.78 })
      );
      roof.position.y = opts.h + 2.0;
      group.add(roof);
    } else {
      const hvac = new THREE.Mesh(
        this.createRoundedBoxGeometry(opts.w * 0.35, 1.8, opts.d * 0.32, 0.35, 0.1),
        trimMat
      );
      hvac.position.set(opts.w * 0.15, opts.h + 1.2, -opts.d * 0.1);
      group.add(hvac);
    }

    this.worldGroup.add(group);
    this.colliders.push({
      id: opts.id,
      minX: opts.x - opts.w / 2 - 0.35,
      maxX: opts.x + opts.w / 2 + 0.35,
      minY: 0,
      maxY: opts.h + 2,
      minZ: opts.z - opts.d / 2 - 0.35,
      maxZ: opts.z + opts.d / 2 + 0.35,
      isBuilding: true,
    });
  }

  private addNeonSign(
    title: string,
    subtitle: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    bgHex: string,
    accentHex: string,
    w = 8.5,
    h = 2.6
  ) {
    const tex = createNeonSignTexture(title, subtitle, bgHex, accentHex);
    this.disposableTex.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#fff7e6'),
      emissiveIntensity: 0.0,
      roughness: 0.62,
      metalness: 0.15,
    });
    this.neonMaterials.push(mat);
    this.disposableMats.push(mat);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.35), mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    sign.castShadow = true;
    sign.receiveShadow = true;
    this.worldGroup.add(sign);
  }

  private addDoorGlow(x: number, z: number, _colorHex: string) {
    // Subtle real-world brushed-brass entrance threshold ring instead of glowing neon circles
    const mat = new THREE.MeshStandardMaterial({
      color: '#c8a96e',
      emissive: '#8f7240',
      emissiveIntensity: 0.08,
      roughness: 0.48,
      metalness: 0.45,
      transparent: true,
      opacity: 0.32,
    });
    this.disposableMats.push(mat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.32, 28), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.14, z);
    this.worldGroup.add(ring);
  }

  private buildAllDistrictBuildings() {
    // 1. DOWNTOWN FINANCIAL DISTRICT + SOLANA NATIONAL BANK
    this.addBuilding({ id: 'bank_hq', x: 24, z: -26, w: 28, h: 24, d: 24, style: 'civic', tintHex: '#e6e2da', roofType: 'artdeco_crown', accentColor: '#9a8458' });
    this.addNeonSign('SOLANA NATIONAL BANK', 'VAULT & ACCOUNTS', 24, 6.2, -13.6, 0, '#1f2937', '#d4b472', 11, 2.8);
    this.addDoorGlow(24, -12, '#c8a96e');
    this.markers.push({ id: 'm_bank', name: 'Solana National Bank', district: 'bank_plaza', x: 24, y: 0, z: -12, kind: 'bank', interiorId: 'bank', shopType: 'bank', color: '#eab308' });

    // Downtown Skyscrapers (authentic steel, stone & architectural tinted glass)
    this.addBuilding({ id: 'dt_tower_1', x: -34, z: 26, w: 26, h: 66, d: 24, style: 'downtown', tintHex: '#cbd5df', roofType: 'spire', accentColor: '#52606d' });
    this.addBuilding({ id: 'dt_tower_2', x: 34, z: 28, w: 24, h: 54, d: 22, style: 'downtown', tintHex: '#d4d0c8', roofType: 'spire', accentColor: '#5c6670' });
    this.addBuilding({ id: 'dt_tower_3', x: -36, z: -124, w: 24, h: 48, d: 22, style: 'downtown', tintHex: '#bfc8d2', roofType: 'flat_hvac', accentColor: '#4b5563' });
    this.addBuilding({ id: 'dt_tower_4', x: 38, z: -60, w: 22, h: 44, d: 22, style: 'downtown', tintHex: '#dad7d0', roofType: 'spire', accentColor: '#7a6c58' });

    // 2. OCEANFRONT HOTEL STRIP & BISTRO ROW (East Side facing Beach — warm California limestone & sandstone)
    this.addBuilding({ id: 'hotel_grand', x: 120, z: -42, w: 28, h: 42, d: 28, style: 'artDeco', tintHex: '#ede5d8', roofType: 'artdeco_crown', accentColor: '#9a876f' });
    this.addNeonSign('GRAND PALM HOTEL', 'OCEANFRONT RESORT', 105.5, 8, -42, -Math.PI / 2, '#272420', '#d6be96', 11, 2.8);

    this.addBuilding({ id: 'bistro_main', x: 118, z: 24, w: 26, h: 12, d: 22, style: 'artDeco', tintHex: '#eae0d0', roofType: 'artdeco_crown', accentColor: '#9c6244' });
    this.addNeonSign('OCEANFRONT BISTRO', 'FRESH COASTAL DINING', 104.5, 5.2, 24, -Math.PI / 2, '#2b241f', '#dfb88d', 10, 2.5);
    this.addDoorGlow(102, 24, '#c8a96e');
    this.markers.push({ id: 'm_bistro', name: 'Oceanfront Bistro', district: 'bistro_row', x: 102, y: 0, z: 24, kind: 'restaurant', interiorId: 'restaurant', shopType: 'restaurant', color: '#f97316' });

    // 3. CLUB MIRAGE NIGHTCLUB (Sleek modern dark stone architectural facade)
    this.addBuilding({ id: 'club_mirage', x: 120, z: 118, w: 30, h: 18, d: 26, style: 'downtown', tintHex: '#373b42', roofType: 'artdeco_crown', accentColor: '#6b7280' });
    this.addNeonSign('CLUB MIRAGE', 'LOUNGE & NIGHTLIFE', 104.5, 6.8, 118, -Math.PI / 2, '#1c1d21', '#d4b886', 12, 3.0);
    this.addDoorGlow(102, 118, '#c8a96e');
    this.markers.push({ id: 'm_nightclub', name: 'Club Mirage VIP Nightclub', district: 'nightclub', x: 102, y: 0, z: 118, kind: 'nightclub', interiorId: 'nightclub', shopType: 'nightclub', color: '#a855f7' });

    // A. Solana Cuts & Ink (Barber & Style Parlor — Oceanfront Strip)
    this.addBuilding({ id: 'shop_barber', x: 118, z: -12, w: 18, h: 10, d: 16, style: 'artDeco', tintHex: '#e6dfd5', roofType: 'artdeco_crown', accentColor: '#6b5c4f' });
    this.addNeonSign('SOLANA CUTS & INK', 'BARBER • SHADES • STYLE', 108.5, 5.2, -12, -Math.PI / 2, '#242220', '#d6c2a1', 9.5, 2.4);
    this.addDoorGlow(106, -12, '#c8a96e');
    this.markers.push({ id: 'm_barber', name: 'Solana Cuts & Ink Barber', district: 'hotel_strip', x: 106, y: 0, z: -12, kind: 'barber', interiorId: 'barber', shopType: 'barber', color: '#ec4899' });

    // B. Vice Beach Coffee & Juice Bar (Golden Coast Boardwalk)
    this.addBuilding({ id: 'shop_coffee', x: 150, z: 22, w: 14, h: 7.5, d: 14, style: 'villa', tintHex: '#ebe3d5', roofType: 'artdeco_crown', accentColor: '#5c6b57' });
    this.addNeonSign('COASTAL COFFEE CO.', 'COLD BREW & SMOOTHIES', 142.5, 4.8, 22, -Math.PI / 2, '#253028', '#d9cbb3', 9, 2.2);
    this.addDoorGlow(140, 22, '#c8a96e');
    this.markers.push({ id: 'm_coffee', name: 'Vice Beach Coffee & Juice', district: 'bistro_row', x: 140, y: 0, z: 22, kind: 'coffee', interiorId: 'coffee', shopType: 'coffee', color: '#14b8a6' });

    // C. Aurelia Luxury Jewelers (Downtown Financial Strip)
    this.addNeonSign('AURELIA JEWELERS', 'WATCHES & FINE GOLD', 38, 6.2, -48.5, 0, '#1e1d1b', '#d4b472', 10.5, 2.5);
    this.addDoorGlow(38, -46, '#c8a96e');
    this.markers.push({ id: 'm_jewelry', name: 'Aurelia Luxury Jewelers', district: 'downtown', x: 38, y: 0, z: -46, kind: 'jewelry', interiorId: 'jewelry', shopType: 'jewelry', color: '#eab308' });

    // D. Iron Coast Beachfront Gym (North Oceanfront)
    this.addBuilding({ id: 'shop_gym', x: 144, z: -86, w: 20, h: 9.5, d: 18, style: 'civic', tintHex: '#dbd8d1', roofType: 'artdeco_crown', accentColor: '#7c4a36' });
    this.addNeonSign('IRON COAST GYM', 'ATHLETIC TRAINING CLUB', 154.5, 5.4, -86, Math.PI / 2, '#262626', '#d99a6c', 10, 2.4);
    this.addDoorGlow(158, -86, '#c8a96e');
    this.markers.push({ id: 'm_gym', name: 'Iron Coast Beachfront Gym', district: 'hotel_strip', x: 158, y: 0, z: -86, kind: 'gym', interiorId: 'gym', shopType: 'gym', color: '#f97316' });

    // E. Solana Realty & Luxury Properties (Downtown Tower 1 Lobby)
    this.addNeonSign('SOLANA REALTY', 'ESTATES & PENTHOUSES', -34, 6.2, 13.5, Math.PI, '#1d2b28', '#c8d6c9', 11, 2.6);
    this.addDoorGlow(-34, 12, '#c8a96e');
    this.markers.push({ id: 'm_realty', name: 'Solana Realty Brokerage', district: 'downtown', x: -34, y: 0, z: 12, kind: 'realty', interiorId: 'realty', shopType: 'realty', color: '#10b981' });

    // Realistic Southern California Print Billboards overlooking main boulevards
    const billboards = [
      { title: 'SOLANA COAST FM', sub: 'CLASSIC ROCK & COASTAL DRIVE · PRESS B', x: 52, y: 18, z: -2, ry: -Math.PI / 2, top: '#243447', bot: '#1b2633', acc: '#d4b472' },
      { title: 'HYPERION V10 GT', sub: 'SOLANA MOTORS SHOWROOM · BAYSIDE', x: -4, y: 17, z: -98, ry: 0, top: '#2b2d30', bot: '#18191c', acc: '#d4a359' },
      { title: 'PALOMA BLUFF ESTATES', sub: 'OCEANVIEW VILLAS · SOLANA REALTY', x: 96, y: 16, z: 88, ry: Math.PI, top: '#3d4a44', bot: '#25302b', acc: '#e0d3bc' },
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 0.55, metalness: 0.5 });
    this.disposableMats.push(poleMat);
    for (const bb of billboards) {
      const bTex = createBillboardTexture(bb.title, bb.sub, bb.top, bb.bot, bb.acc);
      this.disposableTex.push(bTex);
      const bMat = new THREE.MeshStandardMaterial({
        map: bTex,
        emissiveMap: bTex,
        emissive: new THREE.Color('#fff7e6'),
        emissiveIntensity: 0.0,
        roughness: 0.72,
        metalness: 0.05,
      });
      this.neonMaterials.push(bMat);
      this.disposableMats.push(bMat);
      const board = new THREE.Mesh(new THREE.BoxGeometry(16, 7.5, 0.5), bMat);
      board.position.set(bb.x, bb.y, bb.z);
      board.rotation.y = bb.ry;
      board.castShadow = true;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, bb.y - 3, 8), poleMat);
      post.position.set(bb.x, (bb.y - 3) / 2, bb.z);
      this.worldGroup.add(board, post);
    }

    // 4. BAYSIDE SHOPPING MALL (Clothing, Dealership, Electronics, Armory)
    this.addBuilding({ id: 'mall_clothing', x: -38, z: -120, w: 24, h: 14, d: 22, style: 'artDeco', tintHex: '#e8e4dc', roofType: 'artdeco_crown', accentColor: '#7a5c58' });
    this.addNeonSign('VELA THREADS', 'APPAREL & FOOTWEAR', -38, 5.8, -108.5, 0, '#292524', '#e2d5c3', 9.5, 2.4);
    this.addDoorGlow(-38, -106, '#c8a96e');
    this.markers.push({ id: 'm_clothing', name: 'Vela Threads Clothing', district: 'mall', x: -38, y: 0, z: -106, kind: 'clothing', interiorId: 'clothing', shopType: 'clothing', color: '#f43f5e' });

    this.addBuilding({ id: 'mall_dealer', x: 32, z: -124, w: 30, h: 13, d: 24, style: 'downtown', tintHex: '#d5dae0', roofType: 'artdeco_crown', accentColor: '#6b7280' });
    this.addNeonSign('SOLANA MOTORS', 'LUXURY & PERFORMANCE AUTO', 32, 6.0, -111.5, 0, '#1e2229', '#d4b472', 11, 2.6);
    this.addDoorGlow(32, -109, '#c8a96e');
    this.markers.push({ id: 'm_dealer', name: 'Solana Motors Dealership', district: 'mall', x: 32, y: 0, z: -109, kind: 'dealership', shopType: 'dealership', color: '#f59e0b' });

    this.addBuilding({ id: 'mall_electronics', x: -38, z: -195, w: 26, h: 13, d: 22, style: 'downtown', tintHex: '#cfd4da', roofType: 'artdeco_crown', accentColor: '#4b5563' });
    this.addNeonSign('CIRCUIT BAY', 'ELECTRONICS & MOBILE', -38, 5.8, -183.5, 0, '#1f2937', '#b8c7d9', 10, 2.5);
    this.addDoorGlow(-38, -181, '#c8a96e');
    this.markers.push({ id: 'm_electronics', name: 'Circuit Bay Electronics', district: 'mall', x: -38, y: 0, z: -181, kind: 'electronics', shopType: 'electronics', color: '#3b82f6' });

    this.addBuilding({ id: 'mall_armory', x: 32, z: -195, w: 24, h: 12, d: 22, style: 'industrial', tintHex: '#4b4b50', roofType: 'flat_hvac', accentColor: '#7f3b3b' });
    this.addNeonSign('IRONWORKS ARMORY', 'SPORTING & TACTICAL GEAR', 32, 5.5, -183.5, 0, '#27272a', '#d6a49a', 10, 2.5);
    this.addDoorGlow(32, -181, '#c8a96e');
    this.markers.push({ id: 'm_armory', name: 'Ironworks Armory', district: 'mall', x: 32, y: 0, z: -181, kind: 'armory', shopType: 'armory', color: '#ef4444' });

    // 5. PALOMA LUXURY VILLA DISTRICT (North-East)
    const villaCoords = [
      { x: 112, z: -124 },
      { x: 112, z: -196 },
      { x: 136, z: -196 },
    ];
    const poolMat = new THREE.MeshStandardMaterial({ color: '#2b7a94', roughness: 0.16, metalness: 0.12 });
    this.disposableMats.push(poolMat);
    villaCoords.forEach((vc, idx) => {
      this.addBuilding({ id: `villa_${idx}`, x: vc.x, z: vc.z, w: 18, h: 9.5, d: 16, style: 'villa', roofType: 'pitched', accentColor: '#c4ae91' });
      const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 5), poolMat);
      pool.position.set(vc.x, 0.12, vc.z + 12);
      this.worldGroup.add(pool);
    });

    // 6. VISTA RESIDENTIAL & PLAYER APARTMENT (West)
    this.addBuilding({ id: 'player_apt', x: -120, z: -34, w: 26, h: 28, d: 24, style: 'residential', tintHex: '#dfdbd4', roofType: 'flat_hvac', accentColor: '#6b7280' });
    this.addNeonSign('VISTA RESIDENCES', 'APARTMENTS & LEASING', -120, 5.5, -21.5, 0, '#262b33', '#d4d8df', 10, 2.5);
    this.addDoorGlow(-120, -19, '#c8a96e');
    this.markers.push({ id: 'm_apartment', name: 'Vista Player Apartment', district: 'residential', x: -120, y: 0, z: -19, kind: 'apartment', interiorId: 'apartment', color: '#38bdf8' });

    this.addBuilding({ id: 'res_block_2', x: -120, z: 32, w: 26, h: 24, d: 22, style: 'residential', tintHex: '#d4cfc7', roofType: 'flat_hvac' });
    this.addBuilding({ id: 'res_block_3', x: -200, z: -34, w: 24, h: 22, d: 22, style: 'residential', tintHex: '#dedbd5', roofType: 'flat_hvac' });

    // 7. PALM SUBURBS (North-West — natural California stucco tones)
    const suburbHouses = [
      { x: -122, z: -126, tint: '#ebe3d3' },
      { x: -196, z: -126, tint: '#dfe3e6' },
      { x: -122, z: -198, tint: '#e6ddd4' },
      { x: -196, z: -198, tint: '#dde2db' },
    ];
    suburbHouses.forEach((h, i) => {
      this.addBuilding({ id: `suburb_${i}`, x: h.x, z: h.z, w: 15, h: 7.5, d: 14, style: 'villa', tintHex: h.tint, roofType: 'pitched' });
    });

    // 8. POLICE HEADQUARTERS (SBPD HQ)
    this.addBuilding({ id: 'sbpd_hq', x: -116, z: 118, w: 30, h: 18, d: 24, style: 'civic', tintHex: '#cfd4da', roofType: 'flat_hvac', accentColor: '#364f6b' });
    this.addNeonSign('SBPD HEADQUARTERS', 'SOLANA BAY POLICE DEPT', -116, 6.2, 105.5, 0, '#1e2b3c', '#c8d6e5', 11, 2.7);
    this.addDoorGlow(-116, 103, '#c8a96e');
    this.markers.push({ id: 'm_police', name: 'SBPD Headquarters', district: 'police_hq', x: -116, y: 0, z: 103, kind: 'police', interiorId: 'police', color: '#3b82f6' });

    // 9. SOLANA GENERAL HOSPITAL
    this.addBuilding({ id: 'hospital_hq', x: 26, z: 118, w: 34, h: 24, d: 26, style: 'civic', tintHex: '#e9ecef', roofType: 'flat_hvac', accentColor: '#9e3f3f' });
    this.addNeonSign('SOLANA GENERAL', '24H MEDICAL CENTER', 26, 6.6, 104.5, 0, '#27292e', '#e2b4b4', 11.5, 2.8);
    this.addDoorGlow(26, 102, '#c8a96e');
    this.markers.push({ id: 'm_hospital', name: 'Solana General Hospital', district: 'hospital', x: 26, y: 0, z: 102, kind: 'hospital', interiorId: 'hospital', color: '#ef4444' });

    // 10. GAS STATION & BAY MART CONVENIENCE STORE
    this.addBuilding({ id: 'bay_mart', x: -198, z: 34, w: 22, h: 8.5, d: 18, style: 'civic', tintHex: '#e6e0d2', roofType: 'flat_hvac', accentColor: '#3a6647' });
    this.addNeonSign('BAY MART & FUEL', '24H MARKET & GAS', -198, 5.2, 24.5, 0, '#1e3528', '#c8dfc8', 10, 2.4);
    this.addDoorGlow(-198, 22, '#c8a96e');
    // Fuel Canopy & Pumps
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#c49b39', roughness: 0.55, metalness: 0.25 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(18, 0.8, 9), canopyMat);
    canopy.position.set(-198, 5.2, 12);
    this.worldGroup.add(canopy);
    for (const px of [-204, -192]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 0.6), new THREE.MeshStandardMaterial({ color: '#3f3f46' }));
      col.position.set(px, 2.6, 12);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.8), new THREE.MeshStandardMaterial({ color: '#992d2d' }));
      pump.position.set(px + 2.5, 0.95, 12);
      this.worldGroup.add(col, pump);
    }
    this.markers.push({ id: 'm_convenience', name: 'Bay Mart & Gas Station', district: 'gas_station', x: -198, y: 0, z: 22, kind: 'convenience', interiorId: 'convenience', shopType: 'convenience', color: '#22c55e' });

    // 11. INDUSTRIAL AREA & APEX CUSTOMS REPAIR GARAGE
    this.addBuilding({ id: 'apex_garage', x: -196, z: 120, w: 28, h: 11, d: 24, style: 'industrial', tintHex: '#525257', roofType: 'flat_hvac', accentColor: '#9a5a36' });
    this.addNeonSign('APEX CUSTOMS', 'AUTO BODY • PAINT • TUNING', -196, 6.0, 107.5, 0, '#272523', '#dfb38c', 11, 2.6);
    this.addDoorGlow(-196, 104, '#c8a96e');
    this.markers.push({ id: 'm_garage', name: 'Apex Customs Garage', district: 'industrial', x: -196, y: 0, z: 104, kind: 'garage', interiorId: 'garage', shopType: 'garage', color: '#f97316' });

    this.addBuilding({ id: 'ind_warehouse_1', x: -196, z: 196, w: 32, h: 14, d: 24, style: 'industrial', tintHex: '#63686e', roofType: 'flat_hvac' });
    this.addBuilding({ id: 'ind_warehouse_2', x: -124, z: 196, w: 28, h: 13, d: 24, style: 'industrial', tintHex: '#4f545c', roofType: 'flat_hvac' });

    // Street ATMs scattered across key districts
    const atmSpots = [
      { id: 'atm_downtown', name: 'Downtown ATM', x: -11, z: 11, district: 'downtown' as DistrictId },
      { id: 'atm_bistro', name: 'Marina Row ATM', x: 91, z: 12, district: 'bistro_row' as DistrictId },
      { id: 'atm_mall', name: 'Bayside Mall ATM', x: -12, z: -92, district: 'mall' as DistrictId },
    ];
    const atmMat = new THREE.MeshStandardMaterial({ color: '#2a3b4f', roughness: 0.48, metalness: 0.45 });
    const screenMat = new THREE.MeshStandardMaterial({ color: '#7fa8c4', emissive: '#3b6480', emissiveIntensity: 0.28 });
    this.disposableMats.push(atmMat, screenMat);
    for (const a of atmSpots) {
      const atm = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.8), atmMat);
      box.position.y = 1.05;
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.08), screenMat);
      scr.position.set(0, 1.4, 0.42);
      atm.add(box, scr);
      atm.position.set(a.x, 0, a.z);
      this.worldGroup.add(atm);
      this.markers.push({
        id: a.id,
        name: a.name,
        district: a.district,
        x: a.x,
        y: 0,
        z: a.z,
        kind: 'atm',
        shopType: 'atm',
        color: '#22d3ee',
      });
    }

    // 12. DISTRICT SHOPS (Bayside Pawn & Exchange, Coastline Arcade, Fort Gate Surplus)
    this.addBuilding({ id: 'shop_pawn', x: -145, z: 282, w: 20, h: 9.5, d: 18, style: 'industrial', tintHex: '#5c4b40', roofType: 'artdeco_crown', accentColor: '#8f4c45' });
    this.addNeonSign('BAYSIDE PAWN & LOAN', 'BUY • SELL • TRADE', -145, 5.4, 272.5, 0, '#29221e', '#dfb8a8', 10.5, 2.5);
    this.addDoorGlow(-145, 268, '#c8a96e');
    this.markers.push({ id: 'm_pawn', name: 'Bayside Pawn & Fence', district: 'pawn_district', x: -145, y: 0, z: 268, kind: 'pawn', interiorId: 'pawn', shopType: 'pawn', color: '#f43f5e' });

    this.addBuilding({ id: 'shop_arcade', x: -195, z: 282, w: 22, h: 10, d: 18, style: 'residential', tintHex: '#505660', roofType: 'artdeco_crown', accentColor: '#6f7c8a' });
    this.addNeonSign('BAYSIDE ARCADE', 'GAMES • SNACKS • PRIZES', -195, 5.5, 272.5, 0, '#22262e', '#d6c39c', 10.5, 2.5);
    this.addDoorGlow(-195, 268, '#c8a96e');
    this.markers.push({ id: 'm_arcade', name: 'Bayside Arcade', district: 'pawn_district', x: -195, y: 0, z: 268, kind: 'arcade', interiorId: 'arcade', shopType: 'arcade', robbable: true, maxRobLoot: 650, color: '#38bdf8' });

    this.addBuilding({ id: 'shop_surplus', x: -228, z: 215, w: 18, h: 8.5, d: 16, style: 'industrial', tintHex: '#4b5247', roofType: 'flat_hvac', accentColor: '#6d7857' });
    this.addNeonSign('FORT GATE SURPLUS', 'OUTDOOR & TACTICAL GEAR', -218.5, 5.0, 215, Math.PI / 2, '#242921', '#c7cfa8', 9.5, 2.4);
    this.addDoorGlow(-214, 215, '#c8a96e');
    this.markers.push({ id: 'm_surplus', name: 'Fort Gate Tactical Surplus', district: 'industrial', x: -214, y: 0, z: 215, kind: 'surplus', interiorId: 'surplus', shopType: 'surplus', robbable: true, maxRobLoot: 1150, color: '#84cc16' });

    // Road connecting Pawn & Arcade District (z=260) and north to Safehouse Compound (x=160..220, z=-250)
    const connRoad1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 180), this.roadMaterial);
    connRoad1.rotation.x = -Math.PI / 2;
    connRoad1.rotation.z = Math.PI / 2;
    connRoad1.position.set(-170, 0.02, 260);
    connRoad1.receiveShadow = true;
    const connRoad2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 90), this.roadMaterial);
    connRoad2.rotation.x = -Math.PI / 2;
    connRoad2.rotation.z = Math.PI / 2;
    connRoad2.position.set(195, 0.025, -240);
    connRoad2.receiveShadow = true;
    this.worldGroup.add(connRoad1, connRoad2);

    // Flag robbable store markers
    for (const m of this.markers) {
      if (m.kind === 'bank') { m.robbable = true; m.maxRobLoot = 4500; }
      else if (m.kind === 'jewelry') { m.robbable = true; m.maxRobLoot = 3200; }
      else if (m.kind === 'convenience') { m.robbable = true; m.maxRobLoot = 780; }
      else if (m.kind === 'clothing' || m.kind === 'electronics' || m.kind === 'coffee') { m.robbable = true; m.maxRobLoot = 950; }
    }
  }

  private buildPinecrestForest() {
    // Rolling 3D forest hillside terrain mesh across x: -550..-250, z: -530..135
    const forestGeo = new THREE.PlaneGeometry(300, 665, 36, 60);
    forestGeo.rotateX(-Math.PI / 2);
    const pos = forestGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) - 400;
      const wz = pos.getZ(i) - 197.5;
      pos.setY(i, this.groundHeightAt(wx, wz, null));
    }
    forestGeo.computeVertexNormals();
    const forestMat = new THREE.MeshStandardMaterial({
      map: this.textures.forestDirt,
      roughness: 0.94,
      metalness: 0.0,
    });
    const forestMesh = new THREE.Mesh(forestGeo, forestMat);
    forestMesh.position.set(-400, 0, -197.5);
    forestMesh.receiveShadow = true;
    this.worldGroup.add(forestMesh);
    this.disposableGeos.push(forestGeo);
    this.disposableMats.push(forestMat);

    // Ranger Log Cabin at (-345, -110)
    const cabinX = -345;
    const cabinZ = -110;
    const cabinY = this.groundHeightAt(cabinX, cabinZ, null);
    const logMat = new THREE.MeshStandardMaterial({ color: '#6d4423', roughness: 0.88 });
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 9), logMat);
    cabin.position.set(cabinX, cabinY + 2.1, cabinZ);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.2, 4), new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.82 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.set(cabinX, cabinY + 5.7, cabinZ);
    this.worldGroup.add(cabin, roof);
    this.colliders.push({
      id: 'forest_ranger_cabin',
      minX: cabinX - 5.6,
      maxX: cabinX + 5.6,
      minY: cabinY,
      maxY: cabinY + 6,
      minZ: cabinZ - 4.6,
      maxZ: cabinZ + 4.6,
    });

    // Wooden Canyon Bridge deck across (-435, -250)
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 28), logMat);
    bridgeDeck.position.set(-435, 5.1, -250);
    bridgeDeck.receiveShadow = true;
    this.worldGroup.add(bridgeDeck);

    // 420 Instanced Realistic Coastal Pines & Cypresses (deeply overlapping multi-tiered needle crowns firmly anchored to bark trunks)
    const treeCount = 420;
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.42, 7.6, 8);
    trunkGeo.translate(0, 3.8, 0);

    const tierLowGeo = new THREE.ConeGeometry(2.75, 4.2, 9);
    tierLowGeo.translate(0, 4.1, 0);
    const tierMidGeo = new THREE.ConeGeometry(2.2, 3.8, 9);
    tierMidGeo.translate(0, 6.2, 0);
    const tierTopGeo = new THREE.ConeGeometry(1.45, 3.4, 9);
    tierTopGeo.translate(0, 8.2, 0);

    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4a321f', roughness: 0.94 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#1b5e36', roughness: 0.88 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const tierLow = new THREE.InstancedMesh(tierLowGeo, pineMat, treeCount);
    const tierMid = new THREE.InstancedMesh(tierMidGeo, pineMat, treeCount);
    const tierTop = new THREE.InstancedMesh(tierTopGeo, pineMat, treeCount);
    trunks.castShadow = true;
    tierLow.castShadow = true;
    tierMid.castShadow = true;
    tierTop.castShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;
    let seed = 9137;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    while (placed < treeCount) {
      const tx = -538 + rand() * 276;
      const tz = -505 + rand() * 620;
      // Keep clear of rally checkpoints & cabin
      if (Math.hypot(tx - cabinX, tz - cabinZ) < 16) continue;
      if (Math.hypot(tx - -435, tz - -250) < 18) continue;
      if (Math.hypot(tx - -275, tz - -160) < 15) continue;
      if (Math.hypot(tx - -360, tz - -385) < 16) continue;
      if (tx > -262) continue;

      const ty = this.groundHeightAt(tx, tz, null);
      const scale = 0.85 + rand() * 0.75;
      dummy.position.set(tx, ty - 0.35, tz);
      dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      tierLow.setMatrixAt(placed, dummy.matrix);
      tierMid.setMatrixAt(placed, dummy.matrix);
      tierTop.setMatrixAt(placed, dummy.matrix);
      tint.setHSL(0.36 + (rand() - 0.5) * 0.05, 0.48, 0.2 + rand() * 0.09);
      tierLow.setColorAt(placed, tint);
      tierMid.setColorAt(placed, tint);
      tierTop.setColorAt(placed, tint);
      placed++;
    }

    trunks.instanceMatrix.needsUpdate = true;
    tierLow.instanceMatrix.needsUpdate = true;
    tierMid.instanceMatrix.needsUpdate = true;
    tierTop.instanceMatrix.needsUpdate = true;
    if (tierLow.instanceColor) tierLow.instanceColor.needsUpdate = true;
    if (tierMid.instanceColor) tierMid.instanceColor.needsUpdate = true;
    if (tierTop.instanceColor) tierTop.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    tierLow.computeBoundingSphere();
    tierMid.computeBoundingSphere();
    tierTop.computeBoundingSphere();

    // 70 Instanced Mossy Rounded Forest Boulders
    const rockGeo = new THREE.DodecahedronGeometry(1.4, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.92 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 70);
    for (let i = 0; i < 70; i++) {
      const rx = -530 + rand() * 250;
      const rz = -480 + rand() * 580;
      const ry = this.groundHeightAt(rx, rz, null);
      dummy.position.set(rx, ry + 0.3, rz);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(0.7 + rand() * 1.3, 0.5 + rand() * 0.8, 0.7 + rand() * 1.3);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();

    this.worldGroup.add(trunks, tierLow, tierMid, tierTop, rocks);
    this.disposableGeos.push(trunkGeo, tierLowGeo, tierMidGeo, tierTopGeo, rockGeo);
    this.disposableMats.push(logMat, trunkMat, pineMat, rockMat);
    this.markers.push({
      id: 'm_forest',
      name: 'Pinecrest Coastal Forest',
      district: 'pinecrest_forest',
      x: -345,
      y: cabinY,
      z: -110,
      kind: 'forest',
      color: '#15803d',
    });
  }

  private buildFortSolanaMilitaryBase() {
    // Fort Solana Restricted Military Airbase (x: -535..-258, z: 140..510)
    const tarmacMat = new THREE.MeshStandardMaterial({
      map: this.textures.militaryConcrete,
      roughness: 0.82,
      metalness: 0.12,
    });
    const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(275, 0.4, 370), tarmacMat);
    baseDeck.position.set(-396, -0.15, 325);
    baseDeck.receiveShadow = true;
    this.worldGroup.add(baseDeck);

    // Military Runway
    const milRunway = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 280),
      new THREE.MeshStandardMaterial({ map: this.textures.runwayTarmac, roughness: 0.85 })
    );
    milRunway.rotation.x = -Math.PI / 2;
    milRunway.position.set(-395, 0.08, 345);
    milRunway.receiveShadow = true;
    this.worldGroup.add(milRunway);

    // Perimeter Concrete Blast Walls (with East Gate opening at z = 220..255)
    const wallMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 });
    const wallSegments: [number, number, number, number][] = [
      [-396, 142, 274, 2.5], // North wall
      [-396, 508, 274, 2.5], // South wall
      [-532, 325, 2.5, 366], // West wall
      [-260, 180, 2.5, 76],  // East wall north of gate
      [-260, 382, 2.5, 252], // East wall south of gate
    ];
    wallSegments.forEach(([wx, wz, ww, wd], i) => {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, 5.5, wd), wallMat);
      wMesh.position.set(wx, 2.75, wz);
      wMesh.castShadow = true;
      wMesh.receiveShadow = true;
      this.worldGroup.add(wMesh);
      this.colliders.push({
        id: `mil_wall_${i}`,
        minX: wx - ww / 2,
        maxX: wx + ww / 2,
        minY: 0,
        maxY: 6.5,
        minZ: wz - wd / 2,
        maxZ: wz + wd / 2,
      });
    });

    this.addNeonSign('FORT SOLANA AIRBASE', 'RESTRICTED ZONE · DEADLY FORCE', -258, 7.2, 236, Math.PI / 2, '#450a0a', '#ef4444', 13, 3.2);

    // 4 Corner Watchtowers with animated rotating spotlights
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.disposableMats.push(tarmacMat, wallMat, beamMat);

    for (const [tx, tz] of [[-272, 156], [-272, 492], [-518, 156], [-518, 492]]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.5, 14, 4.5), wallMat);
      tower.position.set(tx, 7, tz);
      tower.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.2, 6.2), new THREE.MeshStandardMaterial({ color: '#3f4a3c', roughness: 0.7 }));
      cab.position.set(tx, 15.6, tz);
      const beamPivot = new THREE.Group();
      beamPivot.position.set(tx, 14.5, tz);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(8, 36, 12, 1, true), beamMat);
      cone.rotation.x = Math.PI * 0.35;
      cone.position.set(0, -6, 16);
      beamPivot.add(cone);
      this.worldGroup.add(tower, cab, beamPivot);
      this.watchtowerBeams.push(beamPivot);
    }

    // Military Hangars & Bunkers
    this.addBuilding({ id: 'mil_hangar_1', x: -455, z: 220, w: 34, h: 13, d: 28, style: 'industrial', tintHex: '#4b5344', roofType: 'flat_hvac', accentColor: '#ef4444' });
    this.addBuilding({ id: 'mil_hangar_2', x: -455, z: 290, w: 34, h: 13, d: 28, style: 'industrial', tintHex: '#4b5344', roofType: 'flat_hvac', accentColor: '#eab308' });
    this.addBuilding({ id: 'mil_hq', x: -325, z: 195, w: 28, h: 15, d: 22, style: 'industrial', tintHex: '#3f4a3c', roofType: 'flat_hvac', accentColor: '#ef4444' });

    // Rotating Radar Dish atop Fort HQ
    const dishGrp = new THREE.Group();
    dishGrp.position.set(-325, 17, 195);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 4.5, 8), wallMat);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 0.4, 1.4, 12), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6 }));
    dish.rotation.x = Math.PI / 3;
    dish.position.y = 2.4;
    dishGrp.add(mast, dish);
    this.worldGroup.add(dishGrp);
    this.radarDish = dishGrp;

    this.markers.push({
      id: 'm_military',
      name: 'Fort Solana Military Base',
      district: 'military_base',
      x: -350,
      y: 0,
      z: 245,
      kind: 'military',
      color: '#ef4444',
    });
  }

  private buildSafehouseAndHangar() {
    // Paloma Bluff Elevated Safehouse Compound (x: 185..320, z: -360..-200, y = 2.2m)
    const bluffMat = new THREE.MeshStandardMaterial({ map: this.textures.grassTurf, roughness: 0.88 });
    const plateau = new THREE.Mesh(new THREE.BoxGeometry(135, 2.6, 170), bluffMat);
    plateau.position.set(252, 0.9, -278);
    plateau.receiveShadow = true;
    this.worldGroup.add(plateau);

    // Driveway Ramp connecting Boulevard East (x=160) up to Bluff (x=188) at z=-240
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 16), new THREE.MeshStandardMaterial({ map: this.textures.parkingConcrete, roughness: 0.8 }));
    ramp.position.set(174, 1.0, -240);
    ramp.rotation.z = Math.atan2(2.2, 26);
    ramp.receiveShadow = true;
    this.worldGroup.add(ramp);

    // Safehouse Villa Building (x: 214, z: -284)
    const villaMat = new THREE.MeshStandardMaterial({ color: '#ede5d8', roughness: 0.68 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#475c6e', roughness: 0.12, metalness: 0.25, clearcoat: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#3b4a46', roughness: 0.65 });

    const villaBody = new THREE.Mesh(new THREE.BoxGeometry(24, 7.5, 18), villaMat);
    villaBody.position.set(214, 2.2 + 3.75, -286);
    villaBody.castShadow = true;
    villaBody.receiveShadow = true;
    const villaGlass = new THREE.Mesh(new THREE.BoxGeometry(18, 4.5, 0.3), glassMat);
    villaGlass.position.set(214, 2.2 + 3.6, -276.8);
    const villaRoof = new THREE.Mesh(new THREE.BoxGeometry(26, 0.8, 20), roofMat);
    villaRoof.position.set(214, 2.2 + 7.8, -286);
    const infinityPool = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 7), new THREE.MeshStandardMaterial({ color: '#2b7a94', roughness: 0.12, metalness: 0.15 }));
    infinityPool.position.set(234, 2.22, -280);
    this.worldGroup.add(villaBody, villaGlass, villaRoof, infinityPool);

    this.colliders.push({
      id: 'safehouse_villa_body',
      minX: 201.5,
      maxX: 226.5,
      minY: 2.0,
      maxY: 11,
      minZ: -295.5,
      maxZ: -276.5,
      isBuilding: true,
    });

    this.addNeonSign('PALOMA VILLA SAFEHOUSE', 'REST • VAULT • WARDROBE', 214, 7.4, -276.4, 0, '#242927', '#d8cdb8', 10.5, 2.3);
    const doorGlowMat = new THREE.MeshStandardMaterial({ color: '#c8a96e', emissive: '#8f7240', emissiveIntensity: 0.08, transparent: true, opacity: 0.34 });
    const villaDoorGlow = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 24), doorGlowMat);
    villaDoorGlow.rotation.x = -Math.PI / 2;
    villaDoorGlow.position.set(214, 2.38, -273);
    this.worldGroup.add(villaDoorGlow);
    this.markers.push({
      id: 'm_safehouse',
      name: 'Paloma Bluff Safehouse Villa',
      district: 'safehouse_villa',
      x: 214,
      y: 2.2,
      z: -273,
      kind: 'safehouse',
      interiorId: 'safehouse',
      shopType: 'safehouse',
      color: '#2dd4bf',
    });

    // Attached Private 4-Bay Custom Garage Pad (x: 214, z: -236)
    const garPad = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 16), new THREE.MeshStandardMaterial({ map: this.textures.parkingConcrete, roughness: 0.78 }));
    garPad.position.set(214, 2.24, -236);
    garPad.receiveShadow = true;
    const garCanopy = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 15), woodMat);
    garCanopy.position.set(214, 6.4, -236);
    this.worldGroup.add(garPad, garCanopy);
    this.addNeonSign('PRIVATE CUSTOM GARAGE', 'REPAIR • TUNE • SPAWN', 214, 7.5, -228.5, 0, '#262422', '#d6be96', 9.5, 2.0);
    const garRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 24), doorGlowMat);
    garRing.rotation.x = -Math.PI / 2;
    garRing.position.set(214, 2.45, -236);
    this.worldGroup.add(garRing);
    this.markers.push({
      id: 'm_safehouse_garage',
      name: 'Safehouse Private Garage',
      district: 'safehouse_villa',
      x: 214,
      y: 2.2,
      z: -236,
      kind: 'garage',
      shopType: 'garage',
      color: '#f97316',
    });

    // Private Coastal Hangar & Runway Pad (x: 280, z: -270)
    const hangarFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 96), new THREE.MeshStandardMaterial({ map: this.textures.runwayTarmac, roughness: 0.84 }));
    hangarFloor.position.set(280, 2.22, -270);
    hangarFloor.receiveShadow = true;
    const hangarShell = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 22, 12, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#4b5563', side: THREE.DoubleSide, roughness: 0.68 }));
    hangarShell.rotation.z = Math.PI / 2;
    hangarShell.rotation.y = Math.PI / 2;
    hangarShell.position.set(280, 2.2, -304);
    this.worldGroup.add(hangarFloor, hangarShell);

    const hangarRing = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.7, 24), doorGlowMat);
    hangarRing.rotation.x = -Math.PI / 2;
    hangarRing.position.set(264, 2.45, -270);
    this.worldGroup.add(hangarRing);
    this.markers.push({
      id: 'm_safehouse_hangar',
      name: 'Paloma Coastal Hangar',
      district: 'safehouse_villa',
      x: 264,
      y: 2.2,
      z: -270,
      kind: 'hangar',
      shopType: 'hangar',
      color: '#38bdf8',
    });

    this.disposableMats.push(bluffMat, villaMat, glassMat, woodMat, roofMat, doorGlowMat);
  }

  private buildDunesAndLighthouse() {
    // Rolling Golden Dunes Cape (x: 185..275, z: 180..445)
    const duneGeo = new THREE.PlaneGeometry(92, 265, 22, 42);
    duneGeo.rotateX(-Math.PI / 2);
    const pos = duneGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + 230;
      const wz = pos.getZ(i) + 312.5;
      pos.setY(i, this.groundHeightAt(wx, wz, null));
    }
    duneGeo.computeVertexNormals();
    const duneMat = new THREE.MeshStandardMaterial({ map: this.textures.beachSand, roughness: 0.88 });
    const duneMesh = new THREE.Mesh(duneGeo, duneMat);
    duneMesh.position.set(230, 0, 312.5);
    duneMesh.receiveShadow = true;
    this.worldGroup.add(duneMesh);

    // Tall Coastal Lighthouse at Point (222, 412)
    const lx = 222;
    const lz = 412;
    const ly = this.groundHeightAt(lx, lz, null);
    const lhWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
    const lhRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.55 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.0, 26, 14), lhWhite);
    tower.position.set(lx, ly + 13, lz);
    tower.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.4, 8, 14), lhRed);
    stripe.position.set(lx, ly + 12, lz);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 12), new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 2.2 }));
    lantern.position.set(lx, ly + 27.5, lz);

    const beamPivot = new THREE.Group();
    beamPivot.position.set(lx, ly + 27.5, lz);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.14, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(12, 70, 14, 1, true), beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.z = 35;
    beamPivot.add(beam);
    this.lighthouseBeam = beamPivot;

    this.worldGroup.add(tower, stripe, lantern, beamPivot);
    this.colliders.push({
      id: 'coastal_lighthouse',
      minX: lx - 4,
      maxX: lx + 4,
      minY: ly,
      maxY: ly + 30,
      minZ: lz - 4,
      maxZ: lz + 4,
    });
    this.disposableGeos.push(duneGeo);
    this.disposableMats.push(duneMat, lhWhite, lhRed, beamMat);
  }

  private buildStuntRamps() {
    // 6 Driveable 3D Stunt Jump Ramps aligned with groundHeightAt()
    const specs = [
      { id: 'ramp_express', name: 'Downtown Expressway Overpass Jump', x: 0, z: 42, yaw: 0, width: 7, length: 14, height: 3.4 },
      { id: 'ramp_beach', name: 'Boardwalk Wave Leap', x: 164, z: 58, yaw: Math.PI / 2, width: 7, length: 14, height: 3.6 },
      { id: 'ramp_airport', name: 'Airport Hangar Sky Launch', x: 18, z: 226, yaw: Math.PI / 2, width: 8, length: 16, height: 4.2 },
      { id: 'ramp_dunes', name: 'Golden Dunes Lighthouse Boost', x: 205, z: 265, yaw: 0, width: 8, length: 15, height: 4.0 },
      { id: 'ramp_forest', name: 'Pinecrest Timber Ridge Jump', x: -315, z: -145, yaw: -Math.PI / 2, width: 7, length: 14, height: 3.8 },
      { id: 'ramp_military', name: 'Fort Solana Perimeter Vault', x: -242, z: 225, yaw: -Math.PI / 2, width: 8, length: 15, height: 4.2 },
    ];
    const rampMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.84, metalness: 0.12 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.62, metalness: 0.18 });
    this.disposableMats.push(rampMat, stripeMat);

    for (const r of specs) {
      this.stuntRamps.push(r);
      const grp = new THREE.Group();
      const baseY = this.groundHeightAt(r.x, r.z, null);
      grp.position.set(r.x, baseY, r.z);
      grp.rotation.y = r.yaw;

      const slopeLen = Math.hypot(r.length, r.height);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.35, slopeLen), rampMat);
      deck.position.set(0, r.height * 0.5, 0);
      deck.rotation.x = -Math.atan2(r.height, r.length);
      deck.castShadow = true;
      deck.receiveShadow = true;

      const lip = new THREE.Mesh(new THREE.BoxGeometry(r.width + 0.2, 0.4, 0.8), stripeMat);
      lip.position.set(0, r.height, r.length * 0.48);
      grp.add(deck, lip);
      this.worldGroup.add(grp);
    }
  }

  private buildAirportAndPortProps() {
    // SOLANA INTERNATIONAL AIRPORT (z = 175..260, x = -70..55)
    const runwayMat = new THREE.MeshStandardMaterial({
      map: this.textures.runwayTarmac,
      roughness: 0.86,
      metalness: 0.05,
    });
    // Extended South Airport Runway + Aviation Charter Terminal
    const runway = new THREE.Mesh(new THREE.PlaneGeometry(26, 220), runwayMat);
    runway.rotation.x = -Math.PI / 2;
    runway.rotation.z = Math.PI / 2;
    runway.position.set(-10, 0.05, 360);
    runway.receiveShadow = true;
    this.worldGroup.add(runway);

    // Airport Terminal & Control Tower
    this.addBuilding({ id: 'airport_term', x: -20, z: 186, w: 46, h: 12, d: 18, style: 'downtown', tintHex: '#d8dce0', roofType: 'flat_hvac', accentColor: '#4b5563' });
    this.addNeonSign('SOLANA INTL AIRPORT', 'TERMINAL A • DEPARTURES', -20, 6.2, 176.5, 0, '#1f2937', '#d8dee9', 12, 2.6);

    // Solana Aviation Charter / Flight School Hangar (x: -10, z: 330)
    this.addBuilding({ id: 'flight_school_hq', x: -10, z: 312, w: 26, h: 10, d: 18, style: 'civic', tintHex: '#dfe3e8', roofType: 'artdeco_crown', accentColor: '#475569' });
    this.addNeonSign('SOLANA AVIATION', 'CHARTER & FLIGHT SCHOOL', -10, 5.5, 321.5, Math.PI, '#1e293b', '#cbd5e1', 11, 2.5);
    this.addDoorGlow(-10, 326, '#c8a96e');
    this.markers.push({
      id: 'm_flight_school',
      name: 'Solana Aviation Charter',
      district: 'airport',
      x: -10,
      y: 0,
      z: 326,
      kind: 'flight_school',
      interiorId: 'flight_school',
      shopType: 'flight_school',
      color: '#38bdf8',
    });

    const towerMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.45, metalness: 0.3 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 26, 8), towerMat);
    shaft.position.set(22, 13, 186);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.6, 4.5, 8), new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.7 }));
    cab.position.set(22, 27, 186);
    this.worldGroup.add(shaft, cab);

    // Parked Composite Airliner Jet on Tarmac
    const jet = new THREE.Group();
    const whiteJet = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.45 });
    const blueStripe = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.4 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 24, 14), whiteJet);
    fuselage.rotation.z = Math.PI / 2;
    fuselage.position.y = 3.2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5, 14), whiteJet);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(14.5, 3.2, 0);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 24), whiteJet);
    wings.position.set(1, 2.6, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 0.5), blueStripe);
    tail.position.set(-10.5, 6.2, 0);
    jet.add(fuselage, nose, wings, tail);
    jet.position.set(-35, 0, 212);
    this.worldGroup.add(jet);

    this.markers.push({ id: 'm_airport', name: 'Solana Intl. Airport', district: 'airport', x: -20, y: 0, z: 185, kind: 'airport', color: '#a78bfa' });

    // SOLANA COMMERCIAL PORT (x = 85..155, z = 175..235)
    const containerColors = ['#dc2626', '#2563eb', '#16a34a', '#ea580c', '#0891b2'];
    for (let i = 0; i < 10; i++) {
      const cMat = new THREE.MeshStandardMaterial({ color: containerColors[i % containerColors.length], roughness: 0.7, metalness: 0.25 });
      const cx = 104 + (i % 5) * 10;
      const cz = 188 + Math.floor(i / 5) * 20;
      const cont = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 9.5), cMat);
      cont.position.set(cx, 1.6, cz);
      cont.castShadow = true;
      cont.receiveShadow = true;
      this.worldGroup.add(cont);
      this.colliders.push({
        id: `port_cont_${i}`,
        minX: cx - 1.7,
        maxX: cx + 1.7,
        minY: 0,
        maxY: 3.4,
        minZ: cz - 4.9,
        maxZ: cz + 4.9,
      });
    }

    // Harbor Gantry Crane
    const craneMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45, metalness: 0.55 });
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 22, 1.4), craneMat);
    leg1.position.set(148, 11, 194);
    const leg2 = leg1.clone();
    leg2.position.z = 212;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(28, 1.8, 2.2), craneMat);
    boom.position.set(154, 21.5, 203);
    this.worldGroup.add(leg1, leg2, boom);

    this.markers.push({ id: 'm_port', name: 'Solana Commercial Port', district: 'port', x: 112, y: 0, z: 205, kind: 'port', color: '#22d3ee' });
    this.markers.push({ id: 'm_beach', name: 'Golden Coast Beach', district: 'beach', x: 175, y: 0, z: 0, kind: 'beach', color: '#fbbf24' });
  }

  private buildInstancedCityProps() {
    // 1A. Realistic Curved-Trunk Multi-Frond Coastal Palm Trees (ZERO floating leaves!)
    const palmPositions: { x: number; z: number; scale: number; rot: number }[] = [];
    // Beachfront palms along Golden Coast boardwalk
    for (let z = -220; z <= 220; z += 22) {
      palmPositions.push({ x: 174, z, scale: 0.94 + (Math.abs(z) % 5) * 0.05, rot: z * 0.37 });
    }
    // Coastal & Villa Boulevard palms
    for (const rx of [0, 80, 160]) {
      for (let z = -210; z <= 140; z += 40) {
        if (ROAD_Z.some((rz) => Math.abs(z - rz) < 16)) continue;
        palmPositions.push({ x: rx + 10.5, z, scale: 0.86 + (Math.abs(rx + z) % 4) * 0.06, rot: rx + z });
      }
    }

    // Gently curving tapered palm trunk built from real segmented rings (top exact center at (0.36, 7.6, 0))
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.36, 7.6, 9, 10);
    trunkGeo.translate(0, 3.8, 0);
    const tPos = trunkGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const y = tPos.getY(i);
      const t = y / 7.6;
      // Realistic subtle coastal bow + palm bark ring ridges
      const bowX = Math.pow(t, 1.7) * 0.38;
      const ringScale = 1 + Math.sin(y * 9.0) * 0.055;
      tPos.setX(i, tPos.getX(i) * ringScale + bowX);
      tPos.setZ(i, tPos.getZ(i) * ringScale);
    }
    trunkGeo.computeVertexNormals();

    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a5a3e', roughness: 0.94, metalness: 0.0 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
    trunkInst.castShadow = true;

    // Coconut & crown-shaft hub anchored directly into the exact top of the curved trunk (0.38, 7.55, 0)
    const hubGeo = new THREE.SphereGeometry(0.42, 8, 7);
    hubGeo.translate(0.38, 7.42, 0);
    const hubMat = new THREE.MeshStandardMaterial({ color: '#4d361f', roughness: 0.9 });
    const hubInst = new THREE.InstancedMesh(hubGeo, hubMat, palmPositions.length);

    // 7 Arched Drooping Palm Fronds instanced from the exact crown apex (0.38, 7.52, 0)
    // Built as a curved tapered palm blade so leaves look organic and NEVER float away!
    const frondGeo = new THREE.PlaneGeometry(0.92, 3.65, 3, 9);
    frondGeo.rotateX(-Math.PI / 2);
    frondGeo.translate(0, 0, 1.82); // origin sits at stem attachment (z=0), extends to z=3.65
    const fPos = frondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const fx = fPos.getX(i);
      const fz = fPos.getZ(i);
      const t = THREE.MathUtils.clamp(fz / 3.65, 0, 1);
      // Taper width to pointed leaf tip & narrow stem base
      const widthScale = Math.sin(Math.pow(t, 0.72) * Math.PI) * 1.15 + 0.08;
      const newX = fx * widthScale;
      // Natural V-fold leaf rib + graceful parabolic arch upward then drooping downward
      const archY = Math.sin(t * Math.PI * 0.78) * 0.95 - t * t * 1.35 - Math.abs(newX) * 0.28;
      fPos.setXYZ(i, newX, archY, fz);
    }
    frondGeo.computeVertexNormals();

    const frondMat = new THREE.MeshStandardMaterial({
      color: '#2c7a3b',
      roughness: 0.84,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    // Local shader wind sway ONLY on outer frond tips — stem base (z=0) stays 100% bolted to the trunk!
    frondMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.palmWindUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float tipFactor = clamp(position.z / 3.65, 0.0, 1.0);
           float sway = sin(uTime * 1.85 + instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.13) * 0.16 * tipFactor * tipFactor;
           transformed.y += sway;
           transformed.x += sway * 0.45;`
        );
    };

    const frondsPerTree = 7;
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmPositions.length * frondsPerTree);
    frondInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const frondDummy = new THREE.Object3D();
    const treeMatrix = new THREE.Matrix4();
    const tint = new THREE.Color();

    palmPositions.forEach((p, idx) => {
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0.03, p.rot, 0.02);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      treeMatrix.copy(dummy.matrix);
      trunkInst.setMatrixAt(idx, treeMatrix);
      hubInst.setMatrixAt(idx, treeMatrix);

      for (let f = 0; f < frondsPerTree; f++) {
        const angle = (f / frondsPerTree) * Math.PI * 2 + (idx % 3) * 0.25;
        const pitch = -0.18 + (f % 2) * 0.24;
        frondDummy.position.set(0.38, 7.52, 0);
        frondDummy.rotation.set(pitch, angle, 0);
        frondDummy.scale.set(1, 1, 0.92 + (f % 3) * 0.08);
        frondDummy.updateMatrix();
        frondDummy.matrix.premultiply(treeMatrix);
        const fIdx = idx * frondsPerTree + f;
        frondInst.setMatrixAt(fIdx, frondDummy.matrix);
        tint.setHSL(0.32 + (idx % 4) * 0.014, 0.48, 0.27 + (f % 3) * 0.035);
        frondInst.setColorAt(fIdx, tint);
      }
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    hubInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    hubInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    this.worldGroup.add(trunkInst, hubInst, frondInst);

    // 1B. Realistic Rounded-Canopy California Oak / Ficus Boulevard Trees (West & Central avenues)
    const oakPositions: { x: number; z: number; scale: number; rot: number }[] = [];
    for (const rx of [-160, -80]) {
      for (let z = -210; z <= 140; z += 40) {
        if (ROAD_Z.some((rz) => Math.abs(z - rz) < 16)) continue;
        oakPositions.push({ x: rx + 10.5, z, scale: 0.9 + (Math.abs(rx + z) % 4) * 0.08, rot: rx * 0.5 + z });
      }
    }
    const oakTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.4, 8);
    oakTrunkGeo.translate(0, 2.2, 0);
    const oakCanopyA = new THREE.IcosahedronGeometry(2.35, 2);
    oakCanopyA.scale(1.15, 0.85, 1.1);
    oakCanopyA.translate(0, 5.2, 0);
    const oakCanopyB = new THREE.IcosahedronGeometry(1.75, 2);
    oakCanopyB.translate(1.25, 4.7, 0.75);
    const oakCanopyC = new THREE.IcosahedronGeometry(1.65, 2);
    oakCanopyC.translate(-1.2, 4.85, -0.7);

    const oakBarkMat = new THREE.MeshStandardMaterial({ color: '#59412e', roughness: 0.94 });
    const oakLeafMat = new THREE.MeshStandardMaterial({ color: '#2b6132', roughness: 0.88 });
    const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, oakBarkMat, oakPositions.length);
    const oakLeafA = new THREE.InstancedMesh(oakCanopyA, oakLeafMat, oakPositions.length);
    const oakLeafB = new THREE.InstancedMesh(oakCanopyB, oakLeafMat, oakPositions.length);
    const oakLeafC = new THREE.InstancedMesh(oakCanopyC, oakLeafMat, oakPositions.length);
    oakTrunks.castShadow = true;
    oakLeafA.castShadow = true;
    oakLeafB.castShadow = true;
    oakLeafC.castShadow = true;

    oakPositions.forEach((o, i) => {
      dummy.position.set(o.x, 0, o.z);
      dummy.rotation.set(0, o.rot, 0);
      dummy.scale.setScalar(o.scale);
      dummy.updateMatrix();
      oakTrunks.setMatrixAt(i, dummy.matrix);
      oakLeafA.setMatrixAt(i, dummy.matrix);
      oakLeafB.setMatrixAt(i, dummy.matrix);
      oakLeafC.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.31 + (i % 5) * 0.015, 0.44, 0.24 + (i % 3) * 0.04);
      oakLeafA.setColorAt(i, tint);
      oakLeafB.setColorAt(i, tint);
      oakLeafC.setColorAt(i, tint);
    });
    oakTrunks.instanceMatrix.needsUpdate = true;
    oakLeafA.instanceMatrix.needsUpdate = true;
    oakLeafB.instanceMatrix.needsUpdate = true;
    oakLeafC.instanceMatrix.needsUpdate = true;
    if (oakLeafA.instanceColor) oakLeafA.instanceColor.needsUpdate = true;
    if (oakLeafB.instanceColor) oakLeafB.instanceColor.needsUpdate = true;
    if (oakLeafC.instanceColor) oakLeafC.instanceColor.needsUpdate = true;
    oakTrunks.computeBoundingSphere();
    oakLeafA.computeBoundingSphere();
    oakLeafB.computeBoundingSphere();
    oakLeafC.computeBoundingSphere();
    this.worldGroup.add(oakTrunks, oakLeafA, oakLeafB, oakLeafC);

    // 2. Instanced Streetlamps along roads (rounded lamp head)
    const lampSpots: { x: number; z: number; rot: number }[] = [];
    for (const rx of [-160, -80, 0, 80, 160]) {
      for (let z = -220; z <= 220; z += 40) {
        if (ROAD_Z.some((rz) => Math.abs(z - rz) < 14)) continue;
        lampSpots.push({ x: rx - 8.8, z, rot: 0 });
      }
    }
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 6.2, 8);
    poleGeo.translate(0, 3.1, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampSpots.length);

    const bulbGeo = new THREE.CapsuleGeometry(0.14, 0.68, 4, 8);
    bulbGeo.rotateZ(Math.PI / 2);
    bulbGeo.translate(0.55, 6.1, 0);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, this.lampBulbMaterial, lampSpots.length);

    lampSpots.forEach((l, i) => {
      dummy.position.set(l.x, 0, l.z);
      dummy.rotation.set(0, l.rot, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    this.worldGroup.add(poleInst, bulbInst);

    // 3. Rounded Cedar & Cast-Iron Benches for NPCs to sit on
    const benchMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.82 });
    const benchIronMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.45, metalness: 0.6 });
    const benchSeatGeo = this.createRoundedBoxGeometry(2.05, 0.13, 0.64, 0.08, 0.03);
    const benchBackGeo = this.createRoundedBoxGeometry(2.05, 0.52, 0.11, 0.08, 0.03);
    const benchSpots: BenchSpot[] = [
      { x: 169, z: -20, yaw: Math.PI / 2 },
      { x: 169, z: 20, yaw: Math.PI / 2 },
      { x: 169, z: 60, yaw: Math.PI / 2 },
      { x: -10, z: -18, yaw: 0 },
      { x: 90, z: 30, yaw: -Math.PI / 2 },
      { x: -90, z: -20, yaw: Math.PI / 2 },
    ];
    for (const b of benchSpots) {
      const bg = new THREE.Group();
      const seat = new THREE.Mesh(benchSeatGeo, benchMat);
      seat.position.y = 0.5;
      const back = new THREE.Mesh(benchBackGeo, benchMat);
      back.position.set(0, 0.82, -0.28);
      for (const lx of [-0.82, 0.82]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.52, 6), benchIronMat);
        leg.position.set(lx, 0.26, 0);
        bg.add(leg);
      }
      bg.add(seat, back);
      bg.position.set(b.x, 0.04, b.z);
      bg.rotation.y = b.yaw;
      this.worldGroup.add(bg);
      this.benches.push(b);
    }

    // 4. Rounded Beach Umbrellas & Contoured Resort Loungers along Golden Coast Beach
    const umbColors = ['#f5f4f0', '#1e3a5f', '#9e4b3a', '#3b5944', '#c9b79c'];
    const umbPoleMat = new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.42, metalness: 0.55 });
    const loungerGeo = this.createRoundedBoxGeometry(0.86, 0.2, 1.92, 0.22, 0.05);
    const pillowGeo = this.createRoundedBoxGeometry(0.68, 0.16, 0.34, 0.12, 0.04);
    this.disposableMats.push(umbPoleMat, benchIronMat, hubMat, oakBarkMat, oakLeafMat);
    for (let i = 0; i < 12; i++) {
      const ux = 186 + (i % 2) * 8;
      const uz = -150 + i * 28;
      const uMat = new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.78 });
      this.disposableMats.push(uMat);
      const uGroup = new THREE.Group();
      const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.65, 8), umbPoleMat);
      uPole.position.y = 1.32;
      // Softly domed beach umbrella canopy instead of pointy cone
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(2.05, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.38),
        uMat
      );
      canopy.position.y = 1.45;
      canopy.castShadow = true;
      const chair = new THREE.Mesh(loungerGeo, umbPoleMat);
      chair.position.set(1.15, 0.22, 0);
      const pillow = new THREE.Mesh(pillowGeo, uMat);
      pillow.position.set(1.15, 0.36, -0.66);
      uGroup.add(uPole, canopy, chair, pillow);
      uGroup.position.set(ux, -0.02, uz);
      this.worldGroup.add(uGroup);
    }

    this.disposableGeos.push(trunkGeo, hubGeo, frondGeo, oakTrunkGeo, oakCanopyA, oakCanopyB, oakCanopyC, poleGeo, bulbGeo);
    this.disposableMats.push(trunkMat, frondMat, poleMat, benchMat);
  }

  private buildInteriors() {
    // 14 Furnished 3D interiors placed underground at y = -80 spaced apart on X
    const specs: {
      id: InteriorId;
      name: string;
      wallColor: string;
      floorColor: string;
      accent: string;
      shopType?: ShopType;
      actionLabel: string;
      returnPos: [number, number, number];
      staffOutfit: { jacket: string; shirt: string };
    }[] = [
      {
        id: 'bank',
        name: 'Solana National Bank Lobby',
        wallColor: '#e2e8f0',
        floorColor: '#cbd5e1',
        accent: '#eab308',
        shopType: 'bank',
        actionLabel: 'Use Teller Counter (Banking)',
        returnPos: [24, 0, -9],
        staffOutfit: { jacket: '#1e293b', shirt: '#f8fafc' },
      },
      {
        id: 'clothing',
        name: 'Vela Threads Boutique',
        wallColor: '#faf5ff',
        floorColor: '#3f3f46',
        accent: '#fb7185',
        shopType: 'clothing',
        actionLabel: 'Browse Clothing & Outfits',
        returnPos: [-38, 0, -103],
        staffOutfit: { jacket: '#be123c', shirt: '#ffffff' },
      },
      {
        id: 'restaurant',
        name: 'Oceanfront Bistro Dining Room',
        wallColor: '#fef3c7',
        floorColor: '#78350f',
        accent: '#fb7185',
        shopType: 'restaurant',
        actionLabel: 'Order from Bistro Menu',
        returnPos: [99, 0, 24],
        staffOutfit: { jacket: '#ffffff', shirt: '#18181b' },
      },
      {
        id: 'hospital',
        name: 'Solana General Hospital Ward',
        wallColor: '#f8fafc',
        floorColor: '#e2e8f0',
        accent: '#ef4444',
        actionLabel: 'Receive Full Medical Treatment ($100)',
        returnPos: [26, 0, 99],
        staffOutfit: { jacket: '#f8fafc', shirt: '#0ea5e9' },
      },
      {
        id: 'police',
        name: 'SBPD Precinct Lobby',
        wallColor: '#cbd5e1',
        floorColor: '#475569',
        accent: '#2563eb',
        actionLabel: 'Speak with Duty Sergeant (Clear Record)',
        returnPos: [-116, 0, 100],
        staffOutfit: { jacket: '#1d4ed8', shirt: '#93c5fd' },
      },
      {
        id: 'garage',
        name: 'Apex Customs Bay',
        wallColor: '#3f3f46',
        floorColor: '#27272a',
        accent: '#f97316',
        shopType: 'garage',
        actionLabel: 'Repair, Paint, Underglow & Nitro Tuning',
        returnPos: [-196, 0, 100],
        staffOutfit: { jacket: '#ea580c', shirt: '#18181b' },
      },
      {
        id: 'apartment',
        name: 'Vista Apartment 4B',
        wallColor: '#f5f5f4',
        floorColor: '#92400e',
        accent: '#38bdf8',
        actionLabel: 'Rest & Save Progress (Restores Health & Stamina)',
        returnPos: [-120, 0, -16],
        staffOutfit: { jacket: '#0284c7', shirt: '#ffffff' },
      },
      {
        id: 'convenience',
        name: 'Bay Mart Express',
        wallColor: '#ecfdf5',
        floorColor: '#d1d5db',
        accent: '#22c55e',
        shopType: 'convenience',
        actionLabel: 'Shop Snacks & Supplies',
        returnPos: [-198, 0, 19],
        staffOutfit: { jacket: '#15803d', shirt: '#fef08a' },
      },
      {
        id: 'barber',
        name: 'Solana Cuts & Ink Studio',
        wallColor: '#1f1629',
        floorColor: '#27272a',
        accent: '#ec4899',
        shopType: 'barber',
        actionLabel: 'Customize Hair, Shades & Tattoo Sleeve',
        returnPos: [103, 0, -12],
        staffOutfit: { jacket: '#ec4899', shirt: '#18181b' },
      },
      {
        id: 'coffee',
        name: 'Vice Beach Coffee & Juice Bar',
        wallColor: '#fef9c3',
        floorColor: '#92400e',
        accent: '#22d3ee',
        shopType: 'coffee',
        actionLabel: 'Order Cold Brew & Coastal Smoothies',
        returnPos: [137, 0, 22],
        staffOutfit: { jacket: '#0891b2', shirt: '#ffffff' },
      },
      {
        id: 'jewelry',
        name: 'Aurelia Luxury Jewelers',
        wallColor: '#18181b',
        floorColor: '#27272a',
        accent: '#facc15',
        shopType: 'jewelry',
        actionLabel: 'Browse Gold Chains, Diamonds & Watches',
        returnPos: [38, 0, -42],
        staffOutfit: { jacket: '#18181b', shirt: '#facc15' },
      },
      {
        id: 'gym',
        name: 'Iron Coast Beachfront Gym',
        wallColor: '#27272a',
        floorColor: '#1e293b',
        accent: '#f97316',
        shopType: 'gym',
        actionLabel: 'Train Strength, Stamina & Sprint Speed',
        returnPos: [161, 0, -86],
        staffOutfit: { jacket: '#dc2626', shirt: '#ffffff' },
      },
      {
        id: 'nightclub',
        name: 'Club Mirage VIP Lounge',
        wallColor: '#130724',
        floorColor: '#0f0720',
        accent: '#c084fc',
        shopType: 'nightclub',
        actionLabel: 'Order VIP Drinks & Lounge Service',
        returnPos: [99, 0, 118],
        staffOutfit: { jacket: '#7e22ce', shirt: '#f472b6' },
      },
      {
        id: 'realty',
        name: 'Solana Realty & Brokerage',
        wallColor: '#f1f5f9',
        floorColor: '#334155',
        accent: '#34d399',
        shopType: 'realty',
        actionLabel: 'Buy Luxury Properties & Collect Income',
        returnPos: [-34, 0, 9],
        staffOutfit: { jacket: '#065f46', shirt: '#ffffff' },
      },
      {
        id: 'safehouse',
        name: 'Paloma Bluff Safehouse Villa',
        wallColor: '#faf6ef',
        floorColor: '#92400e',
        accent: '#2dd4bf',
        shopType: 'safehouse',
        actionLabel: 'Safehouse Vault, Rest, Heal & Hangar Access',
        returnPos: [214, 2.2, -268],
        staffOutfit: { jacket: '#0f766e', shirt: '#ffffff' },
      },
      {
        id: 'pawn',
        name: 'Bayside Pawn & Fence',
        wallColor: '#291c14',
        floorColor: '#1c1917',
        accent: '#f43f5e',
        shopType: 'pawn',
        actionLabel: 'Fence Stolen Loot (Cash Out Dirty Loot)',
        returnPos: [-145, 0, 264],
        staffOutfit: { jacket: '#881337', shirt: '#18181b' },
      },
      {
        id: 'surplus',
        name: 'Fort Gate Tactical Surplus',
        wallColor: '#363d34',
        floorColor: '#27272a',
        accent: '#84cc16',
        shopType: 'surplus',
        actionLabel: 'Buy Combat Trauma Kits & Spec-Ops Rations',
        returnPos: [-210, 0, 215],
        staffOutfit: { jacket: '#3f4a3c', shirt: '#18181b' },
      },
      {
        id: 'flight_school',
        name: 'Solana Aviation Charter',
        wallColor: '#e0f2fe',
        floorColor: '#334155',
        accent: '#38bdf8',
        shopType: 'flight_school',
        actionLabel: 'Purchase & Launch Planes / Jets / Helicopters',
        returnPos: [-10, 0, 332],
        staffOutfit: { jacket: '#0369a1', shirt: '#ffffff' },
      },
      {
        id: 'arcade',
        name: 'Neon Coast Arcade',
        wallColor: '#1e1b4b',
        floorColor: '#09090b',
        accent: '#22d3ee',
        shopType: 'arcade',
        actionLabel: 'Order Arcade Fuel & Prizes',
        returnPos: [-195, 0, 264],
        staffOutfit: { jacket: '#312e81', shirt: '#22d3ee' },
      },
    ];

    specs.forEach((s, idx) => {
      const ox = idx * 42;
      const oy = -80;
      const oz = 0;
      const w = s.id === 'nightclub' ? 22 : 16;
      const d = s.id === 'nightclub' ? 22 : 16;
      const h = s.id === 'nightclub' ? 6.8 : 5.5;

      const room = new THREE.Group();
      room.position.set(ox, oy, oz);

      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.4, d),
        new THREE.MeshStandardMaterial({
          color: s.floorColor,
          roughness: s.id === 'nightclub' || s.id === 'jewelry' ? 0.18 : 0.65,
          metalness: s.id === 'nightclub' ? 0.45 : 0.1,
        })
      );
      floor.position.y = -0.2;
      floor.receiveShadow = true;

      const ceiling = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.3, d),
        new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 })
      );
      ceiling.position.y = h;

      const wallMat = new THREE.MeshStandardMaterial({ color: s.wallColor, roughness: 0.78 });
      const backW = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), wallMat);
      backW.position.set(0, h / 2, -d / 2);
      const frontW = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), wallMat);
      frontW.position.set(0, h / 2, d / 2);
      const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wallMat);
      leftW.position.set(-w / 2, h / 2, 0);
      const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wallMat);
      rightW.position.set(w / 2, h / 2, 0);

      // Counter or Reception Desk
      const counterMat = new THREE.MeshStandardMaterial({
        color: s.id === 'nightclub' ? '#292524' : s.accent,
        roughness: 0.42,
        metalness: 0.22,
      });
      const counter = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.15, 1.4), counterMat);
      counter.position.set(0, 0.58, -3.5);

      // Realistic painted steel exit door
      const doorMat = new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 0.46, metalness: 0.35 });
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.3), doorMat);
      door.position.set(0, 1.4, d / 2 - 0.3);

      // Warm architectural overhead interior light
      const light = new THREE.PointLight(s.id === 'nightclub' ? '#fed7aa' : '#fff8eb', 18, 28, 1.4);
      light.position.set(0, h - 0.8, 0);

      // Extra themed props inside shops
      const propMat = new THREE.MeshStandardMaterial({ color: '#52525b', roughness: 0.55, metalness: 0.25 });
      for (const side of [-(w / 2 - 2.6), w / 2 - 2.6]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 5.5), propMat);
        shelf.position.set(side, 1.1, -1.5);
        room.add(shelf);
      }

      if (s.id === 'nightclub') {
        // Polished dark hardwood lounge floor + warm tungsten spotlights
        const danceMat = new THREE.MeshStandardMaterial({
          color: '#3f2e24',
          roughness: 0.28,
          metalness: 0.14,
        });
        const danceFloor = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.08, 6.5), danceMat);
        danceFloor.position.set(0, 0.04, 2.2);
        room.add(danceFloor);

        const discoA = new THREE.PointLight('#fbbf24', 14, 18, 1.6);
        discoA.position.set(-4, 5.2, 2);
        const discoB = new THREE.PointLight('#fdba74', 14, 18, 1.6);
        discoB.position.set(4, 5.2, 2);
        room.add(discoA, discoB);
        this.clubLights.push(discoA, discoB);

        const dancerColors = [
          { j: '#334155', sh: '#e2e8f0', p: '#18181b' },
          { j: '#57534e', sh: '#fafaf9', p: '#1c1917' },
          { j: '#7f1d1d', sh: '#f5f5f4', p: '#18181b' },
          { j: '#92400e', sh: '#18181b', p: '#27272a' },
        ];
        dancerColors.forEach((dc, di) => {
          const rig = createCharacterRig(
            { jacketColor: dc.j, shirtColor: dc.sh, pantsColor: dc.p, shoeColor: '#f8fafc', hairColor: '#1c1917', hatColor: null },
            false
          );
          rig.root.position.set((di - 1.5) * 2.1, 0, 2.2 + (di % 2 === 0 ? -1.1 : 1.1));
          rig.root.rotation.y = Math.PI;
          room.add(rig.root);
          this.clubDancers.push(rig);
        });
      } else if (s.id === 'gym') {
        // Weight benches & barbell racks inside Iron Coast Gym
        const rackMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4, metalness: 0.6 });
        for (const gx of [-3.5, 3.5]) {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 2.2), propMat);
          bench.position.set(gx, 0.3, 1.5);
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), rackMat);
          bar.rotation.z = Math.PI / 2;
          bar.position.set(gx, 1.2, 0.8);
          room.add(bench, bar);
        }
      }

      // Staff NPC behind counter (except apartment & safehouse)
      if (s.id !== 'apartment' && s.id !== 'safehouse') {
        const staffRig = createCharacterRig(
          {
            jacketColor: s.staffOutfit.jacket,
            shirtColor: s.staffOutfit.shirt,
            pantsColor: '#1e293b',
            shoeColor: '#09090b',
            hairColor: '#292524',
            hatColor: null,
          },
          false
        );
        staffRig.root.position.set(0, 0, -5.2);
        room.add(staffRig.root);
      }

      room.add(floor, ceiling, backW, frontW, leftW, rightW, counter, door, light);
      this.interiorGroup.add(room);

      this.interiors.set(s.id, {
        id: s.id,
        name: s.name,
        origin: new THREE.Vector3(ox, oy, oz),
        spawnPos: new THREE.Vector3(ox, oy, oz + d / 2 - 2.6),
        exitDoorPos: new THREE.Vector3(ox, oy, oz + d / 2 - 1.2),
        counterPos: new THREE.Vector3(ox, oy, oz - 1.5),
        counterActionLabel: s.actionLabel,
        shopType: s.shopType,
        returnPos: new THREE.Vector3(...s.returnPos),
        width: w,
        depth: d,
      });

      this.interiorColliders.set(s.id, [
        { id: `${s.id}_n`, minX: ox - w / 2, maxX: ox + w / 2, minY: oy, maxY: oy + h, minZ: oz - d / 2 - 1, maxZ: oz - d / 2 + 0.5 },
        { id: `${s.id}_s`, minX: ox - w / 2, maxX: ox + w / 2, minY: oy, maxY: oy + h, minZ: oz + d / 2 - 0.5, maxZ: oz + d / 2 + 1 },
        { id: `${s.id}_w`, minX: ox - w / 2 - 1, maxX: ox - w / 2 + 0.5, minY: oy, maxY: oy + h, minZ: oz - d / 2, maxZ: oz + d / 2 },
        { id: `${s.id}_e`, minX: ox + w / 2 - 0.5, maxX: ox + w / 2 + 1, minY: oy, maxY: oy + h, minZ: oz - d / 2, maxZ: oz + d / 2 },
        { id: `${s.id}_ctr`, minX: ox - 3.3, maxX: ox + 3.3, minY: oy, maxY: oy + 1.3, minZ: oz - 4.3, maxZ: oz - 2.7 },
      ]);
    });
  }

  private buildWorldExpansion() {
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.78, metalness: 0.08 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.36, metalness: 0.72 });
    const sandMat = new THREE.MeshStandardMaterial({ map: this.textures.beachSand, roughness: 0.88, metalness: 0.02 });
    const turfMat = new THREE.MeshStandardMaterial({ map: this.textures.grassTurf, roughness: 0.9, metalness: 0.02 });
    const canyonRockMat = new THREE.MeshStandardMaterial({ color: '#8c6d52', roughness: 0.93, metalness: 0.03 });
    const whiteSteelMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.32, metalness: 0.35 });
    const hullWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22, metalness: 0.15 });
    const hullNavyMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.28, metalness: 0.2 });
    const sailMat = new THREE.MeshStandardMaterial({ color: '#fafaf9', roughness: 0.72, side: THREE.DoubleSide });
    this.disposableMats.push(
      concreteMat,
      railMat,
      sandMat,
      turfMat,
      canyonRockMat,
      whiteSteelMat,
      hullWhiteMat,
      hullNavyMat,
      sailMat
    );

    // 1. EMERALD CAY CAUSEWAY BRIDGE (x = 186..316, z = 24)
    const bridgeSpan = new THREE.Mesh(new THREE.BoxGeometry(102, 0.7, 14.5), concreteMat);
    bridgeSpan.position.set(255, 1.45, 24);
    bridgeSpan.castShadow = true;
    bridgeSpan.receiveShadow = true;
    this.worldGroup.add(bridgeSpan);

    const bridgeRoad = new THREE.Mesh(new THREE.PlaneGeometry(100, 12.6), this.roadMaterial);
    bridgeRoad.rotation.x = -Math.PI / 2;
    bridgeRoad.position.set(255, 1.82, 24);
    bridgeRoad.receiveShadow = true;
    this.worldGroup.add(bridgeRoad);

    // West & East sloped approach decks
    const westRamp = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.6, 14.2), concreteMat);
    westRamp.position.set(196, 0.72, 24);
    westRamp.rotation.z = Math.atan2(1.8, 20);
    westRamp.receiveShadow = true;
    const eastRamp = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.6, 14.2), concreteMat);
    eastRamp.position.set(311, 1.32, 24);
    eastRamp.rotation.z = -Math.atan2(0.4, 14);
    eastRamp.receiveShadow = true;
    this.worldGroup.add(westRamp, eastRamp);

    // Steel Bridge Guardrails & Piers
    for (const gz of [17.0, 31.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(106, 0.85, 0.35), railMat);
      rail.position.set(255, 2.22, gz);
      rail.castShadow = true;
      this.worldGroup.add(rail);
    }
    for (let px = 212; px <= 298; px += 21.5) {
      for (const pz of [19.2, 28.8]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 7.5, 10), concreteMat);
        pier.position.set(px, -2.2, pz);
        pier.castShadow = true;
        this.worldGroup.add(pier);
      }
      // Coastal bridge lamppost
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8), railMat);
      post.position.set(px, 4.4, 17.2);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.25), this.lampBulbMaterial);
      bulb.position.set(px, 6.95, 18.0);
      this.worldGroup.add(post, bulb);
    }

    // 2. EMERALD CAY OFFSHORE ISLAND (x = 300..495, z = -135..225)
    const islandSand = new THREE.Mesh(new THREE.BoxGeometry(198, 5.2, 366), sandMat);
    islandSand.position.set(398, -1.65, 45);
    islandSand.receiveShadow = true;
    const islandTurf = new THREE.Mesh(new THREE.BoxGeometry(172, 1.1, 336), turfMat);
    islandTurf.position.set(398, 0.86, 45);
    islandTurf.receiveShadow = true;
    this.worldGroup.add(islandSand, islandTurf);

    // Emerald Cay Coastal Resort Loop Road
    const islandRoadSpecs = [
      { x: 356, z: 45, w: 12, l: 256, rot: 0 },
      { x: 446, z: 45, w: 12, l: 256, rot: 0 },
      { x: 401, z: -82, w: 12, l: 102, rot: Math.PI / 2 },
      { x: 401, z: 172, w: 12, l: 102, rot: Math.PI / 2 },
      { x: 334, z: 24, w: 12, l: 48, rot: Math.PI / 2 },
    ];
    for (const r of islandRoadSpecs) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.l), this.roadMaterial);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = r.rot;
      mesh.position.set(r.x, 1.44, r.z);
      mesh.receiveShadow = true;
      this.worldGroup.add(mesh);
    }

    // Resort Villas & Beach Pavilion on Emerald Cay
    const cayVillas = [
      { id: 'cay_villa_1', x: 402, z: -28, w: 22, h: 11, d: 18, tint: '#f3ece0' },
      { id: 'cay_villa_2', x: 402, z: 72, w: 24, h: 13, d: 20, tint: '#ece6db' },
      { id: 'cay_villa_3', x: 402, z: 126, w: 20, h: 10, d: 18, tint: '#e7e1d7' },
      { id: 'cay_club', x: 468, z: 18, w: 18, h: 9, d: 28, tint: '#f0e6d8' },
    ];
    for (const v of cayVillas) {
      this.addBuilding({
        id: v.id,
        x: v.x,
        z: v.z,
        w: v.w,
        h: v.h + 1.4,
        d: v.d,
        style: 'villa',
        tintHex: v.tint,
        roofType: 'artdeco_crown',
        accentColor: '#9a7e5c',
      });
    }
    this.addNeonSign('EMERALD CAY RESORT', 'OFFSHORE ISLAND • CLUB & MARINA', 350, 6.2, 12, -Math.PI / 2, '#1f2b29', '#e2d2b5', 11, 2.6);

    // Palm Trees on Emerald Cay
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f35', roughness: 0.92 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#2b6b3a', roughness: 0.78 });
    this.disposableMats.push(palmTrunkMat, palmLeafMat);
    const cayPalmCoords = [
      [322, -62], [322, -16], [322, 68], [322, 132], [322, 186],
      [472, -68], [472, -18], [472, 68], [472, 136], [472, 188],
      [378, -108], [424, -108], [378, 198], [424, 198],
    ];
    for (const [px, pz] of cayPalmCoords) {
      const palm = new THREE.Group();
      palm.position.set(px, 1.4, pz);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 8.2, 6), palmTrunkMat);
      tr.position.y = 4.1;
      tr.rotation.z = 0.06;
      tr.castShadow = true;
      palm.add(tr);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.4, 4), palmLeafMat);
        frond.position.set(0.35, 8.1, 0);
        frond.rotation.z = Math.PI * 0.42;
        frond.rotation.y = (f / 6) * Math.PI * 2;
        palm.add(frond);
      }
      this.worldGroup.add(palm);
    }

    // Mega Channel Stunt Ramp on Emerald Cay aiming back across the bay!
    const rampMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.55, metalness: 0.25 });
    this.disposableMats.push(rampMat);
    const cayRamp = { id: 'ramp_emerald_bay', name: 'Emerald Bay Mega Jump', x: 312, z: -44, yaw: -Math.PI / 2, width: 10, length: 18, height: 5.2 };
    this.stuntRamps.push(cayRamp);
    const cayRampMesh = new THREE.Mesh(new THREE.BoxGeometry(cayRamp.width, 0.7, cayRamp.length), rampMat);
    cayRampMesh.position.set(cayRamp.x, 1.4 + cayRamp.height * 0.42, cayRamp.z);
    cayRampMesh.rotation.y = cayRamp.yaw;
    cayRampMesh.rotation.x = -Math.atan2(cayRamp.height, cayRamp.length);
    cayRampMesh.castShadow = true;
    cayRampMesh.receiveShadow = true;
    this.worldGroup.add(cayRampMesh);

    // 3. NORTH CANYON EXPRESSWAY & WIND TURBINE RIDGE (z = -740..-240)
    for (const ex of [-160, 0]) {
      const hwy = new THREE.Mesh(new THREE.PlaneGeometry(16, 480), this.roadMaterial);
      hwy.rotation.x = -Math.PI / 2;
      hwy.position.set(ex, 0.025, -485);
      hwy.receiveShadow = true;
      this.worldGroup.add(hwy);
    }
    // Upper Canyon Scenic Crossway at z = -700 & mid connector at z = -480
    for (const ez of [-480, -700]) {
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(16, 200), this.roadMaterial);
      cross.rotation.x = -Math.PI / 2;
      cross.rotation.z = Math.PI / 2;
      cross.position.set(-80, 0.03, ez);
      cross.receiveShadow = true;
      this.worldGroup.add(cross);
    }

    // North Canyon Sandstone Buttes & Scenic Ridge Hills
    const butteSpots = [
      { x: -82, z: -380, r: 42, h: 24 },
      { x: -82, z: -590, r: 48, h: 32 },
      { x: 96, z: -430, r: 54, h: 28 },
      { x: 112, z: -610, r: 62, h: 36 },
      { x: -255, z: -490, r: 56, h: 34 },
      { x: -245, z: -660, r: 60, h: 38 },
      { x: -75, z: -765, r: 74, h: 42 },
    ];
    for (const b of butteSpots) {
      const butte = new THREE.Mesh(new THREE.ConeGeometry(b.r, b.h, 8), canyonRockMat);
      butte.position.set(b.x, b.h * 0.44 - 1, b.z);
      butte.castShadow = true;
      butte.receiveShadow = true;
      this.worldGroup.add(butte);
    }

    // 6 Giant Animated Wind Turbines on North Canyon Ridge
    const turbineSpots = [
      { x: -82, z: -365, y: 12 },
      { x: -82, z: -575, y: 15 },
      { x: 92, z: -420, y: 14 },
      { x: 108, z: -598, y: 18 },
      { x: -242, z: -485, y: 16 },
      { x: 46, z: -685, y: 8 },
    ];
    for (let i = 0; i < turbineSpots.length; i++) {
      const ts = turbineSpots[i];
      const turbine = new THREE.Group();
      turbine.position.set(ts.x, ts.y, ts.z);
      turbine.rotation.y = 0.35 + (i % 3) * 0.14;

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.15, 34, 10), whiteSteelMat);
      mast.position.y = 17;
      mast.castShadow = true;
      const nacelle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 5.2), whiteSteelMat);
      nacelle.position.set(0, 34, 0.4);
      turbine.add(mast, nacelle);

      const rotorHub = new THREE.Group();
      rotorHub.position.set(0, 34, 3.1);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 10), whiteSteelMat);
      cone.rotation.x = Math.PI / 2;
      rotorHub.add(cone);
      for (let b = 0; b < 3; b++) {
        const bladeWrap = new THREE.Group();
        bladeWrap.rotation.z = (b / 3) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.65, 14.5, 0.2), whiteSteelMat);
        blade.position.y = 7.6;
        blade.castShadow = true;
        bladeWrap.add(blade);
        rotorHub.add(bladeWrap);
      }
      turbine.add(rotorHub);
      this.windTurbineBlades.push(rotorHub);
      this.worldGroup.add(turbine);
    }

    // North Canyon Launch Ramp
    const canyonRamp = { id: 'ramp_north_canyon', name: 'North Canyon Launch', x: 0, z: -540, yaw: Math.PI, width: 10, length: 18, height: 4.8 };
    this.stuntRamps.push(canyonRamp);
    const canyonRampMesh = new THREE.Mesh(new THREE.BoxGeometry(canyonRamp.width, 0.7, canyonRamp.length), rampMat);
    canyonRampMesh.position.set(canyonRamp.x, canyonRamp.height * 0.42, canyonRamp.z);
    canyonRampMesh.rotation.y = canyonRamp.yaw;
    canyonRampMesh.rotation.x = -Math.atan2(canyonRamp.height, canyonRamp.length);
    canyonRampMesh.castShadow = true;
    canyonRampMesh.receiveShadow = true;
    this.worldGroup.add(canyonRampMesh);

    // 4. ANIMATED FLOATING SAILBOATS & COASTAL YACHTS ON OCEAN SWELLS
    const boatSpots = [
      { x: 258, z: -72, yaw: 0.4, yacht: false },
      { x: 274, z: 96, yaw: -0.6, yacht: true },
      { x: 248, z: 175, yaw: 0.9, yacht: false },
      { x: 342, z: -175, yaw: -0.3, yacht: true },
      { x: 525, z: 32, yaw: 1.2, yacht: false },
      { x: 266, z: -158, yaw: 0.25, yacht: false },
    ];
    boatSpots.forEach((bs, idx) => {
      const boat = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(bs.yacht ? 3.8 : 2.6, 1.3, bs.yacht ? 11.5 : 8.2),
        idx % 2 === 0 ? hullWhiteMat : hullNavyMat
      );
      hull.position.y = 0.4;
      hull.castShadow = true;
      const bow = new THREE.Mesh(
        new THREE.ConeGeometry(bs.yacht ? 1.9 : 1.3, 3.2, 4),
        idx % 2 === 0 ? hullWhiteMat : hullNavyMat
      );
      bow.rotation.x = Math.PI / 2;
      bow.rotation.y = Math.PI / 4;
      bow.position.set(0, 0.45, bs.yacht ? 7.2 : 5.4);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(bs.yacht ? 2.8 : 1.7, bs.yacht ? 1.8 : 0.9, bs.yacht ? 5.2 : 2.8),
        hullWhiteMat
      );
      cabin.position.set(0, bs.yacht ? 1.8 : 1.3, -0.5);
      boat.add(hull, bow, cabin);

      if (!bs.yacht) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 9.2, 6), railMat);
        mast.position.set(0, 5.2, 0.6);
        const sail = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7.6, 3), sailMat);
        sail.position.set(0, 5.4, -0.8);
        sail.scale.set(0.14, 1, 1);
        boat.add(mast, sail);
      }

      boat.position.set(bs.x, WATER_LEVEL, bs.z);
      boat.rotation.y = bs.yaw;
      this.worldGroup.add(boat);
      this.floatingBoats.push({ group: boat, baseX: bs.x, baseZ: bs.z, baseYaw: bs.yaw, phase: idx * 1.15 });
    });

    // Markers for new regions
    this.markers.push(
      {
        id: 'm_emerald_cay',
        name: 'Emerald Cay Island Resort',
        district: 'emerald_cay',
        x: 382,
        y: 1.4,
        z: 24,
        kind: 'safehouse',
        color: '#10b981',
      },
      {
        id: 'm_north_canyon',
        name: 'North Canyon Expressway',
        district: 'north_canyon',
        x: 0,
        y: 0,
        z: -480,
        kind: 'airport',
        color: '#f59e0b',
      }
    );
  }

  public getWaterSurfaceHeightAt(x: number, z: number): number {
    const t = this.waterUniforms.uTime.value;
    const lx = x - 360;
    const ly = -(z + 60);
    const wave1 = Math.sin(lx * 0.075 + t * 1.65) * 0.24;
    const wave2 = Math.cos(ly * 0.065 + t * 1.2) * 0.18;
    const wave3 = Math.sin((lx + ly) * 0.12 - t * 2.1) * 0.09;
    return WATER_LEVEL + wave1 + wave2 + wave3;
  }

  public checkStuntRamp(x: number, z: number): string | null {
    for (const r of this.stuntRamps) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.yaw);
      const sin = Math.sin(-r.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.55 && lz >= r.length * 0.15 && lz <= r.length * 0.6) {
        return r.name;
      }
    }
    return null;
  }

  public groundHeightAt(x: number, z: number, insideInterior: InteriorId | null = null): number {
    if (insideInterior) return -80;

    // Underground Parking Garage floor & ramp
    if (x >= -76 && x <= -36 && z >= -76 && z <= -40) {
      return -3.8;
    }
    if (x >= -61 && x <= -51 && z > -40 && z <= -26) {
      const t = (z - -40) / 14;
      return -3.8 * (1 - t);
    }

    // Paloma Bluff Safehouse Compound plateau + sloped driveway ramp
    if (x >= 184 && x <= 325 && z >= -368 && z <= -192) {
      return 2.2;
    }
    if (x >= 160 && x < 184 && z >= -248 && z <= -232) {
      return ((x - 160) / 24) * 2.2;
    }

    // Stunt Jump Ramps elevation
    for (const r of this.stuntRamps) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.yaw);
      const sin = Math.sin(-r.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.54 && Math.abs(lz) <= r.length * 0.5) {
        const t = (lz + r.length * 0.5) / r.length;
        const baseY =
          r.id === 'ramp_emerald_bay'
            ? 1.4
            : x < -252 && z < 138
            ? this.forestBaseHeight(x, z)
            : 0;
        return baseY + Math.max(0, Math.min(1, t)) * r.height;
      }
    }

    // Emerald Cay Causeway Bridge deck & smooth ramps (z = 16.5..31.5)
    if (z >= 16.5 && z <= 31.5 && x >= 186 && x <= 318) {
      if (x < 206) return ((x - 186) / 20) * 1.8;
      if (x <= 304) return 1.8;
      return 1.8 - ((x - 304) / 14) * 0.4;
    }

    // Emerald Cay Offshore Island plateau & sandy shoreline
    if (x >= 292 && x <= 506 && z >= -146 && z <= 236) {
      const dxIn = Math.min(x - 292, 506 - x);
      const dzIn = Math.min(z - -146, 236 - z);
      const edgeDist = Math.min(dxIn, dzIn);
      if (edgeDist >= 18) return 1.4;
      return THREE.MathUtils.lerp(-2.2, 1.4, edgeDist / 18);
    }

    // Pinecrest Coastal Forest rolling hills (x < -252, z < 138)
    if (x < -252 && z < 138) {
      return this.forestBaseHeight(x, z);
    }

    // Golden Dunes Cape & Lighthouse Point rolling sand dunes (x >= 185, z >= 180)
    if (x >= 185 && x <= 278 && z >= 180 && z <= 450) {
      const fadeX = Math.max(0, 1 - Math.abs(x - 224) / 56);
      const dunes = (Math.sin(x * 0.09) * Math.cos(z * 0.065) * 2.4 + 2.5) * fadeX;
      return Math.max(-0.4, dunes);
    }

    // Golden Coast Beach gentle slope into Ocean
    if (x > 202) {
      const slope = -0.075 * (x - 202);
      return Math.max(-4.2, slope);
    }

    return 0;
  }

  private forestBaseHeight(x: number, z: number): number {
    const edgeBlend = THREE.MathUtils.clamp((-252 - x) / 38, 0, 1);
    const northBlend = THREE.MathUtils.clamp((138 - z) / 36, 0, 1);
    const hills =
      (Math.sin(x * 0.024) * 3.8 + Math.cos(z * 0.022) * 3.4 + Math.sin((x + z) * 0.015) * 2.6 + 4.8) *
      edgeBlend *
      northBlend;
    return Math.max(0, hills);
  }

  public getDistrictAt(x: number, z: number): { id: DistrictId; name: string } {
    for (const d of DISTRICT_ZONES) {
      if (d.id === 'highway') continue;
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        return { id: d.id, name: d.name };
      }
    }
    return { id: 'highway', name: 'Coastal Expressway' };
  }

  public resolveCircleCollision(
    x: number,
    y: number,
    z: number,
    radius: number,
    insideInterior: InteriorId | null,
    isFlying = false
  ): { x: number; z: number; collided: boolean } {
    let rx = x;
    let rz = z;
    let collided = false;

    const list = insideInterior
      ? this.interiorColliders.get(insideInterior) || []
      : this.colliders;

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (y + 1.6 < c.minY || y > c.maxY) continue;
      const closestX = Math.max(c.minX, Math.min(rx, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const dLeft = Math.abs(rx - c.minX);
          const dRight = Math.abs(c.maxX - rx);
          const dTop = Math.abs(rz - c.minZ);
          const dBot = Math.abs(c.maxZ - rz);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) rx = c.minX - radius;
          else if (m === dRight) rx = c.maxX + radius;
          else if (m === dTop) rz = c.minZ - radius;
          else rz = c.maxZ + radius;
        }
      }
    }

    // Expanded Solana Bay bounds (Emerald Cay + North Canyon + wide Pacific airspace)
    if (!insideInterior) {
      const minX = isFlying ? -980 : -610;
      const maxX = isFlying ? 980 : 548;
      const minZ = isFlying ? -1050 : -755;
      const maxZ = isFlying ? 920 : 620;
      if (rx < minX) { rx = minX; collided = true; }
      if (rx > maxX) { rx = maxX; collided = true; }
      if (rz < minZ) { rz = minZ; collided = true; }
      if (rz > maxZ) { rz = maxZ; collided = true; }
    }

    return { x: rx, z: rz, collided };
  }

  public update(dt: number, elapsed: number) {
    this.waterUniforms.uTime.value = elapsed;
    this.roadUniforms.uTime.value = elapsed;
    this.textures.waterNormal.offset.x = (elapsed * 0.036) % 1;
    this.textures.waterNormal.offset.y = (elapsed * 0.024) % 1;

    // Animated Military Radar, Lighthouse Beacon, Watchtower Searchlights & North Canyon Wind Turbines
    if (this.radarDish) {
      this.radarDish.rotation.y += dt * 0.9;
    }
    if (this.lighthouseBeam) {
      this.lighthouseBeam.rotation.y += dt * 0.85;
    }
    for (let i = 0; i < this.watchtowerBeams.length; i++) {
      this.watchtowerBeams[i].rotation.y = Math.sin(elapsed * 0.7 + i * 1.5) * 1.1;
    }
    for (let i = 0; i < this.windTurbineBlades.length; i++) {
      this.windTurbineBlades[i].rotation.z -= dt * (1.55 + (i % 3) * 0.32);
    }

    // Buoyant Floating Sailboats & Coastal Yachts riding live ocean swells
    for (let i = 0; i < this.floatingBoats.length; i++) {
      const b = this.floatingBoats[i];
      const waveY = this.getWaterSurfaceHeightAt(b.baseX, b.baseZ);
      const waveFront = this.getWaterSurfaceHeightAt(b.baseX + Math.sin(b.baseYaw) * 3.5, b.baseZ + Math.cos(b.baseYaw) * 3.5);
      const waveSide = this.getWaterSurfaceHeightAt(b.baseX + Math.cos(b.baseYaw) * 2.2, b.baseZ - Math.sin(b.baseYaw) * 2.2);
      b.group.position.y = waveY - 0.12;
      b.group.rotation.x = THREE.MathUtils.clamp((waveY - waveFront) * 0.22, -0.18, 0.18);
      b.group.rotation.z = THREE.MathUtils.clamp((waveSide - waveY) * 0.28 + Math.sin(elapsed * 1.1 + b.phase) * 0.04, -0.22, 0.22);
    }

    // Traffic light cycle (every 9 seconds)
    this.trafficTimer += dt;
    if (this.trafficTimer >= 9) {
      this.trafficTimer = 0;
      this.nsGreen = !this.nsGreen;
      for (const s of this.trafficSignals) {
        (s.meshNSGreen.material as THREE.MeshStandardMaterial).emissiveIntensity = this.nsGreen ? 1.8 : 0;
        (s.meshNSRed.material as THREE.MeshStandardMaterial).emissiveIntensity = this.nsGreen ? 0 : 1.8;
        (s.meshEWGreen.material as THREE.MeshStandardMaterial).emissiveIntensity = this.nsGreen ? 0 : 1.8;
        (s.meshEWRed.material as THREE.MeshStandardMaterial).emissiveIntensity = this.nsGreen ? 1.8 : 0;
      }
    }

    // Gentle pulse on mission/waypoint rings
    if (this.missionBeacon.visible) {
      const s = 1 + Math.sin(elapsed * 3.5) * 0.12;
      this.missionBeacon.scale.set(s, 1, s);
    }
    if (this.waypointBeacon.visible) {
      const s = 1 + Math.cos(elapsed * 3.0) * 0.12;
      this.waypointBeacon.scale.set(s, 1, s);
    }

    // Animate rolling Golden Coast shoreline surf waves washing smoothly onto the wet sand
    this.palmWindUniforms.uTime.value = elapsed;
    for (let i = 0; i < this.surfWaves.length; i++) {
      const sw = this.surfWaves[i];
      const progress = (elapsed * sw.speed + sw.phase) % 1;
      // Travel shoreward from x = 238 -> x = 213.5, curling slightly higher mid-surf, then flattening into foam wash
      const xPos = THREE.MathUtils.lerp(238, 213.5, progress);
      const crestLift = Math.sin(progress * Math.PI) * 0.32;
      const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.72 ? (1 - progress) / 0.28 : 1;
      sw.mesh.position.set(xPos, WATER_LEVEL + 0.04 + crestLift * 0.55, sw.zCenter + Math.sin(elapsed * 0.4 + i) * 1.5);
      sw.mesh.scale.set(2.2 + progress * 2.1, 0.22 + crestLift * 0.85, 1);
      sw.mat.opacity = alpha * 0.52;
    }

    // Animate Club Mirage disco lights & live dancing crowd!
    if (this.interiorGroup.visible && this.clubLights.length >= 2) {
      this.clubLights[0].position.x = Math.sin(elapsed * 2.6) * 5;
      this.clubLights[1].position.x = -Math.sin(elapsed * 2.2) * 5;
      this.clubLights[0].intensity = 18 + Math.sin(elapsed * 6.5) * 10;
      this.clubLights[1].intensity = 18 + Math.cos(elapsed * 6.5) * 10;
      for (let i = 0; i < this.clubDancers.length; i++) {
        animateCharacterRig(this.clubDancers[i], elapsed * 2.1 + i * 1.4, 0, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
          emote: 'dance',
        });
      }
    }
  }

  public dispose() {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTex.forEach((t) => t.dispose());
  }
}
