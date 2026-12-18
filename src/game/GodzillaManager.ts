import * as THREE from 'three';
import { WorldManager } from './WorldManager';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { CameraController } from './CameraController';
import { VehicleManager } from './VehicleManager';
import { InputState, lerpAngle } from './PlayerController';

export type GodzillaState = 'patrol' | 'follow' | 'charge' | 'atomic_breath' | 'nuclear_pulse' | 'ridden' | 'leap';

let _godzillaScaleTex: THREE.CanvasTexture | null = null;
let _godzillaBellyTex: THREE.CanvasTexture | null = null;

function getGodzillaTextures() {
  if (_godzillaScaleTex && _godzillaBellyTex) {
    return { scales: _godzillaScaleTex, belly: _godzillaBellyTex };
  }

  // Charcoal-obsidian + deep cosmic indigo scales for SpaceGodzilla
  const c1 = document.createElement('canvas');
  c1.width = 256;
  c1.height = 256;
  const ctx1 = c1.getContext('2d');
  if (ctx1) {
    ctx1.fillStyle = '#171528';
    ctx1.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        const ox = (y / 16) % 2 === 0 ? 0 : 8;
        const shade = 22 + Math.floor(Math.random() * 20);
        ctx1.fillStyle = `rgb(${shade + 4},${shade},${shade + 18})`;
        ctx1.fillRect(x + ox, y, 13, 13);
        ctx1.strokeStyle = '#090714';
        ctx1.lineWidth = 2;
        ctx1.strokeRect(x + ox, y, 13, 13);
      }
    }
  }
  _godzillaScaleTex = new THREE.CanvasTexture(c1);
  _godzillaScaleTex.colorSpace = THREE.SRGBColorSpace;
  _godzillaScaleTex.wrapS = THREE.RepeatWrapping;
  _godzillaScaleTex.wrapT = THREE.RepeatWrapping;
  _godzillaScaleTex.repeat.set(4, 4);

  // Ribbed ventral armor scutes (cosmic slate-indigo)
  const c2 = document.createElement('canvas');
  c2.width = 256;
  c2.height = 256;
  const ctx2 = c2.getContext('2d');
  if (ctx2) {
    ctx2.fillStyle = '#2d2642';
    ctx2.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 18) {
      ctx2.fillStyle = y % 36 === 0 ? '#3f355c' : '#2a233d';
      ctx2.fillRect(0, y, 256, 14);
      ctx2.fillStyle = '#141021';
      ctx2.fillRect(0, y + 14, 256, 4);
    }
  }
  _godzillaBellyTex = new THREE.CanvasTexture(c2);
  _godzillaBellyTex.colorSpace = THREE.SRGBColorSpace;
  _godzillaBellyTex.wrapS = THREE.RepeatWrapping;
  _godzillaBellyTex.wrapT = THREE.RepeatWrapping;
  _godzillaBellyTex.repeat.set(2, 4);

  return { scales: _godzillaScaleTex, belly: _godzillaBellyTex };
}

export class GodzillaManager {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(256, -1.6, 295);
  public readonly velocity = new THREE.Vector3();
  public yaw = Math.PI * 0.92;
  public state: GodzillaState = 'patrol';
  public isRidden = false;
  public isGrounded = true;
  public speedKmh = 0;
  public atomicCharge = 100; // 0..100
  public health = 5000;
  public maxHealth = 5000;
  public arenaMode = false;
  public readonly boundingSphere = new THREE.Sphere(new THREE.Vector3(256, 12, 295), 34);

  // Articulated SpaceGodzilla hierarchy (~28m tall)
  private bodyPivot = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private neckGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private jawGroup = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private leftHip = new THREE.Group();
  private leftShin = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightShin = new THREE.Group();
  private tailSegments: THREE.Group[] = [];
  private dorsalPlates: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; order: number }[] = [];
  private shoulderCrystals: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  private orbitCrystalGroup = new THREE.Group();
  private eyeMat!: THREE.MeshStandardMaterial;
  private riderAnchor = new THREE.Object3D();

  // 3D Corona Beam + Photon Pulse Ring
  private breathGroup = new THREE.Group();
  private breathOuterMesh!: THREE.Mesh;
  private breathCoreMesh!: THREE.Mesh;
  private breathMouthFlare!: THREE.Mesh;
  private pulseRingMesh!: THREE.Mesh;
  private pulseRingMat!: THREE.MeshBasicMaterial;

  // Timers & state
  private animPhase = 0;
  private chargeTimer = 0;
  private breathTimer = 0;
  private pulseTimer = 0;
  private pulseVfxAge = 0;
  private roarTimer = 0;
  private stepAccum = 0;
  private breathCooldown = 0;
  private pulseCooldown = 0;
  private breathImpactAccum = 0;
  private arenaAttackCd = 0;
  private jumpWasPressed = false;
  private wasGrounded = true;
  private callActiveTimer = 0;
  private patrolPhase = 0;
  private _beamDir = new THREE.Vector3();
  private _headWorld = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.buildTitanusGodzilla();
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);
  }

  private buildTitanusGodzilla() {
    const tex = getGodzillaTextures();

    const scaleMat = new THREE.MeshStandardMaterial({
      color: '#1e1b33',
      map: tex.scales,
      roughness: 0.78,
      metalness: 0.16,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: '#342c52',
      map: tex.belly,
      roughness: 0.78,
      metalness: 0.1,
    });
    const clawMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.35,
      metalness: 0.25,
    });
    const goldHornMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.78,
    });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#fb7185',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    // Contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 28),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.08;
    this.root.add(shadowDisc);

    this.root.add(this.bodyPivot);

    // ---- MASSIVE PELVIS & TRUNK (y = 8.4) ----
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(5.2, 18, 14), scaleMat);
    pelvis.scale.set(1.08, 0.92, 1.15);
    pelvis.position.set(0, 8.4, -0.4);
    pelvis.castShadow = true;
    pelvis.receiveShadow = true;
    this.bodyPivot.add(pelvis);

    this.torsoGroup.position.set(0, 10.2, 0.2);
    this.bodyPivot.add(this.torsoGroup);

    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(5.5, 20, 16), scaleMat);
    abdomen.scale.set(1.02, 1.32, 0.98);
    abdomen.position.set(0, 3.2, 0.4);
    abdomen.castShadow = true;
    this.torsoGroup.add(abdomen);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(5.1, 20, 16), scaleMat);
    chest.scale.set(1.12, 1.08, 0.95);
    chest.position.set(0, 8.2, 1.1);
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    const bellyPlate = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 14), bellyMat);
    bellyPlate.scale.set(0.84, 1.48, 0.56);
    bellyPlate.position.set(0, 5.2, 3.35);
    this.torsoGroup.add(bellyPlate);

    // ---- NECK & ICONIC REPTILIAN HEAD (y ~ 25m) ----
    this.neckGroup.position.set(0, 12.2, 1.6);
    this.torsoGroup.add(this.neckGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 3.65, 5.2, 14), scaleMat);
    neck.position.set(0, 2.2, 0.6);
    neck.rotation.x = 0.16;
    neck.castShadow = true;
    const throatScute = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.6, 1.4), bellyMat);
    throatScute.position.set(0, 2.1, 2.3);
    throatScute.rotation.x = 0.16;
    this.neckGroup.add(neck, throatScute);

    this.headGroup.position.set(0, 4.7, 1.2);
    this.neckGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.45, 4.4), scaleMat);
    skull.position.set(0, 0.4, 1.1);
    skull.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 3.1), scaleMat);
    snout.position.set(0, 0.05, 3.7);
    const browL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 2.2), scaleMat);
    browL.position.set(-1.18, 1.32, 1.85);
    browL.rotation.z = 0.18;
    const browR = browL.clone();
    browR.position.x = 1.18;
    browR.rotation.z = -0.18;
    this.headGroup.add(skull, snout, browL, browR);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), this.eyeMat);
      eye.position.set(side * 1.48, 0.72, 2.55);
      this.headGroup.add(eye);

      // Iconic SpaceGodzilla Golden Forehead Crown Horns!
      const crestHorn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 6), goldHornMat);
      crestHorn.position.set(side * 1.15, 2.25, 0.85);
      crestHorn.rotation.set(-0.42, 0, -side * 0.48);
      this.headGroup.add(crestHorn);

      // Sharp mandible fangs jutting past snout
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 6), clawMat);
      fang.position.set(side * 1.05, -0.15, 4.35);
      fang.rotation.x = Math.PI * 0.35;
      this.headGroup.add(fang);
    }

    // Center SpaceGodzilla Crown Diamond
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), goldHornMat);
    crownGem.position.set(0, 1.78, 1.9);
    this.headGroup.add(crownGem);

    // Hinged Lower Jaw + Sharp Teeth
    this.jawGroup.position.set(0, -0.58, 0.7);
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.95, 4.2), scaleMat);
    lowerJaw.position.set(0, -0.2, 2.05);
    this.jawGroup.add(lowerJaw);

    const toothGeo = new THREE.ConeGeometry(0.14, 0.48, 6);
    for (let t = 0; t < 5; t++) {
      for (const side of [-1, 1]) {
        const lt = new THREE.Mesh(toothGeo, clawMat);
        lt.position.set(side * 0.92, 0.35, 1.35 + t * 0.62);
        this.jawGroup.add(lt);

        const ut = new THREE.Mesh(toothGeo, clawMat);
        ut.rotation.x = Math.PI;
        ut.position.set(side * 1.0, -0.68, 1.9 + t * 0.62);
        this.headGroup.add(ut);
      }
    }
    this.headGroup.add(this.jawGroup);

    // ---- 3D SPACEGODZILLA CORONA BEAM GROUP (Orange-Gold Core + Magenta-Violet Plasma!) ----
    this.breathGroup.position.set(0, -0.1, 4.6);
    this.breathGroup.visible = false;
    this.headGroup.add(this.breathGroup);

    this.breathMouthFlare = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.94 })
    );
    this.breathGroup.add(this.breathMouthFlare);

    const beamLen = 185;
    const outerGeo = new THREE.CylinderGeometry(4.1, 1.35, beamLen, 14, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, beamLen * 0.5);
    this.breathOuterMesh = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: '#e879f9',
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const coreGeo = new THREE.CylinderGeometry(1.25, 0.6, beamLen, 12);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, beamLen * 0.5);
    this.breathCoreMesh = new THREE.Mesh(
      coreGeo,
      new THREE.MeshBasicMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0.94,
      })
    );
    this.breathGroup.add(this.breathOuterMesh, this.breathCoreMesh);

    // ---- GRAVITY PHOTON SHIELD / PULSE SHOCKWAVE DOME ----
    this.pulseRingMat = new THREE.MeshBasicMaterial({
      color: '#c084fc',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.pulseRingMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), this.pulseRingMat);
    this.pulseRingMesh.position.y = 6.0;
    this.pulseRingMesh.visible = false;
    this.root.add(this.pulseRingMesh);

    // ---- RIDER PERCH (behind neck/shoulders) ----
    this.riderAnchor.position.set(0, 13.6, -1.2);
    this.torsoGroup.add(this.riderAnchor);

    // ---- MASSIVE TRANSLUCENT SHOULDER CRYSTAL SPIRES (Signature SpaceGodzilla Silhouette!) ----
    this.shoulderCrystals = [];
    for (const side of [-1, 1]) {
      const crystalMat = new THREE.MeshStandardMaterial({
        color: '#f0abfc',
        emissive: '#a855f7',
        emissiveIntensity: 1.15,
        roughness: 0.14,
        metalness: 0.24,
        transparent: true,
        opacity: 0.88,
      });
      const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(2.8, 10.6, 6), crystalMat);
      mainSpire.position.set(side * 6.2, 12.6, -0.4);
      mainSpire.rotation.z = -side * 0.58;
      mainSpire.rotation.x = -0.15;
      mainSpire.castShadow = true;

      const subSpire = new THREE.Mesh(new THREE.ConeGeometry(1.75, 6.8, 6), crystalMat);
      subSpire.position.set(side * 5.2, 10.5, 1.4);
      subSpire.rotation.z = -side * 0.72;
      subSpire.rotation.x = 0.24;

      const backSpire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6.2, 6), crystalMat);
      backSpire.position.set(side * 4.8, 11.2, -2.2);
      backSpire.rotation.z = -side * 0.48;
      backSpire.rotation.x = -0.36;

      this.torsoGroup.add(mainSpire, subSpire, backSpire);
      this.shoulderCrystals.push({ mesh: mainSpire, mat: crystalMat });
    }

    // ---- 4 ORBITING TELEKINETIC CRYSTALS FLOATING AROUND SPACEGODZILLA ----
    this.orbitCrystalGroup.position.set(0, 11.5, 0);
    this.torsoGroup.add(this.orbitCrystalGroup);
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const orbCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({
          color: '#fae8ff',
          emissive: '#d946ef',
          emissiveIntensity: 1.35,
          roughness: 0.14,
          metalness: 0.28,
        })
      );
      orbCrystal.scale.set(0.65, 1.85, 0.65);
      orbCrystal.position.set(Math.cos(ang) * 9.5, (k % 2 === 0 ? 1.8 : -1.2), Math.sin(ang) * 9.5);
      this.orbitCrystalGroup.add(orbCrystal);
    }

    // ---- GLOWING COSMIC CRYSTAL DORSAL FIN PLATES (Spine + Tail) ----
    const addDorsalPlate = (
      parent: THREE.Object3D,
      y: number,
      z: number,
      height: number,
      width: number,
      order: number,
      rotX = -0.32
    ) => {
      const mat = new THREE.MeshStandardMaterial({
        color: '#581c87',
        emissive: '#a855f7',
        emissiveIntensity: 1.05,
        roughness: 0.24,
        metalness: 0.3,
      });
      const plate = new THREE.Mesh(new THREE.ConeGeometry(width, height, 6), mat);
      plate.scale.set(0.55, 1.12, 1.35);
      plate.position.set(0, y, z);
      plate.rotation.x = rotX;
      parent.add(plate);
      this.dorsalPlates.push({ mesh: plate, mat, order });
    };

    // Neck & Back Crystal Dorsal Spikes (3 rows for menacing SpaceGodzilla silhouette)
    addDorsalPlate(this.neckGroup, 2.8, -2.35, 3.6, 1.15, 13, -0.55);
    addDorsalPlate(this.neckGroup, 0.9, -2.85, 4.5, 1.35, 12, -0.45);
    for (let i = 0; i < 5; i++) {
      const y = 10.6 - i * 2.25;
      const z = -2.95 - (i === 2 ? 0.5 : 0);
      const h = i === 2 ? 7.2 : i === 1 || i === 3 ? 6.2 : 4.8;
      addDorsalPlate(this.torsoGroup, y, z, h, 1.75, 11 - i, -0.48);
      if (i >= 1 && i <= 3) {
        for (const side of [-1, 1]) {
          const mat = new THREE.MeshStandardMaterial({
            color: '#6b21a8',
            emissive: '#c084fc',
            emissiveIntensity: 0.85,
            roughness: 0.28,
          });
          const sidePlate = new THREE.Mesh(new THREE.ConeGeometry(1.0, h * 0.7, 6), mat);
          sidePlate.scale.set(0.48, 1.0, 1.15);
          sidePlate.position.set(side * 1.9, y, z + 0.35);
          sidePlate.rotation.set(-0.48, 0, side * -0.28);
          this.torsoGroup.add(sidePlate);
          this.dorsalPlates.push({ mesh: sidePlate, mat, order: 11 - i });
        }
      }
    }

    // ---- CLAWED TITAN ARMS ----
    const buildArm = (side: -1 | 1, shoulderGrp: THREE.Group) => {
      shoulderGrp.position.set(side * 4.5, 9.2, 1.6);
      this.torsoGroup.add(shoulderGrp);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(1.35, 3.2, 8, 10), scaleMat);
      upper.position.set(side * 0.6, -1.8, 0.8);
      upper.rotation.set(-0.55, 0, side * 0.16);
      upper.castShadow = true;

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2.9, 8, 10), scaleMat);
      forearm.position.set(side * 0.9, -4.1, 2.75);
      forearm.rotation.set(-1.05, 0, 0);
      forearm.castShadow = true;
      shoulderGrp.add(upper, forearm);

      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 6), clawMat);
        claw.rotation.x = Math.PI * 0.45;
        claw.position.set(side * 0.9 + c * 0.48, -4.85, 4.45);
        shoulderGrp.add(claw);
      }
    };
    buildArm(-1, this.leftShoulder);
    buildArm(1, this.rightShoulder);

    // ---- THICK THUNDER-THIGH KAIJU LEGS ----
    const buildLeg = (side: -1 | 1, hipGrp: THREE.Group, shinGrp: THREE.Group) => {
      hipGrp.position.set(side * 3.15, 7.8, -0.35);
      this.bodyPivot.add(hipGrp);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(2.35, 3.6, 10, 12), scaleMat);
      thigh.position.set(0, -2.1, 0.35);
      thigh.rotation.x = -0.22;
      thigh.castShadow = true;
      hipGrp.add(thigh);

      shinGrp.position.set(0, -4.35, 0.75);
      hipGrp.add(shinGrp);

      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(1.75, 2.9, 10, 12), scaleMat);
      calf.position.set(0, -1.7, -0.25);
      calf.rotation.x = 0.16;
      calf.castShadow = true;
      shinGrp.add(calf);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.45, 4.8), scaleMat);
      foot.position.set(0, -3.1, 0.85);
      foot.castShadow = true;
      shinGrp.add(foot);

      for (let t = -1; t <= 1; t++) {
        const toeClaw = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.35, 6), clawMat);
        toeClaw.rotation.x = Math.PI * 0.48;
        toeClaw.position.set(t * 0.95, -3.35, 3.35);
        shinGrp.add(toeClaw);
      }
    };
    buildLeg(-1, this.leftHip, this.leftShin);
    buildLeg(1, this.rightHip, this.rightShin);

    // ---- 5-SEGMENT ARTICULATED SWEEPING TAIL WITH DORSAL PLATES ----
    let parentObj: THREE.Object3D = this.bodyPivot;
    for (let s = 0; s < 5; s++) {
      const segPivot = new THREE.Group();
      if (s === 0) {
        segPivot.position.set(0, 7.6, -4.2);
      } else {
        segPivot.position.set(0, -0.4, -4.8 + s * 0.35);
      }
      const r1 = 2.75 - s * 0.44;
      const r2 = 2.2 - s * 0.4;
      const len = 5.4 - s * 0.4;
      const segGeo = new THREE.CylinderGeometry(r2, r1, len, 10);
      segGeo.rotateX(Math.PI / 2);
      const segMesh = new THREE.Mesh(segGeo, scaleMat);
      segMesh.position.set(0, -0.2, -len * 0.46);
      segMesh.castShadow = s < 3;
      segPivot.add(segMesh);

      if (s < 4) {
        addDorsalPlate(segPivot, r1 * 0.9, -len * 0.45, 3.6 - s * 0.55, 1.05 - s * 0.14, 6 - s, -0.2);
      }
      parentObj.add(segPivot);
      this.tailSegments.push(segPivot);
      parentObj = segPivot;
    }
  }

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  public getRiderWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.riderAnchor.getWorldPosition(out);
    return out;
  }

  public getWebTargetPoint(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + 22.0, this.position.z);
  }

  public mount(audio: AudioManager) {
    this.isRidden = true;
    this.state = 'ridden';
    this.callActiveTimer = 0;
    this.roarTimer = 1.4;
    audio.playGodzillaRoar();
  }

  public dismount(outExitPos: THREE.Vector3) {
    this.isRidden = false;
    this.state = 'patrol';
    this.chargeTimer = 0;
    this.breathTimer = 0;
    this.breathGroup.visible = false;
    const sideX = Math.cos(this.yaw) * 8.5;
    const sideZ = -Math.sin(this.yaw) * 8.5;
    outExitPos.set(this.position.x + sideX, Math.max(0, this.position.y) + 12.0, this.position.z + sideZ);
  }

  public callToPlayer(px: number, pz: number, audio: AudioManager) {
    if (this.isRidden) {
      this.roarTimer = 1.5;
      audio.playGodzillaRoar();
      return;
    }
    const dist = Math.hypot(px - this.position.x, pz - this.position.z);
    if (dist > 190) {
      const ang = Math.atan2(this.position.x - px, this.position.z - pz);
      this.position.set(px + Math.sin(ang) * 48, 2, pz + Math.cos(ang) * 48);
      this.velocity.set(0, 0, 0);
      this.isGrounded = false;
    }
    this.callActiveTimer = 20;
    this.roarTimer = 1.8;
    this.state = 'follow';
    audio.playGodzillaRoar();
  }

  /** Left-Click: Charge Dorsal Plates & Fire 180m Cerulean Atomic Breath! */
  public triggerAtomicBreath(audio: AudioManager): boolean {
    if (this.breathCooldown > 0 || this.chargeTimer > 0 || this.breathTimer > 0) return false;
    if (this.atomicCharge < 20) return false;
    this.atomicCharge = Math.max(0, this.atomicCharge - 32);
    this.breathCooldown = 2.6;
    this.chargeTimer = 0.45;
    this.breathTimer = 1.85;
    this.roarTimer = 2.2;
    this.state = 'charge';
    audio.playGodzillaAtomicBreath();
    return true;
  }

  /** Right-Click / Q: Massive Omnidirectional Cerulean Nuclear Pulse! */
  public triggerNuclearPulse(
    audio: AudioManager,
    cameraCtrl: CameraController,
    vfx: VFXManager,
    vehicles: VehicleManager,
    onPulseBlast?: (gx: number, gy: number, gz: number, radius: number) => void
  ): boolean {
    if (this.pulseCooldown > 0 || this.atomicCharge < 25) return false;
    this.atomicCharge = Math.max(0, this.atomicCharge - 35);
    this.pulseCooldown = 2.4;
    this.pulseTimer = 0.9;
    this.pulseVfxAge = 0;
    this.roarTimer = 1.8;
    this.state = 'nuclear_pulse';

    audio.playGodzillaRoar();
    audio.playKongStomp();
    cameraCtrl.addShake(1.1);
    vfx.spawnAtomicImpact(this.position.x, this.position.y + 4, this.position.z);
    vfx.spawnBuildingCollapseRubble(this.position.x, this.position.y + 1, this.position.z, 26);
    vehicles.applyKongShockwave(this.position.x, this.position.z, 54, 2.2);
    onPulseBlast?.(this.position.x, this.position.y, this.position.z, 46);
    return true;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    input: InputState,
    cameraYaw: number,
    cameraPitch: number,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    cameraCtrl: CameraController,
    vehicles: VehicleManager,
    onAtomicBlast?: (bx: number, by: number, bz: number, radius: number) => void
  ) {
    if (this.breathCooldown > 0) this.breathCooldown = Math.max(0, this.breathCooldown - dt);
    if (this.pulseCooldown > 0) this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);
    if (this.callActiveTimer > 0) this.callActiveTimer = Math.max(0, this.callActiveTimer - dt);
    this.atomicCharge = Math.min(100, this.atomicCharge + dt * (this.breathTimer > 0 ? 0 : 12));

    // Coastal amphibious ground support: never sink into deep ocean floor
    const terrainY = world.groundHeightAt(this.position.x, this.position.z, null);
    const supportY = Math.max(terrainY, -2.4);

    if (this.isRidden) {
      const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
      const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const hasInput = moveX !== 0 || moveZ !== 0;

      const fwdX = -Math.sin(cameraYaw);
      const fwdZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      let dirX = fwdX * moveZ + rightX * moveX;
      let dirZ = fwdZ * moveZ + rightZ * moveX;
      const len = Math.hypot(dirX, dirZ);
      if (len > 0.001) {
        dirX /= len;
        dirZ /= len;
      }

      const targetMaxSpeed = input.sprint ? 24.5 : 13.5; // Up to ~88 km/h!
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, hasInput ? dirX * targetMaxSpeed : 0, 7.5, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, hasInput ? dirZ * targetMaxSpeed : 0, 7.5, dt);

      if (hasInput) {
        this.yaw = lerpAngle(this.yaw, Math.atan2(dirX, dirZ), 1 - Math.exp(-6.5 * dt));
      } else if (this.breathTimer > 0 || this.chargeTimer > 0) {
        this.yaw = lerpAngle(this.yaw, cameraYaw + Math.PI, 1 - Math.exp(-8.0 * dt));
      }

      // Space: Titan Seismic Leap
      if (input.jump && !this.jumpWasPressed && this.isGrounded) {
        this.velocity.y = input.sprint ? 26 : 21;
        if (hasInput) {
          this.velocity.x += dirX * 8;
          this.velocity.z += dirZ * 8;
        }
        this.isGrounded = false;
        audio.playKongLeap();
      }
      this.jumpWasPressed = input.jump;
    } else {
      // Autonomous Coastal Patrol or Follow-Player when called
      const dx = playerPos.x - this.position.x;
      const dz = playerPos.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      if (this.callActiveTimer > 0 && dist > 26) {
        const nx = dx / dist;
        const nz = dz / dist;
        const spd = dist > 70 ? 22 : 14;
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, nx * spd, 5.5, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, nz * spd, 5.5, dt);
        this.yaw = lerpAngle(this.yaw, Math.atan2(nx, nz), 1 - Math.exp(-5.0 * dt));
        this.state = 'follow';
      } else if (this.callActiveTimer <= 0) {
        this.patrolPhase += dt * 0.085;
        const wpX = 258 + Math.sin(this.patrolPhase * 2) * 28;
        const wpZ = 140 + Math.cos(this.patrolPhase) * 180;
        const pdx = wpX - this.position.x;
        const pdz = wpZ - this.position.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist > 4) {
          const spd = 7.2;
          this.velocity.x = THREE.MathUtils.damp(this.velocity.x, (pdx / pdist) * spd, 3.5, dt);
          this.velocity.z = THREE.MathUtils.damp(this.velocity.z, (pdz / pdist) * spd, 3.5, dt);
          this.yaw = lerpAngle(this.yaw, Math.atan2(pdx, pdz), 1 - Math.exp(-2.8 * dt));
        }
        this.state = 'patrol';
      } else {
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 6, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 6, dt);
        if (dist > 2) {
          this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-3.0 * dt));
        }
      }
    }

    // Gravity & Seismic Landing Stomp
    this.velocity.y -= 26 * dt;
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= supportY) {
      if (!this.wasGrounded && this.velocity.y < -10) {
        audio.playKongStomp();
        if (this.isRidden || this.position.distanceTo(playerPos) < 95) {
          cameraCtrl.addShake(this.isRidden ? 0.68 : 0.35);
        }
        vfx.spawnBuildingCollapseRubble(this.position.x, supportY + 0.5, this.position.z, 14);
        vehicles.applyKongShockwave(this.position.x, this.position.z, 32, 1.35);
      }
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }
    this.wasGrounded = this.isGrounded;

    const nextX = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -2060, 2380);
    const nextZ = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -2000, 2000);
    const resolved = world.resolveCircleCollision(nextX, this.position.y + 4.0, nextZ, 5.2, null);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    const moveSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speedKmh = moveSpeed * 3.6;

    // Titan Footstep Tremors & Water Splashes
    if (this.isGrounded && moveSpeed > 2.5) {
      this.stepAccum += dt * (moveSpeed > 15 ? 2.4 : 1.45);
      if (this.stepAccum >= 1.0) {
        this.stepAccum = 0;
        if (this.isRidden || this.position.distanceTo(playerPos) < 85) {
          audio.playKongStomp();
          if (this.isRidden) cameraCtrl.addShake(0.22);
        }
        if (terrainY < -0.2) {
          vfx.spawnWaterSplash(this.position.x, 0.05, this.position.z);
        }
      }
    }

    // ---- ATOMIC BREATH SEQUENCE ----
    if (this.chargeTimer > 0) {
      this.chargeTimer = Math.max(0, this.chargeTimer - dt);
      this.state = 'charge';
      this.breathGroup.visible = false;
    } else if (this.breathTimer > 0) {
      this.breathTimer = Math.max(0, this.breathTimer - dt);
      this.state = 'atomic_breath';
      this.breathGroup.visible = true;
      const aimPitch = this.isRidden ? THREE.MathUtils.clamp(-cameraPitch * 0.85, -0.55, 0.35) : -0.14;
      this.breathGroup.rotation.x = aimPitch;
      const pulse = 0.88 + Math.sin(elapsed * 42) * 0.14;
      this.breathOuterMesh.scale.set(pulse, pulse, 1);
      this.breathMouthFlare.scale.setScalar(0.95 + Math.sin(elapsed * 38) * 0.22);

      cameraCtrl.addShake(0.32);
      this.breathImpactAccum += dt;
      if (this.breathImpactAccum >= 0.16) {
        this.breathImpactAccum = 0;
        this.root.updateMatrixWorld(true);
        this.breathGroup.getWorldPosition(this._headWorld);
        this._beamDir.set(0, 0, 1).applyQuaternion(this.breathGroup.getWorldQuaternion(new THREE.Quaternion())).normalize();
        // Raycast step down beam to ground or max 130m
        let hitX = this._headWorld.x + this._beamDir.x * 110;
        let hitY = Math.max(0, this._headWorld.y + this._beamDir.y * 110);
        let hitZ = this._headWorld.z + this._beamDir.z * 110;
        for (let d = 14; d <= 165; d += 8) {
          const sx = this._headWorld.x + this._beamDir.x * d;
          const sy = this._headWorld.y + this._beamDir.y * d;
          const sz = this._headWorld.z + this._beamDir.z * d;
          const gy = world.groundHeightAt(sx, sz, null);
          if (sy <= gy + 1.2) {
            hitX = sx;
            hitY = gy + 0.5;
            hitZ = sz;
            break;
          }
        }
        vfx.spawnAtomicImpact(hitX, hitY, hitZ);
        vehicles.applyKongShockwave(hitX, hitZ, 26, 1.5);
        onAtomicBlast?.(hitX, hitY, hitZ, 24);
      }
      if (this.breathTimer <= 0) {
        this.breathGroup.visible = false;
      }
    } else {
      this.breathGroup.visible = false;
      if (this.isRidden) {
        this.state = !this.isGrounded ? 'leap' : this.pulseTimer > 0 ? 'nuclear_pulse' : 'ridden';
      }
    }

    // ---- NUCLEAR PULSE EXPANSION VFX ----
    if (this.pulseTimer > 0) {
      this.pulseTimer = Math.max(0, this.pulseTimer - dt);
      this.pulseVfxAge += dt;
      const t = Math.min(1, this.pulseVfxAge / 0.85);
      this.pulseRingMesh.visible = true;
      this.pulseRingMesh.scale.setScalar(6 + t * 44);
      this.pulseRingMat.opacity = (1 - t) * 0.55;
      if (this.pulseTimer <= 0) this.pulseRingMesh.visible = false;
    }

    // Animate rig & cerulean dorsal plates only when visible/active
    if (this.root.visible || this.arenaMode || this.isRidden) {
      this.animateGodzilla(dt, elapsed, moveSpeed);
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.boundingSphere.center.set(this.position.x, this.position.y + 13.0, this.position.z);
  }

  public resetArenaStats(x: number, z: number, yaw: number) {
    this.arenaMode = true;
    this.isRidden = false;
    this.health = this.maxHealth;
    this.atomicCharge = 100;
    this.chargeTimer = 0;
    this.breathTimer = 0;
    this.pulseTimer = 0;
    this.breathCooldown = 0.8;
    this.pulseCooldown = 1.4;
    this.arenaAttackCd = 0.6;
    this.breathGroup.visible = false;
    this.pulseRingMesh.visible = false;
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.isGrounded = true;
    this.state = 'patrol';
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
  }

  public takeArenaDamage(dmg: number, vfx: VFXManager): boolean {
    if (this.health <= 0) return false;
    this.health = Math.max(0, this.health - dmg);
    vfx.spawnImpactSparks(this.position.x, this.position.y + 12, this.position.z, '#e879f9', 14);
    return this.health <= 0;
  }

  public updateArenaAI(
    dt: number,
    elapsed: number,
    kongPos: THREE.Vector3,
    kongAlive: boolean,
    arenaCenter: { x: number; z: number },
    arenaRadius: number,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    cameraCtrl: CameraController,
    vehicles: VehicleManager,
    onHitKong: (dmg: number) => void
  ) {
    if (this.breathCooldown > 0) this.breathCooldown = Math.max(0, this.breathCooldown - dt);
    if (this.pulseCooldown > 0) this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);
    if (this.arenaAttackCd > 0) this.arenaAttackCd = Math.max(0, this.arenaAttackCd - dt);
    this.atomicCharge = Math.min(100, this.atomicCharge + dt * 18);

    const dx = kongPos.x - this.position.x;
    const dz = kongPos.z - this.position.z;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    const nx = dx / dist;
    const nz = dz / dist;

    if (this.health <= 0) {
      // Defeated collapse pose
      this.velocity.set(0, 0, 0);
      this.breathGroup.visible = false;
      this.pulseRingMesh.visible = false;
      this.root.position.copy(this.position);
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, -4.5, 4, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 1.15, 4, dt);
      return;
    }

    if (kongAlive) {
      this.yaw = lerpAngle(this.yaw, Math.atan2(nx, nz), 1 - Math.exp(-5.5 * dt));

      // Move to ideal combat distance (~26..48m for Corona Beam, or close in for Gravity Pulse)
      const desiredSpd = dist > 48 ? 16 : dist > 26 ? 9 : dist < 14 ? -6 : 0;
      const strafe = Math.sin(elapsed * 0.9) * 5.5;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, nx * desiredSpd - nz * strafe, 5, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, nz * desiredSpd + nx * strafe, 5, dt);

      // Arena Combat AI attacks
      if (dist < 24 && this.pulseCooldown <= 0 && this.chargeTimer <= 0 && this.breathTimer <= 0) {
        if (this.triggerNuclearPulse(audio, cameraCtrl, vfx, vehicles)) {
          onHitKong(360);
        }
      } else if (dist >= 18 && dist <= 92 && this.breathCooldown <= 0 && this.chargeTimer <= 0 && this.breathTimer <= 0) {
        this.triggerAtomicBreath(audio);
      } else if (dist < 20 && this.arenaAttackCd <= 0 && this.isGrounded) {
        this.arenaAttackCd = 1.45;
        this.roarTimer = 0.6;
        vfx.spawnImpactSparks(kongPos.x, kongPos.y + 8, kongPos.z, '#e879f9', 14);
        onHitKong(190);
      }
    } else {
      // Victory roar!
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 6, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 6, dt);
    }

    // Clamp cleanly inside Titan Arena Floor
    const supportY = Math.max(0, world.groundHeightAt(this.position.x, this.position.z, null));
    this.velocity.y -= 26 * dt;
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= supportY) {
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    const offX = this.position.x - arenaCenter.x;
    const offZ = this.position.z - arenaCenter.z;
    const rDist = Math.hypot(offX, offZ);
    const maxR = arenaRadius - 12;
    if (rDist > maxR && rDist > 0.01) {
      this.position.x = arenaCenter.x + (offX / rDist) * maxR;
      this.position.z = arenaCenter.z + (offZ / rDist) * maxR;
    }

    const moveSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speedKmh = moveSpeed * 3.6;

    // Corona Beam continuous damage check against Kong
    if (this.chargeTimer > 0) {
      this.chargeTimer = Math.max(0, this.chargeTimer - dt);
      this.state = 'charge';
      this.breathGroup.visible = false;
    } else if (this.breathTimer > 0) {
      this.breathTimer = Math.max(0, this.breathTimer - dt);
      this.state = 'atomic_breath';
      this.breathGroup.visible = true;
      this.breathGroup.rotation.x = 0.08;
      const pulse = 0.88 + Math.sin(elapsed * 42) * 0.14;
      this.breathOuterMesh.scale.set(pulse, pulse, 1);
      this.breathMouthFlare.scale.setScalar(0.95 + Math.sin(elapsed * 38) * 0.22);
      this.breathImpactAccum += dt;
      if (this.breathImpactAccum >= 0.22 && kongAlive) {
        this.breathImpactAccum = 0;
        vfx.spawnAtomicImpact(kongPos.x, kongPos.y + 7, kongPos.z);
        onHitKong(95);
      }
      if (this.breathTimer <= 0) this.breathGroup.visible = false;
    } else {
      this.breathGroup.visible = false;
    }

    if (this.pulseTimer > 0) {
      this.pulseTimer = Math.max(0, this.pulseTimer - dt);
      this.pulseVfxAge += dt;
      const t = Math.min(1, this.pulseVfxAge / 0.85);
      this.pulseRingMesh.visible = true;
      this.pulseRingMesh.scale.setScalar(6 + t * 44);
      this.pulseRingMat.opacity = (1 - t) * 0.55;
      if (this.pulseTimer <= 0) this.pulseRingMesh.visible = false;
    }

    this.animateGodzilla(dt, elapsed, moveSpeed);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.boundingSphere.center.set(this.position.x, this.position.y + 13.0, this.position.z);
  }

  private animateGodzilla(dt: number, elapsed: number, moveSpeed: number) {
    const moving = moveSpeed > 0.8 && this.isGrounded;
    this.animPhase += dt * (moving ? (moveSpeed > 15 ? 7.2 : 4.2) : 1.6);

    // SpaceGodzilla Cosmic Crystal Dorsal & Shoulder Surge!
    const isCharging = this.chargeTimer > 0;
    const isFiring = this.breathTimer > 0;
    const isPulsing = this.pulseTimer > 0;

    // Orbiting Telekinetic Crystals spin faster when charging/firing!
    this.orbitCrystalGroup.rotation.y += dt * (isFiring || isCharging ? 4.4 : 1.45);
    this.orbitCrystalGroup.position.y = 11.5 + Math.sin(elapsed * 2.1) * 0.7;

    for (let i = 0; i < this.shoulderCrystals.length; i++) {
      const sc = this.shoulderCrystals[i];
      sc.mat.emissiveIntensity = isFiring || isPulsing ? 3.2 : isCharging ? 2.4 : 1.05 + Math.sin(elapsed * 2.5 + i) * 0.25;
      sc.mat.emissive.set(isFiring ? '#fb923c' : '#a855f7');
    }

    for (let i = 0; i < this.dorsalPlates.length; i++) {
      const dp = this.dorsalPlates[i];
      if (isFiring || isPulsing) {
        dp.mat.emissiveIntensity = 4.2 + Math.sin(elapsed * 28 + dp.order) * 0.9;
        dp.mat.emissive.set('#f472b6');
      } else if (isCharging) {
        const wave = Math.max(0, Math.sin((1 - this.chargeTimer / 0.45) * Math.PI - dp.order * 0.25));
        dp.mat.emissiveIntensity = 1.2 + wave * 3.8;
        dp.mat.emissive.set('#fb923c');
      } else {
        dp.mat.emissiveIntensity = 0.78 + Math.sin(elapsed * 2.2 - dp.order * 0.35) * 0.28;
        dp.mat.emissive.set('#a855f7');
      }
    }
    this.eyeMat.emissive.set(isFiring || isCharging || isPulsing ? '#fb923c' : '#f43f5e');
    this.eyeMat.emissiveIntensity = isFiring || isCharging ? 3.4 : 1.65;

    // Jaw opens wide during Corona Beam or Kaiju Roar
    const jawOpen = isFiring ? 0.62 : isCharging ? 0.26 : this.roarTimer > 0 ? 0.48 : 0.05;
    this.jawGroup.rotation.x = THREE.MathUtils.damp(this.jawGroup.rotation.x, jawOpen, 12, dt);

    // Tail sinuous sway
    for (let s = 0; s < this.tailSegments.length; s++) {
      const sway = Math.sin(this.animPhase * 0.9 - s * 0.55) * (moving ? 0.22 : 0.09);
      this.tailSegments[s].rotation.y = sway;
      this.tailSegments[s].rotation.x = -0.06 + Math.cos(elapsed * 1.4 + s) * 0.03;
    }

    if (!this.isGrounded) {
      this.torsoGroup.rotation.x = 0.14;
      this.leftHip.rotation.x = -0.45;
      this.leftShin.rotation.x = 0.72;
      this.rightHip.rotation.x = -0.35;
      this.rightShin.rotation.x = 0.58;
      return;
    }

    if (moving) {
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);
      const stride = moveSpeed > 15 ? 0.52 : 0.36;
      this.bodyPivot.position.y = Math.abs(c) * 0.45;
      this.torsoGroup.rotation.x = 0.16;
      this.torsoGroup.rotation.y = s * 0.09;
      this.headGroup.rotation.x = isFiring ? -0.05 : -0.1;

      this.leftHip.rotation.x = s * stride;
      this.leftShin.rotation.x = Math.max(0.08, -s * 0.35 + 0.18);
      this.rightHip.rotation.x = -s * stride;
      this.rightShin.rotation.x = Math.max(0.08, s * 0.35 + 0.18);

      this.leftShoulder.rotation.x = -s * 0.22;
      this.rightShoulder.rotation.x = s * 0.22;
    } else {
      const breathe = Math.sin(elapsed * 1.8) * 0.04;
      this.bodyPivot.position.y = breathe * 1.5;
      this.torsoGroup.rotation.x = 0.1 + breathe * 0.3;
      this.torsoGroup.rotation.y = Math.sin(elapsed * 0.5) * 0.04;
      this.headGroup.rotation.x = isCharging ? -0.18 : 0.02;
      this.headGroup.rotation.y = isFiring || isCharging ? 0 : Math.sin(elapsed * 0.7) * 0.12;
      this.leftHip.rotation.x = -0.08;
      this.leftShin.rotation.x = 0.14;
      this.rightHip.rotation.x = -0.08;
      this.rightShin.rotation.x = 0.14;
      this.leftShoulder.rotation.x = breathe;
      this.rightShoulder.rotation.x = -breathe;
    }
  }

  public dispose() {
    this.root.removeFromParent();
    this.breathGroup.removeFromParent();
    this.pulseRingMesh.removeFromParent();
  }
}

