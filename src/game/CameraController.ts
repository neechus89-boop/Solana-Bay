import * as THREE from 'three';
import { CameraMode, RockDrakeState } from './types';

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public yaw = -Math.PI / 2;
  public pitch = 0.04;
  public sensitivity = 1.0;
  public mode: CameraMode = 'chase'; // Default 3rd-Person Spider-Man view!
  public shoulderSide: 'right' | 'left' = 'right';
  private currentShoulderSign = 1;

  private currentPos = new THREE.Vector3(64, 3.2, 28);
  private currentLook = new THREE.Vector3(64, 1.65, 22);
  private _desiredPos = new THREE.Vector3();
  private _desiredLook = new THREE.Vector3();
  private _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private cinematicOrbit = 0;
  private shakeIntensity = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private allowWidePitch = false;

  // Grounded First-Person physical camera motion state
  private bobPhase = 0;
  private bobAmp = 0;
  private eyeHeight = 1.64;
  private landingDip = 0;
  private landingVel = 0;
  private wasGrounded = true;
  private wasInVehicle = false;
  private vehicleEnterBlend = 1;
  private cabinLookYawOffset = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(66, aspect, 0.12, 9500);
    this.camera.position.copy(this.currentPos);
  }

  public addShake(amount: number) {
    this.shakeIntensity = Math.min(1.6, Math.max(this.shakeIntensity, amount));
  }

  public addRecoil(pitchKick: number, yawKick: number) {
    this.recoilPitch = Math.min(0.14, this.recoilPitch + pitchKick);
    this.recoilYaw = THREE.MathUtils.clamp(this.recoilYaw + yawKick, -0.08, 0.08);
  }

  public cycleMode(): CameraMode {
    const order: CameraMode[] = ['fpv', 'chase', 'hood', 'cinematic'];
    const idx = order.indexOf(this.mode);
    this.mode = order[(idx + 1) % order.length];
    return this.mode;
  }

  public setMode(mode: CameraMode) {
    this.mode = mode;
  }

  public toggleShoulder(): 'right' | 'left' {
    this.shoulderSide = this.shoulderSide === 'right' ? 'left' : 'right';
    return this.shoulderSide;
  }

  public addMouseDelta(dx: number, dy: number) {
    const scale = 0.0022 * this.sensitivity;
    if (this.mode === 'fpv') {
      this.yaw -= dx * scale;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * scale, -1.24, 1.24);
      this.cabinLookYawOffset = THREE.MathUtils.clamp(this.cabinLookYawOffset - dx * scale, -1.15, 1.15);
    } else {
      this.yaw -= dx * scale;
      const minP = this.allowWidePitch ? -1.12 : -0.45;
      const maxP = this.allowWidePitch ? 1.18 : 1.18;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * scale, minP, maxP);
    }
  }

  public resize(width: number, height: number) {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public snapTo(target: THREE.Vector3) {
    this.currentLook.copy(target);
    if (this.mode === 'fpv') {
      this.currentPos.set(target.x, target.y + 1.64, target.z);
    } else {
      this.currentPos.set(target.x + 6, target.y + 4, target.z + 6);
    }
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public update(
    dt: number,
    targetPos: THREE.Vector3,
    options: {
      inVehicle: boolean;
      vehicleYaw: number;
      playerYaw?: number;
      speedKmh: number;
      isAiming: boolean;
      insideInterior: boolean;
      autoFollowVehicle: boolean;
      isNitro?: boolean;
      isAircraft?: boolean;
      isTank?: boolean;
      vehiclePitch?: number;
      vehicleRoll?: number;
      vehicleBodyPitch?: number;
      vehicleBodyRoll?: number;
      vehicleWidth?: number;
      vehicleHeight?: number;
      vehicleLength?: number;
      isMotorcycle?: boolean;
      playerSpeed?: number;
      isSprinting?: boolean;
      isCrouching?: boolean;
      isGrounded?: boolean;
      isWebSwinging?: boolean;
      isWallClimbing?: boolean;
      ridingKong?: boolean;
      ridingGodzilla?: boolean;
      ridingDrake?: boolean;
      drakeState?: RockDrakeState;
      ridingDino?: boolean;
      dinoCamDist?: number;
      dinoCamHeight?: number;
      dinoFovBoost?: number;
      dinoWidePitch?: boolean;
      dinoUnderwater?: boolean;
      isDrifting?: boolean;
      phoneCameraMode?: 'off' | 'rear' | 'selfie';
      phoneZoom?: number;
    }
  ) {
    this.allowWidePitch = Boolean(options.ridingDrake || options.dinoWidePitch);
    // Decay Kong stomp / explosion trauma screen shake & spring recoil
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.45);
    }
    if (this.recoilPitch !== 0 || this.recoilYaw !== 0) {
      this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 12, dt);
      this.recoilYaw = THREE.MathUtils.damp(this.recoilYaw, 0, 12, dt);
      if (Math.abs(this.recoilPitch) < 0.0005) this.recoilPitch = 0;
      if (Math.abs(this.recoilYaw) < 0.0005) this.recoilYaw = 0;
    }
    // Detect vehicle enter/exit transition for smooth camera blending
    if (options.inVehicle !== this.wasInVehicle) {
      this.wasInVehicle = options.inVehicle;
      this.vehicleEnterBlend = 0;
      this.cabinLookYawOffset = 0;
      if (options.inVehicle && this.mode === 'fpv') {
        this.pitch = -0.04;
      }
    }
    this.vehicleEnterBlend = Math.min(1, this.vehicleEnterBlend + dt * 3.8);

    // Live iPhone Duo Front Selfie Camera
    if (options.phoneCameraMode === 'selfie') {
      const baseYaw = options.inVehicle ? options.vehicleYaw : (options.playerYaw ?? 0);
      const orbitOffset = this.yaw * 0.35;
      const frontYaw = baseYaw + Math.sin(orbitOffset) * 0.45;
      const dist = options.inVehicle ? 2.85 : 1.75;
      const eyeY = targetPos.y + (options.inVehicle ? 1.48 : 1.56);
      this._desiredLook.set(targetPos.x, eyeY - 0.06, targetPos.z);
      this._desiredPos.set(
        targetPos.x + Math.sin(frontYaw) * dist,
        eyeY + 0.14 + THREE.MathUtils.clamp(this.pitch * 0.35, -0.25, 0.35),
        targetPos.z + Math.cos(frontYaw) * dist
      );
      const alpha = 1 - Math.exp(-14 * dt);
      this.currentPos.lerp(this._desiredPos, alpha);
      this.currentLook.lerp(this._desiredLook, alpha);
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      const zoom = options.phoneZoom ?? 1;
      const targetFov = THREE.MathUtils.clamp(54 / zoom, 22, 92);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Live iPhone Duo Rear Dual Fusion Camera (0.5x Ultra Wide / 1x Main / 2x Telephoto)
    if (options.phoneCameraMode === 'rear') {
      const eyeY = targetPos.y + (options.inVehicle ? 1.52 : 1.62);
      const lookYaw = this.mode === 'fpv' ? this.yaw : this.yaw + Math.PI;
      const lookPitch = this.mode === 'fpv' ? this.pitch : -this.pitch * 0.7;
      const cosP = Math.cos(lookPitch);
      const sinP = Math.sin(lookPitch);
      const fwdX = -Math.sin(lookYaw) * cosP;
      const fwdZ = -Math.cos(lookYaw) * cosP;
      this._desiredPos.set(targetPos.x + fwdX * 0.25, eyeY, targetPos.z + fwdZ * 0.25);
      this._desiredLook.set(
        this._desiredPos.x + fwdX * 25,
        this._desiredPos.y + sinP * 25,
        this._desiredPos.z + fwdZ * 25
      );
      const alpha = 1 - Math.exp(-18 * dt);
      this.currentPos.lerp(this._desiredPos, alpha);
      this.currentLook.lerp(this._desiredLook, alpha);
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      const zoom = options.phoneZoom ?? 1;
      const targetFov = THREE.MathUtils.clamp(64 / zoom, 22, 98);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // 1. TRUE FIRST-PERSON VIEW (FPV) — ON FOOT & VEHICLE INTERIOR COCKPIT
    if (this.mode === 'fpv') {
      if (options.inVehicle) {
        // Auto-center driver head look slightly when accelerating forward
        if (options.autoFollowVehicle && Math.abs(options.speedKmh) > 5) {
          this.cabinLookYawOffset = THREE.MathUtils.damp(this.cabinLookYawOffset, 0, 3.2, dt);
        }

        const fx = Math.sin(options.vehicleYaw);
        const fz = Math.cos(options.vehicleYaw);
        const rx = Math.cos(options.vehicleYaw);
        const rz = -Math.sin(options.vehicleYaw);

        const vehH = options.vehicleHeight ?? 1.42;
        const vehL = options.vehicleLength ?? 4.6;
        const isMotoOrTankOrAir = Boolean(options.isAircraft || options.isTank || options.isMotorcycle);

        // Driver seat position inside cockpit (left-hand drive: +0.38 along car's local +X)
        const seatSide = isMotoOrTankOrAir ? 0 : 0.38;
        const seatBack = options.isAircraft ? 0.35 : options.isTank ? 0.2 : options.isMotorcycle ? -0.15 : -vehL * 0.08;
        const seatY = options.isAircraft
          ? 1.72
          : options.isTank
          ? 2.25
          : options.isMotorcycle
          ? 1.38
          : Math.max(1.06, vehH * 0.78 + 0.14);

        const bodyRoll = options.vehicleBodyRoll ?? 0;
        const bodyPitch = options.vehicleBodyPitch ?? 0;

        this._desiredPos.set(
          targetPos.x + fx * seatBack + rx * seatSide,
          targetPos.y + seatY + bodyPitch * 0.18,
          targetPos.z + fz * seatBack + rz * seatSide
        );

        const blendAlpha = this.vehicleEnterBlend < 0.99 ? 1 - Math.exp(-12 * dt) : 1 - Math.exp(-28 * dt);
        this.currentPos.lerp(this._desiredPos, blendAlpha);
        this.camera.position.copy(this.currentPos);

        // Facing vehicle forward (+Z local -> yaw = vehicleYaw + PI in Three.js -Z camera space)
        const lookYaw = options.vehicleYaw + Math.PI + this.cabinLookYawOffset;
        const pitchBase = options.isAircraft ? -(options.vehiclePitch ?? 0) : -bodyPitch * 0.45;
        const lookPitch = THREE.MathUtils.clamp(this.pitch * 0.65 + pitchBase, -0.52, 0.65);
        const lookRoll = (options.vehicleRoll ?? 0) * 0.6 + bodyRoll * 0.48;

        this._euler.set(lookPitch, lookYaw, lookRoll, 'YXZ');
        this.camera.quaternion.setFromEuler(this._euler);

        // Keep controller yaw aligned so minimap/compass match vehicle heading
        this.yaw = lookYaw;

        const targetFov = 70 + Math.min(16, options.speedKmh * 0.09) + (options.isNitro ? 9 : 0);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
        this.camera.updateProjectionMatrix();
        return;
      }

      // ON-FOOT GROUNDED FIRST-PERSON VIEW WITH HEAD-BOB, LANDING DIP & SPRINT FOV
      const grounded = options.isGrounded ?? true;
      if (!this.wasGrounded && grounded) {
        // Trigger subtle physical landing impact dip
        this.landingVel = -1.65;
      }
      this.wasGrounded = grounded;

      // Spring-damper for landing dip
      this.landingVel += (-this.landingDip * 85 - this.landingVel * 14) * dt;
      this.landingDip = THREE.MathUtils.clamp(this.landingDip + this.landingVel * dt, -0.22, 0.06);

      // Smooth crouch height damping
      const targetEyeH = options.isCrouching ? 1.06 : 1.64;
      this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEyeH, 12, dt);

      // Realistic walking / sprinting head-bob
      const speed = options.playerSpeed ?? 0;
      const movingOnGround = grounded && speed > 0.4;
      const targetBobAmp = movingOnGround ? (options.isSprinting ? 0.068 : options.isCrouching ? 0.022 : 0.038) : 0;
      this.bobAmp = THREE.MathUtils.damp(this.bobAmp, targetBobAmp, 10, dt);
      if (movingOnGround) {
        this.bobPhase += dt * (options.isSprinting ? 13.8 : options.isCrouching ? 6.8 : 9.4);
      }

      const bobY = Math.sin(this.bobPhase) * this.bobAmp;
      const bobX = Math.cos(this.bobPhase * 0.5) * this.bobAmp * 0.45;
      const bobRoll = Math.cos(this.bobPhase * 0.5) * this.bobAmp * 0.16;

      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      this._desiredPos.set(
        targetPos.x + rightX * bobX,
        targetPos.y + this.eyeHeight + bobY + this.landingDip,
        targetPos.z + rightZ * bobX
      );

      const posAlpha = this.vehicleEnterBlend < 0.99 ? 1 - Math.exp(-14 * dt) : 1;
      if (posAlpha >= 0.99) {
        this.currentPos.copy(this._desiredPos);
      } else {
        this.currentPos.lerp(this._desiredPos, posAlpha);
      }
      this.camera.position.copy(this.currentPos);

      this._euler.set(this.pitch + this.recoilPitch, this.yaw + this.recoilYaw, bobRoll, 'YXZ');
      this.camera.quaternion.setFromEuler(this._euler);

      const targetFov = options.isAiming ? 48 : options.isSprinting && speed > 4 ? 77 : options.isCrouching ? 65 : 68;
      if (Math.abs(this.camera.fov - targetFov) > 0.04) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // 2. Hood view (when cycling P)
    if (options.inVehicle && this.mode === 'hood') {
      const fx = Math.sin(options.vehicleYaw);
      const fz = Math.cos(options.vehicleYaw);
      const eyeH = options.isAircraft ? 1.85 : options.isTank ? 2.45 : 1.55;
      this._desiredPos.set(targetPos.x + fx * 0.55, targetPos.y + eyeH, targetPos.z + fz * 0.55);
      const lookPitch = options.isAircraft ? Math.sin(options.vehiclePitch ?? 0) * 18 : 0;
      this._desiredLook.set(targetPos.x + fx * 28, targetPos.y + eyeH - 0.15 + lookPitch, targetPos.z + fz * 28);
      this.currentPos.lerp(this._desiredPos, 1 - Math.exp(-20 * dt));
      this.currentLook.lerp(this._desiredLook, 1 - Math.exp(-20 * dt));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      const targetFov = 72 + Math.min(20, options.speedKmh * 0.1) + (options.isNitro ? 11 : 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // 3. Cinematic Orbit Camera
    if (this.mode === 'cinematic' && !options.insideInterior) {
      this.cinematicOrbit += dt * 0.32;
      const dist = options.isAircraft ? 18.5 : options.isTank ? 13.5 : options.inVehicle ? 11.5 : 6.4;
      const angle = options.inVehicle
        ? options.vehicleYaw + Math.PI * 0.72 + Math.sin(this.cinematicOrbit) * 0.45
        : this.yaw + Math.sin(this.cinematicOrbit) * 0.6;
      this._desiredLook.set(targetPos.x, targetPos.y + (options.inVehicle ? 1.6 : 1.45), targetPos.z);
      this._desiredPos.set(
        targetPos.x + Math.sin(angle) * dist,
        targetPos.y + (options.isAircraft ? 4.2 : options.inVehicle ? 2.4 : 1.85),
        targetPos.z + Math.cos(angle) * dist
      );
      this.currentPos.lerp(this._desiredPos, 1 - Math.exp(-4.5 * dt));
      this.currentLook.lerp(this._desiredLook, 1 - Math.exp(-7 * dt));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 5, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // 4. Standard Chase / 3rd-Person Orbit Camera
    if (options.inVehicle && options.autoFollowVehicle && (options.speedKmh > 6 || options.isAircraft)) {
      const behindYaw = options.vehicleYaw + Math.PI;
      let diff = ((behindYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-(options.isAircraft ? 3.2 : 2.4) * dt));
    }

    const machPullBack = options.inVehicle && options.speedKmh > 260 ? Math.min(7.2, (options.speedKmh - 260) * 0.004) : 0;
    const drakePullBack = options.ridingDrake
      ? options.drakeState === 'DASHING'
        ? 10.2
        : options.drakeState === 'GLIDING'
        ? 9.2 + Math.min(2.2, Math.max(0, options.speedKmh - 80) * 0.014)
        : options.drakeState === 'CLIMBING'
        ? 7.8
        : 7.4
      : 0;
    const baseDist = options.insideInterior
      ? 4.4
      : options.ridingGodzilla
      ? 35.0
      : options.ridingKong
      ? 18.5
      : options.ridingDino
      ? (options.dinoCamDist ?? 9.5) + Math.min(3.5, Math.max(0, options.speedKmh - 70) * 0.018)
      : options.ridingDrake
      ? drakePullBack
      : options.isAircraft
      ? 15.8
      : options.isTank
      ? 11.5
      : options.inVehicle
      ? 8.9 + machPullBack + (options.isDrifting ? 1.15 : 0)
      : options.isWebSwinging
      ? 8.2
      : options.isWallClimbing
      ? 6.4
      : options.isAiming
      ? 3.1
      : 5.5;

    const targetSign = this.shoulderSide === 'right' ? 1 : -1;
    this.currentShoulderSign = THREE.MathUtils.damp(this.currentShoulderSign, targetSign, 11, dt);
    const shoulderOffset = !options.inVehicle && !options.ridingKong && !options.ridingGodzilla && !options.ridingDrake && !options.ridingDino && options.isAiming ? 0.78 * this.currentShoulderSign : 0;
    const heightOffset = options.ridingGodzilla
      ? 5.8
      : options.ridingKong
      ? 2.4
      : options.ridingDino
      ? (options.dinoCamHeight ?? 1.8)
      : options.ridingDrake
      ? options.drakeState === 'CLIMBING'
        ? 0.45
        : 1.55
      : options.isAircraft
      ? 2.7
      : options.isTank
      ? 2.6
      : options.inVehicle
      ? 2.1
      : options.isAiming
      ? 1.55
      : 1.68;

    const cosP = Math.cos(this.pitch - this.recoilPitch * 0.55);
    const sinP = Math.sin(this.pitch - this.recoilPitch * 0.55);
    const sinY = Math.sin(this.yaw + this.recoilYaw);
    const cosY = Math.cos(this.yaw + this.recoilYaw);

    const rightX = cosY;
    const rightZ = -sinY;

    this._desiredLook.set(
      targetPos.x + rightX * shoulderOffset,
      targetPos.y + heightOffset,
      targetPos.z + rightZ * shoulderOffset
    );

    const minCamY =
      options.ridingGodzilla
        ? targetPos.y - 6.5
        : options.ridingKong
        ? targetPos.y - 4.0
        : options.ridingDino
        ? options.dinoWidePitch || options.dinoUnderwater
          ? targetPos.y - 10.5
          : targetPos.y - 1.2
        : options.ridingDrake
        ? options.drakeState === 'GROUND'
          ? targetPos.y + 0.35
          : targetPos.y - 8.5
        : options.isAircraft && targetPos.y > 6
        ? targetPos.y - 3.5
        : options.isWebSwinging || options.isWallClimbing
        ? targetPos.y - 2.5
        : targetPos.y + 0.65;
    this._desiredPos.set(
      this._desiredLook.x + sinY * cosP * baseDist,
      Math.max(
        minCamY,
        this._desiredLook.y +
          sinP * baseDist +
          (options.ridingGodzilla
            ? 5.5
            : options.ridingKong
            ? 3.2
            : options.ridingDino
            ? options.dinoUnderwater
              ? 0.4
              : 1.15
            : options.ridingDrake
            ? options.drakeState === 'GLIDING' || options.drakeState === 'DASHING'
              ? 0.9
              : 0.55
            : options.isAircraft
            ? 2.2
            : options.inVehicle
            ? 1.25
            : 0.42)
      ),
      this._desiredLook.z + cosY * cosP * baseDist
    );

    const smooth = options.isAiming
      ? 16
      : options.ridingDino
      ? 12.5
      : options.ridingDrake
      ? options.drakeState === 'DASHING'
        ? 15
        : 12
      : options.ridingGodzilla
      ? 9
      : options.ridingKong
      ? 10
      : options.isWebSwinging
      ? 12
      : options.isAircraft
      ? 11
      : 10.5;
    const alpha = 1 - Math.exp(-smooth * dt);
    this.currentPos.lerp(this._desiredPos, alpha);
    this.currentLook.lerp(this._desiredLook, alpha);

    // Apply tactile Kong/Godzilla stomp/smash or Rock Drake dash/latch trauma shake
    if (this.shakeIntensity > 0.005) {
      const s = this.shakeIntensity * this.shakeIntensity * 0.55;
      this.camera.position.set(
        this.currentPos.x + (Math.random() - 0.5) * s,
        this.currentPos.y + (Math.random() - 0.5) * s,
        this.currentPos.z + (Math.random() - 0.5) * s
      );
    } else {
      this.camera.position.copy(this.currentPos);
    }
    this.camera.lookAt(this.currentLook);

    const targetFov = options.isAiming
      ? 46
      : options.ridingDino
      ? 66 + Math.min(24, (options.dinoFovBoost ?? 0) + Math.max(0, options.speedKmh - 45) * 0.09)
      : options.ridingDrake
      ? options.drakeState === 'DASHING'
        ? 88
        : options.drakeState === 'GLIDING'
        ? 68 + Math.min(18, Math.max(0, options.speedKmh - 55) * 0.11)
        : 66 + Math.min(7, options.speedKmh * 0.06)
      : options.ridingGodzilla
      ? 76 + Math.min(12, options.speedKmh * 0.12)
      : options.ridingKong
      ? 72 + Math.min(10, options.speedKmh * 0.09)
      : options.isAircraft
      ? 65 + Math.min(22, options.speedKmh * 0.08) + (options.isNitro ? 10 : 0)
      : options.inVehicle
      ? 62 + Math.min(34, options.speedKmh * 0.032) + (options.isNitro ? 9 : 0) + (options.isDrifting ? 5 : 0)
      : options.isWebSwinging
      ? 80
      : 63;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
