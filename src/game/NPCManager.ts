import * as THREE from 'three';
import { CharacterRig, animateCharacterRig, createCharacterRig, setRigWeaponVisual } from './models';
import { NPCCategory, NPCDialogueState, WeaponId } from './types';
import { BenchSpot, ROAD_X, ROAD_Z, WATER_LEVEL, WorldManager } from './WorldManager';

export interface NPCEntity {
  id: string;
  name: string;
  category: NPCCategory;
  personality: string;
  greeting: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  speed: number;
  health: number;
  maxHealth: number;
  stunnedTimer: number;
  state: 'walk' | 'idle' | 'sit' | 'chat' | 'flee' | 'hostile' | 'crew_follow' | 'crew_hold' | 'crew_combat' | 'witness_film';
  stateTimer: number;
  animPhase: number;
  isMissionHostile: boolean;
  isCrewTeammate: boolean;
  crewSlotIndex: number;
  crewWeapon: WeaponId;
  fireCooldown: number;
  recoilTimer: number;
  ambientAnim: 'none' | 'phone_selfie' | 'dance' | 'chat_gesture';
  bench?: BenchSpot;
  chatPartnerId?: string;
  bumpTimer?: number;
  bumpVx?: number;
  bumpVz?: number;
  missionGroup?: 'harbor' | 'kerala' | 'avengers' | 'fjordur';
  isDormant?: boolean;
}

const CREW_FORMATION_OFFSETS: { right: number; back: number }[] = [
  { right: -2.4, back: 2.6 },
  { right: 2.4, back: 2.6 },
  { right: -4.2, back: 4.8 },
  { right: 4.2, back: 4.8 },
];

const NPC_ROSTER: {
  name: string;
  category: NPCCategory;
  personality: string;
  greeting: string;
  jacket: string;
  shirt: string;
  pants: string;
  hat: string | null;
  spawnX?: number;
  spawnZ?: number;
  crewWeapon?: WeaponId;
}[] = [
  // Loyal Gangster Crew Teammates (spawned right alongside the player at Oceanfront!)
  {
    name: 'Darius "Big D" Cross',
    category: 'crew',
    personality: 'Ride-or-die crew lieutenant',
    greeting: 'Yo boss, whole squad is locked and loaded. Say the word and we roll deep through Solana Bay.',
    jacket: '#18181b',
    shirt: '#d4a72c',
    pants: '#09090b',
    hat: '#18181b',
    spawnX: 65,
    spawnZ: 19,
    crewWeapon: 'smg',
  },
  {
    name: 'Trey Santana',
    category: 'crew',
    personality: 'Streetwise gangster shooter',
    greeting: 'Got your six, boss. Any rival crew steps out of line and we handle it fast.',
    jacket: '#27272a',
    shirt: '#991b1b',
    pants: '#18181b',
    hat: '#1c1917',
    spawnX: 66,
    spawnZ: 25,
    crewWeapon: 'pistol',
  },
  {
    name: 'Kilo Morales',
    category: 'crew',
    personality: 'Heavy hitter & wheelman',
    greeting: 'No cops on these blocks anymore — city is ours. Just call us on the Duo if you need backup.',
    jacket: '#14532d',
    shirt: '#f8fafc',
    pants: '#18181b',
    hat: '#0f172a',
    spawnX: 61,
    spawnZ: 22,
    crewWeapon: 'rifle',
  },
  {
    name: 'Nyx Delgado',
    category: 'crew',
    personality: 'Sharp-eyed crew enforcer',
    greeting: 'We move when you move, boss. Press Y anytime to switch us between Follow and Hold Guard.',
    jacket: '#0f172a',
    shirt: '#cbd5e1',
    pants: '#09090b',
    hat: null,
    spawnX: 63,
    spawnZ: 27,
    crewWeapon: 'smg',
  },

  // Story & Key Landmark NPCs (Police completely removed!)
  { name: 'Elena Vance', category: 'pedestrian', personality: 'Sharp-eyed coastal fixer', greeting: 'Welcome to Solana Bay. Stay sharp—this city rewards drivers who know the shortcuts.', jacket: '#0f172a', shirt: '#f43f5e', pants: '#18181b', hat: null, spawnX: 82, spawnZ: 22 },
  { name: 'Marcus Chen', category: 'bank_employee', personality: 'Composed financial analyst', greeting: 'Solana National Bank keeps your assets safe from street losses. Deposit early, deposit often.', jacket: '#334155', shirt: '#ffffff', pants: '#1e293b', hat: null, spawnX: 20, spawnZ: -11 },
  { name: 'Chef Mateo', category: 'restaurant_worker', personality: 'Passionate culinary host', greeting: 'Hungry after a long cruise? Step inside Oceanfront Bistro for fresh coastal paella.', jacket: '#f8fafc', shirt: '#18181b', pants: '#27272a', hat: '#ffffff', spawnX: 98, spawnZ: 24 },
  { name: 'Dr. Amara Osei', category: 'hospital_staff', personality: 'Calm trauma specialist', greeting: 'Solana General is open around the clock. Take care out on the Expressway.', jacket: '#f8fafc', shirt: '#06b6d4', pants: '#0e7490', hat: null, spawnX: 22, spawnZ: 100 },
  { name: 'Rico Alvarez', category: 'mechanic', personality: 'Obsessive custom tuner', greeting: 'Bring any ride to Apex Customs—I can repair bodywork, respray metallic paint, and tune the engine.', jacket: '#ea580c', shirt: '#18181b', pants: '#27272a', hat: '#18181b', spawnX: -192, spawnZ: 103 },
  { name: 'Clara Bell', category: 'shopkeeper', personality: 'Stylish boutique curator', greeting: 'Vela Threads just received fresh resort blazers and midnight leather jackets.', jacket: '#7f1d1d', shirt: '#f5f5f4', pants: '#18181b', hat: null, spawnX: -35, spawnZ: -105 },
  { name: 'Devon Brooks', category: 'shopkeeper', personality: 'Exotic auto specialist', greeting: 'Looking at the Hyperion V10? Nothing on the coast catches it on the straightaways.', jacket: '#1e293b', shirt: '#d4a72c', pants: '#27272a', hat: null, spawnX: 28, spawnZ: -108 },
  { name: 'Gina Morales', category: 'shopkeeper', personality: 'Tech gear enthusiast', greeting: 'Circuit Bay stocks scanners and Solana OS handhelds if you need an edge.', jacket: '#334155', shirt: '#f8fafc', pants: '#1e293b', hat: null, spawnX: -34, spawnZ: -180 },
  { name: 'Hector Ruiz', category: 'security', personality: 'Stoic bank guard', greeting: 'Vault security is active. Keep your hands visible inside the Financial District.', jacket: '#18181b', shirt: '#cbd5e1', pants: '#09090b', hat: '#18181b', spawnX: 28, spawnZ: -11 },
  { name: 'Sora Takahashi', category: 'pedestrian', personality: 'Midnight street racer', greeting: 'Club Mirage is where the real drivers meet after sunset. Ready for the circuit?', jacket: '#27272a', shirt: '#e5e7eb', pants: '#18181b', hat: null, spawnX: 100, spawnZ: 116 },
  { name: 'Tariq Hassan', category: 'taxi_driver', personality: 'Chatty veteran cabbie', greeting: 'Airport to Bayside Mall in two minutes flat—if the lights play nice!', jacket: '#a16207', shirt: '#18181b', pants: '#334155', hat: '#18181b', spawnX: -15, spawnZ: 175 },
  { name: 'Brenda Novak', category: 'bus_driver', personality: 'Punctual transit operator', greeting: 'Solana Transit runs every boulevard rain or shine.', jacket: '#1e3a5f', shirt: '#e2e8f0', pants: '#1e293b', hat: '#1e3a5f', spawnX: -70, spawnZ: 12 },
  // Neon Boardwalk & Market Street Locals (cleanly spaced, never crowded!)
  { name: 'Valeria Cruz', category: 'tourist', personality: 'Neon Boardwalk streamer', greeting: 'The sunset lighting on Neon Boardwalk is super crisp! Smile, you are on SolanaGram Live!', jacket: '#ec4899', shirt: '#f8fafc', pants: '#18181b', hat: null, spawnX: 155, spawnZ: 12 },
  { name: 'Marcus Reid', category: 'pedestrian', personality: 'Night market regular', greeting: 'Watch the security cameras on this strip — duck into the back alley if things get hot.', jacket: '#f59e0b', shirt: '#18181b', pants: '#18181b', hat: null, spawnX: 162, spawnZ: 58 },
  // Landmark & India/Kerala Locals!
  { name: 'Arjun Nair', category: 'pedestrian', personality: 'Fort Kochi backwaters skipper', greeting: 'Namaskaram! Welcome to God’s Own Country — Kerala! Try cruising the Alleppey backwaters or heading up to Munnar Tea Hills.', jacket: '#f8fafc', shirt: '#f59e0b', pants: '#f8fafc', hat: null, spawnX: 1196, spawnZ: -54 },
  { name: 'Meera Menon', category: 'shopkeeper', personality: 'Kochi Spice Market merchant', greeting: 'Fresh cardamom, Malabar black pepper, and hot Kerala chai straight from the Chaya Kada!', jacket: '#be123c', shirt: '#fbbf24', pants: '#7c2d12', hat: null, spawnX: 1265, spawnZ: -72 },
  { name: 'Liam Gallagher', category: 'tourist', personality: 'Architecture photographer', greeting: 'Have you seen the 285-meter Burj Khalifa spire and Eiffel Tower right beside Midtown?! Pure cinema!', jacket: '#475569', shirt: '#f8fafc', pants: '#a8a29e', hat: '#e7e5e4', spawnX: 214, spawnZ: -422 },
  { name: 'Chloe Bennett', category: 'tourist', personality: 'World traveler', greeting: 'Eiffel Tower Champ-de-Mars at golden hour feels straight out of Paris!', jacket: '#c27d63', shirt: '#f5f0e6', pants: '#e7e5e4', hat: '#d6c3a5', spawnX: -132, spawnZ: -290 },
  { name: 'Maya Patel', category: 'tourist', personality: 'Foodie traveler', greeting: 'Everyone says Oceanfront Bistro has the best coastal cuisine in Solana Bay.', jacket: '#b45309', shirt: '#f8fafc', pants: '#44403c', hat: null, spawnX: 96, spawnZ: 34 },
  // Venue Hosts
  { name: 'Nico Santos', category: 'shopkeeper', personality: 'Trendsetting barber & tattoo artist', greeting: 'Step inside Solana Cuts & Ink for fresh fades, designer shades, and ink sleeves.', jacket: '#292524', shirt: '#e7e5e4', pants: '#18181b', hat: null, spawnX: 103, spawnZ: -15 },
  { name: 'Kaya Flores', category: 'restaurant_worker', personality: 'Sunny boardwalk barista', greeting: 'Need a stamina jolt? Vice Beach Coffee pours nitro cold brew and mango smoothies.', jacket: '#3f6212', shirt: '#f5f0e6', pants: '#44403c', hat: null, spawnX: 138, spawnZ: 18 },
  { name: 'Julian Vance', category: 'shopkeeper', personality: 'High-end diamond dealer', greeting: 'Aurelia Jewelers outfits Solana Bay’s top players with gold chains and luxury watches.', jacket: '#18181b', shirt: '#d4a72c', pants: '#09090b', hat: null, spawnX: 35, spawnZ: -44 },
  { name: 'Coach Jax', category: 'pedestrian', personality: 'Energetic beach trainer', greeting: 'Hit Iron Coast Gym to permanently upgrade your max health, stamina, and sprint speed!', jacket: '#991b1b', shirt: '#18181b', pants: '#18181b', hat: '#991b1b', spawnX: 160, spawnZ: -82 },
  { name: 'Victoria Sterling', category: 'bank_employee', personality: 'Luxury estate broker', greeting: 'Own Paloma Villas or Azure Penthouse through Solana Realty and collect passive daily income.', jacket: '#1e3a3a', shirt: '#f8fafc', pants: '#1e293b', hat: null, spawnX: -30, spawnZ: 10 },
  // Rival Gang Sentries (for crew firefights & Chapter 4)
  { name: 'Vex Romero', category: 'gang', personality: 'Crimson Tide lookout', greeting: 'This yard belongs to the Crimson Tide. Keep moving unless you want trouble.', jacket: '#7f1d1d', shirt: '#18181b', pants: '#18181b', hat: '#450a0a', spawnX: -162, spawnZ: 184 },
  { name: 'Kade Mercer', category: 'gang', personality: 'Crimson Tide enforcer', greeting: 'Nobody touches our port containers without clearance.', jacket: '#6b1d1d', shirt: '#27272a', pants: '#18181b', hat: null, spawnX: -150, spawnZ: 176 },
  { name: 'Dante Vega', category: 'gang', personality: 'Crimson Tide runner', greeting: 'You lost, tourist? Westside Industrial gets rough after dusk.', jacket: '#8c2323', shirt: '#09090b', pants: '#27272a', hat: '#18181b', spawnX: -168, spawnZ: 172 },
  // Pinecrest Forest, Bayside Pawn & Arcade, Airport & Fort Solana
  { name: 'Ranger Boone', category: 'ranger', personality: 'Pinecrest wilderness warden', greeting: 'Pinecrest Forest trails wind all the way to the canyon bridge. Watch out for cliffside drops!', jacket: '#166534', shirt: '#f5edd6', pants: '#78350f', hat: '#78350f', spawnX: -346, spawnZ: -104 },
  { name: 'Slick Eddie', category: 'shopkeeper', personality: 'Shrewd Bayside fence', greeting: 'Got hot cash or stolen goods? Bayside Pawn buys anything no questions asked.', jacket: '#5c4033', shirt: '#d6d3d1', pants: '#18181b', hat: '#27272a', spawnX: -146, spawnZ: 268 },
  { name: 'Captain Vance', category: 'shopkeeper', personality: 'Veteran coastal bush pilot', greeting: 'Solana Aviation Charter can prep your Skyhawk, Executive Jet, or Coastline Heli on the tarmac.', jacket: '#1e293b', shirt: '#cbd5e1', pants: '#1e293b', hat: '#0f172a', spawnX: -12, spawnZ: 326 },
  { name: 'Pixel Maya', category: 'shopkeeper', personality: 'Retro arcade champion', greeting: 'Grab a cold soda or slice before hitting the Bayside drifts!', jacket: '#374151', shirt: '#d97706', pants: '#18181b', hat: null, spawnX: -195, spawnZ: 268 },
  { name: 'Sgt. Briggs', category: 'military', personality: 'Fort Solana gate sentinel', greeting: 'RESTRICTED AIRBASE! Unauthorized personnel in Fort Solana will be engaged immediately.', jacket: '#3f4a3c', shirt: '#18181b', pants: '#3f4a3c', hat: '#27272a', spawnX: -282, spawnZ: 222 },
  { name: 'Cpl. Hayes', category: 'military', personality: 'Armored motor-pool guard', greeting: 'Keep back from the Rhino-X Tank and Valkyrie flight line!', jacket: '#3f4a3c', shirt: '#18181b', pants: '#3f4a3c', hat: '#27272a', spawnX: -332, spawnZ: 260 },
  { name: 'Spec. Cruz', category: 'military', personality: 'Runway patrol rifleman', greeting: 'Halt! Clearance required on Fort Solana runway!', jacket: '#3f4a3c', shirt: '#18181b', pants: '#3f4a3c', hat: '#27272a', spawnX: -378, spawnZ: 300 },
  { name: 'Lt. Mercer', category: 'military', personality: 'Airbase tactical officer', greeting: 'Sound the sirens — intruder near Hangar 2!', jacket: '#3f4a3c', shirt: '#18181b', pants: '#3f4a3c', hat: '#27272a', spawnX: -365, spawnZ: 225 },
];

const EXTRA_NAMES = [
  'Nadia Kim', 'Owen Foster', 'Zoe Carter', 'Lucas Silva', 'Priya Nair',
  'Ethan Hayes', 'Sofia Rossi', 'Caleb Wright', 'Hannah Park', 'Noah Cruz',
  'Aria Reed', 'Julian Perez', 'Mia Wallace', 'Samir Patel', 'Tessa Ward',
  'Jordan Bell', 'Aiden Cole', 'Ruby Diaz', 'Leo Grant', 'Camila Soto',
];

const SKIN_TONES = ['#f1c7a6', '#dfa986', '#c6865e', '#8d5524', '#e8be9e'];

interface CrowdPedestrian {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  minBound: number;
  maxBound: number;
  phase: number;
}

const CROWD_COUNT = 180;

export class NPCManager {
  public readonly npcs: NPCEntity[] = [];
  public crewMode: 'follow' | 'hold' = 'follow';
  private scene: THREE.Scene;

  // 180 Instanced Non-Blocky Animated Crowd Pedestrians across the Mega-City (4 draw calls total!)
  private crowdGroup = new THREE.Group();
  private crowdPeds: CrowdPedestrian[] = [];
  private crowdHeads!: THREE.InstancedMesh;
  private crowdTorsos!: THREE.InstancedMesh;
  private crowdLegsL!: THREE.InstancedMesh;
  private crowdLegsR!: THREE.InstancedMesh;
  private _dummy = new THREE.Object3D();
  private _cullSphere = new THREE.Sphere(new THREE.Vector3(), 2.2);
  private _crowdLastCamPos = new THREE.Vector3();
  private _crowdVisible = true;
  private crowdHiddenState = new Uint8Array(CROWD_COUNT);
  private _crewFrom = new THREE.Vector3();
  private _crewTo = new THREE.Vector3();

  constructor(scene: THREE.Scene, world: WorldManager) {
    this.scene = scene;
    this.populateCity(world);
    this.buildInstancedCrowd(world);
  }

  private buildInstancedCrowd(world: WorldManager) {
    // Organic rounded sculpted pedestrian primitives (zero boxy blocks!)
    const headGeo = new THREE.SphereGeometry(0.155, 10, 8);
    const torsoGeo = new THREE.CapsuleGeometry(0.19, 0.38, 6, 10);
    const legGeo = new THREE.CapsuleGeometry(0.072, 0.44, 5, 8);

    const headMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0.0 });
    const torsoMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, metalness: 0.02 });
    const legMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0.02 });

    this.crowdHeads = new THREE.InstancedMesh(headGeo, headMat, CROWD_COUNT);
    this.crowdTorsos = new THREE.InstancedMesh(torsoGeo, torsoMat, CROWD_COUNT);
    this.crowdLegsL = new THREE.InstancedMesh(legGeo, legMat, CROWD_COUNT);
    this.crowdLegsR = new THREE.InstancedMesh(legGeo, legMat, CROWD_COUNT);

    for (const im of [this.crowdHeads, this.crowdTorsos, this.crowdLegsL, this.crowdLegsR]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; // Handled per-instance via aggressive frustum + distance culling!
      this.crowdGroup.add(im);
    }

    // Spawn balanced pedestrian zones (Golden Coast Beach decluttered, Kerala & Landmarks lively!)
    const zones: { cx: number; cz: number; rx: number; rz: number; count: number }[] = [
      { cx: 40, cz: 0, rx: 140, rz: 160, count: 34 },        // Downtown & Oceanfront Bistro
      { cx: 176, cz: 0, rx: 18, rz: 190, count: 6 },         // Golden Coast Beach (open & clean!)
      { cx: 0, cz: -720, rx: 320, rz: 360, count: 32 },      // Midtown Spire Skyline
      { cx: 220, cz: -450, rx: 75, rz: 65, count: 14 },      // Burj Khalifa Waterfront Plaza
      { cx: -140, cz: -315, rx: 70, rz: 55, count: 14 },     // Eiffel Tower Champ-de-Mars
      { cx: 1260, cz: -60, rx: 140, rz: 150, count: 24 },    // Kerala — Fort Kochi & Spice Market
      { cx: 660, cz: 260, rx: 210, rz: 240, count: 22 },     // Harborview Glass Towers
      { cx: -880, cz: -340, rx: 260, rz: 260, count: 20 },   // Westgate Business Park
      { cx: -120, cz: 140, rx: 120, rz: 120, count: 14 },    // Westside & Bayside Mall
    ];

    const jacketPalette = [
      '#1e293b', '#334155', '#475569', '#7f1d1d', '#14532d',
      '#1e3a8a', '#7c2d12', '#581c87', '#3f6212', '#0f766e',
      '#a16207', '#be123c', '#0369a1', '#52525b', '#d97706',
    ];
    const pantsPalette = ['#18181b', '#1e293b', '#334155', '#44403c', '#292524', '#172554'];
    const tmpColor = new THREE.Color();

    let idx = 0;
    for (const z of zones) {
      for (let k = 0; k < z.count && idx < CROWD_COUNT; k++) {
        const seed = idx * 137.508;
        const fx = (Math.sin(seed) * 0.5 + 0.5) * 2 - 1;
        const fz = (Math.cos(seed * 1.37) * 0.5 + 0.5) * 2 - 1;
        const axis: 'x' | 'z' = idx % 2 === 0 ? 'z' : 'x';
        const px = z.cx + fx * z.rx;
        const pz = z.cz + fz * z.rz;
        const groundY = world.groundHeightAt(px, pz);

        this.crowdPeds.push({
          x: px,
          y: Math.max(0, groundY),
          z: pz,
          yaw: axis === 'z' ? 0 : Math.PI / 2,
          speed: 1.55 + (idx % 7) * 0.22,
          axis,
          dir: idx % 3 === 0 ? -1 : 1,
          minBound: (axis === 'z' ? pz : px) - 36,
          maxBound: (axis === 'z' ? pz : px) + 36,
          phase: idx * 0.73,
        });

        this.crowdHeads.setColorAt(idx, tmpColor.set(SKIN_TONES[idx % SKIN_TONES.length]));
        this.crowdTorsos.setColorAt(idx, tmpColor.set(jacketPalette[idx % jacketPalette.length]));
        const legCol = tmpColor.set(pantsPalette[idx % pantsPalette.length]);
        this.crowdLegsL.setColorAt(idx, legCol);
        this.crowdLegsR.setColorAt(idx, legCol);
        idx++;
      }
    }

    for (const im of [this.crowdHeads, this.crowdTorsos, this.crowdLegsL, this.crowdLegsR]) {
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.crowdGroup);
  }

  public setCrowdVisible(visible: boolean) {
    this._crowdVisible = visible;
    this.crowdGroup.visible = visible;
  }

  /** Aggressive Frustum + Distance Culling for all detailed NPCs & 180 Instanced Crowd Pedestrians */
  public cullNPCs(frustum: THREE.Frustum, camPos: THREE.Vector3, distScale = 1.0) {
    this._crowdLastCamPos.copy(camPos);
    const scaleSq = distScale * distScale;
    const maxHeroDistSq = 115 * 115 * scaleSq;
    const maxCrewDistSq = 155 * 155;

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.isDormant) {
        npc.rig.root.visible = false;
        continue;
      }
      const dx = npc.x - camPos.x;
      const dz = npc.z - camPos.z;
      const distSq = dx * dx + dz * dz;
      const limitSq = npc.isCrewTeammate ? maxCrewDistSq : maxHeroDistSq;
      if (distSq > limitSq) {
        npc.rig.root.visible = false;
        continue;
      }
      this._cullSphere.center.set(npc.x, npc.y + 1.0, npc.z);
      this._cullSphere.radius = 1.6;
      npc.rig.root.visible = frustum.intersectsSphere(this._cullSphere);
    }

    if (!this._crowdVisible) return;

    const maxCrowdDistSq = 155 * 155 * scaleSq;
    const dummy = this._dummy;
    let anyUpdated = false;
    for (let i = 0; i < this.crowdPeds.length; i++) {
      const p = this.crowdPeds[i];
      const dx = p.x - camPos.x;
      const dz = p.z - camPos.z;
      const distSq = dx * dx + dz * dz;

      let visible = distSq < maxCrowdDistSq;
      if (visible) {
        this._cullSphere.center.set(p.x, p.y + 1.0, p.z);
        this._cullSphere.radius = 1.4;
        visible = frustum.intersectsSphere(this._cullSphere);
      }

      if (!visible) {
        if (this.crowdHiddenState[i] !== 1) {
          dummy.scale.set(0, 0, 0);
          dummy.position.set(0, -120, 0);
          dummy.updateMatrix();
          this.crowdHeads.setMatrixAt(i, dummy.matrix);
          this.crowdTorsos.setMatrixAt(i, dummy.matrix);
          this.crowdLegsL.setMatrixAt(i, dummy.matrix);
          this.crowdLegsR.setMatrixAt(i, dummy.matrix);
          this.crowdHiddenState[i] = 1;
          anyUpdated = true;
        }
        continue;
      }

      this.crowdHiddenState[i] = 0;
      anyUpdated = true;

      const stride = Math.sin(p.phase) * 0.42;
      const bob = Math.abs(Math.sin(p.phase)) * 0.045;
      const sinY = Math.sin(p.yaw);
      const cosY = Math.cos(p.yaw);

      // Head
      dummy.scale.set(1, 1, 1);
      dummy.position.set(p.x, p.y + 1.56 + bob, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.updateMatrix();
      this.crowdHeads.setMatrixAt(i, dummy.matrix);

      // Torso
      dummy.position.set(p.x, p.y + 1.08 + bob, p.z);
      dummy.rotation.set(0.06, p.yaw, 0);
      dummy.updateMatrix();
      this.crowdTorsos.setMatrixAt(i, dummy.matrix);

      // Left Leg
      dummy.position.set(p.x - cosY * 0.11 + sinY * stride * 0.25, p.y + 0.42, p.z + sinY * 0.11 + cosY * stride * 0.25);
      dummy.rotation.set(stride, p.yaw, 0);
      dummy.updateMatrix();
      this.crowdLegsL.setMatrixAt(i, dummy.matrix);

      // Right Leg
      dummy.position.set(p.x + cosY * 0.11 - sinY * stride * 0.25, p.y + 0.42, p.z - sinY * 0.11 - cosY * stride * 0.25);
      dummy.rotation.set(-stride, p.yaw, 0);
      dummy.updateMatrix();
      this.crowdLegsR.setMatrixAt(i, dummy.matrix);
    }

    if (anyUpdated) {
      this.crowdHeads.instanceMatrix.needsUpdate = true;
      this.crowdTorsos.instanceMatrix.needsUpdate = true;
      this.crowdLegsL.instanceMatrix.needsUpdate = true;
      this.crowdLegsR.instanceMatrix.needsUpdate = true;
    }
  }

  private populateCity(world: WorldManager) {
    let crewIdx = 0;

    // 1. Named Roster NPCs (including Gangster Crew Teammates!)
    NPC_ROSTER.forEach((r, idx) => {
      const sx = r.spawnX ?? -60 + (idx % 5) * 35;
      const sz = r.spawnZ ?? -60 + Math.floor(idx / 5) * 35;
      const isCrew = r.category === 'crew';
      this.createNPC({
        id: isCrew ? `crew_member_${crewIdx}` : `npc_roster_${idx}`,
        name: r.name,
        category: r.category,
        personality: r.personality,
        greeting: r.greeting,
        x: sx,
        z: sz,
        jacket: r.jacket,
        shirt: r.shirt,
        pants: r.pants,
        hat: r.hat,
        skin: SKIN_TONES[idx % SKIN_TONES.length],
        isHostile: r.category === 'gang' || r.category === 'military',
        isCrew,
        crewSlotIndex: isCrew ? crewIdx++ : -1,
        crewWeapon: r.crewWeapon ?? 'unarmed',
        missionGroup: r.category === 'gang' ? 'harbor' : undefined,
      });
    });

    // 1B. Multi-Region Campaign Hostile Squads (dormant until their corresponding campaign mission is started!)
    const campaignSquads: {
      group: 'kerala' | 'avengers' | 'fjordur';
      name: string;
      x: number;
      z: number;
      jacket: string;
      shirt: string;
      weapon: WeaponId;
    }[] = [
      { group: 'kerala', name: 'Harbor Raider Captain', x: 1242, z: -72, jacket: '#7c2d12', shirt: '#18181b', weapon: 'smg' },
      { group: 'kerala', name: 'Harbor Raider Gunner', x: 1252, z: -80, jacket: '#991b1b', shirt: '#18181b', weapon: 'pistol' },
      { group: 'kerala', name: 'Harbor Raider Scout', x: 1236, z: -84, jacket: '#451a03', shirt: '#27272a', weapon: 'smg' },
      { group: 'avengers', name: 'Strike Mercenary Leader', x: 412, z: -452, jacket: '#1e293b', shirt: '#0f172a', weapon: 'rifle' },
      { group: 'avengers', name: 'Strike Mercenary Trooper', x: 422, z: -460, jacket: '#334155', shirt: '#0f172a', weapon: 'smg' },
      { group: 'avengers', name: 'Strike Mercenary Marksman', x: 405, z: -464, jacket: '#1e293b', shirt: '#18181b', weapon: 'rifle' },
      { group: 'fjordur', name: 'Balheimr Marauder Warlord', x: 2008, z: -982, jacket: '#450a0a', shirt: '#1c1917', weapon: 'rifle' },
      { group: 'fjordur', name: 'Balheimr Marauder Berserker', x: 2018, z: -992, jacket: '#7f1d1d', shirt: '#18181b', weapon: 'smg' },
      { group: 'fjordur', name: 'Balheimr Marauder Striker', x: 2000, z: -994, jacket: '#3f1d1d', shirt: '#09090b', weapon: 'smg' },
    ];
    campaignSquads.forEach((s, idx) => {
      this.createNPC({
        id: `campaign_${s.group}_${idx}`,
        name: s.name,
        category: 'gang',
        personality: 'Hostile Syndicate Operative',
        greeting: 'Perimeter is locked down!',
        x: s.x,
        z: s.z,
        jacket: s.jacket,
        shirt: s.shirt,
        pants: '#09090b',
        hat: '#18181b',
        skin: SKIN_TONES[idx % SKIN_TONES.length],
        isHostile: true,
        isCrew: false,
        crewSlotIndex: -1,
        crewWeapon: s.weapon,
        missionGroup: s.group,
        isDormant: true,
      });
    });

    // 2. Dynamic Sidewalk Pedestrians, Tourists, Commuters & Bench Sitters
    const jacketColors = ['#334155', '#4b5563', '#5c5346', '#7c3f34', '#2f4f4f', '#6b7280', '#9a7b4f', '#1e3a5f'];
    EXTRA_NAMES.forEach((name, i) => {
      const bench = i < world.benches.length ? world.benches[i] : undefined;
      const rx = ROAD_X[(i + 1) % ROAD_X.length];
      const rz = ROAD_Z[(i + 2) % ROAD_Z.length];
      const sx = bench ? bench.x : rx + (i % 2 === 0 ? 8.8 : -8.8);
      const sz = bench ? bench.z : rz + ((i * 19) % 40) - 20;

      const npc = this.createNPC({
        id: `npc_citizen_${i}`,
        name,
        category: i % 4 === 0 ? 'tourist' : i % 7 === 0 ? 'security' : 'pedestrian',
        personality: i % 3 === 0 ? 'Friendly local' : i % 3 === 1 ? 'Busy commuter' : 'Laid-back surfer',
        greeting:
          i % 3 === 0
            ? 'Beautiful day in Solana Bay! Make sure to check out the Underground Parking if you want a hidden shortcut.'
            : i % 3 === 1
            ? 'Traffic near Downtown gets wild when the lights cycle. Good luck out there.'
            : 'Nothing beats cruising the Coastal Expressway with the music turned up.',
        x: sx,
        z: sz,
        jacket: jacketColors[i % jacketColors.length],
        shirt: '#f8fafc',
        pants: i % 2 === 0 ? '#1e293b' : '#44403c',
        hat: i % 5 === 0 ? '#18181b' : null,
        skin: SKIN_TONES[(i + 2) % SKIN_TONES.length],
        isHostile: false,
        isCrew: false,
        crewSlotIndex: -1,
        crewWeapon: 'unarmed',
      });

      if (bench) {
        npc.state = 'sit';
        npc.bench = bench;
        npc.yaw = bench.yaw;
        npc.stateTimer = 18 + Math.random() * 20;
      }
    });
  }

  private createNPC(opts: {
    id: string;
    name: string;
    category: NPCCategory;
    personality: string;
    greeting: string;
    x: number;
    z: number;
    jacket: string;
    shirt: string;
    pants: string;
    hat: string | null;
    skin: string;
    isHostile: boolean;
    isCrew: boolean;
    crewSlotIndex: number;
    crewWeapon: WeaponId;
    missionGroup?: 'harbor' | 'kerala' | 'avengers' | 'fjordur';
    isDormant?: boolean;
  }): NPCEntity {
    const rig = createCharacterRig(
      {
        jacketColor: opts.jacket,
        shirtColor: opts.shirt,
        pantsColor: opts.pants,
        shoeColor: '#18181b',
        hairColor: '#1c1917',
        hatColor: opts.hat,
        skinColor: opts.skin,
      },
      opts.isCrew
    );

    if (opts.isCrew) {
      // Equip gangster crew teammates with realistic gold chain, dark shades & sidearm/SMG
      rig.chainMesh.visible = true;
      rig.shadesMesh.visible = true;
      setRigWeaponVisual(rig, opts.crewWeapon);
    } else if (opts.isHostile) {
      setRigWeaponVisual(rig, opts.crewWeapon !== 'unarmed' ? opts.crewWeapon : opts.category === 'military' ? 'rifle' : 'pistol');
    }

    rig.root.position.set(opts.x, 0, opts.z);
    if (opts.isDormant) rig.root.visible = false;
    this.scene.add(rig.root);

    const npc: NPCEntity = {
      id: opts.id,
      name: opts.name,
      category: opts.category,
      personality: opts.personality,
      greeting: opts.greeting,
      rig,
      x: opts.x,
      y: 0,
      z: opts.z,
      yaw: Math.random() * Math.PI * 2,
      homeX: opts.x,
      homeZ: opts.z,
      targetX: opts.x + (Math.random() - 0.5) * 24,
      targetZ: opts.z + (Math.random() - 0.5) * 24,
      speed: opts.isCrew ? 4.4 : 1.8 + Math.random() * 0.7,
      health: opts.isCrew ? 260 : opts.isHostile ? 90 : 60,
      maxHealth: opts.isCrew ? 260 : opts.isHostile ? 90 : 60,
      stunnedTimer: 0,
      state: opts.isCrew
        ? 'crew_follow'
        : opts.category === 'shopkeeper' || opts.category === 'bank_employee' || opts.category === 'mechanic'
        ? 'idle'
        : 'walk',
      stateTimer: 4 + Math.random() * 8,
      animPhase: Math.random() * 6,
      isMissionHostile: opts.isHostile,
      isCrewTeammate: opts.isCrew,
      crewSlotIndex: opts.crewSlotIndex,
      crewWeapon: opts.crewWeapon,
      fireCooldown: 0,
      recoilTimer: 0,
      missionGroup: opts.missionGroup,
      isDormant: opts.isDormant,
      ambientAnim:
        opts.category === 'tourist'
          ? 'phone_selfie'
          : opts.x > 85 && opts.z > 90
          ? 'dance'
          : Math.random() < 0.5
          ? 'chat_gesture'
          : 'none',
    };
    this.npcs.push(npc);
    return npc;
  }

  public toggleCrewMode(): 'follow' | 'hold' {
    this.crewMode = this.crewMode === 'follow' ? 'hold' : 'follow';
    for (const npc of this.npcs) {
      if (!npc.isCrewTeammate) continue;
      if (this.crewMode === 'hold') {
        npc.homeX = npc.x;
        npc.homeZ = npc.z;
        npc.state = 'crew_hold';
      } else {
        npc.state = 'crew_follow';
      }
    }
    return this.crewMode;
  }

  /** Upgrades crew outfit/weapons into Sheru Bhai's 4 Black-Suit VIP Bodyguards (or restores street crew)! */
  public setSheruBodyguardMode(active: boolean, playerX: number, playerZ: number, playerYaw: number, world: WorldManager) {
    const bodyguardNames = [
      'Vikram "Iron" Singh (Bodyguard)',
      'Rohan Verma (VIP Security)',
      'Kabir Nair (Chief Bodyguard)',
      'Dev Malhotra (Tactical Escort)',
    ];
    let idx = 0;
    for (const npc of this.npcs) {
      if (!npc.isCrewTeammate) continue;
      if (active) {
        npc.name = bodyguardNames[idx % bodyguardNames.length];
        npc.personality = 'Sheru Bhai Elite VIP Bodyguard';
        npc.greeting = 'All clear, Sheru Bhai. Perimeter locked — your Rolls-Royce and detail are ready.';
        npc.rig.jacketMat.color.set('#0a0a0d');
        npc.rig.shirtMat.color.set('#f8fafc');
        npc.rig.pantsMat.color.set('#09090b');
        npc.rig.hatMesh.visible = false;
        npc.rig.shadesMesh.visible = true;
        npc.rig.chainMesh.visible = false;
        npc.rig.root.scale.set(1.06, 1.07, 1.06);
        npc.crewWeapon = idx % 2 === 0 ? 'rifle' : 'smg';
        setRigWeaponVisual(npc.rig, npc.crewWeapon);
        npc.maxHealth = 350;
        npc.health = 350;
        npc.speed = 5.6;
      } else {
        npc.rig.root.scale.set(1, 1, 1);
      }
      idx++;
    }
    if (active) {
      this.regroupCrew(playerX, playerZ, playerYaw, world);
    }
  }

  public getActiveCrewCount(): number {
    let count = 0;
    for (const npc of this.npcs) {
      if (npc.isCrewTeammate && npc.stunnedTimer <= 0) count++;
    }
    return count;
  }

  public scatterNPCsInRadius(cx: number, cz: number, radius: number) {
    const rSq = radius * radius;
    for (const npc of this.npcs) {
      if (npc.isCrewTeammate || npc.isDormant) continue;
      const dx = npc.x - cx;
      const dz = npc.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > rSq || dSq < 0.01) continue;
      if (npc.isMissionHostile) {
        npc.health = Math.max(0, npc.health - 65);
        if (npc.health <= 0) npc.stunnedTimer = 18;
      } else {
        npc.state = 'flee';
        npc.stateTimer = 8;
      }
    }
  }

  public regroupCrew(playerX: number, playerZ: number, playerYaw: number, world: WorldManager) {
    this.crewMode = 'follow';
    const sinY = Math.sin(playerYaw);
    const cosY = Math.cos(playerYaw);
    for (const npc of this.npcs) {
      if (!npc.isCrewTeammate) continue;
      const slot = CREW_FORMATION_OFFSETS[npc.crewSlotIndex % CREW_FORMATION_OFFSETS.length];
      const tx = playerX + cosY * slot.right - sinY * slot.back;
      const tz = playerZ - sinY * slot.right - cosY * slot.back;
      const resolved = world.resolveCircleCollision(tx, 0, tz, 0.5, null);
      npc.x = resolved.x;
      npc.z = resolved.z;
      npc.y = world.groundHeightAt(npc.x, npc.z);
      npc.yaw = playerYaw;
      npc.health = npc.maxHealth;
      npc.stunnedTimer = 0;
      npc.rig.root.rotation.x = 0;
      npc.state = 'crew_follow';
      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
    }
  }

  public getCrewCount(): number {
    return this.npcs.filter((n) => n.isCrewTeammate && n.stunnedTimer <= 0).length;
  }

  public alertNearbyNPCs(originX: number, originZ: number, radius: number) {
    let filmers = 0;
    for (const npc of this.npcs) {
      if (npc.stunnedTimer > 0 || npc.isDormant) continue;
      if (npc.isCrewTeammate) continue; // Loyal crew never flees!
      const dist = Math.hypot(npc.x - originX, npc.z - originZ);
      if (dist < radius) {
        if (npc.isMissionHostile) {
          npc.state = 'hostile';
          npc.stateTimer = 18;
        } else if (npc.category !== 'security') {
          if (dist > 11 && filmers < 2) {
            // Bold bystanders pull out phones and film the chaos!
            npc.state = 'witness_film';
            npc.stateTimer = 8.5;
            npc.ambientAnim = 'phone_selfie';
            filmers++;
          } else {
            npc.state = 'flee';
            npc.stateTimer = 10;
            const awayX = (npc.x - originX) / Math.max(0.5, dist);
            const awayZ = (npc.z - originZ) / Math.max(0.5, dist);
            npc.targetX = npc.x + awayX * 36;
            npc.targetZ = npc.z + awayZ * 36;
          }
        }
      }
    }
  }

  public triggerWitnessAndFilming(
    originX: number,
    originZ: number,
    radius = 36,
    isGunfire = false
  ): NPCEntity | null {
    let primaryWitness: NPCEntity | null = null;
    let bestDist = radius;
    let filmingCount = 0;

    for (const npc of this.npcs) {
      if (npc.stunnedTimer > 0 || npc.isDormant || npc.isCrewTeammate || npc.isMissionHostile) continue;
      const dist = Math.hypot(npc.x - originX, npc.z - originZ);
      if (dist > radius) continue;

      if (dist < bestDist) {
        bestDist = dist;
        primaryWitness = npc;
      }

      if (isGunfire && dist < 10) {
        npc.state = 'flee';
        npc.stateTimer = 9;
        const nx = (npc.x - originX) / Math.max(0.5, dist);
        const nz = (npc.z - originZ) / Math.max(0.5, dist);
        npc.targetX = npc.x + nx * 34;
        npc.targetZ = npc.z + nz * 34;
      } else if (filmingCount < 3) {
        npc.state = 'witness_film';
        npc.stateTimer = 9.5;
        npc.ambientAnim = 'phone_selfie';
        npc.yaw = Math.atan2(originX - npc.x, originZ - npc.z);
        filmingCount++;
      }
    }
    return primaryWitness;
  }

  public getActiveFilmingWitnessCount(): number {
    let c = 0;
    for (let i = 0; i < this.npcs.length; i++) {
      if (this.npcs[i].state === 'witness_film' && this.npcs[i].stunnedTimer <= 0) c++;
    }
    return c;
  }

  public bumpNearbyNPCs(
    cx: number,
    cz: number,
    radius: number,
    pushX: number,
    pushZ: number
  ): string | null {
    let reaction: string | null = null;
    const lines = [
      '"Hey! Watch where you are going!"',
      '"Whoa! Almost knocked my phone out of my hand!"',
      '"Easy there, Vice City!"',
      '"Watch the door! Are you crazy?!"',
    ];
    for (const npc of this.npcs) {
      if (npc.stunnedTimer > 0 || npc.isDormant || npc.isCrewTeammate) continue;
      if ((npc.bumpTimer ?? 0) > 0) continue;
      const dx = npc.x - cx;
      const dz = npc.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        const nx = dx / Math.max(0.25, dist);
        const nz = dz / Math.max(0.25, dist);
        npc.bumpTimer = 0.7;
        npc.bumpVx = nx * 5.2 + pushX * 0.45;
        npc.bumpVz = nz * 5.2 + pushZ * 0.45;
        npc.yaw = Math.atan2(-nx, -nz);
        if (!reaction) {
          reaction = `${npc.name}: ${lines[Math.floor(Math.random() * lines.length)]}`;
        }
      }
    }
    return reaction;
  }

  public damageNPC(npc: NPCEntity, damage: number, nonLethal: boolean, fromCrew = false): boolean {
    if (npc.stunnedTimer > 0 || npc.isDormant) return false;
    // Prevent accidental friendly-fire from player onto loyal gangster crew
    if (npc.isCrewTeammate && !fromCrew) return false;
    npc.health = Math.max(0, npc.health - damage);
    if (npc.health <= 0) {
      npc.stunnedTimer = nonLethal ? 25 : 35;
      npc.rig.root.rotation.x = Math.PI / 2;
      npc.rig.root.position.y = 0.25;
      return true;
    }
    if (npc.isMissionHostile) {
      npc.state = 'hostile';
    } else if (!npc.isCrewTeammate) {
      npc.state = 'flee';
      npc.stateTimer = 12;
    }
    return false;
  }

  public findNearestTalkableNPC(x: number, z: number, maxDist = 4.2): NPCEntity | null {
    let best: NPCEntity | null = null;
    let bestDist = maxDist;
    for (const npc of this.npcs) {
      if (npc.stunnedTimer > 0 || npc.isDormant || npc.state === 'flee') continue;
      const d = Math.hypot(npc.x - x, npc.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    return best;
  }

  public pickpocketNearestNPC(x: number, z: number, maxDist = 3.4): { npc: NPCEntity; cash: number } | null {
    let best: NPCEntity | null = null;
    let bestDist = maxDist;
    for (const npc of this.npcs) {
      if (npc.stunnedTimer > 0 || npc.isDormant || npc.state === 'flee' || npc.isCrewTeammate) continue;
      const d = Math.hypot(npc.x - x, npc.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    if (!best) return null;
    const base = best.category === 'tourist' || best.category === 'bank_employee' ? 140 : 65;
    const cash = base + Math.floor(Math.random() * 110);
    if (best.isMissionHostile || best.category === 'security') {
      best.state = 'hostile';
      best.stateTimer = 14;
    } else {
      best.state = 'flee';
      best.stateTimer = 12;
      const dx = best.x - x;
      const dz = best.z - z;
      const len = Math.max(0.5, Math.hypot(dx, dz));
      best.targetX = best.x + (dx / len) * 42;
      best.targetZ = best.z + (dz / len) * 42;
    }
    return { npc: best, cash };
  }

  public ejectDriverNear(x: number, z: number, vehYaw: number) {
    const sideX = x - Math.cos(vehYaw) * 2.2;
    const sideZ = z + Math.sin(vehYaw) * 2.2;
    const candidate = this.npcs.find(
      (n) => Math.hypot(n.x - x, n.z - z) > 130 && !n.isMissionHostile && !n.isCrewTeammate && n.category === 'pedestrian'
    );
    if (candidate) {
      candidate.x = sideX;
      candidate.z = sideZ;
      candidate.state = 'flee';
      candidate.stateTimer = 12;
      candidate.targetX = sideX - Math.cos(vehYaw) * 38;
      candidate.targetZ = sideZ + Math.sin(vehYaw) * 38;
    }
  }

  public buildDialogue(npc: NPCEntity): NPCDialogueState {
    if (npc.isCrewTeammate) {
      return {
        npcId: npc.id,
        name: npc.name,
        category: npc.category,
        personality: npc.personality,
        greeting: npc.greeting,
        responses: [
          {
            label: 'Roll with me — stay tight on my six.',
            reply: 'Copy that, boss! Whole squad is moving in formation right behind you.',
            action: 'give_tip',
          },
          {
            label: 'Watch for Crimson Tide & Fort Solana guards.',
            reply: 'Say less. We spot any hostiles and we drop them before they even get a clean shot.',
            action: 'mission_hint',
          },
          {
            label: 'Stay sharp.',
            reply: 'Always ready, boss. Press Y to toggle Follow/Hold or ping us on the iPhone Duo.',
            action: 'close',
          },
        ],
      };
    }

    const roleLabel = npc.category.replace('_', ' ');
    return {
      npcId: npc.id,
      name: npc.name,
      category: npc.category,
      personality: npc.personality,
      greeting: npc.greeting,
      responses: [
        {
          label: 'Any tips about Solana Bay?',
          reply:
            npc.category === 'mechanic'
              ? 'Upgrading engine and handling at Apex Customs makes races along the Coastal Expressway much easier.'
              : npc.category === 'bank_employee'
              ? 'Every ATM on the street connects directly to your Solana National Bank account with zero fees.'
              : `As a ${roleLabel}, I always tell newcomers to press M to set a GPS waypoint and TAB to summon purchased vehicles.`,
          action: 'give_tip',
        },
        {
          label: 'Hear any local work or missions?',
          reply:
            npc.name === 'Elena Vance'
              ? 'Open your Phone / Missions menu (TAB) to track Chapter 1 through Chapter 4, plus side deliveries and street races.'
              : 'Word around Marina Row is that Elena Vance and Chef Mateo are paying cash for reliable drivers.',
          action: 'mission_hint',
        },
        {
          label: 'Take care.',
          reply: 'Safe travels across Solana Bay.',
          action: 'close',
        },
      ],
    };
  }

  public resetHostiles() {
    for (const npc of this.npcs) {
      if (npc.isMissionHostile && (!npc.missionGroup || npc.missionGroup === 'harbor')) {
        npc.isDormant = false;
        npc.health = npc.maxHealth;
        npc.stunnedTimer = 0;
        npc.rig.root.rotation.x = 0;
        npc.x = npc.homeX;
        npc.z = npc.homeZ;
      }
    }
  }

  public activateMissionHostiles(group: 'harbor' | 'kerala' | 'avengers' | 'fjordur') {
    for (const npc of this.npcs) {
      if (!npc.missionGroup) continue;
      if (npc.missionGroup === group) {
        npc.isDormant = false;
        npc.health = npc.maxHealth;
        npc.stunnedTimer = 0;
        npc.rig.root.rotation.x = 0;
        npc.rig.root.visible = true;
        npc.state = 'idle';
        npc.x = npc.homeX;
        npc.z = npc.homeZ;
      } else if (npc.missionGroup !== 'harbor') {
        npc.isDormant = true;
        npc.rig.root.visible = false;
      }
    }
  }

  public update(
    dt: number,
    world: WorldManager,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerInVehicle: boolean,
    timeOfDay: number,
    onPlayerHitByHostile: (dmg: number) => void,
    onCrewFiredShot?: (from: THREE.Vector3, to: THREE.Vector3) => void
  ) {
    const isNight = timeOfDay < 6 || timeOfDay > 20;
    const sinP = Math.sin(playerYaw);
    const cosP = Math.cos(playerYaw);

    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.isDormant) continue;

      // Recover after stunned timer
      if (npc.stunnedTimer > 0) {
        npc.stunnedTimer -= dt;
        if (npc.stunnedTimer <= 0) {
          npc.health = npc.maxHealth;
          npc.rig.root.rotation.x = 0;
          npc.state = npc.isCrewTeammate ? (this.crewMode === 'follow' ? 'crew_follow' : 'crew_hold') : 'idle';
          npc.stateTimer = 4;
        }
        continue;
      }

      if (npc.fireCooldown > 0) npc.fireCooldown -= dt;
      if (npc.recoilTimer > 0) npc.recoilTimer = Math.max(0, npc.recoilTimer - dt * 5);

      const distToPlayer = Math.hypot(npc.x - playerPos.x, npc.z - playerPos.z);

      // ─── LOYAL GANGSTER CREW TEAMMATE AI ───────────────────────────────────
      if (npc.isCrewTeammate) {
        npc.rig.root.visible = true;

        // Auto-regroup when player gets far on foot (e.g., after teleport or high-speed cruise)
        if (this.crewMode === 'follow' && !playerInVehicle && distToPlayer > 52) {
          const slot = CREW_FORMATION_OFFSETS[npc.crewSlotIndex % CREW_FORMATION_OFFSETS.length];
          const rx = playerPos.x + cosP * slot.right - sinP * (slot.back + 3);
          const rz = playerPos.z - sinP * slot.right - cosP * (slot.back + 3);
          const resolved = world.resolveCircleCollision(rx, 0, rz, 0.5, null);
          npc.x = resolved.x;
          npc.z = resolved.z;
        }

        // 1. Scan for nearby hostile NPCs to defend the player!
        let nearestHostile: NPCEntity | null = null;
        let nearestHostileDist = 42;
        for (const other of this.npcs) {
          if (!other.isMissionHostile || other.isDormant || other.stunnedTimer > 0) continue;
          const hd = Math.hypot(other.x - npc.x, other.z - npc.z);
          if (hd < nearestHostileDist) {
            nearestHostileDist = hd;
            nearestHostile = other;
          }
        }

        if (nearestHostile) {
          npc.state = 'crew_combat';
          const dx = nearestHostile.x - npc.x;
          const dz = nearestHostile.z - npc.z;
          npc.yaw = Math.atan2(dx, dz);

          if (nearestHostileDist > 16) {
            const step = 5.4 * dt;
            const res = world.resolveCircleCollision(
              npc.x + (dx / nearestHostileDist) * step,
              0,
              npc.z + (dz / nearestHostileDist) * step,
              0.45,
              null
            );
            npc.x = res.x;
            npc.z = res.z;
            npc.animPhase += dt * 9.5;
            animateCharacterRig(npc.rig, npc.animPhase, 0.72, {
              crouching: false,
              swimming: false,
              aiming: true,
              jumping: false,
              recoil: npc.recoilTimer,
            });
          } else {
            npc.animPhase += dt * 2.2;
            animateCharacterRig(npc.rig, npc.animPhase, 0.08, {
              crouching: false,
              swimming: false,
              aiming: true,
              jumping: false,
              recoil: npc.recoilTimer,
            });
          }

          if (npc.fireCooldown <= 0 && nearestHostileDist < 36) {
            npc.fireCooldown = 0.75 + Math.random() * 0.45;
            npc.recoilTimer = 1.0;
            this.damageNPC(nearestHostile, 24, false, true);
            if (onCrewFiredShot) {
              this._crewFrom.set(npc.x, npc.y + 1.38, npc.z);
              this._crewTo.set(nearestHostile.x, nearestHostile.y + 1.25, nearestHostile.z);
              onCrewFiredShot(this._crewFrom, this._crewTo);
            }
          }
        } else if (this.crewMode === 'follow') {
          npc.state = 'crew_follow';
          const slot = CREW_FORMATION_OFFSETS[npc.crewSlotIndex % CREW_FORMATION_OFFSETS.length];
          const formX = playerPos.x + cosP * slot.right - sinP * slot.back;
          const formZ = playerPos.z - sinP * slot.right - cosP * slot.back;
          const dx = formX - npc.x;
          const dz = formZ - npc.z;
          const dist = Math.hypot(dx, dz);
          const groundH = world.groundHeightAt(npc.x, npc.z);
          const isSwimming = groundH < WATER_LEVEL - 0.55;

          if (dist > 1.8) {
            const moveSpd = isSwimming ? 3.4 : dist > 10 ? 7.8 : dist > 4.5 ? 5.6 : 3.4;
            const nx = dx / dist;
            const nz = dz / dist;
            npc.yaw = Math.atan2(nx, nz);
            const res = world.resolveCircleCollision(
              npc.x + nx * moveSpd * dt,
              0,
              npc.z + nz * moveSpd * dt,
              0.45,
              null
            );
            npc.x = res.x;
            npc.z = res.z;
            npc.animPhase += dt * (isSwimming ? 4.8 : moveSpd * 1.65);
            animateCharacterRig(npc.rig, npc.animPhase, Math.min(1, moveSpd / 7.2), {
              crouching: false,
              swimming: isSwimming,
              aiming: false,
              jumping: false,
            });
          } else {
            npc.yaw = playerYaw;
            npc.animPhase += dt * 1.4;
            animateCharacterRig(npc.rig, npc.animPhase, 0, {
              crouching: false,
              swimming: isSwimming,
              aiming: false,
              jumping: false,
            });
          }
        } else {
          // Hold Guard mode
          npc.state = 'crew_hold';
          npc.animPhase += dt * 1.3;
          animateCharacterRig(npc.rig, npc.animPhase, 0, {
            crouching: false,
            swimming: false,
            aiming: false,
            jumping: false,
          });
        }

        const crewGround = world.groundHeightAt(npc.x, npc.z);
        npc.y = crewGround < WATER_LEVEL - 0.55 ? WATER_LEVEL - 0.95 : crewGround;
        npc.rig.root.position.set(npc.x, npc.y, npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        continue;
      }

      // Skip far or frustum-culled civilian NPC animation for locked 60FPS performance!
      if (distToPlayer > 118 || !npc.rig.root.visible) {
        if (distToPlayer > 118) npc.rig.root.visible = false;
        continue;
      }

      npc.stateTimer -= dt;

      if (npc.state === 'hostile') {
        if (distToPlayer > 55) {
          npc.state = 'walk';
        } else {
          const dx = playerPos.x - npc.x;
          const dz = playerPos.z - npc.z;
          npc.yaw = Math.atan2(dx, dz);
          if (distToPlayer > 11) {
            const step = 3.8 * dt;
            const res = world.resolveCircleCollision(npc.x + (dx / distToPlayer) * step, 0, npc.z + (dz / distToPlayer) * step, 0.45, null);
            npc.x = res.x;
            npc.z = res.z;
            npc.animPhase += dt * 8;
            animateCharacterRig(npc.rig, npc.animPhase, 0.65, { crouching: false, swimming: false, aiming: true, jumping: false });
          } else {
            animateCharacterRig(npc.rig, npc.animPhase, 0.1, { crouching: false, swimming: false, aiming: true, jumping: false });
            if (npc.stateTimer <= 0) {
              npc.stateTimer = 1.65;
              onPlayerHitByHostile(5);
            }
          }
          npc.rig.root.position.set(npc.x, world.groundHeightAt(npc.x, npc.z), npc.z);
          npc.rig.root.rotation.y = npc.yaw;
          continue;
        }
      }

      // Pedestrian stumble / door-knock bump reaction physics
      if ((npc.bumpTimer ?? 0) > 0) {
        npc.bumpTimer = Math.max(0, (npc.bumpTimer ?? 0) - dt);
        const res = world.resolveCircleCollision(
          npc.x + (npc.bumpVx ?? 0) * dt,
          0,
          npc.z + (npc.bumpVz ?? 0) * dt,
          0.45,
          null
        );
        npc.x = res.x;
        npc.z = res.z;
        npc.bumpVx = (npc.bumpVx ?? 0) * Math.exp(-5.5 * dt);
        npc.bumpVz = (npc.bumpVz ?? 0) * Math.exp(-5.5 * dt);
        npc.rig.root.rotation.z = Math.sin((npc.bumpTimer ?? 0) * 14) * 0.22;
        npc.y = world.groundHeightAt(npc.x, npc.z);
        npc.rig.root.position.set(npc.x, npc.y, npc.z);
        npc.rig.root.rotation.y = npc.yaw;
        continue;
      } else if (npc.rig.root.rotation.z !== 0) {
        npc.rig.root.rotation.z = 0;
      }

      if (npc.state === 'witness_film') {
        // Turn toward player & hold up phone to film chaos!
        npc.yaw = Math.atan2(playerPos.x - npc.x, playerPos.z - npc.z);
        npc.animPhase += dt * 2.2;
        animateCharacterRig(npc.rig, npc.animPhase, 0, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
          npcMode: 'phone_selfie',
        });
        if (npc.stateTimer <= 0 || distToPlayer > 48) {
          npc.state = 'walk';
          npc.stateTimer = 8;
          npc.ambientAnim = 'none';
        }
      } else if (npc.state === 'sit' && npc.bench) {
        npc.x = npc.bench.x;
        npc.z = npc.bench.z;
        npc.yaw = npc.bench.yaw;
        animateCharacterRig(npc.rig, npc.animPhase, 0, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
          sitting: true,
        });
        if (npc.stateTimer <= 0) {
          npc.state = 'walk';
          npc.stateTimer = 10;
          npc.targetX = npc.homeX + (Math.random() - 0.5) * 35;
          npc.targetZ = npc.homeZ + (Math.random() - 0.5) * 35;
        }
      } else if (npc.state === 'idle' || npc.state === 'chat') {
        npc.animPhase += dt * (npc.ambientAnim === 'dance' ? 2.1 : 1.5);
        animateCharacterRig(npc.rig, npc.animPhase, 0, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
          npcMode: npc.ambientAnim,
        });
        if (npc.stateTimer <= 0) {
          const isStationaryRole =
            npc.category === 'shopkeeper' ||
            npc.category === 'bank_employee' ||
            npc.category === 'mechanic' ||
            npc.category === 'restaurant_worker';
          if (isStationaryRole) {
            npc.stateTimer = 8;
            npc.yaw += (Math.random() - 0.5) * 0.6;
          } else {
            npc.state = 'walk';
            npc.stateTimer = 12 + Math.random() * 10;
            const wanderR = isNight ? 24 : 38;
            npc.targetX = THREE.MathUtils.clamp(npc.homeX + (Math.random() - 0.5) * wanderR, -480, 200);
            npc.targetZ = THREE.MathUtils.clamp(npc.homeZ + (Math.random() - 0.5) * wanderR, -450, 380);
          }
        }
      } else {
        // Walk or Flee
        const dx = npc.targetX - npc.x;
        const dz = npc.targetZ - npc.z;
        const dist = Math.hypot(dx, dz);
        const moveSpd = npc.state === 'flee' ? 5.6 : npc.speed;

        if (dist < 1.5 || npc.stateTimer <= 0) {
          if (npc.bench && Math.random() < 0.35) {
            npc.state = 'sit';
            npc.stateTimer = 14 + Math.random() * 14;
          } else {
            npc.state = 'idle';
            npc.stateTimer = 2.5 + Math.random() * 5;
          }
        } else {
          const nx = dx / dist;
          const nz = dz / dist;
          npc.yaw = Math.atan2(nx, nz);
          const res = world.resolveCircleCollision(
            npc.x + nx * moveSpd * dt,
            0,
            npc.z + nz * moveSpd * dt,
            0.45,
            null
          );
          npc.x = res.x;
          npc.z = res.z;
          if (res.collided) {
            npc.targetX = npc.homeX + (Math.random() - 0.5) * 30;
            npc.targetZ = npc.homeZ + (Math.random() - 0.5) * 30;
          }
          npc.animPhase += dt * (npc.state === 'flee' ? 12 : 6.5);
          animateCharacterRig(npc.rig, npc.animPhase, npc.state === 'flee' ? 0.9 : 0.45, {
            crouching: false,
            swimming: false,
            aiming: false,
            jumping: false,
          });
        }
      }

      npc.y = world.groundHeightAt(npc.x, npc.z);
      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
    }

    // Advance 180 instanced crowd pedestrians smoothly (only near-camera peds get full matrix upload in cullNPCs)
    if (this._crowdVisible) {
      for (let i = 0; i < this.crowdPeds.length; i++) {
        const p = this.crowdPeds[i];
        const dx = p.x - playerPos.x;
        const dz = p.z - playerPos.z;
        if (dx * dx + dz * dz > 190 * 190) continue;

        const step = p.speed * dt * p.dir;
        if (p.axis === 'z') {
          p.z += step;
          if (p.z > p.maxBound) p.dir = -1;
          else if (p.z < p.minBound) p.dir = 1;
          p.yaw = p.dir > 0 ? 0 : Math.PI;
        } else {
          p.x += step;
          if (p.x > p.maxBound) p.dir = -1;
          else if (p.x < p.minBound) p.dir = 1;
          p.yaw = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        p.phase += dt * p.speed * 3.4;
      }
    }
  }
}
