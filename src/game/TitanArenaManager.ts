import * as THREE from 'three';
import { AABBCollider, HUDSnapshot, MapMarker } from './types';
import { SpatialChunk, WorldManager } from './WorldManager';
import { AudioManager } from './AudioManager';
import { VFXManager } from './VFXManager';
import { CameraController } from './CameraController';
import { VehicleManager } from './VehicleManager';
import { GodzillaManager } from './GodzillaManager';
import { KingKongManager } from './KingKongManager';

export const TITAN_ARENA_CENTER = { x: 665, z: -255 };
export const TITAN_ARENA_FLOOR_RADIUS = 92;
export const TITAN_ARENA_CONSOLE = { x: 665, z: -158 };

export class TitanArenaManager {
  public active = false;
  public winner: string | null = null;
  private matchCooldown = 0;
  private ringMat: THREE.MeshStandardMaterial | null = null;
  private rootGroup = new THREE.Group();

  public buildArena(ctx: {
    worldGroup: THREE.Group;
    colliders: AABBCollider[];
    markers: MapMarker[];
    spatialChunks: SpatialChunk[];
    neonMaterials: THREE.MeshStandardMaterial[];
  }) {
    const cx = TITAN_ARENA_CENTER.x;
    const cz = TITAN_ARENA_CENTER.z;

    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.85,
      metalness: 0.08,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.9,
      metalness: 0.05,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#27272a',
      roughness: 0.94,
      metalness: 0.04,
    });
    const accentNeon = new THREE.MeshStandardMaterial({
      color: '#fda4af',
      emissive: '#f43f5e',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const cyanNeon = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#f0abfc',
      emissive: '#a855f7',
      emissiveIntensity: 1.1,
      roughness: 0.16,
      metalness: 0.28,
    });
    ctx.neonMaterials.push(accentNeon, cyanNeon);
    this.ringMat = accentNeon;

    // 1. Reinforced Basalt Battle Floor (r = 95m at y = 0)
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(TITAN_ARENA_FLOOR_RADIUS + 4, TITAN_ARENA_FLOOR_RADIUS + 6, 1.4, 40),
      floorMat
    );
    floorDisc.position.set(cx, -0.7, cz);
    floorDisc.receiveShadow = true;
    this.rootGroup.add(floorDisc);

    // Battle Ring Center Emblem & Glowing Containment Rings
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(TITAN_ARENA_FLOOR_RADIUS - 2, TITAN_ARENA_FLOOR_RADIUS, 48), accentNeon);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.set(cx, 0.05, cz);
    const centerRing = new THREE.Mesh(new THREE.RingGeometry(18, 19.6, 36), cyanNeon);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(cx, 0.06, cz);
    this.rootGroup.add(outerRing, centerRing);

    // 2. Tiered Colosseum Stadium Stands around the Battle Ring (leaving wide South Entrance Gap at z > cz+88!)
    const standSegments = 20;
    for (let i = 0; i < standSegments; i++) {
      const ang = (i / standSegments) * Math.PI * 2;
      // Leave Southern Entrance & Viewing Grandstand Console open!
      const sx = Math.sin(ang);
      const sz = Math.cos(ang);
      if (sz > 0.84 && Math.abs(sx) < 0.52) continue;

      const tierDist = TITAN_ARENA_FLOOR_RADIUS + 14;
      const bx = cx + sx * tierDist;
      const bz = cz + sz * tierDist;

      const standBlock = new THREE.Mesh(new THREE.BoxGeometry(31, 14, 22), concreteMat);
      standBlock.position.set(bx, 7, bz);
      standBlock.rotation.y = ang;
      standBlock.castShadow = true;
      standBlock.receiveShadow = true;

      const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(31, 7, 10), darkStoneMat);
      upperDeck.position.set(cx + sx * (tierDist + 5.5), 17.5, cz + sz * (tierDist + 5.5));
      upperDeck.rotation.y = ang;

      const trim = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.7, 1.0), i % 2 === 0 ? accentNeon : cyanNeon);
      trim.position.set(cx + sx * (tierDist - 10.6), 13.8, cz + sz * (tierDist - 10.6));
      trim.rotation.y = ang;

      this.rootGroup.add(standBlock, upperDeck, trim);
    }

    // Simple Axis-Aligned Stadium Perimeter Colliders (leaves South Entrance open for walking/driving in!)
    ctx.colliders.push(
      { id: 'ta_wall_n', minX: cx - 105, maxX: cx + 105, minY: 0, maxY: 24, minZ: cz - 118, maxZ: cz - 95, isBuilding: true },
      { id: 'ta_wall_w', minX: cx - 118, maxX: cx - 95, minY: 0, maxY: 24, minZ: cz - 100, maxZ: cz + 100, isBuilding: true },
      { id: 'ta_wall_e', minX: cx + 95, maxX: cx + 118, minY: 0, maxY: 24, minZ: cz - 100, maxZ: cz + 100, isBuilding: true }
    );

    // 3. Four Towering Stadium Floodlight Pylons
    const lightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    for (const [lx, lz] of [
      [cx - 82, cz - 82],
      [cx + 82, cz - 82],
      [cx - 82, cz + 82],
      [cx + 82, cz + 82],
    ]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 46, 10), darkStoneMat);
      mast.position.set(lx, 23, lz);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 2.4), lightMat);
      bank.position.set(lx, 46.5, lz);
      bank.lookAt(cx, 6, cz);
      this.rootGroup.add(mast, bank);
    }

    // 4. Crystal Energy Pylons around Arena Rim (for SpaceGodzilla aesthetic)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.35;
      const px = cx + Math.cos(a) * 68;
      const pz = cz + Math.sin(a) * 68;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 12.5, 6), crystalMat);
      spire.position.set(px, 6.2, pz);
      this.rootGroup.add(spire);
    }

    // 5. Elevated Viewing Balcony & Match Control Console at South Entrance (665, 0, -158)
    const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.35, 3.2), darkStoneMat);
    consoleBase.position.set(TITAN_ARENA_CONSOLE.x, 0.68, TITAN_ARENA_CONSOLE.z);
    const consoleScreen = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 0.35), cyanNeon);
    consoleScreen.position.set(TITAN_ARENA_CONSOLE.x, 2.05, TITAN_ARENA_CONSOLE.z);
    this.rootGroup.add(consoleBase, consoleScreen);

    // 6. Road Causeway linking Titan Arena to East Autobahn (x = 840) & West Coast
    const roadMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.92 });
    const causewaySouth = new THREE.Mesh(new THREE.BoxGeometry(24, 0.28, 86), roadMat);
    causewaySouth.position.set(cx, -0.1, cz + 128);
    causewaySouth.receiveShadow = true;
    const causewayEast = new THREE.Mesh(new THREE.BoxGeometry(92, 0.28, 22), roadMat);
    causewayEast.position.set(cx + 138, -0.1, cz + 110);
    causewayEast.receiveShadow = true;
    this.rootGroup.add(causewaySouth, causewayEast);

    ctx.worldGroup.add(this.rootGroup);

    ctx.spatialChunks.push({
      id: 'chunk_titan_arena',
      group: this.rootGroup,
      sphere: new THREE.Sphere(new THREE.Vector3(cx, 18, cz), 185),
      maxDistSq: 1850 * 1850,
    });

    ctx.markers.push({
      id: 'm_titan_arena',
      name: 'Titan Kaiju Battle Arena (SpaceGodzilla vs Kong)',
      district: 'titan_arena',
      x: TITAN_ARENA_CONSOLE.x,
      y: 0,
      z: TITAN_ARENA_CONSOLE.z,
      kind: 'landmark',
      color: '#f43f5e',
    });
  }

  public isNearConsole(x: number, z: number): boolean {
    return Math.hypot(x - TITAN_ARENA_CONSOLE.x, z - TITAN_ARENA_CONSOLE.z) < 6.5;
  }

  public startMatch(godzilla: GodzillaManager, kong: KingKongManager, audio: AudioManager): string {
    this.active = true;
    this.winner = null;
    this.matchCooldown = 0;

    godzilla.resetArenaStats(TITAN_ARENA_CENTER.x - 42, TITAN_ARENA_CENTER.z, Math.PI * 0.5);
    kong.resetArenaStats(TITAN_ARENA_CENTER.x + 42, TITAN_ARENA_CENTER.z, -Math.PI * 0.5);

    audio.playGodzillaRoar();
    audio.playKongRoar();
    return 'TITAN CLASH STARTED: SpaceGodzilla vs. King Kong!';
  }

  public stopMatch(godzilla: GodzillaManager, kong: KingKongManager) {
    this.active = false;
    this.winner = null;
    godzilla.arenaMode = false;
    kong.arenaMode = false;
  }

  public damageArenaKaiju(
    x: number,
    y: number,
    z: number,
    radius: number,
    dmg: number,
    godzilla: GodzillaManager,
    kong: KingKongManager,
    vfx: VFXManager
  ) {
    if (!this.active || this.winner) return;
    if (Math.hypot(godzilla.position.x - x, godzilla.position.z - z) < radius + 11 && y < 34) {
      godzilla.takeArenaDamage(dmg * 1.4, vfx);
    }
    if (Math.hypot(kong.position.x - x, kong.position.z - z) < radius + 8 && y < 22) {
      kong.takeArenaDamage(dmg * 1.4, vfx);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    godzilla: GodzillaManager,
    kong: KingKongManager,
    world: WorldManager,
    audio: AudioManager,
    vfx: VFXManager,
    cameraCtrl: CameraController,
    vehicles: VehicleManager
  ): string | null {
    if (this.ringMat) {
      this.ringMat.emissiveIntensity = this.active ? 1.85 + Math.sin(elapsed * 4.5) * 0.5 : 0.85;
    }

    if (!this.active) return null;

    // Abort cleanly if player decided to ride one of the Titans manually
    if (godzilla.isRidden || kong.isRidden) {
      this.stopMatch(godzilla, kong);
      return null;
    }

    const godzillaAlive = godzilla.health > 0;
    const kongAlive = kong.health > 0;

    godzilla.updateArenaAI(
      dt,
      elapsed,
      kong.position,
      kongAlive,
      TITAN_ARENA_CENTER,
      TITAN_ARENA_FLOOR_RADIUS,
      world,
      audio,
      vfx,
      cameraCtrl,
      vehicles,
      (dmg) => kong.takeArenaDamage(dmg, vfx)
    );

    kong.updateArenaAI(
      dt,
      elapsed,
      godzilla.position,
      godzillaAlive,
      TITAN_ARENA_CENTER,
      TITAN_ARENA_FLOOR_RADIUS,
      world,
      audio,
      vfx,
      cameraCtrl,
      vehicles,
      (dmg) => godzilla.takeArenaDamage(dmg, vfx)
    );

    if (!this.winner) {
      if (!godzillaAlive && !kongAlive) {
        this.winner = 'Double Knockout';
        this.matchCooldown = 7.0;
        return 'DOUBLE KNOCKOUT AT TITAN ARENA!';
      } else if (!godzillaAlive) {
        this.winner = 'King Kong';
        this.matchCooldown = 7.0;
        audio.playKongRoar();
        audio.playKongChestBeat();
        if (Math.hypot(playerPos.x - TITAN_ARENA_CENTER.x, playerPos.z - TITAN_ARENA_CENTER.z) < 220) {
          cameraCtrl.addShake(0.6);
        }
        return 'KING KONG WINS THE TITAN BATTLE ARENA!';
      } else if (!kongAlive) {
        this.winner = 'SpaceGodzilla';
        this.matchCooldown = 7.0;
        audio.playGodzillaRoar();
        if (Math.hypot(playerPos.x - TITAN_ARENA_CENTER.x, playerPos.z - TITAN_ARENA_CENTER.z) < 220) {
          cameraCtrl.addShake(0.6);
        }
        return 'SPACEGODZILLA WINS THE TITAN BATTLE ARENA!';
      }
    } else if (this.matchCooldown > 0) {
      this.matchCooldown -= dt;
      if (this.matchCooldown <= 0) {
        // Auto-start fresh rematch if player is watching near the Arena!
        const dist = Math.hypot(playerPos.x - TITAN_ARENA_CENTER.x, playerPos.z - TITAN_ARENA_CENTER.z);
        if (dist < 220) {
          return this.startMatch(godzilla, kong, audio);
        }
      }
    }

    return null;
  }

  public getArenaSnapshot(
    playerPos: THREE.Vector3,
    godzilla: GodzillaManager,
    kong: KingKongManager
  ): HUDSnapshot['arenaState'] {
    const dist = Math.hypot(playerPos.x - TITAN_ARENA_CENTER.x, playerPos.z - TITAN_ARENA_CENTER.z);
    if (!this.active && dist > 165) return null;
    return {
      active: this.active,
      kongHp: Math.round(kong.health),
      kongMaxHp: kong.maxHealth,
      spaceGodzillaHp: Math.round(godzilla.health),
      spaceGodzillaMaxHp: godzilla.maxHealth,
      winner: this.winner,
      distance: Math.round(dist),
    };
  }
}
