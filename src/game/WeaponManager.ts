import * as THREE from 'three';
import { WEAPON_CATALOG, WeaponId, WeaponInventorySlot } from './types';
import { NPCEntity, NPCManager } from './NPCManager';
import { VehicleManager } from './VehicleManager';
import { AudioManager } from './AudioManager';
import { WorldManager } from './WorldManager';
import { VFXManager } from './VFXManager';
import type { DinoManager } from './DinoManager';

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ActiveGrenade {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fuse: number;
}

export class WeaponManager {
  public slots: Record<WeaponId, WeaponInventorySlot>;
  public equipped: WeaponId = 'pistol';
  public carriedGuns: WeaponId[] = ['pistol']; // Grounded max: 1 sidearm + 1 heavy gun visibly carried!
  public trunkGuns: WeaponId[] = ['shotgun']; // Extra owned heavy gear stored in vehicle trunk!
  public reloading = false;
  public reloadTimer = 0;
  public grenadeCount = 6;
  public weaponBloom = 0;

  private fireCooldown = 0;
  private tracers: TracerBeam[] = [];
  private grenades: ActiveGrenade[] = [];
  private scene: THREE.Scene;

  // Shared geometry + pre-allocated scratch vectors for zero-GC 60FPS combat
  private readonly _tracerGeo = new THREE.CylinderGeometry(0.022, 0.011, 1, 5);
  private readonly _upAxis = new THREE.Vector3(0, 1, 0);
  private readonly _aimDir = new THREE.Vector3();
  private readonly _rayDir = new THREE.Vector3();
  private readonly _toTarget = new THREE.Vector3();
  private readonly _closest = new THREE.Vector3();
  private readonly _endPt = new THREE.Vector3();
  private readonly _tracerMid = new THREE.Vector3();
  private readonly _tracerDir = new THREE.Vector3();
  private readonly _tracerQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.slots = {
      unarmed: { id: 'unarmed', owned: true, ammoInMag: 0, ammoReserve: 0 },
      stun_baton: { id: 'stun_baton', owned: true, ammoInMag: 20, ammoReserve: 40 },
      pistol: { id: 'pistol', owned: true, ammoInMag: 12, ammoReserve: 48 },
      shotgun: { id: 'shotgun', owned: true, ammoInMag: 6, ammoReserve: 24 },
      smg: { id: 'smg', owned: false, ammoInMag: 30, ammoReserve: 90 },
      rifle: { id: 'rifle', owned: false, ammoInMag: 28, ammoReserve: 84 },
    };
  }

  public isHeavyGun(id: WeaponId): boolean {
    return id === 'shotgun' || id === 'smg' || id === 'rifle';
  }

  public isFirearm(id: WeaponId): boolean {
    return id === 'pistol' || this.isHeavyGun(id);
  }

  public canCarryOnPerson(id: WeaponId): boolean {
    if (!this.isFirearm(id)) return true;
    return this.carriedGuns.includes(id);
  }

  public moveWeaponToTrunk(id: WeaponId): { ok: boolean; message: string } {
    if (!this.isFirearm(id) || !this.carriedGuns.includes(id)) {
      return { ok: false, message: 'Only carried firearms can be stored in the trunk.' };
    }
    this.carriedGuns = this.carriedGuns.filter((w) => w !== id);
    if (!this.trunkGuns.includes(id)) this.trunkGuns.push(id);
    if (this.equipped === id) this.equipped = this.carriedGuns[0] || 'unarmed';
    return { ok: true, message: `Stashed ${WEAPON_CATALOG[id].name} inside the vehicle trunk.` };
  }

  public retrieveWeaponFromTrunk(id: WeaponId): { ok: boolean; message: string } {
    if (!this.trunkGuns.includes(id) || !this.slots[id]?.owned) {
      return { ok: false, message: 'Weapon not in trunk.' };
    }
    // Enforce grounded limit: max 1 sidearm + 1 heavy gun on person (swap existing heavy gun back into trunk!)
    if (this.isHeavyGun(id)) {
      const existingHeavy = this.carriedGuns.find((w) => this.isHeavyGun(w));
      if (existingHeavy) {
        this.carriedGuns = this.carriedGuns.filter((w) => w !== existingHeavy);
        if (!this.trunkGuns.includes(existingHeavy)) this.trunkGuns.push(existingHeavy);
      }
    }
    this.trunkGuns = this.trunkGuns.filter((w) => w !== id);
    if (!this.carriedGuns.includes(id)) this.carriedGuns.push(id);
    this.equip(id);
    return { ok: true, message: `Equipped ${WEAPON_CATALOG[id].name} from vehicle trunk!` };
  }

  public onWeaponPurchased(id: WeaponId) {
    if (!this.isFirearm(id)) return;
    const hasHeavy = this.carriedGuns.some((w) => this.isHeavyGun(w));
    if (this.isHeavyGun(id) && hasHeavy) {
      if (!this.trunkGuns.includes(id)) this.trunkGuns.push(id);
    } else if (!this.carriedGuns.includes(id)) {
      this.carriedGuns.push(id);
    }
  }

  public getCurrentSlot(): WeaponInventorySlot {
    return this.slots[this.equipped];
  }

  public getRecoilForEquipped(isAiming: boolean): { pitch: number; yaw: number } {
    const aimScale = isAiming ? 0.62 : 1.0;
    const yawJitter = (Math.random() - 0.5) * 0.012 * aimScale;
    switch (this.equipped) {
      case 'shotgun':
        return { pitch: 0.068 * aimScale, yaw: yawJitter * 2.2 };
      case 'rifle':
        return { pitch: 0.028 * aimScale, yaw: yawJitter * 1.4 };
      case 'smg':
        return { pitch: 0.018 * aimScale, yaw: yawJitter * 1.6 };
      case 'pistol':
        return { pitch: 0.032 * aimScale, yaw: yawJitter };
      default:
        return { pitch: 0.012, yaw: 0 };
    }
  }

  public equip(id: WeaponId): boolean {
    if (!this.slots[id]?.owned) return false;
    if (this.isFirearm(id) && !this.carriedGuns.includes(id)) {
      return false;
    }
    this.equipped = id;
    this.reloading = false;
    this.reloadTimer = 0;
    this.weaponBloom = 0;
    return true;
  }

  public cycleWeapon(dir: 1 | -1): WeaponId {
    const order: WeaponId[] = ['unarmed', 'stun_baton', 'pistol', 'shotgun', 'smg', 'rifle'];
    const available = order.filter((id) => this.slots[id].owned && this.canCarryOnPerson(id));
    const idx = Math.max(0, available.indexOf(this.equipped));
    const next = available[(idx + dir + available.length) % available.length];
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

  public throwGrenade(origin: THREE.Vector3, camera: THREE.PerspectiveCamera): boolean {
    if (this.grenadeCount <= 0) return false;
    this.grenadeCount--;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir).normalize();
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({ color: '#365314', roughness: 0.55, metalness: 0.45 })
    );
    mesh.position.copy(origin).addScaledVector(dir, 0.7);
    this.scene.add(mesh);
    const vel = dir.multiplyScalar(22);
    vel.y += 6.2;
    this.grenades.push({ mesh, vel, fuse: 1.85 });
    return true;
  }

  public tryFire(
    origin: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    npcManager: NPCManager,
    vehicleManager: VehicleManager,
    audio: AudioManager,
    onShotFired: (
      nonLethal: boolean,
      hitNPC: NPCEntity | null,
      neutralized: boolean,
      hitVehicle?: { category: import('./types').VehicleCategory; destroyed: boolean; x: number; z: number } | null,
      hitMarkerColor?: 'white' | 'yellow' | 'red' | 'gold' | null,
      wildlifeHunt?: { label: string; reward: number } | null,
      dinoFlee?: { dinoName: string; killed: boolean; fledCount: number } | null,
      isCrit?: boolean
    ) => void,
    world?: WorldManager,
    dinoManager?: DinoManager,
    vfx?: VFXManager,
    onRemoteRay?: (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, weaponId: WeaponId) => number | null,
    isAiming = false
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

    const isMelee = this.equipped === 'unarmed' || this.equipped === 'stun_baton';
    if (!isMelee) {
      const bloomGain = this.equipped === 'shotgun' ? 0.34 : this.equipped === 'rifle' ? 0.16 : 0.12;
      this.weaponBloom = Math.min(1, this.weaponBloom + (isAiming ? bloomGain * 0.55 : bloomGain));
    }

    camera.getWorldDirection(this._aimDir).normalize();

    let hitNPC: NPCEntity | null = null;
    let neutralized = false;
    let anyCrit = false;
    let hitVehInfo: { category: import('./types').VehicleCategory; destroyed: boolean; x: number; z: number } | null = null;
    let wildlifeHunt: { label: string; reward: number } | null = null;
    let dinoFlee: { dinoName: string; killed: boolean; fledCount: number } | null = null;
    let remoteSent = false;

    const effectiveSpread = (spec.spread + this.weaponBloom * 0.025) * (isAiming ? 0.45 : 1.0);
    const npcHitRadiusSq = isMelee ? 0.95 * 0.95 : 0.54 * 0.54;

    for (let p = 0; p < spec.pellets; p++) {
      this._rayDir.copy(this._aimDir);
      if (effectiveSpread > 0) {
        this._rayDir.x += (Math.random() - 0.5) * effectiveSpread;
        this._rayDir.y += (Math.random() - 0.5) * effectiveSpread;
        this._rayDir.z += (Math.random() - 0.5) * effectiveSpread;
        this._rayDir.normalize();
      }

      let hitDist = spec.range;
      let targetNPC: NPCEntity | null = null;
      let hitHead = false;
      let hitSurface = false;

      // 1. Check NPC head & torso intersection along ray
      for (const npc of npcManager.npcs) {
        if (npc.stunnedTimer > 0 || npc.isDormant) continue;

        // Head hitbox check (y + 1.66) for firearm headshots
        if (!isMelee) {
          this._toTarget.set(npc.x - origin.x, npc.y + 1.66 - origin.y, npc.z - origin.z);
          const headProj = this._toTarget.dot(this._rayDir);
          if (headProj >= 0.25 && headProj <= hitDist) {
            this._closest.copy(this._toTarget).addScaledVector(this._rayDir, -headProj);
            if (this._closest.lengthSq() < 0.26 * 0.26) {
              hitDist = headProj;
              targetNPC = npc;
              hitHead = true;
              continue;
            }
          }
        }

        // Torso / body hitbox check
        this._toTarget.set(npc.x - origin.x, npc.y + 1.05 - origin.y, npc.z - origin.z);
        const proj = this._toTarget.dot(this._rayDir);
        if (proj < 0.15 || proj > hitDist) continue;
        this._closest.copy(this._toTarget).addScaledVector(this._rayDir, -proj);
        if (this._closest.lengthSq() < npcHitRadiusSq) {
          hitDist = proj;
          targetNPC = npc;
          hitHead = false;
        }
      }

      if (targetNPC) {
        hitNPC = targetNPC;
        const dmg = hitHead ? Math.round(spec.damage * 1.75) : spec.damage;
        if (hitHead) anyCrit = true;
        const killed = npcManager.damageNPC(targetNPC, dmg, spec.nonLethal);
        if (killed) neutralized = true;
        // Tactile stagger knockback impulse on hit NPC
        if (!killed) {
          targetNPC.bumpTimer = isMelee ? 0.34 : 0.2;
          const kbForce = isMelee ? 7.2 : 3.8;
          targetNPC.bumpVx = this._rayDir.x * kbForce;
          targetNPC.bumpVz = this._rayDir.z * kbForce;
        }
        vfx?.spawnImpactSparks(
          origin.x + this._rayDir.x * hitDist,
          origin.y + this._rayDir.y * hitDist,
          origin.z + this._rayDir.z * hitDist,
          hitHead ? '#facc15' : spec.nonLethal ? '#38bdf8' : '#f87171',
          hitHead ? 8 : 4
        );
        audio.playUIClick(hitHead ? 'mission' : 'hit');
      } else {
        // 2. Check Fjordur Dinosaurs (Rule 2: On-foot attack triggers FLEE + herd scatter)
        const dinoHit =
          dinoManager && vfx
            ? dinoManager.raycastHitByPlayerOnFoot(origin, this._rayDir, hitDist, spec.damage, origin, audio, vfx)
            : null;
        if (dinoHit) {
          dinoFlee = dinoHit;
          audio.playUIClick('hit');
        } else {
          // 3. Check Leonida Wildlife hunting hits!
          const wild = world?.leonidaExpansion?.tryHuntNearestWildlife(origin, this._rayDir, hitDist);
          if (wild) {
            wildlifeHunt = { label: wild.label, reward: wild.reward };
            audio.playUIClick('hit');
          } else {
            // 4. Check vehicle hits (can disable rival company vehicles to manipulate stocks!)
            let hitVehicle = false;
            for (const v of vehicleManager.vehicles) {
              if (v === vehicleManager.playerVehicle) continue;
              this._toTarget.set(v.x - origin.x, v.y + 0.9 - origin.y, v.z - origin.z);
              const proj = this._toTarget.dot(this._rayDir);
              if (proj < 0.5 || proj > hitDist) continue;
              this._closest.copy(this._toTarget).addScaledVector(this._rayDir, -proj);
              if (this._closest.lengthSq() < 1.65 * 1.65) {
                hitDist = proj;
                hitVehicle = true;
                v.health = Math.max(10, v.health - spec.damage * 0.85);
                const nowDestroyed = v.health <= 18 && !v.destroyedStockReported;
                if (nowDestroyed) v.destroyedStockReported = true;
                hitVehInfo = { category: v.spec.category, destroyed: nowDestroyed, x: v.x, z: v.z };
                vfx?.spawnImpactSparks(
                  origin.x + this._rayDir.x * hitDist,
                  origin.y + this._rayDir.y * hitDist,
                  origin.z + this._rayDir.z * hitDist,
                  '#fbbf24',
                  6
                );
                audio.playUIClick('hit');
                break;
              }
            }

            // 5. Check terrain surface impact along ray when shooting ground/slopes
            if (!hitVehicle && !isMelee && world && vfx) {
              const steps = 6;
              const stepLen = hitDist / steps;
              for (let s = 1; s <= steps; s++) {
                const d = stepLen * s;
                const sx = origin.x + this._rayDir.x * d;
                const sy = origin.y + this._rayDir.y * d;
                const sz = origin.z + this._rayDir.z * d;
                const gy = world.groundHeightAt(sx, sz);
                if (sy <= gy + 0.12) {
                  hitDist = d;
                  hitSurface = true;
                  vfx.spawnImpactSparks(sx, Math.max(gy + 0.08, sy), sz, '#e4e4e7', 4);
                  vfx.spawnSandDust(sx, Math.max(gy + 0.05, sy), sz);
                  break;
                }
              }
            }
          }
        }
      }

      void hitSurface;

      if (!remoteSent && onRemoteRay) {
        remoteSent = true;
        const remoteDist = onRemoteRay(origin, this._aimDir, hitDist, this.equipped);
        if (remoteDist !== null && remoteDist < hitDist) {
          hitDist = remoteDist;
        }
      }

      if (!isMelee) {
        this._endPt.copy(origin).addScaledVector(this._rayDir, hitDist);
        this.spawnTracer(origin, this._endPt, anyCrit ? '#facc15' : spec.color);
      }
    }

    // 4-Color Tactical Hit Marker: Gold (Headshot Crit), Yellow (non-lethal KO), Red (kill/hunt), White (hit)
    let hitMarkerColor: 'white' | 'yellow' | 'red' | 'gold' | null = null;
    if (anyCrit) {
      hitMarkerColor = 'gold';
    } else if (wildlifeHunt) {
      hitMarkerColor = 'red';
    } else if (dinoFlee) {
      hitMarkerColor = dinoFlee.killed ? 'red' : 'yellow';
    } else if (hitNPC) {
      hitMarkerColor = spec.nonLethal ? 'yellow' : neutralized ? 'red' : 'white';
    } else if (hitVehInfo) {
      hitMarkerColor = hitVehInfo.destroyed ? 'red' : 'white';
    }

    onShotFired(spec.nonLethal, hitNPC, neutralized, hitVehInfo, hitMarkerColor, wildlifeHunt, dinoFlee, anyCrit);
    return true;
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: string) {
    this._tracerDir.subVectors(end, start);
    const len = this._tracerDir.length();
    if (len < 0.25) return;
    this._tracerDir.divideScalar(len);
    this._tracerMid.addVectors(start, end).multiplyScalar(0.5);
    this._tracerQuat.setFromUnitVectors(this._upAxis, this._tracerDir);

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._tracerGeo, mat);
    mesh.position.copy(this._tracerMid);
    mesh.quaternion.copy(this._tracerQuat);
    mesh.scale.set(1, len, 1);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.065, maxLife: 0.065 });
  }

  public update(
    dt: number,
    world?: WorldManager,
    vfx?: VFXManager,
    audio?: AudioManager,
    onGrenadeExplode?: (x: number, y: number, z: number) => void
  ) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.weaponBloom > 0) {
      this.weaponBloom = Math.max(0, this.weaponBloom - dt * 2.8);
    }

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

    // Update arcing 3D Frag Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 21 * dt;
      g.mesh.position.addScaledVector(g.vel, dt);
      g.mesh.rotation.x += dt * 8;
      g.mesh.rotation.z += dt * 6;
      const gy = world ? world.groundHeightAt(g.mesh.position.x, g.mesh.position.z) : 0;
      if (g.mesh.position.y < gy + 0.14) {
        g.mesh.position.y = gy + 0.14;
        g.vel.y = Math.abs(g.vel.y) * 0.36;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }
      if (g.fuse <= 0) {
        const bx = g.mesh.position.x;
        const by = g.mesh.position.y;
        const bz = g.mesh.position.z;
        this.scene.remove(g.mesh);
        g.mesh.geometry.dispose();
        (g.mesh.material as THREE.Material).dispose();
        this.grenades.splice(i, 1);
        vfx?.spawnExplosion(bx, by, bz);
        audio?.playExplosion();
        onGrenadeExplode?.(bx, by, bz);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.05, (t.life / t.maxLife) * 0.92);
      }
    }
  }
}

