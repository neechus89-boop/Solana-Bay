import * as THREE from 'three';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  gravity: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 360;
const MAX_SKIDMARKS = 520;

export class VFXManager {
  private instanced: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private cursor = 0;
  private dummy = new THREE.Object3D();

  // Persistent Pooled Tire Skidmarks (InstancedMesh for 0 draw call overhead!)
  private skidInst: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidDirty = false;

  // Muzzle flash / Atomic impact dynamic light
  private muzzleLight: THREE.PointLight;
  private muzzleTimer = 0;

  // Ambient coastal seagulls + circling city helicopter
  private seagulls: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; cx: number; cz: number; r: number; speed: number; phase: number; alt: number }[] = [];
  private helicopter: THREE.Group;
  private heliRotor: THREE.Mesh;
  private heliNavRed: THREE.MeshStandardMaterial;
  private heliNavGreen: THREE.MeshStandardMaterial;

  private rootGroup = new THREE.Group();

  constructor(scene: THREE.Scene) {
    const geo = new THREE.IcosahedronGeometry(0.32, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instanced.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        startScale: 0.5,
        endScale: 1.5,
        gravity: 0,
        color: new THREE.Color('#ffffff'),
      });
      this.instanced.setMatrixAt(i, zeroMat);
      this.instanced.setColorAt(i, new THREE.Color('#ffffff'));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.rootGroup.add(this.instanced);

    // Matte Dark Rubber Tire Skidmarks InstancedMesh
    const skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: '#111114',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.skidInst = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDMARKS);
    this.skidInst.frustumCulled = false;
    for (let i = 0; i < MAX_SKIDMARKS; i++) {
      this.skidInst.setMatrixAt(i, zeroMat);
    }
    this.skidInst.instanceMatrix.needsUpdate = true;
    this.rootGroup.add(this.skidInst);

    // Weapon muzzle flash / Atomic blast light
    this.muzzleLight = new THREE.PointLight('#fbbf24', 0, 28, 1.8);
    this.rootGroup.add(this.muzzleLight);

    // Coastal Seagulls over Golden Coast Beach & Marina
    const birdMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.82 });
    const wingGeo = new THREE.BoxGeometry(0.65, 0.05, 0.22);
    const bodyGeo = new THREE.BoxGeometry(0.18, 0.14, 0.52);

    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, birdMat);
      const wingL = new THREE.Mesh(wingGeo, birdMat);
      wingL.position.set(-0.34, 0, 0);
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      wingR.position.set(0.34, 0, 0);
      g.add(body, wingL, wingR);
      this.rootGroup.add(g);
      this.seagulls.push({
        group: g,
        wingL,
        wingR,
        cx: 182 + (i % 3) * 28,
        cz: -140 + i * 36,
        r: 18 + (i % 4) * 9,
        speed: 0.35 + (i % 3) * 0.12,
        phase: i * 1.1,
        alt: 16 + (i % 5) * 4,
      });
    }

    // Solana Sky Patrol / News Helicopter cruising high over Downtown & Coast
    this.helicopter = new THREE.Group();
    const heliPaint = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.72, metalness: 0.15 });
    const heliAccent = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.55, roughness: 0.7 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: '#a1a1aa', roughness: 0.65, metalness: 0.3 });
    this.heliNavRed = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.0 });
    this.heliNavGreen = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 2.0 });

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.8, 4.4), heliPaint);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.36, 4.46), heliAccent);
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 5.2), heliPaint);
    tailBoom.position.set(0, 0.35, -4.4);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.6, 1.0), heliAccent);
    tailFin.position.set(0, 0.9, -6.8);
    this.heliRotor = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.08, 0.32), rotorMat);
    this.heliRotor.position.set(0, 1.35, 0);
    const navL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), this.heliNavRed);
    navL.position.set(-1.15, -0.2, 0.8);
    const navR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), this.heliNavGreen);
    navR.position.set(1.15, -0.2, 0.8);
    this.helicopter.add(cabin, stripe, tailBoom, tailFin, this.heliRotor, navL, navR);
    this.rootGroup.add(this.helicopter);

    scene.add(this.rootGroup);
  }

  public setVisible(visible: boolean) {
    this.rootGroup.visible = visible;
  }

  public addSkidMark(x: number, y: number, z: number, yaw: number, widthScale = 1.0) {
    this.dummy.position.set(x, y + 0.045, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(widthScale, 1, 1.15);
    this.dummy.updateMatrix();
    this.skidInst.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDMARKS;
    this.skidDirty = true;
  }

  private spawnParticle(opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    startScale: number;
    endScale: number;
    gravity: number;
    colorHex: string;
  }) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.vz = opts.vz;
    p.age = 0;
    p.life = opts.life;
    p.startScale = opts.startScale;
    p.endScale = opts.endScale;
    p.gravity = opts.gravity;
    p.color.set(opts.colorHex);
  }

  public spawnDriftSmoke(x: number, y: number, z: number, intensity = 1) {
    const count = intensity > 1.3 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.55,
        y: y + 0.16,
        z: z + (Math.random() - 0.5) * 0.55,
        vx: (Math.random() - 0.5) * 1.9,
        vy: 0.9 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 1.9,
        life: 0.65 + Math.random() * 0.35,
        startScale: 0.72 * intensity,
        endScale: 3.1 * intensity,
        gravity: -0.5,
        colorHex: i === 0 ? '#e4e4e7' : '#cbd5e1',
      });
    }
  }

  public spawnDriftSparks(x: number, y: number, z: number, backDirX: number, backDirZ: number) {
    for (let i = 0; i < 3; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.35,
        y: y + 0.12,
        z: z + (Math.random() - 0.5) * 0.35,
        vx: backDirX * (6 + Math.random() * 7) + (Math.random() - 0.5) * 3.5,
        vy: 1.6 + Math.random() * 2.8,
        vz: backDirZ * (6 + Math.random() * 7) + (Math.random() - 0.5) * 3.5,
        life: 0.24 + Math.random() * 0.14,
        startScale: 0.26,
        endScale: 0.04,
        gravity: 13,
        colorHex: i % 2 === 0 ? '#fbbf24' : '#f97316',
      });
    }
  }

  public spawnMachTrail(x: number, y: number, z: number, backDirX: number, backDirZ: number) {
    this.spawnParticle({
      x: x + (Math.random() - 0.5) * 0.3,
      y: y + 0.55,
      z: z + (Math.random() - 0.5) * 0.3,
      vx: backDirX * 14 + (Math.random() - 0.5) * 2.2,
      vy: 0.5 + Math.random() * 1.0,
      vz: backDirZ * 14 + (Math.random() - 0.5) * 2.2,
      life: 0.32,
      startScale: 1.15,
      endScale: 3.6,
      gravity: 0,
      colorHex: Math.random() > 0.45 ? '#38bdf8' : '#e0f2fe',
    });
  }

  public spawnNitroFlame(x: number, y: number, z: number, backDirX: number, backDirZ: number) {
    this.spawnParticle({
      x: x + (Math.random() - 0.5) * 0.16,
      y: y + 0.35,
      z: z + (Math.random() - 0.5) * 0.16,
      vx: backDirX * (5 + Math.random() * 4) + (Math.random() - 0.5) * 0.8,
      vy: 0.3 + Math.random() * 0.6,
      vz: backDirZ * (5 + Math.random() * 4) + (Math.random() - 0.5) * 0.8,
      life: 0.22 + Math.random() * 0.12,
      startScale: 0.72,
      endScale: 0.1,
      gravity: 0,
      colorHex: Math.random() > 0.35 ? '#38bdf8' : '#fbbf24',
    });
  }

  public spawnCollisionSparks(x: number, y: number, z: number, count = 8) {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x,
        y: y + 0.5,
        z,
        vx: (Math.random() - 0.5) * 9,
        vy: 2.5 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 9,
        life: 0.35 + Math.random() * 0.25,
        startScale: 0.35,
        endScale: 0.05,
        gravity: 14,
        colorHex: i % 2 === 0 ? '#fbbf24' : '#fb923c',
      });
    }
  }

  public spawnImpactSparks(x: number, y: number, z: number, colorHex = '#fbbf24', count = 10) {
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + (Math.random() - 0.5) * 0.4,
        z: z + (Math.random() - 0.5) * 0.6,
        vx: (Math.random() - 0.5) * 11,
        vy: 2.0 + Math.random() * 6.0,
        vz: (Math.random() - 0.5) * 11,
        life: 0.32 + Math.random() * 0.24,
        startScale: 0.44,
        endScale: 0.06,
        gravity: 11,
        colorHex,
      });
    }
  }

  public triggerMuzzleFlash(x: number, y: number, z: number, isStun = false) {
    this.muzzleLight.position.set(x, y, z);
    this.muzzleLight.color.set(isStun ? '#38bdf8' : '#fbbf24');
    this.muzzleLight.intensity = 18;
    this.muzzleTimer = 0.065;

    for (let i = 0; i < 4; i++) {
      this.spawnParticle({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 4,
        vy: (Math.random() - 0.5) * 3,
        vz: (Math.random() - 0.5) * 4,
        life: 0.14,
        startScale: 0.42,
        endScale: 0.04,
        gravity: 2,
        colorHex: isStun ? '#38bdf8' : '#fde047',
      });
    }
  }

  public spawnWaterSplash(x: number, y: number, z: number) {
    for (let i = 0; i < 3; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + 0.1,
        z: z + (Math.random() - 0.5) * 0.6,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 1.5 + Math.random() * 1.8,
        vz: (Math.random() - 0.5) * 2.2,
        life: 0.42,
        startScale: 0.35,
        endScale: 0.85,
        gravity: 6.5,
        colorHex: '#e0f2fe',
      });
    }
  }

  public spawnSandDust(x: number, y: number, z: number) {
    this.spawnParticle({
      x: x + (Math.random() - 0.5) * 0.8,
      y: y + 0.2,
      z: z + (Math.random() - 0.5) * 0.8,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 0.8 + Math.random() * 1.1,
      vz: (Math.random() - 0.5) * 2.4,
      life: 0.55,
      startScale: 0.55,
      endScale: 2.2,
      gravity: 1.4,
      colorHex: '#d6b888',
    });
  }

  public spawnAfterburner(x: number, y: number, z: number, backDirX: number, backDirY: number, backDirZ: number) {
    this.spawnParticle({
      x,
      y,
      z,
      vx: backDirX * 16 + (Math.random() - 0.5) * 1.4,
      vy: backDirY * 16 + (Math.random() - 0.5) * 1.4,
      vz: backDirZ * 16 + (Math.random() - 0.5) * 1.4,
      life: 0.25,
      startScale: 1.05,
      endScale: 0.15,
      gravity: 0,
      colorHex: Math.random() > 0.4 ? '#38bdf8' : '#fb923c',
    });
  }

  public spawnExplosion(x: number, y: number, z: number) {
    this.muzzleLight.position.set(x, y + 1.5, z);
    this.muzzleLight.color.set('#f97316');
    this.muzzleLight.intensity = 42;
    this.muzzleTimer = 0.22;

    for (let i = 0; i < 18; i++) {
      const fire = i < 12;
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 1.4,
        y: y + 0.6 + Math.random() * 1.0,
        z: z + (Math.random() - 0.5) * 1.4,
        vx: (Math.random() - 0.5) * 16,
        vy: 4 + Math.random() * 12,
        vz: (Math.random() - 0.5) * 16,
        life: fire ? 0.45 + Math.random() * 0.25 : 0.9 + Math.random() * 0.4,
        startScale: fire ? 1.4 : 1.1,
        endScale: fire ? 0.2 : 3.4,
        gravity: fire ? 6 : -1.5,
        colorHex: fire ? (i % 2 === 0 ? '#f97316' : '#fde047') : '#3f3f46',
      });
    }
  }

  /** Massive concrete debris chunks, dust plumes & fireballs when Godzilla collapses a building! */
  public spawnBuildingCollapseRubble(x: number, y: number, z: number, radius = 10) {
    this.muzzleLight.position.set(x, y + 6, z);
    this.muzzleLight.color.set('#fb923c');
    this.muzzleLight.intensity = 55;
    this.muzzleTimer = 0.35;

    for (let i = 0; i < 28; i++) {
      const isDebris = i < 12;
      const isFire = i >= 12 && i < 18;
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * radius * 1.4,
        y: y + 1.5 + Math.random() * 8,
        z: z + (Math.random() - 0.5) * radius * 1.4,
        vx: (Math.random() - 0.5) * (isDebris ? 22 : 12),
        vy: isDebris ? 6 + Math.random() * 14 : 2.5 + Math.random() * 6,
        vz: (Math.random() - 0.5) * (isDebris ? 22 : 12),
        life: isDebris ? 1.15 + Math.random() * 0.45 : isFire ? 0.65 : 1.7 + Math.random() * 0.7,
        startScale: isDebris ? 1.4 : isFire ? 2.4 : 2.8,
        endScale: isDebris ? 0.9 : isFire ? 0.5 : 8.5,
        gravity: isDebris ? 22 : isFire ? -1.5 : -0.8,
        colorHex: isDebris ? '#64748b' : isFire ? '#f97316' : '#94a3b8',
      });
    }
  }

  /** Electric cyan-blue Atomic Breath plasma detonation VFX! */
  public spawnAtomicImpact(x: number, y: number, z: number) {
    this.muzzleLight.position.set(x, y + 3, z);
    this.muzzleLight.color.set('#38bdf8');
    this.muzzleLight.intensity = 65;
    this.muzzleTimer = 0.25;

    for (let i = 0; i < 14; i++) {
      const core = i < 8;
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 4.5,
        y: y + 1.2 + Math.random() * 3.5,
        z: z + (Math.random() - 0.5) * 4.5,
        vx: (Math.random() - 0.5) * 24,
        vy: 4 + Math.random() * 14,
        vz: (Math.random() - 0.5) * 24,
        life: core ? 0.48 : 0.85,
        startScale: core ? 2.2 : 3.2,
        endScale: core ? 0.35 : 6.8,
        gravity: core ? 3 : -1.2,
        colorHex: core ? (i % 2 === 0 ? '#38bdf8' : '#e0f2fe') : '#0284c7',
      });
    }
  }

  public update(dt: number, elapsed: number) {
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleLight.intensity = 0;
      }
    }

    if (this.skidDirty) {
      this.skidDirty = false;
      this.skidInst.instanceMatrix.needsUpdate = true;
    }

    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.position.set(0, -100, 0);
        this.dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.age / p.life;
      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, t) * (1 - t * 0.45);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.age * 2, p.age * 3, 0);
      this.dummy.scale.setScalar(Math.max(0.01, scale));
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
      this.instanced.setColorAt(i, p.color);
    }

    if (dirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
      if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    }

    // Animate coastal seagulls
    for (const s of this.seagulls) {
      const angle = elapsed * s.speed + s.phase;
      const x = s.cx + Math.cos(angle) * s.r;
      const z = s.cz + Math.sin(angle) * s.r;
      const y = s.alt + Math.sin(elapsed * 1.4 + s.phase) * 1.5;
      s.group.position.set(x, y, z);
      s.group.rotation.y = -angle;
      const flap = Math.sin(elapsed * 7.5 + s.phase * 2) * 0.48;
      s.wingL.rotation.z = flap;
      s.wingR.rotation.z = -flap;
    }

    // Animate circling helicopter
    const hAngle = elapsed * 0.085;
    const hx = 30 + Math.cos(hAngle) * 145;
    const hz = 10 + Math.sin(hAngle) * 165;
    this.helicopter.position.set(hx, 68 + Math.sin(elapsed * 0.6) * 2.5, hz);
    this.helicopter.rotation.y = -hAngle;
    this.helicopter.rotation.x = 0.08;
    this.heliRotor.rotation.y += dt * 26;
    const blink = Math.sin(elapsed * 8) > 0.2 ? 2.5 : 0.2;
    this.heliNavRed.emissiveIntensity = blink;
    this.heliNavGreen.emissiveIntensity = blink;
  }

  public dispose() {
    this.instanced.geometry.dispose();
    (this.instanced.material as THREE.Material).dispose();
    this.skidInst.geometry.dispose();
    (this.skidInst.material as THREE.Material).dispose();
  }
}
