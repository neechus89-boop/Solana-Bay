import * as THREE from 'three';
import {
  CharacterRig,
  animateCharacterRig,
  applyAppearanceToRig,
  applyOutfitToRig,
  createCharacterRig,
  setRigWeaponVisual,
} from './models';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_STATS,
  EmoteId,
  InteriorId,
  OUTFIT_CATALOG,
  PlayerAppearance,
  PlayerStats,
  WeaponId,
} from './types';
import { WATER_LEVEL, WorldManager } from './WorldManager';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  crouch: boolean;
  aim: boolean;
  fire: boolean;
}

export class PlayerController {
  public readonly rig: CharacterRig;
  public readonly position = new THREE.Vector3(64, 0, 22);
  public readonly velocity = new THREE.Vector3();
  public yaw = -Math.PI / 2;

  public health = 100;
  public stamina = 100;
  public hunger = 100;
  public readonly maxHunger = 100;

  public stats: PlayerStats = { ...DEFAULT_STATS };
  public appearance: PlayerAppearance = { ...DEFAULT_APPEARANCE };

  public isGrounded = true;
  public isSwimming = false;
  public isCrouching = false;
  public isAiming = false;
  public currentOutfitId = 'coastal_casual';

  // Rich GTA V / VI Animation States
  public activeEmote: EmoteId = 'none';
  private rollTimer = 0;
  private rollDuration = 0.56;
  private rollDirX = 0;
  private rollDirZ = 1;
  private meleeSwingTimer = 0;
  private recoilTimer = 0;
  private splashAccum = 0;

  private animPhase = 0;
  private stepTimer = 0;

  constructor(scene: THREE.Scene) {
    const starter = OUTFIT_CATALOG[0];
    this.rig = createCharacterRig({
      jacketColor: starter.jacketColor,
      shirtColor: starter.shirtColor,
      pantsColor: starter.pantsColor,
      shoeColor: starter.shoeColor,
      hairColor: starter.hairColor,
      hatColor: starter.hatColor,
      skinColor: '#dfa986',
    });
    applyAppearanceToRig(this.rig, this.appearance);
    this.rig.root.position.copy(this.position);
    scene.add(this.rig.root);
  }

  public get maxHealth(): number {
    return 100 + this.stats.maxHealthBonus;
  }

  public get maxStamina(): number {
    return 100 + this.stats.maxStaminaBonus;
  }

  public get isRolling(): boolean {
    return this.rollTimer > 0;
  }

  public setOutfit(outfitId: string) {
    const found = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!found) return;
    this.currentOutfitId = found.id;
    applyOutfitToRig(this.rig, found);
  }

  public updateAppearance(partial: Partial<PlayerAppearance>) {
    this.appearance = { ...this.appearance, ...partial };
    applyAppearanceToRig(this.rig, this.appearance);
  }

  public applyStats(stats: PlayerStats) {
    this.stats = { ...DEFAULT_STATS, ...stats };
    this.health = Math.min(this.maxHealth, this.health);
    this.stamina = Math.min(this.maxStamina, this.stamina);
  }

  public setEmote(emote: EmoteId) {
    this.activeEmote = this.activeEmote === emote ? 'none' : emote;
  }

  public triggerDodgeRoll(cameraYaw: number): boolean {
    if (this.rollTimer > 0 || this.isSwimming || !this.isGrounded || this.stamina < 18) return false;
    this.stamina = Math.max(0, this.stamina - 18);
    this.rollTimer = this.rollDuration;
    this.activeEmote = 'none';
    const spd = Math.hypot(this.velocity.x, this.velocity.z);
    if (spd > 1.2) {
      this.rollDirX = this.velocity.x / spd;
      this.rollDirZ = this.velocity.z / spd;
    } else {
      this.rollDirX = -Math.sin(cameraYaw);
      this.rollDirZ = -Math.cos(cameraYaw);
    }
    this.yaw = Math.atan2(this.rollDirX, this.rollDirZ);
    return true;
  }

  public triggerWeaponAnimation(isMelee: boolean) {
    this.activeEmote = 'none';
    if (isMelee) {
      this.meleeSwingTimer = 0.34;
    } else {
      this.recoilTimer = 0.16;
    }
  }

  public setWeaponVisual(weaponId: WeaponId) {
    setRigWeaponVisual(this.rig, weaponId);
  }

  public setVisible(visible: boolean) {
    this.rig.root.visible = visible;
  }

  public teleport(x: number, y: number, z: number, yaw?: number) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.rollTimer = 0;
    if (yaw !== undefined) this.yaw = yaw;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
  }

  public takeDamage(amount: number): boolean {
    this.health = Math.max(0, this.health - amount);
    return this.health <= 0;
  }

  public heal(amount: number) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  public feed(hungerRestore: number, healthRestore = 0, staminaRestore = 0) {
    this.hunger = Math.min(this.maxHunger, this.hunger + hungerRestore);
    this.health = Math.min(this.maxHealth, this.health + healthRestore);
    this.stamina = Math.min(this.maxStamina, this.stamina + staminaRestore);
  }

  public update(
    dt: number,
    input: InputState,
    cameraYaw: number,
    world: WorldManager,
    audio: AudioManager,
    insideInterior: InteriorId | null,
    isReloading = false,
    vfx?: VFXManager
  ) {
    // Slow realistic hunger decay
    this.hunger = Math.max(0, this.hunger - dt * 0.065);
    if (this.hunger <= 5) {
      this.stamina = Math.min(this.stamina, 35);
    }

    if (this.meleeSwingTimer > 0) this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
    if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);

    const groundY = world.groundHeightAt(this.position.x, this.position.z, insideInterior);
    const liveWaterY = insideInterior ? WATER_LEVEL : world.getWaterSurfaceHeightAt(this.position.x, this.position.z);
    this.isSwimming = !insideInterior && groundY < liveWaterY - 0.52;
    this.isCrouching = !this.isSwimming && !this.isRolling && input.crouch;
    this.isAiming = !this.isSwimming && !this.isRolling && input.aim;

    const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasInput = moveX !== 0 || moveZ !== 0;

    // Moving cancels active emote
    if (hasInput || input.jump || input.aim || input.fire) {
      this.activeEmote = 'none';
    }

    // Combat Dodge Roll override
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
      const rollSpeed = 9.8;
      this.velocity.x = this.rollDirX * rollSpeed;
      this.velocity.z = this.rollDirZ * rollSpeed;
      const resolved = world.resolveCircleCollision(
        this.position.x + this.velocity.x * dt,
        this.position.y,
        this.position.z + this.velocity.z * dt,
        0.48,
        insideInterior
      );
      this.position.x = resolved.x;
      this.position.z = resolved.z;
      this.position.y = groundY;

      animateCharacterRig(this.rig, this.animPhase, 0, {
        crouching: false,
        swimming: false,
        aiming: false,
        jumping: false,
        rollProgress: 1 - this.rollTimer / this.rollDuration,
      });
      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.y = this.yaw;
      return;
    }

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

    const wantsSprint = input.sprint && hasInput && !this.isCrouching && !this.isAiming && this.stamina > 3;
    const sprintSpeed = 10.4 + this.stats.sprintBonus;
    const targetSpeed = this.isSwimming
      ? wantsSprint
        ? 5.5
        : 3.5
      : this.isCrouching
      ? 3.2
      : this.isAiming
      ? 3.9
      : wantsSprint
      ? sprintSpeed
      : 5.9;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 18);
    } else {
      const recovery = hasInput ? 10 : 22;
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * recovery);
    }

    const targetVx = hasInput ? dirX * targetSpeed : 0;
    const targetVz = hasInput ? dirZ * targetSpeed : 0;

    const accelLambda = this.isGrounded ? 13.5 : 4.2;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, accelLambda, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, accelLambda, dt);

    if (this.isSwimming) {
      const swimSurface = liveWaterY - 0.52;
      this.position.y = THREE.MathUtils.damp(this.position.y, swimSurface, 7.5, dt);
      this.velocity.y = 0;
      this.isGrounded = true;
      if (vfx) {
        this.splashAccum += dt;
        const interval = hasInput ? 0.16 : 0.48;
        if (this.splashAccum > interval) {
          this.splashAccum = 0;
          vfx.spawnWaterSplash(this.position.x, liveWaterY + 0.06, this.position.z);
        }
      }
    } else {
      if (input.jump && this.isGrounded && !this.isCrouching) {
        this.velocity.y = 7.6;
        this.isGrounded = false;
      }
      this.velocity.y -= 20.5 * dt;
      this.position.y += this.velocity.y * dt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.velocity.y = 0;
        this.isGrounded = true;
      }
    }

    const nextX = this.position.x + this.velocity.x * dt;
    const nextZ = this.position.z + this.velocity.z * dt;
    const resolved = world.resolveCircleCollision(nextX, this.position.y, nextZ, 0.48, insideInterior);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    if (this.isAiming) {
      const aimYaw = Math.atan2(fwdX, fwdZ);
      this.yaw = lerpAngle(this.yaw, aimYaw, 1 - Math.exp(-16 * dt));
    } else if (hasInput) {
      const desiredYaw = Math.atan2(dirX, dirZ);
      this.yaw = lerpAngle(this.yaw, desiredYaw, 1 - Math.exp(-12 * dt));
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const speedRatio = horizSpeed / 9.5;
    if (horizSpeed > 0.35) {
      this.animPhase += dt * (this.isSwimming ? 5.6 : 6.5 + speedRatio * 7.8);
      if (this.isGrounded && !this.isSwimming) {
        this.stepTimer += dt * (wantsSprint ? 2.6 : 1.7);
        if (this.stepTimer >= 0.62) {
          this.stepTimer = 0;
          audio.playFootstep();
        }
      }
    } else {
      this.animPhase += dt * 1.65;
    }

    animateCharacterRig(this.rig, this.animPhase, speedRatio, {
      crouching: this.isCrouching,
      swimming: this.isSwimming,
      aiming: this.isAiming,
      jumping: !this.isGrounded,
      emote: this.activeEmote,
      meleeSwing: this.meleeSwingTimer > 0 ? 1 - this.meleeSwingTimer / 0.34 : 0,
      recoil: this.recoilTimer > 0 ? this.recoilTimer / 0.16 : 0,
      reloading: isReloading,
    });

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
  }
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
