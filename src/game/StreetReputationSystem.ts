import { ProtagonistId } from './types';
import { NPCManager } from './NPCManager';
import { NeonBoardwalkDistrict } from './NeonBoardwalkDistrict';

export interface WitnessReportResult {
  spotted: boolean;
  byCamera: boolean;
  witnessName: string | null;
  witnessPos: { x: number; y: number; z: number } | null;
  heatIncreased: boolean;
  message: string | null;
}

/**
 * Witness-Based Street Reputation & Disguise System (Police remain 100% disabled per user preference).
 * - Crimes / chaos only raise Street Reputation Heat when spotted by a nearby NPC witness or Security Camera.
 * - Tracks your Spotted Profile (outfit + vehicle + protagonist).
 * - Duck into a shaded alleyway, change clothes, swap cars, switch protagonists, or call Cipher (Hacker) to lose heat!
 */
export class StreetReputationSystem {
  public streetHeatLevel = 0; // 0..6 street notoriety tiers
  public streetHeatProgress = 0; // 0..100
  public profileSpotted = false;
  public spottedOutfitId: string | null = null;
  public spottedVehicleId: string | null = null;
  public spottedProtagonist: ProtagonistId | null = null;
  public witnessAlertCount = 0;
  public cameraAlertActive = false;
  public inAlleyHideout = false;
  public lastWitnessPos: { x: number; y: number; z: number } | null = null;

  // 4-Icon Identity Profiling (Face, Outfit, Weapon, Vehicle)
  public faceRecognized = false;
  public outfitRecognized = false;
  public weaponRecognized = false;
  public vehicleRecognized = false;

  // 5-Tier Criminal Profile Karma (0..100: Irredeemable -> Professional) & Sheru Bhai Respect (0..100)
  public criminalKarma = 74;
  public sheruRespect = 52;

  private cooldownTimer = 0;
  private cameraAlertTimer = 0;
  private outOfSightTimer = 0;

  public getCriminalTier(): string {
    if (this.criminalKarma >= 82) return 'Professional';
    if (this.criminalKarma >= 64) return 'Calculated';
    if (this.criminalKarma >= 44) return 'Notorious';
    if (this.criminalKarma >= 22) return 'Ruthless';
    return 'Irredeemable';
  }

  public reportStreetEvent(
    px: number,
    pz: number,
    severity: number,
    reason: string,
    currentOutfitId: string,
    currentVehicleId: string | null,
    protagonist: ProtagonistId,
    npcManager: NPCManager,
    boardwalk: NeonBoardwalkDistrict,
    opts?: { wearingMask?: boolean; duckingInCar?: boolean; weaponEquipped?: string }
  ): WitnessReportResult {
    // Ducking below dashboard in a car drastically shrinks witness/CCTV spotting
    if (opts?.duckingInCar && severity < 1.3) {
      return {
        spotted: false,
        byCamera: false,
        witnessName: null,
        witnessPos: null,
        heatIncreased: false,
        message: 'Ducked below the dashboard — witnesses missed your face!',
      };
    }
    // Check security cameras first
    const byCamera = boardwalk.checkSecurityCameraSight(px, pz, true);
    if (byCamera) {
      this.cameraAlertActive = true;
      this.cameraAlertTimer = 5.5;
    }

    // Check nearby NPC witnesses (also triggers phone-filming animation!)
    const witness = npcManager.triggerWitnessAndFilming(px, pz, 36, severity >= 1.2);
    if (witness) {
      this.lastWitnessPos = { x: witness.x, y: witness.y, z: witness.z };
    }

    const spotted = byCamera || Boolean(witness);
    if (!spotted) {
      return {
        spotted: false,
        byCamera: false,
        witnessName: null,
        witnessPos: null,
        heatIncreased: false,
        message: 'No witnesses or cameras saw that — stayed off the radar!',
      };
    }

    this.profileSpotted = true;
    this.spottedOutfitId = currentOutfitId;
    this.spottedVehicleId = currentVehicleId;
    this.spottedProtagonist = protagonist;
    this.outOfSightTimer = 0;

    // Populate 4-Icon Identity Profiling cleanly (Mask prevents Face recognition!)
    if (!opts?.wearingMask && !opts?.duckingInCar) {
      this.faceRecognized = true;
    }
    if (!opts?.duckingInCar) {
      this.outfitRecognized = true;
    }
    if (opts?.weaponEquipped && opts.weaponEquipped !== 'unarmed') {
      this.weaponRecognized = true;
    }
    if (currentVehicleId) {
      this.vehicleRecognized = true;
    }

    // Messy public crimes lower Professional Karma slightly
    this.criminalKarma = Math.max(0, this.criminalKarma - Math.round(severity * 4.5));

    const prevLevel = this.streetHeatLevel;
    const gain = Math.round((severity * 28) + (byCamera ? 16 : 0) + (witness ? 12 : 0));
    this.streetHeatProgress = Math.min(100, this.streetHeatProgress + gain);
    if (this.streetHeatProgress >= 100 && this.streetHeatLevel < 6) {
      this.streetHeatLevel++;
      this.streetHeatProgress = this.streetHeatLevel >= 6 ? 100 : 18;
    } else if (this.streetHeatLevel === 0 && this.streetHeatProgress >= 35) {
      this.streetHeatLevel = 1;
    }

    const heatIncreased = this.streetHeatLevel > prevLevel;
    const spotter = byCamera
      ? 'Street CCTV Camera'
      : witness
      ? `Witness ${witness.name}`
      : 'Bystander';

    return {
      spotted: true,
      byCamera,
      witnessName: witness?.name ?? null,
      witnessPos: witness ? { x: witness.x, y: witness.y, z: witness.z } : null,
      heatIncreased,
      message: `${spotter} recorded ${reason}! Heat ${this.streetHeatLevel}/6${opts?.wearingMask ? ' (Mask hid Face!)' : ''}.`,
    };
  }

  public onOutfitChanged(newOutfitId: string): string | null {
    this.outfitRecognized = false;
    if (!this.profileSpotted && this.streetHeatLevel === 0) return null;
    if (newOutfitId !== this.spottedOutfitId) {
      this.spottedOutfitId = newOutfitId;
      this.profileSpotted = this.faceRecognized || this.vehicleRecognized;
      this.streetHeatLevel = Math.max(0, this.streetHeatLevel - 2);
      this.streetHeatProgress = Math.max(0, this.streetHeatProgress - 60);
      return 'Disguise swapped! Outfit recognition cleared.';
    }
    return null;
  }

  public onVehicleSwapped(newVehicleId: string | null): string | null {
    if (!this.profileSpotted && this.streetHeatLevel === 0 && !this.vehicleRecognized) return null;
    if (newVehicleId && newVehicleId !== this.spottedVehicleId) {
      this.spottedVehicleId = newVehicleId;
      this.vehicleRecognized = false;
      this.profileSpotted = this.faceRecognized || this.outfitRecognized;
      this.streetHeatLevel = Math.max(0, this.streetHeatLevel - 1);
      this.streetHeatProgress = Math.max(0, this.streetHeatProgress - 45);
      return 'Swapped rides! Vehicle recognition wiped.';
    }
    return null;
  }

  public wipeVehiclePlates(): string {
    this.vehicleRecognized = false;
    this.spottedVehicleId = null;
    this.streetHeatLevel = Math.max(0, this.streetHeatLevel - 2);
    this.streetHeatProgress = Math.max(0, this.streetHeatProgress - 50);
    if (!this.faceRecognized && !this.outfitRecognized) this.profileSpotted = false;
    return 'Plates & paint refreshed — Vehicle recognition cleared!';
  }

  public onHaircut(): string {
    this.faceRecognized = false;
    this.streetHeatLevel = Math.max(0, this.streetHeatLevel - 1);
    if (!this.outfitRecognized && !this.vehicleRecognized) this.profileSpotted = false;
    return 'Fresh barbershop cut cleared facial recognition!';
  }

  public onCleanMissionComplete(isSheruMission: boolean) {
    this.criminalKarma = Math.min(100, this.criminalKarma + 8);
    this.sheruRespect = Math.min(100, this.sheruRespect + (isSheruMission ? 16 : 6));
  }

  public onMessyChaos(delta = 4) {
    this.criminalKarma = Math.max(0, this.criminalKarma - delta);
  }

  public onCctvDestroyed(): string {
    this.cameraAlertActive = false;
    this.faceRecognized = false;
    this.streetHeatProgress = Math.max(0, this.streetHeatProgress - 35);
    this.criminalKarma = Math.min(100, this.criminalKarma + 3);
    return 'CCTV evidence destroyed! Facial feed purged.';
  }

  public onProtagonistSwitched(nextHero: ProtagonistId): string | null {
    if (this.streetHeatLevel > 0 && nextHero !== this.spottedProtagonist) {
      this.profileSpotted = false;
      this.faceRecognized = false;
      this.outfitRecognized = false;
      this.streetHeatLevel = Math.max(0, this.streetHeatLevel - 1);
      return 'Switched hero — street heat dropped while out of sight!';
    }
    return null;
  }

  public scrubOneTierByHacker(): { ok: boolean; message: string } {
    if (this.streetHeatLevel <= 0 && !this.profileSpotted && !this.faceRecognized && !this.vehicleRecognized) {
      return { ok: false, message: 'Your street profile is already clean.' };
    }
    this.streetHeatLevel = Math.max(0, this.streetHeatLevel - 2);
    this.streetHeatProgress = this.streetHeatLevel === 0 ? 0 : 20;
    this.profileSpotted = false;
    this.faceRecognized = false;
    this.outfitRecognized = false;
    this.weaponRecognized = false;
    this.vehicleRecognized = false;
    this.cameraAlertActive = false;
    return {
      ok: true,
      message:
        this.streetHeatLevel === 0
          ? 'Cipher wiped all CCTV logs & 4-icon profile flags!'
          : `Cipher scrubbed Heat & cleared Face/Outfit/Weapon/Vehicle tags (Heat ${this.streetHeatLevel}/6).`,
    };
  }

  public update(
    dt: number,
    px: number,
    pz: number,
    npcManager: NPCManager,
    boardwalk: NeonBoardwalkDistrict
  ) {
    if (this.cameraAlertTimer > 0) {
      this.cameraAlertTimer = Math.max(0, this.cameraAlertTimer - dt);
      if (this.cameraAlertTimer <= 0) this.cameraAlertActive = false;
    }

    this.inAlleyHideout = Boolean(boardwalk.isPlayerInAlley(px, pz));
    this.witnessAlertCount = npcManager.getActiveFilmingWitnessCount();

    const camSees = boardwalk.checkSecurityCameraSight(px, pz, false);
    if (camSees && this.profileSpotted) {
      this.cameraAlertActive = true;
      this.cameraAlertTimer = 3.5;
      this.outOfSightTimer = 0;
    }

    if (this.streetHeatLevel > 0 || this.streetHeatProgress > 0) {
      const hidden = this.inAlleyHideout || (this.witnessAlertCount === 0 && !camSees);
      if (hidden) {
        this.outOfSightTimer += dt;
        const decayRate = this.inAlleyHideout ? 18 : this.profileSpotted ? 3.2 : 9.5;
        this.streetHeatProgress -= decayRate * dt;
        if (this.streetHeatProgress <= 0) {
          if (this.streetHeatLevel > 0) {
            this.streetHeatLevel--;
            this.streetHeatProgress = this.streetHeatLevel > 0 ? 70 : 0;
          } else {
            this.streetHeatProgress = 0;
          }
        }
        if (this.inAlleyHideout && this.outOfSightTimer > 4.5 && this.profileSpotted) {
          this.profileSpotted = false;
        }
      } else {
        this.outOfSightTimer = 0;
      }
    }

    if (this.cooldownTimer > 0) this.cooldownTimer -= dt;
  }
}
