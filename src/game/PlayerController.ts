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
  ProtagonistId,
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
  webSwing?: boolean;
  webZip?: boolean;
}

export class PlayerController {
  public rig: CharacterRig;
  public readonly spiderRig: CharacterRig;
  public readonly mayaRig: CharacterRig;
  public readonly sheruRig: CharacterRig;
  public protagonist: ProtagonistId = 'spiderman';
  public partnerCalledIn = false;
  public readonly partnerPos = new THREE.Vector3(154, 0, 14);
  public partnerYaw = 0;
  private partnerAnimPhase = 0;
  private heroSavedPos: Record<ProtagonistId, { pos: THREE.Vector3; yaw: number }> = {
    spiderman: { pos: new THREE.Vector3(152, 0, 18), yaw: Math.PI / 2 },
    maya: { pos: new THREE.Vector3(154, 0, 14), yaw: Math.PI / 2 },
    sheru_bhai: { pos: new THREE.Vector3(148, 0, 22), yaw: Math.PI / 2 },
  };

  public readonly position = new THREE.Vector3(152, 0, 18); // Start right at the Neon Boardwalk!
  public readonly velocity = new THREE.Vector3();
  public yaw = Math.PI / 2;

  public health = 100;
  public overheal = 0;
  public readonly maxOverheal = 50;
  public stamina = 100;
  public hunger = 100;
  public readonly maxHunger = 100;

  // State of Leonida Dynamic Body, Hygiene & Disguise RPG Stats
  public muscle = 28; // 0..100 (Gym / Basketball visibly adds muscle & boosts health/stamina)
  public weight = 48; // 0..100 (Eating increases weight; workouts burn excess weight)
  public fatigue = 10; // 0..100 (Grows over days awake; sleep clears to 0)
  public hairGrowth = 22; // 0..100 (Grows in real time; Barbershop trims back down)
  public wearingMask = false;
  public isProne = false;

  public stats: PlayerStats = { ...DEFAULT_STATS };
  public appearance: PlayerAppearance = { ...DEFAULT_APPEARANCE };

  public isGrounded = true;
  public isSwimming = false;
  public isCrouching = false;
  public isAiming = false;
  public currentOutfitId = 'coastal_casual';

  // Spider-Man Powers: Wall-Sticking, Climbing, 3D Web-Swinging & Web-Zipping
  public isWallClimbing = false;
  public wallNormalX = 0;
  public wallNormalZ = 1;
  public wallTopY = 0;
  private wallDetachCooldown = 0;

  public isWebSwinging = false;
  public isWebZipping = false;
  public isRidingKong = false;
  public isRidingDrake = false;
  public webZippingToKong = false;
  public readonly webAnchor = new THREE.Vector3();
  private webLength = 22;
  private webZipTimer = 0;
  private webSwingHoldPrev = false;
  private airJumpReleased = false;
  private webSwingSide: -1 | 1 = 1;
  private flipTimer = 0;
  private flipDuration = 0.64;

  // Visible 3D Silk Web-Line Meshes (left & right wrist strands!)
  private webLineMain: THREE.Mesh;
  private webLineAux: THREE.Mesh;
  private webAnchorKnot: THREE.Mesh;
  private _wristWorldL = new THREE.Vector3();
  private _wristWorldR = new THREE.Vector3();
  private _tmpDir = new THREE.Vector3();
  private _tmpMid = new THREE.Vector3();
  private _upAxis = new THREE.Vector3(0, 1, 0);

  // Rich Animation States
  public activeEmote: EmoteId = 'none';
  private rollTimer = 0;
  private rollDuration = 0.56;
  private rollDirX = 0;
  private rollDirZ = 1;
  private meleeSwingTimer = 0;
  private meleeComboStep = 0;
  private meleeComboResetTimer = 0;
  private recoilTimer = 0;
  private splashAccum = 0;

  private animPhase = 0;
  private stepTimer = 0;
  public externalDeckY: number | null = null;
  public suitJumpMult = 1;
  public suitSpeedMult = 1;

  constructor(scene: THREE.Scene) {
    const starter = OUTFIT_CATALOG[0];
    // Hero 1: Full 3D Spider-Man Suit Rig (matte crimson webbed suit + spider emblem + sculpted white eyes + wrist web-shooters!)
    this.spiderRig = createCharacterRig({
      jacketColor: '#c81d25',
      shirtColor: '#c81d25',
      pantsColor: '#1d4ed8',
      shoeColor: '#c81d25',
      hairColor: starter.hairColor,
      hatColor: null,
      skinColor: '#c81d25',
      isSpiderMan: true,
    });
    this.spiderRig.root.position.copy(this.position);
    scene.add(this.spiderRig.root);

    // Hero 2: Maya Vance — Grounded Vice City Street Partner with full customizable disguise outfits!
    this.mayaRig = createCharacterRig({
      jacketColor: '#ec4899',
      shirtColor: '#06b6d4',
      pantsColor: '#18181b',
      shoeColor: '#f8fafc',
      hairColor: '#1c1917',
      hatColor: null,
      skinColor: '#d9a480',
      isSpiderMan: false,
    });
    this.mayaRig.root.position.copy(this.partnerPos);
    scene.add(this.mayaRig.root);

    // Hero 3: Sheru Bhai — White Lion Syndicate Boss in Crisp White 3-Piece Suit, Aviators & Gold Cuban Chains!
    this.sheruRig = createCharacterRig({
      jacketColor: '#f5f5f3',
      shirtColor: '#121216',
      pantsColor: '#f5f5f3',
      shoeColor: '#141418',
      hairColor: '#f7f4ee',
      hatColor: null,
      skinColor: '#f7f4ee',
      isSheruBhai: true,
    });
    this.sheruRig.root.position.copy(this.heroSavedPos.sheru_bhai.pos);
    this.sheruRig.root.visible = false;
    scene.add(this.sheruRig.root);

    this.rig = this.spiderRig;

    // Visible 3D Taut Silk Web Strands (cylinder meshes so they stay crisp & visible at any angle/resolution!)
    const silkGeo = new THREE.CylinderGeometry(0.028, 0.022, 1, 6);
    const silkMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#e2e8f0',
      emissiveIntensity: 0.35,
      roughness: 0.72,
      metalness: 0.0,
    });
    this.webLineMain = new THREE.Mesh(silkGeo, silkMat);
    this.webLineMain.visible = false;
    this.webLineMain.frustumCulled = false;

    this.webLineAux = new THREE.Mesh(silkGeo, silkMat);
    this.webLineAux.visible = false;
    this.webLineAux.frustumCulled = false;

    this.webAnchorKnot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), silkMat);
    this.webAnchorKnot.visible = false;
    scene.add(this.webLineMain, this.webLineAux, this.webAnchorKnot);
  }

  public get maxHealth(): number {
    return (this.protagonist === 'sheru_bhai' ? 150 : 100) + this.stats.maxHealthBonus;
  }

  public get maxStamina(): number {
    return 100 + this.stats.maxStaminaBonus;
  }

  public get isRolling(): boolean {
    return this.rollTimer > 0;
  }

  public get isSpiderFlipping(): boolean {
    return this.flipTimer > 0;
  }

  public setOutfit(outfitId: string) {
    const found = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!found) return;
    this.currentOutfitId = found.id;
    // Apply custom outfit to Maya's grounded rig (and active rig if Maya)
    applyOutfitToRig(this.mayaRig, found);
    if (this.protagonist === 'maya') {
      applyOutfitToRig(this.rig, found);
    }
  }

  public switchProtagonist(target?: ProtagonistId): ProtagonistId {
    const cycle: ProtagonistId[] = ['spiderman', 'maya', 'sheru_bhai'];
    const next: ProtagonistId =
      target ?? cycle[(cycle.indexOf(this.protagonist) + 1) % cycle.length];
    if (next === this.protagonist) return next;

    // Save current hero position so switching feels seamless, and bring next hero right nearby if far!
    this.heroSavedPos[this.protagonist].pos.copy(this.position);
    this.heroSavedPos[this.protagonist].yaw = this.yaw;

    const saved = this.heroSavedPos[next];
    if (saved.pos.distanceTo(this.position) > 65) {
      // Spawn next hero right beside current spot so player never teleports unintentionally far away
      saved.pos.set(this.position.x + 2.2, this.position.y, this.position.z + 1.8);
      saved.yaw = this.yaw;
    }

    const oldPos = this.position.clone();
    const oldYaw = this.yaw;
    this.position.copy(saved.pos);
    this.yaw = saved.yaw;
    this.partnerPos.copy(oldPos);
    this.partnerYaw = oldYaw;

    this.protagonist = next;
    this.rig =
      next === 'spiderman'
        ? this.spiderRig
        : next === 'maya'
        ? this.mayaRig
        : this.sheruRig;

    this.health = Math.min(this.maxHealth, Math.max(this.health, this.protagonist === 'sheru_bhai' ? 150 : 100));
    this.isWebSwinging = false;
    this.isWallClimbing = false;
    this.isWebZipping = false;
    this.webLineMain.visible = false;
    this.webLineAux.visible = false;
    this.webAnchorKnot.visible = false;
    this.velocity.set(0, 0, 0);

    // Show active hero and designated partner rig; keep 3rd inactive hero neatly hidden
    this.spiderRig.root.visible = false;
    this.mayaRig.root.visible = false;
    this.sheruRig.root.visible = false;

    const partnerRig = this.getPartnerRig();
    partnerRig.root.visible = true;
    partnerRig.root.position.copy(this.partnerPos);
    partnerRig.root.rotation.y = this.partnerYaw;

    this.rig.root.visible = true;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
    return next;
  }

  public getPartnerRig(): CharacterRig {
    if (this.protagonist === 'spiderman') return this.mayaRig;
    if (this.protagonist === 'maya') return this.spiderRig;
    return this.mayaRig;
  }

  public summonPartner(world: WorldManager) {
    this.partnerCalledIn = true;
    const rx = this.position.x - Math.sin(this.yaw) * 3.2 + Math.cos(this.yaw) * 2.2;
    const rz = this.position.z - Math.cos(this.yaw) * 3.2 - Math.sin(this.yaw) * 2.2;
    const res = world.resolveCircleCollision(rx, 0, rz, 0.5, null);
    this.partnerPos.set(res.x, world.groundHeightAt(res.x, res.z), res.z);
    this.partnerYaw = this.yaw;
    const pr = this.getPartnerRig();
    pr.root.visible = true;
    pr.root.position.copy(this.partnerPos);
    pr.root.rotation.y = this.partnerYaw;
  }

  public updatePartnerCompanion(dt: number, world: WorldManager, insideInterior: boolean) {
    const pr = this.getPartnerRig();
    pr.root.visible = !insideInterior;
    if (insideInterior) return;

    const dx = this.position.x - this.partnerPos.x;
    const dz = this.position.z - this.partnerPos.z;
    const dist = Math.hypot(dx, dz);

    if (this.partnerCalledIn) {
      if (dist > 45) {
        this.summonPartner(world);
        return;
      }
      if (dist > 3.2) {
        const spd = dist > 12 ? 8.2 : 5.2;
        const nx = dx / dist;
        const nz = dz / dist;
        this.partnerYaw = Math.atan2(nx, nz);
        const res = world.resolveCircleCollision(
          this.partnerPos.x + nx * spd * dt,
          0,
          this.partnerPos.z + nz * spd * dt,
          0.45,
          null
        );
        this.partnerPos.x = res.x;
        this.partnerPos.z = res.z;
        this.partnerPos.y = world.groundHeightAt(res.x, res.z);
        this.partnerAnimPhase += dt * spd * 1.5;
        animateCharacterRig(pr, this.partnerAnimPhase, Math.min(1, spd / 7), {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
        });
      } else {
        this.partnerAnimPhase += dt * 1.6;
        animateCharacterRig(pr, this.partnerAnimPhase, 0, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: false,
        });
      }
    } else {
      this.partnerAnimPhase += dt * 1.4;
      animateCharacterRig(pr, this.partnerAnimPhase, 0, {
        crouching: false,
        swimming: false,
        aiming: false,
        jumping: false,
      });
    }
    pr.root.position.copy(this.partnerPos);
    pr.root.rotation.y = this.partnerYaw;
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
    if (this.rollTimer > 0 || this.isSwimming || !this.isGrounded || this.stamina < 12) return false;
    this.stamina = Math.max(0, this.stamina - 12);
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

  public triggerWebZip(
    cameraYaw: number,
    cameraPitch: number,
    world: WorldManager,
    audio: AudioManager,
    kongTarget?: THREE.Vector3 | null
  ): boolean {
    if (this.protagonist !== 'spiderman' || this.isSwimming || this.isRidingKong) return false;
    const cosP = Math.cos(-cameraPitch * 0.65 + 0.18);
    const dir = this._tmpDir.set(
      -Math.sin(cameraYaw) * cosP,
      Math.sin(-cameraPitch * 0.65 + 0.24),
      -Math.cos(cameraYaw) * cosP
    ).normalize();
    const origin = this._tmpMid.copy(this.position);
    origin.y += 1.4;
    const anchor = world.findWebAnchor(origin, dir, 96, kongTarget, false);

    this.webAnchor.copy(anchor);
    this.webZippingToKong = Boolean(kongTarget && anchor.distanceTo(kongTarget) < 2.5);
    this.isWebZipping = true;
    this.isWebSwinging = false;
    this.isWallClimbing = false;
    this.isGrounded = false;
    this.flipTimer = 0;
    this.webZipTimer = 0.66;
    this.activeEmote = 'none';

    const pull = this._tmpDir.copy(anchor).sub(origin);
    const dist = Math.max(4, pull.length());
    pull.normalize();
    const zipSpeed = THREE.MathUtils.clamp(dist * 1.55, 32, 58);
    this.velocity.set(pull.x * zipSpeed, Math.max(8.5, pull.y * zipSpeed + 4.8), pull.z * zipSpeed);
    this.yaw = Math.atan2(pull.x, pull.z);
    audio.playWebThwip();
    return true;
  }

  /** Syncs Spider-Man onto King Kong's broad silverback shoulder perch! */
  public updateRidingKong(dt: number, perchWorldPos: THREE.Vector3, kongYaw: number, kongSpeedKmh: number) {
    this.isRidingKong = true;
    this.isWebSwinging = false;
    this.isWebZipping = false;
    this.webZippingToKong = false;
    this.isWallClimbing = false;
    this.isGrounded = true;
    this.flipTimer = 0;
    this.webLineMain.visible = false;
    this.webLineAux.visible = false;
    this.webAnchorKnot.visible = false;

    this.position.copy(perchWorldPos);
    this.yaw = kongYaw;
    this.velocity.set(0, 0, 0);
    this.animPhase += dt * (2.6 + kongSpeedKmh * 0.08);
    animateCharacterRig(this.rig, this.animPhase, Math.min(1.4, kongSpeedKmh / 65), {
      crouching: false,
      swimming: false,
      aiming: false,
      jumping: false,
      kongRiding: true,
    });
    this.rig.root.visible = true;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.set(0, this.yaw, 0);
  }

  /** Syncs protagonist cleanly astride the Rock Drake's back saddle (aligns with glide pitch & wall climbs!) */
  public updateRidingDrake(
    dt: number,
    perchWorldPos: THREE.Vector3,
    drakeQuat: THREE.Quaternion,
    drakeYaw: number,
    drakeSpeedKmh: number
  ) {
    this.isRidingDrake = true;
    this.isRidingKong = false;
    this.isWebSwinging = false;
    this.isWebZipping = false;
    this.webZippingToKong = false;
    this.isWallClimbing = false;
    this.isGrounded = true;
    this.flipTimer = 0;
    this.webLineMain.visible = false;
    this.webLineAux.visible = false;
    this.webAnchorKnot.visible = false;

    this.position.copy(perchWorldPos);
    this.yaw = drakeYaw;
    this.velocity.set(0, 0, 0);
    this.animPhase += dt * (2.6 + drakeSpeedKmh * 0.06);
    animateCharacterRig(this.rig, this.animPhase, Math.min(1.4, drakeSpeedKmh / 90), {
      crouching: false,
      swimming: false,
      aiming: false,
      jumping: false,
      kongRiding: true,
    });
    this.rig.root.visible = true;
    this.rig.root.position.copy(this.position);
    this.rig.root.quaternion.copy(drakeQuat);
  }

  public triggerWeaponAnimation(isMelee: boolean) {
    this.activeEmote = 'none';
    if (isMelee) {
      this.meleeSwingTimer = 0.34;
      if (this.meleeComboResetTimer > 0) {
        this.meleeComboStep = (this.meleeComboStep + 1) % 3;
      } else {
        this.meleeComboStep = 0;
      }
      this.meleeComboResetTimer = 1.15;
    } else {
      this.recoilTimer = 0.16;
    }
  }

  public setWeaponVisual(weaponId: WeaponId) {
    setRigWeaponVisual(this.rig, weaponId);
  }

  public setVisible(visible: boolean) {
    this.rig.root.visible = visible;
    if (!visible) {
      this.webLineMain.visible = false;
      this.webLineAux.visible = false;
      this.webAnchorKnot.visible = false;
    }
  }

  public teleport(x: number, y: number, z: number, yaw?: number) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.rollTimer = 0;
    this.isWallClimbing = false;
    this.isWebSwinging = false;
    this.isWebZipping = false;
    this.webLineMain.visible = false;
    this.webLineAux.visible = false;
    this.webAnchorKnot.visible = false;
    if (yaw !== undefined) this.yaw = yaw;
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.set(0, this.yaw, 0);
  }

  public takeDamage(amount: number): boolean {
    let remaining = amount;
    if (this.overheal > 0) {
      const absorbed = Math.min(this.overheal, remaining);
      this.overheal = Math.max(0, this.overheal - absorbed);
      remaining -= absorbed;
    }
    this.health = Math.max(0, this.health - remaining);
    return this.health <= 0;
  }

  public heal(amount: number) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  public feed(hungerRestore: number, healthRestore = 0, staminaRestore = 0) {
    this.hunger = Math.min(this.maxHunger, this.hunger + hungerRestore);
    const prevHealth = this.health;
    this.health = Math.min(this.maxHealth, this.health + healthRestore);
    // Overflow food healing grants golden Overheal bar beyond maxHealth!
    const overflow = Math.max(0, prevHealth + healthRestore - this.maxHealth);
    const foodBonusOverheal = hungerRestore >= 20 ? Math.min(25, hungerRestore * 0.45) : 0;
    this.overheal = Math.min(this.maxOverheal, this.overheal + overflow + foodBonusOverheal);
    this.stamina = Math.min(this.maxStamina, this.stamina + staminaRestore);
    this.weight = Math.min(100, this.weight + hungerRestore * 0.08);
    this.applyBodyPhysiqueScale();
  }

  public trainGym(): string {
    this.muscle = Math.min(100, this.muscle + 8);
    this.weight = Math.max(30, this.weight - 3);
    this.fatigue = Math.min(100, this.fatigue + 9);
    this.stats.gymSessions += 1;
    this.stats.maxHealthBonus = Math.min(60, Math.round((this.muscle / 100) * 55));
    this.stats.maxStaminaBonus = Math.min(60, Math.round((this.muscle / 100) * 60));
    this.stats.sprintBonus = Math.min(2.6, (this.muscle / 100) * 2.4);
    this.health = Math.min(this.maxHealth, this.health + 12);
    this.applyBodyPhysiqueScale();
    return `Gym session complete! Muscle ${Math.round(this.muscle)}% (+Max HP & Stamina).`;
  }

  public playBasketball(): string {
    this.muscle = Math.min(100, this.muscle + 4);
    this.weight = Math.max(32, this.weight - 4);
    this.fatigue = Math.min(100, this.fatigue + 6);
    this.stats.maxStaminaBonus = Math.min(60, this.stats.maxStaminaBonus + 3);
    this.applyBodyPhysiqueScale();
    return `Swish! Streetball workout boosted Focus cap & athletic stamina.`;
  }

  public sleepAtSafehouse(): string {
    this.fatigue = 0;
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
    this.overheal = Math.max(this.overheal, 18);
    return `Rested at Safehouse! Fatigue cleared to 0%, full Health & +18 Overheal.`;
  }

  public trimHair(): string {
    this.hairGrowth = 0;
    return `Fresh Leonida Barbershop fade! Facial & hair heat reduced.`;
  }

  public toggleMask(): boolean {
    this.wearingMask = !this.wearingMask;
    return this.wearingMask;
  }

  public toggleProne(): boolean {
    this.isProne = !this.isProne;
    return this.isProne;
  }

  public applyBodyPhysiqueScale() {
    const bulkX = 0.94 + (this.muscle / 100) * 0.14 + Math.max(0, (this.weight - 55) / 100) * 0.12;
    const bulkZ = 0.95 + (this.muscle / 100) * 0.11 + Math.max(0, (this.weight - 55) / 100) * 0.14;
    if (this.rig.torsoMesh) {
      this.rig.torsoMesh.scale.set(bulkX, 1, bulkZ);
    }
  }

  private alignSilkCylinder(mesh: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3) {
    this._tmpDir.subVectors(end, start);
    const len = this._tmpDir.length();
    if (len < 0.05) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    this._tmpMid.addVectors(start, end).multiplyScalar(0.5);
    mesh.position.copy(this._tmpMid);
    mesh.scale.set(1, len, 1);
    this._tmpDir.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(this._upAxis, this._tmpDir);
  }

  private updateWebLineVisuals() {
    if ((!this.isWebSwinging && !this.isWebZipping) || !this.rig.root.visible) {
      this.webLineMain.visible = false;
      this.webLineAux.visible = false;
      this.webAnchorKnot.visible = false;
      return;
    }
    this.rig.root.updateMatrixWorld(true);
    const activeWrist = this.webSwingSide === 1 ? this.rig.rightWristAnchor : this.rig.leftWristAnchor;
    if (activeWrist) {
      activeWrist.getWorldPosition(this._wristWorldR);
    } else {
      this._wristWorldR.set(this.position.x, this.position.y + 1.5, this.position.z);
    }
    this.alignSilkCylinder(this.webLineMain, this._wristWorldR, this.webAnchor);

    if (this.isWebZipping && this.rig.leftWristAnchor && this.rig.rightWristAnchor) {
      this.rig.leftWristAnchor.getWorldPosition(this._wristWorldL);
      this.rig.rightWristAnchor.getWorldPosition(this._wristWorldR);
      this.alignSilkCylinder(this.webLineMain, this._wristWorldR, this.webAnchor);
      this.alignSilkCylinder(this.webLineAux, this._wristWorldL, this.webAnchor);
    } else {
      this.webLineAux.visible = false;
    }
    this.webAnchorKnot.visible = true;
    this.webAnchorKnot.position.copy(this.webAnchor);
  }

  public update(
    dt: number,
    input: InputState,
    cameraYaw: number,
    world: WorldManager,
    audio: AudioManager,
    insideInterior: InteriorId | null,
    isReloading = false,
    vfx?: VFXManager,
    kongTarget?: THREE.Vector3 | null
  ) {
    this.isRidingKong = false;
    this.isRidingDrake = false;
    this.hunger = Math.max(0, this.hunger - dt * 0.045);
    this.fatigue = Math.min(100, this.fatigue + dt * 0.032);
    this.hairGrowth = Math.min(100, this.hairGrowth + dt * 0.025);
    if (this.overheal > 0) this.overheal = Math.max(0, this.overheal - dt * 0.18);
    if (this.meleeSwingTimer > 0) this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
    if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    if (this.wallDetachCooldown > 0) this.wallDetachCooldown = Math.max(0, this.wallDetachCooldown - dt);
    if (this.flipTimer > 0) this.flipTimer = Math.max(0, this.flipTimer - dt);

    const terrainY = world.groundHeightAt(this.position.x, this.position.z, insideInterior);
    const roofY = !insideInterior ? world.getBuildingRoofHeightAt(this.position.x, this.position.z, this.position.y) : -999;
    const deckY = !insideInterior && this.externalDeckY !== null ? this.externalDeckY : -999;
    const groundY = Math.max(terrainY, roofY, deckY);

    const liveWaterY = insideInterior ? WATER_LEVEL : world.getWaterSurfaceHeightAt(this.position.x, this.position.z);
    this.isSwimming = !insideInterior && groundY < liveWaterY - 0.52 && this.position.y <= liveWaterY + 0.35;
    if (this.isSwimming || input.jump || input.sprint) this.isProne = false;
    this.isCrouching = !this.isSwimming && !this.isRolling && !this.isWallClimbing && !this.isWebSwinging && (input.crouch || this.isProne);
    this.isAiming = !this.isSwimming && !this.isRolling && !this.isWallClimbing && !this.isWebSwinging && input.aim;

    const moveZ = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasInput = moveX !== 0 || moveZ !== 0;

    if (hasInput || input.jump || input.aim || input.fire || input.webSwing) {
      this.activeEmote = 'none';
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

    // Track airborne jump release so holding Space mid-air can seamlessly shoot a web-line!
    if (this.isGrounded) {
      this.airJumpReleased = false;
    } else if (!input.jump) {
      this.airJumpReleased = true;
    }

    // ---------- 1. SPIDER-MAN WEB-ZIP ----------
    if (this.isWebZipping) {
      this.webZipTimer -= dt;
      this.position.addScaledVector(this.velocity, dt);
      const distToAnchor = this.position.distanceTo(this.webAnchor);

      // Stick smoothly to wall or vault onto roof on arrival!
      const wall = !insideInterior ? world.findNearestWall(this.position.x, this.position.y, this.position.z, 1.35) : null;
      if (wall && this.webZipTimer < 0.45) {
        if (this.position.y >= wall.topY - 2.0) {
          // Auto-vault cleanly onto the skyscraper rooftop!
          this.position.y = wall.topY;
          this.velocity.set(this.velocity.x * 0.25, 4.5, this.velocity.z * 0.25);
          this.isWebZipping = false;
        } else {
          // Stick flush to the building wall!
          this.isWebZipping = false;
          this.isWallClimbing = true;
          this.wallNormalX = wall.nx;
          this.wallNormalZ = wall.nz;
          this.wallTopY = wall.topY;
          this.position.x = wall.wallX + wall.nx * 0.44;
          this.position.z = wall.wallZ + wall.nz * 0.44;
          this.velocity.set(0, 0, 0);
        }
      } else if (distToAnchor < 3.6 || this.webZipTimer <= 0) {
        this.isWebZipping = false;
        this.velocity.y = Math.max(this.velocity.y, 9.5);
      }

      this.animPhase += dt * 9;
      animateCharacterRig(this.rig, this.animPhase, 1.2, {
        crouching: false,
        swimming: false,
        aiming: false,
        jumping: true,
        webZipping: true,
      });
      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.set(0.32, this.yaw, 0);
      this.updateWebLineVisuals();
      return;
    }

    // ---------- 2. SPIDER-MAN REAL 3D PENDULUM WEB-SWINGING ----------
    const isSpiderHero = this.protagonist === 'spiderman';
    const wantsSwing =
      isSpiderHero &&
      !insideInterior &&
      !this.isSwimming &&
      (Boolean(input.webSwing) || (!this.isGrounded && !this.isWallClimbing && this.airJumpReleased && input.jump));

    if (wantsSwing && !this.isWebSwinging && (!this.webSwingHoldPrev || !this.isGrounded)) {
      // Launch into high-momentum alternating-wrist pendulum swing!
      this.webSwingSide = this.webSwingSide === 1 ? -1 : 1;
      const origin = this._tmpMid.copy(this.position);
      origin.y += 1.5;
      const swingDir = this._tmpDir.set(fwdX, 0.44, fwdZ).normalize();
      const anchor = world.findWebAnchor(origin, swingDir, 94, kongTarget, true);
      this.webAnchor.copy(anchor);
      this.webLength = THREE.MathUtils.clamp(origin.distanceTo(anchor) * 0.9, 10, 48);
      this.isWebSwinging = true;
      this.isWallClimbing = false;
      this.isGrounded = false;
      this.flipTimer = 0;
      // Kick forward & up crisply if launching from ground/rooftop
      if (this.position.y <= groundY + 1.4) {
        this.velocity.y = Math.max(this.velocity.y, 13.0);
        this.velocity.x += fwdX * 16.5;
        this.velocity.z += fwdZ * 16.5;
      } else {
        this.velocity.x += fwdX * 10.5;
        this.velocity.z += fwdZ * 10.5;
      }
      audio.playWebThwip();
    }
    this.webSwingHoldPrev = wantsSwing;

    if (this.isWebSwinging) {
      if (!wantsSwing) {
        // Heroic Apex Swing-Release Launch + 360° Acrobatic Front-Flip!
        this.isWebSwinging = false;
        const horiz = Math.hypot(this.velocity.x, this.velocity.z);
        this.velocity.y = Math.max(this.velocity.y + 10.2, 13.5);
        if (horiz > 2) {
          this.velocity.x *= 1.24;
          this.velocity.z *= 1.24;
        }
        this.flipTimer = this.flipDuration;
        audio.playWebSwingRelease();
        this.webLineMain.visible = false;
        this.webAnchorKnot.visible = false;
      } else {
        // Gravity + High-Speed Forward Pump + Pendulum Rope Tension Constraint
        this.velocity.y -= 23.0 * dt;
        const pumpAccel = input.sprint ? 38 : 25;
        if (hasInput) {
          this.velocity.x += dirX * pumpAccel * dt;
          this.velocity.z += dirZ * pumpAccel * dt;
        } else {
          this.velocity.x += fwdX * 16 * dt;
          this.velocity.z += fwdZ * 16 * dt;
        }

        // Reel web shorter while holding sprint to climb skyline cleanly
        if (input.sprint && this.webLength > 10) {
          this.webLength -= 6.8 * dt;
        }

        this.position.addScaledVector(this.velocity, dt);

        // Enforce taut pendulum rope length
        const toPlayer = this._tmpDir.subVectors(this.position, this.webAnchor);
        const dist = toPlayer.length();
        if (dist > this.webLength && dist > 0.01) {
          const nx = toPlayer.x / dist;
          const ny = toPlayer.y / dist;
          const nz = toPlayer.z / dist;
          this.position.set(
            this.webAnchor.x + nx * this.webLength,
            this.webAnchor.y + ny * this.webLength,
            this.webAnchor.z + nz * this.webLength
          );
          const radialVel = this.velocity.x * nx + this.velocity.y * ny + this.velocity.z * nz;
          if (radialVel > 0) {
            this.velocity.x -= nx * radialVel;
            this.velocity.y -= ny * radialVel;
            this.velocity.z -= nz * radialVel;
          }
        }

        // Keep Spider-Man from scraping underground during low sweeps
        const swingFloor = Math.max(groundY + 1.15, liveWaterY + 1.2);
        if (this.position.y < swingFloor) {
          this.position.y = swingFloor;
          if (this.velocity.y < 0) this.velocity.y = Math.abs(this.velocity.y) * 0.45 + 3.0;
        }

        // Avoid clipping buildings while swinging
        const resolved = world.resolveCircleCollision(this.position.x, this.position.y, this.position.z, 0.55, insideInterior);
        this.position.x = resolved.x;
        this.position.z = resolved.z;

        // Cap extreme speed
        const spd = this.velocity.length();
        if (spd > 66) this.velocity.multiplyScalar(66 / spd);

        const horizSpd = Math.hypot(this.velocity.x, this.velocity.z);
        if (horizSpd > 1.0) {
          this.yaw = lerpAngle(this.yaw, Math.atan2(this.velocity.x, this.velocity.z), 1 - Math.exp(-11 * dt));
        }

        this.animPhase += dt * 4.8;
        animateCharacterRig(this.rig, this.animPhase, 1.0, {
          crouching: false,
          swimming: false,
          aiming: false,
          jumping: true,
          webSwinging: true,
          webSwingSide: this.webSwingSide,
        });
        this.rig.root.position.copy(this.position);
        const pitchTilt = THREE.MathUtils.clamp(-this.velocity.y * 0.026, -0.48, 0.48);
        this.rig.root.rotation.set(pitchTilt, this.yaw, 0);
        this.updateWebLineVisuals();
        return;
      }
    }

    // ---------- 3. SPIDER-MAN REAL WALL-STICKING & WALL-CLIMBING ----------
    if (this.isWallClimbing && !insideInterior) {
      // Jump off wall with an acrobatic backflip push!
      if (input.jump) {
        this.isWallClimbing = false;
        this.wallDetachCooldown = 0.34;
        this.velocity.set(this.wallNormalX * 15 + fwdX * 9, 16.5, this.wallNormalZ * 15 + fwdZ * 9);
        this.yaw = Math.atan2(this.velocity.x, this.velocity.z);
        this.isGrounded = false;
        this.flipTimer = this.flipDuration;
        audio.playWebSwingRelease();
      } else {
        // Compute tangent right vector along wall face
        const wallRightX = -this.wallNormalZ;
        const wallRightZ = this.wallNormalX;
        const climbSpeed = input.sprint ? 16.5 : 8.8;

        const climbY = moveZ * climbSpeed;
        const climbHoriz = moveX * climbSpeed * 0.85;
        this.position.y += climbY * dt;
        this.position.x += wallRightX * climbHoriz * dt;
        this.position.z += wallRightZ * climbHoriz * dt;

        // Verify we are still touching the building wall
        const wallCheck = world.findNearestWall(this.position.x, this.position.y, this.position.z, 1.55);
        if (this.position.y >= this.wallTopY - 0.55) {
          // Vault smoothly onto the rooftop!
          this.isWallClimbing = false;
          this.wallDetachCooldown = 0.3;
          this.position.y = this.wallTopY;
          this.position.x -= this.wallNormalX * 1.35;
          this.position.z -= this.wallNormalZ * 1.35;
          this.velocity.set(-this.wallNormalX * 5, 5.2, -this.wallNormalZ * 5);
          this.isGrounded = false;
        } else if (!wallCheck || (this.position.y <= terrainY + 0.15 && moveZ < 0)) {
          // Reached ground or wall edge
          this.isWallClimbing = false;
          this.wallDetachCooldown = 0.25;
          this.position.y = Math.max(terrainY, this.position.y);
          this.velocity.set(0, 0, 0);
        } else {
          // Keep Spider-Man magnetically glued to the exact wall surface
          this.wallNormalX = wallCheck.nx;
          this.wallNormalZ = wallCheck.nz;
          this.wallTopY = wallCheck.topY;
          this.position.x = wallCheck.wallX + wallCheck.nx * 0.42;
          this.position.z = wallCheck.wallZ + wallCheck.nz * 0.42;
          this.velocity.set(0, 0, 0);
          this.isGrounded = false;

          const movingWall = Math.abs(climbY) + Math.abs(climbHoriz) > 0.3;
          if (movingWall) {
            this.animPhase += dt * (input.sprint ? 14 : 9);
            this.stepTimer += dt * (input.sprint ? 3.2 : 2.0);
            if (this.stepTimer >= 0.55) {
              this.stepTimer = 0;
              audio.playFootstep();
            }
          }

          // Face INTO the wall (-wallNormal) and tilt 90° flat against the building facade!
          const faceWallYaw = Math.atan2(-this.wallNormalX, -this.wallNormalZ);
          this.yaw = faceWallYaw;
          animateCharacterRig(this.rig, this.animPhase, movingWall ? 1.0 : 0, {
            crouching: false,
            swimming: false,
            aiming: false,
            jumping: false,
            wallClimbing: true,
            wallMoving: movingWall,
          });
          this.rig.root.position.set(
            this.position.x + this.wallNormalX * 0.08,
            this.position.y,
            this.position.z + this.wallNormalZ * 0.08
          );
          this.rig.root.rotation.order = 'YXZ';
          this.rig.root.rotation.set(-Math.PI * 0.48, faceWallYaw, 0);
          this.updateWebLineVisuals();
          return;
        }
      }
    }

    // ---------- 4. COMBAT DODGE ROLL ----------
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
      const rollSpeed = 10.5;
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
      this.rig.root.rotation.set(0, this.yaw, 0);
      this.updateWebLineVisuals();
      return;
    }

    // ---------- 5. ATHLETIC SPIDER-MAN RUNNING, SUPER-JUMP & AUTO WALL-STICK ----------
    const fatigueFactor = this.fatigue > 75 ? 0.86 : 1.0;
    const wantsSprint = input.sprint && hasInput && !this.isCrouching && !this.isAiming && !this.isProne && this.stamina > 3;
    const sprintSpeed = (13.8 + this.stats.sprintBonus) * fatigueFactor * this.suitSpeedMult;
    const targetSpeed = this.isSwimming
      ? wantsSprint
        ? 6.2
        : 3.9
      : this.isProne
      ? 2.1
      : this.isCrouching
      ? 3.8
      : this.isAiming
      ? 4.4
      : wantsSprint
      ? sprintSpeed
      : 7.4 * fatigueFactor * this.suitSpeedMult;

    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - dt * 8);
    } else {
      const recovery = hasInput ? 16 : 28;
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * recovery);
    }

    const targetVx = hasInput ? dirX * targetSpeed : 0;
    const targetVz = hasInput ? dirZ * targetSpeed : 0;

    const accelLambda = this.isGrounded ? 14.5 : 3.6;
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
        // Spider-Man & Avengers Suits leap heroically high; Maya & Sheru Bhai jump with grounded athleticism!
        const baseJump = this.protagonist === 'spiderman' ? (input.sprint ? 15.8 : 12.6) : (input.sprint ? 9.4 : 8.2);
        this.velocity.y = baseJump * this.suitJumpMult;
        this.isGrounded = false;
      }
      this.velocity.y -= 23.5 * dt;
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

    // AUTO WALL-STICK: Exclusive to Spider-Man!
    if (this.protagonist === 'spiderman' && !insideInterior && !this.isSwimming && this.wallDetachCooldown <= 0 && resolved.collided && (hasInput || !this.isGrounded)) {
      const wall = world.findNearestWall(resolved.x, this.position.y + 0.5, resolved.z, 1.05);
      if (wall && wall.topY > 3.5) {
        const pushingIntoWall = dirX * wall.nx + dirZ * wall.nz < -0.22 || !this.isGrounded;
        if (pushingIntoWall) {
          this.isWallClimbing = true;
          this.wallNormalX = wall.nx;
          this.wallNormalZ = wall.nz;
          this.wallTopY = wall.topY;
          this.position.x = wall.wallX + wall.nx * 0.42;
          this.position.z = wall.wallZ + wall.nz * 0.42;
          this.position.y = Math.max(this.position.y, 0.35);
          this.velocity.set(0, 0, 0);
          this.isGrounded = false;
        }
      }
    }

    if (!this.isWallClimbing) {
      this.position.x = resolved.x;
      this.position.z = resolved.z;
    }

    if (this.isAiming) {
      const aimYaw = Math.atan2(fwdX, fwdZ);
      this.yaw = lerpAngle(this.yaw, aimYaw, 1 - Math.exp(-16 * dt));
    } else if (hasInput) {
      const desiredYaw = Math.atan2(dirX, dirZ);
      this.yaw = lerpAngle(this.yaw, desiredYaw, 1 - Math.exp(-12 * dt));
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const speedRatio = horizSpeed / 10.5;
    if (horizSpeed > 0.35) {
      this.animPhase += dt * (this.isSwimming ? 5.6 : 6.8 + speedRatio * 7.8);
      if (this.isGrounded && !this.isSwimming) {
        this.stepTimer += dt * (wantsSprint ? 2.8 : 1.8);
        if (this.stepTimer >= 0.62) {
          this.stepTimer = 0;
          audio.playFootstep();
        }
      }
    } else {
      this.animPhase += dt * 1.65;
    }

    if (this.meleeComboResetTimer > 0) {
      this.meleeComboResetTimer = Math.max(0, this.meleeComboResetTimer - dt);
    }

    animateCharacterRig(this.rig, this.animPhase, speedRatio, {
      crouching: this.isCrouching,
      swimming: this.isSwimming,
      aiming: this.isAiming,
      jumping: !this.isGrounded,
      emote: this.activeEmote,
      meleeSwing: this.meleeSwingTimer > 0 ? 1 - this.meleeSwingTimer / 0.34 : 0,
      meleeComboStep: this.meleeComboStep,
      recoil: this.recoilTimer > 0 ? this.recoilTimer / 0.16 : 0,
      reloading: isReloading,
      flipProgress: !this.isGrounded && this.flipTimer > 0 ? 1 - this.flipTimer / this.flipDuration : 0,
    });

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.updateWebLineVisuals();
  }
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
