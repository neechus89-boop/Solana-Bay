import * as THREE from 'three';
import { SurfaceRayHit, WATER_LEVEL, WorldManager } from './WorldManager';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { CameraController } from './CameraController';
import { InputState, lerpAngle } from './PlayerController';
import { RockDrakeState } from './types';

export interface DrakeDashTargetInfo {
  valid: boolean;
  distance: number;
  isWall: boolean;
  hasStamina: boolean;
}

interface FeatherPlumeRef {
  mesh: THREE.Mesh;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  flareRotX: number;
  flareRotY: number;
  flareRotZ: number;
  baseScaleY: number;
  flareScaleY: number;
}

let _drakeScaleTex: THREE.CanvasTexture | null = null;
let _drakeFeatherTex: THREE.CanvasTexture | null = null;

function getRockDrakeTextures() {
  if (_drakeScaleTex && _drakeFeatherTex) {
    return { scales: _drakeScaleTex, feather: _drakeFeatherTex };
  }

  // Iridescent Aberration-inspired obsidian-teal reptilian scale hide
  const c1 = document.createElement('canvas');
  c1.width = 256;
  c1.height = 256;
  const ctx1 = c1.getContext('2d');
  if (ctx1) {
    ctx1.fillStyle = '#15222c';
    ctx1.fillRect(0, 0, 256, 256);
    const rows = 18;
    const cols = 16;
    const rw = 256 / cols;
    const rh = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = c * rw + (r % 2 === 0 ? 0 : rw * 0.5);
        const cy = r * rh;
        const lum = 22 + Math.floor(Math.random() * 24);
        const teal = 38 + Math.floor(Math.random() * 34);
        const blue = 52 + Math.floor(Math.random() * 38);
        ctx1.fillStyle = `rgb(${lum}, ${teal}, ${blue})`;
        ctx1.beginPath();
        ctx1.ellipse(cx, cy, rw * 0.54, rh * 0.62, 0, 0, Math.PI * 2);
        ctx1.fill();
        ctx1.strokeStyle = 'rgba(8, 14, 20, 0.72)';
        ctx1.lineWidth = 1.1;
        ctx1.stroke();
        // Subtle specular ridge highlight on top of each scale
        ctx1.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx1.beginPath();
        ctx1.ellipse(cx, cy - rh * 0.16, rw * 0.28, rh * 0.16, 0, 0, Math.PI * 2);
        ctx1.fill();
      }
    }
  }
  _drakeScaleTex = new THREE.CanvasTexture(c1);
  _drakeScaleTex.colorSpace = THREE.SRGBColorSpace;
  _drakeScaleTex.wrapS = THREE.RepeatWrapping;
  _drakeScaleTex.wrapT = THREE.RepeatWrapping;
  _drakeScaleTex.repeat.set(2.5, 2.5);

  // Bioluminescent layered drake feather plume texture (deep cobalt -> cyan -> luminous gold/magenta tips)
  const c2 = document.createElement('canvas');
  c2.width = 128;
  c2.height = 256;
  const ctx2 = c2.getContext('2d');
  if (ctx2) {
    const grad = ctx2.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0.0, '#172554');
    grad.addColorStop(0.45, '#0e7490');
    grad.addColorStop(0.78, '#22d3ee');
    grad.addColorStop(1.0, '#a855f7');
    ctx2.fillStyle = grad;
    ctx2.fillRect(0, 0, 128, 256);

    // Central rachis shaft
    ctx2.strokeStyle = '#0f172a';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(64, 256);
    ctx2.lineTo(64, 6);
    ctx2.stroke();

    // Angled feather barbs
    ctx2.strokeStyle = 'rgba(224, 242, 254, 0.35)';
    ctx2.lineWidth = 1.4;
    for (let y = 16; y < 248; y += 7) {
      ctx2.beginPath();
      ctx2.moveTo(64, y);
      ctx2.lineTo(10, y - 14);
      ctx2.moveTo(64, y);
      ctx2.lineTo(118, y - 14);
      ctx2.stroke();
    }
  }
  _drakeFeatherTex = new THREE.CanvasTexture(c2);
  _drakeFeatherTex.colorSpace = THREE.SRGBColorSpace;

  return { scales: _drakeScaleTex, feather: _drakeFeatherTex };
}

function createFeatherBladeGeometry(width: number, length: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.62, length * 0.38, width * 0.36, length * 0.82);
  shape.quadraticCurveTo(width * 0.1, length * 0.96, 0, length);
  shape.quadraticCurveTo(-width * 0.1, length * 0.96, -width * 0.36, length * 0.82);
  shape.quadraticCurveTo(-width * 0.62, length * 0.38, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.0125);
  return geo;
}

// Pre-allocated scratch math helpers (zero GC in render loop!)
const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _tmpV1 = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();
const _tmpV3 = new THREE.Vector3();
const _wallUp = new THREE.Vector3();
const _wallRight = new THREE.Vector3();
const _basisRight = new THREE.Vector3();
const _basisUp = new THREE.Vector3();
const _basisFwd = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class RockDrakeManager {
  public readonly root = new THREE.Group();
  // Spawn right near the player's Neon Boardwalk starting street beside tall climbable skyscrapers!
  public readonly position = new THREE.Vector3(134, 0, 26);
  public readonly velocity = new THREE.Vector3();
  public readonly orientationQuat = new THREE.Quaternion();
  public yaw = -Math.PI * 0.35;

  public state: RockDrakeState = 'GROUND';
  public isRidden = false;
  public isGrounded = true;
  public stamina = 100;
  public readonly maxStamina = 100;
  public speedKmh = 0;
  public glideSpeed = 0;
  public glidePitchDeg = 0;
  public isStalling = false;
  public readonly boundingSphere = new THREE.Sphere(new THREE.Vector3(134, 1.5, 26), 6.2);

  // Target-Dash state & live raycast lock
  public dashTargetHit: SurfaceRayHit | null = null;
  public dashTargetInfo: DrakeDashTargetInfo | null = null;
  private readonly dashStaminaCost = 18;
  private dashDest = new THREE.Vector3();
  private dashDestNormal = new THREE.Vector3(0, 1, 0);
  private dashDestIsWall = false;
  private dashDestTopY = 20;
  private dashDestBounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
  private dashTimer = 0;
  private dashCooldown = 0;

  // Wall climbing surface state
  private climbNormal = new THREE.Vector3(0, 0, 1);
  private climbForward = new THREE.Vector3(0, 1, 0);
  private climbTopY = 30;
  private climbBounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
  private climbDetachCooldown = 0;
  private isClimbingMoving = false;

  // Articulated 3D Rock Drake Hierarchy
  private bodyPivot = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private neckGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private jawGroup = new THREE.Group();
  private riderAnchor = new THREE.Object3D();
  private contactShadow!: THREE.Mesh;

  private flShoulder = new THREE.Group();
  private flForearm = new THREE.Group();
  private frShoulder = new THREE.Group();
  private frForearm = new THREE.Group();
  private blHip = new THREE.Group();
  private blShin = new THREE.Group();
  private brHip = new THREE.Group();
  private brShin = new THREE.Group();
  private tailSegments: THREE.Group[] = [];

  // Animated Feathered Crests & Gliding Wing-Frills
  private featherPlumes: FeatherPlumeRef[] = [];
  private leftMembrane!: THREE.Mesh;
  private rightMembrane!: THREE.Mesh;
  private featherMat!: THREE.MeshStandardMaterial;
  private membraneMat!: THREE.MeshStandardMaterial;
  private featherFlare = 0;

  // Input edge triggers & animation timers
  private animPhase = 0;
  private stepAccum = 0;
  private windVfxAccum = 0;
  private spaceWasPressed = false;
  private roarTimer = 0;
  private callActiveTimer = 0;
  private glideBankRoll = 0;
  private glideVisualPitch = 0;
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    this.buildProceduralRockDrake();
    this.orientationQuat.setFromAxisAngle(_worldUp, this.yaw);
    this.root.position.copy(this.position);
    this.root.quaternion.copy(this.orientationQuat);
    scene.add(this.root);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.disposableMats.push(mat);
    return mat;
  }

  private registerPlume(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    pos: [number, number, number],
    baseRot: [number, number, number],
    flareRot: [number, number, number],
    baseScaleY = 0.72,
    flareScaleY = 1.25
  ) {
    const mesh = new THREE.Mesh(geo, this.featherMat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(baseRot[0], baseRot[1], baseRot[2]);
    mesh.scale.set(1, baseScaleY, 1);
    parent.add(mesh);
    this.featherPlumes.push({
      mesh,
      baseRotX: baseRot[0],
      baseRotY: baseRot[1],
      baseRotZ: baseRot[2],
      flareRotX: flareRot[0],
      flareRotY: flareRot[1],
      flareRotZ: flareRot[2],
      baseScaleY,
      flareScaleY,
    });
  }

  private buildProceduralRockDrake() {
    const tex = getRockDrakeTextures();

    const scaleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#203849',
        map: tex.scales,
        roughness: 0.74,
        metalness: 0.08,
      })
    );
    const dorsalPlateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#13202d',
        roughness: 0.44,
        metalness: 0.24,
      })
    );
    const bellyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#4c6d7a',
        roughness: 0.86,
        metalness: 0.04,
      })
    );
    const clawMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#111318',
        roughness: 0.26,
        metalness: 0.22,
      })
    );
    const saddleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#3b2b22',
        roughness: 0.82,
        metalness: 0.12,
      })
    );
    const strapMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.32,
        metalness: 0.78,
      })
    );
    const eyeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#f59e0b',
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.05,
      })
    );
    const slitMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#050507',
        roughness: 0.15,
      })
    );
    const toothMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f1f5f9',
        roughness: 0.35,
      })
    );
    this.featherMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        map: tex.feather,
        emissive: '#0ea5e9',
        emissiveIntensity: 0.42,
        roughness: 0.46,
        metalness: 0.14,
        side: THREE.DoubleSide,
      })
    );
    this.membraneMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#164e63',
        emissive: '#0284c7',
        emissiveIntensity: 0.24,
        roughness: 0.58,
        metalness: 0.05,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
      })
    );

    // Ground contact shadow disc (hidden when airborne or climbing walls)
    const shadowGeo = this.trackGeo(new THREE.CircleGeometry(2.15, 22));
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.04;
    this.root.add(this.contactShadow);

    this.root.add(this.bodyPivot);

    // ---- SLEEK MUSCULAR LIZARD TORSO (bottom-center grounded via limb heights ~1.18m) ----
    this.torsoGroup.position.set(0, 1.18, 0);
    this.bodyPivot.add(this.torsoGroup);

    // Deep muscular chest / ribcage (primary silhouette)
    const chestGeo = this.trackGeo(new THREE.SphereGeometry(0.64, 18, 14));
    const chest = new THREE.Mesh(chestGeo, scaleMat);
    chest.scale.set(0.95, 0.82, 1.48);
    chest.position.set(0, 0.06, 0.48);
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torsoGroup.add(chest);

    // Tapered sleek abdomen & hip haunches
    const waistGeo = this.trackGeo(new THREE.CapsuleGeometry(0.45, 1.15, 8, 14));
    const waist = new THREE.Mesh(waistGeo, scaleMat);
    waist.rotation.x = Math.PI / 2;
    waist.scale.set(0.98, 1.0, 0.78);
    waist.position.set(0, -0.02, -0.45);
    waist.castShadow = true;
    this.torsoGroup.add(waist);

    // Pale armored belly plates
    const bellyGeo = this.trackGeo(new THREE.SphereGeometry(0.5, 14, 10));
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.scale.set(0.84, 0.48, 2.2);
    belly.position.set(0, -0.24, 0.05);
    this.torsoGroup.add(belly);

    // Dorsal armored osteoderm spine ridge plates
    const ridgeGeo = this.trackGeo(new THREE.ConeGeometry(0.14, 0.34, 5));
    for (let i = 0; i < 7; i++) {
      const ridge = new THREE.Mesh(ridgeGeo, dorsalPlateMat);
      const zPos = 1.05 - i * 0.34;
      const yPos = 0.46 - Math.abs(i - 2) * 0.025;
      ridge.position.set(0, yPos, zPos);
      ridge.rotation.x = -0.42;
      ridge.scale.set(0.85, 1.0 - i * 0.05, 1.5);
      this.torsoGroup.add(ridge);
    }

    // Tactical ARK-style Drake Rider Saddle + Shoulder Perch
    const saddleGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 0.14, 0.78));
    const saddle = new THREE.Mesh(saddleGeo, saddleMat);
    saddle.position.set(0, 0.48, 0.12);
    saddle.rotation.x = -0.08;
    const saddleBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.28, 0.14)), saddleMat);
    saddleBack.position.set(0, 0.6, -0.22);
    saddleBack.rotation.x = -0.25;
    const girthStrap = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.54, 0.035, 6, 18)), strapMat);
    girthStrap.scale.set(1.06, 0.88, 1.0);
    girthStrap.position.set(0, 0.02, 0.16);
    this.torsoGroup.add(saddle, saddleBack, girthStrap);

    // Rider perch sits directly astride the saddle
    this.riderAnchor.position.set(0, 0.52, 0.14);
    this.torsoGroup.add(this.riderAnchor);

    // ---- ARCHED REPTILIAN NECK & HORNED FEATHERED HEAD ----
    this.neckGroup.position.set(0, 0.22, 1.18);
    this.torsoGroup.add(this.neckGroup);

    const neckMesh = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.32, 0.68, 8, 12)), scaleMat);
    neckMesh.rotation.x = Math.PI * 0.36;
    neckMesh.position.set(0, 0.22, 0.34);
    neckMesh.castShadow = true;
    this.neckGroup.add(neckMesh);

    const throatMesh = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 12, 10)), bellyMat);
    throatMesh.scale.set(0.85, 0.65, 1.4);
    throatMesh.position.set(0, 0.06, 0.34);
    this.neckGroup.add(throatMesh);

    this.headGroup.position.set(0, 0.48, 0.72);
    this.neckGroup.add(this.headGroup);

    // Angular predator cranium + tapered snout
    const skull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.56, 0.36, 0.62)), scaleMat);
    skull.position.set(0, 0.06, 0.14);
    skull.castShadow = true;
    this.headGroup.add(skull);

    const snout = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.29, 0.74, 6)), scaleMat);
    snout.rotation.x = Math.PI / 2;
    snout.scale.set(0.95, 1.0, 0.62);
    snout.position.set(0, 0.02, 0.74);
    snout.castShadow = true;
    this.headGroup.add(snout);

    // Brow ridges, horns, glowing golden-amber eyes & slit pupils
    const hornGeo = this.trackGeo(new THREE.ConeGeometry(0.065, 0.44, 6));
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.075, 10, 8));
    const slitGeo = this.trackGeo(new THREE.BoxGeometry(0.022, 0.11, 0.04));
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 0.09, 0.46)), dorsalPlateMat);
      brow.position.set(side * 0.26, 0.18, 0.3);
      brow.rotation.z = side * -0.18;
      this.headGroup.add(brow);

      const horn = new THREE.Mesh(hornGeo, clawMat);
      horn.position.set(side * 0.24, 0.25, -0.08);
      horn.rotation.set(-0.92, side * 0.24, side * -0.3);
      this.headGroup.add(horn);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.26, 0.09, 0.38);
      const slit = new THREE.Mesh(slitGeo, slitMat);
      slit.position.set(side * 0.31, 0.09, 0.41);
      this.headGroup.add(eye, slit);
    }

    // Hinged lower jaw + sharp raptorial fangs
    this.jawGroup.position.set(0, -0.1, 0.16);
    const lowerJaw = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.82)), bellyMat);
    lowerJaw.position.set(0, -0.02, 0.38);
    this.jawGroup.add(lowerJaw);

    const fangGeo = this.trackGeo(new THREE.ConeGeometry(0.028, 0.12, 5));
    for (const side of [-1, 1]) {
      for (let t = 0; t < 3; t++) {
        const upTooth = new THREE.Mesh(fangGeo, toothMat);
        upTooth.rotation.x = Math.PI;
        upTooth.position.set(side * (0.18 - t * 0.025), -0.12, 0.46 + t * 0.17);
        this.headGroup.add(upTooth);

        const lowTooth = new THREE.Mesh(fangGeo, toothMat);
        lowTooth.position.set(side * (0.15 - t * 0.022), 0.07, 0.34 + t * 0.16);
        this.jawGroup.add(lowTooth);
      }
    }
    this.headGroup.add(this.jawGroup);

    // ---- DISTINCT FEATHERED HEAD CREST (7 layered bioluminescent plumes fanning out on glide!) ----
    const headFeatherGeo = this.trackGeo(createFeatherBladeGeometry(0.24, 0.96));
    const crestAngles = [-0.95, -0.62, -0.3, 0, 0.3, 0.62, 0.95];
    crestAngles.forEach((ang, idx) => {
      const sideSign = Math.sign(ang);
      const centerFactor = 1 - Math.abs(idx - 3) / 3.5;
      this.registerPlume(
        this.headGroup,
        headFeatherGeo,
        [ang * 0.32, 0.16 + centerFactor * 0.12, -0.08 - Math.abs(ang) * 0.05],
        [-1.32 - Math.abs(ang) * 0.12, sideSign * 0.12, -ang * 0.32],
        [-0.45 - centerFactor * 0.14, sideSign * 0.32, -ang * 1.12],
        0.74 + centerFactor * 0.18,
        1.15 + centerFactor * 0.28
      );
    });

    // ---- CLAWED FORE-LIMBS + GLIDING WING-FRILLS & PATAGIUM MEMBRANES ----
    const wingFeatherGeo = this.trackGeo(createFeatherBladeGeometry(0.32, 1.42));
    const memGeo = this.trackGeo(new THREE.PlaneGeometry(1.38, 1.18, 2, 2));

    const buildForeLimb = (side: -1 | 1, shoulderGrp: THREE.Group, forearmGrp: THREE.Group) => {
      shoulderGrp.position.set(side * 0.56, -0.02, 0.84);
      this.torsoGroup.add(shoulderGrp);

      const upper = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.19, 0.58, 6, 10)), scaleMat);
      upper.position.set(side * 0.12, -0.34, -0.06);
      upper.rotation.set(0.28, 0, side * -0.18);
      shoulderGrp.add(upper);

      forearmGrp.position.set(side * 0.22, -0.64, -0.16);
      shoulderGrp.add(forearmGrp);

      const lower = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.15, 0.62, 6, 10)), scaleMat);
      lower.position.set(0, -0.32, 0.16);
      lower.rotation.set(-0.42, 0, 0);
      forearmGrp.add(lower);

      // Splayed 3-clawed climbing forefoot
      const paw = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.12, 0.36)), dorsalPlateMat);
      paw.position.set(0, -0.58, 0.36);
      forearmGrp.add(paw);
      const clawGeo = this.trackGeo(new THREE.ConeGeometry(0.042, 0.28, 5));
      for (const cOff of [-0.11, 0, 0.11]) {
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(cOff, -0.61, 0.58);
        claw.rotation.x = Math.PI * 0.58;
        claw.rotation.z = -cOff * 1.4;
        forearmGrp.add(claw);
      }

      // Forearm Wing-Frill Feather Fan (5 sweeping gliding blades that tuck sleekly on ground & flare wide in air!)
      for (let f = 0; f < 5; f++) {
        const t = f / 4;
        this.registerPlume(
          forearmGrp,
          wingFeatherGeo,
          [side * 0.1, -0.12 - t * 0.44, 0.04 + t * 0.22],
          [-1.48, side * (0.14 + t * 0.12), side * (-0.28 - t * 0.14)],
          [-0.95 - t * 0.34, side * (0.18 - t * 0.2), side * (-1.38 - t * 0.26)],
          0.42 + t * 0.14,
          1.08 + (1 - Math.abs(t - 0.45)) * 0.44
        );
      }

      // Translucent gliding patagium membrane attached along outer forearm
      const membrane = new THREE.Mesh(memGeo, this.membraneMat);
      membrane.position.set(side * 0.62, -0.26, -0.22);
      membrane.rotation.set(-Math.PI * 0.46, 0, side * -0.12);
      membrane.scale.set(0.18, 0.45, 1);
      forearmGrp.add(membrane);
      if (side === -1) this.leftMembrane = membrane;
      else this.rightMembrane = membrane;
    };

    buildForeLimb(-1, this.flShoulder, this.flForearm);
    buildForeLimb(1, this.frShoulder, this.frForearm);

    // ---- POWERFUL HIND LEGS WITH CLIMBING TALONS ----
    const buildHindLimb = (side: -1 | 1, hipGrp: THREE.Group, shinGrp: THREE.Group) => {
      hipGrp.position.set(side * 0.52, -0.04, -0.78);
      this.torsoGroup.add(hipGrp);

      const thigh = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.24, 0.56, 6, 10)), scaleMat);
      thigh.position.set(side * 0.08, -0.32, 0.08);
      thigh.rotation.set(-0.32, 0, side * -0.14);
      hipGrp.add(thigh);

      shinGrp.position.set(side * 0.14, -0.62, 0.22);
      hipGrp.add(shinGrp);

      const calf = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.15, 0.64, 6, 10)), scaleMat);
      calf.position.set(0, -0.32, -0.14);
      calf.rotation.set(0.38, 0, 0);
      shinGrp.add(calf);

      const foot = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.34, 0.12, 0.44)), dorsalPlateMat);
      foot.position.set(0, -0.58, -0.12);
      shinGrp.add(foot);
      const clawGeo = this.trackGeo(new THREE.ConeGeometry(0.046, 0.3, 5));
      for (const cOff of [-0.12, 0, 0.12]) {
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(cOff, -0.61, 0.14);
        claw.rotation.x = Math.PI * 0.56;
        shinGrp.add(claw);
      }
    };

    buildHindLimb(-1, this.blHip, this.blShin);
    buildHindLimb(1, this.brHip, this.brShin);

    // ---- 4-SEGMENT ARTICULATED WHIP TAIL WITH FEATHERED RUDDER FRILLS ----
    const tailFeatherGeo = this.trackGeo(createFeatherBladeGeometry(0.22, 0.92));
    let tailParent: THREE.Object3D = this.torsoGroup;
    const segSpecs = [
      { zOff: -1.04, rTop: 0.36, rBot: 0.26, len: 0.92 },
      { zOff: -0.84, rTop: 0.26, rBot: 0.18, len: 0.86 },
      { zOff: -0.78, rTop: 0.18, rBot: 0.11, len: 0.82 },
      { zOff: -0.74, rTop: 0.11, rBot: 0.035, len: 0.76 },
    ];
    segSpecs.forEach((spec, idx) => {
      const seg = new THREE.Group();
      seg.position.set(0, idx === 0 ? 0.04 : 0, spec.zOff);
      const mesh = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(spec.rBot, spec.rTop, spec.len, 10)),
        scaleMat
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.z = -spec.len * 0.48;
      mesh.castShadow = true;
      seg.add(mesh);

      // Paired lateral tail-rudder feather frills (flare wide horizontally while gliding!)
      if (idx >= 1) {
        const sScale = 0.72 + idx * 0.18;
        for (const side of [-1, 1]) {
          this.registerPlume(
            seg,
            tailFeatherGeo,
            [side * (spec.rTop * 0.78), 0.04, -spec.len * 0.45],
            [-1.52, side * 0.14, side * -0.22],
            [-1.38, side * 0.24, side * -1.36],
            0.52 * sScale,
            1.02 * sScale
          );
        }
      }

      tailParent.add(seg);
      tailParent = seg;
      this.tailSegments.push(seg);
    });
  }

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  public getRiderWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.riderAnchor.getWorldPosition(out);
    return out;
  }

  public mount(audio: AudioManager) {
    this.isRidden = true;
    this.callActiveTimer = 0;
    this.roarTimer = 0.75;
    this.spaceWasPressed = true; // Prevent accidental immediate jump/glide on mount
    audio.playDrakeCall();
  }

  public dismount(outExitPos: THREE.Vector3) {
    this.isRidden = false;
    this.dashTargetHit = null;
    this.dashTargetInfo = null;
    if (this.state === 'CLIMBING' || this.state === 'DASHING') {
      this.state = 'GROUND';
      this.isGrounded = false;
    } else if (this.state === 'GLIDING') {
      this.state = 'GROUND';
      this.isGrounded = false;
    }
    const sideX = Math.cos(this.yaw) * 2.4;
    const sideZ = -Math.sin(this.yaw) * 2.4;
    outExitPos.set(
      this.position.x + sideX,
      this.position.y + 1.4,
      this.position.z + sideZ
    );
  }

  /** Summon Rock Drake right beside the player from anywhere on the map */
  public callToPlayer(px: number, py: number, pz: number, world: WorldManager, audio: AudioManager) {
    if (this.isRidden) {
      this.roarTimer = 0.85;
      audio.playDrakeCall();
      return;
    }
    const dist = Math.hypot(px - this.position.x, pz - this.position.z);
    if (dist > 60) {
      const clear = world.findNearestClearPoint(px + 6, pz + 6, 2.2, 32);
      const gy = Math.max(world.groundHeightAt(clear.x, clear.z, null), py);
      this.position.set(clear.x, gy + 6, clear.z);
      this.velocity.set(0, -4, 0);
      this.state = 'GROUND';
      this.isGrounded = false;
    }
    this.callActiveTimer = 14;
    this.roarTimer = 0.9;
    audio.playDrakeCall();
  }

  /**
   * Right-Click handler while riding Rock Drake:
   * - If CLIMBING: detaches cleanly into airborne fall.
   * - If GROUND or GLIDING: checks nearby vertical wall/cliff and latches onto it in CLIMBING!
   */
  public handleRightClickClimb(world: WorldManager, audio: AudioManager, vfx: VFXManager): boolean {
    if (!this.isRidden) return false;

    if (this.state === 'CLIMBING') {
      // Detach cleanly from wall
      this.state = 'GROUND';
      this.isGrounded = false;
      this.climbDetachCooldown = 0.42;
      this.velocity.copy(this.climbNormal).multiplyScalar(6.5);
      this.velocity.y = 2.5;
      this.position.addScaledVector(this.climbNormal, 0.55);
      audio.playDrakeClawLatch();
      return true;
    }

    if (this.state === 'GROUND' || this.state === 'GLIDING') {
      const hit = world.findNearestClimbableSurface(
        this.position.x,
        this.position.y + 1.0,
        this.position.z,
        4.2
      );
      if (hit && hit.isWall) {
        this.latchOntoWall(hit, audio, vfx);
        return true;
      }
    }

    return false;
  }

  /**
   * Left-Click handler while riding Rock Drake:
   * - While GLIDING or CLIMBING: executes high-speed ARK Target Dash toward the aimed surface reticle!
   * - While GROUND: aggressive feathered drake bite/roar trill.
   */
  public handleLeftClickDash(
    audio: AudioManager,
    cameraCtrl: CameraController,
    vfx: VFXManager
  ): boolean {
    if (!this.isRidden) return false;

    if ((this.state === 'GLIDING' || this.state === 'CLIMBING') && this.dashCooldown <= 0) {
      const hit = this.dashTargetHit;
      if (hit && this.stamina >= this.dashStaminaCost) {
        this.stamina = Math.max(0, this.stamina - this.dashStaminaCost);
        this.dashDest.copy(hit.point);
        this.dashDestNormal.copy(hit.normal);
        this.dashDestIsWall = hit.isWall;
        this.dashDestTopY = hit.topY;
        this.dashDestBounds = {
          minX: hit.minX,
          maxX: hit.maxX,
          minZ: hit.minZ,
          maxZ: hit.maxZ,
        };
        this.state = 'DASHING';
        this.isGrounded = false;
        this.isStalling = false;
        this.dashTimer = 0;
        this.dashCooldown = 0.45;

        _tmpV1.copy(this.dashDest).sub(this.position).normalize();
        this.velocity.copy(_tmpV1).multiplyScalar(78);
        this.glideSpeed = 58;
        this.yaw = Math.atan2(_tmpV1.x, _tmpV1.z);

        audio.playDrakeDash();
        cameraCtrl.addShake(0.32);
        vfx.spawnCollisionSparks(this.position.x, this.position.y + 1.0, this.position.z, 8);
        return true;
      }
      return false;
    }

    if (this.state === 'GROUND' && this.roarTimer <= 0) {
      this.roarTimer = 0.8;
      audio.playDrakeCall();
      return true;
    }

    return false;
  }

  private latchOntoWall(hit: SurfaceRayHit, audio: AudioManager, vfx: VFXManager) {
    this.state = 'CLIMBING';
    this.isGrounded = false;
    this.isStalling = false;
    this.climbNormal.copy(hit.normal).normalize();
    this.climbTopY = hit.topY;
    this.climbBounds = {
      minX: hit.minX,
      maxX: hit.maxX,
      minZ: hit.minZ,
      maxZ: hit.maxZ,
    };

    // Place belly cleanly flush against wall surface
    this.position.set(
      hit.point.x + this.climbNormal.x * 0.72,
      Math.max(0.8, Math.min(hit.topY - 0.35, hit.point.y)),
      hit.point.z + this.climbNormal.z * 0.72
    );
    this.velocity.set(0, 0, 0);
    this.glideSpeed = 0;

    // Initialize climbing forward direction pointing upward along the wall
    this.climbForward.set(0, 1, 0);
    const dotUp = this.climbForward.dot(this.climbNormal);
    this.climbForward.addScaledVector(this.climbNormal, -dotUp);
    if (this.climbForward.lengthSq() < 0.001) {
      this.climbForward.set(0, 0, 1);
    } else {
      this.climbForward.normalize();
    }

    audio.playDrakeClawLatch();
    vfx.spawnCollisionSparks(hit.point.x, hit.point.y, hit.point.z, 6);
  }

  private startGliding(camera: THREE.PerspectiveCamera, audio: AudioManager, boostFromWall = false) {
    this.state = 'GLIDING';
    this.isGrounded = false;
    this.isStalling = false;
    camera.getWorldDirection(_camFwd).normalize();

    if (boostFromWall) {
      // Launch cleanly off the wall in the camera's aim direction directly into GLIDING!
      this.position.addScaledVector(this.climbNormal, 1.05);
      _tmpV1.copy(_camFwd).multiplyScalar(28).addScaledVector(this.climbNormal, 6.5);
      if (_tmpV1.y < 3.5) _tmpV1.y = Math.max(_tmpV1.y, 3.5);
      this.velocity.copy(_tmpV1);
      this.glideSpeed = Math.max(24, this.velocity.length());
      this.climbDetachCooldown = 0.35;
    } else {
      const currentSpeed = this.velocity.length();
      this.glideSpeed = THREE.MathUtils.clamp(Math.max(currentSpeed, 19.5), 18, 68);
      // Align initial velocity gracefully toward camera heading
      _tmpV1.set(_camFwd.x, THREE.MathUtils.clamp(_camFwd.y, -0.65, 0.25), _camFwd.z).normalize();
      this.velocity.copy(_tmpV1).multiplyScalar(this.glideSpeed);
    }

    this.yaw = Math.atan2(this.velocity.x, this.velocity.z);
    audio.playDrakeGlideOpen();
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    input: InputState,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager
  ) {
    if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);
    if (this.callActiveTimer > 0) this.callActiveTimer = Math.max(0, this.callActiveTimer - dt);
    if (this.climbDetachCooldown > 0) this.climbDetachCooldown = Math.max(0, this.climbDetachCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    const spaceJustPressed = input.jump && !this.spaceWasPressed;
    this.spaceWasPressed = input.jump;

    const terrainY = Math.max(WATER_LEVEL + 0.15, world.groundHeightAt(this.position.x, this.position.z, null));
    const roofY = world.getBuildingRoofHeightAt(this.position.x, this.position.z, this.position.y + 1.4);
    const supportY = Math.max(terrainY, roofY);

    if (!this.isRidden) {
      this.dashTargetHit = null;
      this.dashTargetInfo = null;
      this.updateUnmountedCompanion(dt, playerPos, supportY, world);
    } else {
      const camera = cameraCtrl.camera;
      camera.getWorldDirection(_camFwd).normalize();
      _camRight.crossVectors(_camFwd, _worldUp);
      if (_camRight.lengthSq() < 1e-4) _camRight.set(1, 0, 0);
      else _camRight.normalize();

      // Update Target-Dash camera-center raycast ONLY while GLIDING or CLIMBING
      if (this.state === 'GLIDING' || this.state === 'CLIMBING') {
        _camPos.copy(camera.position);
        // Start ray slightly past camera so it ignores drake itself
        _tmpV1.copy(_camPos).addScaledVector(_camFwd, 3.2);
        const hit = world.raycastSurface(_tmpV1, _camFwd, 3.5, 86);
        if (hit && hit.point.distanceTo(this.position) >= 5.5) {
          this.dashTargetHit = hit;
          this.dashTargetInfo = {
            valid: true,
            distance: Math.round(hit.point.distanceTo(this.position)),
            isWall: hit.isWall,
            hasStamina: this.stamina >= this.dashStaminaCost,
          };
        } else {
          this.dashTargetHit = null;
          this.dashTargetInfo = null;
        }
      } else {
        this.dashTargetHit = null;
        this.dashTargetInfo = null;
      }

      // ---- 4-STATE ARK ROCK DRAKE STATE MACHINE ----
      switch (this.state) {
        case 'GROUND':
          this.stepGroundState(dt, input, cameraCtrl, world, audio, vfx, supportY, spaceJustPressed);
          break;
        case 'GLIDING':
          this.stepGlidingState(dt, input, cameraCtrl, world, audio, vfx, supportY, spaceJustPressed);
          break;
        case 'CLIMBING':
          this.stepClimbingState(dt, input, cameraCtrl, world, audio, vfx, supportY, spaceJustPressed);
          break;
        case 'DASHING':
          this.stepDashingState(dt, cameraCtrl, world, audio, vfx, supportY);
          break;
      }
    }

    // Clamp world boundaries gracefully
    this.position.x = THREE.MathUtils.clamp(this.position.x, -2060, 2400);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -2010, 2010);

    this.speedKmh = this.velocity.length() * 3.6;

    // Animate procedural 3D Rock Drake body, limbs, tail & feathered crests/wing-frills!
    this.animateRockDrake(dt, elapsed);

    this.root.position.copy(this.position);
    this.root.quaternion.copy(this.orientationQuat);
    this.contactShadow.visible = this.state === 'GROUND' && this.isGrounded;
    this.boundingSphere.center.set(this.position.x, this.position.y + 1.4, this.position.z);
  }

  private updateUnmountedCompanion(
    dt: number,
    playerPos: THREE.Vector3,
    supportY: number,
    world: WorldManager
  ) {
    this.state = 'GROUND';
    this.isStalling = false;
    this.glideSpeed = 0;

    // Regenerate stamina when grounded
    if (this.isGrounded) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 26 * dt);
    }

    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);

    if (this.callActiveTimer > 0 && dist > 7.5) {
      const nx = dx / dist;
      const nz = dz / dist;
      const spd = dist > 26 ? 21 : 13;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, nx * spd, 7, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, nz * spd, 7, dt);
      this.yaw = lerpAngle(this.yaw, Math.atan2(nx, nz), 1 - Math.exp(-8 * dt));
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 9, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 9, dt);
      if (dist < 22 && dist > 2.2) {
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-2.8 * dt));
      }
    }

    this.velocity.y -= 26 * dt;
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= supportY) {
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    const res = world.resolveCircleCollision(
      this.position.x + this.velocity.x * dt,
      this.position.y + 0.6,
      this.position.z + this.velocity.z * dt,
      1.35,
      null
    );
    this.position.x = res.x;
    this.position.z = res.z;

    _targetQuat.setFromAxisAngle(_worldUp, this.yaw);
    this.orientationQuat.slerp(_targetQuat, 1 - Math.exp(-10 * dt));
  }

  private stepGroundState(
    dt: number,
    input: InputState,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    supportY: number,
    spaceJustPressed: boolean
  ) {
    this.isStalling = false;
    this.glidePitchDeg = 0;
    this.glideBankRoll = THREE.MathUtils.damp(this.glideBankRoll, 0, 8, dt);
    this.glideVisualPitch = THREE.MathUtils.damp(this.glideVisualPitch, 0, 8, dt);

    const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasInput = moveX !== 0 || moveZ !== 0;

    const fwdX = -Math.sin(cameraCtrl.yaw);
    const fwdZ = -Math.cos(cameraCtrl.yaw);
    const rightX = Math.cos(cameraCtrl.yaw);
    const rightZ = -Math.sin(cameraCtrl.yaw);

    let dirX = fwdX * moveZ + rightX * moveX;
    let dirZ = fwdZ * moveZ + rightZ * moveX;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.001) {
      dirX /= len;
      dirZ /= len;
    }

    // Regenerate stamina ONLY while grounded
    if (this.isGrounded) {
      const regenRate = !hasInput ? 28 : input.sprint ? 10 : 18;
      this.stamina = Math.min(this.maxStamina, this.stamina + regenRate * dt);
    }

    const maxSpeed = input.sprint ? 29.5 : 14.5;
    const targetVx = hasInput ? dirX * maxSpeed : 0;
    const targetVz = hasInput ? dirZ * maxSpeed : 0;
    const accel = this.isGrounded ? 11.5 : 2.6;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accel, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accel, dt);

    if (hasInput) {
      const desiredYaw = Math.atan2(dirX, dirZ);
      this.yaw = lerpAngle(this.yaw, desiredYaw, 1 - Math.exp(-(this.isGrounded ? 10.5 : 4.2) * dt));
    }

    // Jump when grounded, OR enter GLIDING when pressing Space while airborne!
    if (spaceJustPressed) {
      if (this.isGrounded) {
        this.velocity.y = input.sprint ? 16.5 : 13.8;
        if (hasInput) {
          this.velocity.x += dirX * 4.5;
          this.velocity.z += dirZ * 4.5;
        }
        this.isGrounded = false;
        audio.playKongLeap();
        vfx.spawnSandDust(this.position.x, this.position.y + 0.2, this.position.z);
      } else if (this.stamina > 4) {
        // Trigger ARK momentum gliding mid-air!
        this.startGliding(cameraCtrl.camera, audio, false);
        return;
      }
    }

    // Gravity & landing
    this.velocity.y -= 26.5 * dt;
    this.position.y += this.velocity.y * dt;

    if (this.position.y <= supportY) {
      if (!this.isGrounded && this.velocity.y < -14) {
        vfx.spawnSandDust(this.position.x, supportY + 0.2, this.position.z);
        audio.playDrakeClawLatch();
        cameraCtrl.addShake(0.22);
      }
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    const nextX = this.position.x + this.velocity.x * dt;
    const nextZ = this.position.z + this.velocity.z * dt;
    const resolved = world.resolveCircleCollision(nextX, this.position.y + 0.75, nextZ, 1.25, null);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    // Subtle ground step SFX
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.isGrounded && horizSpeed > 2.5) {
      this.stepAccum += dt * (input.sprint ? 4.4 : 2.8);
      if (this.stepAccum >= 1) {
        this.stepAccum = 0;
        audio.playFootstep();
      }
    }

    // Smooth upright orientation on ground (subtle pitch when airborne)
    const airPitch = this.isGrounded ? 0 : THREE.MathUtils.clamp(-this.velocity.y * 0.025, -0.35, 0.35);
    _euler.set(airPitch, this.yaw, 0, 'YXZ');
    _targetQuat.setFromEuler(_euler);
    this.orientationQuat.slerp(_targetQuat, 1 - Math.exp(-12 * dt));
  }

  private stepGlidingState(
    dt: number,
    input: InputState,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    supportY: number,
    spaceJustPressed: boolean
  ) {
    // Pressing Space again cancels glide into a normal fall!
    if (spaceJustPressed) {
      this.state = 'GROUND';
      this.isGrounded = false;
      this.isStalling = false;
      audio.playDrakeGlideOpen();
      return;
    }

    // Light stamina drain while gliding (never regens while airborne)
    this.stamina = Math.max(0, this.stamina - 2.6 * dt);
    if (this.stamina <= 0) {
      this.state = 'GROUND';
      this.isGrounded = false;
      this.isStalling = false;
      return;
    }

    // Camera look pitch drives ARK glide momentum:
    // lookPitch < 0 => diving downward (accelerates fast!)
    // lookPitch ~ 0 => level horizontal glide (converts dive momentum into massive distance!)
    // lookPitch > 0.16 => pitching upward (climbs while bleeding speed until stalling!)
    const lookPitch = Math.asin(THREE.MathUtils.clamp(_camFwd.y, -0.94, 0.94));
    this.glidePitchDeg = Math.round(THREE.MathUtils.radToDeg(lookPitch));

    const sinPitch = Math.sin(lookPitch);
    if (sinPitch < -0.05) {
      // Diving: strong gravity acceleration!
      this.glideSpeed += -sinPitch * 54 * dt;
      this.isStalling = false;
    } else if (sinPitch > 0.14) {
      // Climbing steeply: bleed airspeed until stall threshold!
      this.glideSpeed -= sinPitch * 36 * dt;
    } else {
      // Level glide: very gentle aerodynamic drag converts dive speed into long-distance horizontal glide!
      const cruiseSpeed = 23;
      if (this.glideSpeed > cruiseSpeed) {
        this.glideSpeed = THREE.MathUtils.damp(this.glideSpeed, cruiseSpeed, 0.28, dt);
      } else {
        this.glideSpeed = THREE.MathUtils.damp(this.glideSpeed, cruiseSpeed, 0.45, dt);
      }
    }

    // Optional slight forward push with W or airbrake with S
    if (input.backward) {
      this.glideSpeed = Math.max(9.5, this.glideSpeed - 16 * dt);
    }

    this.glideSpeed = THREE.MathUtils.clamp(this.glideSpeed, 7.5, 74);

    // Stall detection if pitched upward too steeply & airspeed drops too low
    if (this.glideSpeed < 11.5 && lookPitch > 0.12) {
      this.isStalling = true;
    } else if (this.glideSpeed > 15.5 || lookPitch < -0.08) {
      this.isStalling = false;
    }

    // Smoothly steer flight direction toward camera look + optional A/D bank nudge
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    _tmpV1.copy(_camFwd);
    if (steerInput !== 0) {
      _tmpV1.addScaledVector(_camRight, steerInput * 0.34).normalize();
    }

    if (this.isStalling) {
      // Stalled: nose drops and gravity pulls down until player pitches down to recover momentum
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _tmpV1.x * this.glideSpeed * 0.55, 2.5, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _tmpV1.z * this.glideSpeed * 0.55, 2.5, dt);
      this.velocity.y = Math.max(-24, this.velocity.y - 22 * dt);
    } else {
      const targetVx = _tmpV1.x * this.glideSpeed;
      const targetVz = _tmpV1.z * this.glideSpeed;
      // Aerodynamic lift keeps sink rate minimal at level pitch, climbs briefly when pitched up with speed
      const liftRatio = THREE.MathUtils.clamp((this.glideSpeed - 11) / 28, 0, 1.35);
      const naturalSink = THREE.MathUtils.lerp(-5.2, -1.25, Math.min(1, liftRatio));
      const pitchVy = _tmpV1.y * this.glideSpeed;
      const targetVy = lookPitch < -0.04 ? pitchVy : Math.min(pitchVy * liftRatio, 24) + naturalSink;

      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, 5.2, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, 5.2, dt);
      this.velocity.y = THREE.MathUtils.damp(this.velocity.y, targetVy, 5.8, dt);
    }

    const prevX = this.position.x;
    const prevZ = this.position.z;
    const nextX = prevX + this.velocity.x * dt;
    const nextY = this.position.y + this.velocity.y * dt;
    const nextZ = prevZ + this.velocity.z * dt;

    // Check if gliding directly into a vertical wall/cliff -> auto-latch into CLIMBING!
    const resolved = world.resolveCircleCollision(nextX, nextY + 0.85, nextZ, 1.25, null);
    if (resolved.collided && this.climbDetachCooldown <= 0) {
      const wallHit = world.findNearestClimbableSurface(resolved.x, nextY + 0.9, resolved.z, 2.4);
      if (wallHit && wallHit.isWall && nextY < wallHit.topY - 0.6) {
        this.latchOntoWall(wallHit, audio, vfx);
        return;
      }
    }

    this.position.set(resolved.x, nextY, resolved.z);

    // High-speed dive wind-streak VFX feedback!
    if (this.glideSpeed > 34) {
      this.windVfxAccum += dt;
      if (this.windVfxAccum > 0.08) {
        this.windVfxAccum = 0;
        vfx.spawnSandDust(
          this.position.x + (Math.random() - 0.5) * 1.4,
          this.position.y + 0.6 + (Math.random() - 0.5) * 0.6,
          this.position.z + (Math.random() - 0.5) * 1.4
        );
      }
    }

    // Touching ground or building roof smoothly lands into GROUND
    if (this.position.y <= supportY + 0.15 && this.velocity.y <= 1.5) {
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
      this.isStalling = false;
      this.state = 'GROUND';
      audio.playDrakeClawLatch();
      vfx.spawnSandDust(this.position.x, supportY + 0.2, this.position.z);
      if (this.glideSpeed > 30) {
        cameraCtrl.addShake(0.24);
      }
      return;
    }

    // Align 3D drake smoothly along its flight velocity with natural aerodynamic bank roll
    const desiredYaw = Math.atan2(this.velocity.x, this.velocity.z);
    let yawDiff = ((desiredYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.yaw = lerpAngle(this.yaw, desiredYaw, 1 - Math.exp(-9 * dt));

    const speedH = Math.hypot(this.velocity.x, this.velocity.z);
    const flightPitch = this.isStalling
      ? 0.42
      : THREE.MathUtils.clamp(-Math.atan2(this.velocity.y, Math.max(2, speedH)), -0.95, 0.95);
    this.glideVisualPitch = THREE.MathUtils.damp(this.glideVisualPitch, flightPitch, 8, dt);

    const targetRoll = THREE.MathUtils.clamp(-yawDiff * 1.85 - steerInput * 0.45, -0.78, 0.78);
    this.glideBankRoll = THREE.MathUtils.damp(this.glideBankRoll, targetRoll, 7, dt);

    _euler.set(this.glideVisualPitch, this.yaw, this.glideBankRoll, 'YXZ');
    _targetQuat.setFromEuler(_euler);
    this.orientationQuat.slerp(_targetQuat, 1 - Math.exp(-11 * dt));
  }

  private stepClimbingState(
    dt: number,
    input: InputState,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    supportY: number,
    spaceJustPressed: boolean
  ) {
    this.isStalling = false;
    this.glidePitchDeg = 0;

    // Space launches off the wall in the camera's aim direction directly into GLIDING!
    if (spaceJustPressed) {
      if (this.stamina > 3) {
        this.startGliding(cameraCtrl.camera, audio, true);
      } else {
        this.state = 'GROUND';
        this.isGrounded = false;
        this.velocity.copy(this.climbNormal).multiplyScalar(7);
      }
      return;
    }

    // Project camera forward and right onto the wall surface plane so W/S/A/D crawl intuitively!
    const n = this.climbNormal;
    _wallUp.copy(_camFwd).addScaledVector(n, -_camFwd.dot(n));
    if (_wallUp.lengthSq() < 0.04) {
      // Looking straight into/away from wall -> W climbs straight up
      _wallUp.copy(_worldUp).addScaledVector(n, -_worldUp.dot(n));
    }
    _wallUp.normalize();

    _wallRight.copy(_camRight).addScaledVector(n, -_camRight.dot(n));
    if (_wallRight.lengthSq() < 0.04) {
      _wallRight.crossVectors(_wallUp, n);
    }
    _wallRight.normalize();

    const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasInput = moveX !== 0 || moveZ !== 0;
    this.isClimbingMoving = hasInput;

    // Exact stamina rule: 0 drain when stationary (no regen), slow drain while moving on a wall!
    if (hasInput) {
      const climbDrain = input.sprint ? 6.8 : 4.2;
      this.stamina = Math.max(0, this.stamina - climbDrain * dt);
      if (this.stamina <= 0) {
        // Out of stamina -> detach and fall!
        this.state = 'GROUND';
        this.isGrounded = false;
        this.climbDetachCooldown = 0.5;
        this.velocity.copy(n).multiplyScalar(4.5);
        return;
      }
    }

    const climbSpeed = input.sprint ? 16.5 : 10.5;
    _tmpV1.set(0, 0, 0);
    if (hasInput) {
      _tmpV1.addScaledVector(_wallUp, moveZ).addScaledVector(_wallRight, moveX);
      if (_tmpV1.lengthSq() > 0.001) {
        _tmpV1.normalize();
        // Smoothly turn drake's climbing facing direction along surface tangent
        this.climbForward.lerp(_tmpV1, 1 - Math.exp(-10 * dt));
        this.climbForward.addScaledVector(n, -this.climbForward.dot(n));
        if (this.climbForward.lengthSq() > 0.001) this.climbForward.normalize();
      }
      this.velocity.copy(_tmpV1).multiplyScalar(climbSpeed);
    } else {
      this.velocity.set(0, 0, 0);
    }

    // Move along wall surface plane
    this.position.addScaledVector(this.velocity, dt);

    // Keep cleanly glued to surface, handle corner wraps / rooftop vaults / ground step-off
    if (this.position.y >= this.climbTopY - 0.15) {
      // Vault cleanly up onto the rooftop!
      this.position.x -= n.x * 1.45;
      this.position.z -= n.z * 1.45;
      this.position.y = this.climbTopY + 0.15;
      this.velocity.set(-n.x * 6, 3.5, -n.z * 6);
      this.state = 'GROUND';
      this.isGrounded = false;
      this.yaw = Math.atan2(-n.x, -n.z);
      audio.playDrakeClawLatch();
      return;
    }

    if (this.position.y <= supportY + 0.2 && this.velocity.y < -0.2) {
      // Climbed down onto solid ground -> transition cleanly to GROUND
      this.position.y = supportY;
      this.velocity.set(0, 0, 0);
      this.state = 'GROUND';
      this.isGrounded = true;
      this.yaw = Math.atan2(n.x, n.z);
      return;
    }

    // Refresh wall surface contact so drake stays attached even when wrapping around building edges!
    const refreshed = world.findNearestClimbableSurface(
      this.position.x - n.x * 0.5,
      this.position.y,
      this.position.z - n.z * 0.5,
      2.6
    );
    if (!refreshed) {
      // Crawled off the edge of the wall -> gracefully release into fall/glide!
      this.state = 'GROUND';
      this.isGrounded = false;
      this.climbDetachCooldown = 0.28;
      return;
    }

    // Smoothly adapt normal (allows wrapping around corners cleanly!)
    this.climbNormal.lerp(refreshed.normal, 1 - Math.exp(-14 * dt)).normalize();
    this.climbTopY = refreshed.topY;
    this.position.x = THREE.MathUtils.damp(
      this.position.x,
      refreshed.point.x + this.climbNormal.x * 0.72,
      18,
      dt
    );
    this.position.z = THREE.MathUtils.damp(
      this.position.z,
      refreshed.point.z + this.climbNormal.z * 0.72,
      18,
      dt
    );

    // Footstep claw tap while crawling
    if (hasInput) {
      this.stepAccum += dt * (input.sprint ? 5.2 : 3.4);
      if (this.stepAccum >= 1) {
        this.stepAccum = 0;
        audio.playFootstep();
      }
    }

    // Build orthonormal basis aligning drake's +Y (dorsal back) to climbNormal and +Z (snout) to climbForward!
    _basisUp.copy(this.climbNormal).normalize();
    _basisFwd.copy(this.climbForward).addScaledVector(_basisUp, -this.climbForward.dot(_basisUp));
    if (_basisFwd.lengthSq() < 0.001) {
      _basisFwd.set(0, 1, 0).addScaledVector(_basisUp, -_basisUp.y);
    }
    _basisFwd.normalize();
    _basisRight.crossVectors(_basisUp, _basisFwd).normalize();
    _basisFwd.crossVectors(_basisRight, _basisUp).normalize();

    _basisMat.makeBasis(_basisRight, _basisUp, _basisFwd);
    _targetQuat.setFromRotationMatrix(_basisMat);
    this.orientationQuat.slerp(_targetQuat, 1 - Math.exp(-14 * dt));
    this.yaw = Math.atan2(_basisFwd.x, _basisFwd.z);
  }

  private stepDashingState(
    dt: number,
    cameraCtrl: CameraController,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    supportY: number
  ) {
    this.dashTimer += dt;
    this.isStalling = false;

    _tmpV1.copy(this.dashDest).sub(this.position);
    const dist = _tmpV1.length();

    if (dist <= 2.4 || this.dashTimer > 1.55) {
      if (this.dashDestIsWall) {
        // Automatically latch onto the vertical target surface!
        const hit: SurfaceRayHit = {
          point: this.dashDest.clone(),
          normal: this.dashDestNormal.clone(),
          distance: 0,
          isWall: true,
          topY: this.dashDestTopY,
          minX: this.dashDestBounds.minX,
          maxX: this.dashDestBounds.maxX,
          minZ: this.dashDestBounds.minZ,
          maxZ: this.dashDestBounds.maxZ,
        };
        this.latchOntoWall(hit, audio, vfx);
        cameraCtrl.addShake(0.36);
      } else {
        // Land forcefully on ground / rooftop!
        const finalY = Math.max(supportY, this.dashDest.y);
        this.position.set(this.dashDest.x, finalY, this.dashDest.z);
        this.velocity.multiplyScalar(0.28);
        this.velocity.y = 0;
        this.state = 'GROUND';
        this.isGrounded = true;
        audio.playDrakeClawLatch();
        cameraCtrl.addShake(0.38);
        vfx.spawnSandDust(this.position.x, finalY + 0.25, this.position.z);
        vfx.spawnCollisionSparks(this.position.x, finalY + 0.4, this.position.z, 8);
      }
      return;
    }

    const dashSpeed = 82;
    _tmpV1.divideScalar(dist);
    this.velocity.copy(_tmpV1).multiplyScalar(dashSpeed);

    const stepDist = Math.min(dist, dashSpeed * dt);
    const nextX = this.position.x + _tmpV1.x * stepDist;
    const nextY = this.position.y + _tmpV1.y * stepDist;
    const nextZ = this.position.z + _tmpV1.z * stepDist;

    // Early mid-dash wall impact check so drake never clips through an intervening skyscraper
    if (this.dashTimer > 0.08 && dist > 3.2) {
      const res = world.resolveCircleCollision(nextX, nextY + 0.85, nextZ, 1.15, null);
      if (res.collided) {
        const earlyWall = world.findNearestClimbableSurface(res.x, nextY + 0.85, res.z, 2.5);
        if (earlyWall && earlyWall.isWall) {
          this.latchOntoWall(earlyWall, audio, vfx);
          cameraCtrl.addShake(0.34);
          return;
        }
      }
    }

    this.position.set(nextX, nextY, nextZ);

    // Pounce trail VFX
    this.windVfxAccum += dt;
    if (this.windVfxAccum > 0.04) {
      this.windVfxAccum = 0;
      vfx.spawnCollisionSparks(this.position.x, this.position.y + 0.9, this.position.z, 3);
    }

    // Orient drake nose-first directly along dash vector!
    const dashYaw = Math.atan2(_tmpV1.x, _tmpV1.z);
    const dashPitch = THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(_tmpV1.y, -0.95, 0.95)), -1.1, 1.1);
    this.yaw = dashYaw;
    _euler.set(dashPitch, dashYaw, 0, 'YXZ');
    _targetQuat.setFromEuler(_euler);
    this.orientationQuat.slerp(_targetQuat, 1 - Math.exp(-18 * dt));
  }

  private animateRockDrake(dt: number, elapsed: number) {
    const moveSpeed = this.velocity.length();
    const isGliding = this.state === 'GLIDING';
    const isClimbing = this.state === 'CLIMBING';
    const isDashing = this.state === 'DASHING';
    const isGroundMoving = this.state === 'GROUND' && this.isGrounded && moveSpeed > 1.2;

    // ---- 1. FEATHER CREST & WING-FRILL FLARE (flares wide on GLIDING/DASHING, tucks in on GROUND!) ----
    const diveBoost = isGliding ? THREE.MathUtils.clamp((this.glideSpeed - 22) / 38, 0, 0.28) : 0;
    const targetFlare = isDashing
      ? 1.18
      : isGliding
      ? 0.94 + diveBoost
      : isClimbing
      ? 0.24
      : this.roarTimer > 0
      ? 0.58
      : 0.0;

    this.featherFlare = THREE.MathUtils.damp(this.featherFlare, targetFlare, isGliding || isDashing ? 11 : 7, dt);

    // Subtle high-speed airstream shimmer & bioluminescent glow intensity on dive/dash!
    const windJitter = isGliding || isDashing ? Math.sin(elapsed * 42) * (0.025 + diveBoost * 0.06) : 0;
    const f = THREE.MathUtils.clamp(this.featherFlare + windJitter, 0, 1.25);

    this.featherMat.emissiveIntensity = 0.34 + f * 0.72 + (isDashing ? 0.5 : 0);
    this.membraneMat.opacity = THREE.MathUtils.clamp(0.12 + f * 0.78, 0.08, 0.88);

    const memScaleX = THREE.MathUtils.lerp(0.14, 1.15, Math.min(1.1, f));
    const memScaleY = THREE.MathUtils.lerp(0.35, 1.12, Math.min(1.1, f));
    this.leftMembrane.scale.set(memScaleX, memScaleY, 1);
    this.rightMembrane.scale.set(memScaleX, memScaleY, 1);

    for (let i = 0; i < this.featherPlumes.length; i++) {
      const p = this.featherPlumes[i];
      const flutter = isGliding || isDashing ? Math.sin(elapsed * 36 + i * 0.9) * 0.045 * f : 0;
      p.mesh.rotation.x = THREE.MathUtils.lerp(p.baseRotX, p.flareRotX, f) + flutter;
      p.mesh.rotation.y = THREE.MathUtils.lerp(p.baseRotY, p.flareRotY, f);
      p.mesh.rotation.z = THREE.MathUtils.lerp(p.baseRotZ, p.flareRotZ, f) + flutter * 0.6;
      const sy = THREE.MathUtils.lerp(p.baseScaleY, p.flareScaleY, f);
      p.mesh.scale.set(1, sy, 1);
    }

    // ---- 2. BODY, LIMBS, NECK & MULTI-SEGMENT TAIL KINEMATICS ----
    if (isGroundMoving) {
      this.animPhase += dt * (moveSpeed > 20 ? 15.5 : 9.2);
    } else if (isClimbing && this.isClimbingMoving) {
      this.animPhase += dt * 11.5;
    } else {
      this.animPhase += dt * 2.4;
    }

    const breathe = Math.sin(elapsed * 3.1) * 0.035;
    this.jawGroup.rotation.x = this.roarTimer > 0 ? 0.44 + Math.sin(elapsed * 22) * 0.06 : isDashing ? 0.34 : 0.04;

    if (isGliding || isDashing) {
      // Aerodynamic gliding / pouncing silhouette: forelimbs swept wide, hind legs streamlined back, tail straight rudder!
      this.bodyPivot.position.y = 0.08 + Math.sin(elapsed * 6) * 0.03;
      this.torsoGroup.rotation.set(isDashing ? 0.14 : 0.04, 0, 0);
      this.neckGroup.rotation.set(-0.18, 0, 0);
      this.headGroup.rotation.set(0.14, 0, 0);

      // Spread forearms outward horizontally to present gliding wing-frills
      this.flShoulder.rotation.set(-0.35, 0.25, -1.18);
      this.flForearm.rotation.set(0.18, 0, 0.15);
      this.frShoulder.rotation.set(-0.35, -0.25, 1.18);
      this.frForearm.rotation.set(0.18, 0, -0.15);

      // Hind legs tucked aerodynamically backward
      this.blHip.rotation.set(1.18, 0, -0.22);
      this.blShin.rotation.set(-0.38, 0, 0);
      this.brHip.rotation.set(1.18, 0, 0.22);
      this.brShin.rotation.set(-0.38, 0, 0);

      // Streamlined tail with slight high-speed rudder sway
      const rudder = -this.glideBankRoll * 0.32;
      for (let i = 0; i < this.tailSegments.length; i++) {
        this.tailSegments[i].rotation.y = rudder + Math.sin(elapsed * 9 - i * 0.7) * 0.05;
        this.tailSegments[i].rotation.x = 0.04;
      }
      return;
    }

    if (isClimbing) {
      // Lizard wall-crawling gait: belly close to wall, alternating splayed limbs gripping surface
      const s = this.isClimbingMoving ? Math.sin(this.animPhase) : 0;
      this.bodyPivot.position.y = -0.34;
      this.torsoGroup.rotation.set(0.02, s * 0.12, 0);
      this.neckGroup.rotation.set(-0.16, -s * 0.1, 0);
      this.headGroup.rotation.set(0.12, 0, 0);

      this.flShoulder.rotation.set(-0.45 + s * 0.52, 0, -0.58);
      this.flForearm.rotation.set(-0.35, 0, 0.32);
      this.frShoulder.rotation.set(-0.45 - s * 0.52, 0, 0.58);
      this.frForearm.rotation.set(-0.35, 0, -0.32);

      this.blHip.rotation.set(0.32 - s * 0.48, 0, -0.52);
      this.blShin.rotation.set(0.28, 0, 0.26);
      this.brHip.rotation.set(0.32 + s * 0.48, 0, 0.52);
      this.brShin.rotation.set(0.28, 0, -0.26);

      for (let i = 0; i < this.tailSegments.length; i++) {
        this.tailSegments[i].rotation.y = Math.sin(this.animPhase - i * 0.75) * (this.isClimbingMoving ? 0.22 : 0.06);
        this.tailSegments[i].rotation.x = 0.06;
      }
      return;
    }

    if (!this.isGrounded) {
      // Mid-air jump / free-fall pose
      this.bodyPivot.position.y = 0.05;
      this.torsoGroup.rotation.set(-0.12, 0, 0);
      this.neckGroup.rotation.set(-0.1, 0, 0);
      this.flShoulder.rotation.set(-0.68, 0, -0.25);
      this.flForearm.rotation.set(-0.42, 0, 0);
      this.frShoulder.rotation.set(-0.68, 0, 0.25);
      this.frForearm.rotation.set(-0.42, 0, 0);
      this.blHip.rotation.set(0.55, 0, -0.15);
      this.blShin.rotation.set(-0.25, 0, 0);
      this.brHip.rotation.set(0.55, 0, 0.15);
      this.brShin.rotation.set(-0.25, 0, 0);
      for (let i = 0; i < this.tailSegments.length; i++) {
        this.tailSegments[i].rotation.y = Math.sin(elapsed * 5 - i * 0.7) * 0.1;
        this.tailSegments[i].rotation.x = -0.06;
      }
      return;
    }

    if (isGroundMoving) {
      // Quadrupedal reptilian bounding gallop / sleek loping sprint
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);
      const fast = moveSpeed > 19;
      const stride = fast ? 0.78 : 0.52;

      this.bodyPivot.position.y = Math.abs(c) * (fast ? 0.24 : 0.12);
      this.torsoGroup.rotation.set(fast ? 0.08 + s * 0.07 : 0.03, s * 0.08, 0);
      this.neckGroup.rotation.set(fast ? 0.12 : -0.04, -s * 0.06, 0);
      this.headGroup.rotation.set(fast ? -0.1 : 0.04, 0, 0);

      // Diagonal reptilian trot (or bounding gallop when sprinting!)
      const flPhase = fast ? s : s;
      const frPhase = fast ? Math.sin(this.animPhase + 0.55) : -s;
      const blPhase = fast ? -s : -s;
      const brPhase = fast ? Math.sin(this.animPhase + Math.PI + 0.55) : s;

      this.flShoulder.rotation.set(flPhase * stride, 0, -0.14);
      this.flForearm.rotation.set(-0.25 + Math.max(0, flPhase) * 0.35, 0, 0);
      this.frShoulder.rotation.set(frPhase * stride, 0, 0.14);
      this.frForearm.rotation.set(-0.25 + Math.max(0, frPhase) * 0.35, 0, 0);

      this.blHip.rotation.set(blPhase * stride * 0.92, 0, -0.12);
      this.blShin.rotation.set(0.22 + Math.max(0, -blPhase) * 0.42, 0, 0);
      this.brHip.rotation.set(brPhase * stride * 0.92, 0, 0.12);
      this.brShin.rotation.set(0.22 + Math.max(0, -brPhase) * 0.42, 0, 0);

      for (let i = 0; i < this.tailSegments.length; i++) {
        this.tailSegments[i].rotation.y = Math.sin(this.animPhase - i * 0.8) * (fast ? 0.22 : 0.16);
        this.tailSegments[i].rotation.x = 0.03;
      }
      return;
    }

    // Grounded alert predator idle stance
    this.bodyPivot.position.y = breathe;
    this.torsoGroup.rotation.set(0.02 + breathe * 0.3, 0, 0);
    this.neckGroup.rotation.set(-0.08 + breathe * 0.5, Math.sin(elapsed * 0.85) * 0.14, 0);
    this.headGroup.rotation.set(0.06, Math.sin(elapsed * 1.1) * 0.12, 0);

    this.flShoulder.rotation.set(-0.06, 0, -0.16);
    this.flForearm.rotation.set(-0.14, 0, 0);
    this.frShoulder.rotation.set(-0.06, 0, 0.16);
    this.frForearm.rotation.set(-0.14, 0, 0);

    this.blHip.rotation.set(0.05, 0, -0.14);
    this.blShin.rotation.set(0.12, 0, 0);
    this.brHip.rotation.set(0.05, 0, 0.14);
    this.brShin.rotation.set(0.12, 0, 0);

    for (let i = 0; i < this.tailSegments.length; i++) {
      this.tailSegments[i].rotation.y = Math.sin(elapsed * 1.6 - i * 0.72) * (0.1 + i * 0.04);
      this.tailSegments[i].rotation.x = -0.02 + i * 0.015;
    }
  }

  public dispose() {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableGeos = [];
    this.disposableMats = [];
  }
}
