import * as THREE from 'three';
import { DinoSpeciesId } from './types';

export interface DinoRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  riderAnchor: THREE.Object3D;
  legs: THREE.Group[]; // [FL, FR, BL, BR] or [L, R] biped or [FL, FR, BL, BR] flippers
  wings: THREE.Group[]; // [LeftWing, RightWing]
  tailSegments: THREE.Group[];
  crestPlumes: THREE.Object3D[]; // Rock Drake flaring feathers / Shadowmane fins / Mana ridges
  breathOrigin?: THREE.Object3D;
  cloakMaterials: THREE.MeshStandardMaterial[];
  baseOpacities: number[];
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
}

export interface DinoAnimState {
  phase: number;
  speedRatio: number; // 0..1.5
  mode: 'GROUND' | 'FLYING' | 'GLIDING' | 'DIVING' | 'SWIMMING' | 'CLIMBING' | 'DASHING';
  isSprinting: boolean;
  isFleeing: boolean;
  isDead: boolean;
  deathProgress: number; // 0..1
  attackTimer: number; // 0..1
  specialTimer: number; // 0..1
  roarTimer: number; // 0..1
  featherFlare: number; // 0..1
  cloakAmount: number; // 0..1
  bankRoll: number;
}

let _scaleTex: THREE.CanvasTexture | null = null;
let _featherTex: THREE.CanvasTexture | null = null;
let _furTex: THREE.CanvasTexture | null = null;

function getSharedDinoTextures() {
  if (_scaleTex && _featherTex && _furTex) {
    return { scale: _scaleTex, feather: _featherTex, fur: _furTex };
  }

  // 1. Procedural Reptilian Scale Hide Texture (neutral grayscale so material.color tints cleanly)
  const c1 = document.createElement('canvas');
  c1.width = 128;
  c1.height = 128;
  const ctx1 = c1.getContext('2d')!;
  ctx1.fillStyle = '#c8cdd4';
  ctx1.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 12; c++) {
      const x = (c + (r % 2) * 0.5) * 11;
      const y = r * 11;
      const v = 175 + ((r * 17 + c * 31) % 52);
      ctx1.fillStyle = `rgb(${v},${v},${v})`;
      ctx1.beginPath();
      ctx1.ellipse(x, y, 5.4, 6.2, 0, 0, Math.PI * 2);
      ctx1.fill();
      ctx1.strokeStyle = 'rgba(20,24,28,0.42)';
      ctx1.lineWidth = 1;
      ctx1.stroke();
    }
  }
  _scaleTex = new THREE.CanvasTexture(c1);
  _scaleTex.colorSpace = THREE.SRGBColorSpace;
  _scaleTex.wrapS = THREE.RepeatWrapping;
  _scaleTex.wrapT = THREE.RepeatWrapping;
  _scaleTex.repeat.set(2, 2);

  // 2. Layered Plumage / Wing Feather Texture
  const c2 = document.createElement('canvas');
  c2.width = 128;
  c2.height = 128;
  const ctx2 = c2.getContext('2d')!;
  ctx2.fillStyle = '#dcdcdc';
  ctx2.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    ctx2.strokeStyle = 'rgba(40,40,48,0.28)';
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(0, y);
    ctx2.lineTo(64, y + 6);
    ctx2.lineTo(128, y);
    ctx2.stroke();
  }
  _featherTex = new THREE.CanvasTexture(c2);
  _featherTex.colorSpace = THREE.SRGBColorSpace;
  _featherTex.wrapS = THREE.RepeatWrapping;
  _featherTex.wrapT = THREE.RepeatWrapping;

  // 3. Streaked Feline / Sabertooth Fur Texture
  const c3 = document.createElement('canvas');
  c3.width = 128;
  c3.height = 128;
  const ctx3 = c3.getContext('2d')!;
  ctx3.fillStyle = '#d4d4d8';
  ctx3.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    const x = (i * 47) % 128;
    const y = (i * 83) % 128;
    ctx3.fillStyle = i % 3 === 0 ? 'rgba(30,25,20,0.22)' : 'rgba(255,255,255,0.22)';
    ctx3.fillRect(x, y, 2, 12);
  }
  _furTex = new THREE.CanvasTexture(c3);
  _furTex.colorSpace = THREE.SRGBColorSpace;
  _furTex.wrapS = THREE.RepeatWrapping;
  _furTex.wrapT = THREE.RepeatWrapping;

  return { scale: _scaleTex, feather: _featherTex, fur: _furTex };
}

function createMembraneWingGeo(span: number, chord: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(span * 0.48, chord * 0.28);
  s.lineTo(span, chord * 0.08);
  s.quadraticCurveTo(span * 0.72, -chord * 0.65, span * 0.42, -chord * 0.45);
  s.quadraticCurveTo(span * 0.18, -chord * 0.62, 0, -chord * 0.35);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 5 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createSailGeo(length: number, height: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-length * 0.5, 0);
  s.quadraticCurveTo(-length * 0.35, height * 0.95, 0, height);
  s.quadraticCurveTo(length * 0.38, height * 0.92, length * 0.5, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -0.07);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Builds an articulated multi-part procedural 3D dinosaur/creature rig for any of the 15 Fjordur species.
 * Forward direction is +Z in local coordinates, bottom-center grounded at y = 0.
 */
export function buildDinoRig(species: DinoSpeciesId, tintVariant = 0): DinoRig {
  const tex = getSharedDinoTextures();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const headGroup = new THREE.Group();
  const jawGroup = new THREE.Group();
  const riderAnchor = new THREE.Object3D();
  const legs: THREE.Group[] = [];
  const wings: THREE.Group[] = [];
  const tailSegments: THREE.Group[] = [];
  const crestPlumes: THREE.Object3D[] = [];
  const cloakMaterials: THREE.MeshStandardMaterial[] = [];
  const baseOpacities: number[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const mat = (params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial(params);
    disposableMats.push(m);
    cloakMaterials.push(m);
    baseOpacities.push(params.opacity ?? 1);
    return m;
  };

  root.add(bodyPivot);

  const eyeMat = mat({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 1.1, roughness: 0.15 });
  const clawMat = mat({ color: '#1c1917', roughness: 0.35, metalness: 0.25 });
  const toothMat = mat({ color: '#f8fafc', roughness: 0.28, metalness: 0.08 });

  const addEyes = (parent: THREE.Object3D, xOff: number, yOff: number, zOff: number, r = 0.1, customMat?: THREE.MeshStandardMaterial) => {
    const em = customMat ?? eyeMat;
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(geo(new THREE.SphereGeometry(r, 7, 6)), em);
      eye.position.set(s * xOff, yOff, zOff);
      parent.add(eye);
    }
  };

  const addTailChain = (
    parent: THREE.Object3D,
    startY: number,
    startZ: number,
    segCount: number,
    baseRadius: number,
    segLen: number,
    m: THREE.Material,
    flukeMat?: THREE.Material
  ) => {
    let curParent = parent;
    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? startY : 0, i === 0 ? startZ : -segLen * 0.92);
      const r0 = baseRadius * (1 - i / (segCount + 0.4));
      const r1 = baseRadius * (1 - (i + 0.9) / (segCount + 0.4));
      const mesh = new THREE.Mesh(geo(new THREE.CylinderGeometry(Math.max(0.05, r1), Math.max(0.08, r0), segLen, 7)), m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.z = -segLen * 0.48;
      mesh.castShadow = true;
      seg.add(mesh);

      if (flukeMat && i === segCount - 1) {
        const fluke = new THREE.Mesh(geo(new THREE.BoxGeometry(0.14, baseRadius * 2.1, segLen * 1.15)), flukeMat);
        fluke.position.z = -segLen * 0.72;
        seg.add(fluke);
      }
      curParent.add(seg);
      tailSegments.push(seg);
      curParent = seg;
    }
  };

  const addLeg = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    radius: number,
    length: number,
    m: THREE.Material,
    clawScale = 1
  ) => {
    const leg = new THREE.Group();
    leg.position.set(x, y, z);
    const upper = new THREE.Mesh(geo(new THREE.CapsuleGeometry(radius, length * 0.45, 5, 8)), m);
    upper.position.y = -length * 0.28;
    upper.castShadow = true;
    const lower = new THREE.Mesh(geo(new THREE.CylinderGeometry(radius * 0.75, radius * 0.58, length * 0.5, 7)), m);
    lower.position.set(0, -length * 0.72, radius * 0.15);
    const foot = new THREE.Mesh(geo(new THREE.BoxGeometry(radius * 1.75, radius * 0.65, radius * 2.35)), m);
    foot.position.set(0, -length * 0.96, radius * 0.45);
    leg.add(upper, lower, foot);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(geo(new THREE.ConeGeometry(0.07 * clawScale, 0.34 * clawScale, 5)), clawMat);
      claw.rotation.x = Math.PI * 0.45;
      claw.position.set(c * radius * 0.48, -length * 0.98, radius * 1.5);
      leg.add(claw);
    }
    parent.add(leg);
    legs.push(leg);
    return leg;
  };

  let breathOrigin: THREE.Object3D | undefined;

  switch (species) {
    case 'trex':
    case 'spinosaurus': {
      const isSpino = species === 'spinosaurus';
      const bodyHex = isSpino
        ? tintVariant % 2 === 0 ? '#2b5548' : '#3a4b5e'
        : tintVariant % 2 === 0 ? '#5a3b2a' : '#4a4e36';
      const bellyHex = isSpino ? '#9fb3a8' : '#a38d6d';
      const primary = mat({ color: bodyHex, map: tex.scale, roughness: 0.78, metalness: 0.05 });
      const belly = mat({ color: bellyHex, roughness: 0.88 });
      const sailMat = mat({ color: '#c2410c', emissive: '#7c2d12', emissiveIntensity: 0.18, roughness: 0.62 });

      bodyPivot.position.y = 3.65;
      const torso = new THREE.Mesh(geo(new THREE.CapsuleGeometry(1.38, 3.2, 6, 10)), primary);
      torso.rotation.x = Math.PI / 2 - 0.14;
      torso.scale.set(0.92, 1.0, 1.12);
      torso.castShadow = true;
      const chest = new THREE.Mesh(geo(new THREE.SphereGeometry(1.25, 10, 8)), belly);
      chest.position.set(0, -0.35, 1.1);
      chest.scale.set(0.85, 0.8, 1.25);
      bodyPivot.add(torso, chest);

      // Spinosaurus Iconic Giant Dorsal Sail!
      if (isSpino) {
        const sail = new THREE.Mesh(geo(createSailGeo(4.8, 2.55)), sailMat);
        sail.position.set(0, 1.05, -0.2);
        sail.castShadow = true;
        bodyPivot.add(sail);
      }

      // Massive Neck, Skull & Hinged Jaw
      headGroup.position.set(0, 1.15, 2.55);
      const neck = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.75, 1.08, 2.1, 8)), primary);
      neck.rotation.x = 0.68;
      neck.position.set(0, -0.25, -0.45);
      const skull = new THREE.Mesh(
        geo(new THREE.BoxGeometry(isSpino ? 0.92 : 1.32, isSpino ? 0.78 : 1.15, isSpino ? 2.85 : 2.15)),
        primary
      );
      skull.position.set(0, 0.35, isSpino ? 1.05 : 0.75);
      skull.castShadow = true;
      jawGroup.position.set(0, -0.1, 0.25);
      const jaw = new THREE.Mesh(
        geo(new THREE.BoxGeometry(isSpino ? 0.76 : 1.08, 0.42, isSpino ? 2.45 : 1.75)),
        belly
      );
      jaw.position.set(0, -0.12, isSpino ? 0.95 : 0.62);
      jawGroup.add(jaw);
      // Row of white fangs
      for (let t = 0; t < 4; t++) {
        for (const s of [-1, 1]) {
          const tooth = new THREE.Mesh(geo(new THREE.ConeGeometry(0.08, 0.28, 4)), toothMat);
          tooth.rotation.x = Math.PI;
          tooth.position.set(s * (isSpino ? 0.34 : 0.5), -0.22, 0.4 + t * 0.42);
          skull.add(tooth);
        }
      }
      addEyes(headGroup, isSpino ? 0.44 : 0.62, 0.65, 0.35, 0.14);
      headGroup.add(neck, skull, jawGroup);
      bodyPivot.add(headGroup);

      // Powerful hind legs + arms
      addLeg(bodyPivot, -1.25, -0.25, -0.35, 0.56, 3.45, primary, 1.8);
      addLeg(bodyPivot, 1.25, -0.25, -0.35, 0.56, 3.45, primary, 1.8);
      // Forearms (longer clawed arms on Spino, classic tiny arms on T-Rex)
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(
          geo(new THREE.CylinderGeometry(0.18, 0.14, isSpino ? 1.55 : 0.85, 6)),
          primary
        );
        arm.position.set(s * 0.95, -0.55, 1.65);
        arm.rotation.x = 0.75;
        bodyPivot.add(arm);
      }
      addTailChain(bodyPivot, 0.15, -2.1, 4, 0.95, 1.85, primary, isSpino ? sailMat : undefined);
      riderAnchor.position.set(0, isSpino ? 2.45 : 1.58, 0.35);
      bodyPivot.add(riderAnchor);
      break;
    }

    case 'triceratops':
    case 'stegosaurus': {
      const isTrike = species === 'triceratops';
      const primary = mat({
        color: isTrike ? (tintVariant % 2 === 0 ? '#6b5344' : '#576048') : (tintVariant % 2 === 0 ? '#4f6d4a' : '#6e5c3e'),
        map: tex.scale,
        roughness: 0.86,
      });
      const plateMat = mat({ color: isTrike ? '#9a6b48' : '#b45309', roughness: 0.55, metalness: 0.12 });
      const hornMat = mat({ color: '#ede4d3', roughness: 0.32, metalness: 0.08 });

      bodyPivot.position.y = 2.05;
      const torso = new THREE.Mesh(geo(new THREE.CapsuleGeometry(1.22, 2.75, 6, 10)), primary);
      torso.rotation.x = Math.PI / 2;
      torso.scale.set(1.05, 1.0, 1.08);
      torso.castShadow = true;
      bodyPivot.add(torso);

      headGroup.position.set(0, isTrike ? 0.25 : 0.05, 2.25);
      if (isTrike) {
        const skull = new THREE.Mesh(geo(new THREE.BoxGeometry(1.2, 0.95, 1.65)), primary);
        skull.position.set(0, 0, 0.55);
        // Armored Triceratops Bony Frill + 3 Horns!
        const frill = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.55, 1.25, 0.24, 12, 1, false, -Math.PI * 0.5, Math.PI)), plateMat);
        frill.rotation.x = Math.PI * 0.32;
        frill.position.set(0, 0.72, -0.15);
        const noseHorn = new THREE.Mesh(geo(new THREE.ConeGeometry(0.14, 0.65, 6)), hornMat);
        noseHorn.rotation.x = Math.PI * 0.26;
        noseHorn.position.set(0, 0.45, 1.25);
        for (const s of [-1, 1]) {
          const browHorn = new THREE.Mesh(geo(new THREE.ConeGeometry(0.15, 1.48, 7)), hornMat);
          browHorn.rotation.x = Math.PI * 0.36;
          browHorn.rotation.z = s * -0.12;
          browHorn.position.set(s * 0.48, 0.58, 0.98);
          headGroup.add(browHorn);
        }
        headGroup.add(skull, frill, noseHorn);
        addEyes(headGroup, 0.58, 0.2, 0.38, 0.11);
      } else {
        // Stegosaurus small beak head + double row of diamond dorsal plates!
        const neck = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.38, 0.62, 1.45, 7)), primary);
        neck.rotation.x = Math.PI * 0.42;
        neck.position.set(0, 0, 0.35);
        const head = new THREE.Mesh(geo(new THREE.BoxGeometry(0.56, 0.5, 0.95)), primary);
        head.position.set(0, 0.1, 1.15);
        headGroup.add(neck, head);
        addEyes(headGroup, 0.28, 0.16, 1.15, 0.08);

        // Iconic Stegosaurus alternating diamond dorsal plates
        const plateGeo = geo(new THREE.OctahedronGeometry(0.72, 0));
        for (let p = 0; p < 6; p++) {
          const plate = new THREE.Mesh(plateGeo, plateMat);
          plate.scale.set(0.16, 1.15 + Math.sin((p / 5) * Math.PI) * 0.55, 0.85);
          plate.position.set((p % 2 === 0 ? -1 : 1) * 0.24, 1.55, 1.4 - p * 0.65);
          plate.castShadow = true;
          bodyPivot.add(plate);
        }
      }
      bodyPivot.add(headGroup);

      // 4 stout quadrupedal legs
      addLeg(bodyPivot, -1.08, -0.2, 1.35, 0.4, 1.9, primary, 1.1);
      addLeg(bodyPivot, 1.08, -0.2, 1.35, 0.4, 1.9, primary, 1.1);
      addLeg(bodyPivot, -1.12, -0.15, -1.25, 0.44, 1.95, primary, 1.1);
      addLeg(bodyPivot, 1.12, -0.15, -1.25, 0.44, 1.95, primary, 1.1);

      addTailChain(bodyPivot, 0.05, -1.95, 3, 0.68, 1.35, primary);
      if (!isTrike && tailSegments.length >= 3) {
        // Stegosaurus 4 Thagomizer tail spikes!
        const tipSeg = tailSegments[tailSegments.length - 1];
        for (const s of [-1, 1]) {
          for (const off of [-0.35, -0.85]) {
            const spike = new THREE.Mesh(geo(new THREE.ConeGeometry(0.1, 0.95, 5)), hornMat);
            spike.rotation.z = s * -Math.PI * 0.36;
            spike.position.set(s * 0.42, 0.15, off);
            tipSeg.add(spike);
          }
        }
      }

      riderAnchor.position.set(0, 1.48, 0.15);
      bodyPivot.add(riderAnchor);
      break;
    }

    case 'pteranodon':
    case 'argentavis':
    case 'griffin':
    case 'desmodus': {
      const isPtero = species === 'pteranodon';
      const isArgy = species === 'argentavis';
      const isGriffin = species === 'griffin';
      const isBat = species === 'desmodus';

      const bodyColor = isPtero
        ? '#7c5338'
        : isArgy
        ? '#5c4033'
        : isGriffin
        ? '#c9974c'
        : '#271a24';
      const wingColor = isPtero
        ? '#a16207'
        : isArgy
        ? '#8c6239'
        : isGriffin
        ? '#f1f5f9'
        : '#4c1d2c';
      const accentColor = isGriffin ? '#fef3c7' : isBat ? '#dc2626' : '#f59e0b';

      const bodyMat = mat({
        color: bodyColor,
        map: isPtero || isBat ? tex.scale : tex.feather,
        roughness: isBat ? 0.62 : 0.78,
      });
      const wingMat = mat({
        color: wingColor,
        map: isPtero || isBat ? undefined : tex.feather,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const beakMat = mat({ color: accentColor, roughness: 0.38, metalness: 0.15 });
      const batEyeMat = mat({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.5 });

      bodyPivot.position.y = isGriffin ? 1.68 : 1.45;

      // Torso (Griffin has muscular lion rear + feathered white eagle chest!)
      const torso = new THREE.Mesh(
        geo(new THREE.CapsuleGeometry(isGriffin ? 0.78 : isArgy ? 0.72 : 0.56, isGriffin ? 1.85 : 1.25, 6, 9)),
        bodyMat
      );
      torso.rotation.x = Math.PI / 2;
      torso.castShadow = true;
      bodyPivot.add(torso);

      if (isGriffin) {
        const eagleChest = new THREE.Mesh(geo(new THREE.SphereGeometry(0.86, 10, 8)), wingMat);
        eagleChest.position.set(0, 0.15, 0.82);
        eagleChest.scale.set(0.95, 1.0, 1.15);
        bodyPivot.add(eagleChest);
      }

      // Head & Iconic Silhouette (Pteranodon crest, Eagle beak, Bat radar ears)
      headGroup.position.set(0, 0.42, isGriffin ? 1.55 : 1.15);
      const head = new THREE.Mesh(geo(new THREE.SphereGeometry(isGriffin ? 0.54 : 0.44, 9, 8)), isGriffin ? wingMat : bodyMat);
      headGroup.add(head);

      if (isPtero) {
        const beak = new THREE.Mesh(geo(new THREE.ConeGeometry(0.18, 1.85, 6)), beakMat);
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, -0.04, 1.02);
        const crest = new THREE.Mesh(geo(new THREE.ConeGeometry(0.16, 1.45, 5)), wingMat);
        crest.rotation.x = -Math.PI * 0.44;
        crest.position.set(0, 0.25, -0.78);
        headGroup.add(beak, crest);
      } else if (isBat) {
        const snout = new THREE.Mesh(geo(new THREE.BoxGeometry(0.46, 0.34, 0.65)), bodyMat);
        snout.position.set(0, -0.05, 0.35);
        // Giant Desmodus Vampire Bat Radar Ears + Crimson Fangs!
        for (const s of [-1, 1]) {
          const ear = new THREE.Mesh(geo(new THREE.ConeGeometry(0.24, 0.95, 5)), wingMat);
          ear.position.set(s * 0.34, 0.58, -0.05);
          ear.rotation.z = s * -0.28;
          const fang = new THREE.Mesh(geo(new THREE.ConeGeometry(0.05, 0.26, 4)), toothMat);
          fang.rotation.x = Math.PI;
          fang.position.set(s * 0.15, -0.24, 0.55);
          headGroup.add(ear, fang);
        }
        headGroup.add(snout);
      } else {
        // Argentavis & Griffin hooked eagle beak
        const beak = new THREE.Mesh(geo(new THREE.ConeGeometry(0.24, 0.85, 6)), beakMat);
        beak.rotation.x = Math.PI * 0.58;
        beak.position.set(0, -0.04, 0.62);
        headGroup.add(beak);
      }
      addEyes(headGroup, 0.32, 0.12, 0.28, 0.085, isBat ? batEyeMat : undefined);
      bodyPivot.add(headGroup);

      // Articulated Left & Right Sweeping Wings!
      const wingSpan = isGriffin ? 5.2 : isArgy ? 4.8 : isPtero ? 4.5 : 4.2;
      const wingChord = isGriffin ? 2.35 : isArgy ? 2.2 : isBat ? 2.1 : 1.75;
      const wGeoR = geo(createMembraneWingGeo(wingSpan, wingChord));
      const wGeoL = geo(createMembraneWingGeo(wingSpan, wingChord));
      wGeoL.scale(-1, 1, 1);

      for (const side of [-1, 1]) {
        const wg = new THREE.Group();
        wg.position.set(side * 0.52, 0.32, 0.22);
        const mesh = new THREE.Mesh(side > 0 ? wGeoR : wGeoL, wingMat);
        mesh.castShadow = true;
        // Wing leading bone spar
        const spar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.11, 0.06, wingSpan * 0.95, 6)), bodyMat);
        spar.rotation.z = side * -Math.PI / 2;
        spar.position.set(side * wingSpan * 0.46, 0.06, 0.18);
        wg.add(mesh, spar);
        bodyPivot.add(wg);
        wings.push(wg);
      }

      // Legs / Talons
      if (isGriffin) {
        addLeg(bodyPivot, -0.68, -0.2, 0.72, 0.22, 1.48, wingMat, 1.0);
        addLeg(bodyPivot, 0.68, -0.2, 0.72, 0.22, 1.48, wingMat, 1.0);
        addLeg(bodyPivot, -0.68, -0.2, -0.82, 0.24, 1.48, bodyMat, 1.0);
        addLeg(bodyPivot, 0.68, -0.2, -0.82, 0.24, 1.48, bodyMat, 1.0);
        addTailChain(bodyPivot, 0.1, -1.25, 3, 0.16, 0.75, bodyMat, beakMat);
      } else {
        addLeg(bodyPivot, -0.42, -0.25, -0.15, 0.16, 1.25, beakMat, 0.9);
        addLeg(bodyPivot, 0.42, -0.25, -0.15, 0.16, 1.25, beakMat, 0.9);
        // Tail feathers fan
        const tailFan = new THREE.Group();
        tailFan.position.set(0, 0.08, -0.95);
        const fan = new THREE.Mesh(geo(new THREE.BoxGeometry(isPtero ? 0.35 : 1.55, 0.12, 1.35)), wingMat);
        fan.position.z = -0.65;
        tailFan.add(fan);
        bodyPivot.add(tailFan);
        tailSegments.push(tailFan);
      }

      riderAnchor.position.set(0, isGriffin ? 0.95 : 0.76, 0.08);
      bodyPivot.add(riderAnchor);
      break;
    }

    case 'raptor':
    case 'sabertooth':
    case 'shadowmane': {
      const isRaptor = species === 'raptor';
      const isSaber = species === 'sabertooth';
      const isShadow = species === 'shadowmane';

      const bodyMat = mat({
        color: isRaptor ? '#2f5e4e' : isSaber ? '#c69963' : '#1e1b4b',
        map: isRaptor ? tex.scale : tex.fur,
        roughness: isShadow ? 0.46 : 0.8,
        metalness: isShadow ? 0.22 : 0.04,
      });
      const accentMat = mat({
        color: isRaptor ? '#dc2626' : isSaber ? '#f5efe6' : '#22d3ee',
        emissive: isShadow ? '#06b6d4' : '#000000',
        emissiveIntensity: isShadow ? 0.95 : 0,
        roughness: 0.38,
      });
      const shadowGlowMat = mat({
        color: '#a855f7',
        emissive: '#a855f7',
        emissiveIntensity: 1.15,
        roughness: 0.28,
        side: THREE.DoubleSide,
      });

      bodyPivot.position.y = isRaptor ? 1.52 : 1.38;
      const torso = new THREE.Mesh(
        geo(new THREE.CapsuleGeometry(isRaptor ? 0.48 : 0.62, isRaptor ? 1.45 : 1.75, 6, 9)),
        bodyMat
      );
      torso.rotation.x = Math.PI / 2;
      torso.castShadow = true;
      bodyPivot.add(torso);

      // Head
      headGroup.position.set(0, isRaptor ? 0.68 : 0.35, isRaptor ? 1.25 : 1.45);
      const head = new THREE.Mesh(
        geo(new THREE.BoxGeometry(isRaptor ? 0.46 : 0.74, isRaptor ? 0.46 : 0.64, isRaptor ? 1.08 : 0.92)),
        bodyMat
      );
      head.position.z = 0.28;
      jawGroup.position.set(0, -0.15, 0.15);
      const jaw = new THREE.Mesh(geo(new THREE.BoxGeometry(0.42, 0.18, 0.72)), bodyMat);
      jaw.position.z = 0.25;
      jawGroup.add(jaw);
      headGroup.add(head, jawGroup);

      if (isRaptor) {
        // Feathered head plumes
        for (let f = 0; f < 4; f++) {
          const plume = new THREE.Mesh(geo(new THREE.ConeGeometry(0.08, 0.62, 4)), accentMat);
          plume.rotation.x = -0.85 - f * 0.15;
          plume.position.set(0, 0.32, -0.12 - f * 0.12);
          headGroup.add(plume);
          crestPlumes.push(plume);
        }
      } else if (isSaber) {
        // Thick furry mane + iconic elongated twin Ivory Saber Fangs!
        const mane = new THREE.Mesh(geo(new THREE.SphereGeometry(0.68, 8, 7)), accentMat);
        mane.position.set(0, -0.05, -0.35);
        headGroup.add(mane);
        for (const s of [-1, 1]) {
          const fang = new THREE.Mesh(geo(new THREE.ConeGeometry(0.065, 0.58, 5)), toothMat);
          fang.rotation.x = Math.PI * 0.94;
          fang.position.set(s * 0.22, -0.34, 0.68);
          headGroup.add(fang);
        }
      } else {
        // Shadowmane Bioluminescent Aquatic-Lion Fin Frill Mane & Glowing Dorsal Spines!
        for (let f = 0; f < 8; f++) {
          const a = (f / 8) * Math.PI * 2;
          const fin = new THREE.Mesh(geo(new THREE.ConeGeometry(0.16, 0.85, 4)), f % 2 === 0 ? accentMat : shadowGlowMat);
          fin.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.45, -0.18);
          fin.rotation.z = a - Math.PI / 2;
          fin.rotation.x = -0.35;
          headGroup.add(fin);
          crestPlumes.push(fin);
        }
        for (let d = 0; d < 5; d++) {
          const spine = new THREE.Mesh(geo(new THREE.ConeGeometry(0.11, 0.62, 4)), accentMat);
          spine.rotation.x = -0.5;
          spine.position.set(0, 0.72, 0.7 - d * 0.44);
          bodyPivot.add(spine);
          crestPlumes.push(spine);
        }
      }
      addEyes(headGroup, isRaptor ? 0.24 : 0.32, 0.1, 0.48, 0.08, isShadow ? accentMat : undefined);
      bodyPivot.add(headGroup);

      if (isRaptor) {
        addLeg(bodyPivot, -0.45, -0.15, -0.08, 0.18, 1.38, bodyMat, 1.35);
        addLeg(bodyPivot, 0.45, -0.15, -0.08, 0.18, 1.38, bodyMat, 1.35);
      } else {
        addLeg(bodyPivot, -0.56, -0.15, 0.85, 0.22, 1.24, bodyMat, 1.1);
        addLeg(bodyPivot, 0.56, -0.15, 0.85, 0.22, 1.24, bodyMat, 1.1);
        addLeg(bodyPivot, -0.58, -0.15, -0.82, 0.24, 1.24, bodyMat, 1.1);
        addLeg(bodyPivot, 0.58, -0.15, -0.82, 0.24, 1.24, bodyMat, 1.1);
      }
      addTailChain(bodyPivot, 0.1, -1.15, isSaber ? 2 : 4, isRaptor ? 0.26 : 0.22, isSaber ? 0.55 : 0.92, bodyMat, isShadow ? shadowGlowMat : undefined);
      riderAnchor.position.set(0, 0.76, 0.08);
      bodyPivot.add(riderAnchor);
      break;
    }

    case 'megalodon':
    case 'mosasaurus': {
      const isMega = species === 'megalodon';
      const topMat = mat({
        color: isMega ? '#3b4f63' : '#1b4958',
        map: tex.scale,
        roughness: 0.35,
        metalness: 0.18,
      });
      const bellyMat = mat({ color: '#dbe4ec', roughness: 0.48 });

      bodyPivot.position.y = 0; // Underwater swimmer centered vertically!
      const len = isMega ? 4.4 : 6.4;
      const rad = isMega ? 1.18 : 1.38;

      const body = new THREE.Mesh(geo(new THREE.CapsuleGeometry(rad, len, 8, 12)), topMat);
      body.rotation.x = Math.PI / 2;
      body.scale.set(0.95, 1.0, 0.88);
      const belly = new THREE.Mesh(geo(new THREE.CapsuleGeometry(rad * 0.86, len * 0.92, 6, 10)), bellyMat);
      belly.rotation.x = Math.PI / 2;
      belly.position.y = -rad * 0.22;
      bodyPivot.add(body, belly);

      headGroup.position.set(0, 0.08, len * 0.56);
      const snout = new THREE.Mesh(
        geo(new THREE.ConeGeometry(rad * 0.88, isMega ? 2.1 : 3.2, 8)),
        topMat
      );
      snout.rotation.x = Math.PI / 2;
      snout.position.z = isMega ? 0.85 : 1.35;
      jawGroup.position.set(0, -rad * 0.26, 0.15);
      const jaw = new THREE.Mesh(geo(new THREE.BoxGeometry(rad * 1.15, 0.45, isMega ? 1.65 : 2.55)), bellyMat);
      jaw.position.z = isMega ? 0.75 : 1.18;
      jawGroup.add(jaw);
      headGroup.add(snout, jawGroup);
      addEyes(headGroup, rad * 0.62, 0.18, 0.45, 0.16);
      bodyPivot.add(headGroup);

      if (isMega) {
        // Iconic Towering Megalodon Dorsal Fin + Swept Pectoral Fins
        const dorsal = new THREE.Mesh(geo(new THREE.ConeGeometry(0.75, 2.25, 4)), topMat);
        dorsal.scale.set(0.22, 1, 1.35);
        dorsal.rotation.x = -0.25;
        dorsal.position.set(0, rad * 1.35, 0.2);
        bodyPivot.add(dorsal);
        for (const s of [-1, 1]) {
          const fin = new THREE.Group();
          fin.position.set(s * rad * 0.85, -0.35, 0.85);
          const fMesh = new THREE.Mesh(geo(new THREE.BoxGeometry(2.35, 0.16, 1.35)), topMat);
          fMesh.position.set(s * 1.05, 0, -0.25);
          fMesh.rotation.y = s * -0.35;
          fin.add(fMesh);
          bodyPivot.add(fin);
          legs.push(fin);
        }
      } else {
        // Mosasaurus 4 Colossal Paddle Flippers + Dorsal Crest Ridge
        for (const zOff of [1.85, -1.65]) {
          for (const s of [-1, 1]) {
            const flip = new THREE.Group();
            flip.position.set(s * rad * 0.9, -0.35, zOff);
            const fMesh = new THREE.Mesh(geo(new THREE.BoxGeometry(2.85, 0.18, 1.45)), topMat);
            fMesh.position.set(s * 1.25, 0, -0.22);
            fMesh.rotation.y = s * -0.32;
            flip.add(fMesh);
            bodyPivot.add(flip);
            legs.push(flip);
          }
        }
      }

      addTailChain(bodyPivot, 0, -len * 0.56, 4, rad * 0.72, isMega ? 1.35 : 1.85, topMat, topMat);
      riderAnchor.position.set(0, rad * 1.06, isMega ? 0.65 : 0.9);
      bodyPivot.add(riderAnchor);
      break;
    }

    case 'managarmr': {
      // ARK Extinction/Fjordur Ice-Wyvern/Drake Hybrid with crystalline frost spine & jet boosters!
      const hideMat = mat({ color: '#d8e9f5', map: tex.scale, roughness: 0.44, metalness: 0.18 });
      const darkIceMat = mat({ color: '#1e3a5f', roughness: 0.42, metalness: 0.25 });
      const frostGlowMat = mat({
        color: '#67e8f9',
        emissive: '#06b6d4',
        emissiveIntensity: 1.35,
        roughness: 0.2,
      });

      bodyPivot.position.y = 1.85;
      const torso = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.76, 2.35, 6, 10)), hideMat);
      torso.rotation.x = Math.PI / 2;
      torso.castShadow = true;
      bodyPivot.add(torso);

      // Glowing crystalline dorsal ice spikes along spine
      for (let i = 0; i < 6; i++) {
        const crystal = new THREE.Mesh(geo(new THREE.ConeGeometry(0.14, 0.72, 5)), frostGlowMat);
        crystal.rotation.x = -0.45;
        crystal.position.set(0, 0.88, 0.95 - i * 0.42);
        bodyPivot.add(crystal);
        crestPlumes.push(crystal);
      }

      // Elongated Dragon Head + Swept Ice Horns + Breath Emitter
      headGroup.position.set(0, 0.65, 1.85);
      const neck = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.36, 0.52, 1.25, 7)), hideMat);
      neck.rotation.x = 0.65;
      neck.position.set(0, -0.15, -0.35);
      const skull = new THREE.Mesh(geo(new THREE.BoxGeometry(0.68, 0.56, 1.48)), darkIceMat);
      skull.position.set(0, 0.18, 0.48);
      jawGroup.position.set(0, -0.08, 0.2);
      const jaw = new THREE.Mesh(geo(new THREE.BoxGeometry(0.56, 0.22, 1.2)), hideMat);
      jaw.position.z = 0.48;
      jawGroup.add(jaw);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(geo(new THREE.ConeGeometry(0.11, 1.15, 5)), frostGlowMat);
        horn.rotation.x = -Math.PI * 0.42;
        horn.rotation.z = s * -0.18;
        horn.position.set(s * 0.34, 0.45, -0.12);
        headGroup.add(horn);
      }
      breathOrigin = new THREE.Object3D();
      breathOrigin.position.set(0, 0.05, 1.28);
      headGroup.add(neck, skull, jawGroup, breathOrigin);
      addEyes(headGroup, 0.34, 0.26, 0.55, 0.1, frostGlowMat);
      bodyPivot.add(headGroup);

      // Swept frost jet wing-fins on forearms & hips
      const jetWingGeoR = geo(createMembraneWingGeo(2.85, 1.45));
      const jetWingGeoL = geo(createMembraneWingGeo(2.85, 1.45));
      jetWingGeoL.scale(-1, 1, 1);
      for (const s of [-1, 1]) {
        const wg = new THREE.Group();
        wg.position.set(s * 0.72, 0.22, 0.55);
        const wm = new THREE.Mesh(s > 0 ? jetWingGeoR : jetWingGeoL, frostGlowMat);
        const jetNozzle = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.24, 0.32, 0.75, 8)), darkIceMat);
        jetNozzle.rotation.x = Math.PI / 2;
        jetNozzle.position.set(s * 0.15, -0.18, -0.35);
        wg.add(wm, jetNozzle);
        bodyPivot.add(wg);
        wings.push(wg);
      }

      addLeg(bodyPivot, -0.78, -0.15, 1.05, 0.24, 1.65, darkIceMat, 1.2);
      addLeg(bodyPivot, 0.78, -0.15, 1.05, 0.24, 1.65, darkIceMat, 1.2);
      addLeg(bodyPivot, -0.82, -0.15, -1.05, 0.28, 1.7, hideMat, 1.2);
      addLeg(bodyPivot, 0.82, -0.15, -1.05, 0.28, 1.7, hideMat, 1.2);
      addTailChain(bodyPivot, 0.15, -1.55, 4, 0.42, 1.25, hideMat, frostGlowMat);

      riderAnchor.position.set(0, 0.98, 0.2);
      bodyPivot.add(riderAnchor);
      break;
    }

    case 'rock_drake': {
      // Sleek iridescent Aberration/Fjordur Rock Drake with flaring bioluminescent feathers + camouflage!
      const hideMat = mat({ color: '#1b3844', map: tex.scale, roughness: 0.52, metalness: 0.22 });
      const featherMat = mat({
        color: '#22d3ee',
        emissive: '#0891b2',
        emissiveIntensity: 0.85,
        roughness: 0.34,
        side: THREE.DoubleSide,
      });
      const membraneMat = mat({
        color: '#0e7490',
        emissive: '#22d3ee',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });

      bodyPivot.position.y = 1.48;
      const torso = new THREE.Mesh(geo(new THREE.CapsuleGeometry(0.68, 2.45, 6, 10)), hideMat);
      torso.rotation.x = Math.PI / 2;
      torso.castShadow = true;
      bodyPivot.add(torso);

      headGroup.position.set(0, 0.42, 1.85);
      const skull = new THREE.Mesh(geo(new THREE.BoxGeometry(0.66, 0.52, 1.38)), hideMat);
      skull.position.z = 0.38;
      jawGroup.position.set(0, -0.12, 0.15);
      const jaw = new THREE.Mesh(geo(new THREE.BoxGeometry(0.54, 0.22, 1.1)), hideMat);
      jaw.position.z = 0.36;
      jawGroup.add(jaw);
      // 7 Flaring Feathered Head Crests!
      for (let f = -3; f <= 3; f++) {
        const plume = new THREE.Mesh(geo(new THREE.ConeGeometry(0.11, 1.05, 4)), featherMat);
        plume.position.set(f * 0.12, 0.34, -0.08 - Math.abs(f) * 0.08);
        plume.rotation.x = -0.65;
        plume.rotation.z = f * -0.18;
        headGroup.add(plume);
        crestPlumes.push(plume);
      }
      headGroup.add(skull, jawGroup);
      addEyes(headGroup, 0.34, 0.14, 0.48, 0.09);
      bodyPivot.add(headGroup);

      // Gliding Forearm Patagium Wing-Frills
      const mGeoR = geo(createMembraneWingGeo(2.9, 1.85));
      const mGeoL = geo(createMembraneWingGeo(2.9, 1.85));
      mGeoL.scale(-1, 1, 1);
      for (const s of [-1, 1]) {
        const wg = new THREE.Group();
        wg.position.set(s * 0.65, 0.18, 0.65);
        const wm = new THREE.Mesh(s > 0 ? mGeoR : mGeoL, membraneMat);
        wg.add(wm);
        bodyPivot.add(wg);
        wings.push(wg);
      }

      addLeg(bodyPivot, -0.78, -0.12, 1.02, 0.24, 1.36, hideMat, 1.25);
      addLeg(bodyPivot, 0.78, -0.12, 1.02, 0.24, 1.36, hideMat, 1.25);
      addLeg(bodyPivot, -0.82, -0.12, -1.02, 0.26, 1.38, hideMat, 1.25);
      addLeg(bodyPivot, 0.82, -0.12, -1.02, 0.26, 1.38, hideMat, 1.25);
      addTailChain(bodyPivot, 0.05, -1.55, 4, 0.44, 1.25, hideMat, featherMat);

      riderAnchor.position.set(0, 0.88, 0.18);
      bodyPivot.add(riderAnchor);
      break;
    }
  }

  return {
    root,
    bodyPivot,
    headGroup,
    jawGroup,
    riderAnchor,
    legs,
    wings,
    tailSegments,
    crestPlumes,
    breathOrigin,
    cloakMaterials,
    baseOpacities,
    disposableGeos,
    disposableMats,
  };
}

/**
 * Unified procedural animation driver supporting idle, walk, sprint, swim, fly, dive, glide, climb, attack, roar, flee, and death.
 */
export function animateDinoRig(rig: DinoRig, species: DinoSpeciesId, anim: DinoAnimState, dt: number) {
  // 1. Death collapse animation
  if (anim.isDead) {
    const p = THREE.MathUtils.clamp(anim.deathProgress, 0, 1);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(0, Math.PI * 0.46, p);
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0.55, 5, dt);
    rig.jawGroup.rotation.x = 0.45 * p;
    return;
  }

  const speed = anim.speedRatio;
  const p = anim.phase;
  const isFlyer = species === 'pteranodon' || species === 'argentavis' || species === 'griffin' || species === 'desmodus';
  const isSwimmer = species === 'megalodon' || species === 'mosasaurus';

  // 2. Body breathing, gait bob & banking roll
  const bobAmp = anim.mode === 'GROUND' ? (speed > 0.08 ? (anim.isSprinting ? 0.16 : 0.09) : 0.03) : 0;
  rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, anim.bankRoll, 8, dt);
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
    rig.bodyPivot.rotation.x,
    anim.attackTimer > 0.1 ? -0.22 * anim.attackTimer : anim.roarTimer > 0.1 ? 0.25 * anim.roarTimer : 0,
    10,
    dt
  );

  // Subtle idle breath / walk stride bounce via head & jaw
  const jawOpen = Math.max(anim.attackTimer * 0.72, anim.roarTimer * 0.85, anim.specialTimer * 0.6);
  rig.jawGroup.rotation.x = THREE.MathUtils.damp(rig.jawGroup.rotation.x, jawOpen, 14, dt);
  rig.headGroup.rotation.x = THREE.MathUtils.damp(
    rig.headGroup.rotation.x,
    -anim.roarTimer * 0.42 + anim.attackTimer * 0.32 + Math.sin(p * 0.5) * 0.04,
    10,
    dt
  );

  // 3. Limb stride / flipper stroke animations
  if (isSwimmer) {
    for (let i = 0; i < rig.legs.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      rig.legs[i].rotation.z = side * (0.12 + Math.sin(p * 1.4 + i) * (0.28 + speed * 0.22));
    }
  } else if (rig.legs.length > 0) {
    const strideAmp =
      anim.mode === 'FLYING' || anim.mode === 'GLIDING' || anim.mode === 'DIVING'
        ? 0.05
        : anim.mode === 'CLIMBING'
        ? 0.65 * Math.min(1, speed + 0.15)
        : (0.1 + Math.min(1.1, speed) * (anim.isSprinting || anim.isFleeing ? 0.82 : 0.56));
    for (let i = 0; i < rig.legs.length; i++) {
      const offset = rig.legs.length === 4 ? (i === 0 || i === 3 ? 0 : Math.PI) : i * Math.PI;
      const tuck = anim.mode === 'FLYING' || anim.mode === 'GLIDING' || anim.mode === 'DIVING' ? 0.85 : 0;
      rig.legs[i].rotation.x = tuck + Math.sin(p + offset) * strideAmp;
    }
  }

  // 4. Wing flapping, diving tuck, soaring & Rock Drake / Managarmr feather flare
  if (rig.wings.length === 2) {
    const leftW = rig.wings[0];
    const rightW = rig.wings[1];
    if (isFlyer) {
      let flap = 0;
      let sweep = 0;
      if (anim.mode === 'DIVING') {
        flap = -0.35;
        sweep = -0.52;
      } else if (anim.mode === 'GLIDING') {
        flap = Math.sin(p * 0.65) * 0.08;
        sweep = -0.14;
      } else if (anim.mode === 'FLYING' || anim.mode === 'DASHING') {
        const flapAmp = anim.isSprinting || anim.isFleeing ? 0.72 : 0.52;
        flap = Math.sin(p * 1.65) * flapAmp;
      } else {
        // Folded casually when grounded
        flap = -0.82 + Math.sin(p * 0.5) * 0.05;
        sweep = -0.35;
      }
      leftW.rotation.z = THREE.MathUtils.damp(leftW.rotation.z, -flap, 10, dt);
      rightW.rotation.z = THREE.MathUtils.damp(rightW.rotation.z, flap, 10, dt);
      leftW.rotation.y = THREE.MathUtils.damp(leftW.rotation.y, sweep, 8, dt);
      rightW.rotation.y = THREE.MathUtils.damp(rightW.rotation.y, -sweep, 8, dt);
    } else {
      // Rock Drake & Managarmr wing-frills flare wide during gliding/dashing and tuck cleanly on ground!
      const flare = anim.featherFlare;
      const targetScale = 0.28 + flare * 0.88;
      leftW.scale.set(targetScale, 1, 0.55 + flare * 0.55);
      rightW.scale.set(targetScale, 1, 0.55 + flare * 0.55);
      leftW.rotation.z = THREE.MathUtils.damp(leftW.rotation.z, -0.45 + flare * 0.52, 9, dt);
      rightW.rotation.z = THREE.MathUtils.damp(rightW.rotation.z, 0.45 - flare * 0.52, 9, dt);
    }
  }

  // 5. Crest plumes (Rock Drake head crests / Shadowmane bioluminescent fins / Mana crystals)
  for (let i = 0; i < rig.crestPlumes.length; i++) {
    const s = 0.78 + anim.featherFlare * 0.45 + anim.roarTimer * 0.25;
    rig.crestPlumes[i].scale.setScalar(s);
  }

  // 6. Sinuous Multi-Segment Tail Whip
  const tailFreq = isSwimmer ? 2.1 : anim.isSprinting || anim.isFleeing ? 1.8 : 1.0;
  const tailAmp = isSwimmer ? 0.34 : anim.attackTimer > 0.1 && species === 'stegosaurus' ? 0.85 : 0.14 + speed * 0.12;
  for (let i = 0; i < rig.tailSegments.length; i++) {
    rig.tailSegments[i].rotation.y = Math.sin(p * tailFreq - i * 0.65) * tailAmp;
    rig.tailSegments[i].rotation.x = bobAmp * 0.5;
  }

  // 7. Active Stealth / Camouflage Refractive Transparency (Shadowmane & Rock Drake!)
  if (species === 'shadowmane' || species === 'rock_drake') {
    const cloak = THREE.MathUtils.clamp(anim.cloakAmount, 0, 1);
    for (let i = 0; i < rig.cloakMaterials.length; i++) {
      const m = rig.cloakMaterials[i];
      const baseOp = rig.baseOpacities[i];
      const targetOp = THREE.MathUtils.lerp(baseOp, 0.14, cloak);
      if (Math.abs(m.opacity - targetOp) > 0.01) {
        m.transparent = targetOp < 0.98;
        m.opacity = targetOp;
      }
    }
  }
}

export function disposeDinoRig(rig: DinoRig) {
  for (const g of rig.disposableGeos) g.dispose();
  for (const m of rig.disposableMats) m.dispose();
}
