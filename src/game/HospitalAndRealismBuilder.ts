import * as THREE from 'three';
import { AABBCollider, DistrictId, MapMarker, ShopType } from './types';
import { CharacterRig, createCharacterRig } from './models';
import { createNeonSignTexture } from './textures';

export interface InteriorExtraStation {
  id: string;
  x: number;
  z: number;
  radius: number;
  label: string;
  targetId: string;
}

export interface HospitalAnimatedNpc {
  rig: CharacterRig;
  role: 'surgeon' | 'doctor' | 'nurse' | 'waiting_seated' | 'waiting_standing';
  baseX: number;
  baseZ: number;
  phase: number;
}

/**
 * Builds the expansive Solana General Medical Center exterior campus at (26, 0, 122),
 * cleanly aligned between ROAD_X (0..80) and ROAD_Z (80..160) with zero road overlap,
 * covered ER ambulance canopy, 2 ambulances, rooftop helipad, and landscaped palm plaza.
 */
export function buildHospitalCampusExterior(
  worldGroup: THREE.Group,
  colliders: AABBCollider[],
  markers: MapMarker[],
  addNeonSign: (
    title: string,
    subtitle: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    bgHex: string,
    accentHex: string,
    w?: number,
    h?: number
  ) => void,
  addDoorGlow: (x: number, z: number, colorHex: string) => void
) {
  const campus = new THREE.Group();
  const cx = 26;
  const cz = 124;

  const limestoneMat = new THREE.MeshStandardMaterial({ color: '#ece9e1', roughness: 0.72, metalness: 0.04 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.52, metalness: 0.18 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#6fb3d2',
    roughness: 0.14,
    metalness: 0.72,
  });
  const redCrossMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: 0.7,
    roughness: 0.35,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // 1. Concrete Campus Plaza & Ambulance Driveway Apron (anti-flicker vertical lift)
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(58, 0.12, 48), apronMat);
  plaza.position.set(cx, 0.06, cz - 4);
  plaza.receiveShadow = true;
  campus.add(plaza);

  // 2. Main 5-Story Limestone & Curtain-Glass Medical Tower
  const mainW = 38;
  const mainH = 22;
  const mainD = 24;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), limestoneMat);
  tower.position.set(cx, mainH / 2, cz);
  tower.castShadow = true;
  tower.receiveShadow = true;
  campus.add(tower);

  // Architectural cornice & horizontal floor spandrels (realistic multi-story depth)
  for (let floor = 1; floor <= 4; floor++) {
    const fy = floor * 4.2 + 0.6;
    const band = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.5, 0.55, mainD + 0.5), trimMat);
    band.position.set(cx, fy, cz);
    campus.add(band);

    // Glazed curtain-wall window strips front & back
    const winFront = new THREE.Mesh(new THREE.BoxGeometry(mainW - 3.4, 2.5, 0.25), glassMat);
    winFront.position.set(cx, fy - 1.65, cz - mainD / 2 - 0.06);
    const winBack = winFront.clone();
    winBack.position.z = cz + mainD / 2 + 0.06;
    campus.add(winFront, winBack);
  }

  // East Outpatient & Pharmacy Clinical Wing
  const wingW = 14;
  const wingH = 13;
  const wingD = 18;
  const eastWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, wingH, wingD), limestoneMat);
  eastWing.position.set(cx + mainW / 2 + wingW / 2 - 1, wingH / 2, cz + 1);
  eastWing.castShadow = true;
  eastWing.receiveShadow = true;
  campus.add(eastWing);

  const eastGlass = new THREE.Mesh(new THREE.BoxGeometry(wingW - 2.4, 8.2, 0.25), glassMat);
  eastGlass.position.set(cx + mainW / 2 + wingW / 2 - 1, 6.2, cz + 1 - wingD / 2 - 0.06);
  campus.add(eastGlass);

  // Glowing Architectural Red Cross Medical Emblem on Main Facade
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 0.35), redCrossMat);
  crossV.position.set(cx - 12, 16.5, cz - mainD / 2 - 0.2);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 0.35), redCrossMat);
  crossH.position.set(cx - 12, 16.5, cz - mainD / 2 - 0.2);
  campus.add(crossV, crossH);

  // 3. Covered Emergency Room (ER) Drop-Off Canopy & Automatic Glass Entrance Vestibule
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(22, 0.9, 11.5), trimMat);
  canopyRoof.position.set(cx, 5.1, cz - mainD / 2 - 5.6);
  canopyRoof.castShadow = true;
  campus.add(canopyRoof);

  const redFascia = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.55, 0.35), redCrossMat);
  redFascia.position.set(cx, 5.1, cz - mainD / 2 - 11.4);
  campus.add(redFascia);

  for (const px of [cx - 9.5, cx + 9.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.1, 10), darkMetalMat);
    col.position.set(px, 2.55, cz - mainD / 2 - 10.6);
    campus.add(col);
  }

  // Sliding Glass Entrance Doors
  const vestibule = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.8, 0.4), glassMat);
  vestibule.position.set(cx, 1.9, cz - mainD / 2 - 0.15);
  campus.add(vestibule);

  // 4. Rooftop Helipad ("H")
  const padMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 });
  const padRingMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 });
  const helipad = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.8, 0.35, 24), padMat);
  helipad.position.set(cx, mainH + 0.2, cz);
  const padRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.4, 24), padRingMat);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(cx, mainH + 0.42, cz);
  const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 4.4), padRingMat);
  hLeft.position.set(cx - 1.5, mainH + 0.42, cz);
  const hRight = hLeft.clone();
  hRight.position.x = cx + 1.5;
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.75), padRingMat);
  hBar.position.set(cx, mainH + 0.42, cz);
  campus.add(helipad, padRing, hLeft, hRight, hBar);

  // 5. Two Detailed Parked Ambulances in the ER Bay
  const ambWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.15 });
  const ambRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 });
  const ambBlue = new THREE.MeshStandardMaterial({ color: '#2563eb', emissive: '#3b82f6', emissiveIntensity: 0.8 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 });

  for (const ax of [cx - 16.5, cx + 15.2]) {
    const amb = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.9, 4.1), ambWhite);
    box.position.set(0, 1.45, -0.5);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.45, 1.8), ambWhite);
    cab.position.set(0, 1.15, 2.3);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.32, 4.2), ambRed);
    stripe.position.set(0, 1.25, -0.5);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.35), ambRed);
    barL.position.set(-0.4, 2.52, 1.3);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.35), ambBlue);
    barR.position.set(0.4, 2.52, 1.3);
    amb.add(box, cab, stripe, barL, barR);
    for (const wx of [-1.15, 1.15]) {
      for (const wz of [-1.6, 1.9]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.44, wz);
        amb.add(w);
      }
    }
    amb.position.set(ax, 0.12, cz - mainD / 2 - 6.8);
    amb.rotation.y = Math.PI;
    campus.add(amb);
  }

  worldGroup.add(campus);

  // Signage + Entrance Beacon & Map Marker
  addNeonSign('SOLANA GENERAL MEDICAL CENTER', '24H ER · PHARMACY · SURGERY', cx, 8.6, cz - mainD / 2 - 0.4, 0, '#1e293b', '#f87171', 15.5, 3.0);
  addNeonSign('EMERGENCY', 'TRAUMA & PHARMACY', cx, 5.8, cz - mainD / 2 - 11.55, 0, '#7f1d1d', '#ffffff', 8.5, 1.5);
  addDoorGlow(cx, 102, '#ef4444');

  // Solid building colliders (leaves canopy driveway & entrance walk open!)
  colliders.push(
    {
      id: 'hospital_main_tower',
      minX: cx - mainW / 2,
      maxX: cx + mainW / 2,
      minY: 0,
      maxY: mainH,
      minZ: cz - mainD / 2,
      maxZ: cz + mainD / 2,
    },
    {
      id: 'hospital_east_wing',
      minX: cx + mainW / 2 - 1,
      maxX: cx + mainW / 2 + wingW - 1,
      minY: 0,
      maxY: wingH,
      minZ: cz + 1 - wingD / 2,
      maxZ: cz + 1 + wingD / 2,
    }
  );

  markers.push({
    id: 'm_hospital',
    name: 'Solana General Medical Center',
    district: 'hospital',
    x: cx,
    y: 0,
    z: 102,
    kind: 'hospital',
    interiorId: 'hospital',
    color: '#ef4444',
  });
}

/**
 * Builds the expansive 48m x 38m walkable 5-Wing Hospital Interior:
 * 1) Reception Counter + Triage Nurses
 * 2) Patient Waiting Lounge + 6 Waiting NPCs
 * 3) In-Hospital Pharmacy + Medicine Shelves + Pharmacists
 * 4) Doctors' Examination & Recovery Ward + Beds + Doctors & Nurses
 * 5) Glass-Walled Operating Theatre + Operating Table + Animated Surgeons + ECG Monitor
 */
export function buildGrandHospitalInterior(
  interiorGroup: THREE.Group,
  ox: number,
  oy: number,
  oz: number,
  collidersOut: AABBCollider[],
  animatedNpcsOut: HospitalAnimatedNpc[]
): {
  width: number;
  depth: number;
  spawnPos: THREE.Vector3;
  exitDoorPos: THREE.Vector3;
  counterPos: THREE.Vector3;
  extraStations: InteriorExtraStation[];
} {
  const w = 48;
  const d = 38;
  const h = 6.4;
  const room = new THREE.Group();
  room.position.set(ox, oy, oz);

  // Materials (strict anti-flicker offsets)
  const floorMat = new THREE.MeshStandardMaterial({ color: '#e5e9ee', roughness: 0.42, metalness: 0.08 });
  const lobbyTileMat = new THREE.MeshStandardMaterial({
    color: '#dbe4ed',
    roughness: 0.34,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const surgeryFloorMat = new THREE.MeshStandardMaterial({
    color: '#d1fae5',
    roughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85 });
  const oakMat = new THREE.MeshStandardMaterial({ color: '#8b5e3c', roughness: 0.55 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25, metalness: 0.1 });
  const tealAccentMat = new THREE.MeshStandardMaterial({ color: '#0d9488', roughness: 0.45 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.85 });
  const chairBlueMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.65 });
  const screenMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.55 });
  const ecgMat = new THREE.MeshStandardMaterial({ color: '#022c22', emissive: '#10b981', emissiveIntensity: 0.95 });
  const glassWallMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    roughness: 0.1,
    metalness: 0.25,
    transparent: true,
    opacity: 0.32,
  });

  // Base Shell (Floor, Ceiling, 4 Perimeter Walls)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), floorMat);
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), ceilingMat);
  ceiling.position.y = h;
  const backW = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), wallMat);
  backW.position.set(0, h / 2, -d / 2);
  const frontW = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), wallMat);
  frontW.position.set(0, h / 2, d / 2);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wallMat);
  leftW.position.set(-w / 2, h / 2, 0);
  const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, d), wallMat);
  rightW.position.set(w / 2, h / 2, 0);
  room.add(floor, ceiling, backW, frontW, leftW, rightW);

  // Subtle floor zone carpets / surgical vinyl (lifted 0.035m with polygonOffset — zero flicker!)
  const waitingZone = new THREE.Mesh(new THREE.BoxGeometry(16, 0.04, 13), lobbyTileMat);
  waitingZone.position.set(-14, 0.025, 9.5);
  const surgeryZone = new THREE.Mesh(new THREE.BoxGeometry(17, 0.04, 14), surgeryFloorMat);
  surgeryZone.position.set(14.5, 0.025, -11.5);
  room.add(waitingZone, surgeryZone);

  // Crisp bright clinical ceiling LED panels & point lights across all 5 wings
  const panelMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f8fafc', emissiveIntensity: 1.4 });
  const lightCoords: [number, number][] = [
    [0, 10],
    [0, -4],
    [-14, 9],
    [15, 7],
    [-14, -10],
    [14, -11],
  ];
  for (const [lx, lz] of lightCoords) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.4), panelMat);
    fixture.position.set(lx, h - 0.22, lz);
    room.add(fixture);
  }
  const lLobby = new THREE.PointLight('#f8fafc', 26, 36, 1.25);
  lLobby.position.set(0, h - 0.7, 7);
  const lWard = new THREE.PointLight('#e0f2fe', 22, 32, 1.3);
  lWard.position.set(-14, h - 0.7, -9);
  const lOr = new THREE.PointLight('#ecfeff', 28, 30, 1.2);
  lOr.position.set(14, h - 0.7, -10);
  const lPharm = new THREE.PointLight('#d1fae5', 20, 28, 1.3);
  lPharm.position.set(15, h - 0.7, 7);
  room.add(lLobby, lWard, lOr, lPharm);

  // Double Automatic Glass Exit Doors (South wall z = +18.7)
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 0.25), glassWallMat);
  exitDoor.position.set(0, 1.6, d / 2 - 0.28);
  const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.35, 0.4), chromeMat);
  exitFrame.position.set(0, 3.35, d / 2 - 0.28);
  room.add(exitDoor, exitFrame);

  // Helper to mount crisp interior signage
  const addRoomSign = (title: string, sub: string, x: number, y: number, z: number, rotY: number, bg: string, fg: string, sw = 6.2, sh = 1.2) => {
    const tex = createNeonSignTexture(title, sub, bg, fg);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.3 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    room.add(mesh);
  };

  // ================= WING 1: RECEPTION & CHECK-IN COUNTER (Center z = +3) =================
  const recBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.12, 1.6), oakMat);
  recBase.position.set(0, 0.56, 3.0);
  const recTop = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.12, 1.85), marbleMat);
  recTop.position.set(0, 1.18, 3.0);
  const recStripe = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.16, 0.08), tealAccentMat);
  recStripe.position.set(0, 0.85, 3.82);
  room.add(recBase, recTop, recStripe);

  // Dual Reception Computers
  for (const mx of [-2.4, 2.4]) {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.08), screenMat);
    mon.position.set(mx, 1.56, 2.9);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.14), chromeMat);
    stand.position.set(mx, 1.32, 2.9);
    room.add(mon, stand);
  }
  addRoomSign('RECEPTION & TRIAGE', 'CHECK-IN · ADMISSIONS', 0, 4.1, 2.3, 0, '#0f172a', '#38bdf8', 7.4, 1.35);

  // 2 Triage Nurses behind Reception Counter
  for (const [nx, phase] of [[-1.6, 0.3], [1.8, 2.1]] as const) {
    const nurse = createCharacterRig(
      { jacketColor: '#0d9488', shirtColor: '#f8fafc', pantsColor: '#0f766e', shoeColor: '#f8fafc', hairColor: '#292524', hatColor: '#ffffff' },
      false
    );
    nurse.root.position.set(nx, 0, 1.5);
    room.add(nurse.root);
    animatedNpcsOut.push({ rig: nurse, role: 'nurse', baseX: nx, baseZ: 1.5, phase });
  }

  // ================= WING 2: PATIENT WAITING LOUNGE (South-West x = -14, z = +10) =================
  addRoomSign('WAITING LOUNGE', 'PLEASE TAKE A SEAT', -14, 4.3, 18.4, Math.PI, '#1e293b', '#e2e8f0', 6.4, 1.2);
  // Queue TV Screen on West Wall
  const queueTv = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 2.8), screenMat);
  queueTv.position.set(-w / 2 + 0.32, 3.1, 9.5);
  room.add(queueTv);

  // 3 Rows of Hospital Waiting Benches
  const benchRows = [6.2, 10.2, 14.2];
  for (const bz of benchRows) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 0.65), chairBlueMat);
    seat.position.set(-14.5, 0.48, bz);
    const back = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.62, 0.12), chairBlueMat);
    back.position.set(-14.5, 0.84, bz + 0.3);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.55), chromeMat);
    legL.position.set(-17.4, 0.24, bz);
    const legR = legL.clone();
    legR.position.x = -11.6;
    room.add(seat, back, legL, legR);
  }

  // 6 Waiting NPCs (4 seated on waiting benches + 2 standing near reception/pharmacy)
  const waitingSpecs: { x: number; z: number; rotY: number; j: string; sh: string; p: string; seated: boolean }[] = [
    { x: -16.2, z: 6.1, rotY: Math.PI, j: '#334155', sh: '#e2e8f0', p: '#1e293b', seated: true },
    { x: -13.0, z: 6.1, rotY: Math.PI, j: '#7c2d12', sh: '#fef3c7', p: '#292524', seated: true },
    { x: -15.4, z: 10.1, rotY: Math.PI, j: '#1e40af', sh: '#ffffff', p: '#0f172a', seated: true },
    { x: -12.6, z: 14.1, rotY: Math.PI, j: '#065f46', sh: '#ecfdf5', p: '#1f2937', seated: true },
    { x: -6.8, z: 7.4, rotY: 0.75, j: '#57534e', sh: '#fafaf9', p: '#18181b', seated: false },
    { x: 7.4, z: 8.6, rotY: -0.9, j: '#4c1d95', sh: '#f5f3ff', p: '#18181b', seated: false },
  ];
  waitingSpecs.forEach((ws, idx) => {
    const npc = createCharacterRig(
      { jacketColor: ws.j, shirtColor: ws.sh, pantsColor: ws.p, shoeColor: '#18181b', hairColor: idx % 2 === 0 ? '#1c1917' : '#451a03', hatColor: null },
      false
    );
    npc.root.position.set(ws.x, ws.seated ? -0.18 : 0, ws.z);
    npc.root.rotation.y = ws.rotY;
    if (ws.seated) {
      npc.leftLeg.rotation.x = -1.35;
      npc.rightLeg.rotation.x = -1.35;
    }
    room.add(npc.root);
    animatedNpcsOut.push({
      rig: npc,
      role: ws.seated ? 'waiting_seated' : 'waiting_standing',
      baseX: ws.x,
      baseZ: ws.z,
      phase: idx * 1.15,
    });
  });

  // ================= WING 3: IN-HOSPITAL PHARMACY (East Wing x = +16, z = +7) =================
  const pharmCounter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 9.6), emeraldMat);
  pharmCounter.position.set(16.2, 0.58, 7.2);
  const pharmTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 9.9), marbleMat);
  pharmTop.position.set(16.2, 1.2, 7.2);
  const pharmGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 8.8), glassWallMat);
  pharmGlass.position.set(15.45, 1.68, 7.2);
  room.add(pharmCounter, pharmTop, pharmGlass);
  addRoomSign('HOSPITAL PHARMACY · RX', 'MEDKITS · OVERHEAL · INJECTORS', 16.0, 4.1, 7.2, -Math.PI / 2, '#064e3b', '#34d399', 8.8, 1.4);

  // Stocked Medicine Shelves behind Pharmacy Counter (East wall x = +22.5)
  const shelfMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 });
  const boxColors = ['#ef4444', '#10b981', '#3b82f6', '#f59e0b', '#ffffff'];
  for (let s = 0; s < 3; s++) {
    const sz = 3.6 + s * 3.5;
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 2.9), shelfMat);
    rack.position.set(22.6, 1.6, sz);
    room.add(rack);
    // Colorful medicine packs on shelves
    for (let b = 0; b < 5; b++) {
      const medMat = new THREE.MeshStandardMaterial({ color: boxColors[(s + b) % boxColors.length], roughness: 0.4 });
      const med = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.42), medMat);
      med.position.set(21.95, 0.85 + (b % 3) * 0.72, sz - 0.9 + b * 0.45);
      room.add(med);
    }
  }
  // 2 Licensed Pharmacists behind Pharmacy Counter
  for (const [pz, phase] of [[5.5, 0.8], [9.0, 2.7]] as const) {
    const pharm = createCharacterRig(
      { jacketColor: '#ffffff', shirtColor: '#10b981', pantsColor: '#1e293b', shoeColor: '#09090b', hairColor: '#1c1917', hatColor: null },
      false
    );
    pharm.root.position.set(18.5, 0, pz);
    pharm.root.rotation.y = -Math.PI / 2;
    room.add(pharm.root);
    animatedNpcsOut.push({ rig: pharm, role: 'doctor', baseX: 18.5, baseZ: pz, phase });
  }

  // ================= WING 4: DOCTORS' WARD & EXAMINATION BAYS (North-West x = -14, z = -10) =================
  addRoomSign('DOCTORS & RECOVERY WARD', 'CONSULTATION · EMERGENCY CARE', -14, 4.3, -18.4, 0, '#0c4a6e', '#7dd3fc', 8.8, 1.35);
  const bedFrameMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.35, metalness: 0.65 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.75 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.85, side: THREE.DoubleSide });

  for (let i = 0; i < 3; i++) {
    const bx = -20 + i * 6.2;
    const bz = -14.2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 2.8), bedFrameMat);
    frame.position.set(bx, 0.42, bz);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 2.65), sheetMat);
    mattress.position.set(bx, 0.74, bz);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.16, 1.5), blanketMat);
    blanket.position.set(bx, 0.84, bz + 0.55);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.48), sheetMat);
    pillow.position.set(bx, 0.92, bz - 0.95);
    const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.1, 6), chromeMat);
    ivPole.position.set(bx + 1.15, 1.05, bz - 0.8);
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.16), ecgMat);
    monitor.position.set(bx - 1.1, 1.45, bz - 1.0);
    room.add(frame, mattress, blanket, pillow, ivPole, monitor);

    // Privacy Curtain Divider between beds
    if (i < 2) {
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 2.6), curtainMat);
      curtain.scale.z = 52;
      curtain.position.set(bx + 3.1, 1.85, bz + 0.2);
      const divider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 3.2), curtainMat);
      divider.position.set(bx + 3.1, 1.65, bz + 0.2);
      room.add(divider);
    }
  }

  // 3 Doctors in White Lab Coats + 1 Ward Nurse on Rounds
  const medStaff: { x: number; z: number; rotY: number; isDoc: boolean }[] = [
    { x: -17.5, z: -11.5, rotY: 0.4, isDoc: true },
    { x: -11.8, z: -9.8, rotY: -0.2, isDoc: true },
    { x: -6.6, z: -11.8, rotY: 0.6, isDoc: true },
    { x: -14.8, z: -7.2, rotY: 0.15, isDoc: false },
  ];
  medStaff.forEach((ms, idx) => {
    const rig = createCharacterRig(
      ms.isDoc
        ? { jacketColor: '#ffffff', shirtColor: '#0284c7', pantsColor: '#1e293b', shoeColor: '#18181b', hairColor: '#292524', hatColor: null }
        : { jacketColor: '#0d9488', shirtColor: '#f8fafc', pantsColor: '#0f766e', shoeColor: '#f8fafc', hairColor: '#1c1917', hatColor: '#ffffff' },
      false
    );
    rig.root.position.set(ms.x, 0, ms.z);
    rig.root.rotation.y = ms.rotY;
    room.add(rig.root);
    animatedNpcsOut.push({ rig, role: ms.isDoc ? 'doctor' : 'nurse', baseX: ms.x, baseZ: ms.z, phase: idx * 1.4 });
  });

  // ================= WING 5: GLASS-WALLED OPERATING THEATRE (North-East x = +14, z = -11) =================
  addRoomSign('OPERATING THEATRE 01', 'SURGERY SUITE · EXECUTIVE MAX-HP', 14, 4.3, -4.15, 0, '#0f172a', '#22d3ee', 9.2, 1.35);

  // Glass Observation Wall separating Corridor from Sterile OR (z = -4.5, x = +6..+24)
  const orFrontGlass = new THREE.Mesh(new THREE.BoxGeometry(18, 3.8, 0.14), glassWallMat);
  orFrontGlass.position.set(15, 2.0, -4.5);
  const orLeftGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 14.5), glassWallMat);
  orLeftGlass.position.set(6, 2.0, -11.7);
  const orRailTop = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.25, 0.26), chromeMat);
  orRailTop.position.set(15, 3.95, -4.5);
  const orBaseCurb = new THREE.Mesh(new THREE.BoxGeometry(18.2, 0.85, 0.26), wallMat);
  orBaseCurb.position.set(15, 0.42, -4.5);
  room.add(orFrontGlass, orLeftGlass, orRailTop, orBaseCurb);

  // Central Operating Table + Draped Patient
  const opPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.9, 12), chromeMat);
  opPedestal.position.set(14.5, 0.45, -11.5);
  const opTable = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 2.7), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 }));
  opTable.position.set(14.5, 0.96, -11.5);
  const opDrape = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.34, 2.1), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.72 }));
  opDrape.position.set(14.5, 1.22, -11.35);
  const patientHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), new THREE.MeshStandardMaterial({ color: '#d8a484', roughness: 0.65 }));
  patientHead.position.set(14.5, 1.24, -12.55);
  room.add(opPedestal, opTable, opDrape, patientHead);

  // Articulated Overhead Surgical Lamp Boom
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.9, 8), chromeMat);
  lampStem.position.set(14.5, 4.9, -11.5);
  const lampDish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.15, 0.22, 16),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#e0f2fe', emissiveIntensity: 1.5, roughness: 0.2 })
  );
  lampDish.position.set(14.5, 3.45, -11.5);
  room.add(lampStem, lampDish);

  // Glowing Anesthesia Tower & ECG Vital Monitor inside OR
  const anesthBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.75), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4 }));
  anesthBody.position.set(16.8, 0.82, -12.4);
  const ecgScreen = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.12), ecgMat);
  ecgScreen.position.set(16.8, 1.95, -12.4);
  room.add(anesthBody, ecgScreen);

  // 3 Scrub-Gowned Surgeons Performing Active Operation
  const surgeonPos: [number, number, number][] = [
    [13.3, -11.4, Math.PI / 2],
    [15.7, -11.1, -Math.PI / 2],
    [14.5, -13.2, 0],
  ];
  surgeonPos.forEach(([sx, sz, sRot], idx) => {
    const surg = createCharacterRig(
      { jacketColor: '#0284c7', shirtColor: '#38bdf8', pantsColor: '#0369a1', shoeColor: '#f8fafc', hairColor: '#0284c7', hatColor: '#38bdf8' },
      false
    );
    surg.root.position.set(sx, 0, sz);
    surg.root.rotation.y = sRot;
    room.add(surg.root);
    animatedNpcsOut.push({ rig: surg, role: 'surgeon', baseX: sx, baseZ: sz, phase: idx * 1.9 });
  });

  // Observation Console outside OR for booking Executive Surgery
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.85), chromeMat);
  consoleBase.position.set(11.5, 0.55, -3.5);
  const consoleScr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.1), screenMat);
  consoleScr.position.set(11.5, 1.38, -3.5);
  room.add(consoleBase, consoleScr);

  interiorGroup.add(room);

  // Clean interior colliders (perimeter + reception + pharmacy + OR glass box)
  collidersOut.push(
    { id: 'hosp_n', minX: ox - w / 2, maxX: ox + w / 2, minY: oy, maxY: oy + h, minZ: oz - d / 2 - 1, maxZ: oz - d / 2 + 0.5 },
    { id: 'hosp_s', minX: ox - w / 2, maxX: ox + w / 2, minY: oy, maxY: oy + h, minZ: oz + d / 2 - 0.5, maxZ: oz + d / 2 + 1 },
    { id: 'hosp_w', minX: ox - w / 2 - 1, maxX: ox - w / 2 + 0.5, minY: oy, maxY: oy + h, minZ: oz - d / 2, maxZ: oz + d / 2 },
    { id: 'hosp_e', minX: ox + w / 2 - 0.5, maxX: ox + w / 2 + 1, minY: oy, maxY: oy + h, minZ: oz - d / 2, maxZ: oz + d / 2 },
    { id: 'hosp_reception', minX: ox - 4.7, maxX: ox + 4.7, minY: oy, maxY: oy + 2.2, minZ: oz + 2.1, maxZ: oz + 3.9 },
    { id: 'hosp_pharmacy', minX: ox + 15.3, maxX: ox + 23.5, minY: oy, maxY: oy + 3.2, minZ: oz + 2.2, maxZ: oz + 12.2 },
    { id: 'hosp_or_glass', minX: ox + 5.8, maxX: ox + 24.0, minY: oy, maxY: oy + h, minZ: oz - 19.0, maxZ: oz - 4.2 }
  );

  return {
    width: w,
    depth: d,
    spawnPos: new THREE.Vector3(ox, oy, oz + 15.2),
    exitDoorPos: new THREE.Vector3(ox, oy, oz + 17.6),
    counterPos: new THREE.Vector3(ox, oy, oz + 5.2),
    extraStations: [
      {
        id: 'hosp_pharmacy_station',
        x: ox + 13.8,
        z: oz + 7.2,
        radius: 3.8,
        label: 'Open Hospital Pharmacy (Medkits, Overheal & Boosters)',
        targetId: 'pharmacy|Solana General Hospital Pharmacy',
      },
      {
        id: 'hosp_doctor_station',
        x: ox - 11.5,
        z: oz - 8.5,
        radius: 4.5,
        label: 'Doctor Consultation & Full Recovery ($180)',
        targetId: 'hospital_doctor',
      },
      {
        id: 'hosp_surgery_station',
        x: ox + 11.5,
        z: oz - 2.6,
        radius: 3.6,
        label: 'Executive Surgery: +25 Permanent Max Health ($2,500)',
        targetId: 'hospital_surgery',
      },
    ],
  };
}

/**
 * Builds realistic detached residential houses (pitched shingled roofs, porches, garages, lawns,
 * framed windows, driveways) and realistic glazed street-level shops (striped awnings, window
 * showcases, real spendable shops) strictly aligned to the expanded outer road grid.
 */
export function buildRealisticNeighborhoodsAndShops(
  worldGroup: THREE.Group,
  colliders: AABBCollider[],
  markers: MapMarker[],
  addNeonSign: (
    title: string,
    subtitle: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    bgHex: string,
    accentHex: string,
    w?: number,
    h?: number
  ) => void,
  addDoorGlow: (x: number, z: number, colorHex: string) => void
) {
  const group = new THREE.Group();

  const roofTerracotta = new THREE.MeshStandardMaterial({ color: '#9a432d', roughness: 0.78 });
  const roofSlate = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.76 });
  const trimWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
  const windowGlass = new THREE.MeshStandardMaterial({ color: '#5b8fa8', roughness: 0.16, metalness: 0.65 });
  const garageDoorMat = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.6, metalness: 0.15 });
  const drivewayMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const lawnMat = new THREE.MeshStandardMaterial({
    color: '#4d7c3f',
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.65 });

  // 1. REALISTIC SUBURBAN RESIDENTIAL HOMES & COASTAL VILLAS (Expanded North & West Neighborhoods)
  const houses: { x: number; z: number; yaw: number; wallHex: string; slate?: boolean; twoStory?: boolean }[] = [
    // West Palm Estates (aligned cleanly west of ROAD_X = -240)
    { x: -272, z: -200, yaw: Math.PI / 2, wallHex: '#f1eadc', twoStory: true },
    { x: -272, z: -158, yaw: Math.PI / 2, wallHex: '#e6dfd5', slate: true },
    { x: -272, z: -116, yaw: Math.PI / 2, wallHex: '#ede7de', twoStory: true },
    { x: -272, z: -42, yaw: Math.PI / 2, wallHex: '#e2e8f0', slate: true },
    { x: -272, z: 2, yaw: Math.PI / 2, wallHex: '#f5ece0', twoStory: true },
    { x: -272, z: 44, yaw: Math.PI / 2, wallHex: '#e5e0d8' },
    // North Ridge Suburbs (aligned cleanly north of ROAD_Z = -240)
    { x: -200, z: -274, yaw: 0, wallHex: '#f3ede2', twoStory: true },
    { x: -152, z: -274, yaw: 0, wallHex: '#e3e8ee', slate: true },
    { x: -104, z: -274, yaw: 0, wallHex: '#efe7dc', twoStory: true },
    { x: -42, z: -274, yaw: 0, wallHex: '#e8e2d6' },
    { x: 18, z: -274, yaw: 0, wallHex: '#f1ebe0', twoStory: true, slate: true },
    { x: 66, z: -274, yaw: 0, wallHex: '#e9e4dc' },
  ];

  houses.forEach((h, i) => {
    const house = new THREE.Group();
    const w = h.twoStory ? 16 : 14;
    const d = 12;
    const storiesH = h.twoStory ? 7.6 : 4.4;
    const wallMat = new THREE.MeshStandardMaterial({ color: h.wallHex, roughness: 0.78 });

    // Manicured Lawn & Concrete Driveway
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(w + 8, 0.08, d + 10), lawnMat);
    lawn.position.set(0, 0.04, 1.5);
    const drive = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.1, 8.5), drivewayMat);
    drive.position.set(w / 2 - 2.6, 0.06, d / 2 + 3.2);
    house.add(lawn, drive);

    // Main House Volume + Foundation Plinth
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, storiesH, d), wallMat);
    body.position.set(0, storiesH / 2 + 0.2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Pitched Roof (Four-sided pyramid/hip roof with overhang)
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.76, h.twoStory ? 3.4 : 2.8, 4),
      h.slate ? roofSlate : roofTerracotta
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, storiesH + (h.twoStory ? 1.85 : 1.55), 0);
    roof.castShadow = true;
    house.add(roof);

    // Front Porch Roof & Support Columns
    const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 2.8), trimWhite);
    porchFloor.position.set(-2.2, 0.16, d / 2 + 1.3);
    const porchCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.25, 3.0), h.slate ? roofSlate : roofTerracotta);
    porchCanopy.position.set(-2.2, 3.3, d / 2 + 1.4);
    house.add(porchFloor, porchCanopy);
    for (const px of [-5.2, 0.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.1, 0.24), trimWhite);
      post.position.set(px, 1.75, d / 2 + 2.55);
      house.add(post);
    }

    // Front Door + Garage Door + Framed Windows
    const fDoor = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.45, 0.16), woodDoorMat);
    fDoor.position.set(-2.2, 1.48, d / 2 + 0.04);
    const gDoor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 0.16), garageDoorMat);
    gDoor.position.set(w / 2 - 2.6, 1.5, d / 2 + 0.04);
    house.add(fDoor, gDoor);

    const winPositions: [number, number][] = h.twoStory
      ? [[-4.8, 2.0], [-4.8, 5.5], [-0.4, 5.5], [4.2, 5.5]]
      : [[-4.8, 2.0], [0.4, 2.0]];
    for (const [wx, wy] of winPositions) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.6, 0.16), trimWhite);
      frame.position.set(wx, wy, d / 2 + 0.04);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.25, 0.2), windowGlass);
      pane.position.set(wx, wy, d / 2 + 0.06);
      house.add(frame, pane);
    }

    house.position.set(h.x, 0, h.z);
    house.rotation.y = h.yaw;
    group.add(house);

    const halfX = h.yaw === 0 ? w / 2 : d / 2;
    const halfZ = h.yaw === 0 ? d / 2 : w / 2;
    colliders.push({
      id: `real_house_${i}`,
      minX: h.x - halfX,
      maxX: h.x + halfX,
      minY: 0,
      maxY: storiesH + 3,
      minZ: h.z - halfZ,
      maxZ: h.z + halfZ,
    });
  });

  // 2. REALISTIC GLAZED STREET-LEVEL SHOPS (Spendable Real-World Commerce Strip!)
  const realShops: {
    id: string;
    name: string;
    sub: string;
    x: number;
    z: number;
    yaw: number;
    wallHex: string;
    awningHex: string;
    shopType: ShopType;
    district: DistrictId;
  }[] = [
    {
      id: 'shop_palm_pharmacy',
      name: 'Palm Coast Pharmacy',
      sub: '24H RX · MEDKITS · SERUMS',
      x: -44,
      z: 36,
      yaw: 0,
      wallHex: '#edf2f4',
      awningHex: '#059669',
      shopType: 'pharmacy',
      district: 'downtown',
    },
    {
      id: 'shop_vice_menswear',
      name: 'Vice Luxury Menswear',
      sub: 'SUITS · DESIGNER APPAREL',
      x: -120,
      z: 36,
      yaw: 0,
      wallHex: '#f5ebe0',
      awningHex: '#9f1239',
      shopType: 'clothing',
      district: 'downtown',
    },
    {
      id: 'shop_bayshore_bakery',
      name: 'Bayshore Café & Bakery',
      sub: 'FRESH ESPRESSO · PASTRIES',
      x: 42,
      z: 36,
      yaw: 0,
      wallHex: '#f6ead7',
      awningHex: '#b45309',
      shopType: 'coffee',
      district: 'bistro_row',
    },
    {
      id: 'shop_horizon_tech',
      name: 'Horizon Tech & Audio',
      sub: 'GADGETS · PRO GEAR',
      x: 118,
      z: -42,
      yaw: 0,
      wallHex: '#e2e8f0',
      awningHex: '#0369a1',
      shopType: 'electronics',
      district: 'bistro_row',
    },
    {
      id: 'shop_solana_watches',
      name: 'Solana Watch & Diamond',
      sub: 'TIMEPIECES · 24K CHAINS',
      x: -44,
      z: -42,
      yaw: 0,
      wallHex: '#27272a',
      awningHex: '#ca8a04',
      shopType: 'jewelry',
      district: 'downtown',
    },
    {
      id: 'shop_coastal_realty',
      name: 'Coastal Estates Realty',
      sub: 'BUY HOUSES & VILLAS',
      x: -202,
      z: -42,
      yaw: 0,
      wallHex: '#f1f5f9',
      awningHex: '#0f766e',
      shopType: 'realty',
      district: 'residential',
    },
  ];

  const shopGlassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.55,
  });
  const warmInteriorGlow = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 0.25,
    roughness: 0.8,
  });

  for (const s of realShops) {
    const shop = new THREE.Group();
    const sw = 16;
    const sh = 6.8;
    const sd = 12;
    const wallM = new THREE.MeshStandardMaterial({ color: s.wallHex, roughness: 0.72 });
    const awningM = new THREE.MeshStandardMaterial({ color: s.awningHex, roughness: 0.6 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), wallM);
    body.position.set(0, sh / 2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    shop.add(body);

    // Cornice Roof Parapet
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.5, 0.55, sd + 0.5), trimWhite);
    parapet.position.set(0, sh + 0.25, 0);
    shop.add(parapet);

    // Recessed Lit Storefront Display Window + Fabric Awning (facing -Z toward street!)
    const displayBack = new THREE.Mesh(new THREE.BoxGeometry(sw - 2.6, 3.2, 0.14), warmInteriorGlow);
    displayBack.position.set(0, 2.0, -sd / 2 + 0.08);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(sw - 2.4, 3.3, 0.12), shopGlassMat);
    frontGlass.position.set(0, 2.0, -sd / 2 - 0.08);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(sw - 1.2, 0.22, 2.2), awningM);
    awning.position.set(0, 4.0, -sd / 2 - 1.0);
    awning.rotation.x = 0.24;
    shop.add(displayBack, frontGlass, awning);

    shop.position.set(s.x, 0, s.z);
    shop.rotation.y = s.yaw;
    group.add(shop);

    addNeonSign(s.name.toUpperCase(), s.sub, s.x, 5.4, s.z - sd / 2 - 0.15, 0, '#18181b', '#fbbf24', 11.5, 1.75);
    addDoorGlow(s.x, s.z - sd / 2 - 2.2, '#f59e0b');

    colliders.push({
      id: s.id,
      minX: s.x - sw / 2,
      maxX: s.x + sw / 2,
      minY: 0,
      maxY: sh,
      minZ: s.z - sd / 2,
      maxZ: s.z + sd / 2,
    });

    markers.push({
      id: `m_${s.id}`,
      name: s.name,
      district: s.district,
      x: s.x,
      y: 0,
      z: s.z - sd / 2 - 2.2,
      kind: s.shopType === 'pharmacy' ? 'hospital' : s.shopType === 'clothing' ? 'clothing' : 'restaurant',
      shopType: s.shopType,
      color: s.awningHex,
      robbable: s.shopType === 'clothing' || s.shopType === 'jewelry' || s.shopType === 'electronics',
    });
  }

  worldGroup.add(group);
}
