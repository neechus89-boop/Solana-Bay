import * as THREE from 'three';
import { WEAPON_CATALOG, WeaponId, WeaponInventorySlot } from './types';
import { NPCEntity, NPCManager } from './NPCManager';
import { VehicleManager } from './VehicleManager';
import { AudioManager } from './AudioManager';

interface TracerBeam {
  line: THREE.Line;
  life: number;
}

export class WeaponManager {
  public slots: Record<WeaponId, WeaponInventorySlot>;
  public equipped: WeaponId = 'pistol';
  public reloading = false;
  public reloadTimer = 0;

  private fireCooldown = 0;
  private tracers: TracerBeam[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.slots = {
      unarmed: { id: 'unarmed', owned: true, ammoInMag: 0, ammoReserve: 0 },
      stun_baton: { id: 'stun_baton', owned: true, ammoInMag: 20, ammoReserve: 40 },
      pistol: { id: 'pistol', owned: true, ammoInMag: 12, ammoReserve: 48 },
      shotgun: { id: 'shotgun', owned: false, ammoInMag: 6, ammoReserve: 18 },
      smg: { id: 'smg', owned: false, ammoInMag: 30, ammoReserve: 90 },
      rifle: { id: 'rifle', owned: false, ammoInMag: 28, ammoReserve: 84 },
    };
  }

  public getCurrentSlot(): WeaponInventorySlot {
    return this.slots[this.equipped];
  }

  public equip(id: WeaponId): boolean {
    if (!this.slots[id]?.owned) return false;
    this.equipped = id;
    this.reloading = false;
    this.reloadTimer = 0;
    return true;
  }

  public cycleWeapon(dir: 1 | -1): WeaponId {
    const order: WeaponId[] = ['unarmed', 'stun_baton', 'pistol', 'shotgun', 'smg', 'rifle'];
    const owned = order.filter((id) => this.slots[id].owned);
    const idx = owned.indexOf(this.equipped);
    const next = owned[(idx + dir + owned.length) % owned.length];
    this.equip(next);
    return next;
  }

  public startReload(): boolean {
    const spec = WEAPON_CATALOG[this.equipped];
    const slot = this.slots[this.equipped];
    if (spec.magSize <= 0 || this.reloading) return false;
    if (slot.ammoInMag >= spec.magSize || slot.ammoReserve <= 0) return false;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    return true;
  }

  public tryFire(
    origin: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    npcManager: NPCManager,
    vehicleManager: VehicleManager,
    audio: AudioManager,
    onShotFired: (nonLethal: boolean, hitNPC: NPCEntity | null, neutralized: boolean) => void
  ): boolean {
    if (this.fireCooldown > 0 || this.reloading) return false;
    const spec = WEAPON_CATALOG[this.equipped];
    const slot = this.slots[this.equipped];

    if (spec.magSize > 0) {
      if (slot.ammoInMag <= 0) {
        this.startReload();
        return false;
      }
      slot.ammoInMag--;
    }

    this.fireCooldown = 1 / spec.fireRate;
    audio.playWeaponFire(this.equipped);

    const aimDir = new THREE.Vector3();
    camera.getWorldDirection(aimDir).normalize();

    let hitNPC: NPCEntity | null = null;
    let neutralized = false;

    for (let p = 0; p < spec.pellets; p++) {
      const dir = aimDir.clone();
      if (spec.spread > 0) {
        dir.x += (Math.random() - 0.5) * spec.spread;
        dir.y += (Math.random() - 0.5) * spec.spread;
        dir.z += (Math.random() - 0.5) * spec.spread;
        dir.normalize();
      }

      let hitDist = spec.range;
      let targetNPC: NPCEntity | null = null;

      // Check NPC sphere/cylinder intersection along ray
      for (const npc of npcManager.npcs) {
        if (npc.stunnedTimer > 0) continue;
        const toNpc = new THREE.Vector3(npc.x - origin.x, npc.y + 1.05 - origin.y, npc.z - origin.z);
        const proj = toNpc.dot(dir);
        if (proj < 0.2 || proj > hitDist) continue;
        const closest = toNpc.sub(dir.clone().multiplyScalar(proj));
        if (closest.lengthSq() < 0.52 * 0.52) {
          hitDist = proj;
          targetNPC = npc;
        }
      }

      if (targetNPC) {
        hitNPC = targetNPC;
        const killed = npcManager.damageNPC(targetNPC, spec.damage, spec.nonLethal);
        if (killed) neutralized = true;
        audio.playUIClick('hit');
      } else {
        // Check vehicle hits
        for (const v of vehicleManager.vehicles) {
          if (v === vehicleManager.playerVehicle) continue;
          const toVeh = new THREE.Vector3(v.x - origin.x, v.y + 0.9 - origin.y, v.z - origin.z);
          const proj = toVeh.dot(dir);
          if (proj < 0.5 || proj > hitDist) continue;
          const closest = toVeh.sub(dir.clone().multiplyScalar(proj));
          if (closest.lengthSq() < 1.6 * 1.6) {
            hitDist = proj;
            v.health = Math.max(10, v.health - spec.damage * 0.4);
            audio.playUIClick('hit');
            break;
          }
        }
      }

      if (this.equipped !== 'unarmed') {
        const endPt = origin.clone().addScaledVector(dir, hitDist);
        this.spawnTracer(origin, endPt, spec.color);
      }
    }

    onShotFired(spec.nonLethal, hitNPC, neutralized);
    return true;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: string) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08 });
  }

  public update(dt: number) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const spec = WEAPON_CATALOG[this.equipped];
        const slot = this.slots[this.equipped];
        const needed = spec.magSize - slot.ammoInMag;
        const loaded = Math.min(needed, slot.ammoReserve);
        slot.ammoInMag += loaded;
        slot.ammoReserve -= loaded;
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        const t = this.tracers[i];
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }
}
