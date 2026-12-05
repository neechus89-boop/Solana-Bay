import * as THREE from 'three';
import { WeatherType } from './types';
import { WorldManager } from './WorldManager';

export class WeatherManager {
  public timeOfDay = 14.5; // Start in crisp GTA V California afternoon sunlight
  public weather: WeatherType = 'clear';
  public timeScale = 1.0;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private headlightSpot: THREE.SpotLight;
  private scene: THREE.Scene;
  private fog: THREE.FogExp2;

  // Atmospheric GLSL Sky Dome + Starfield + Clouds
  private skyMesh: THREE.Mesh;
  private skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSunStrength: { value: number };
    uNightFactor: { value: number };
  };
  private starPoints: THREE.Points;
  private cloudGroup: THREE.Group;
  private cloudMat: THREE.MeshStandardMaterial;

  // Rain streaks
  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private weatherTimer = 0;
  private lightningTimer = 8;
  private lightningFlash = 0;

  // Reusable color helpers (zero GC in loop)
  private _zenith = new THREE.Color();
  private _horizon = new THREE.Color();
  private _sunColor = new THREE.Color();
  private _groundColor = new THREE.Color();
  private _fogColor = new THREE.Color();
  private _sunDir = new THREE.Vector3();

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.scene = scene;

    // Warm key directional sun/moon light
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    this.sunLight.position.set(80, 120, 60);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.width = isSoftwareGl ? 512 : 1536;
    this.sunLight.shadow.mapSize.height = isSoftwareGl ? 512 : 1536;
    const d = 120;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Cool/warm hemisphere ambient fill
    this.hemiLight = new THREE.HemisphereLight(0xa9d6f5, 0x6b7280, 0.95);
    scene.add(this.hemiLight);

    // Subtle natural sky-bounce opposite fill light (no neon pink wash)
    this.fillLight = new THREE.DirectionalLight(0xbae6fd, 0.36);
    this.fillLight.position.set(-70, 60, -80);
    scene.add(this.fillLight);

    // Dynamic Vehicle Headlight SpotLight (no shadow map for high FPS)
    this.headlightSpot = new THREE.SpotLight(0xfffbeb, 0, 56, Math.PI / 4.8, 0.45, 1.3);
    this.headlightSpot.castShadow = false;
    scene.add(this.headlightSpot);
    scene.add(this.headlightSpot.target);

    // Atmospheric coastal horizon fog (crisp long-range visibility)
    this.fog = new THREE.FogExp2(0xd4e4f0, 0.0011);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0xb6d3e8);

    // 1. Custom GLSL Atmospheric Scattering Sky Dome (Rayleigh + Mie Daylight & Golden Hour)
    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x2f68a8) },
      uHorizonColor: { value: new THREE.Color(0xd4e4f0) },
      uGroundColor: { value: new THREE.Color(0x6e747d) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.65, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(0xfff6e8) },
      uSunStrength: { value: 1.0 },
      uNightFactor: { value: 0.0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uSunStrength;
        uniform float uNightFactor;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;

          // Smooth sky gradient with warm horizon band
          float skyT = pow(clamp(h, 0.0, 1.0), 0.52);
          vec3 col = mix(uHorizonColor, uZenithColor, skyT);

          // Below horizon blends cleanly into atmospheric haze
          if (h < 0.0) {
            col = mix(uHorizonColor, uGroundColor, clamp(-h * 4.5, 0.0, 1.0));
          }

          // Sun Mie glow & crisp solar disc
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunAmt, 7.0) * 0.42 * uSunStrength;
          float disc = smoothstep(0.9965, 0.9988, sunAmt) * 2.4 * uSunStrength;
          col += uSunColor * (halo + disc);

          // Moon disc opposite the sun at night
          float moonAmt = max(dot(dir, normalize(-uSunDir)), 0.0);
          float moonHalo = pow(moonAmt, 18.0) * 0.25 * uNightFactor;
          float moonDisc = smoothstep(0.9982, 0.9992, moonAmt) * 1.4 * uNightFactor;
          col += vec3(0.75, 0.87, 1.0) * (moonHalo + moonDisc);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1100, 28, 18), skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // 2. Twinkling Night Starfield Dome
    const starCount = 540;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 980;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 2.8,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.starPoints.frustumCulled = false;
    scene.add(this.starPoints);

    // 3. Soft Drifting Volumetric-Style 3D Cloud Clusters
    this.cloudGroup = new THREE.Group();
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfff5eb,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.82,
      fog: false,
    });
    const puffGeo = new THREE.DodecahedronGeometry(14, 1);
    for (let c = 0; c < 18; c++) {
      const cluster = new THREE.Group();
      const angle = (c / 18) * Math.PI * 2;
      const dist = 175 + (c % 4) * 72;
      cluster.position.set(
        Math.cos(angle) * dist,
        125 + (c % 3) * 20,
        Math.sin(angle) * dist
      );
      const puffs = 3 + (c % 3);
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(puffGeo, this.cloudMat);
        mesh.position.set((p - 1.2) * 14, (p % 2) * 4, ((p * 7) % 3 - 1) * 7);
        mesh.scale.set(1.45 + (p % 2) * 0.4, 0.55 + (p % 2) * 0.18, 1.15);
        cluster.add(mesh);
      }
      this.cloudGroup.add(cluster);
    }
    scene.add(this.cloudGroup);

    // 4. Rain particle system following the player
    const count = 1200;
    this.rainPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 76;
      this.rainPositions[i * 3 + 1] = Math.random() * 36;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.24,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    scene.add(this.rainPoints);
  }

  public setShadowQuality(quality: 'low' | 'medium' | 'high' | 'ultra', isSoftwareGl: boolean) {
    if (isSoftwareGl || quality === 'low') {
      this.sunLight.castShadow = false;
      return;
    }
    this.sunLight.castShadow = true;
    const size = quality === 'ultra' ? 1536 : 1024;
    if (this.sunLight.shadow.mapSize.width !== size) {
      this.sunLight.shadow.mapSize.set(size, size);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public getFormattedTime(): string {
    const hrs = Math.floor(this.timeOfDay) % 24;
    const mins = Math.floor((this.timeOfDay - Math.floor(this.timeOfDay)) * 60);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  public updateHeadlight(
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    isNightOrRain: boolean
  ) {
    if (!active || !isNightOrRain) {
      this.headlightSpot.intensity = 0;
      return;
    }
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    this.headlightSpot.position.set(x + fx * 2.1, y + 1.05, z + fz * 2.1);
    this.headlightSpot.target.position.set(x + fx * 24, y + 0.1, z + fz * 24);
    this.headlightSpot.target.updateMatrixWorld();
    this.headlightSpot.intensity = 38;
  }

  public update(
    dt: number,
    focusX: number,
    focusZ: number,
    world: WorldManager,
    insideInterior: boolean
  ) {
    // Advance clock (1 in-game hour = ~42 real seconds at 1x)
    this.timeOfDay = (this.timeOfDay + (dt * this.timeScale) / 42) % 24;

    // Organic weather transitions every ~150s
    this.weatherTimer += dt;
    if (this.weatherTimer > 150) {
      this.weatherTimer = 0;
      const roll = Math.random();
      this.weather = roll < 0.58 ? 'clear' : roll < 0.82 ? 'cloudy' : 'rain';
    }

    // Occasional distant storm lightning flash during rain
    if (this.weather === 'rain' && !insideInterior) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 11 + Math.random() * 14;
        this.lightningFlash = 1.0;
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
    }

    // Sun angle based on time of day (6 = sunrise, 12 = noon, 18 = sunset, 0 = midnight)
    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle); // -1..1
    const isNight = sunElev < -0.06;
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.16) / 0.52, 0, 1);
    const nightFactor = 1 - dayFactor;
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.08) * 3.4, 0, 1);

    // Sun direction vector for sky shader & directional shadow caster
    this._sunDir.set(Math.cos(sunAngle), Math.max(-0.8, sunElev), 0.35).normalize();

    const orbitR = 145;
    const lightElev = Math.max(24, Math.abs(sunElev) * 135 + 24);
    this.sunLight.position.set(
      focusX + Math.cos(sunAngle) * orbitR,
      lightElev,
      focusZ + 48
    );
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.target.updateMatrixWorld();

    // Realistic GTA V California Atmospheric Palette (Daylight, Golden Sunset, Clear Moonlight Night)
    if (isNight) {
      this._zenith.setHex(0x0b1528);
      this._horizon.setHex(0x1c2e4a);
      this._sunColor.setHex(0xa8ccf0);
      this._groundColor.setHex(0x1e293b);
      this.fillLight.color.setHex(0x64748b);
      this.fillLight.intensity = 0.32;
    } else if (sunsetFactor > 0.25) {
      // Natural California Golden Hour (warm amber horizon, natural dusk blue zenith)
      this._zenith.setHex(0x2f68a8).lerp(new THREE.Color(0x2c4b7a), sunsetFactor * 0.72);
      this._horizon.setHex(0xd4e4f0).lerp(new THREE.Color(0xe6b47e), sunsetFactor * 0.72);
      this._sunColor.setHex(0xffd79e);
      this._groundColor.setHex(0x575b63);
      this.fillLight.color.setHex(0xe8d5b5);
      this.fillLight.intensity = 0.28;
    } else {
      // Authentic real-world Los Angeles / Southern California coastal daylight
      this._zenith.setHex(0x2f68a8);
      this._horizon.setHex(0xd4e4f0);
      this._sunColor.setHex(0xfff6e8);
      this._groundColor.setHex(0x6e747d);
      this.fillLight.color.setHex(0xcbdbe8);
      this.fillLight.intensity = 0.32;
    }

    if (this.weather === 'cloudy') {
      this._zenith.lerp(new THREE.Color(0x5a6b80), 0.52);
      this._horizon.lerp(new THREE.Color(0xb0becd), 0.56);
    } else if (this.weather === 'rain') {
      this._zenith.lerp(new THREE.Color(0x2a384c), 0.72);
      this._horizon.lerp(new THREE.Color(0x475569), 0.70);
    }

    if (this.lightningFlash > 0.05) {
      this._zenith.lerp(new THREE.Color(0xe0f2fe), this.lightningFlash * 0.45);
      this._horizon.lerp(new THREE.Color(0xf8fafc), this.lightningFlash * 0.4);
    }

    const weatherDim = this.weather === 'rain' ? 0.62 : this.weather === 'cloudy' ? 0.84 : 1.0;

    // Update sky dome, stars & clouds
    this.skyMesh.visible = !insideInterior;
    this.starPoints.visible = !insideInterior && nightFactor > 0.3 && this.weather !== 'rain';
    this.cloudGroup.visible = !insideInterior;

    if (insideInterior) {
      (this.scene.background as THREE.Color).setHex(0x0f1117);
      this.fog.color.setHex(0x0f1117);
      this.fog.density = 0.008;
      this.sunLight.intensity = 0.35;
      this.hemiLight.intensity = 0.95;
    } else {
      this.skyMesh.position.set(focusX, 0, focusZ);
      this.starPoints.position.set(focusX, 0, focusZ);
      this.cloudGroup.position.set(focusX, 0, focusZ);
      this.cloudGroup.rotation.y += dt * 0.008;

      this.skyUniforms.uZenithColor.value.copy(this._zenith);
      this.skyUniforms.uHorizonColor.value.copy(this._horizon);
      this.skyUniforms.uGroundColor.value.copy(this._groundColor);
      this.skyUniforms.uSunDir.value.copy(this._sunDir);
      this.skyUniforms.uSunColor.value.copy(this._sunColor);
      this.skyUniforms.uSunStrength.value =
        this.weather === 'rain' ? 0.15 : this.weather === 'cloudy' ? 0.48 : Math.max(0, dayFactor);
      this.skyUniforms.uNightFactor.value = nightFactor;

      (this.starPoints.material as THREE.PointsMaterial).opacity = Math.max(0, (nightFactor - 0.35) * 1.15);

      // Crisp natural sunlit cumulus clouds
      this.cloudMat.color
        .copy(this._horizon)
        .lerp(new THREE.Color(isNight ? 0x334155 : 0xffffff), this.weather === 'rain' ? 0.2 : 0.65);
      this.cloudMat.opacity = this.weather === 'clear' ? 0.68 : 0.88;

      this._fogColor.copy(this._horizon).lerp(this._zenith, 0.16);
      this.fog.color.copy(this._fogColor);
      this.fog.density = this.weather === 'rain' ? 0.0033 : this.weather === 'cloudy' ? 0.0021 : 0.0011;

      this.sunLight.color.copy(this._sunColor);
      this.sunLight.intensity =
        (isNight ? 0.68 : 2.35 * dayFactor + 0.45) * weatherDim + this.lightningFlash * 2.0;

      this.hemiLight.color.copy(this._horizon);
      this.hemiLight.groundColor.copy(this._groundColor);
      this.hemiLight.intensity = (isNight ? 0.58 : 0.95) * weatherDim;
    }

    // Wet-road reflections: dry realistic asphalt in daylight, crisp mirror puddles during rain
    const targetRoughness = this.weather === 'rain' ? 0.16 : 0.88;
    const targetMetalness = this.weather === 'rain' ? 0.48 : 0.06;
    const targetWetness = this.weather === 'rain' ? 0.88 : sunsetFactor > 0.25 || isNight ? 0.2 : 0.04;
    world.roadMaterial.roughness = THREE.MathUtils.damp(world.roadMaterial.roughness, targetRoughness, 2.2, dt);
    world.roadMaterial.metalness = THREE.MathUtils.damp(world.roadMaterial.metalness, targetMetalness, 2.2, dt);
    world.roadUniforms.uWetness.value = THREE.MathUtils.damp(world.roadUniforms.uWetness.value, targetWetness, 1.8, dt);

    // Real-world emissive ramp: matte painted architecture in daylight, warm subdued illumination at night
    const winIntensity = nightFactor * 0.52;
    for (let i = 0; i < world.buildingMaterials.length; i++) {
      world.buildingMaterials[i].emissiveIntensity = winIntensity;
    }
    world.lampBulbMaterial.emissiveIntensity = nightFactor * 1.15;
    for (let i = 0; i < world.neonMaterials.length; i++) {
      world.neonMaterials[i].emissiveIntensity = nightFactor * 0.22;
    }

    // Animate rain particles around player
    this.rainPoints.visible = this.weather === 'rain' && !insideInterior;
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(focusX, 0, focusZ);
      const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= 32 * dt;
        this.rainPositions[i] -= 2.8 * dt; // Slight coastal wind slant
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 34 + Math.random() * 4;
          this.rainPositions[i] = (Math.random() - 0.5) * 76;
        }
      }
      pos.needsUpdate = true;
    }
  }

  public dispose() {
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.starPoints.geometry.dispose();
    (this.starPoints.material as THREE.Material).dispose();
    this.cloudMat.dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
  }
}
