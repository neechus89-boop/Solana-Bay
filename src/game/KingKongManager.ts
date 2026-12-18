import * as THREE from 'three';
import { WorldManager } from './WorldManager';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { CameraController } from './CameraController';
import { VehicleManager } from './VehicleManager';
import { InputState, lerpAngle } from './PlayerController';

export type KongState = 'idle' | 'follow' | 'roar' | 'chest_beat' | 'ridden' | 'leap';

let _kongFurTex: THREE.CanvasTexture | null = null;
let _kongSilverTex: THREE.CanvasTexture | null = null;

function getKongTextures() {
  if (_kongFurTex && _kongSilverTex) {
    return { fur: _kongFurTex, silver: _kongSilverTex };
  }

  // Deep Matte Charcoal Gorilla Fur Texture
  const c1 = document.createElement('canvas');
  c1.width = 256;
  c1.height = 256;
  const ctx1 = c1.getContext('2d');
  if (ctx1) {
    ctx1.fillStyle = '#222126';
    ctx1.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const shade = 24 + Math.floor(Math.random() * 34);
      ctx1.strokeStyle = `rgb(${shade + 2},${shade},${shade + 4})`;
      ctx1.lineWidth = 1.4;
      ctx1.beginPath();
      ctx1.moveTo(x, y);
      ctx1.lineTo(x + (Math.random() - 0.5) * 3, y + 6 + Math.random() * 8);
      ctx1.stroke();
    }
  }
  _kongFurTex = new THREE.CanvasTexture(c1);
  _kongFurTex.colorSpace = THREE.SRGBColorSpace;
  _kongFurTex.wrapS = THREE.RepeatWrapping;
  _kongFurTex.wrapT = THREE.RepeatWrapping;
  _kongFurTex.repeat.set(3, 3);

  // Iconic Silverback Dorsal Fur Texture
  const c2 = document.createElement('canvas');
  c2.width = 256;
  c2.height = 256;
  const ctx2 = c2.getContext('2d');
  if (ctx2) {
    ctx2.fillStyle = '#585c66';
    ctx2.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const shade = 92 + Math.floor(Math.random() * 64);
      ctx2.strokeStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
      ctx2.lineWidth = 1.5;
      ctx2.beginPath();
      ctx2.moveTo(x, y);
      ctx2.lineTo(x + (Math.random() - 0.5) * 3, y + 7 + Math.random() * 9);
      ctx2.stroke();
    }
  }
  _kongSilverTex = new THREE.CanvasTexture(c2);
  _kongSilverTex.colorSpace = THREE.SRGBColorSpace;
  _kongSilverTex.wrapS = THREE.RepeatWrapping;
  _kongSilverTex.wrapT = THREE.RepeatWrapping;
  _kongSilverTex.repeat.set(2, 2);

  return { fur: _kongFurTex, silver: _kongSilverTex };
}

export class KingKongManager {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(42, 0, 20);
  public readonly velocity = new THREE.Vector3();
  public yaw = -Math.PI * 0.65;
  public state: KongState = 'idle';
  public isRidden = false;
  public isGrounded = true;
  public speedKmh = 0;
  public health = 5000;
  public maxHealth = 5000;
  public arenaMode = false;
  public readonly boundingSphere = new THREE.Sphere(new THREE.Vector3(42, 7, 20), 16);

  // Articulated organic gorilla hierarchy
  private bodyPivot = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private jawGroup = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private leftForearm = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightForearm = new THREE.Group();
  private leftHip = new THREE.Group();
  private leftShin = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightShin = new THREE.Group();
  private riderAnchor = new THREE.Object3D();
  private arenaAxeGroup = new THREE.Group();

  // Animation & behavior timers
  private animPhase = 0;
  private chestBeatTimer = 0;
  private roarTimer = 0;
  private stepAccum = 0;
  private smashCooldown = 0;
  private arenaAttackCd = 0;
  private jumpWasPressed = false;
  private wasGrounded = true;
  private idleGestureTimer = 5;
  private callActiveTimer = 0;
  private _tmpVec = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.buildSculptedKong();
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);
  }

  private buildSculptedKong() {
    const tex = getKongTextures();

    const furMat = new THREE.MeshStandardMaterial({
      color: '#2c2b31',
      map: tex.fur,
      roughness: 0.94,
      metalness: 0.01,
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#8c94a3',
      map: tex.silver,
      roughness: 0.92,
      metalness: 0.02,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#1b1a1f',
      roughness: 0.88,
      metalness: 0.02,
    });
    const chestSkinMat = new THREE.MeshStandardMaterial({
      color: '#27242b',
      roughness: 0.86,
      metalness: 0.02,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.05,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: '#09090b',
      roughness: 0.25,
    });
    const fangMat = new THREE.MeshStandardMaterial({
      color: '#f4f0e4',
      roughness: 0.45,
      metalness: 0.02,
    });

    // Soft ground contact shadow disc beneath Kong
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 28),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.06;
    this.root.add(shadowDisc);

    this.root.add(this.bodyPivot);

    // ---- PELVIS / HIPS (y = 3.9) ----
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(2.35, 18, 14), furMat);
    pelvis.scale.set(1.16, 0.86, 1.0);
    pelvis.position.set(0, 3.9, -0.35);
    pelvis.castShadow = true;
    pelvis.receiveShadow = true;
    this.bodyPivot.add(pelvis);

    // ---- MASSIVE SILVERBACK TORSO ----
    this.torsoGroup.position.set(0, 4.6, -0.1);
    this.bodyPivot.add(this.torsoGroup);

    // Lower belly / obliques
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(2.45, 18, 14), furMat);
    abdomen.scale.set(1.06, 1.08, 0.96);
    abdomen.position.set(0, 1.35, 0.25);
    abdomen.castShadow = true;
    this.torsoGroup.add(abdomen);

    // Broad muscular barrel chest
    const chest = new THREE.Mesh(new THREE.SphereGeometry(3.05, 22, 18), furMat);
    chest.scale.set(1.18, 1.05, 0.92);
    chest.position.set(0, 3.65, 0.45);
    chest.castShadow = true;
    chest.receiveShadow = true;
    this.torsoGroup.add(chest);

    // Sculpted dark-leathery pectoral plates
    const pecGeo = new THREE.SphereGeometry(1.38, 16, 12);
    const pecL = new THREE.Mesh(pecGeo, chestSkinMat);
    pecL.scale.set(1.1, 0.85, 0.56);
    pecL.position.set(-1.35, 3.75, 2.55);
    const pecR = new THREE.Mesh(pecGeo, chestSkinMat);
    pecR.scale.set(1.1, 0.85, 0.56);
    pecR.position.set(1.35, 3.75, 2.55);
    this.torsoGroup.add(pecL, pecR);

    // Silverback dorsal saddle & massive trapezius hump
    const silverBack = new THREE.Mesh(new THREE.SphereGeometry(2.85, 20, 16), silverMat);
    silverBack.scale.set(1.12, 1.25, 0.72);
    silverBack.position.set(0, 3.35, -1.15);
    silverBack.castShadow = true;
    this.torsoGroup.add(silverBack);

    const traps = new THREE.Mesh(new THREE.SphereGeometry(2.3, 18, 14), silverMat);
    traps.scale.set(1.26, 0.78, 0.88);
    traps.position.set(0, 5.55, -0.15);
    this.torsoGroup.add(traps);

    // Subtle battle scar accent on chest (gives Kong movie character!)
    const scarMat = new THREE.MeshStandardMaterial({ color: '#473439', roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const scar = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1.15, 4, 6), scarMat);
      scar.position.set(0.65 + i * 0.24, 3.55 - i * 0.12, 3.16);
      scar.rotation.z = 0.48;
      this.torsoGroup.add(scar);
    }

    // ---- FRIENDLY SPIDER-MAN RIDER PERCH (mounted behind Kong's shoulders/neck!) ----
    this.riderAnchor.position.set(0, 6.28, -0.58);
    this.torsoGroup.add(this.riderAnchor);

    // ---- SCULPTED EXPRESSIVE GORILLA HEAD ----
    this.headGroup.position.set(0, 5.95, 1.35);
    this.torsoGroup.add(this.headGroup);

    // Rounded skull + sagittal crest
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(1.48, 20, 16), furMat);
    cranium.scale.set(0.96, 1.04, 1.05);
    cranium.position.set(0, 0.72, -0.1);
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    const sagittalCrest = new THREE.Mesh(new THREE.SphereGeometry(1.08, 16, 12), furMat);
    sagittalCrest.scale.set(0.76, 0.74, 1.02);
    sagittalCrest.position.set(0, 1.56, -0.25);
    this.headGroup.add(sagittalCrest);

    // Heavy iconic gorilla brow ridge
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.42, 8, 12), skinMat);
    brow.rotation.z = Math.PI / 2;
    brow.position.set(0, 0.96, 1.12);
    this.headGroup.add(brow);

    // Sculpted leathery face mask & wide snout
    const face = new THREE.Mesh(new THREE.SphereGeometry(1.12, 18, 14), skinMat);
    face.scale.set(0.94, 0.92, 0.88);
    face.position.set(0, 0.34, 0.72);
    this.headGroup.add(face);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 12), skinMat);
    muzzle.scale.set(1.06, 0.74, 0.96);
    muzzle.position.set(0, 0.08, 1.28);
    this.headGroup.add(muzzle);

    // Wide gorilla nostrils
    const nostrilGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const nosL = new THREE.Mesh(nostrilGeo, pupilMat);
    nosL.position.set(-0.26, 0.28, 1.98);
    const nosR = new THREE.Mesh(nostrilGeo, pupilMat);
    nosR.position.set(0.26, 0.28, 1.98);
    this.headGroup.add(nosL, nosR);

    // Warm expressive amber eyes
    const eyeGeo = new THREE.SphereGeometry(0.19, 12, 10);
    const pupilGeo = new THREE.SphereGeometry(0.095, 10, 8);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.48, 0.66, 1.32);
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(side * 0.48, 0.66, 1.46);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), skinMat);
      ear.scale.set(0.55, 1.0, 0.8);
      ear.position.set(side * 1.36, 0.64, 0.02);
      this.headGroup.add(eye, pupil, ear);
    }

    // Articulated Hinged Lower Jaw + White Fangs (opens wide during friendly roars!)
    this.jawGroup.position.set(0, -0.22, 0.75);
    const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), skinMat);
    jawMesh.scale.set(1.02, 0.66, 1.12);
    jawMesh.position.set(0, -0.18, 0.56);
    const chinFur = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), furMat);
    chinFur.scale.set(1.08, 0.62, 0.85);
    chinFur.position.set(0, -0.42, 0.35);
    this.jawGroup.add(jawMesh, chinFur);

    const fangGeo = new THREE.ConeGeometry(0.085, 0.28, 8);
    for (const side of [-1, 1]) {
      const lowerFang = new THREE.Mesh(fangGeo, fangMat);
      lowerFang.position.set(side * 0.34, 0.14, 1.02);
      this.jawGroup.add(lowerFang);

      const upperFang = new THREE.Mesh(fangGeo, fangMat);
      upperFang.rotation.x = Math.PI;
      upperFang.position.set(side * 0.38, -0.14, 1.78);
      this.headGroup.add(upperFang);
    }
    this.headGroup.add(this.jawGroup);

    // ---- LONG MUSCULAR KNUCKLE-WALKING ARMS ----
    const buildArm = (side: -1 | 1, shoulderGrp: THREE.Group, forearmGrp: THREE.Group) => {
      shoulderGrp.position.set(side * 3.35, 4.45, 0.35);
      this.torsoGroup.add(shoulderGrp);

      // Massive rounded deltoid
      const delt = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 14), furMat);
      delt.scale.set(1.06, 1.12, 1.04);
      delt.castShadow = true;
      shoulderGrp.add(delt);

      // Thick muscular bicep
      const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(1.06, 2.55, 10, 14), furMat);
      bicep.position.set(side * 0.22, -2.05, 0.18);
      bicep.rotation.z = side * 0.08;
      bicep.castShadow = true;
      shoulderGrp.add(bicep);

      // Forearm pivot at elbow
      forearmGrp.position.set(side * 0.38, -3.75, 0.32);
      shoulderGrp.add(forearmGrp);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.96, 2.75, 10, 14), furMat);
      forearm.position.set(0, -1.75, 0.35);
      forearm.rotation.x = -0.18;
      forearm.castShadow = true;
      forearmGrp.add(forearm);

      // Huge rounded gorilla fist / knuckles
      const fist = new THREE.Mesh(new THREE.SphereGeometry(1.08, 14, 12), skinMat);
      fist.scale.set(1.08, 0.92, 1.16);
      fist.position.set(0, -3.55, 0.72);
      fist.castShadow = true;
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.56, 6, 8), skinMat);
      thumb.position.set(-side * 0.72, -3.42, 0.85);
      thumb.rotation.z = side * 0.65;
      forearmGrp.add(fist, thumb);
    };

    buildArm(-1, this.leftShoulder, this.leftForearm);
    buildArm(1, this.rightShoulder, this.rightForearm);

    // Glowing Titan Dorsal Battle Axe carried during Kaiju Arena Matches!
    this.arenaAxeGroup.position.set(0, -3.5, 0.9);
    this.arenaAxeGroup.rotation.set(Math.PI * 0.42, 0, 0);
    const axeHaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 10.2, 8),
      new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.82 })
    );
    const axeBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 3.6, 2.4),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.85,
        roughness: 0.25,
      })
    );
    axeBlade.position.set(0, 3.8, 0.85);
    this.arenaAxeGroup.add(axeHaft, axeBlade);
    this.arenaAxeGroup.visible = false;
    this.rightForearm.add(this.arenaAxeGroup);

    // ---- STURDY POWERFUL GORILLA LEGS ----
    const buildLeg = (side: -1 | 1, hipGrp: THREE.Group, shinGrp: THREE.Group) => {
      hipGrp.position.set(side * 1.62, 3.65, -0.35);
      this.bodyPivot.add(hipGrp);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(1.18, 1.65, 10, 14), furMat);
      thigh.position.set(0, -1.05, 0.2);
      thigh.rotation.x = -0.18;
      thigh.castShadow = true;
      hipGrp.add(thigh);

      shinGrp.position.set(0, -2.05, 0.42);
      hipGrp.add(shinGrp);

      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.94, 1.35, 10, 14), furMat);
      calf.position.set(0, -0.85, -0.12);
      calf.rotation.x = 0.14;
      calf.castShadow = true;
      shinGrp.add(calf);

      // Wide gorilla foot
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.96, 14, 10), skinMat);
      foot.scale.set(0.95, 0.46, 1.48);
      foot.position.set(0, -1.55, 0.35);
      foot.castShadow = true;
      shinGrp.add(foot);
    };

    buildLeg(-1, this.leftHip, this.leftShin);
    buildLeg(1, this.rightHip, this.rightShin);
  }

  public setVisible(visible: boolean) {
    this.root.visible = visible;
  }

  /** World position of Spider-Man's shoulder perch on King Kong */
  public getRiderWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    this.riderAnchor.getWorldPosition(out);
    return out;
  }

  /** Web-zip target point right above Kong's shoulders */
  public getWebTargetPoint(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(this.position.x, this.position.y + 10.6, this.position.z);
  }

  public mount(audio: AudioManager) {
    this.isRidden = true;
    this.state = 'ridden';
    this.callActiveTimer = 0;
    this.roarTimer = 0.9;
    audio.playKongRoar();
  }

  public dismount(outExitPos: THREE.Vector3) {
    this.isRidden = false;
    this.state = 'idle';
    const sideX = Math.cos(this.yaw) * 4.5;
    const sideZ = -Math.sin(this.yaw) * 4.5;
    outExitPos.set(this.position.x + sideX, this.position.y + 8.5, this.position.z + sideZ);
  }

  /** Friendly whistle/call: brings Kong bounding over to player with an affectionate roar */
  public callToPlayer(px: number, pz: number, audio: AudioManager) {
    if (this.isRidden) {
      this.roarTimer = 1.1;
      audio.playKongRoar();
      return;
    }
    const dist = Math.hypot(px - this.position.x, pz - this.position.z);
    if (dist > 145) {
      // Bound quickly into the neighborhood ~34m away so player doesn't wait long across the huge 4km map
      const ang = Math.atan2(this.position.x - px, this.position.z - pz);
      this.position.set(px + Math.sin(ang) * 34, 8, pz + Math.cos(ang) * 34);
      this.velocity.set(0, 6, 0);
      this.isGrounded = false;
    }
    this.callActiveTimer = 16;
    this.roarTimer = 1.25;
    this.chestBeatTimer = 1.25;
    this.state = 'follow';
    audio.playKongRoar();
    audio.playKongChestBeat();
  }

  /** Epic friendly Chest-Beat Roar + Seismic Ground Slam (smashes props, scatters hostiles, bounces cars!) */
  public triggerChestBeatSmash(
    audio: AudioManager,
    cameraCtrl: CameraController,
    vfx: VFXManager,
    vehicles: VehicleManager,
    onGroundSlam?: (kx: number, ky: number, kz: number, radius: number) => void
  ): boolean {
    if (this.smashCooldown > 0) return false;
    this.smashCooldown = 1.1;
    this.chestBeatTimer = 1.05;
    this.roarTimer = 1.25;
    this.state = 'chest_beat';
    audio.playKongChestBeat();
    audio.playKongRoar();
    audio.playKongStomp();
    cameraCtrl.addShake(0.82);
    vfx.spawnBuildingCollapseRubble(this.position.x, this.position.y + 0.5, this.position.z, 16);
    vfx.spawnCollisionSparks(this.position.x, this.position.y + 0.8, this.position.z, 12);
    vehicles.applyKongShockwave(this.position.x, this.position.z, 36, 1.55);
    if (onGroundSlam) {
      onGroundSlam(this.position.x, this.position.y, this.position.z, 34);
    }
    return true;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    input: InputState,
    cameraYaw: number,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    cameraCtrl: CameraController,
    vehicles: VehicleManager,
    onGroundSlam?: (kx: number, ky: number, kz: number, radius: number) => void
  ) {
    if (this.smashCooldown > 0) this.smashCooldown = Math.max(0, this.smashCooldown - dt);
    if (this.chestBeatTimer > 0) this.chestBeatTimer = Math.max(0, this.chestBeatTimer - dt);
    if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);
    if (this.callActiveTimer > 0) this.callActiveTimer = Math.max(0, this.callActiveTimer - dt);

    const terrainY = world.groundHeightAt(this.position.x, this.position.z, null);
    const roofY = world.getBuildingRoofHeightAt(this.position.x, this.position.z, this.position.y + 1.5);
    const supportY = Math.max(terrainY, roofY);

    let moveSpeed = 0;

    if (this.isRidden) {
      // ---- PLAYER DIRECTLY RIDING ON KING KONG'S SHOULDERS ----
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

      const targetMaxSpeed = input.sprint ? 26.8 : 14.5; // Up to ~96 km/h!
      const targetVx = hasInput ? dirX * targetMaxSpeed : 0;
      const targetVz = hasInput ? dirZ * targetMaxSpeed : 0;

      const accel = this.isGrounded ? 9.5 : 3.2;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accel, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accel, dt);

      if (hasInput) {
        const desiredYaw = Math.atan2(dirX, dirZ);
        this.yaw = lerpAngle(this.yaw, desiredYaw, 1 - Math.exp(-8.5 * dt));
      }

      // Mega Kong Leap onto skyscrapers or across streets!
      if (input.jump && !this.jumpWasPressed && this.isGrounded) {
        this.velocity.y = input.sprint ? 29.5 : 24.5;
        if (hasInput) {
          this.velocity.x += dirX * 9.5;
          this.velocity.z += dirZ * 9.5;
        }
        this.isGrounded = false;
        this.state = 'leap';
        audio.playKongLeap();
        vfx.spawnSandDust(this.position.x, this.position.y + 0.4, this.position.z);
      }
      this.jumpWasPressed = input.jump;

      // Left-Click Chest-Beat Smash while riding!
      if (input.fire && this.smashCooldown <= 0) {
        this.triggerChestBeatSmash(audio, cameraCtrl, vfx, vehicles, onGroundSlam);
      }

      if (this.chestBeatTimer > 0) {
        this.state = 'chest_beat';
      } else if (!this.isGrounded) {
        this.state = 'leap';
      } else {
        this.state = 'ridden';
      }
    } else {
      // ---- FRIENDLY AI COMPANION MODE ----
      const dx = playerPos.x - this.position.x;
      const dz = playerPos.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      const shouldFollow = this.callActiveTimer > 0 ? dist > 13.5 : dist > 26 && dist < 240;

      if (shouldFollow && dist > 0.1) {
        const nx = dx / dist;
        const nz = dz / dist;
        const followSpeed = dist > 55 ? 21.5 : 13.2;
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, nx * followSpeed, 6.5, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, nz * followSpeed, 6.5, dt);
        this.yaw = lerpAngle(this.yaw, Math.atan2(nx, nz), 1 - Math.exp(-6.5 * dt));
        this.state = 'follow';
      } else {
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 8.5, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 8.5, dt);
        // Turn gently to face Spider-Man buddy when nearby
        if (dist < 42 && dist > 1.5) {
          this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-3.2 * dt));
        }
        if (this.chestBeatTimer > 0) {
          this.state = 'chest_beat';
        } else if (this.roarTimer > 0) {
          this.state = 'roar';
        } else {
          this.state = 'idle';
          this.idleGestureTimer -= dt;
          if (this.idleGestureTimer <= 0 && dist < 38) {
            this.idleGestureTimer = 9 + Math.random() * 8;
            this.chestBeatTimer = 1.05;
            audio.playKongChestBeat();
          }
        }
      }
    }

    // ---- GRAVITY & LANDING IMPACT ----
    this.velocity.y -= 28.5 * dt;
    this.position.y += this.velocity.y * dt;

    if (this.position.y <= supportY) {
      if (!this.wasGrounded && this.velocity.y < -12) {
        // Monumental Kong Landing Stomp!
        audio.playKongStomp();
        const distToPlayer = this.position.distanceTo(playerPos);
        if (distToPlayer < 75 || this.isRidden) {
          cameraCtrl.addShake(this.isRidden ? 0.52 : Math.max(0.15, (1 - distToPlayer / 75) * 0.45));
        }
        vfx.spawnBuildingCollapseRubble(this.position.x, supportY + 0.3, this.position.z, 7.5);
        vehicles.applyKongShockwave(this.position.x, this.position.z, 22, 0.9);
      }
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }
    this.wasGrounded = this.isGrounded;

    // Horizontal motion + O(1) building collision (expanded east for India/Kerala!)
    const nextX = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -2060, 2400);
    const nextZ = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -2010, 2010);
    const resolved = world.resolveCircleCollision(nextX, this.position.y + 1.2, nextZ, 3.15, null);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    moveSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speedKmh = moveSpeed * 3.6;

    // Rhythmic stomp sound & subtle tremor during knuckle-gallop
    if (this.isGrounded && moveSpeed > 3.2) {
      this.stepAccum += dt * (moveSpeed > 18 ? 3.5 : 2.2);
      if (this.stepAccum >= 1.0) {
        this.stepAccum = 0;
        const distToPlayer = this.position.distanceTo(playerPos);
        if (this.isRidden || distToPlayer < 65) {
          audio.playKongStomp();
          if (this.isRidden && moveSpeed > 16) {
            cameraCtrl.addShake(0.14);
          }
        }
      }
    }

    // Animate organic gorilla rig
    this.arenaAxeGroup.visible = this.arenaMode && this.health > 0;
    this.animateKong(dt, elapsed, moveSpeed);

    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.boundingSphere.center.set(this.position.x, this.position.y + 7.0, this.position.z);
  }

  public resetArenaStats(x: number, z: number, yaw: number) {
    this.arenaMode = true;
    this.isRidden = false;
    this.health = this.maxHealth;
    this.chestBeatTimer = 0;
    this.roarTimer = 0.8;
    this.smashCooldown = 0.8;
    this.arenaAttackCd = 0.5;
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.isGrounded = true;
    this.state = 'idle';
    this.arenaAxeGroup.visible = true;
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
  }

  public takeArenaDamage(dmg: number, vfx: VFXManager): boolean {
    if (this.health <= 0) return false;
    this.health = Math.max(0, this.health - dmg);
    vfx.spawnImpactSparks(this.position.x, this.position.y + 6.5, this.position.z, '#38bdf8', 12);
    return this.health <= 0;
  }

  public updateArenaAI(
    dt: number,
    elapsed: number,
    godzillaPos: THREE.Vector3,
    godzillaAlive: boolean,
    arenaCenter: { x: number; z: number },
    arenaRadius: number,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    cameraCtrl: CameraController,
    vehicles: VehicleManager,
    onHitGodzilla: (dmg: number) => void
  ) {
    this.arenaAxeGroup.visible = this.arenaMode && this.health > 0;
    if (this.smashCooldown > 0) this.smashCooldown = Math.max(0, this.smashCooldown - dt);
    if (this.chestBeatTimer > 0) this.chestBeatTimer = Math.max(0, this.chestBeatTimer - dt);
    if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);
    if (this.arenaAttackCd > 0) this.arenaAttackCd = Math.max(0, this.arenaAttackCd - dt);

    const dx = godzillaPos.x - this.position.x;
    const dz = godzillaPos.z - this.position.z;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    const nx = dx / dist;
    const nz = dz / dist;

    if (this.health <= 0) {
      this.velocity.set(0, 0, 0);
      this.root.position.copy(this.position);
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, -2.8, 4, dt);
      this.torsoGroup.rotation.x = THREE.MathUtils.damp(this.torsoGroup.rotation.x, 1.15, 4, dt);
      return;
    }

    if (godzillaAlive) {
      this.yaw = lerpAngle(this.yaw, Math.atan2(nx, nz), 1 - Math.exp(-7.0 * dt));

      // Kong charges aggressively & leaps across the arena!
      const moveSpd = dist > 15 ? 21.5 : 4.0;
      const circle = Math.cos(elapsed * 1.15) * 6.5;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, nx * moveSpd - nz * circle, 6, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, nz * moveSpd + nx * circle, 6, dt);

      if (dist > 34 && dist < 76 && this.isGrounded && this.arenaAttackCd <= 0) {
        // Kong Battle Axe Leap Smash!
        this.arenaAttackCd = 2.6;
        this.velocity.y = 25;
        this.velocity.x = nx * 28;
        this.velocity.z = nz * 28;
        this.isGrounded = false;
        this.roarTimer = 0.8;
        audio.playKongLeap();
      } else if (dist <= 18 && this.smashCooldown <= 0 && this.isGrounded) {
        if (this.triggerChestBeatSmash(audio, cameraCtrl, vfx, vehicles)) {
          onHitGodzilla(290);
        }
      } else if (dist <= 17 && this.arenaAttackCd <= 0) {
        this.arenaAttackCd = 1.25;
        this.roarTimer = 0.55;
        audio.playKongStomp();
        vfx.spawnImpactSparks(godzillaPos.x, godzillaPos.y + 8, godzillaPos.z, '#38bdf8', 16);
        onHitGodzilla(240);
      }
    } else {
      // Victory Chest-Beat Roar!
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 6, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 6, dt);
      if (this.chestBeatTimer <= 0) {
        this.chestBeatTimer = 1.5;
        audio.playKongChestBeat();
      }
    }

    const supportY = Math.max(0, world.groundHeightAt(this.position.x, this.position.z, null));
    this.velocity.y -= 28.5 * dt;
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= supportY) {
      if (!this.wasGrounded && this.velocity.y < -12) {
        audio.playKongStomp();
        vfx.spawnBuildingCollapseRubble(this.position.x, supportY + 0.3, this.position.z, 8.5);
        if (godzillaAlive && dist < 24) {
          onHitGodzilla(270);
        }
      }
      this.position.y = supportY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else {
      this.isGrounded = false;
    }
    this.wasGrounded = this.isGrounded;

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    const offX = this.position.x - arenaCenter.x;
    const offZ = this.position.z - arenaCenter.z;
    const rDist = Math.hypot(offX, offZ);
    const maxR = arenaRadius - 10;
    if (rDist > maxR && rDist > 0.01) {
      this.position.x = arenaCenter.x + (offX / rDist) * maxR;
      this.position.z = arenaCenter.z + (offZ / rDist) * maxR;
    }

    const moveSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speedKmh = moveSpeed * 3.6;
    this.animateKong(dt, elapsed, moveSpeed);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.boundingSphere.center.set(this.position.x, this.position.y + 7.0, this.position.z);
  }

  private animateKong(dt: number, elapsed: number, moveSpeed: number) {
    const moving = moveSpeed > 1.2 && this.isGrounded;
    const sprinting = moveSpeed > 17.5;
    if (moving) {
      this.animPhase += dt * (sprinting ? 10.5 : 6.4);
    } else {
      this.animPhase += dt * 1.9;
    }

    const breathe = Math.sin(elapsed * 2.4) * 0.05;

    if (this.chestBeatTimer > 0) {
      // Iconic King Kong Upright Chest-Beat & Roar!
      const beat = Math.sin(elapsed * 26);
      this.bodyPivot.position.y = 0.35 + Math.abs(beat) * 0.12;
      this.torsoGroup.rotation.x = -0.18;
      this.headGroup.rotation.x = -0.26;
      this.jawGroup.rotation.x = 0.52 + Math.sin(elapsed * 18) * 0.08;

      this.leftShoulder.rotation.set(-0.95 + beat * 0.32, 0.35, -0.45);
      this.leftForearm.rotation.set(-1.38 - beat * 0.28, 0, 0.42);
      this.rightShoulder.rotation.set(-0.95 - beat * 0.32, -0.35, 0.45);
      this.rightForearm.rotation.set(-1.38 + beat * 0.28, 0, -0.42);

      this.leftHip.rotation.x = -0.16;
      this.leftShin.rotation.x = 0.24;
      this.rightHip.rotation.x = -0.16;
      this.rightShin.rotation.x = 0.24;
      return;
    }

    if (!this.isGrounded) {
      // Heroic Sky-High Kong Mega-Leap Pose!
      this.bodyPivot.position.y = 0.25;
      this.torsoGroup.rotation.x = 0.22;
      this.headGroup.rotation.x = -0.15;
      this.jawGroup.rotation.x = 0.32;

      this.leftShoulder.rotation.set(-1.15, 0, -0.32);
      this.leftForearm.rotation.set(-0.55, 0, 0);
      this.rightShoulder.rotation.set(-1.15, 0, 0.32);
      this.rightForearm.rotation.set(-0.55, 0, 0);

      this.leftHip.rotation.x = -0.62;
      this.leftShin.rotation.x = 0.95;
      this.rightHip.rotation.x = -0.42;
      this.rightShin.rotation.x = 0.72;
      return;
    }

    if (moving) {
      // Powerful Gorilla Knuckle-Gallop / Upright Charge!
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);
      const stride = sprinting ? 0.85 : 0.56;

      this.bodyPivot.position.y = Math.abs(c) * (sprinting ? 0.65 : 0.32);
      this.torsoGroup.rotation.x = sprinting ? 0.38 : 0.26;
      this.torsoGroup.rotation.y = s * 0.14;
      this.headGroup.rotation.x = sprinting ? -0.26 : -0.18;
      this.jawGroup.rotation.x = this.roarTimer > 0 ? 0.48 : 0.08;

      // Long knuckle-arms swing dynamically with counter-phase
      this.leftShoulder.rotation.set(-s * stride - 0.18, 0, -0.14);
      this.leftForearm.rotation.set(-0.32 + Math.max(0, s) * 0.22, 0, 0);
      this.rightShoulder.rotation.set(s * stride - 0.18, 0, 0.14);
      this.rightForearm.rotation.set(-0.32 + Math.max(0, -s) * 0.22, 0, 0);

      this.leftHip.rotation.x = s * stride * 0.85 - 0.12;
      this.leftShin.rotation.x = Math.max(0.15, -s * 0.65 + 0.25);
      this.rightHip.rotation.x = -s * stride * 0.85 - 0.12;
      this.rightShin.rotation.x = Math.max(0.15, s * 0.65 + 0.25);
      return;
    }

    // Calm Friendly Breathing Idle Stance
    this.bodyPivot.position.y = breathe * 1.4;
    this.torsoGroup.rotation.x = 0.16 + breathe * 0.4;
    this.torsoGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.06;
    this.headGroup.rotation.x = -0.08;
    this.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.14;
    this.jawGroup.rotation.x = this.roarTimer > 0 ? 0.46 : 0.04;

    this.leftShoulder.rotation.set(-0.14 + breathe, 0, -0.16);
    this.leftForearm.rotation.set(-0.28, 0, 0.06);
    this.rightShoulder.rotation.set(-0.14 + breathe, 0, 0.16);
    this.rightForearm.rotation.set(-0.28, 0, -0.06);

    this.leftHip.rotation.x = -0.14;
    this.leftShin.rotation.x = 0.22;
    this.rightHip.rotation.x = -0.14;
    this.rightShin.rotation.x = 0.22;
  }
}
