import * as THREE from 'three';
import type { RemotePlayerState, SupplyCrateState } from '../shared/multiplayerTypes';
import {
  animateCharacterRig,
  CharacterRig,
  createCharacterRig,
  createVehicleRig,
  setRigWeaponVisual,
  VehicleRig,
} from './models';
import { AVENGERS_SUIT_CATALOG, AvengersSuitId, VEHICLE_CATALOG, WeaponId } from './types';
import type { AvengersSystem } from './AvengersSystem';

interface NetPoseSample {
  recvAt: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
}

interface RemoteAvatarEntity {
  id: string;
  root: THREE.Group;
  rig: CharacterRig;
  protagonist: string;
  suit: string;
  weapon: string;
  suitOverlay: THREE.Group | null;
  vehicleSpecId: string | null;
  vehicleColor: string | null;
  vehicleRig: VehicleRig | null;
  shieldMesh: THREE.Mesh;
  nameSprite: THREE.Sprite;
  labelCacheKey: string;
  samples: NetPoseSample[];
  renderX: number;
  renderY: number;
  renderZ: number;
  renderYaw: number;
  animPhase: number;
  latest: RemotePlayerState;
}

interface CrateVisual {
  id: string;
  group: THREE.Group;
  box: THREE.Mesh;
  ring: THREE.Mesh;
  active: boolean;
  baseY: number;
}

interface RemoteTracer {
  mesh: THREE.Mesh;
  age: number;
  life: number;
}

const INTERP_DELAY_MS = 95;
const MAX_EXTRAPOLATE_MS = 180;

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class RemotePlayersManager {
  private scene: THREE.Scene;
  private avengers: AvengersSystem;
  private rootGroup = new THREE.Group();
  private crateGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  private avatars = new Map<string, RemoteAvatarEntity>();
  private crates = new Map<string, CrateVisual>();
  private tracers: RemoteTracer[] = [];

  private shieldGeo = new THREE.SphereGeometry(1.32, 16, 12);
  private shieldMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.22,
    wireframe: true,
    depthWrite: false,
  });

  private crateGeo = new THREE.BoxGeometry(1.25, 1.05, 1.25);
  private crateRingGeo = new THREE.RingGeometry(1.4, 1.75, 24);
  private _tmpUp = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, avengers: AvengersSystem) {
    this.scene = scene;
    this.avengers = avengers;
    this.crateRingGeo.rotateX(-Math.PI / 2);
    scene.add(this.rootGroup, this.crateGroup, this.fxGroup);
  }

  public setVisible(visible: boolean) {
    this.rootGroup.visible = visible;
    this.crateGroup.visible = visible;
    this.fxGroup.visible = visible;
  }

  public pushRemoteSnapshot(state: RemotePlayerState) {
    const now = performance.now();
    let entity = this.avatars.get(state.id);
    if (!entity) {
      entity = this.createAvatar(state);
      this.avatars.set(state.id, entity);
      this.rootGroup.add(entity.root);
    }

    // Re-create character rig cleanly if remote player switched protagonist (Spider-Man <-> Maya <-> Sheru Bhai)
    if (entity.protagonist !== state.protagonist) {
      this.avengers.applySuitToRig('none', entity.rig);
      entity.root.remove(entity.rig.root);
      this.disposeObject(entity.rig.root);
      entity.rig = this.createRigForProtagonist(state.protagonist);
      entity.protagonist = state.protagonist;
      entity.suit = 'none';
      entity.suitOverlay = null;
      entity.weapon = 'unarmed';
      entity.root.add(entity.rig.root);
    }

    // Sync Avengers suit visual
    if (entity.suit !== state.suit) {
      this.applySuitVisual(entity, state.suit);
    }

    // Sync equipped weapon mesh
    if (entity.weapon !== state.weapon) {
      entity.weapon = state.weapon;
      setRigWeaponVisual(entity.rig, (state.weapon || 'unarmed') as WeaponId);
    }

    // Sync remote vehicle chassis if player entered/exited a vehicle
    if (entity.vehicleSpecId !== state.vehicleSpecId || entity.vehicleColor !== state.vehicleColor) {
      this.syncVehicleVisual(entity, state.vehicleSpecId, state.vehicleColor);
    }

    entity.latest = state;
    const prevSample = entity.samples[entity.samples.length - 1];
    // Snap immediately on large teleport / respawn (> 45m jump)
    if (prevSample && Math.hypot(state.x - prevSample.x, state.z - prevSample.z) > 45) {
      entity.samples = [];
      entity.renderX = state.x;
      entity.renderY = state.y;
      entity.renderZ = state.z;
      entity.renderYaw = state.yaw;
    }

    entity.samples.push({
      recvAt: now,
      x: state.x,
      y: state.y,
      z: state.z,
      yaw: state.yaw,
      vx: state.vx,
      vy: state.vy,
      vz: state.vz,
    });
    if (entity.samples.length > 14) {
      entity.samples.shift();
    }

    this.refreshNameTag(entity);
  }

  public pruneMissing(activeIds: Set<string>, selfId: string | null) {
    for (const [id, entity] of this.avatars.entries()) {
      if (id === selfId || !activeIds.has(id)) {
        this.rootGroup.remove(entity.root);
        this.disposeObject(entity.root);
        this.avatars.delete(id);
      }
    }
  }

  public clearAll() {
    for (const entity of this.avatars.values()) {
      this.rootGroup.remove(entity.root);
      this.disposeObject(entity.root);
    }
    this.avatars.clear();
    for (const c of this.crates.values()) {
      this.crateGroup.remove(c.group);
    }
    this.crates.clear();
  }

  public syncCrates(list: SupplyCrateState[]) {
    const validIds = new Set<string>();
    for (const c of list) {
      validIds.add(c.id);
      let vis = this.crates.get(c.id);
      if (!vis) {
        const g = new THREE.Group();
        const col = c.kind === 'bounty' ? '#f59e0b' : c.kind === 'overcharge' ? '#d946ef' : '#22d3ee';
        const boxMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.55,
          roughness: 0.3,
          metalness: 0.6,
        });
        const ringMat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        });
        const box = new THREE.Mesh(this.crateGeo, boxMat);
        box.position.y = 0.65;
        const ring = new THREE.Mesh(this.crateRingGeo, ringMat);
        ring.position.y = 0.08;
        g.add(box, ring);
        g.position.set(c.x, c.y, c.z);
        this.crateGroup.add(g);
        vis = { id: c.id, group: g, box, ring, active: c.active, baseY: c.y };
        this.crates.set(c.id, vis);
      }
      vis.active = c.active;
      vis.group.visible = c.active;
    }

    for (const [id, vis] of this.crates.entries()) {
      if (!validIds.has(id)) {
        this.crateGroup.remove(vis.group);
        this.crates.delete(id);
      }
    }
  }

  public spawnShotTracer(origin: [number, number, number], hitPoint: [number, number, number], weapon: string) {
    const start = new THREE.Vector3(origin[0], origin[1], origin[2]);
    const end = new THREE.Vector3(hitPoint[0], hitPoint[1], hitPoint[2]);
    const delta = end.clone().sub(start);
    const len = delta.length();
    if (len < 0.3 || len > 320) return;
    const dir = delta.normalize();

    const color =
      weapon === 'stun_baton'
        ? '#38bdf8'
        : weapon === 'suit_power'
        ? '#e879f9'
        : weapon === 'tank_cannon' || weapon === 'grenade'
        ? '#fb923c'
        : '#fde047';

    const geo = new THREE.CylinderGeometry(0.035, 0.035, len, 6);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).addScaledVector(dir, len * 0.5);
    mesh.quaternion.setFromUnitVectors(this._tmpUp, dir);
    this.fxGroup.add(mesh);
    this.tracers.push({ mesh, age: 0, life: 0.14 });
  }

  public raycastHit(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): RemotePlayerState | null {
    let bestDist = maxDist;
    let bestPlayer: RemotePlayerState | null = null;
    for (const entity of this.avatars.values()) {
      if (!entity.latest.connected || entity.latest.hp <= 0) continue;
      const hitRadius = entity.vehicleRig ? 2.4 : 0.92;
      const targetCenterY = entity.renderY + (entity.vehicleRig ? 1.15 : 1.05);
      const tx = entity.renderX - origin.x;
      const ty = targetCenterY - origin.y;
      const tz = entity.renderZ - origin.z;
      const proj = tx * dir.x + ty * dir.y + tz * dir.z;
      if (proj < 0.3 || proj > bestDist) continue;
      const cx = tx - dir.x * proj;
      const cy = ty - dir.y * proj;
      const cz = tz - dir.z * proj;
      if (cx * cx + cy * cy + cz * cz <= hitRadius * hitRadius) {
        bestDist = proj;
        bestPlayer = entity.latest;
      }
    }
    return bestPlayer;
  }

  public findPlayersInRadius(x: number, y: number, z: number, radius: number): RemotePlayerState[] {
    const out: RemotePlayerState[] = [];
    const rSq = radius * radius;
    for (const entity of this.avatars.values()) {
      if (!entity.latest.connected || entity.latest.hp <= 0) continue;
      const dx = entity.renderX - x;
      const dy = entity.renderY + 1.0 - y;
      const dz = entity.renderZ - z;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        out.push(entity.latest);
      }
    }
    return out;
  }

  public getNearestCrateClaim(px: number, py: number, pz: number): string | null {
    for (const c of this.crates.values()) {
      if (!c.active) continue;
      const dx = px - c.group.position.x;
      const dz = pz - c.group.position.z;
      const dy = py - c.baseY;
      if (dx * dx + dz * dz <= 3.3 * 3.3 && Math.abs(dy) < 3.5) {
        return c.id;
      }
    }
    return null;
  }

  public update(dt: number, elapsed: number, camPos: THREE.Vector3) {
    const renderTime = performance.now() - INTERP_DELAY_MS;

    for (const entity of this.avatars.values()) {
      const s = entity.samples;
      if (s.length > 0) {
        let tx = entity.renderX;
        let ty = entity.renderY;
        let tz = entity.renderZ;
        let tyaw = entity.renderYaw;

        if (renderTime <= s[0].recvAt) {
          tx = s[0].x;
          ty = s[0].y;
          tz = s[0].z;
          tyaw = s[0].yaw;
        } else if (renderTime >= s[s.length - 1].recvAt) {
          const last = s[s.length - 1];
          const extraSec = Math.min(MAX_EXTRAPOLATE_MS, renderTime - last.recvAt) / 1000;
          tx = last.x + last.vx * extraSec;
          ty = last.y + last.vy * extraSec * 0.4;
          tz = last.z + last.vz * extraSec;
          tyaw = last.yaw;
        } else {
          for (let i = 0; i < s.length - 1; i++) {
            const a = s[i];
            const b = s[i + 1];
            if (renderTime >= a.recvAt && renderTime <= b.recvAt) {
              const span = Math.max(1, b.recvAt - a.recvAt);
              const alpha = (renderTime - a.recvAt) / span;
              tx = a.x + (b.x - a.x) * alpha;
              ty = a.y + (b.y - a.y) * alpha;
              tz = a.z + (b.z - a.z) * alpha;
              tyaw = lerpAngle(a.yaw, b.yaw, alpha);
              break;
            }
          }
        }

        const smooth = Math.min(1, dt * 18);
        entity.renderX += (tx - entity.renderX) * smooth;
        entity.renderY += (ty - entity.renderY) * smooth;
        entity.renderZ += (tz - entity.renderZ) * smooth;
        entity.renderYaw = lerpAngle(entity.renderYaw, tyaw, smooth);
      }

      entity.root.position.set(entity.renderX, entity.renderY, entity.renderZ);
      entity.root.visible = entity.latest.connected && camPos.distanceToSquared(entity.root.position) < 950 * 950;
      if (!entity.root.visible) continue;

      if (entity.vehicleRig) {
        entity.rig.root.visible = false;
        entity.vehicleRig.root.visible = true;
        entity.vehicleRig.root.rotation.y = entity.renderYaw;
        entity.nameSprite.position.y = 3.2;
      } else {
        entity.rig.root.visible = true;
        entity.rig.root.rotation.y = entity.renderYaw;
        const speedHoriz = Math.hypot(entity.latest.vx, entity.latest.vz);
        const speedRatio = Math.min(1.15, speedHoriz / 8.5);
        entity.animPhase += dt * (2.6 + speedRatio * 9.5);
        animateCharacterRig(entity.rig, entity.animPhase, speedRatio, {
          crouching: entity.latest.isCrouching,
          swimming: entity.latest.isSwimming,
          aiming: entity.latest.weapon !== 'unarmed',
          jumping: entity.latest.inAir && !entity.latest.isSwinging,
          webSwinging: entity.latest.isSwinging,
        });
        entity.nameSprite.position.y = 2.45;
      }

      const shieldRemaining = Math.max(0, entity.latest.spawnProtectMs);
      entity.shieldMesh.visible = shieldRemaining > 0;
      if (entity.shieldMesh.visible) {
        entity.shieldMesh.rotation.y = elapsed * 1.4;
      }
    }

    // Rotate & bob active Supply Crates
    for (const c of this.crates.values()) {
      if (!c.active) continue;
      c.box.rotation.y = elapsed * 1.4;
      c.box.position.y = 0.72 + Math.sin(elapsed * 2.8) * 0.16;
      c.ring.rotation.z = elapsed * 0.8;
    }

    // Fade shot tracers cleanly
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.age += dt;
      if (tr.age >= tr.life) {
        this.fxGroup.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - tr.age / tr.life);
      }
    }
  }

  public dispose() {
    this.clearAll();
    this.shieldGeo.dispose();
    this.shieldMat.dispose();
    this.crateGeo.dispose();
    this.crateRingGeo.dispose();
    for (const tr of this.tracers) {
      this.fxGroup.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      (tr.mesh.material as THREE.Material).dispose();
    }
    this.tracers = [];
    this.scene.remove(this.rootGroup, this.crateGroup, this.fxGroup);
  }

  private createRigForProtagonist(protagonist: string): CharacterRig {
    if (protagonist === 'sheru_bhai') {
      return createCharacterRig(
        {
          jacketColor: '#f5f5f3',
          shirtColor: '#121216',
          pantsColor: '#f5f5f3',
          shoeColor: '#141418',
          hairColor: '#f7f4ee',
          hatColor: null,
          skinColor: '#f7f4ee',
          isSheruBhai: true,
        },
        false
      );
    }
    if (protagonist === 'maya') {
      return createCharacterRig(
        {
          jacketColor: '#ec4899',
          shirtColor: '#06b6d4',
          pantsColor: '#18181b',
          shoeColor: '#f8fafc',
          hairColor: '#1c1917',
          hatColor: null,
          skinColor: '#d9a480',
          isSpiderMan: false,
        },
        false
      );
    }
    return createCharacterRig(
      {
        jacketColor: '#c81d25',
        shirtColor: '#c81d25',
        pantsColor: '#1d4ed8',
        shoeColor: '#c81d25',
        hairColor: '#1c1917',
        hatColor: null,
        skinColor: '#c81d25',
        isSpiderMan: true,
      },
      false
    );
  }

  private createAvatar(state: RemotePlayerState): RemoteAvatarEntity {
    const root = new THREE.Group();
    const rig = this.createRigForProtagonist(state.protagonist);
    root.add(rig.root);

    const shieldMesh = new THREE.Mesh(this.shieldGeo, this.shieldMat);
    shieldMesh.position.y = 1.05;
    shieldMesh.visible = state.spawnProtectMs > 0;
    root.add(shieldMesh);

    const spriteMat = new THREE.SpriteMaterial({ transparent: true, depthTest: true });
    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.45, 0);
    nameSprite.scale.set(2.8, 0.72, 1);
    root.add(nameSprite);

    const entity: RemoteAvatarEntity = {
      id: state.id,
      root,
      rig,
      protagonist: state.protagonist,
      suit: 'none',
      weapon: 'unarmed',
      suitOverlay: null,
      vehicleSpecId: null,
      vehicleColor: null,
      vehicleRig: null,
      shieldMesh,
      nameSprite,
      labelCacheKey: '',
      samples: [],
      renderX: state.x,
      renderY: state.y,
      renderZ: state.z,
      renderYaw: state.yaw,
      animPhase: 0,
      latest: state,
    };

    if (state.suit && state.suit !== 'none') {
      this.applySuitVisual(entity, state.suit);
    }
    if (state.weapon && state.weapon !== 'unarmed') {
      entity.weapon = state.weapon;
      setRigWeaponVisual(entity.rig, state.weapon as WeaponId);
    }
    if (state.vehicleSpecId) {
      this.syncVehicleVisual(entity, state.vehicleSpecId, state.vehicleColor);
    }
    this.refreshNameTag(entity);
    return entity;
  }

  private applySuitVisual(entity: RemoteAvatarEntity, suitId: string) {
    if (entity.suitOverlay) {
      entity.rig.chestPivot.remove(entity.suitOverlay);
      entity.suitOverlay = null;
    }
    entity.suit = suitId;
    if (suitId === 'none' || !(suitId in AVENGERS_SUIT_CATALOG)) {
      this.avengers.applySuitToRig('none', entity.rig);
      entity.rig.root.scale.set(1, 1, 1);
      return;
    }
    const typedId = suitId as Exclude<AvengersSuitId, 'none'>;
    const spec = AVENGERS_SUIT_CATALOG[typedId];
    this.avengers.applySuitToRig(typedId, entity.rig);
    entity.rig.root.scale.set(spec.scale, spec.scale, spec.scale);
  }

  private syncVehicleVisual(entity: RemoteAvatarEntity, specId: string | null, color: string | null) {
    if (entity.vehicleRig) {
      entity.root.remove(entity.vehicleRig.root);
      entity.vehicleRig = null;
    }
    entity.vehicleSpecId = specId;
    entity.vehicleColor = color;
    if (!specId || !VEHICLE_CATALOG[specId]) return;
    const spec = VEHICLE_CATALOG[specId];
    const rig = createVehicleRig(spec, color || spec.defaultColor);
    entity.vehicleRig = rig;
    entity.root.add(rig.root);
  }

  private refreshNameTag(entity: RemoteAvatarEntity) {
    const key = `${entity.latest.name}|${entity.latest.hp}|${entity.latest.isHost ? 1 : 0}`;
    if (key === entity.labelCacheKey) return;
    entity.labelCacheKey = key;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 68;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 68);
      ctx.fillStyle = 'rgba(9, 9, 11, 0.84)';
      ctx.fillRect(14, 6, 228, 54);
      ctx.strokeStyle = entity.latest.isHost ? '#f59e0b' : '#22d3ee';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 6, 228, 54);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(entity.latest.name.slice(0, 16), 128, 25);

      const pct = Math.max(0, Math.min(1, entity.latest.hp / Math.max(1, entity.latest.maxHp)));
      ctx.fillStyle = '#27272a';
      ctx.fillRect(28, 43, 200, 9);
      ctx.fillStyle = pct > 0.35 ? '#22c55e' : '#ef4444';
      ctx.fillRect(28, 43, Math.round(200 * pct), 9);
    }

    const mat = entity.nameSprite.material as THREE.SpriteMaterial;
    if (mat.map) mat.map.dispose();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    mat.map = tex;
    mat.needsUpdate = true;
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) {
          const sm = mt as THREE.SpriteMaterial;
          if (sm.map) sm.map.dispose();
        }
      }
    });
  }
}
