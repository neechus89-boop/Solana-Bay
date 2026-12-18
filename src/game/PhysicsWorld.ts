import * as THREE from 'three';
import * as RAPIER from '@dimforge/rapier3d-compat';
import type { WorldManager } from './WorldManager';

export interface KnockableProp {
  kind: 'cone' | 'crate' | 'barrel' | 'barrier' | 'trashbin';
  body: RAPIER.RigidBody;
  indexInMesh: number;
  originX: number;
  originY: number;
  originZ: number;
}

export interface PhysicsVehicleStepResult {
  x: number;
  y: number;
  z: number;
  collided: boolean;
  impactSpeed: number;
}

export class PhysicsWorld {
  public ready = false;
  public rapierWorld: RAPIER.World | null = null;

  private propGroup = new THREE.Group();
  private conesInst?: THREE.InstancedMesh;
  private cratesInst?: THREE.InstancedMesh;
  private barrelsInst?: THREE.InstancedMesh;
  private barriersInst?: THREE.InstancedMesh;
  private trashBinsInst?: THREE.InstancedMesh;
  private props: KnockableProp[] = [];
  private vehicleBody: RAPIER.RigidBody | null = null;
  private vehicleCollider: RAPIER.Collider | null = null;
  private playerBody: RAPIER.RigidBody | null = null;

  private _dummy = new THREE.Object3D();
  private _quat = new THREE.Quaternion();
  private _pos = new THREE.Vector3();
  private _initStarted = false;
  private _initialSynced = false;
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.propGroup);
  }

  public async init(world: WorldManager): Promise<void> {
    if (this._initStarted) return;
    this._initStarted = true;
    try {
      await RAPIER.init();
      const gravity = { x: 0.0, y: -20.5, z: 0.0 };
      const rWorld = new RAPIER.World(gravity);

      // 1. Static Heightfield across Solana Bay [-560..560] (80x80 grid)
      const nrows = 80;
      const ncols = 80;
      const heights = new Float32Array((nrows + 1) * (ncols + 1));
      const sizeX = 1120;
      const sizeZ = 1120;
      for (let r = 0; r <= nrows; r++) {
        const z = -560 + (r / nrows) * sizeZ;
        for (let c = 0; c <= ncols; c++) {
          const x = -560 + (c / ncols) * sizeX;
          heights[c * (nrows + 1) + r] = world.groundHeightAt(x, z, null);
        }
      }
      const hfBody = rWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      const hfCollider = RAPIER.ColliderDesc.heightfield(
        nrows,
        ncols,
        heights,
        { x: sizeX, y: 1.0, z: sizeZ }
      );
      rWorld.createCollider(hfCollider, hfBody);

      // 2. Static Building & Structure Cuboids from WorldManager (bounded to local Rapier zone [-580..580])
      for (const c of world.colliders) {
        const cx = (c.minX + c.maxX) * 0.5;
        const cz = (c.minZ + c.maxZ) * 0.5;
        if (Math.abs(cx) > 580 || Math.abs(cz) > 580) continue;
        const hx = Math.max(0.2, (c.maxX - c.minX) * 0.5);
        const hy = Math.max(0.2, (c.maxY - c.minY) * 0.5);
        const hz = Math.max(0.2, (c.maxZ - c.minZ) * 0.5);
        const cy = (c.minY + c.maxY) * 0.5;
        const b = rWorld.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz)
        );
        rWorld.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz), b);
      }

      // 3. Dynamic Kinematic Player Proxy Body (pushes street props on walk/sprint!)
      this.playerBody = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0)
      );
      rWorld.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.45), this.playerBody);

      // 4. Dynamic Vehicle Kinematic Body (topples cones, crates, barriers & trash bins!)
      this.vehicleBody = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -40, 0)
      );
      this.vehicleCollider = rWorld.createCollider(
        RAPIER.ColliderDesc.cuboid(1.15, 0.75, 2.35),
        this.vehicleBody
      );

      // 5. Dynamic Knockable Street Props (Cones, Crates, Barrels, Barriers, Trash Bins)
      this.buildDynamicProps(rWorld, world);

      this.rapierWorld = rWorld;
      this.ready = true;
    } catch (err) {
      console.warn('Rapier3D fallback active:', err);
      this.ready = false;
    }
  }

  private buildDynamicProps(rWorld: RAPIER.World, world: WorldManager) {
    const coneSpots: [number, number][] = [
      // Right near spawn & downtown intersections for immediate tactile physics feedback
      [70, 26], [70, 28.5], [70, 31], [58, 16], [58, 19],
      [-12, -22], [-12, -16], [12, -22], [12, -16],
      [-55, -24], [-49, -24], [86, 18], [86, 26],
      [-188, 102], [-204, 102], [-256, 200], [-256, 212],
      [-265, -40], [-265, -28], [164, 0], [164, 14],
      [-34, 300], [-22, 300], [212, -244], [220, -244],
    ];
    const crateSpots: [number, number][] = [
      [56, 24], [56, 25.3], [57.3, 24.6],
      [-172, 182], [-168, 182], [-170, 185], [108, 196], [112, 196],
      [-295, 232], [-292, 232], [-294, 235], [-210, 272], [-206, 272],
      [-310, -82], [-306, -82], [95, -180], [99, -180],
    ];
    const barrelSpots: [number, number][] = [
      [-190, 12], [-186, 12], [-320, 250], [-324, 250],
      [-355, 285], [-359, 285], [122, 210], [126, 210],
      [-155, 198], [-151, 198], [268, -262], [272, -262],
    ];
    const barrierSpots: [number, number][] = [
      [69, 10], [72, 10], [-10, -8], [-6, -8],
      [-92, 8], [-92, 12], [88, -12], [88, -16],
      [-168, 86], [-164, 86], [150, -14], [150, -18],
    ];
    const trashBinSpots: [number, number][] = [
      [62, 14], [74, 32], [-8, -18], [10, -10],
      [-88, -10], [-88, 18], [88, 30], [152, 8],
      [-152, -14], [-152, 22], [12, 68], [-12, 68],
    ];

    const coneGeo = new THREE.ConeGeometry(0.26, 0.72, 12);
    const coneMat = new THREE.MeshStandardMaterial({ color: '#c2511a', roughness: 0.56, metalness: 0.05 });

    const crateGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    const crateMat = new THREE.MeshStandardMaterial({ color: '#8a623c', roughness: 0.9, metalness: 0.02 });

    const barrelGeo = new THREE.CylinderGeometry(0.38, 0.38, 1.08, 14);
    const barrelMat = new THREE.MeshStandardMaterial({ color: '#6b3a34', roughness: 0.58, metalness: 0.38 });

    const barrierGeo = new THREE.BoxGeometry(1.75, 0.88, 0.34);
    const barrierMat = new THREE.MeshStandardMaterial({ color: '#8e9299', roughness: 0.86, metalness: 0.08 });

    const binGeo = new THREE.CylinderGeometry(0.31, 0.27, 0.96, 12);
    const binMat = new THREE.MeshStandardMaterial({ color: '#3b424c', roughness: 0.52, metalness: 0.62 });

    this.disposableGeos.push(coneGeo, crateGeo, barrelGeo, barrierGeo, binGeo);
    this.disposableMats.push(coneMat, crateMat, barrelMat, barrierMat, binMat);

    this.conesInst = new THREE.InstancedMesh(coneGeo, coneMat, coneSpots.length);
    this.cratesInst = new THREE.InstancedMesh(crateGeo, crateMat, crateSpots.length);
    this.barrelsInst = new THREE.InstancedMesh(barrelGeo, barrelMat, barrelSpots.length);
    this.barriersInst = new THREE.InstancedMesh(barrierGeo, barrierMat, barrierSpots.length);
    this.trashBinsInst = new THREE.InstancedMesh(binGeo, binMat, trashBinSpots.length);

    this.conesInst.castShadow = true;
    this.cratesInst.castShadow = true;
    this.barrelsInst.castShadow = true;
    this.barriersInst.castShadow = true;
    this.trashBinsInst.castShadow = true;

    coneSpots.forEach(([x, z], idx) => {
      const y = world.groundHeightAt(x, z, null) + 0.38;
      const body = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setLinearDamping(0.85)
          .setAngularDamping(1.1)
      );
      rWorld.createCollider(RAPIER.ColliderDesc.cylinder(0.36, 0.26).setDensity(0.45), body);
      this.props.push({ kind: 'cone', body, indexInMesh: idx, originX: x, originY: y, originZ: z });
    });

    crateSpots.forEach(([x, z], idx) => {
      const y = world.groundHeightAt(x, z, null) + 0.48;
      const body = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setLinearDamping(0.7)
          .setAngularDamping(0.9)
      );
      rWorld.createCollider(RAPIER.ColliderDesc.cuboid(0.46, 0.46, 0.46).setDensity(1.3), body);
      this.props.push({ kind: 'crate', body, indexInMesh: idx, originX: x, originY: y, originZ: z });
    });

    barrelSpots.forEach(([x, z], idx) => {
      const y = world.groundHeightAt(x, z, null) + 0.56;
      const body = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setLinearDamping(0.65)
          .setAngularDamping(0.85)
      );
      rWorld.createCollider(RAPIER.ColliderDesc.cylinder(0.54, 0.38).setDensity(1.6), body);
      this.props.push({ kind: 'barrel', body, indexInMesh: idx, originX: x, originY: y, originZ: z });
    });

    barrierSpots.forEach(([x, z], idx) => {
      const y = world.groundHeightAt(x, z, null) + 0.46;
      const body = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setLinearDamping(0.8)
          .setAngularDamping(1.0)
      );
      rWorld.createCollider(RAPIER.ColliderDesc.cuboid(0.87, 0.44, 0.17).setDensity(1.1), body);
      this.props.push({ kind: 'barrier', body, indexInMesh: idx, originX: x, originY: y, originZ: z });
    });

    trashBinSpots.forEach(([x, z], idx) => {
      const y = world.groundHeightAt(x, z, null) + 0.5;
      const body = rWorld.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setLinearDamping(0.75)
          .setAngularDamping(0.95)
      );
      rWorld.createCollider(RAPIER.ColliderDesc.cylinder(0.48, 0.3).setDensity(0.85), body);
      this.props.push({ kind: 'trashbin', body, indexInMesh: idx, originX: x, originY: y, originZ: z });
    });

    this.syncPropMeshes();
    this.conesInst.computeBoundingSphere();
    this.cratesInst.computeBoundingSphere();
    this.barrelsInst.computeBoundingSphere();
    this.barriersInst.computeBoundingSphere();
    this.trashBinsInst.computeBoundingSphere();
    this.propGroup.add(this.conesInst, this.cratesInst, this.barrelsInst, this.barriersInst, this.trashBinsInst);
  }

  public setVisible(visible: boolean) {
    this.propGroup.visible = visible;
  }

  public updatePlayerKinematics(x: number, y: number, z: number) {
    if (!this.ready || !this.playerBody) return;
    this.playerBody.setNextKinematicTranslation({ x, y: y + 0.9, z });
  }

  public updateVehicleKinematics(
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    halfW = 1.1,
    halfH = 0.72,
    halfL = 2.3
  ) {
    if (!this.ready || !this.vehicleBody) return;
    if (!active) {
      this.vehicleBody.setNextKinematicTranslation({ x: 0, y: -50, z: 0 });
      return;
    }
    if (this.vehicleCollider) {
      this.vehicleCollider.setHalfExtents({ x: halfW, y: halfH, z: halfL });
    }
    this._dummy.rotation.set(pitch, yaw, roll, 'YXZ');
    this._quat.setFromEuler(this._dummy.rotation);
    this.vehicleBody.setNextKinematicTranslation({ x, y: y + halfH + 0.08, z });
    this.vehicleBody.setNextKinematicRotation({
      x: this._quat.x,
      y: this._quat.y,
      z: this._quat.z,
      w: this._quat.w,
    });
  }

  public applyExplosionImpulse(ex: number, ey: number, ez: number, radius = 14, strength = 28) {
    if (!this.ready) return;
    for (const p of this.props) {
      const t = p.body.translation();
      const dx = t.x - ex;
      const dy = t.y - ey;
      const dz = t.z - ez;
      const d = Math.hypot(dx, dy, dz);
      if (d < radius && d > 0.05) {
        const scale = ((radius - d) / radius) * strength;
        p.body.applyImpulse(
          { x: (dx / d) * scale, y: scale * 0.9 + 5, z: (dz / d) * scale },
          true
        );
      }
    }
  }

  public step(dt: number) {
    if (!this.ready || !this.rapierWorld || !this.propGroup.visible) return;
    this.rapierWorld.timestep = Math.min(0.033, Math.max(0.004, dt));
    this.rapierWorld.step();
    this.syncPropMeshes();
  }

  private syncPropMeshes() {
    let coneDirty = !this._initialSynced;
    let crateDirty = !this._initialSynced;
    let barrelDirty = !this._initialSynced;
    let barrierDirty = !this._initialSynced;
    let binDirty = !this._initialSynced;

    for (const p of this.props) {
      if (this._initialSynced && p.body.isSleeping()) continue;
      const t = p.body.translation();
      const r = p.body.rotation();
      if (t.y < -15 || !Number.isFinite(t.x) || !Number.isFinite(t.y) || !Number.isFinite(t.z)) {
        p.body.setTranslation({ x: p.originX, y: p.originY + 0.5, z: p.originZ }, true);
        p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
      this._pos.set(t.x, t.y, t.z);
      this._quat.set(r.x, r.y, r.z, r.w);
      this._dummy.position.copy(this._pos);
      this._dummy.quaternion.copy(this._quat);
      this._dummy.scale.setScalar(1);
      this._dummy.updateMatrix();
      if (p.kind === 'cone' && this.conesInst) {
        this.conesInst.setMatrixAt(p.indexInMesh, this._dummy.matrix);
        coneDirty = true;
      } else if (p.kind === 'crate' && this.cratesInst) {
        this.cratesInst.setMatrixAt(p.indexInMesh, this._dummy.matrix);
        crateDirty = true;
      } else if (p.kind === 'barrel' && this.barrelsInst) {
        this.barrelsInst.setMatrixAt(p.indexInMesh, this._dummy.matrix);
        barrelDirty = true;
      } else if (p.kind === 'barrier' && this.barriersInst) {
        this.barriersInst.setMatrixAt(p.indexInMesh, this._dummy.matrix);
        barrierDirty = true;
      } else if (p.kind === 'trashbin' && this.trashBinsInst) {
        this.trashBinsInst.setMatrixAt(p.indexInMesh, this._dummy.matrix);
        binDirty = true;
      }
    }
    if (coneDirty && this.conesInst) this.conesInst.instanceMatrix.needsUpdate = true;
    if (crateDirty && this.cratesInst) this.cratesInst.instanceMatrix.needsUpdate = true;
    if (barrelDirty && this.barrelsInst) this.barrelsInst.instanceMatrix.needsUpdate = true;
    if (barrierDirty && this.barriersInst) this.barriersInst.instanceMatrix.needsUpdate = true;
    if (binDirty && this.trashBinsInst) this.trashBinsInst.instanceMatrix.needsUpdate = true;
    this._initialSynced = true;
  }

  public dispose() {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    try {
      this.rapierWorld?.free();
    } catch {
      // ignore cleanup error
    }
    this.rapierWorld = null;
  }
}
