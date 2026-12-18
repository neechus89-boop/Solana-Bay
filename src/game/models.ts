import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EmoteId, OutfitSpec, PlayerAppearance, VehicleSpec, WeaponId } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  chestPivot: THREE.Group;
  torsoMesh: THREE.Mesh;
  shirtMesh: THREE.Mesh;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh;
  hatMesh: THREE.Mesh;
  shadesMesh: THREE.Mesh;
  hairMeshes: Record<string, THREE.Object3D>;
  chainMesh: THREE.Mesh;
  watchMesh: THREE.Mesh;
  tattooMesh: THREE.Mesh;
  phoneMesh: THREE.Mesh;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  weaponMount: THREE.Group;
  weaponMesh: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  hatMat: THREE.MeshStandardMaterial;
  shadesMat: THREE.MeshStandardMaterial;
  chainMat: THREE.MeshStandardMaterial;
  watchMat: THREE.MeshStandardMaterial;
  isSpiderMan?: boolean;
  isSheruBhai?: boolean;
  leftWristAnchor?: THREE.Object3D;
  rightWristAnchor?: THREE.Object3D;
}

export interface VehicleRig {
  root: THREE.Group;
  chassisPivot: THREE.Group;
  bodyMesh: THREE.Mesh;
  paintMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  leftTurnMat: THREE.MeshStandardMaterial;
  rightTurnMat: THREE.MeshStandardMaterial;
  underglowMat: THREE.MeshBasicMaterial;
  underglowMesh: THREE.Mesh;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  turretPivot?: THREE.Group;
  propellerMesh?: THREE.Object3D;
  rotorMain?: THREE.Object3D;
  rotorTail?: THREE.Object3D;
  gearGroup?: THREE.Group;
  afterburnerMat?: THREE.MeshStandardMaterial;
  smokeGroup: THREE.Group;
  cockpitGroup?: THREE.Group;
  steeringWheelMesh?: THREE.Object3D;
  speedNeedleMesh?: THREE.Object3D;
  exteriorRoofGroup?: THREE.Group;
  chauffeurGroup?: THREE.Group;
}

// Shared reusable smooth anatomical geometries for articulated characters
const _charGeo = {
  torso: new RoundedBoxGeometry(0.45, 0.54, 0.25, 4, 0.085),
  collar: new RoundedBoxGeometry(0.41, 0.09, 0.24, 3, 0.035),
  shirt: new RoundedBoxGeometry(0.19, 0.47, 0.26, 3, 0.048),
  pelvis: new RoundedBoxGeometry(0.41, 0.19, 0.235, 4, 0.068),
  neck: new THREE.CylinderGeometry(0.064, 0.074, 0.11, 14),
  head: new THREE.SphereGeometry(0.16, 24, 20),
  hairShort: new THREE.SphereGeometry(0.169, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
  hairFadeTop: new RoundedBoxGeometry(0.22, 0.09, 0.24, 3, 0.036),
  hairPomp: new RoundedBoxGeometry(0.21, 0.13, 0.29, 3, 0.052),
  hairAfro: new THREE.SphereGeometry(0.228, 22, 18),
  hairLongBack: new RoundedBoxGeometry(0.27, 0.34, 0.12, 3, 0.048),
  visor: new RoundedBoxGeometry(0.23, 0.054, 0.058, 3, 0.018),
  hatCrown: new THREE.CylinderGeometry(0.145, 0.164, 0.11, 20),
  hatBrim: new THREE.CylinderGeometry(0.218, 0.218, 0.024, 20),
  upperArm: new THREE.CapsuleGeometry(0.066, 0.145, 8, 14),
  forearm: new THREE.CapsuleGeometry(0.056, 0.14, 8, 14),
  hand: new THREE.SphereGeometry(0.054, 12, 10),
  thigh: new THREE.CapsuleGeometry(0.086, 0.18, 8, 14),
  shin: new THREE.CapsuleGeometry(0.072, 0.175, 8, 14),
  shoe: new RoundedBoxGeometry(0.155, 0.105, 0.27, 3, 0.042),
  chain: new THREE.TorusGeometry(0.115, 0.018, 10, 22, Math.PI),
  watch: new THREE.CylinderGeometry(0.063, 0.063, 0.045, 14),
  tattoo: new THREE.CylinderGeometry(0.059, 0.056, 0.175, 14),
  phone: new RoundedBoxGeometry(0.078, 0.148, 0.016, 2, 0.006),
  shadowDisc: new THREE.CircleGeometry(0.42, 24),
  eyeWhite: new THREE.SphereGeometry(0.021, 10, 8),
  eyePupil: new THREE.SphereGeometry(0.011, 8, 8),
  eyebrow: new THREE.BoxGeometry(0.044, 0.011, 0.014),
  nose: new THREE.ConeGeometry(0.017, 0.044, 8),
  ear: new THREE.SphereGeometry(0.026, 8, 8),
  mouth: new THREE.BoxGeometry(0.048, 0.009, 0.01),
  belt: new RoundedBoxGeometry(0.435, 0.052, 0.255, 2, 0.012),
  buckle: new THREE.BoxGeometry(0.068, 0.046, 0.022),
  lapel: new RoundedBoxGeometry(0.072, 0.31, 0.036, 2, 0.012),
  shoulderCap: new THREE.SphereGeometry(0.076, 10, 8),
  shoeSole: new RoundedBoxGeometry(0.162, 0.028, 0.278, 2, 0.01),
};

const _sharedFaceMats = {
  eyeWhite: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 }),
  eyePupil: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.12, metalness: 0.2 }),
  mouth: new THREE.MeshStandardMaterial({ color: '#9f5f53', roughness: 0.62 }),
  belt: new THREE.MeshStandardMaterial({ color: '#1f1b18', roughness: 0.52, metalness: 0.15 }),
  buckle: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 }),
  sole: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78 }),
};

const _shadowDiscMat = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});

let _spiderRedWebTex: THREE.CanvasTexture | null = null;
let _spiderMaskTex: THREE.CanvasTexture | null = null;
let _spiderBlueSuitTex: THREE.CanvasTexture | null = null;

function getSpiderSuitTextures() {
  if (_spiderRedWebTex && _spiderMaskTex && _spiderBlueSuitTex) {
    return { redWeb: _spiderRedWebTex, mask: _spiderMaskTex, blueSuit: _spiderBlueSuitTex };
  }

  // 1. Matte Crimson Spider-Man Webbed Suit + Chest Spider Emblem
  const redCanvas = document.createElement('canvas');
  redCanvas.width = 512;
  redCanvas.height = 512;
  const rctx = redCanvas.getContext('2d');
  if (rctx) {
    rctx.fillStyle = '#c81d25';
    rctx.fillRect(0, 0, 512, 512);
    // Fine matte athletic hex fabric micro-grain
    rctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 0; y < 512; y += 8) {
      for (let x = (y % 16 === 0 ? 0 : 4); x < 512; x += 8) {
        rctx.fillRect(x, y, 3, 3);
      }
    }
    // Classic raised black web lines
    rctx.strokeStyle = '#18181b';
    rctx.lineWidth = 3.2;
    for (let x = 0; x <= 512; x += 42) {
      rctx.beginPath();
      rctx.moveTo(x, 0);
      rctx.lineTo(x, 512);
      rctx.stroke();
    }
    for (let y = 0; y <= 512; y += 40) {
      rctx.beginPath();
      for (let x = 0; x <= 512; x += 42) {
        if (x === 0) rctx.moveTo(x, y);
        else rctx.quadraticCurveTo(x - 21, y + 10, x, y);
      }
      rctx.stroke();
    }
    // Bold Chest Spider Emblem centered
    rctx.save();
    rctx.translate(256, 236);
    rctx.fillStyle = '#09090b';
    rctx.strokeStyle = '#09090b';
    rctx.lineWidth = 8;
    rctx.lineCap = 'round';
    // Spider body & head
    rctx.beginPath();
    rctx.ellipse(0, 14, 18, 28, 0, 0, Math.PI * 2);
    rctx.fill();
    rctx.beginPath();
    rctx.ellipse(0, -20, 12, 14, 0, 0, Math.PI * 2);
    rctx.fill();
    // 8 sharp angular spider legs
    const legDefs = [
      [-14, -12, -52, -48, -68, -96],
      [-16, -2, -62, -16, -86, -42],
      [-16, 10, -64, 24, -84, 58],
      [-14, 22, -48, 56, -60, 102],
    ];
    for (const [x0, y0, x1, y1, x2, y2] of legDefs) {
      for (const s of [-1, 1]) {
        rctx.beginPath();
        rctx.moveTo(x0 * s, y0);
        rctx.lineTo(x1 * s, y1);
        rctx.lineTo(x2 * s, y2);
        rctx.stroke();
      }
    }
    rctx.restore();
  }
  _spiderRedWebTex = new THREE.CanvasTexture(redCanvas);
  _spiderRedWebTex.colorSpace = THREE.SRGBColorSpace;
  _spiderRedWebTex.wrapS = THREE.RepeatWrapping;
  _spiderRedWebTex.wrapT = THREE.RepeatWrapping;

  // 2. Radial Webbed Spider-Man Mask Texture
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 512;
  maskCanvas.height = 512;
  const mctx = maskCanvas.getContext('2d');
  if (mctx) {
    mctx.fillStyle = '#cc1f28';
    mctx.fillRect(0, 0, 512, 512);
    mctx.strokeStyle = '#18181b';
    mctx.lineWidth = 3.2;
    const cx = 256;
    const cy = 264;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      mctx.beginPath();
      mctx.moveTo(cx, cy);
      mctx.lineTo(cx + Math.cos(ang) * 360, cy + Math.sin(ang) * 360);
      mctx.stroke();
    }
    for (let r = 34; r <= 340; r += 36) {
      mctx.beginPath();
      mctx.arc(cx, cy, r, 0, Math.PI * 2);
      mctx.stroke();
    }
  }
  _spiderMaskTex = new THREE.CanvasTexture(maskCanvas);
  _spiderMaskTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Matte Deep Royal Blue Athletic Suit Fabric
  const blueCanvas = document.createElement('canvas');
  blueCanvas.width = 256;
  blueCanvas.height = 256;
  const bctx = blueCanvas.getContext('2d');
  if (bctx) {
    bctx.fillStyle = '#153a7a';
    bctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < 256; y += 6) {
      for (let x = (y % 12 === 0 ? 0 : 3); x < 256; x += 6) {
        bctx.fillRect(x, y, 2, 2);
      }
    }
    // Subtle athletic seam panels
    bctx.strokeStyle = 'rgba(10,20,45,0.45)';
    bctx.lineWidth = 3;
    bctx.strokeRect(6, 6, 244, 244);
  }
  _spiderBlueSuitTex = new THREE.CanvasTexture(blueCanvas);
  _spiderBlueSuitTex.colorSpace = THREE.SRGBColorSpace;
  _spiderBlueSuitTex.wrapS = THREE.RepeatWrapping;
  _spiderBlueSuitTex.wrapT = THREE.RepeatWrapping;

  return { redWeb: _spiderRedWebTex, mask: _spiderMaskTex, blueSuit: _spiderBlueSuitTex };
}

export function createCharacterRig(
  palette: {
    jacketColor: string;
    shirtColor: string;
    pantsColor: string;
    shoeColor: string;
    hairColor: string;
    hatColor: string | null;
    skinColor?: string;
    isSpiderMan?: boolean;
    isSheruBhai?: boolean;
  },
  castShadow = true
): CharacterRig {
  const root = new THREE.Group();
  const isSpidey = Boolean(palette.isSpiderMan);
  const isSheru = Boolean(palette.isSheruBhai);
  const spideyTex = isSpidey ? getSpiderSuitTextures() : null;

  // Soft contact shadow disc at ground level so character always feels grounded
  const shadowDisc = new THREE.Mesh(_charGeo.shadowDisc, _shadowDiscMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: isSpidey ? '#cc1f28' : (palette.skinColor || '#e2b594'),
    map: isSpidey ? spideyTex!.mask : null,
    roughness: isSpidey ? 0.84 : 0.72,
    metalness: 0.02,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: isSpidey ? '#ffffff' : palette.jacketColor,
    map: isSpidey ? spideyTex!.redWeb : null,
    roughness: isSpidey ? 0.84 : 0.78,
    metalness: 0.03,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: isSpidey ? '#ffffff' : palette.shirtColor,
    map: isSpidey ? spideyTex!.redWeb : null,
    roughness: 0.86,
    metalness: 0.0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isSpidey ? '#ffffff' : palette.pantsColor,
    map: isSpidey ? spideyTex!.blueSuit : null,
    roughness: 0.86,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: isSpidey ? '#ffffff' : palette.shoeColor,
    map: isSpidey ? spideyTex!.redWeb : null,
    roughness: 0.84,
    metalness: 0.03,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: palette.hairColor,
    roughness: 0.88,
    metalness: 0.02,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: palette.hatColor || '#18181b',
    roughness: 0.82,
    metalness: 0.04,
  });
  const shadesMat = new THREE.MeshStandardMaterial({
    color: '#09090b',
    roughness: 0.12,
    metalness: 0.9,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.2,
    metalness: 0.95,
  });
  const watchMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#000000',
    emissiveIntensity: 0,
    roughness: 0.22,
    metalness: 0.92,
  });
  const tattooMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.78,
    metalness: 0.08,
  });

  // Pelvis (hips at y = 0.76)
  const pelvis = new THREE.Mesh(_charGeo.pelvis, pantsMat);
  pelvis.position.set(0, 0.76, 0);
  pelvis.castShadow = castShadow;
  bodyPivot.add(pelvis);

  // Chest / Upper Body Pivot for torso twist & breathing
  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.84, 0);
  bodyPivot.add(chestPivot);

  const torsoMesh = new THREE.Mesh(
    isSpidey ? new THREE.CylinderGeometry(0.24, 0.175, 0.52, 16) : _charGeo.torso,
    jacketMat
  );
  if (isSpidey) {
    torsoMesh.scale.set(1.06, 1.0, 0.68);
  }
  torsoMesh.position.set(0, 0.27, 0);
  torsoMesh.castShadow = castShadow;
  torsoMesh.receiveShadow = true;
  chestPivot.add(torsoMesh);

  const collar = new THREE.Mesh(_charGeo.collar, jacketMat);
  collar.position.set(0, 0.54, 0);
  collar.visible = !isSpidey;
  chestPivot.add(collar);

  const shirtMesh = new THREE.Mesh(_charGeo.shirt, shirtMat);
  shirtMesh.position.set(0, 0.27, 0.01);
  shirtMesh.visible = !isSpidey;
  chestPivot.add(shirtMesh);

  // Luxury Neck Chain (toggled via Aurelia Jewelers)
  const chainMesh = new THREE.Mesh(_charGeo.chain, chainMat);
  chainMesh.position.set(0, 0.48, 0.135);
  chainMesh.rotation.z = Math.PI;
  chainMesh.visible = false;
  chestPivot.add(chainMesh);

  // Neck + Head group
  const neck = new THREE.Mesh(_charGeo.neck, skinMat);
  neck.position.set(0, 0.59, 0);
  chestPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.71, 0);
  chestPivot.add(headGroup);

  const headMesh = new THREE.Mesh(_charGeo.head, skinMat);
  headMesh.castShadow = castShadow;
  if (!isSpidey && !isSheru) {
    // Natural realistic oval cranial proportions
    headMesh.scale.set(0.94, 1.06, 0.99);
  }
  headGroup.add(headMesh);

  // Realistic Sculpted Human Facial Features, Ears, Tailored Lapels & Leather Belt (Zero-allocation shared geometries)
  if (!isSpidey && !isSheru) {
    for (const side of [-1, 1] as const) {
      const eyeW = new THREE.Mesh(_charGeo.eyeWhite, _sharedFaceMats.eyeWhite);
      eyeW.scale.set(1.15, 0.78, 0.65);
      eyeW.position.set(side * 0.052, 0.026, 0.138);
      const pupil = new THREE.Mesh(_charGeo.eyePupil, _sharedFaceMats.eyePupil);
      pupil.position.set(side * 0.052, 0.026, 0.15);
      const brow = new THREE.Mesh(_charGeo.eyebrow, hairMat);
      brow.position.set(side * 0.054, 0.054, 0.141);
      brow.rotation.z = side * -0.08;
      const ear = new THREE.Mesh(_charGeo.ear, skinMat);
      ear.scale.set(0.55, 1.15, 0.8);
      ear.position.set(side * 0.15, 0.006, 0.0);
      headGroup.add(eyeW, pupil, brow, ear);
    }
    const nose = new THREE.Mesh(_charGeo.nose, skinMat);
    nose.position.set(0, -0.004, 0.154);
    nose.rotation.x = Math.PI * 0.16;
    const mouth = new THREE.Mesh(_charGeo.mouth, _sharedFaceMats.mouth);
    mouth.position.set(0, -0.062, 0.138);
    headGroup.add(nose, mouth);

    // Tailored Jacket Lapels + Waist Leather Belt & Metallic Buckle
    const lapelL = new THREE.Mesh(_charGeo.lapel, jacketMat);
    lapelL.position.set(-0.105, 0.34, 0.122);
    lapelL.rotation.z = -0.18;
    const lapelR = new THREE.Mesh(_charGeo.lapel, jacketMat);
    lapelR.position.set(0.105, 0.34, 0.122);
    lapelR.rotation.z = 0.18;
    const beltMesh = new THREE.Mesh(_charGeo.belt, _sharedFaceMats.belt);
    beltMesh.position.set(0, 0.015, 0);
    const buckleMesh = new THREE.Mesh(_charGeo.buckle, _sharedFaceMats.buckle);
    buckleMesh.position.set(0, 0.015, 0.128);
    chestPivot.add(lapelL, lapelR, beltMesh, buckleMesh);
  }

  // Multiple Hairstyles (customizable at Solana Cuts Barber!)
  const hairShort = new THREE.Mesh(_charGeo.hairShort, hairMat);
  hairShort.position.set(0, 0.02, -0.01);

  const hairFade = new THREE.Group();
  const fadeBase = new THREE.Mesh(_charGeo.hairShort, hairMat);
  fadeBase.scale.set(0.98, 0.85, 0.98);
  fadeBase.position.set(0, 0.04, -0.01);
  const fadeTop = new THREE.Mesh(_charGeo.hairFadeTop, hairMat);
  fadeTop.position.set(0, 0.145, 0.01);
  hairFade.add(fadeBase, fadeTop);
  hairFade.visible = false;

  const hairPomp = new THREE.Group();
  const pompBase = new THREE.Mesh(_charGeo.hairShort, hairMat);
  pompBase.position.set(0, 0.02, -0.01);
  const pompCrest = new THREE.Mesh(_charGeo.hairPomp, hairMat);
  pompCrest.position.set(0, 0.15, 0.04);
  pompCrest.rotation.x = -0.15;
  hairPomp.add(pompBase, pompCrest);
  hairPomp.visible = false;

  const hairAfro = new THREE.Mesh(_charGeo.hairAfro, hairMat);
  hairAfro.position.set(0, 0.065, -0.02);
  hairAfro.visible = false;

  const hairLong = new THREE.Group();
  const longTop = new THREE.Mesh(_charGeo.hairShort, hairMat);
  longTop.position.set(0, 0.02, -0.01);
  const longBack = new THREE.Mesh(_charGeo.hairLongBack, hairMat);
  longBack.position.set(0, -0.08, -0.11);
  hairLong.add(longTop, longBack);
  hairLong.visible = false;

  headGroup.add(hairShort, hairFade, hairPomp, hairAfro, hairLong);
  const hairMeshes: Record<string, THREE.Object3D> = {
    short: hairShort,
    fade: hairFade,
    pompadour: hairPomp,
    afro: hairAfro,
    long: hairLong,
  };

  // Shades / Sunglasses
  const shadesMesh = new THREE.Mesh(_charGeo.visor, shadesMat);
  shadesMesh.position.set(0, 0.02, 0.138);
  headGroup.add(shadesMesh);

  // Optional hat
  const hatMesh = new THREE.Mesh(_charGeo.hatCrown, hatMat);
  hatMesh.position.set(0, 0.13, 0);
  const brim = new THREE.Mesh(_charGeo.hatBrim, hatMat);
  brim.position.set(0, -0.045, 0.04);
  hatMesh.add(brim);
  hatMesh.visible = !isSpidey && Boolean(palette.hatColor);
  headGroup.add(hatMesh);

  // Authentic Enhanced Spider-Man Suit Details (Sculpted Athletic V-Chest, Oversized Angular White Eye Lenses, Contoured Mask & Back Spider!)
  if (isSpidey) {
    shadesMesh.visible = false;
    Object.values(hairMeshes).forEach((m) => { m.visible = false; });

    // Sleek sculpted athletic cranial contour (slightly taller/narrower heroic mask profile)
    headMesh.scale.set(0.95, 1.07, 1.02);

    // Sculpted athletic upper pectoral/shoulder yoke
    const chestSculpt = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 14), jacketMat);
    chestSculpt.scale.set(1.16, 0.78, 0.76);
    chestSculpt.position.set(0, 0.39, 0.015);
    chestPivot.add(chestSculpt);

    // Expressive Oversized Spider-Man Mask Eye Lenses (bold black sculpted brow frame + crisp matte white lens)
    const eyeFrameMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.78, metalness: 0.06 });
    const eyeLensMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#f1f5f9',
      emissiveIntensity: 0.22,
      roughness: 0.48,
      metalness: 0.02,
    });
    const makeSpideyEye = (side: -1 | 1) => {
      const eyeGroup = new THREE.Group();
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.02);
      shape.quadraticCurveTo(0.04, -0.046, 0.084, 0.014);
      shape.quadraticCurveTo(0.062, 0.062, 0.005, 0.028);
      shape.closePath();
      const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 });
      const frameMesh = new THREE.Mesh(frameGeo, eyeFrameMat);
      const lensMesh = new THREE.Mesh(frameGeo, eyeLensMat);
      lensMesh.scale.set(0.76, 0.72, 1.18);
      lensMesh.position.set(0.011, 0.004, 0.003);
      eyeGroup.add(frameMesh, lensMesh);
      if (side === -1) {
        eyeGroup.scale.x = -1;
      }
      eyeGroup.position.set(side * 0.012, 0.018, 0.146);
      eyeGroup.rotation.y = side * 0.25;
      eyeGroup.rotation.z = side * 0.1;
      return eyeGroup;
    };
    headGroup.add(makeSpideyEye(-1), makeSpideyEye(1));

    // Sculpted Blue Athletic Side Ribs & Tapered Red Waist Belt
    const sideRibGeo = new THREE.CapsuleGeometry(0.062, 0.24, 6, 10);
    const ribL = new THREE.Mesh(sideRibGeo, pantsMat);
    ribL.position.set(-0.175, 0.19, 0);
    const ribR = new THREE.Mesh(sideRibGeo, pantsMat);
    ribR.position.set(0.175, 0.19, 0);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.195, 0.08, 16), jacketMat);
    belt.scale.set(1.06, 1.0, 0.72);
    belt.position.set(0, 0.015, 0);
    chestPivot.add(ribL, ribR, belt);

    // Classic Bold Back Spider Emblem (sculpted crimson spider body + angled legs)
    const backSpiderMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.78, metalness: 0.04 });
    const backDot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), backSpiderMat);
    backDot.scale.set(0.88, 1.22, 0.26);
    backDot.position.set(0, 0.31, -0.155);
    chestPivot.add(backDot);
  }

  // Bespoke Ultra-Realistic 3D Sculpted "Sheru Bhai" White Lion Don Rig (Organic Layered Fur Mane, Sculpted Snout & Brow, Gold-Rimmed Teardrop Aviators, Tailored Ivory 3-Piece Suit, Black Silk Shirt, Double Gold Cuban Chains + Lion Medallion, Crisp White Dress Gloves & Gold Watch/Ring!)
  const sheruWhiteGloveMat = isSheru
    ? new THREE.MeshStandardMaterial({ color: '#f8f7f4', roughness: 0.56, metalness: 0.04 })
    : null;
  const sheruGoldMat = isSheru
    ? new THREE.MeshStandardMaterial({ color: '#f4c542', roughness: 0.16, metalness: 0.96 })
    : null;

  if (isSheru) {
    shadesMesh.visible = false;
    hatMesh.visible = false;
    Object.values(hairMeshes).forEach((m) => { m.visible = false; });

    // Procedural brushed white-lion fur texture for realistic feline coat micro-detail
    const furTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0, '#faf7f1');
        grad.addColorStop(0.55, '#f2ece1');
        grad.addColorStop(1, '#e1d7c6');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 420; i++) {
          const x = (i * 37) % 128;
          const y = (i * 53) % 128;
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(182, 165, 140, 0.34)' : 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + ((i % 5) - 2) * 1.4, y + 7 + (i % 5));
          ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      return tex;
    })();

    const lionFurMat = new THREE.MeshStandardMaterial({ map: furTex, color: '#fbf9f4', roughness: 0.84, metalness: 0.0 });
    const maneInnerMat = new THREE.MeshStandardMaterial({ map: furTex, color: '#f3ede1', roughness: 0.88, metalness: 0.0 });
    const maneOuterMat = new THREE.MeshStandardMaterial({ map: furTex, color: '#dfd3be', roughness: 0.9, metalness: 0.0 });
    const maneWarmTipMat = new THREE.MeshStandardMaterial({ color: '#cbb99d', roughness: 0.92, metalness: 0.0 });
    const noseMat = new THREE.MeshStandardMaterial({ color: '#111115', roughness: 0.36, metalness: 0.14 });
    const lipMat = new THREE.MeshStandardMaterial({ color: '#272324', roughness: 0.65, metalness: 0.05 });
    const aviatorGlassMat = new THREE.MeshStandardMaterial({
      color: '#08090c',
      roughness: 0.08,
      metalness: 0.88,
    });
    const goldMat = sheruGoldMat!;
    const whiteSuitMat = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 0.62, metalness: 0.05 });
    const whiteVestMat = new THREE.MeshStandardMaterial({ color: '#ebe9e3', roughness: 0.58, metalness: 0.06 });
    const blackShirtMat = new THREE.MeshStandardMaterial({ color: '#101014', roughness: 0.68, metalness: 0.06 });
    const buttonMat = new THREE.MeshStandardMaterial({ color: '#d8d5cc', roughness: 0.35, metalness: 0.2 });

    // Tall, broad-shouldered imposing White Lion Don build
    bodyPivot.scale.set(1.07, 1.06, 1.07);

    // Sculpted Realistic White Lion Cranium, Cheekbones, Brow Ridge & Broad Feline Snout
    headMesh.material = lionFurMat;
    headMesh.scale.set(1.08, 1.06, 1.1);

    const browBridge = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 10), lionFurMat);
    browBridge.scale.set(1.38, 0.45, 0.82);
    browBridge.position.set(0, 0.062, 0.112);

    const noseBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.11, 12), lionFurMat);
    noseBridge.rotation.x = 0.24;
    noseBridge.position.set(0, 0.008, 0.155);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), lionFurMat);
    snout.scale.set(1.08, 0.72, 1.24);
    snout.position.set(0, -0.028, 0.145);

    const whiskerL = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), lionFurMat);
    whiskerL.scale.set(1.12, 0.88, 1.05);
    whiskerL.position.set(-0.048, -0.046, 0.184);
    const whiskerR = whiskerL.clone();
    whiskerR.position.x = 0.048;

    const mouthCleft = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.011, 0.02), lipMat);
    mouthCleft.position.set(0, -0.068, 0.215);

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), maneInnerMat);
    chin.scale.set(1.06, 0.76, 1.02);
    chin.position.set(0, -0.095, 0.148);

    // Realistic broad feline nose leather
    const lionNose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), noseMat);
    lionNose.scale.set(1.28, 0.72, 0.9);
    lionNose.position.set(0, -0.014, 0.232);

    // Rounded White Lion Ears with warm inner hollows peeking out of upper mane
    const earGeo = new THREE.SphereGeometry(0.054, 12, 10);
    const earL = new THREE.Mesh(earGeo, lionFurMat);
    earL.scale.set(0.95, 1.0, 0.52);
    earL.position.set(-0.132, 0.152, 0.015);
    const earInnerL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), maneWarmTipMat);
    earInnerL.position.set(-0.13, 0.152, 0.032);
    const earR = earL.clone();
    earR.position.x = 0.132;
    const earInnerR = earInnerL.clone();
    earInnerR.position.x = 0.13;

    // Lush Organic Multi-Layered Tapered Mane Locks (28 sculpted windswept locks framing face & collar!)
    const maneGroup = new THREE.Group();
    const lockGeo = new THREE.ConeGeometry(0.062, 0.185, 7);
    lockGeo.translate(0, 0.06, 0);
    // Inner face-framing crest locks
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const r = 0.145 + (i % 2) * 0.018;
      const lock = new THREE.Mesh(lockGeo, i % 3 === 0 ? maneOuterMat : maneInnerMat);
      lock.position.set(Math.cos(ang) * r * 1.04, Math.sin(ang) * r * 1.12 + 0.018, 0.005 + Math.cos(ang * 2) * 0.016);
      lock.rotation.z = ang - Math.PI / 2 + Math.sin(i * 1.7) * 0.18;
      lock.rotation.x = -0.35 - (i % 2) * 0.18;
      lock.scale.set(0.92 + (i % 3) * 0.14, 0.86 + (i % 2) * 0.26, 0.72);
      maneGroup.add(lock);
    }
    // Outer royal sweeping mane locks (champagne-ivory tips matching portrait!)
    for (let i = 0; i < 14; i++) {
      const ang = ((i + 0.5) / 14) * Math.PI * 2;
      const r = 0.185 + (i % 2) * 0.022;
      const outerLock = new THREE.Mesh(lockGeo, i % 2 === 0 ? maneOuterMat : maneWarmTipMat);
      outerLock.position.set(Math.cos(ang) * r * 1.06, Math.sin(ang) * r * 1.16 + 0.025, -0.055);
      outerLock.rotation.z = ang - Math.PI / 2;
      outerLock.rotation.x = -0.58;
      outerLock.scale.set(1.18, 1.18 + (i % 2) * 0.22, 0.85);
      maneGroup.add(outerLock);
    }
    // Full sculpted crown & nape mane volume + flowing throat beard into collar
    const maneBack = new THREE.Mesh(new THREE.SphereGeometry(0.225, 18, 14), maneOuterMat);
    maneBack.scale.set(1.12, 1.2, 0.94);
    maneBack.position.set(0, 0.024, -0.075);
    const maneThroat = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.19, 10), maneInnerMat);
    maneThroat.rotation.x = Math.PI;
    maneThroat.position.set(0, -0.18, 0.068);
    maneGroup.add(maneBack, maneThroat);

    // Iconic Gold-Rimmed Dark Teardrop Aviator Sunglasses (Matching Portrait Exactly!)
    const aviatorGroup = new THREE.Group();
    const lensGeo = new THREE.CylinderGeometry(0.054, 0.044, 0.015, 16);
    lensGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.TorusGeometry(0.051, 0.0045, 8, 20);
    const avL = new THREE.Mesh(lensGeo, aviatorGlassMat);
    avL.scale.set(1.16, 0.9, 1);
    avL.position.set(-0.062, 0.032, 0.172);
    avL.rotation.y = -0.14;
    const rimL = new THREE.Mesh(rimGeo, goldMat);
    rimL.scale.set(1.16, 0.9, 1);
    rimL.position.set(-0.062, 0.032, 0.177);
    rimL.rotation.y = -0.14;
    const avR = avL.clone();
    avR.position.x = 0.062;
    avR.rotation.y = 0.14;
    const rimR = rimL.clone();
    rimR.position.x = 0.062;
    rimR.rotation.y = 0.14;
    const avBridge = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.012), goldMat);
    avBridge.position.set(0, 0.044, 0.18);
    const avBrow = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.007, 0.011), goldMat);
    avBrow.position.set(0, 0.065, 0.175);
    aviatorGroup.add(avL, rimL, avR, rimR, avBridge, avBrow);

    headGroup.add(
      browBridge,
      noseBridge,
      snout,
      whiskerL,
      whiskerR,
      mouthCleft,
      chin,
      lionNose,
      earL,
      earInnerL,
      earR,
      earInnerR,
      maneGroup,
      aviatorGroup
    );

    // Crisp Ivory-White 3-Piece Tailored Suit (Notch Lapels + Buttoned Waistcoat + Open Black Silk Shirt + Double Gold Cuban Chains + Lion Medallion + Pocket Square!)
    torsoMesh.material = whiteSuitMat;
    shirtMesh.material = blackShirtMat;
    shirtMesh.visible = true;
    shirtMesh.scale.set(1.06, 0.96, 1.04);

    // Tailored Buttoned Ivory Waistcoat with 4 visible buttons
    const vestMesh = new THREE.Mesh(new RoundedBoxGeometry(0.225, 0.31, 0.278, 2, 0.025), whiteVestMat);
    vestMesh.position.set(0, 0.165, 0.013);
    chestPivot.add(vestMesh);
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.01, 10), buttonMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, 0.075 + b * 0.056, 0.156);
      chestPivot.add(btn);
    }

    // Crisp Notch Lapels framing open black shirt V-neck + left chest welt pocket
    const lapelGeo = new RoundedBoxGeometry(0.082, 0.37, 0.04, 2, 0.014);
    const lapelL = new THREE.Mesh(lapelGeo, whiteSuitMat);
    lapelL.position.set(-0.112, 0.345, 0.138);
    lapelL.rotation.z = -0.22;
    const lapelR = new THREE.Mesh(lapelGeo, whiteSuitMat);
    lapelR.position.set(0.112, 0.345, 0.138);
    lapelR.rotation.z = 0.22;
    const pocketWelt = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.014), whiteVestMat);
    pocketWelt.position.set(0.165, 0.39, 0.145);
    chestPivot.add(lapelL, lapelR, pocketWelt);

    // Double Braided Gold Cuban Link Chains + Detailed Round Gold Lion Medallion!
    const cuban1 = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.016, 12, 26, Math.PI), goldMat);
    cuban1.position.set(0, 0.472, 0.144);
    cuban1.rotation.z = Math.PI;
    const cuban2 = new THREE.Mesh(new THREE.TorusGeometry(0.134, 0.015, 12, 28, Math.PI), goldMat);
    cuban2.position.set(0, 0.456, 0.148);
    cuban2.rotation.z = Math.PI;
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.016, 20), goldMat);
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, 0.324, 0.156);
    const medallionRim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 20), goldMat);
    medallionRim.position.set(0, 0.324, 0.164);
    chestPivot.add(cuban1, cuban2, medallion, medallionRim);
  }

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow Pivot -> Forearm -> Hand)
  const webShooterMat = new THREE.MeshStandardMaterial({ color: '#52525b', roughness: 0.6, metalness: 0.25 });
  const makeArticulatedArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.31, 0.49, 0);

    // Spider-Man has blue undersides on upper arms & classic red webbed shoulder/gloves
    const upper = new THREE.Mesh(_charGeo.upperArm, isSpidey ? pantsMat : jacketMat);
    upper.position.set(0, -0.13, 0);
    upper.castShadow = castShadow;
    shoulder.add(upper);

    if (isSpidey) {
      const redShoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), jacketMat);
      redShoulderCap.position.set(0, -0.02, 0);
      shoulder.add(redShoulderCap);
    } else {
      const cap = new THREE.Mesh(_charGeo.shoulderCap, jacketMat);
      cap.position.set(0, -0.015, 0);
      shoulder.add(cap);
    }

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(_charGeo.forearm, jacketMat);
    forearm.position.set(0, -0.11, 0);
    forearm.castShadow = castShadow;
    elbow.add(forearm);

    // Sheru Bhai wears crisp tailored white dress gloves on BOTH hands + gold bracelet & signet ring on right hand!
    const hand = new THREE.Mesh(
      _charGeo.hand,
      isSpidey ? jacketMat : isSheru && sheruWhiteGloveMat ? sheruWhiteGloveMat : skinMat
    );
    hand.position.set(0, -0.25, 0);
    elbow.add(hand);

    if (isSheru && sheruGoldMat) {
      // Dark shirt cuff peeking out beneath white blazer sleeve
      const darkCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.054, 0.036, 12),
        new THREE.MeshStandardMaterial({ color: '#111115', roughness: 0.72 })
      );
      darkCuff.position.set(0, -0.205, 0);
      elbow.add(darkCuff);

      if (side === 1) {
        // Gold Cuban wrist bracelet/watch + gold signet ring on right hand (exact portrait match!)
        const goldWrist = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.0085, 8, 18), sheruGoldMat);
        goldWrist.rotation.x = Math.PI / 2;
        goldWrist.position.set(0, -0.215, 0);
        const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 8, 14), sheruGoldMat);
        goldRing.position.set(0.015, -0.258, 0.032);
        elbow.add(goldWrist, goldRing);
      }
    }

    const wristAnchor = new THREE.Object3D();
    wristAnchor.position.set(0, -0.24, 0.05);
    elbow.add(wristAnchor);

    if (isSpidey) {
      const shooter = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 14), webShooterMat);
      shooter.position.set(0, -0.2, 0);
      elbow.add(shooter);
    }

    return { shoulder, elbow, wristAnchor };
  };

  const leftA = makeArticulatedArm(-1);
  const rightA = makeArticulatedArm(1);
  chestPivot.add(leftA.shoulder, rightA.shoulder);

  // Watch & Tattoo sleeve on left forearm
  const watchMesh = new THREE.Mesh(_charGeo.watch, watchMat);
  watchMesh.position.set(0, -0.19, 0);
  watchMesh.visible = false;
  leftA.elbow.add(watchMesh);

  const tattooMesh = new THREE.Mesh(_charGeo.tattoo, tattooMat);
  tattooMesh.position.set(0, -0.1, 0);
  tattooMesh.visible = false;
  leftA.elbow.add(tattooMesh);

  // Natural Titanium iPhone 18 Pro Max prop in left hand (shown during phone & selfie camera!)
  const phoneMat = new THREE.MeshStandardMaterial({
    color: '#d4d0c8',
    emissive: '#f8fafc',
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.78,
  });
  const phoneMesh = new THREE.Mesh(_charGeo.phone, phoneMat);
  phoneMesh.position.set(0, -0.26, 0.08);
  phoneMesh.rotation.x = -0.5;
  phoneMesh.visible = false;
  leftA.elbow.add(phoneMesh);

  // Weapon mount on right forearm/hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.25, 0.14);
  rightA.elbow.add(weaponMount);

  const weaponMesh = new THREE.Group();
  weaponMount.add(weaponMesh);

  // Articulated Legs (Hip -> Thigh -> Knee Pivot -> Shin -> Shoe)
  const makeArticulatedLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, 0.72, 0);

    const thigh = new THREE.Mesh(_charGeo.thigh, pantsMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = castShadow;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(_charGeo.shin, isSpidey ? shoeMat : pantsMat);
    shin.position.set(0, -0.155, 0);
    shin.castShadow = castShadow;
    knee.add(shin);

    const shoe = new THREE.Mesh(_charGeo.shoe, shoeMat);
    shoe.position.set(0, -0.33, 0.04);
    shoe.castShadow = castShadow;
    knee.add(shoe);

    if (!isSpidey) {
      const sole = new THREE.Mesh(_charGeo.shoeSole, _sharedFaceMats.sole);
      sole.position.set(0, -0.376, 0.04);
      knee.add(sole);
    }

    return { hip, knee };
  };

  const leftL = makeArticulatedLeg(-1);
  const rightL = makeArticulatedLeg(1);
  bodyPivot.add(leftL.hip, rightL.hip);

  return {
    root,
    bodyPivot,
    chestPivot,
    torsoMesh,
    shirtMesh,
    headGroup,
    headMesh,
    hatMesh,
    shadesMesh,
    hairMeshes,
    chainMesh,
    watchMesh,
    tattooMesh,
    phoneMesh,
    leftArm: leftA.shoulder,
    leftForearm: leftA.elbow,
    rightArm: rightA.shoulder,
    rightForearm: rightA.elbow,
    leftLeg: leftL.hip,
    leftShin: leftL.knee,
    rightLeg: rightL.hip,
    rightShin: rightL.knee,
    weaponMount,
    weaponMesh,
    skinMat,
    jacketMat,
    shirtMat,
    pantsMat,
    shoeMat,
    hairMat,
    hatMat,
    shadesMat,
    chainMat,
    watchMat,
    isSpiderMan: isSpidey,
    isSheruBhai: isSheru,
    leftWristAnchor: leftA.wristAnchor,
    rightWristAnchor: rightA.wristAnchor,
  };
}

export function applyOutfitToRig(rig: CharacterRig, outfit: OutfitSpec) {
  if (rig.isSpiderMan || rig.isSheruBhai) return;
  rig.jacketMat.color.set(outfit.jacketColor);
  rig.shirtMat.color.set(outfit.shirtColor);
  rig.pantsMat.color.set(outfit.pantsColor);
  rig.shoeMat.color.set(outfit.shoeColor);
  if (outfit.hatColor) {
    rig.hatMat.color.set(outfit.hatColor);
    rig.hatMesh.visible = true;
  } else {
    rig.hatMesh.visible = false;
  }
}

export function applyAppearanceToRig(rig: CharacterRig, app: PlayerAppearance) {
  if (rig.isSpiderMan || rig.isSheruBhai) return;
  rig.hairMat.color.set(app.hairColor);
  for (const [k, obj] of Object.entries(rig.hairMeshes)) {
    obj.visible = k === app.hairStyle;
  }
  if (app.shadesColor) {
    rig.shadesMesh.visible = true;
    rig.shadesMat.color.set(app.shadesColor);
  } else {
    rig.shadesMesh.visible = false;
  }

  if (app.chainStyle === 'none') {
    rig.chainMesh.visible = false;
  } else {
    rig.chainMesh.visible = true;
    rig.chainMat.color.set(
      app.chainStyle === 'gold' ? '#facc15' : app.chainStyle === 'diamond' ? '#e0f2fe' : '#27272a'
    );
    rig.chainMat.emissive.set(app.chainStyle === 'diamond' ? '#38bdf8' : '#000000');
    rig.chainMat.emissiveIntensity = app.chainStyle === 'diamond' ? 0.5 : 0;
  }

  if (app.watchStyle === 'none') {
    rig.watchMesh.visible = false;
  } else {
    rig.watchMesh.visible = true;
    rig.watchMat.color.set(app.watchStyle === 'gold' ? '#facc15' : '#06b6d4');
    rig.watchMat.emissive.set(app.watchStyle === 'cyber' ? '#06b6d4' : '#000000');
    rig.watchMat.emissiveIntensity = app.watchStyle === 'cyber' ? 1.1 : 0;
  }

  rig.tattooMesh.visible = app.tattooSleeve;
}

export function setRigWeaponVisual(rig: CharacterRig, weaponId: WeaponId) {
  while (rig.weaponMesh.children.length > 0) {
    rig.weaponMesh.remove(rig.weaponMesh.children[0]);
  }
  if (weaponId === 'unarmed') return;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#27272a',
    roughness: 0.28,
    metalness: 0.88,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: weaponId === 'stun_baton' ? '#38bdf8' : '#71717a',
    emissive: weaponId === 'stun_baton' ? '#0284c7' : '#000000',
    emissiveIntensity: weaponId === 'stun_baton' ? 1.4 : 0,
    roughness: 0.3,
    metalness: 0.65,
  });

  if (weaponId === 'stun_baton') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.22, 8), darkMetal);
    handle.rotation.x = Math.PI / 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 8), accentMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.z = 0.3;
    rig.weaponMesh.add(handle, rod);
  } else if (weaponId === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.26), darkMetal);
    slide.position.set(0, 0.04, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.08), accentMat);
    grip.position.set(0, -0.04, 0.02);
    rig.weaponMesh.add(slide, grip);
  } else {
    const len = weaponId === 'rifle' ? 0.72 : weaponId === 'shotgun' ? 0.65 : 0.46;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, len), darkMetal);
    body.position.set(0, 0.04, len * 0.35);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len * 0.45, 8), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, len * 0.78);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.2), darkMetal);
    stock.position.set(0, 0.02, -0.08);
    rig.weaponMesh.add(body, barrel, stock);
  }
}

export interface CharacterAnimOptions {
  crouching: boolean;
  swimming: boolean;
  aiming: boolean;
  jumping: boolean;
  sitting?: boolean;
  emote?: EmoteId;
  rollProgress?: number; // 0..1 when dodging
  meleeSwing?: number; // 0..1 punch / baton swing
  recoil?: number; // 0..1 weapon fire kick
  reloading?: boolean;
  npcMode?: 'none' | 'phone_selfie' | 'dance' | 'chat_gesture' | 'cower';
  wallClimbing?: boolean;
  wallMoving?: boolean;
  webSwinging?: boolean;
  webSwingSide?: -1 | 1;
  webZipping?: boolean;
  kongRiding?: boolean;
  heroFlying?: boolean;
  flightBank?: number;
  meleeComboStep?: number;
  flipProgress?: number; // 0..1 mid-air 360° Spider-Man acrobatic front-flip
  airSpin?: number;
}

export function animateCharacterRig(
  rig: CharacterRig,
  phase: number,
  speedRatio: number,
  options: CharacterAnimOptions
) {
  // Reset defaults cleanly
  rig.phoneMesh.visible = false;
  rig.chestPivot.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.leftForearm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.rightForearm.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.leftShin.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.rightShin.rotation.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.bodyPivot.position.set(0, 0, 0);

  // 0A. SPIDER-MAN WALL-CLIMBING & STICKING POSE (Authentic 4-limb Spider Crawl!)
  if (options.wallClimbing) {
    const crawl = options.wallMoving ? Math.sin(phase * 1.65) : 0;
    const crawlCos = options.wallMoving ? Math.cos(phase * 1.65) : 0;
    rig.bodyPivot.position.set(0, 0.05, 0.14);
    rig.bodyPivot.rotation.x = 0.24;
    rig.chestPivot.rotation.z = crawl * 0.14;
    rig.headGroup.rotation.x = -0.45;
    rig.headGroup.rotation.y = -crawl * 0.12;

    // Alternating spider-crawl reach with hands splayed onto wall
    rig.leftArm.rotation.x = -2.05 + crawl * 0.58;
    rig.leftArm.rotation.z = -0.68 - Math.max(0, crawlCos) * 0.2;
    rig.leftForearm.rotation.x = -0.65 + crawl * 0.28;

    rig.rightArm.rotation.x = -2.05 - crawl * 0.58;
    rig.rightArm.rotation.z = 0.68 + Math.max(0, -crawlCos) * 0.2;
    rig.rightForearm.rotation.x = -0.65 - crawl * 0.28;

    // Wide spider-knees clinging firmly to building facade
    rig.leftLeg.rotation.x = -0.85 - crawl * 0.45;
    rig.leftLeg.rotation.z = -0.42;
    rig.leftShin.rotation.x = 1.38 + crawl * 0.35;

    rig.rightLeg.rotation.x = -0.85 + crawl * 0.45;
    rig.rightLeg.rotation.z = 0.42;
    rig.rightShin.rotation.x = 1.38 - crawl * 0.35;
    return;
  }

  // 0B. SPIDER-MAN WEB-ZIP LAUNCH POSE
  if (options.webZipping) {
    rig.bodyPivot.position.y = 0.25;
    rig.bodyPivot.rotation.x = 0.72;
    rig.headGroup.rotation.x = -0.55;
    // Both arms firing twin silk webs straight ahead
    rig.leftArm.rotation.x = -2.35;
    rig.leftArm.rotation.z = -0.18;
    rig.leftForearm.rotation.x = -0.15;
    rig.rightArm.rotation.x = -2.35;
    rig.rightArm.rotation.z = 0.18;
    rig.rightForearm.rotation.x = -0.15;
    // Tucked aerodynamic knees
    rig.leftLeg.rotation.x = -0.95;
    rig.leftShin.rotation.x = 1.55;
    rig.rightLeg.rotation.x = -0.55;
    rig.rightShin.rotation.x = 1.15;
    return;
  }

  // 0C. SPIDER-MAN PENDULUM WEB-SWINGING POSE!
  if (options.webSwinging) {
    const side = options.webSwingSide ?? 1;
    const sway = Math.sin(phase * 1.2) * 0.1;
    rig.bodyPivot.position.y = 0.18;
    rig.bodyPivot.rotation.x = 0.36 + sway;
    rig.bodyPivot.rotation.z = -side * 0.16;
    rig.headGroup.rotation.x = -0.35;

    if (side === 1) {
      // Right arm reaching high gripping web-line; left arm balanced back
      rig.rightArm.rotation.x = -2.85;
      rig.rightArm.rotation.z = 0.18;
      rig.rightForearm.rotation.x = -0.12;
      rig.leftArm.rotation.x = -0.65;
      rig.leftArm.rotation.z = -0.62;
      rig.leftForearm.rotation.x = -0.75;
    } else {
      // Left arm reaching high gripping web-line; right arm balanced back
      rig.leftArm.rotation.x = -2.85;
      rig.leftArm.rotation.z = -0.18;
      rig.leftForearm.rotation.x = -0.12;
      rig.rightArm.rotation.x = -0.65;
      rig.rightArm.rotation.z = 0.62;
      rig.rightForearm.rotation.x = -0.75;
    }

    // Iconic tucked-knee + trailing-leg Spidey swing silhouette
    rig.leftLeg.rotation.x = -1.25;
    rig.leftShin.rotation.x = 1.75;
    rig.rightLeg.rotation.x = -0.32;
    rig.rightShin.rotation.x = 0.95;
    return;
  }

  // 0D. SPIDER-MAN HEROIC PERCH ON KING KONG'S SHOULDERS!
  if (options.kongRiding) {
    const lean = Math.min(0.45, speedRatio * 0.35);
    const bounce = Math.sin(phase * 1.5) * 0.05;
    rig.bodyPivot.position.y = -0.32 + bounce;
    rig.bodyPivot.rotation.x = 0.38 + lean;
    rig.chestPivot.rotation.y = Math.sin(phase * 0.6) * 0.08;
    rig.headGroup.rotation.x = -0.32 - lean * 0.5;
    // Left hand braced firmly on Kong's massive silverback shoulder, right hand poised ready to shoot web!
    rig.leftArm.rotation.x = -0.78;
    rig.leftArm.rotation.z = -0.42;
    rig.leftForearm.rotation.x = -0.45;
    rig.rightArm.rotation.x = -0.45;
    rig.rightArm.rotation.z = 0.58;
    rig.rightForearm.rotation.x = -0.68;
    // Classic iconic Spider-Man wide perched crouch
    rig.leftLeg.rotation.x = -1.48;
    rig.leftLeg.rotation.z = -0.42;
    rig.leftShin.rotation.x = 1.92;
    rig.rightLeg.rotation.x = -1.32;
    rig.rightLeg.rotation.z = 0.42;
    rig.rightShin.rotation.x = 1.78;
    return;
  }

  // 0E. SPIDER-MAN 360° MID-AIR ACROBATIC FRONT-FLIP AFTER SWING RELEASE!
  if (options.flipProgress && options.flipProgress > 0) {
    const t = options.flipProgress;
    rig.bodyPivot.position.y = 0.36;
    rig.bodyPivot.rotation.x = t * Math.PI * 2;
    rig.bodyPivot.rotation.z = Math.sin(t * Math.PI) * 0.35;
    rig.headGroup.rotation.x = 0.35;
    rig.leftArm.rotation.x = -1.35;
    rig.leftArm.rotation.z = -0.35;
    rig.leftForearm.rotation.x = -1.15;
    rig.rightArm.rotation.x = -1.35;
    rig.rightArm.rotation.z = 0.35;
    rig.rightForearm.rotation.x = -1.15;
    rig.leftLeg.rotation.x = -1.42;
    rig.leftShin.rotation.x = 1.95;
    rig.rightLeg.rotation.x = -1.18;
    rig.rightShin.rotation.x = 1.65;
    return;
  }

  // 0F. AVENGERS SUPERHERO FLIGHT STANCE (Iron Man / Thor / Doctor Strange / Scarlet Witch / Loki)
  if (options.heroFlying) {
    const hoverWave = Math.sin(phase * 1.15) * 0.04;
    const cruise = Math.min(1, speedRatio);
    const bank = options.flightBank ?? 0;
    rig.bodyPivot.position.y = 0.14 + hoverWave;
    rig.bodyPivot.rotation.z = bank;
    rig.chestPivot.rotation.x = -0.08 * cruise;
    rig.headGroup.rotation.x = -0.45 * cruise - 0.06;

    if (cruise > 0.35) {
      // High-speed jet propulsion: swept stabilizer arms or forward fist boost
      rig.leftArm.rotation.x = 0.42 * cruise;
      rig.leftArm.rotation.z = -0.26 - 0.15 * cruise;
      rig.leftForearm.rotation.x = -0.22;
      rig.rightArm.rotation.x = options.aiming ? -Math.PI * 0.48 : 0.42 * cruise;
      rig.rightArm.rotation.z = 0.26 + 0.15 * cruise;
      rig.rightForearm.rotation.x = -0.22;
      rig.leftLeg.rotation.x = 0.12;
      rig.leftShin.rotation.x = 0.18;
      rig.rightLeg.rotation.x = -0.18 * cruise;
      rig.rightShin.rotation.x = 0.48 * cruise;
    } else {
      // Repulsor hover stabilize stance
      rig.leftArm.rotation.x = -0.25 + hoverWave;
      rig.leftArm.rotation.z = -0.48;
      rig.leftForearm.rotation.x = -0.35;
      rig.rightArm.rotation.x = options.aiming ? -Math.PI * 0.48 : -0.25 - hoverWave;
      rig.rightArm.rotation.z = 0.48;
      rig.rightForearm.rotation.x = -0.35;
      rig.leftLeg.rotation.x = -0.18;
      rig.leftShin.rotation.x = 0.38;
      rig.rightLeg.rotation.x = 0.12;
      rig.rightShin.rotation.x = 0.24;
    }
    return;
  }

  // 1. Tactical Combat Dodge Roll / Mid-Air Spider Flip
  if (options.rollProgress && options.rollProgress > 0) {
    const t = options.rollProgress;
    rig.bodyPivot.position.y = 0.55 - Math.abs(t - 0.5) * 0.4;
    rig.bodyPivot.rotation.x = t * Math.PI * 2;
    rig.leftLeg.rotation.x = -1.2;
    rig.leftShin.rotation.x = 1.6;
    rig.rightLeg.rotation.x = -1.2;
    rig.rightShin.rotation.x = 1.6;
    rig.leftArm.rotation.x = -1.4;
    rig.leftForearm.rotation.x = -1.1;
    rig.rightArm.rotation.x = -1.4;
    rig.rightForearm.rotation.x = -1.1;
    return;
  }

  // 2. Sitting on Bench
  if (options.sitting) {
    rig.bodyPivot.position.y = -0.3;
    rig.leftLeg.rotation.x = -Math.PI * 0.48;
    rig.leftShin.rotation.x = Math.PI * 0.44;
    rig.rightLeg.rotation.x = -Math.PI * 0.48;
    rig.rightShin.rotation.x = Math.PI * 0.44;
    rig.leftArm.rotation.x = -0.28;
    rig.leftForearm.rotation.x = -0.45;
    rig.rightArm.rotation.x = -0.28;
    rig.rightForearm.rotation.x = -0.45;
    rig.headGroup.rotation.y = Math.sin(phase * 0.45) * 0.35;
    return;
  }

  // 3. Realistic Freestyle Swimming Crawl & Water Treading
  if (options.swimming) {
    const moving = speedRatio > 0.14;
    if (moving) {
      // Horizontal freestyle crawl: rhythmic reach-and-pull arm cycle, torso roll, head breath turn, rapid flutter kick
      const cycle = phase * 1.95;
      const lCycle = cycle;
      const rCycle = cycle + Math.PI;
      const bodyRoll = Math.sin(cycle) * 0.34;

      rig.bodyPivot.position.y = 0.62 + Math.sin(cycle * 2) * 0.055;
      rig.bodyPivot.rotation.x = Math.PI * 0.48; // horizontal in water
      rig.bodyPivot.rotation.z = bodyRoll * 0.45;
      rig.chestPivot.rotation.y = bodyRoll * 0.65;
      // Head turns slightly to side on alternate strokes to breathe above water
      rig.headGroup.rotation.x = -0.78;
      rig.headGroup.rotation.y = Math.max(0, Math.sin(cycle)) * 0.62 - 0.12;

      // Left arm full circular reach-overhead -> catch -> pull-underneath recovery
      const lReach = Math.sin(lCycle);
      const lLift = Math.cos(lCycle);
      rig.leftArm.rotation.x = -Math.PI * 0.52 + lReach * 1.38;
      rig.leftArm.rotation.z = -0.22 - Math.max(0, lLift) * 0.42;
      rig.leftForearm.rotation.x = -0.35 - Math.max(0, -lLift) * 0.72;

      // Right arm 180-deg out of phase
      const rReach = Math.sin(rCycle);
      const rLift = Math.cos(rCycle);
      rig.rightArm.rotation.x = -Math.PI * 0.52 + rReach * 1.38;
      rig.rightArm.rotation.z = 0.22 + Math.max(0, rLift) * 0.42;
      rig.rightForearm.rotation.x = -0.35 - Math.max(0, -rLift) * 0.72;

      // Fast 6-beat flutter kick with flexible knee trail
      const kick = Math.sin(cycle * 3.0);
      rig.leftLeg.rotation.x = 0.18 + kick * 0.46;
      rig.leftShin.rotation.x = 0.28 + Math.max(0, kick) * 0.52;
      rig.rightLeg.rotation.x = 0.18 - kick * 0.46;
      rig.rightShin.rotation.x = 0.28 + Math.max(0, -kick) * 0.52;
    } else {
      // Upright rhythmic water treading when floating in place
      const tread = phase * 1.5;
      rig.bodyPivot.position.y = 0.16 + Math.sin(tread * 1.5) * 0.08;
      rig.bodyPivot.rotation.x = 0.14;
      rig.headGroup.rotation.x = -0.12;
      rig.leftArm.rotation.x = -0.65 + Math.sin(tread) * 0.35;
      rig.leftArm.rotation.z = -0.55 - Math.cos(tread) * 0.32;
      rig.leftForearm.rotation.x = -0.6;
      rig.rightArm.rotation.x = -0.65 - Math.sin(tread) * 0.35;
      rig.rightArm.rotation.z = 0.55 + Math.cos(tread) * 0.32;
      rig.rightForearm.rotation.x = -0.6;
      rig.leftLeg.rotation.x = -0.25 + Math.sin(tread * 1.8) * 0.38;
      rig.leftShin.rotation.x = 0.45 + Math.max(0, Math.sin(tread * 1.8)) * 0.35;
      rig.rightLeg.rotation.x = -0.25 - Math.sin(tread * 1.8) * 0.38;
      rig.rightShin.rotation.x = 0.45 + Math.max(0, -Math.sin(tread * 1.8)) * 0.35;
    }
    return;
  }

  // 4. Interactive Emotes & NPC Ambient Life Animations (when standing still)
  const emote = options.emote && options.emote !== 'none' ? options.emote : undefined;
  const npcMode = options.npcMode && options.npcMode !== 'none' ? options.npcMode : undefined;

  if (speedRatio < 0.12 && (emote || npcMode)) {
    if (emote === 'dance' || npcMode === 'dance') {
      const groove = Math.sin(phase * 3.8);
      const bounce = Math.abs(Math.sin(phase * 3.8));
      rig.bodyPivot.position.y = bounce * 0.11;
      rig.chestPivot.rotation.z = groove * 0.16;
      rig.chestPivot.rotation.y = Math.cos(phase * 1.9) * 0.25;
      rig.headGroup.rotation.x = bounce * 0.15;
      rig.leftArm.rotation.x = -1.6 + groove * 0.6;
      rig.leftArm.rotation.z = -0.55;
      rig.leftForearm.rotation.x = -0.8;
      rig.rightArm.rotation.x = -1.6 - groove * 0.6;
      rig.rightArm.rotation.z = 0.55;
      rig.rightForearm.rotation.x = -0.8;
      rig.leftLeg.rotation.x = -bounce * 0.22;
      rig.leftShin.rotation.x = bounce * 0.4;
      rig.rightLeg.rotation.x = -(1 - bounce) * 0.18;
      rig.rightShin.rotation.x = (1 - bounce) * 0.32;
      return;
    }

    if (emote === 'phone' || npcMode === 'phone_selfie') {
      rig.phoneMesh.visible = true;
      rig.headGroup.rotation.x = npcMode === 'phone_selfie' ? -0.1 : 0.28;
      rig.headGroup.rotation.y = Math.sin(phase * 0.7) * 0.15;
      rig.leftArm.rotation.x = npcMode === 'phone_selfie' ? -1.45 : -0.75;
      rig.leftArm.rotation.z = 0.22;
      rig.leftForearm.rotation.x = npcMode === 'phone_selfie' ? -0.35 : -0.95;
      rig.rightArm.rotation.x = -0.35;
      rig.rightForearm.rotation.x = -0.65;
      return;
    }

    if (emote === 'wave') {
      rig.rightArm.rotation.x = -2.55;
      rig.rightArm.rotation.z = 0.35 + Math.sin(phase * 5.2) * 0.32;
      rig.rightForearm.rotation.x = -0.3;
      rig.headGroup.rotation.z = Math.sin(phase * 2.6) * 0.08;
      return;
    }

    if (emote === 'flex') {
      const pump = Math.sin(phase * 3.2) * 0.12;
      rig.chestPivot.rotation.x = -0.08;
      rig.leftArm.rotation.z = -1.35;
      rig.leftArm.rotation.x = -0.2;
      rig.leftForearm.rotation.z = 1.65 + pump;
      rig.rightArm.rotation.z = 1.35;
      rig.rightArm.rotation.x = -0.2;
      rig.rightForearm.rotation.z = -1.65 - pump;
      return;
    }

    if (emote === 'celebrate') {
      const hop = Math.abs(Math.sin(phase * 4.5));
      rig.bodyPivot.position.y = hop * 0.22;
      rig.leftArm.rotation.x = -2.75;
      rig.leftArm.rotation.z = -0.35;
      rig.rightArm.rotation.x = -2.75;
      rig.rightArm.rotation.z = 0.35;
      return;
    }

    if (emote === 'hands_up' || npcMode === 'cower') {
      rig.bodyPivot.position.y = npcMode === 'cower' ? -0.22 : 0;
      rig.leftArm.rotation.x = -2.4;
      rig.leftForearm.rotation.x = -0.4;
      rig.rightArm.rotation.x = -2.4;
      rig.rightForearm.rotation.x = -0.4;
      if (npcMode === 'cower') {
        rig.leftLeg.rotation.x = -0.5;
        rig.leftShin.rotation.x = 0.9;
        rig.rightLeg.rotation.x = -0.5;
        rig.rightShin.rotation.x = 0.9;
      }
      return;
    }

    if (npcMode === 'chat_gesture') {
      rig.headGroup.rotation.y = Math.sin(phase * 1.4) * 0.22;
      rig.headGroup.rotation.x = Math.sin(phase * 2.8) * 0.09;
      rig.rightArm.rotation.x = -0.65 + Math.sin(phase * 2.4) * 0.28;
      rig.rightForearm.rotation.x = -0.85;
      rig.leftArm.rotation.x = -0.45 + Math.cos(phase * 2.0) * 0.2;
      rig.leftForearm.rotation.x = -0.7;
      return;
    }
  }

  // 5. Standard Locomotion (Idle breathing, Walk, Jog, Sprint, Crouch, Jump)
  const clampedSpd = Math.min(1.25, speedRatio);
  const sprintLean = clampedSpd > 0.72 ? (clampedSpd - 0.72) * 0.26 : 0;
  rig.bodyPivot.rotation.x = options.crouching ? 0.26 : clampedSpd * 0.12 + sprintLean;
  rig.bodyPivot.position.y = options.crouching
    ? -0.26
    : clampedSpd > 0.1
    ? Math.abs(Math.sin(phase)) * 0.068 * Math.min(1.1, clampedSpd)
    : Math.sin(phase * 1.1) * 0.014;

  // Idle breathing & natural head scan
  if (clampedSpd < 0.08 && !options.jumping) {
    rig.chestPivot.rotation.x = Math.sin(phase * 1.1) * 0.025;
    rig.headGroup.rotation.y = options.aiming ? 0 : Math.sin(phase * 0.45) * 0.22;
    rig.leftArm.rotation.z = -0.06;
    rig.leftForearm.rotation.x = -0.15;
    rig.rightArm.rotation.z = 0.06;
    rig.rightForearm.rotation.x = -0.15;
  }

  if (options.jumping) {
    rig.leftLeg.rotation.x = -0.58;
    rig.leftShin.rotation.x = 0.92;
    rig.rightLeg.rotation.x = 0.28;
    rig.rightShin.rotation.x = 0.45;
    rig.leftArm.rotation.x = options.aiming ? -1.1 : -0.85;
    rig.leftForearm.rotation.x = -0.5;
    rig.rightArm.rotation.x = options.aiming ? -Math.PI * 0.48 : -0.75;
    rig.rightForearm.rotation.x = options.aiming ? -0.05 : -0.45;
    return;
  }

  // Articulated hip + knee gait cycle
  const strideAmp = Math.min(1.06, clampedSpd) * (options.crouching ? 0.52 : 0.88);
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);

  rig.leftLeg.rotation.x = sinP * strideAmp - (options.crouching ? 0.35 : 0);
  rig.leftShin.rotation.x =
    (options.crouching ? 0.72 : 0.08) + Math.max(0, -cosP) * strideAmp * 0.95;

  rig.rightLeg.rotation.x = -sinP * strideAmp - (options.crouching ? 0.35 : 0);
  rig.rightShin.rotation.x =
    (options.crouching ? 0.72 : 0.08) + Math.max(0, cosP) * strideAmp * 0.95;

  // Counter-rotating shoulders/chest + elbow swing
  rig.chestPivot.rotation.y = -sinP * strideAmp * 0.18;
  rig.leftArm.rotation.x = -sinP * strideAmp * 0.84;
  rig.leftForearm.rotation.x = -0.25 - Math.max(0, sinP) * strideAmp * 0.68;

  // Right arm: 3-Hit Melee Combo, Reloading, Tactical Aiming + Recoil, or normal locomotion
  if (options.meleeSwing && options.meleeSwing > 0) {
    const sw = Math.sin(options.meleeSwing * Math.PI);
    const step = (options.meleeComboStep ?? 0) % 3;
    if (step === 1) {
      // Combo Hit 2: Snappy Left Hook + Body Pivot
      rig.chestPivot.rotation.y = -sw * 0.65;
      rig.chestPivot.rotation.x = sw * 0.14;
      rig.leftArm.rotation.x = -1.45 * sw;
      rig.leftArm.rotation.z = -0.45 * sw;
      rig.leftForearm.rotation.x = -0.95 * sw;
      rig.rightArm.rotation.x = -0.55 * sw;
      rig.rightForearm.rotation.x = -0.85;
    } else if (step === 2) {
      // Combo Hit 3: Heavy Rising Uppercut / Overhead Cleave
      rig.chestPivot.rotation.y = sw * 0.45;
      rig.chestPivot.rotation.x = -0.18 * sw;
      rig.bodyPivot.position.y += sw * 0.14;
      rig.rightArm.rotation.x = -2.25 * sw;
      rig.rightArm.rotation.z = 0.22 * sw;
      rig.rightForearm.rotation.x = -0.35;
      rig.leftArm.rotation.x = 0.35 * sw;
    } else {
      // Combo Hit 1: Sharp Right Cross Punch / Baton Strike
      rig.chestPivot.rotation.y = sw * 0.6;
      rig.chestPivot.rotation.x = sw * 0.12;
      rig.rightArm.rotation.x = -1.68 * sw;
      rig.rightArm.rotation.z = 0.24 * sw;
      rig.rightForearm.rotation.x = -0.42 * (1 - sw);
      rig.leftArm.rotation.x = -0.42 * sw;
      rig.leftForearm.rotation.x = -0.85;
    }
  } else if (options.reloading) {
    rig.rightArm.rotation.x = -0.95;
    rig.rightForearm.rotation.x = -0.65;
    rig.leftArm.rotation.x = -0.95 + Math.sin(phase * 5) * 0.25;
    rig.leftArm.rotation.z = 0.45;
    rig.leftForearm.rotation.x = -0.75;
  } else if (options.aiming) {
    const kick = (options.recoil || 0) * 0.32;
    rig.chestPivot.rotation.y = -0.22;
    rig.chestPivot.rotation.x = -kick * 0.25;
    rig.headGroup.rotation.x = -kick * 0.15;
    rig.rightArm.rotation.x = -Math.PI * 0.48 - kick;
    rig.rightArm.rotation.z = 0.08;
    rig.rightForearm.rotation.x = -0.06;
    // Braced left support arm for crisp two-handed tactical silhouette
    rig.leftArm.rotation.x = -1.18 - kick * 0.55;
    rig.leftArm.rotation.z = 0.38;
    rig.leftForearm.rotation.x = -0.48;
  } else {
    rig.rightArm.rotation.x = sinP * strideAmp * 0.84;
    rig.rightForearm.rotation.x = -0.25 - Math.max(0, -sinP) * strideAmp * 0.68;
  }
}

// ---------- HIGH-DETAIL SCULPTED ROUNDED PROCEDURAL VEHICLES ----------

// Smooth toroidal tire + deep-dish alloy rim + 6-spoke star wheel + brake disc
const _wheelTireTorusGeo = new THREE.TorusGeometry(0.265, 0.098, 16, 28);
_wheelTireTorusGeo.rotateY(Math.PI / 2);
const _wheelTireCoreGeo = new THREE.CylinderGeometry(0.275, 0.275, 0.22, 24);
_wheelTireCoreGeo.rotateZ(Math.PI / 2);
const _wheelRimLipGeo = new THREE.TorusGeometry(0.195, 0.02, 10, 24);
_wheelRimLipGeo.rotateY(Math.PI / 2);
const _wheelHubGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.265, 16);
_wheelHubGeo.rotateZ(Math.PI / 2);
const _wheelBrakeDiscGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.05, 20);
_wheelBrakeDiscGeo.rotateZ(Math.PI / 2);
const _wheelSpokeGeo = new RoundedBoxGeometry(0.23, 0.38, 0.036, 2, 0.01);
const _wheelArchGeo = new THREE.TorusGeometry(0.41, 0.045, 8, 18, Math.PI);
_wheelArchGeo.rotateY(Math.PI / 2);

const _tireMat = new THREE.MeshStandardMaterial({ color: '#141519', roughness: 0.94, metalness: 0.02 });
const _brakeMat = new THREE.MeshStandardMaterial({ color: '#71717a', roughness: 0.58, metalness: 0.35 });
const _caliperMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.65, metalness: 0.12 });
const _glassMat = new THREE.MeshStandardMaterial({
  color: '#111827',
  roughness: 0.24,
  metalness: 0.18,
  transparent: true,
  opacity: 0.78,
});
const _trimMat = new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: 0.86, metalness: 0.08 });
const _chromeMat = new THREE.MeshStandardMaterial({ color: '#a1a1aa', roughness: 0.58, metalness: 0.28 });
const _seatMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.88, metalness: 0.02 });

// Cached smooth extruded automotive body & greenhouse geometries (shared across identical vehicle specs)
const _sculptedGeoCache = new Map<string, THREE.BufferGeometry>();

function createExtrudedProfile(
  cacheKey: string,
  buildShape: (s: THREE.Shape) => void,
  width: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 5
): THREE.BufferGeometry {
  const existing = _sculptedGeoCache.get(cacheKey);
  if (existing) return existing;

  const shape = new THREE.Shape();
  buildShape(shape);

  const depth = Math.max(0.12, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 14,
  });
  // Center along Z (extrusion width), then rotateY(-PI/2) so +X becomes +Z (car front) and extrusion maps to X (car width)
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  _sculptedGeoCache.set(cacheKey, geo);
  return geo;
}

function getSculptedLowerBodyGeo(spec: VehicleSpec, chassisH: number): THREE.BufferGeometry {
  const w = spec.width;
  const l = spec.length * 0.94;
  const key = `lower_${spec.id}`;
  const isHyper = spec.category === 'hypercar' || spec.category === 'supercar';
  const isSport = spec.category === 'sports' || spec.category === 'convertible';
  const isSuv = spec.category === 'suv';
  const bevelT = Math.min(0.14, w * 0.072);
  const bevelS = Math.min(0.095, chassisH * 0.14);
  const hl = l * 0.5 - bevelS;

  return createExtrudedProfile(
    key,
    (s) => {
      const noseH = isHyper ? chassisH * 0.48 : isSport ? chassisH * 0.6 : isSuv ? chassisH * 0.78 : chassisH * 0.68;
      const rearH = isHyper ? chassisH * 0.88 : isSuv ? chassisH * 0.94 : chassisH * 0.86;
      const beltH = chassisH - bevelS;

      // Bottom rocker line (rear to front)
      s.moveTo(-hl + 0.1, 0.04);
      s.lineTo(hl - 0.12, 0.04);
      // Curved front nose & splitter
      s.quadraticCurveTo(hl + 0.02, 0.08, hl, noseH * 0.78);
      // Sleek sculpted hood curve
      s.quadraticCurveTo(hl - 0.16, beltH * 0.96, hl * 0.34, beltH);
      // Beltline across doors
      s.lineTo(-hl * 0.45, beltH * (isHyper ? 1.02 : 0.98));
      // Rear quarter haunch & decklid
      s.quadraticCurveTo(-hl + 0.16, rearH, -hl, rearH * 0.74);
      // Rear bumper tuck
      s.quadraticCurveTo(-hl - 0.02, 0.14, -hl + 0.1, 0.04);
    },
    w,
    bevelT,
    bevelS,
    5
  );
}

function getSculptedRoofGeo(spec: VehicleSpec, cabinW: number, cabinH: number, cabinL: number): THREE.BufferGeometry {
  const key = `roof_${spec.id}`;
  const isHyper = spec.category === 'hypercar' || spec.category === 'supercar';
  const isSuv = spec.category === 'suv' || spec.category === 'hatchback' || spec.category === 'van';
  const isSport = spec.category === 'sports' || spec.category === 'muscle';
  const hl = cabinL * 0.5;
  const bevelT = Math.min(0.11, cabinW * 0.068);
  const bevelS = Math.min(0.08, cabinH * 0.14);

  return createExtrudedProfile(
    key,
    (s) => {
      s.moveTo(-hl, 0);
      s.lineTo(hl, 0);
      if (isHyper) {
        // Low teardrop exotic canopy & swept fastback
        s.quadraticCurveTo(hl * 0.45, cabinH * 0.88, hl * 0.05, cabinH);
        s.quadraticCurveTo(-hl * 0.45, cabinH * 0.94, -hl, 0.04);
      } else if (isSuv) {
        // Rounded modern luxury SUV roofline
        s.quadraticCurveTo(hl * 0.72, cabinH * 0.86, hl * 0.48, cabinH);
        s.lineTo(-hl * 0.78, cabinH * 0.98);
        s.quadraticCurveTo(-hl * 0.98, cabinH * 0.82, -hl, 0.04);
      } else if (isSport) {
        // Fastback coupe curve
        s.quadraticCurveTo(hl * 0.56, cabinH * 0.86, hl * 0.24, cabinH);
        s.lineTo(-hl * 0.28, cabinH * 0.98);
        s.quadraticCurveTo(-hl * 0.74, cabinH * 0.76, -hl, 0.04);
      } else {
        // Sleek rounded sedan greenhouse
        s.quadraticCurveTo(hl * 0.62, cabinH * 0.85, hl * 0.34, cabinH);
        s.lineTo(-hl * 0.4, cabinH * 0.98);
        s.quadraticCurveTo(-hl * 0.82, cabinH * 0.8, -hl, 0.04);
      }
      s.closePath();
    },
    cabinW,
    bevelT,
    bevelS,
    4
  );
}

function getSculptedGlassGeo(spec: VehicleSpec, glassW: number, cabinH: number, cabinL: number): THREE.BufferGeometry {
  const key = `glass_${spec.id}`;
  const isHyper = spec.category === 'hypercar' || spec.category === 'supercar';
  const isSuv = spec.category === 'suv' || spec.category === 'hatchback' || spec.category === 'van';
  const isSport = spec.category === 'sports' || spec.category === 'muscle';
  const hl = cabinL * 0.49;
  const gh = cabinH * 0.82;

  return createExtrudedProfile(
    key,
    (s) => {
      s.moveTo(-hl, 0.03);
      s.lineTo(hl, 0.03);
      if (isHyper) {
        s.quadraticCurveTo(hl * 0.46, gh * 0.9, hl * 0.06, gh);
        s.quadraticCurveTo(-hl * 0.45, gh * 0.92, -hl, 0.05);
      } else if (isSuv) {
        s.quadraticCurveTo(hl * 0.72, gh * 0.88, hl * 0.48, gh);
        s.lineTo(-hl * 0.78, gh * 0.98);
        s.quadraticCurveTo(-hl * 0.96, gh * 0.82, -hl, 0.05);
      } else if (isSport) {
        s.quadraticCurveTo(hl * 0.56, gh * 0.88, hl * 0.24, gh);
        s.lineTo(-hl * 0.28, gh * 0.98);
        s.quadraticCurveTo(-hl * 0.74, gh * 0.76, -hl, 0.05);
      } else {
        s.quadraticCurveTo(hl * 0.62, gh * 0.88, hl * 0.34, gh);
        s.lineTo(-hl * 0.4, gh * 0.98);
        s.quadraticCurveTo(-hl * 0.82, gh * 0.8, -hl, 0.05);
      }
      s.closePath();
    },
    glassW,
    0.04,
    0.03,
    3
  );
}

export function createVehicleRig(
  spec: VehicleSpec,
  overrideColor?: number | string,
  underglowHex?: string | null,
  rimColor?: string
): VehicleRig {
  const root = new THREE.Group();
  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  const baseColor = overrideColor !== undefined ? overrideColor : spec.defaultColor;

  // Showroom-grade automotive metallic clearcoat finish (glossy exotics & Rolls-Royce, crisp satin-clearcoat everyday cars, matte military/off-road)
  const isExoticOrLux =
    spec.id === 'lamborghini_revuelto' ||
    spec.id === 'lamborghini_huracan' ||
    spec.id === 'rolls_royce_phantom' ||
    spec.category === 'hypercar' ||
    spec.category === 'supercar' ||
    spec.category === 'sports' ||
    spec.category === 'convertible';
  const isMatteUtility = spec.category === 'tank' || spec.category === 'buggy' || spec.id === 'swamp_airboat';

  const paintMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: isMatteUtility ? 0.84 : isExoticOrLux ? 0.16 : 0.28,
    metalness: isMatteUtility ? 0.14 : isExoticOrLux ? 0.45 : 0.28,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor || (spec.id.startsWith('lamborghini_') ? '#27272a' : '#d4d4d8'),
    roughness: 0.24,
    metalness: 0.86,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fefce8',
    emissive: '#fef08a',
    emissiveIntensity: 0.52,
    roughness: 0.12,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: 0.48,
    roughness: 0.18,
  });
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#ffffff',
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const leftTurnMat = new THREE.MeshStandardMaterial({
    color: '#b45309',
    emissive: '#f59e0b',
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const rightTurnMat = new THREE.MeshStandardMaterial({
    color: '#b45309',
    emissive: '#f59e0b',
    emissiveIntensity: 0,
    roughness: 0.2,
  });

  const underglowMat = new THREE.MeshBasicMaterial({
    color: underglowHex || '#06b6d4',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.width * 1.02, spec.length * 0.86), underglowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.set(0, 0.05, 0);
  underglowMesh.visible = Boolean(underglowHex) && !spec.isAircraft;
  root.add(underglowMesh);

  const smokeGroup = new THREE.Group();
  smokeGroup.position.set(0, 1.35, spec.length * 0.28);
  smokeGroup.visible = false;
  const smokeMat = new THREE.MeshStandardMaterial({
    color: '#52525b',
    transparent: true,
    opacity: 0.55,
    roughness: 1,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24 + i * 0.08, 12, 10), smokeMat);
    puff.position.set((i - 1) * 0.16, i * 0.32, 0);
    smokeGroup.add(puff);
  }
  chassisPivot.add(smokeGroup);

  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  // ----- SPECIALIZED AIRCRAFT & ARMOR RIGS (SMOOTH ROUNDED GEOMETRY) -----
  if (spec.isAircraft) {
    const gearGroup = new THREE.Group();
    const strutMat = _trimMat;
    const gearWheel = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 18);
    gearWheel.rotateZ(Math.PI / 2);

    let propellerMesh: THREE.Object3D | undefined;
    let rotorMain: THREE.Object3D | undefined;
    let rotorTail: THREE.Object3D | undefined;
    let afterburnerMat: THREE.MeshStandardMaterial | undefined;
    let bodyMesh!: THREE.Mesh;

    if (spec.aircraftKind === 'heli') {
      // Sleek rounded helicopter fuselage, teardrop bubble glass, tapered tail boom
      bodyMesh = new THREE.Mesh(new RoundedBoxGeometry(2.05, 1.5, 4.1, 4, 0.42), paintMat);
      bodyMesh.position.set(0, 1.35, 0.25);
      bodyMesh.castShadow = true;
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.04, 24, 18), _glassMat);
      bubble.scale.set(0.95, 0.72, 1.28);
      bubble.position.set(0, 1.4, 1.62);
      const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 4.5, 16), paintMat);
      tailBoom.rotation.x = Math.PI / 2;
      tailBoom.position.set(0, 1.55, -3.2);
      const tailFin = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.42, 0.82, 3, 0.06), paintMat);
      tailFin.position.set(0, 2.12, -5.2);

      // Landing Skids
      for (const sx of [-1.0, 1.0]) {
        const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 12), _chromeMat);
        skid.rotation.x = Math.PI / 2;
        skid.position.set(sx, 0.08, 0.2);
        const stF = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 10), strutMat);
        stF.position.set(sx * 0.85, 0.42, 1.1);
        const stR = stF.clone();
        stR.position.z = -0.8;
        gearGroup.add(skid, stF, stR);
      }

      // Main Rotor Mast + 4 Rounded Blades
      const rotorHub = new THREE.Group();
      rotorHub.position.set(0, 2.45, 0.2);
      const bladeA = new THREE.Mesh(new RoundedBoxGeometry(8.6, 0.06, 0.34, 2, 0.025), _trimMat);
      const bladeB = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.06, 8.6, 2, 0.025), _trimMat);
      rotorHub.add(bladeA, bladeB);
      rotorMain = rotorHub;

      // Tail Rotor
      const tailRot = new THREE.Group();
      tailRot.position.set(0.28, 2.25, -5.25);
      const tBlade = new THREE.Mesh(new RoundedBoxGeometry(0.06, 1.5, 0.16, 2, 0.02), _trimMat);
      tailRot.add(tBlade);
      rotorTail = tailRot;

      chassisPivot.add(bodyMesh, bubble, tailBoom, tailFin, gearGroup, rotorHub, tailRot);
    } else if (spec.aircraftKind === 'prop') {
      // Skyhawk Coastal Prop Plane (smooth fuselage + rounded wings + streamlined canopy)
      bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 5.4, 24), paintMat);
      bodyMesh.rotation.x = Math.PI / 2;
      bodyMesh.position.set(0, 1.25, 0);
      bodyMesh.castShadow = true;

      const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.24, 0.86, 2.15, 4, 0.22), _glassMat);
      cabin.position.set(0, 1.65, 0.35);
      const wing = new THREE.Mesh(new RoundedBoxGeometry(spec.width, 0.16, 1.58, 3, 0.065), paintMat);
      wing.position.set(0, 2.05, 0.35);
      wing.castShadow = true;
      const hStab = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.11, 0.82, 3, 0.045), paintMat);
      hStab.position.set(0, 1.35, -2.55);
      const vStab = new THREE.Mesh(new RoundedBoxGeometry(0.12, 1.38, 1.0, 3, 0.05), paintMat);
      vStab.position.set(0, 1.95, -2.55);

      const propGrp = new THREE.Group();
      propGrp.position.set(0, 1.25, 2.78);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 18), _chromeMat);
      spinner.rotation.x = Math.PI / 2;
      const pBlade = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.16, 0.05, 2, 0.02), _trimMat);
      propGrp.add(spinner, pBlade);
      propellerMesh = propGrp;

      for (const [gx, gz] of [[-0.9, 0.8], [0.9, 0.8], [0, -2.3]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), strutMat);
        leg.position.set(gx, 0.55, gz);
        const wMesh = new THREE.Mesh(gearWheel, _tireMat);
        wMesh.position.set(gx, 0.24, gz);
        gearGroup.add(leg, wMesh);
      }

      chassisPivot.add(bodyMesh, cabin, wing, hStab, vStab, propGrp, gearGroup);
    } else if (spec.id === 'commercial_airliner') {
      // Widebody Commercial Airliner (Solana Airways 787-style twin-jet)
      const trimBlueMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.3, metalness: 0.45 });
      const engineSlateMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.65 });
      bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.52, 16.4, 24), paintMat);
      bodyMesh.rotation.x = Math.PI / 2;
      bodyMesh.position.set(0, 2.55, 0);
      bodyMesh.castShadow = true;

      const nose = new THREE.Mesh(new THREE.SphereGeometry(1.68, 22, 16), paintMat);
      nose.scale.set(1.0, 0.96, 2.35);
      nose.position.set(0, 2.52, 8.2);

      const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.52, 3.8, 22), paintMat);
      tailCone.rotation.x = -Math.PI / 2;
      tailCone.position.set(0, 2.65, -9.9);

      const cockpitGlass = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.72, 1.55, 3, 0.2), _glassMat);
      cockpitGlass.position.set(0, 3.12, 9.2);
      cockpitGlass.rotation.x = 0.24;

      const windowBand = new THREE.Mesh(new RoundedBoxGeometry(3.42, 0.34, 13.6, 2, 0.05), _glassMat);
      windowBand.position.set(0, 2.86, 0.3);

      const stripeBand = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.24, 15.2, 2, 0.04), trimBlueMat);
      stripeBand.position.set(0, 2.36, 0);

      // Swept Main Wings + Winglets
      const wingL = new THREE.Mesh(new RoundedBoxGeometry(spec.width * 0.48, 0.28, 3.8, 3, 0.08), paintMat);
      wingL.position.set(-spec.width * 0.24, 2.15, 0.4);
      wingL.rotation.y = 0.24;
      wingL.castShadow = true;
      const wingR = wingL.clone();
      wingR.position.x = spec.width * 0.24;
      wingR.rotation.y = -0.24;

      const wingletL = new THREE.Mesh(new RoundedBoxGeometry(0.18, 1.35, 1.25, 2, 0.04), trimBlueMat);
      wingletL.position.set(-spec.width * 0.47, 2.75, -0.5);
      wingletL.rotation.z = 0.22;
      const wingletR = wingletL.clone();
      wingletR.position.x = spec.width * 0.47;
      wingletR.rotation.z = -0.22;

      const vTail = new THREE.Mesh(new RoundedBoxGeometry(0.28, 4.4, 3.2, 3, 0.08), trimBlueMat);
      vTail.position.set(0, 5.2, -8.8);
      vTail.rotation.x = -0.25;
      const hStab = new THREE.Mesh(new RoundedBoxGeometry(7.6, 0.18, 1.75, 3, 0.05), paintMat);
      hStab.position.set(0, 2.8, -9.2);

      afterburnerMat = new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#38bdf8',
        emissiveIntensity: 0.9,
        roughness: 0.25,
      });
      for (const exX of [-4.2, 4.2]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.68, 2.9, 20), engineSlateMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(exX, 1.48, 1.35);
        pod.castShadow = true;
        const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.08, 10, 20), _chromeMat);
        intakeRing.position.set(exX, 1.48, 2.78);
        const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.15, 14), afterburnerMat);
        exhaust.rotation.x = -Math.PI / 2;
        exhaust.position.set(exX, 1.48, -0.45);
        chassisPivot.add(pod, intakeRing, exhaust);
      }

      for (const [gx, gz] of [[-2.4, -0.6], [2.4, -0.6], [0, 7.2]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.35, 10), strutMat);
        leg.position.set(gx, 0.78, gz);
        const wMesh = new THREE.Mesh(gearWheel, _tireMat);
        wMesh.scale.set(1.4, 1.4, 1.4);
        wMesh.position.set(gx, 0.34, gz);
        gearGroup.add(leg, wMesh);
      }

      chassisPivot.add(
        bodyMesh,
        nose,
        tailCone,
        cockpitGlass,
        windowBand,
        stripeBand,
        wingL,
        wingR,
        wingletL,
        wingletR,
        vTail,
        hStab,
        gearGroup
      );
    } else {
      // Executive Jet or Valkyrie Stealth Fighter Jet
      const isStealth = spec.id === 'valkyrie_jet';
      bodyMesh = new THREE.Mesh(
        isStealth
          ? new RoundedBoxGeometry(1.78, 0.68, 8.6, 4, 0.22)
          : new THREE.CylinderGeometry(0.76, 0.62, 8.0, 24),
        paintMat
      );
      if (!isStealth) bodyMesh.rotation.x = Math.PI / 2;
      bodyMesh.position.set(0, 1.25, 0);
      bodyMesh.castShadow = true;

      const nose = new THREE.Mesh(new THREE.ConeGeometry(isStealth ? 0.86 : 0.76, 2.45, isStealth ? 16 : 24), paintMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 1.25, 5.1);

      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 16), _glassMat);
      canopy.scale.set(0.85, 0.72, 2.25);
      canopy.position.set(0, 1.68, 1.9);

      const wing = new THREE.Mesh(
        new RoundedBoxGeometry(spec.width, 0.15, isStealth ? 3.6 : 2.1, 3, 0.06),
        paintMat
      );
      wing.position.set(0, 1.18, isStealth ? -0.6 : -0.4);
      wing.castShadow = true;

      if (isStealth) {
        const finL = new THREE.Mesh(new RoundedBoxGeometry(0.14, 1.65, 1.7, 3, 0.05), paintMat);
        finL.position.set(-0.95, 1.95, -3.3);
        finL.rotation.z = 0.28;
        const finR = finL.clone();
        finR.position.x = 0.95;
        finR.rotation.z = -0.28;
        chassisPivot.add(finL, finR);
      } else {
        const fin = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1.9, 1.6, 3, 0.06), paintMat);
        fin.position.set(0, 2.1, -3.3);
        const hTail = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.12, 1.0, 3, 0.05), paintMat);
        hTail.position.set(0, 2.6, -3.5);
        chassisPivot.add(fin, hTail);
      }

      afterburnerMat = new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#38bdf8',
        emissiveIntensity: 1.2,
        roughness: 0.2,
      });
      for (const exX of [-0.45, 0.45]) {
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 18), _trimMat);
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.set(exX, 1.22, -4.3);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 14), afterburnerMat);
        flame.rotation.x = -Math.PI / 2;
        flame.position.set(exX, 1.22, -4.85);
        chassisPivot.add(nozzle, flame);
      }

      for (const [gx, gz] of [[-1.3, -0.5], [1.3, -0.5], [0, 3.2]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10), strutMat);
        leg.position.set(gx, 0.55, gz);
        const wMesh = new THREE.Mesh(gearWheel, _tireMat);
        wMesh.position.set(gx, 0.24, gz);
        gearGroup.add(leg, wMesh);
      }

      chassisPivot.add(bodyMesh, nose, canopy, wing, gearGroup);
    }

    return {
      root,
      chassisPivot,
      bodyMesh,
      paintMat,
      rimMat,
      wheels,
      frontWheelPivots,
      headlightMat,
      taillightMat,
      reverseLightMat,
      leftTurnMat,
      rightTurnMat,
      underglowMat,
      underglowMesh,
      propellerMesh,
      rotorMain,
      rotorTail,
      gearGroup,
      afterburnerMat,
      smokeGroup,
    };
  }

  // ----- RHINO-X HEAVY BATTLE TANK (BEVELED ARMOR PLATES) -----
  if (spec.category === 'tank') {
    const hull = new THREE.Mesh(new RoundedBoxGeometry(spec.width * 0.88, 1.15, spec.length * 0.9, 3, 0.14), paintMat);
    hull.position.set(0, 0.88, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;

    const treadMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.92, metalness: 0.25 });
    for (const tx of [-spec.width * 0.44, spec.width * 0.44]) {
      const track = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.88, spec.length * 0.94, 3, 0.22), treadMat);
      track.position.set(tx, 0.46, 0);
      track.castShadow = true;
      chassisPivot.add(track);
    }

    const turretPivot = new THREE.Group();
    turretPivot.position.set(0, 1.48, -0.15);
    const turret = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.78, 2.7, 3, 0.16), paintMat);
    turret.position.y = 0.36;
    turret.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 4.2, 16), _trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.38, 2.8);
    barrel.castShadow = true;
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.25, 16), _trimMat);
    hatch.position.set(-0.45, 0.85, -0.35);
    turretPivot.add(turret, barrel, hatch);

    chassisPivot.add(hull, turretPivot);

    return {
      root,
      chassisPivot,
      bodyMesh: hull,
      paintMat,
      rimMat,
      wheels,
      frontWheelPivots,
      headlightMat,
      taillightMat,
      reverseLightMat,
      leftTurnMat,
      rightTurnMat,
      underglowMat,
      underglowMesh,
      turretPivot,
      smokeGroup,
    };
  }

  // ----- WALKABLE TWO-DECK SOLANA SOVEREIGN 52 LUXURY YACHT -----
  if (spec.isBoat && spec.category === 'boat') {
    const w = spec.width;
    const l = spec.length;
    const navyTrimMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35, metalness: 0.35 });
    const teakMat = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.72, metalness: 0.04 });
    const railMat = _chromeMat;

    // Deep sculpted V-hull + flared bow
    const hull = new THREE.Mesh(new RoundedBoxGeometry(w * 0.94, 1.42, l * 0.86, 4, 0.32), paintMat);
    hull.position.set(0, 0.86, -0.35);
    hull.castShadow = true;
    hull.receiveShadow = true;

    const bowTip = new THREE.Mesh(new THREE.ConeGeometry(w * 0.44, 3.2, 6), paintMat);
    bowTip.rotation.x = Math.PI / 2;
    bowTip.scale.set(1.0, 1.0, 0.46);
    bowTip.position.set(0, 0.95, l * 0.46);

    const waterlineStripe = new THREE.Mesh(new RoundedBoxGeometry(w * 0.96, 0.22, l * 0.88, 3, 0.06), navyTrimMat);
    waterlineStripe.position.set(0, 0.56, -0.3);

    // Walkable Teak Aft Deck (local y = 1.65) + Rear Swim Platform & Boarding Steps
    const teakDeck = new THREE.Mesh(new RoundedBoxGeometry(w * 0.88, 0.16, l * 0.8, 3, 0.05), teakMat);
    teakDeck.position.set(0, 1.57, -0.3);
    teakDeck.receiveShadow = true;

    const swimDeck = new THREE.Mesh(new RoundedBoxGeometry(w * 0.82, 0.14, 1.65, 2, 0.04), teakMat);
    swimDeck.position.set(0, 0.72, -l * 0.49);
    const stepMid = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.14, 0.75, 2, 0.03), teakMat);
    stepMid.position.set(0, 1.15, -l * 0.43);

    // Panoramic Glass Salon Superstructure
    const salonBase = new THREE.Mesh(new RoundedBoxGeometry(w * 0.72, 1.25, l * 0.44, 4, 0.16), paintMat);
    salonBase.position.set(0, 2.28, 0.65);
    salonBase.castShadow = true;
    const salonGlass = new THREE.Mesh(new RoundedBoxGeometry(w * 0.74, 0.78, l * 0.41, 3, 0.08), _glassMat);
    salonGlass.position.set(0, 2.38, 0.72);

    // Upper Walkable Flybridge Sundeck (local y = 3.05) + Bridge Helm & Radar Arch
    const flyDeck = new THREE.Mesh(new RoundedBoxGeometry(w * 0.68, 0.14, l * 0.4, 3, 0.05), teakMat);
    flyDeck.position.set(0, 2.98, 0.45);
    flyDeck.receiveShadow = true;

    const helmConsole = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.62, 0.68, 3, 0.08), navyTrimMat);
    helmConsole.position.set(0, 3.35, 1.65);
    const wheelHelm = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 10, 18), railMat);
    wheelHelm.position.set(0, 3.55, 1.32);
    wheelHelm.rotation.x = -0.45;
    const aftLounge = new THREE.Mesh(new RoundedBoxGeometry(w * 0.56, 0.44, 0.85, 3, 0.09), _seatMat);
    aftLounge.position.set(0, 1.86, -l * 0.28);

    const radarArch = new THREE.Mesh(new THREE.TorusGeometry(w * 0.34, 0.1, 10, 22, Math.PI), paintMat);
    radarArch.position.set(0, 3.1, -0.3);
    const radarDome = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.28, 16), paintMat);
    radarDome.position.set(0, 4.48, -0.3);

    // Stainless perimeter guard rails along bow & aft
    for (const sx of [-w * 0.42, w * 0.42]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, l * 0.74, 8), railMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sx, 2.15, 0.05);
      chassisPivot.add(rail);
    }

    // Twin Outboard Engines + Underwater Rudder Glow
    for (const ox of [-0.75, 0.75]) {
      const ob = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.95, 0.55, 3, 0.08), navyTrimMat);
      ob.position.set(ox, 0.9, -l * 0.52);
      chassisPivot.add(ob);
    }

    chassisPivot.add(
      hull,
      bowTip,
      waterlineStripe,
      teakDeck,
      swimDeck,
      stepMid,
      salonBase,
      salonGlass,
      flyDeck,
      helmConsole,
      wheelHelm,
      aftLounge,
      radarArch,
      radarDome
    );

    return {
      root,
      chassisPivot,
      bodyMesh: hull,
      paintMat,
      rimMat,
      wheels,
      frontWheelPivots,
      headlightMat,
      taillightMat,
      reverseLightMat,
      leftTurnMat,
      rightTurnMat,
      underglowMat,
      underglowMesh,
      smokeGroup,
    };
  }

  const w = spec.width;
  const h = spec.height;
  const l = spec.length;
  const isActiva = spec.id === 'activa_scooter';
  const isCruiser = spec.id === 'royal_cruiser';
  const isDirtbike = spec.id === 'dirt_motocross';
  const isSuperbike = spec.id === 'ducati_superbike';

  const wheelRadius =
    isActiva
      ? 0.22
      : spec.category === 'bus' || spec.category === 'truck'
      ? 0.46
      : spec.category === 'motorcycle'
      ? isDirtbike
        ? 0.35
        : 0.32
      : spec.category === 'buggy'
      ? 0.42
      : 0.36;

  // 1. Primary Sculpted Rounded Chassis Body
  const chassisH =
    isActiva
      ? 0.14
      : spec.category === 'bus'
      ? h * 0.78
      : spec.category === 'truck' || spec.category === 'ambulance'
      ? h * 0.36
      : spec.category === 'motorcycle'
      ? h * 0.42
      : spec.category === 'buggy'
      ? h * 0.34
      : h * 0.44;

  const isSculptedCar =
    spec.category === 'hypercar' ||
    spec.category === 'supercar' ||
    spec.category === 'sports' ||
    spec.category === 'muscle' ||
    spec.category === 'sedan' ||
    spec.category === 'hatchback' ||
    spec.category === 'van' ||
    spec.category === 'taxi' ||
    spec.category === 'police' ||
    spec.category === 'suv' ||
    spec.category === 'convertible';

  let bodyMesh: THREE.Mesh;
  if (isSculptedCar) {
    const lowerGeo = getSculptedLowerBodyGeo(spec, chassisH);
    bodyMesh = new THREE.Mesh(lowerGeo, paintMat);
    bodyMesh.position.set(0, wheelRadius * 0.74, 0);
  } else if (isActiva) {
    // Flat textured step-through floorboard deck
    bodyMesh = new THREE.Mesh(new RoundedBoxGeometry(w * 0.72, 0.1, l * 0.54, 3, 0.03), _trimMat);
    bodyMesh.position.set(0, wheelRadius + 0.08, 0.02);
  } else {
    bodyMesh = new THREE.Mesh(
      new RoundedBoxGeometry(
        w,
        chassisH,
        l * (spec.category === 'motorcycle' ? 0.76 : 0.94),
        4,
        spec.category === 'bus' ? 0.18 : 0.13
      ),
      paintMat
    );
    bodyMesh.position.set(0, wheelRadius + chassisH * 0.5 - 0.04, 0);
  }
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisPivot.add(bodyMesh);

  // Lower rocker side skirts, fender wheel arches & chrome exhausts
  if (spec.category !== 'motorcycle') {
    const skirt = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, 0.12, l * 0.56, 2, 0.04), _trimMat);
    skirt.position.set(0, wheelRadius * 0.75, 0);
    chassisPivot.add(skirt);

    // Dual chrome exhaust tips
    const exGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 14);
    exGeo.rotateX(Math.PI / 2);
    const exL = new THREE.Mesh(exGeo, _chromeMat);
    exL.position.set(-w * 0.28, wheelRadius * 0.66, -l * 0.47);
    const exR = exL.clone();
    exR.position.x = w * 0.28;
    chassisPivot.add(exL, exR);

    // Subtle wheel arch flares for grounded GTA V stance
    if (isSculptedCar || spec.category === 'pickup') {
      const archScale = wheelRadius / 0.36;
      for (const ax of [-w * 0.495, w * 0.495]) {
        for (const az of [l * 0.31, -l * 0.31]) {
          const arch = new THREE.Mesh(_wheelArchGeo, _trimMat);
          arch.position.set(ax, wheelRadius + 0.02, az);
          arch.scale.set(1, archScale, archScale);
          chassisPivot.add(arch);
        }
      }
    }
  }

  // 2. Category-specific Sculpted Upper Silhouette
  if (isActiva) {
    // Authentic Honda Activa 6G Step-Through Scooter 3D Silhouette
    const frontApron = new THREE.Mesh(new RoundedBoxGeometry(w * 0.66, 0.56, 0.34, 4, 0.12), paintMat);
    frontApron.position.set(0, wheelRadius + 0.38, 0.54);
    frontApron.rotation.x = -0.18;

    const chromeV = new THREE.Mesh(new RoundedBoxGeometry(w * 0.42, 0.1, 0.04, 2, 0.015), _chromeMat);
    chromeV.position.set(0, wheelRadius + 0.44, 0.71);

    const mudguardF = new THREE.Mesh(new RoundedBoxGeometry(w * 0.36, 0.12, 0.36, 3, 0.05), paintMat);
    mudguardF.position.set(0, wheelRadius + 0.14, 0.66);

    // Sculpted rear metallic body cowl (Activa signature wide rounded sides)
    const rearBody = new THREE.Mesh(new RoundedBoxGeometry(w * 0.78, 0.36, 0.88, 4, 0.13), paintMat);
    rearBody.position.set(0, wheelRadius + 0.34, -0.34);

    // Wide plush step-up scooter seat
    const seat = new THREE.Mesh(new RoundedBoxGeometry(w * 0.58, 0.14, 0.78, 4, 0.06), _seatMat);
    seat.position.set(0, wheelRadius + 0.54, -0.32);

    // Silver aluminum rear pillion grab rail
    const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 20, Math.PI), _chromeMat);
    grabRail.rotation.x = Math.PI / 2;
    grabRail.rotation.z = Math.PI;
    grabRail.position.set(0, wheelRadius + 0.54, -0.7);

    // Handlebar head cowl + integrated headlamp visor + mirrors
    const headCowl = new THREE.Mesh(new RoundedBoxGeometry(w * 0.56, 0.18, 0.24, 3, 0.06), paintMat);
    headCowl.position.set(0, wheelRadius + 0.76, 0.46);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, w * 0.96, 12), _trimMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, wheelRadius + 0.76, 0.44);
    const visor = new THREE.Mesh(new RoundedBoxGeometry(w * 0.42, 0.12, 0.05, 2, 0.02), _glassMat);
    visor.position.set(0, wheelRadius + 0.87, 0.5);
    visor.rotation.x = -0.38;

    // Chrome side mirrors + rear muffler
    for (const sx of [-w * 0.42, w * 0.42]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), _chromeMat);
      stalk.position.set(sx * 0.86, wheelRadius + 0.87, 0.45);
      const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.07, 0.03, 2, 0.015), _trimMat);
      mirror.position.set(sx, wheelRadius + 0.94, 0.45);
      chassisPivot.add(stalk, mirror);
    }
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.56, 12), _trimMat);
    muffler.rotation.x = Math.PI / 2;
    muffler.position.set(-w * 0.34, wheelRadius + 0.08, -0.46);
    const heatShield = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.08, 0.36, 2, 0.01), _chromeMat);
    heatShield.position.set(-w * 0.41, wheelRadius + 0.08, -0.44);

    chassisPivot.add(frontApron, chromeV, mudguardF, rearBody, seat, grabRail, headCowl, handlebar, visor, muffler, heatShield);
  } else if (spec.category === 'motorcycle') {
    if (isCruiser) {
      // Heritage 350 Classic Chrome Cruiser
      const tank = new THREE.Mesh(new THREE.SphereGeometry(w * 0.29, 18, 14), paintMat);
      tank.scale.set(0.95, 0.82, 1.52);
      tank.position.set(0, wheelRadius + 0.52, 0.16);
      const seat = new THREE.Mesh(new RoundedBoxGeometry(w * 0.42, 0.13, 0.72, 3, 0.06), _seatMat);
      seat.position.set(0, wheelRadius + 0.42, -0.42);
      const chromeHeadlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.16, 16), _chromeMat);
      chromeHeadlamp.rotation.x = Math.PI / 2;
      chromeHeadlamp.position.set(0, wheelRadius + 0.62, 0.68);
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, w * 1.08, 12), _chromeMat);
      handlebar.rotation.z = Math.PI / 2;
      handlebar.position.set(0, wheelRadius + 0.76, 0.42);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.05, 12), _chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(-w * 0.28, wheelRadius + 0.06, -0.35);
      chassisPivot.add(tank, seat, chromeHeadlamp, handlebar, exhaust);
    } else if (isDirtbike) {
      // Enduro 450 Motocross Trail Bike
      const tank = new THREE.Mesh(new RoundedBoxGeometry(w * 0.46, 0.26, 0.68, 3, 0.08), paintMat);
      tank.position.set(0, wheelRadius + 0.58, 0.18);
      const seat = new THREE.Mesh(new RoundedBoxGeometry(w * 0.34, 0.12, 0.84, 3, 0.04), _trimMat);
      seat.position.set(0, wheelRadius + 0.58, -0.32);
      const beak = new THREE.Mesh(new RoundedBoxGeometry(w * 0.28, 0.06, 0.52, 2, 0.02), paintMat);
      beak.position.set(0, wheelRadius + 0.52, 0.76);
      beak.rotation.x = 0.15;
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, w * 1.12, 12), _chromeMat);
      handlebar.rotation.z = Math.PI / 2;
      handlebar.position.set(0, wheelRadius + 0.84, 0.48);
      chassisPivot.add(tank, seat, beak, handlebar);
    } else {
      // Streetbike & Corsa V4 Superbike
      const tank = new THREE.Mesh(new RoundedBoxGeometry(w * 0.6, 0.3, 0.74, 4, 0.11), paintMat);
      tank.position.set(0, wheelRadius + 0.52, 0.12);
      const fairing = new THREE.Mesh(new THREE.SphereGeometry(w * 0.34, 18, 14), paintMat);
      fairing.scale.set(0.9, 1.0, 1.45);
      fairing.position.set(0, wheelRadius + 0.48, 0.52);
      const seat = new THREE.Mesh(new RoundedBoxGeometry(w * 0.46, 0.14, 0.64, 3, 0.055), _trimMat);
      seat.position.set(0, wheelRadius + 0.45, -0.42);
      const windshield = new THREE.Mesh(new RoundedBoxGeometry(w * 0.5, 0.34, 0.06, 3, 0.02), _glassMat);
      windshield.position.set(0, wheelRadius + 0.68, 0.6);
      windshield.rotation.x = -0.52;
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, w * 0.98, 12), _chromeMat);
      handlebar.rotation.z = Math.PI / 2;
      handlebar.position.set(0, wheelRadius + 0.68, 0.48);
      chassisPivot.add(tank, fairing, seat, windshield, handlebar);
      if (isSuperbike) {
        const winglet = new THREE.Mesh(new RoundedBoxGeometry(w * 1.05, 0.05, 0.2, 2, 0.015), _trimMat);
        winglet.position.set(0, wheelRadius + 0.52, 0.66);
        const tailCowl = new THREE.Mesh(new RoundedBoxGeometry(w * 0.38, 0.16, 0.52, 3, 0.05), paintMat);
        tailCowl.position.set(0, wheelRadius + 0.56, -0.72);
        tailCowl.rotation.x = 0.22;
        chassisPivot.add(winglet, tailCowl);
      }
    }
  } else if (spec.category === 'buggy') {
    const barMat = _trimMat;
    const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.92, 12);
    for (const sx of [-w * 0.38, w * 0.38]) {
      const pFront = new THREE.Mesh(postGeo, barMat);
      pFront.position.set(sx, wheelRadius + chassisH + 0.35, 0.65);
      pFront.rotation.x = -0.35;
      const pRear = new THREE.Mesh(postGeo, barMat);
      pRear.position.set(sx, wheelRadius + chassisH + 0.38, -0.75);
      pRear.rotation.x = 0.25;
      const roofBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 12), barMat);
      roofBar.rotation.x = Math.PI / 2;
      roofBar.position.set(sx, wheelRadius + chassisH + 0.75, -0.05);
      chassisPivot.add(pFront, pRear, roofBar);
    }
    const seatL = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.55, 0.45, 3, 0.1), _seatMat);
    seatL.position.set(-0.42, wheelRadius + chassisH + 0.22, -0.15);
    const seatR = seatL.clone();
    seatR.position.x = 0.42;
    chassisPivot.add(seatL, seatR);
  } else if (spec.category === 'convertible') {
    const beltY = wheelRadius * 0.74 + chassisH;
    const rakedWindshield = new THREE.Mesh(new RoundedBoxGeometry(w * 0.82, 0.48, 0.07, 3, 0.025), _glassMat);
    rakedWindshield.position.set(0, beltY + 0.15, l * 0.12);
    rakedWindshield.rotation.x = -0.58;
    const seatL = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.44, 0.44, 3, 0.1), _seatMat);
    seatL.position.set(-0.44, beltY + 0.11, -0.2);
    const seatR = seatL.clone();
    seatR.position.x = 0.44;
    const dash = new THREE.Mesh(new RoundedBoxGeometry(w * 0.82, 0.16, 0.36, 3, 0.05), _trimMat);
    dash.position.set(0, beltY + 0.03, l * 0.12);
    const hoopGeo = new THREE.TorusGeometry(0.16, 0.032, 10, 18, Math.PI);
    const hoopL = new THREE.Mesh(hoopGeo, _chromeMat);
    hoopL.position.set(-0.44, beltY + 0.2, -0.52);
    const hoopR = hoopL.clone();
    hoopR.position.x = 0.44;
    chassisPivot.add(rakedWindshield, seatL, seatR, dash, hoopL, hoopR);
  } else if (spec.category === 'bus') {
    const isKsrtc = spec.id === 'ksrtc_bus';
    if (isKsrtc) {
      // Authentic Kerala State Road Transport Corporation (KSRTC Super Fast) Crimson-Cream-Yellow Livery
      const ksrtcCream = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.35, metalness: 0.1 });
      const ksrtcGold = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.32, metalness: 0.25 });
      const upperBand = new THREE.Mesh(new RoundedBoxGeometry(w + 0.03, h * 0.42, l * 0.93, 3, 0.08), ksrtcCream);
      upperBand.position.set(0, wheelRadius + h * 0.62, 0);
      const yellowStripe = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, 0.16, l * 0.94, 2, 0.02), ksrtcGold);
      yellowStripe.position.set(0, wheelRadius + h * 0.42, 0);
      const windowStrip = new THREE.Mesh(new RoundedBoxGeometry(w + 0.05, h * 0.3, l * 0.86, 3, 0.05), _glassMat);
      windowStrip.position.set(0, wheelRadius + h * 0.64, 0.1);
      const roofCap = new THREE.Mesh(new RoundedBoxGeometry(w * 0.92, 0.18, l * 0.9, 3, 0.08), ksrtcCream);
      roofCap.position.set(0, wheelRadius + h * 0.85, 0);

      // Canvas Livery Signboard on both sides + LED Route Board in front
      const cnv = document.createElement('canvas');
      cnv.width = 512;
      cnv.height = 128;
      const g = cnv.getContext('2d');
      if (g) {
        g.fillStyle = '#b91c1c';
        g.fillRect(0, 0, 512, 128);
        g.fillStyle = '#facc15';
        g.fillRect(0, 0, 512, 16);
        g.fillRect(0, 112, 512, 16);
        g.fillStyle = '#ffffff';
        g.font = 'bold 46px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('KSRTC SUPER FAST', 256, 56);
        g.fillStyle = '#fde68a';
        g.font = 'bold 20px sans-serif';
        g.fillText('KOCHI  •  SOLANA EXPRESS', 256, 94);
      }
      const badgeTex = new THREE.CanvasTexture(cnv);
      const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 });
      const sideL = new THREE.Mesh(new THREE.PlaneGeometry(l * 0.56, 0.52), badgeMat);
      sideL.position.set(-w * 0.506, wheelRadius + h * 0.25, 0);
      sideL.rotation.y = -Math.PI / 2;
      const sideR = new THREE.Mesh(new THREE.PlaneGeometry(l * 0.56, 0.52), badgeMat);
      sideR.position.set(w * 0.506, wheelRadius + h * 0.25, 0);
      sideR.rotation.y = Math.PI / 2;
      const frontBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.68, 0.28),
        new THREE.MeshBasicMaterial({ map: badgeTex })
      );
      frontBoard.position.set(0, wheelRadius + h * 0.78, l * 0.475);
      chassisPivot.add(upperBand, yellowStripe, windowStrip, roofCap, sideL, sideR, frontBoard);
    } else {
      const windowStrip = new THREE.Mesh(new RoundedBoxGeometry(w + 0.04, h * 0.34, l * 0.86, 3, 0.06), _glassMat);
      windowStrip.position.set(0, wheelRadius + h * 0.56, 0.1);
      const roofCap = new THREE.Mesh(new RoundedBoxGeometry(w * 0.9, 0.18, l * 0.9, 3, 0.08), _chromeMat);
      roofCap.position.set(0, wheelRadius + chassisH + 0.02, 0);
      chassisPivot.add(windowStrip, roofCap);
    }
  } else if (spec.category === 'truck' || spec.category === 'ambulance') {
    const cabLen = l * 0.32;
    const cab = new THREE.Mesh(new RoundedBoxGeometry(w * 0.94, h * 0.52, cabLen, 4, 0.14), paintMat);
    cab.position.set(0, wheelRadius + chassisH + h * 0.22, l * 0.31);
    cab.castShadow = true;
    const cabGlass = new THREE.Mesh(new RoundedBoxGeometry(w * 0.96, h * 0.26, cabLen * 0.72, 3, 0.06), _glassMat);
    cabGlass.position.set(0, wheelRadius + chassisH + h * 0.28, l * 0.35);

    const cargoMat = new THREE.MeshStandardMaterial({
      color: spec.category === 'ambulance' ? '#f8fafc' : '#e2e8f0',
      roughness: 0.42,
      metalness: 0.15,
    });
    const cargo = new THREE.Mesh(new RoundedBoxGeometry(w * 0.98, h * 0.68, l * 0.6, 3, 0.1), cargoMat);
    cargo.position.set(0, wheelRadius + chassisH + h * 0.3, -l * 0.18);
    cargo.castShadow = true;
    chassisPivot.add(cab, cabGlass, cargo);

    if (spec.category === 'ambulance') {
      const redStripe = new THREE.Mesh(
        new RoundedBoxGeometry(w + 0.02, 0.22, l * 0.58, 2, 0.03),
        new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.38 })
      );
      redStripe.position.set(0, wheelRadius + chassisH + h * 0.3, -l * 0.18);
      chassisPivot.add(redStripe);
    }
  } else if (spec.category === 'pickup') {
    const cab = new THREE.Mesh(new RoundedBoxGeometry(w * 0.88, h * 0.44, l * 0.38, 4, 0.14), paintMat);
    cab.position.set(0, wheelRadius + chassisH + h * 0.17, l * 0.08);
    cab.castShadow = true;
    const glass = new THREE.Mesh(new RoundedBoxGeometry(w * 0.9, h * 0.25, l * 0.32, 3, 0.06), _glassMat);
    glass.position.set(0, wheelRadius + chassisH + h * 0.21, l * 0.09);
    const bedFloor = new THREE.Mesh(new RoundedBoxGeometry(w * 0.82, 0.12, l * 0.38, 2, 0.03), _trimMat);
    bedFloor.position.set(0, wheelRadius + chassisH - 0.02, -l * 0.28);
    chassisPivot.add(cab, glass, bedFloor);
  } else {
    // Sculpted Tapered Greenhouse & Wrap-Around Curved Glass for Cars & SUVs
    const isHyper = spec.category === 'hypercar' || spec.category === 'supercar';
    const isMuscle = spec.category === 'muscle';
    const isSuv = spec.category === 'suv';
    const isHatch = spec.category === 'hatchback';
    const isVan = spec.category === 'van';
    const cabinW = isSuv || isVan ? w * 0.88 : isHatch ? w * 0.85 : isHyper ? w * 0.78 : w * 0.82;
    const cabinLen = isVan ? l * 0.78 : isSuv ? l * 0.64 : isHatch ? l * 0.6 : isHyper ? l * 0.48 : l * 0.52;
    const cabinH = isVan ? h * 0.52 : isSuv ? h * 0.46 : isHatch ? h * 0.44 : isHyper ? h * 0.38 : h * 0.42;
    const cabinZ = isVan ? -l * 0.04 : isSuv || isHatch ? -l * 0.1 : isHyper ? -l * 0.05 : -l * 0.04;
    const beltY = wheelRadius * 0.74 + chassisH - 0.05;

    const exteriorRoofGroup = new THREE.Group();
    const roofGeo = getSculptedRoofGeo(spec, cabinW, cabinH, cabinLen);
    const cabin = new THREE.Mesh(roofGeo, paintMat);
    cabin.position.set(0, beltY, cabinZ);
    cabin.castShadow = true;
    exteriorRoofGroup.add(cabin);

    // Realistic Cabin Interior Silhouette (dashboard, steering wheel, and front seats visible through tinted glass)
    const dash = new THREE.Mesh(new RoundedBoxGeometry(cabinW * 0.78, 0.16, 0.34, 2, 0.04), _trimMat);
    dash.position.set(0, beltY + 0.08, cabinZ + cabinLen * 0.24);
    const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 16), _trimMat);
    steeringWheel.position.set(-cabinW * 0.22, beltY + 0.19, cabinZ + cabinLen * 0.14);
    steeringWheel.rotation.x = -0.35;
    const seatGeo = new RoundedBoxGeometry(0.42, cabinH * 0.64, 0.38, 2, 0.08);
    const seatL = new THREE.Mesh(seatGeo, _seatMat);
    seatL.position.set(-cabinW * 0.22, beltY + cabinH * 0.26, cabinZ - 0.05);
    const seatR = seatL.clone();
    seatR.position.x = cabinW * 0.22;
    chassisPivot.add(dash, steeringWheel, seatL, seatR);

    const glassGeo = getSculptedGlassGeo(spec, cabinW + 0.045, cabinH, cabinLen + 0.03);
    const glassWrap = new THREE.Mesh(glassGeo, _glassMat);
    glassWrap.position.set(0, beltY + 0.03, cabinZ + 0.01);
    exteriorRoofGroup.add(glassWrap);
    chassisPivot.add(exteriorRoofGroup);

    // Sculpted aerodynamic side mirrors
    const mirrorGeo = new THREE.SphereGeometry(0.085, 14, 10);
    const mL = new THREE.Mesh(mirrorGeo, paintMat);
    mL.scale.set(1.3, 0.72, 0.88);
    mL.position.set(-w * 0.51, beltY + 0.14, cabinZ + cabinLen * 0.3);
    const mR = mL.clone();
    mR.position.x = w * 0.51;
    chassisPivot.add(mL, mR);

    // Attach reference to userData so we can wire FPV cockpit cleanly below
    chassisPivot.userData.exteriorRoofGroup = exteriorRoofGroup;

    if (spec.category === 'sports' || isHyper || isMuscle) {
      const wing = new THREE.Mesh(new RoundedBoxGeometry(w * 0.94, 0.065, 0.34, 3, 0.025), _trimMat);
      wing.position.set(0, beltY + 0.24, -l * 0.42);
      const strutL = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.26, 0.14, 2, 0.02), _trimMat);
      strutL.position.set(-w * 0.31, beltY + 0.1, -l * 0.41);
      const strutR = strutL.clone();
      strutR.position.x = w * 0.31;
      const scoop = new THREE.Mesh(
        new RoundedBoxGeometry(isMuscle ? w * 0.34 : w * 0.4, isMuscle ? 0.14 : 0.08, 0.6, 3, 0.035),
        isMuscle ? _chromeMat : _trimMat
      );
      scoop.position.set(0, beltY + 0.02, l * 0.25);
      chassisPivot.add(wing, strutL, strutR, scoop);
    }

    // Bespoke 1000 km/h Apex Thrust-X Twin-Turbine Hyperjet Sculpting (matte carbon + crimson aero + dual jet nozzles!)
    if (spec.id === 'apex_mach1000') {
      const crimsonMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.68, metalness: 0.1 });
      const nozzleMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.62, metalness: 0.28 });
      const machCoreMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.8,
        roughness: 0.4,
      });

      // Extended aerodynamic nose splitter & crimson center speed stripe
      const noseCone = new THREE.Mesh(new RoundedBoxGeometry(w * 0.72, 0.22, 0.95, 4, 0.08), paintMat);
      noseCone.position.set(0, wheelRadius * 0.76, l * 0.48);
      const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.06, l * 0.88, 2, 0.02), crimsonMat);
      stripe.position.set(0, beltY + 0.03, 0.12);

      // Sculpted dorsal land-speed stabilizer fin
      const dorsalFin = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.44, l * 0.34, 3, 0.03), crimsonMat);
      dorsalFin.position.set(0, beltY + 0.26, -l * 0.26);

      // Wide sculpted aero side intake pods
      const podGeo = new RoundedBoxGeometry(0.34, 0.36, l * 0.56, 4, 0.1);
      const podL = new THREE.Mesh(podGeo, paintMat);
      podL.position.set(-w * 0.46, wheelRadius + 0.14, -0.15);
      const podR = podL.clone();
      podR.position.x = w * 0.46;

      // Twin large rear jet-turbine thruster housings & glowing afterburner cores
      const nozzleGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.58, 18);
      nozzleGeo.rotateX(Math.PI / 2);
      const coreGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16);
      coreGeo.rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
        nozzle.position.set(side * 0.44, wheelRadius + 0.24, -l * 0.48);
        const core = new THREE.Mesh(coreGeo, machCoreMat);
        core.position.set(side * 0.44, wheelRadius + 0.24, -l * 0.52);
        chassisPivot.add(nozzle, core);
      }

      chassisPivot.add(noseCone, stripe, dorsalFin, podL, podR);
    }

    // Bespoke 10,000 km/h Apex Quantum-X 10000 Hypersonic Scramjet Car Sculpting
    if (spec.id === 'apex_mach10000') {
      const cyanPlasmaMat = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 2.3,
        roughness: 0.25,
      });
      const violetCoreMat = new THREE.MeshStandardMaterial({
        color: '#c4b5fd',
        emissive: '#8b5cf6',
        emissiveIntensity: 2.6,
        roughness: 0.2,
      });
      const titaniumMat = new THREE.MeshStandardMaterial({
        color: '#18181b',
        roughness: 0.42,
        metalness: 0.72,
      });

      // Needle-nose hypersonic spear & twin forward canard winglets
      const spear = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.55, 8), paintMat);
      spear.rotation.x = Math.PI / 2;
      spear.scale.set(1.35, 1.0, 0.48);
      spear.position.set(0, wheelRadius * 0.85, l * 0.54);

      const canardGeo = new RoundedBoxGeometry(0.55, 0.06, 0.48, 2, 0.015);
      const canardL = new THREE.Mesh(canardGeo, cyanPlasmaMat);
      canardL.position.set(-w * 0.44, wheelRadius * 0.9, l * 0.36);
      canardL.rotation.y = 0.24;
      const canardR = canardL.clone();
      canardR.position.x = w * 0.44;
      canardR.rotation.y = -0.24;

      // Glowing quantum plasma center spine & twin side scramjet nacelles
      const spine = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.07, l * 0.92, 2, 0.02), cyanPlasmaMat);
      spine.position.set(0, beltY + 0.05, 0.06);

      const nacelleGeo = new RoundedBoxGeometry(0.42, 0.42, l * 0.68, 4, 0.12);
      for (const side of [-1, 1]) {
        const nacelle = new THREE.Mesh(nacelleGeo, titaniumMat);
        nacelle.position.set(side * w * 0.48, wheelRadius + 0.18, -0.18);
        const strip = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.09, l * 0.62, 2, 0.02), cyanPlasmaMat);
        strip.position.set(side * (w * 0.48 + side * 0.19), wheelRadius + 0.22, -0.18);
        chassisPivot.add(nacelle, strip);
      }

      // Tall split delta vertical stabilizers + magnetic containment shock-ring Halo
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.62, l * 0.32, 3, 0.025), titaniumMat);
        fin.position.set(side * 0.48, beltY + 0.34, -l * 0.32);
        fin.rotation.z = side * -0.22;
        chassisPivot.add(fin);
      }
      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.065, 10, 28), cyanPlasmaMat);
      haloRing.position.set(0, wheelRadius + 0.35, -l * 0.47);
      chassisPivot.add(haloRing);

      // Triple rear quantum afterburner nozzles (center violet core + twin cyan thrusters)
      const jetNozzleGeo = new THREE.CylinderGeometry(0.22, 0.27, 0.62, 16);
      jetNozzleGeo.rotateX(Math.PI / 2);
      const jetCoreGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 14);
      jetCoreGeo.rotateX(Math.PI / 2);
      for (const [ox, oy, isCenter] of [
        [0, wheelRadius + 0.34, true],
        [-0.52, wheelRadius + 0.24, false],
        [0.52, wheelRadius + 0.24, false],
      ] as [number, number, boolean][]) {
        const nz = new THREE.Mesh(jetNozzleGeo, titaniumMat);
        nz.position.set(ox, oy, -l * 0.49);
        const cr = new THREE.Mesh(jetCoreGeo, isCenter ? violetCoreMat : cyanPlasmaMat);
        cr.position.set(ox, oy, -l * 0.54);
        chassisPivot.add(nz, cr);
      }

      chassisPivot.add(spear, canardL, canardR, spine);
    }

    if (spec.category === 'taxi') {
      const taxiSign = new THREE.Mesh(
        new RoundedBoxGeometry(0.64, 0.18, 0.24, 3, 0.05),
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#facc15',
          emissiveIntensity: 0.55,
          roughness: 0.25,
        })
      );
      taxiSign.position.set(0, beltY + cabinH + 0.08, cabinZ);
      chassisPivot.add(taxiSign);
    }

    if (spec.category === 'police') {
      const whiteDoor = new THREE.Mesh(
        new RoundedBoxGeometry(w + 0.02, chassisH * 0.8, l * 0.42, 3, 0.08),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.24, metalness: 0.22 })
      );
      whiteDoor.position.set(0, wheelRadius * 0.74 + chassisH * 0.48, 0);
      chassisPivot.add(whiteDoor);
    }
  }

  // Police / Ambulance flashing lightbar (rounded aerodynamic housing)
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
  if (spec.category === 'police' || spec.category === 'ambulance') {
    sirenRedMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 0.45,
      roughness: 0.16,
    });
    sirenBlueMat = new THREE.MeshStandardMaterial({
      color: '#3b82f6',
      emissive: '#3b82f6',
      emissiveIntensity: 0.45,
      roughness: 0.16,
    });
    const barY =
      spec.category === 'ambulance' ? wheelRadius + chassisH + h * 0.55 : wheelRadius * 0.74 + chassisH + h * 0.42;
    const barZ = spec.category === 'ambulance' ? l * 0.32 : -l * 0.02;
    const barL = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.13, 0.22, 3, 0.05), sirenRedMat);
    barL.position.set(-0.24, barY, barZ);
    const barR = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.13, 0.22, 3, 0.05), sirenBlueMat);
    barR.position.set(0.24, barY, barZ);
    chassisPivot.add(barL, barR);
  }

  // 3. Sculpted Bumpers, Rounded Headlights, Dynamic Brake Lights, Reverse Lights, Grille
  const bumperFront = new THREE.Mesh(new RoundedBoxGeometry(w * 0.94, 0.16, 0.18, 3, 0.065), _trimMat);
  bumperFront.position.set(0, wheelRadius * 0.74, l * 0.475);
  const bumperRear = new THREE.Mesh(new RoundedBoxGeometry(w * 0.94, 0.16, 0.18, 3, 0.065), _trimMat);
  bumperRear.position.set(0, wheelRadius * 0.74, -l * 0.475);
  chassisPivot.add(bumperFront, bumperRear);

  const lightY = isSculptedCar ? wheelRadius * 0.74 + chassisH * 0.46 : wheelRadius + chassisH * 0.45;
  if (spec.category === 'motorcycle') {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), headlightMat);
    hl.position.set(0, lightY + 0.1, l * 0.39);
    const tl = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.09, 0.09, 2, 0.03), taillightMat);
    tl.position.set(0, lightY + 0.05, -l * 0.38);
    chassisPivot.add(hl, tl);
  } else {
    const hlL = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.12, 0.12, 3, 0.045), headlightMat);
    hlL.position.set(-w * 0.31, lightY, l * 0.472);
    const hlR = hlL.clone();
    hlR.position.x = w * 0.31;

    const tlL = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.12, 0.12, 3, 0.045), taillightMat);
    tlL.position.set(-w * 0.3, lightY + 0.08, -l * 0.472);
    const tlR = tlL.clone();
    tlR.position.x = w * 0.3;

    const revL = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.09, 0.1, 2, 0.03), reverseLightMat);
    revL.position.set(-w * 0.11, lightY + 0.06, -l * 0.472);
    const revR = revL.clone();
    revR.position.x = w * 0.11;

    const grille = new THREE.Mesh(new RoundedBoxGeometry(w * 0.38, 0.16, 0.09, 3, 0.04), _chromeMat);
    grille.position.set(0, lightY - 0.04, l * 0.482);

    // Functional Amber Left & Right Turn Signal Indicators (front & rear corners)
    const indGeo = new RoundedBoxGeometry(0.14, 0.09, 0.12, 2, 0.03);
    const indFL = new THREE.Mesh(indGeo, leftTurnMat);
    indFL.position.set(-w * 0.44, lightY, l * 0.468);
    const indRL = new THREE.Mesh(indGeo, leftTurnMat);
    indRL.position.set(-w * 0.44, lightY + 0.06, -l * 0.468);
    const indFR = new THREE.Mesh(indGeo, rightTurnMat);
    indFR.position.set(w * 0.44, lightY, l * 0.468);
    const indRR = new THREE.Mesh(indGeo, rightTurnMat);
    indRR.position.set(w * 0.44, lightY + 0.06, -l * 0.468);

    chassisPivot.add(hlL, hlR, tlL, tlR, revL, revR, grille, indFL, indRL, indFR, indRR);

    // Bespoke Rolls-Royce Phantom VIP Luxury Detailing: Pantheon Grille, Golden Spirit of Ecstasy, Chrome Beltline, Laser Headlights, Two-Tone Hood & Uniformed Chauffeur!
    if (spec.id === 'rolls_royce_phantom') {
      grille.visible = false;
      const rrGoldMat = new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.16, metalness: 0.96 });
      const rrBlackMat = new THREE.MeshStandardMaterial({
        color: '#0c0d11',
        roughness: 0.16,
        metalness: 0.48,
      });
      const rrWhiteGloveMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.68 });
      const rrDrlMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#f8fafc',
        emissiveIntensity: 1.4,
        roughness: 0.1,
      });

      // Iconic Tall Vertical Chrome Pantheon Grille with 11 crisp vanes
      const pantheonFrame = new THREE.Mesh(new RoundedBoxGeometry(w * 0.46, 0.58, 0.14, 2, 0.03), _chromeMat);
      pantheonFrame.position.set(0, lightY + 0.05, l * 0.486);
      const pantheonBack = new THREE.Mesh(new THREE.BoxGeometry(w * 0.40, 0.50, 0.06), rrBlackMat);
      pantheonBack.position.set(0, lightY + 0.05, l * 0.50);
      chassisPivot.add(pantheonFrame, pantheonBack);
      for (let b = -5; b <= 5; b++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.48, 0.05), _chromeMat);
        bar.position.set(b * (w * 0.035), lightY + 0.05, l * 0.525);
        chassisPivot.add(bar);
      }

      // Recessed Chrome-Bezel Laser Headlights + Crisp White LED Eyebrows
      for (const sx of [-1, 1]) {
        const bezel = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.17, 0.08, 2, 0.02), _chromeMat);
        bezel.position.set(sx * w * 0.34, lightY + 0.06, l * 0.476);
        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.026, 0.04), rrDrlMat);
        drl.position.set(sx * w * 0.34, lightY + 0.13, l * 0.502);
        chassisPivot.add(bezel, drl);
      }

      // Golden "Spirit of Ecstasy" Flying Lady Hood Ornament perched atop the Pantheon Grille
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.04, 12), _chromeMat);
      plinth.position.set(0, lightY + 0.36, l * 0.47);
      const spiritBody = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.14, 8), rrGoldMat);
      spiritBody.position.set(0, lightY + 0.44, l * 0.465);
      spiritBody.rotation.x = 0.24;
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.09, 0.11), rrGoldMat);
      wingL.position.set(-0.028, lightY + 0.46, l * 0.435);
      wingL.rotation.set(0.35, -0.3, -0.25);
      const wingR = wingL.clone();
      wingR.position.x = 0.028;
      wingR.rotation.set(0.35, 0.3, 0.25);
      chassisPivot.add(plinth, spiritBody, wingL, wingR);

      // Two-Tone Obsidian Hood Accent + Hand-Painted Gold Coachline + Chrome Lower Rocker Sill!
      const hoodPlate = new THREE.Mesh(new RoundedBoxGeometry(w * 0.72, 0.04, l * 0.34, 2, 0.015), rrBlackMat);
      hoodPlate.position.set(0, lightY + 0.27, l * 0.26);
      const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, l * 0.84), rrGoldMat);
      stripeL.position.set(-w * 0.502, lightY + 0.14, 0);
      const stripeR = stripeL.clone();
      stripeR.position.x = w * 0.502;
      const sillL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, l * 0.54), _chromeMat);
      sillL.position.set(-w * 0.505, wheelRadius * 0.78, 0);
      const sillR = sillL.clone();
      sillR.position.x = w * 0.505;
      chassisPivot.add(hoodPlate, stripeL, stripeR, sillL, sillR);

      // Sculpted Uniformed VIP Chauffeur seated behind the wheel!
      const chaufGroup = new THREE.Group();
      const chaufY = wheelRadius * 0.74 + chassisH + 0.06;
      const chaufZ = -l * 0.04 + 0.12;
      const chaufTorso = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.38, 0.22, 2, 0.05), rrBlackMat);
      chaufTorso.position.set(-w * 0.2, chaufY + 0.14, chaufZ);
      const chaufHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), new THREE.MeshStandardMaterial({ color: '#d8a682', roughness: 0.75 }));
      chaufHead.position.set(-w * 0.2, chaufY + 0.42, chaufZ);
      const chaufCap = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.118, 0.075, 14), rrBlackMat);
      chaufCap.position.set(-w * 0.2, chaufY + 0.51, chaufZ);
      const chaufVisor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.1), rrBlackMat);
      chaufVisor.position.set(-w * 0.2, chaufY + 0.48, chaufZ + 0.09);
      const chaufBadge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.02), rrGoldMat);
      chaufBadge.position.set(-w * 0.2, chaufY + 0.51, chaufZ + 0.12);
      const chaufGloveL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), rrWhiteGloveMat);
      chaufGloveL.position.set(-w * 0.2 - 0.11, chaufY + 0.22, chaufZ + 0.24);
      const chaufGloveR = chaufGloveL.clone();
      chaufGloveR.position.x = -w * 0.2 + 0.11;
      chaufGroup.add(chaufTorso, chaufHead, chaufCap, chaufVisor, chaufBadge, chaufGloveL, chaufGloveR);
      chassisPivot.add(chaufGroup);
      chassisPivot.userData.chauffeurGroup = chaufGroup;
    }

    // Bespoke Sculpted Lamborghini Detailing (Revuelto V12 & Huracán STO):
    // Razor Carbon Front Splitter, Iconic Y-Shaped LED DRLs & Y-Taillights, Hexagonal Side Aero Intakes,
    // Louvered Exposed V12 Glass Engine Bay with Red/Gold Intake Plenums, High-Mount Hex Exhausts & Carbon Diffuser + Swan-Neck GT Wing!
    if (spec.id === 'lamborghini_revuelto' || spec.id === 'lamborghini_huracan') {
      grille.visible = false;
      hlL.visible = false;
      hlR.visible = false;
      tlL.visible = false;
      tlR.visible = false;

      const carbonMat = new THREE.MeshStandardMaterial({
        color: '#141519',
        roughness: 0.24,
        metalness: 0.34,
      });
      const yDrlMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#fef9c3',
        emissiveIntensity: 1.9,
        roughness: 0.08,
      });
      const yTailMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ff1e1e',
        emissiveIntensity: 1.85,
        roughness: 0.1,
      });
      const v12PlenumMat = new THREE.MeshStandardMaterial({
        color: spec.id === 'lamborghini_revuelto' ? '#dc2626' : '#f59e0b',
        roughness: 0.26,
        metalness: 0.72,
      });
      const tiExhaustMat = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.2,
        metalness: 0.94,
      });

      // Razor Low Carbon Front Splitter + Central Fang Bridge
      const splitter = new THREE.Mesh(new RoundedBoxGeometry(w * 0.98, 0.07, 0.56, 2, 0.02), carbonMat);
      splitter.position.set(0, wheelRadius * 0.52, l * 0.45);
      const noseRecess = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, 0.18, 0.12), carbonMat);
      noseRecess.position.set(0, lightY - 0.06, l * 0.475);
      const bullCrest = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.09, 3),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.2, metalness: 0.9 })
      );
      bullCrest.rotation.x = Math.PI / 2;
      bullCrest.position.set(0, lightY + 0.12, l * 0.485);
      chassisPivot.add(splitter, noseRecess, bullCrest);

      // Iconic Lamborghini Y-Shaped LED DRL Headlights & Y-Taillights
      for (const sx of [-1, 1]) {
        const yFront = new THREE.Group();
        yFront.position.set(sx * w * 0.35, lightY + 0.01, l * 0.475);
        const fStem = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.028, 0.04), yDrlMat);
        const fUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.04), yDrlMat);
        fUpper.position.set(sx * 0.11, 0.05, -0.02);
        fUpper.rotation.z = sx * 0.55;
        const fLower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.04), yDrlMat);
        fLower.position.set(sx * 0.11, -0.045, -0.02);
        fLower.rotation.z = -sx * 0.5;
        yFront.add(fStem, fUpper, fLower);
        chassisPivot.add(yFront);

        const yRear = new THREE.Group();
        yRear.position.set(sx * w * 0.33, lightY + 0.12, -l * 0.485);
        const rStem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.04), yTailMat);
        const rUp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.026, 0.04), yTailMat);
        rUp.position.set(sx * 0.12, 0.048, 0);
        rUp.rotation.z = sx * 0.55;
        const rDn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.026, 0.04), yTailMat);
        rDn.position.set(sx * 0.12, -0.048, 0);
        rDn.rotation.z = -sx * 0.55;
        yRear.add(rStem, rUp, rDn);
        chassisPivot.add(yRear);

        // Sculpted Side Carbon Air Intakes & Aero Blades
        const sideScoop = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.34, 0.92, 2, 0.02), carbonMat);
        sideScoop.position.set(sx * (w * 0.49), wheelRadius + 0.16, -l * 0.08);
        chassisPivot.add(sideScoop);
      }

      // Exposed Rear V12 Engine Bay with Twin Crimson/Gold Intake Plenums & Slatted Glass Deck
      const engineBay = new THREE.Mesh(new RoundedBoxGeometry(w * 0.54, 0.08, l * 0.34, 2, 0.02), carbonMat);
      engineBay.position.set(0, wheelRadius * 0.74 + chassisH + 0.04, -l * 0.24);
      const bankL = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.09, l * 0.25, 2, 0.02), v12PlenumMat);
      bankL.position.set(-0.18, wheelRadius * 0.74 + chassisH + 0.09, -l * 0.24);
      const bankR = bankL.clone();
      bankR.position.x = 0.18;
      chassisPivot.add(engineBay, bankL, bankR);
      for (let sl = 0; sl < 4; sl++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.022, 0.14), carbonMat);
        louver.position.set(0, wheelRadius * 0.74 + chassisH + 0.14 - sl * 0.015, -l * 0.13 - sl * 0.23);
        louver.rotation.x = 0.16;
        chassisPivot.add(louver);
      }

      // Twin High-Mount Hexagonal Titanium Exhausts (Revuelto Signature!) + Aggressive Carbon Rear Diffuser
      const hexExGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.22, 6);
      hexExGeo.rotateX(Math.PI / 2);
      const hexL = new THREE.Mesh(hexExGeo, tiExhaustMat);
      hexL.position.set(-0.22, lightY + 0.12, -l * 0.49);
      const hexR = hexL.clone();
      hexR.position.x = 0.22;
      const rearDiffuser = new THREE.Mesh(new RoundedBoxGeometry(w * 0.88, 0.22, 0.24, 2, 0.02), carbonMat);
      rearDiffuser.position.set(0, wheelRadius * 0.62, -l * 0.475);
      chassisPivot.add(hexL, hexR, rearDiffuser);
      for (let f = -2; f <= 2; f++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.2, 0.26), carbonMat);
        fin.position.set(f * (w * 0.16), wheelRadius * 0.62, -l * 0.495);
        chassisPivot.add(fin);
      }

      // Track-Spec Carbon Rear Wing (Extra prominent Swan-Neck GT Wing on Huracán STO, Active Carbon Wing on Revuelto)
      const wingH = spec.id === 'lamborghini_huracan' ? 0.34 : 0.21;
      const wingY = wheelRadius * 0.74 + chassisH + wingH;
      const wingBlade = new THREE.Mesh(new RoundedBoxGeometry(w * 0.96, 0.045, 0.28, 2, 0.015), carbonMat);
      wingBlade.position.set(0, wingY, -l * 0.44);
      wingBlade.rotation.x = 0.09;
      const endPlateL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.34), paintMat);
      endPlateL.position.set(-w * 0.48, wingY - 0.02, -l * 0.44);
      const endPlateR = endPlateL.clone();
      endPlateR.position.x = w * 0.48;
      const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.04, wingH, 0.12), carbonMat);
      strutL.position.set(-w * 0.24, wingY - wingH * 0.5, -l * 0.42);
      const strutR = strutL.clone();
      strutR.position.x = w * 0.24;
      chassisPivot.add(wingBlade, endPlateL, endPlateR, strutL, strutR);
    }
  }

  // 4. Deep-Dish Rounded Toroidal Wheels with 6-Spoke Alloy Rims & Brake Discs (grounded at y = 0!)
  const wheelScale = wheelRadius / 0.36;
  const isPerformance =
    spec.category === 'hypercar' ||
    spec.category === 'supercar' ||
    spec.category === 'sports' ||
    spec.category === 'muscle' ||
    spec.category === 'convertible';
  const wheelPositions: { x: number; z: number; front: boolean }[] =
    spec.category === 'motorcycle'
      ? [
          { x: 0, z: l * 0.34, front: true },
          { x: 0, z: -l * 0.34, front: false },
        ]
      : [
          { x: -w * 0.47, z: l * 0.31, front: true },
          { x: w * 0.47, z: l * 0.31, front: true },
          { x: -w * 0.47, z: -l * 0.31, front: false },
          { x: w * 0.47, z: -l * 0.31, front: false },
        ];

  for (const wp of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wp.x, wheelRadius, wp.z);
    root.add(steerPivot);
    if (wp.front) frontWheelPivots.push(steerPivot);

    const spinGroup = new THREE.Group();
    const tireOuter = new THREE.Mesh(_wheelTireTorusGeo, _tireMat);
    const tireCore = new THREE.Mesh(_wheelTireCoreGeo, _tireMat);
    const rimLipOut = new THREE.Mesh(_wheelRimLipGeo, rimMat);
    rimLipOut.position.x = wp.x >= 0 ? 0.095 : -0.095;
    const hub = new THREE.Mesh(_wheelHubGeo, rimMat);
    const brakeDisc = new THREE.Mesh(_wheelBrakeDiscGeo, isPerformance ? _caliperMat : _brakeMat);
    const spoke1 = new THREE.Mesh(_wheelSpokeGeo, rimMat);
    const spoke2 = new THREE.Mesh(_wheelSpokeGeo, rimMat);
    spoke2.rotation.x = Math.PI / 3;
    const spoke3 = new THREE.Mesh(_wheelSpokeGeo, rimMat);
    spoke3.rotation.x = (Math.PI * 2) / 3;
    spinGroup.scale.set(spec.category === 'motorcycle' ? 0.62 : 1, wheelScale, wheelScale);
    spinGroup.add(tireOuter, tireCore, rimLipOut, hub, brakeDisc, spoke1, spoke2, spoke3);
    steerPivot.add(spinGroup);
    wheels.push(spinGroup);
  }

  // 5. Detailed First-Person Interior Cockpit Rig (shown in FPV driving mode)
  let cockpitGroup: THREE.Group | undefined;
  let steeringWheelMesh: THREE.Object3D | undefined;
  let speedNeedleMesh: THREE.Object3D | undefined;
  const exteriorRoofGroup = chassisPivot.userData.exteriorRoofGroup as THREE.Group | undefined;

  if (!spec.isAircraft && spec.category !== 'motorcycle' && (spec.category as string) !== 'tank') {
    cockpitGroup = new THREE.Group();
    cockpitGroup.visible = false;

    const dashMat = new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: 0.78, metalness: 0.08 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.62, metalness: 0.1 });
    const clusterMat = new THREE.MeshStandardMaterial({
      color: '#0c0d10',
      emissive: '#38bdf8',
      emissiveIntensity: 0.14,
      roughness: 0.35,
    });
    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.04,
      metalness: 0.96,
    });
    const needleMat = new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#ef4444',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });

    const dashY = wheelRadius * 0.74 + chassisH - 0.02;
    const dashZ = l * 0.14;
    const driverX = 0.38; // Driver sits left side (+X when facing +Z in right-handed Three.js!)

    // Sculpted upper dashboard deck + center console
    const dashDeck = new THREE.Mesh(new RoundedBoxGeometry(w * 0.84, 0.2, 0.48, 3, 0.04), dashMat);
    dashDeck.position.set(0, dashY + 0.06, dashZ + 0.14);
    const centerConsole = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.34, 0.72, 2, 0.04), dashMat);
    centerConsole.position.set(0, dashY - 0.12, dashZ - 0.16);
    const infotainment = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.14, 0.03, 2, 0.01), clusterMat);
    infotainment.position.set(0, dashY + 0.16, dashZ + 0.04);
    cockpitGroup.add(dashDeck, centerConsole, infotainment);

    // Driver gauge binnacle & analog speedometer needle
    const binnacle = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.17, 0.24, 3, 0.04), dashMat);
    binnacle.position.set(driverX, dashY + 0.18, dashZ + 0.1);
    const dialBack = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.11), clusterMat);
    dialBack.position.set(driverX, dashY + 0.18, dashZ - 0.025);
    dialBack.rotation.y = Math.PI;
    const needlePivot = new THREE.Group();
    needlePivot.position.set(driverX + 0.06, dashY + 0.165, dashZ - 0.032);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.048, 0.005), needleMat);
    needle.position.set(0, 0.02, 0);
    needlePivot.add(needle);
    needlePivot.rotation.z = 1.9;
    speedNeedleMesh = needlePivot;
    cockpitGroup.add(binnacle, dialBack, needlePivot);

    // Detailed 3-spoke leather steering wheel mounted on tilted steering column
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.26, 12), dashMat);
    column.rotation.x = Math.PI / 2 - 0.34;
    column.position.set(driverX, dashY + 0.14, dashZ - 0.04);
    cockpitGroup.add(column);

    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(driverX, dashY + 0.17, dashZ - 0.14);
    wheelPivot.rotation.x = -0.34;

    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.021, 12, 28), leatherMat);
    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.042, 16), dashMat);
    wheelHub.rotation.x = Math.PI / 2;
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.028), needleMat);
    topBand.position.set(0, 0.165, 0);
    const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.018), _chromeMat);
    spokeL.position.set(-0.08, -0.01, 0);
    const spokeR = spokeL.clone();
    spokeR.position.x = 0.08;
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.12, 0.018), _chromeMat);
    spokeB.position.set(0, -0.09, 0);
    wheelPivot.add(wheelRim, wheelHub, topBand, spokeL, spokeR, spokeB);
    steeringWheelMesh = wheelPivot;
    cockpitGroup.add(wheelPivot);

    // Windshield A-pillars, roof header bar, and rearview mirror frame
    const pillarGeo = new RoundedBoxGeometry(0.075, 0.62, 0.085, 2, 0.02);
    const pillarL = new THREE.Mesh(pillarGeo, dashMat);
    pillarL.position.set(w * 0.41, dashY + 0.38, dashZ + 0.08);
    pillarL.rotation.x = -0.52;
    pillarL.rotation.z = 0.1;
    const pillarR = new THREE.Mesh(pillarGeo, dashMat);
    pillarR.position.set(-w * 0.41, dashY + 0.38, dashZ + 0.08);
    pillarR.rotation.x = -0.52;
    pillarR.rotation.z = -0.1;
    const roofHeader = new THREE.Mesh(new RoundedBoxGeometry(w * 0.84, 0.075, 0.16, 2, 0.02), dashMat);
    roofHeader.position.set(0, dashY + 0.62, dashZ - 0.12);
    const rearMirror = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.055, 0.03, 2, 0.01), dashMat);
    rearMirror.position.set(0, dashY + 0.54, dashZ - 0.06);
    const rearMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.042), mirrorGlassMat);
    rearMirrorGlass.position.set(0, dashY + 0.54, dashZ - 0.078);
    rearMirrorGlass.rotation.y = Math.PI;
    cockpitGroup.add(pillarL, pillarR, roofHeader, rearMirror, rearMirrorGlass);

    // Side mirrors with reflective glass visible from driver FPV seat
    const smHousingGeo = new RoundedBoxGeometry(0.18, 0.11, 0.08, 2, 0.025);
    const smL = new THREE.Mesh(smHousingGeo, paintMat);
    smL.position.set(w * 0.52, dashY + 0.22, dashZ + 0.02);
    const smGlassL = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.085), mirrorGlassMat);
    smGlassL.position.set(w * 0.52, dashY + 0.22, dashZ - 0.025);
    smGlassL.rotation.y = Math.PI + 0.16;

    const smR = new THREE.Mesh(smHousingGeo, paintMat);
    smR.position.set(-w * 0.52, dashY + 0.22, dashZ + 0.02);
    const smGlassR = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.085), mirrorGlassMat);
    smGlassR.position.set(-w * 0.52, dashY + 0.22, dashZ - 0.025);
    smGlassR.rotation.y = Math.PI - 0.16;

    cockpitGroup.add(smL, smGlassL, smR, smGlassR);
    chassisPivot.add(cockpitGroup);
  }

  return {
    root,
    chassisPivot,
    bodyMesh,
    paintMat,
    rimMat,
    wheels,
    frontWheelPivots,
    headlightMat,
    taillightMat,
    reverseLightMat,
    leftTurnMat,
    rightTurnMat,
    underglowMat,
    underglowMesh,
    sirenRedMat,
    sirenBlueMat,
    smokeGroup,
    cockpitGroup,
    steeringWheelMesh,
    speedNeedleMesh,
    exteriorRoofGroup,
    chauffeurGroup: chassisPivot.userData.chauffeurGroup as THREE.Group | undefined,
  };
}
