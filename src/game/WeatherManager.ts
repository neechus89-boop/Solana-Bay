import * as THREE from 'three';
import { WeatherType } from './types';
import { WorldManager } from './WorldManager';
import { FjordurRegion } from './FjordurRegion';

export class WeatherManager {
  public timeOfDay = 12.8; // Start in crisp Ultra-Clean Daylight Realism!
  public weather: WeatherType = 'clear';
  public timeScale = 1.0;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private headlightSpot: THREE.SpotLight;
  private neonLights: THREE.PointLight[] = [];
  private neonAnchors: { x: number; y: number; z: number; color: number }[] = [
    { x: 148, y: 5.0, z: 12, color: 0x06b6d4 },
    { x: 102, y: 5.0, z: 112, color: 0xc084fc },
    { x: 100, y: 4.5, z: 24, color: 0xf59e0b },
    { x: 18, y: 5.5, z: -14, color: 0x38bdf8 },
    { x: 220, y: 7.5, z: -480, color: 0x38bdf8 },
    { x: 395, y: 12.0, z: -485, color: 0x38bdf8 },
    { x: 665, y: 14.0, z: -255, color: 0xe879f9 },
    { x: -140, y: 7.5, z: -345, color: 0xfbbf24 },
    { x: 1240, y: 5.5, z: -60, color: 0xf59e0b },
  ];
  private scene: THREE.Scene;
  private fog: THREE.FogExp2;

  // Photorealistic GLSL Atmospheric Scattering + Volumetric Cloud Sky Dome
  private skyMesh: THREE.Mesh;
  private skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSunStrength: { value: number };
    uNightFactor: { value: number };
    uTime: { value: number };
    uCloudCover: { value: number };
    uCloudDarkness: { value: number };
  };
  private starPoints: THREE.Points;
  private skyTime = 0;

  // Rain streaks & Extreme Weather (Tropical Storm, Hurricane, 3D Tornado Funnel)
  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private weatherTimer = 0;
  private lightningTimer = 8;
  private lightningFlash = 0;
  public readonly windVec = new THREE.Vector2(0, 0);
  private tornadoGroup: THREE.Group;
  private tornadoFunnel: THREE.Mesh;
  private tornadoDebris: THREE.InstancedMesh;
  private tornadoAngle = 0;
  public readonly tornadoPos = new THREE.Vector3(180, 0, 180);
  private _tornadoDummy = new THREE.Object3D();

  // Fjordur Biome-Specific Atmosphere: Vannaland Snowfall, Balheimr Volcanic Embers & Desmodus Night Vision
  private snowPoints: THREE.Points;
  private snowPositions: Float32Array;
  private emberPoints: THREE.Points;
  private emberPositions: Float32Array;
  private nightVisionActive = false;
  private _fjordBlend = new THREE.Color();

  // Reusable color helpers (zero GC in loop)
  private _zenith = new THREE.Color();
  private _horizon = new THREE.Color();
  private _sunColor = new THREE.Color();
  private _groundColor = new THREE.Color();
  private _fogColor = new THREE.Color();
  private _tmpColorA = new THREE.Color();
  private _sunDir = new THREE.Vector3();

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.scene = scene;

    // Warm key directional sun/moon light
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.55);
    this.sunLight.position.set(80, 120, 60);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.width = isSoftwareGl ? 512 : 2048;
    this.sunLight.shadow.mapSize.height = isSoftwareGl ? 512 : 2048;
    const d = 112;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.bias = -0.00028;
    this.sunLight.shadow.normalBias = 0.024;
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

    // 4 Pooled Zero-Shadow Vice City Neon PointLights (repositioned dynamically to nearest storefronts!)
    const neonPoolColors = [0xff2a85, 0x06b6d4, 0xa855f7, 0xf59e0b];
    for (let i = 0; i < neonPoolColors.length; i++) {
      const pl = new THREE.PointLight(neonPoolColors[i], 0, 34, 1.65);
      pl.castShadow = false;
      pl.position.set(152, 4.5, i * 24 - 16);
      scene.add(pl);
      this.neonLights.push(pl);
    }

    // Ultra-clean coastal daylight air (minimal haze for razor-sharp 3D skyline visibility)
    this.fog = new THREE.FogExp2(0xc8e4f8, 0.00022);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0x8bc3ea);

    // 1. Custom GLSL Photorealistic Rayleigh/Mie Sky Dome + Drifting Procedural Volumetric Cumulus & Cirrus Clouds
    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x1455a6) },
      uHorizonColor: { value: new THREE.Color(0xcce6f7) },
      uGroundColor: { value: new THREE.Color(0x6e747d) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.65, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(0xfff7ea) },
      uSunStrength: { value: 1.0 },
      uNightFactor: { value: 0.0 },
      uTime: { value: 0.0 },
      uCloudCover: { value: 0.42 },
      uCloudDarkness: { value: 0.0 },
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
        uniform float uTime;
        uniform float uCloudCover;
        uniform float uCloudDarkness;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 3; i++) {
            v += amp * valueNoise(p);
            p = rot * p * 2.04 + vec2(13.7, 7.3);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 sunDir = normalize(uSunDir);

          // Crisp Rayleigh zenith-to-horizon atmospheric gradient
          float skyT = pow(clamp(h, 0.0, 1.0), 0.48);
          vec3 col = mix(uHorizonColor, uZenithColor, skyT);

          // Subtle warm coastal horizon scattering band
          float horizonBand = exp(-abs(h) * 8.5);
          col = mix(col, mix(uHorizonColor, uSunColor, 0.25), horizonBand * 0.42 * (1.0 - uNightFactor * 0.7));

          if (h < 0.0) {
            col = mix(uHorizonColor, uGroundColor, clamp(-h * 4.5, 0.0, 1.0));
          }

          // Sun Mie glow & razor-sharp solar disc
          float sunAmt = max(dot(dir, sunDir), 0.0);
          float halo = pow(sunAmt, 6.0) * 0.36 * uSunStrength;
          float coreGlow = pow(sunAmt, 42.0) * 0.55 * uSunStrength;
          float disc = smoothstep(0.9972, 0.9990, sunAmt) * 2.6 * uSunStrength;
          col += uSunColor * (halo + coreGlow + disc);

          // Moon disc opposite the sun at night
          float moonAmt = max(dot(dir, -sunDir), 0.0);
          float moonHalo = pow(moonAmt, 18.0) * 0.22 * uNightFactor;
          float moonDisc = smoothstep(0.9984, 0.9993, moonAmt) * 1.45 * uNightFactor;
          col += vec3(0.75, 0.88, 1.0) * (moonHalo + moonDisc);

          // Photorealistic Procedural Volumetric Cumulus & High Cirrus Cloud Deck (Zero extra draw calls!)
          if (h > 0.015) {
            vec2 skyUv = dir.xz / (h + 0.17);
            vec2 windDrift = vec2(uTime * 0.012, uTime * 0.005);

            // Primary billowing cumulus layer
            float n1 = fbm(skyUv * 0.52 + windDrift);
            float n2 = fbm(skyUv * 1.15 - windDrift * 0.6 + vec2(n1 * 0.65));
            float rawCloud = mix(n1, n2, 0.42);
            float threshold = mix(0.60, 0.30, uCloudCover);
            float cumulus = smoothstep(threshold, threshold + 0.28, rawCloud);

            // High-altitude wispy cirrus streaks
            float cirrusRaw = fbm(skyUv * 1.45 * vec2(1.0, 2.2) + windDrift * 1.6);
            float cirrus = smoothstep(0.62, 0.86, cirrusRaw) * 0.35 * (1.0 - uCloudDarkness * 0.5);

            // Sunlit cloud tops vs shaded undersides (faked volumetric self-shadow along sun vector)
            vec2 sunOffset = sunDir.xz / (max(sunDir.y, 0.25) + 0.5) * 0.11;
            float litSample = fbm((skyUv + sunOffset) * 0.52 + windDrift);
            float selfLit = clamp(0.62 + (rawCloud - litSample) * 1.8, 0.18, 1.0);
            float silverLining = pow(sunAmt, 10.0) * 0.55 * uSunStrength * (1.0 - cumulus * 0.45);

            vec3 cloudBright = mix(vec3(0.99, 0.99, 1.0), uSunColor, 0.32);
            vec3 cloudShadow = mix(uHorizonColor * 0.68, vec3(0.24, 0.30, 0.40), 0.52 + uCloudDarkness * 0.38);
            if (uNightFactor > 0.2) {
              cloudBright = mix(cloudBright, vec3(0.20, 0.24, 0.38), uNightFactor);
              cloudShadow = mix(cloudShadow, vec3(0.06, 0.08, 0.16), uNightFactor);
            }

            vec3 cloudCol = mix(cloudShadow, cloudBright, selfLit) + uSunColor * silverLining;
            cloudCol *= (1.0 - uCloudDarkness * 0.42);

            // Natural atmospheric fade near horizon so clouds blend seamlessly into distance
            float horizonFade = smoothstep(0.015, 0.22, h);
            float totalCloud = clamp((cumulus * 0.92 + cirrus) * horizonFade, 0.0, 0.96);
            col = mix(col, cloudCol, totalCloud);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 20), skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);

    // 2. Twinkling Night Starfield Dome
    const starCount = 680;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 2500;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 4.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.starPoints.frustumCulled = false;
    scene.add(this.starPoints);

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

    // 5. 3D Swirling Tornado Vortex Funnel + Orbiting Debris InstancedMesh
    this.tornadoGroup = new THREE.Group();
    const funnelPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = 4.2 + Math.pow(t, 1.75) * 44;
      funnelPts.push(new THREE.Vector2(r, t * 145));
    }
    const funnelGeo = new THREE.LatheGeometry(funnelPts, 20);
    const funnelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.9,
      metalness: 0.05,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.tornadoFunnel = new THREE.Mesh(funnelGeo, funnelMat);
    this.tornadoGroup.add(this.tornadoFunnel);

    const debrisGeo = new THREE.DodecahedronGeometry(1.35, 0);
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    this.tornadoDebris = new THREE.InstancedMesh(debrisGeo, debrisMat, 48);
    this.tornadoDebris.frustumCulled = false;
    this.tornadoGroup.add(this.tornadoDebris);
    this.tornadoGroup.visible = false;
    scene.add(this.tornadoGroup);

    // 6. Fjordur Vannaland Alpine Snowfall Particles
    const snowCount = 850;
    this.snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.snowPositions[i * 3 + 1] = Math.random() * 44;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xf0f9ff,
      size: 0.42,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.visible = false;
    this.snowPoints.frustumCulled = false;
    scene.add(this.snowPoints);

    // 7. Fjordur Balheimr Rising Volcanic Ember Particles
    const emberCount = 420;
    this.emberPositions = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      this.emberPositions[i * 3] = (Math.random() - 0.5) * 82;
      this.emberPositions[i * 3 + 1] = Math.random() * 34;
      this.emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 82;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPositions, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xff6b1a,
      size: 0.52,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberPoints.visible = false;
    this.emberPoints.frustumCulled = false;
    scene.add(this.emberPoints);
  }

  public setNightVision(active: boolean) {
    this.nightVisionActive = active;
  }

  public getWeatherLabel(): string {
    switch (this.weather) {
      case 'clear':
        return 'Clear Daylight';
      case 'cloudy':
        return 'Coastal Clouds';
      case 'rain':
        return 'Leonida Rain';
      case 'tropical_storm':
        return 'Tropical Storm';
      case 'hurricane':
        return 'Cat-4 Hurricane';
      case 'tornado':
        return 'Tornado Warning';
    }
  }

  public getWindForce(x: number, z: number): { wx: number; wz: number } {
    let wx = this.windVec.x;
    let wz = this.windVec.y;
    if (this.weather === 'tornado' && this.tornadoGroup.visible) {
      const dx = this.tornadoPos.x - x;
      const dz = this.tornadoPos.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < 130 && dist > 2) {
        const pull = (1 - dist / 130) * 14;
        // Swirl tangentially + pull inward
        wx += (dx / dist) * pull * 0.55 - (dz / dist) * pull * 0.85;
        wz += (dz / dist) * pull * 0.55 + (dx / dist) * pull * 0.85;
      }
    }
    return { wx, wz };
  }

  public setShadowQuality(quality: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic', isSoftwareGl: boolean) {
    if (isSoftwareGl || quality === 'low') {
      this.sunLight.castShadow = false;
      return;
    }
    this.sunLight.castShadow = true;
    const size = quality === 'cinematic' ? 2048 : quality === 'ultra' ? 1536 : quality === 'high' ? 1024 : 768;
    const frustumHalf = quality === 'cinematic' ? 120 : quality === 'ultra' ? 100 : quality === 'high' ? 84 : 66;
    this.sunLight.shadow.camera.left = -frustumHalf;
    this.sunLight.shadow.camera.right = frustumHalf;
    this.sunLight.shadow.camera.top = frustumHalf;
    this.sunLight.shadow.camera.bottom = -frustumHalf;
    this.sunLight.shadow.camera.far = quality === 'cinematic' ? 380 : 300;
    this.sunLight.shadow.camera.updateProjectionMatrix();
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

    // Organic weather transitions every ~180s
    this.weatherTimer += dt;
    if (this.weatherTimer > 180) {
      this.weatherTimer = 0;
      const roll = Math.random();
      this.weather =
        roll < 0.52
          ? 'clear'
          : roll < 0.72
          ? 'cloudy'
          : roll < 0.86
          ? 'rain'
          : roll < 0.94
          ? 'tropical_storm'
          : 'hurricane';
    }

    const isWetWeather =
      this.weather === 'rain' ||
      this.weather === 'tropical_storm' ||
      this.weather === 'hurricane' ||
      this.weather === 'tornado';
    const isExtremeStorm =
      this.weather === 'tropical_storm' ||
      this.weather === 'hurricane' ||
      this.weather === 'tornado';

    // Dynamic coastal storm wind vector
    const windStrength =
      this.weather === 'tornado'
        ? 9.5
        : this.weather === 'hurricane'
        ? 7.8
        : this.weather === 'tropical_storm'
        ? 4.6
        : this.weather === 'rain'
        ? 1.6
        : 0;
    const windPhase = this.timeOfDay * 1.3;
    this.windVec.set(Math.cos(windPhase) * windStrength, Math.sin(windPhase) * windStrength);

    // Frequent storm lightning flashes during rain & extreme storms
    if (isWetWeather && !insideInterior) {
      this.lightningTimer -= dt * (isExtremeStorm ? 2.6 : 1.0);
      if (this.lightningTimer <= 0) {
        this.lightningTimer = isExtremeStorm ? 3.5 + Math.random() * 6 : 11 + Math.random() * 14;
        this.lightningFlash = isExtremeStorm ? 1.35 : 1.0;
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
    // Texel-quantized shadow anchor prevents shadow-map edge shimmering during camera/vehicle motion
    const mapRes = Math.max(512, this.sunLight.shadow.mapSize.width || 1024);
    const frustumW = Math.max(64, (this.sunLight.shadow.camera.right - this.sunLight.shadow.camera.left) || 168);
    const texelWorld = frustumW / mapRes;
    const snapX = Math.round(focusX / texelWorld) * texelWorld;
    const snapZ = Math.round(focusZ / texelWorld) * texelWorld;

    this.sunLight.position.set(
      snapX + Math.cos(sunAngle) * orbitR,
      lightElev,
      snapZ + 48
    );
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    // GTA VI Vice City Atmospheric Palette (Warm Tropical Daylight, Vibrant Golden Hour, Neon Miami Night)
    if (isNight) {
      this._zenith.setHex(0x090e26);
      this._horizon.setHex(0x281c4c);
      this._sunColor.setHex(0x9bc4ff);
      this._groundColor.setHex(0x1a192e);
      this.fillLight.color.setHex(0x818cf8);
      this.fillLight.intensity = 0.42;
    } else if (sunsetFactor > 0.14) {
      // Iconic Vice City Golden Hour: warm orange-coral horizon, twilight magenta-indigo zenith
      const sf = Math.min(1, sunsetFactor * 1.15);
      this._zenith.setHex(0x2867ab).lerp(this._tmpColorA.setHex(0x362868), sf * 0.84);
      this._horizon.setHex(0xcbe6f5).lerp(this._tmpColorA.setHex(0xff896b), sf * 0.90);
      this._sunColor.setHex(0xfff1d6).lerp(this._tmpColorA.setHex(0xff9b54), sf * 0.86);
      this._groundColor.setHex(0x5d566b);
      this.fillLight.color.setHex(0xf472b6);
      this.fillLight.intensity = 0.44 * sf + 0.18;
    } else {
      // Ultra-clean daylight realism: crisp azure sky, rich sunlight, balanced sky-bounce contrast
      this._zenith.setHex(0x1861b8);
      this._horizon.setHex(0xcce9fa);
      this._sunColor.setHex(0xfffbf2);
      this._groundColor.setHex(0x6b7280);
      this.fillLight.color.setHex(0xbfe4fd);
      this.fillLight.intensity = 0.48;
    }

    if (this.weather === 'cloudy') {
      this._zenith.lerp(this._tmpColorA.setHex(0x52627a), 0.5);
      this._horizon.lerp(this._tmpColorA.setHex(0xb8c4d4), 0.52);
    } else if (this.weather === 'rain') {
      this._zenith.lerp(this._tmpColorA.setHex(0x202942), 0.72);
      this._horizon.lerp(this._tmpColorA.setHex(0x3f4763), 0.68);
    } else if (isExtremeStorm) {
      this._zenith.lerp(this._tmpColorA.setHex(0x0f172a), 0.86);
      this._horizon.lerp(this._tmpColorA.setHex(0x263547), 0.82);
    }

    if (this.lightningFlash > 0.05) {
      this._zenith.lerp(this._tmpColorA.setHex(0xe0f2fe), Math.min(0.65, this.lightningFlash * 0.45));
      this._horizon.lerp(this._tmpColorA.setHex(0xf8fafc), Math.min(0.6, this.lightningFlash * 0.4));
    }

    const weatherDim = isExtremeStorm ? 0.46 : this.weather === 'rain' ? 0.65 : this.weather === 'cloudy' ? 0.85 : 1.0;

    // Update procedural volumetric sky dome & starfield
    this.skyTime += dt * (isExtremeStorm ? 3.8 : this.weather === 'rain' ? 2.1 : 1.0);
    this.skyMesh.visible = !insideInterior;
    this.starPoints.visible = !insideInterior && nightFactor > 0.3 && !isWetWeather;

    if (insideInterior) {
      (this.scene.background as THREE.Color).setHex(0x10111a);
      this.fog.color.setHex(0x10111a);
      this.fog.density = 0.005;
      this.sunLight.intensity = 0.48;
      this.hemiLight.intensity = 1.05;
      for (const pl of this.neonLights) pl.intensity = 0;
    } else {
      this.skyMesh.position.set(focusX, 0, focusZ);
      this.starPoints.position.set(focusX, 0, focusZ);

      this.skyUniforms.uZenithColor.value.copy(this._zenith);
      this.skyUniforms.uHorizonColor.value.copy(this._horizon);
      this.skyUniforms.uGroundColor.value.copy(this._groundColor);
      this.skyUniforms.uSunDir.value.copy(this._sunDir);
      this.skyUniforms.uSunColor.value.copy(this._sunColor);
      this.skyUniforms.uSunStrength.value =
        isWetWeather ? 0.14 : this.weather === 'cloudy' ? 0.55 : Math.max(0, dayFactor);
      this.skyUniforms.uNightFactor.value = nightFactor;
      this.skyUniforms.uTime.value = this.skyTime;
      this.skyUniforms.uCloudCover.value = isExtremeStorm
        ? 0.94
        : this.weather === 'rain'
        ? 0.84
        : this.weather === 'cloudy'
        ? 0.68
        : 0.42;
      this.skyUniforms.uCloudDarkness.value = isExtremeStorm ? 0.88 : this.weather === 'rain' ? 0.62 : 0.0;

      (this.starPoints.material as THREE.PointsMaterial).opacity = Math.max(0, (nightFactor - 0.35) * 1.15);

      // Ultra-clean atmospheric depth + Fjordur sub-biome mist / alpine / volcanic atmosphere
      const fjordSub = FjordurRegion.getSubBiome(focusX, focusZ);
      this._fogColor.copy(this._horizon).lerp(this._zenith, 0.16);
      let fogDensity =
        isExtremeStorm
          ? 0.00195
          : this.weather === 'rain'
          ? 0.00145
          : this.weather === 'cloudy'
          ? 0.00072
          : sunsetFactor > 0.2
          ? 0.00034
          : 0.00022;

      if (fjordSub === 'vannaland') {
        this._fjordBlend.setHex(isNight ? 0x1e3a5f : 0xcbe4f5);
        this._fogColor.lerp(this._fjordBlend, 0.45);
        fogDensity = Math.max(fogDensity, 0.00105);
      } else if (fjordSub === 'balheimr') {
        this._fjordBlend.setHex(isNight ? 0x2c140e : 0x5c362c);
        this._fogColor.lerp(this._fjordBlend, 0.52);
        fogDensity = Math.max(fogDensity, 0.00125);
      } else if (fjordSub === 'fjord_water' || fjordSub === 'vardiland') {
        this._fjordBlend.setHex(isNight ? 0x152538 : 0xb2ccdb);
        this._fogColor.lerp(this._fjordBlend, 0.36);
        fogDensity = Math.max(fogDensity, fjordSub === 'fjord_water' ? 0.00115 : 0.00078);
      }

      this.fog.color.copy(this._fogColor);
      this.fog.density = this.nightVisionActive ? Math.min(fogDensity, 0.00045) : fogDensity;

      this.sunLight.color.copy(this._sunColor);
      this.sunLight.intensity =
        (isNight ? 0.72 : 2.55 * dayFactor + 0.58) * weatherDim +
        this.lightningFlash * 2.0 +
        (this.nightVisionActive ? 0.75 : 0);

      this.hemiLight.color.copy(this._horizon);
      this.hemiLight.groundColor.copy(this._groundColor);
      if (this.nightVisionActive) {
        this.hemiLight.color.lerp(this._tmpColorA.setHex(0x6ee7b7), 0.55);
        this.hemiLight.groundColor.lerp(this._tmpColorA.setHex(0x134e4a), 0.45);
        this.hemiLight.intensity = Math.max(1.45, (isNight ? 0.64 : 0.96) * weatherDim);
      } else {
        this.hemiLight.intensity = (isNight ? 0.64 : 0.96) * weatherDim;
      }

      // Dynamically position 4 pooled neon lights at the closest Neon Boardwalk & city storefronts!
      const neonPower = Math.max(nightFactor * 1.0, sunsetFactor * 0.68);
      if (neonPower > 0.08) {
        // Pick 4 closest anchors without allocating
        const usedIdx = [-1, -1, -1, -1];
        for (let slot = 0; slot < this.neonLights.length; slot++) {
          let bestIdx = -1;
          let bestDistSq = Infinity;
          for (let a = 0; a < this.neonAnchors.length; a++) {
            if (usedIdx[0] === a || usedIdx[1] === a || usedIdx[2] === a || usedIdx[3] === a) continue;
            const anc = this.neonAnchors[a];
            const dx = anc.x - focusX;
            const dz = anc.z - focusZ;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = a;
            }
          }
          if (bestIdx !== -1 && bestDistSq < 110 * 110) {
            usedIdx[slot] = bestIdx;
            const anc = this.neonAnchors[bestIdx];
            const pl = this.neonLights[slot];
            pl.position.set(anc.x, anc.y, anc.z);
            pl.color.setHex(anc.color);
            const distFade = THREE.MathUtils.clamp(1 - Math.sqrt(bestDistSq) / 110, 0, 1);
            pl.intensity = neonPower * 9.5 * distFade;
          } else {
            this.neonLights[slot].intensity = 0;
          }
        }
      } else {
        for (const pl of this.neonLights) pl.intensity = 0;
      }
    }

    // Damp Vice City Asphalt & Storm Flooding Puddle Roughness
    const dampBase = isExtremeStorm
      ? 0.96
      : this.weather === 'rain'
      ? 0.85
      : Math.max(0.32, nightFactor * 0.48 + sunsetFactor * 0.36);
    const targetRoughness = isWetWeather ? 0.24 : THREE.MathUtils.lerp(0.74, 0.44, dampBase);
    const targetMetalness = isWetWeather ? 0.28 : THREE.MathUtils.lerp(0.05, 0.14, dampBase);
    world.roadMaterial.roughness = THREE.MathUtils.damp(world.roadMaterial.roughness, targetRoughness, 2.2, dt);
    world.roadMaterial.metalness = THREE.MathUtils.damp(world.roadMaterial.metalness, targetMetalness, 2.2, dt);
    world.roadUniforms.uWetness.value = THREE.MathUtils.damp(world.roadUniforms.uWetness.value, dampBase, 1.8, dt);

    // Balanced Architectural & Neon Emissive Ramp (prevents beach light glare!)
    const winIntensity = Math.max(0.12, nightFactor * 0.82 + sunsetFactor * 0.32);
    for (let i = 0; i < world.buildingMaterials.length; i++) {
      world.buildingMaterials[i].emissiveIntensity = winIntensity;
    }
    world.lampBulbMaterial.emissiveIntensity = Math.max(0.28, nightFactor * 1.25 + sunsetFactor * 0.55);
    const neonGlow = Math.max(0.36, nightFactor * 0.92 + sunsetFactor * 0.62);
    for (let i = 0; i < world.neonMaterials.length; i++) {
      world.neonMaterials[i].emissiveIntensity = neonGlow;
    }

    // Animate rain particles around player (slanted fiercely during hurricanes & tornadoes)
    this.rainPoints.visible = isWetWeather && !insideInterior;
    if (this.rainPoints.visible) {
      this.rainPoints.position.set(focusX, 0, focusZ);
      const fallSpeed = isExtremeStorm ? 46 : 32;
      const windDriftX = isExtremeStorm ? this.windVec.x * 2.4 : -2.8;
      const windDriftZ = isExtremeStorm ? this.windVec.y * 2.4 : 0;
      const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= fallSpeed * dt;
        this.rainPositions[i] += windDriftX * dt;
        this.rainPositions[i + 2] += windDriftZ * dt;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i + 1] = 34 + Math.random() * 4;
          this.rainPositions[i] = (Math.random() - 0.5) * 76;
          this.rainPositions[i + 2] = (Math.random() - 0.5) * 76;
        }
      }
      pos.needsUpdate = true;
    }

    // Animate 3D Swirling Tornado Vortex Funnel + Orbiting Debris
    this.tornadoGroup.visible = this.weather === 'tornado' && !insideInterior;
    if (this.tornadoGroup.visible) {
      this.tornadoAngle += dt * 0.22;
      // Orbit visibly within ~145m of player so the funnel is dramatically framed without trapping spawn
      const targetTx = focusX + Math.cos(this.tornadoAngle) * 135;
      const targetTz = focusZ + Math.sin(this.tornadoAngle * 0.85) * 135;
      this.tornadoPos.x = THREE.MathUtils.damp(this.tornadoPos.x, targetTx, 0.8, dt);
      this.tornadoPos.z = THREE.MathUtils.damp(this.tornadoPos.z, targetTz, 0.8, dt);
      this.tornadoGroup.position.set(this.tornadoPos.x, 0, this.tornadoPos.z);
      this.tornadoFunnel.rotation.y += dt * 5.8;

      for (let i = 0; i < 48; i++) {
        const h = (i / 48) * 115 + 3;
        const r = 6.5 + Math.pow(h / 118, 1.45) * 34;
        const a = this.tornadoFunnel.rotation.y * (1.5 - h / 190) + i * 1.15;
        this._tornadoDummy.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
        this._tornadoDummy.rotation.set(a, a * 1.3, i);
        const s = 0.65 + (i % 5) * 0.22;
        this._tornadoDummy.scale.set(s, s, s);
        this._tornadoDummy.updateMatrix();
        this.tornadoDebris.setMatrixAt(i, this._tornadoDummy.matrix);
      }
      this.tornadoDebris.instanceMatrix.needsUpdate = true;
    }

    // Fjordur Biome-Specific Particle Transitions (Alpine Snow in Vannaland, Rising Embers in Balheimr)
    const fjordSubNow = insideInterior ? null : FjordurRegion.getSubBiome(focusX, focusZ);
    const groundYHere = (fjordSubNow ? FjordurRegion.getGroundHeight(focusX, focusZ) : 0) ?? 0;

    this.snowPoints.visible = fjordSubNow === 'vannaland';
    if (this.snowPoints.visible) {
      this.snowPoints.position.set(focusX, Math.max(0, groundYHere - 6), focusZ);
      const pos = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.snowPositions.length; i += 3) {
        this.snowPositions[i + 1] -= 4.2 * dt;
        this.snowPositions[i] += Math.sin(this.skyTime * 0.9 + i) * 1.4 * dt;
        this.snowPositions[i + 2] += Math.cos(this.skyTime * 0.7 + i) * 1.1 * dt;
        if (this.snowPositions[i + 1] < 0) {
          this.snowPositions[i + 1] = 40 + Math.random() * 6;
          this.snowPositions[i] = (Math.random() - 0.5) * 90;
          this.snowPositions[i + 2] = (Math.random() - 0.5) * 90;
        }
      }
      pos.needsUpdate = true;
    }

    this.emberPoints.visible = fjordSubNow === 'balheimr';
    if (this.emberPoints.visible) {
      this.emberPoints.position.set(focusX, Math.max(0, groundYHere - 4), focusZ);
      const pos = this.emberPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.emberPositions.length; i += 3) {
        this.emberPositions[i + 1] += 3.8 * dt;
        this.emberPositions[i] += Math.sin(this.skyTime * 1.6 + i * 0.3) * 1.8 * dt;
        this.emberPositions[i + 2] += Math.cos(this.skyTime * 1.3 + i * 0.2) * 1.5 * dt;
        if (this.emberPositions[i + 1] > 34) {
          this.emberPositions[i + 1] = Math.random() * 2;
          this.emberPositions[i] = (Math.random() - 0.5) * 82;
          this.emberPositions[i + 2] = (Math.random() - 0.5) * 82;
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
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
    this.snowPoints.geometry.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
    this.emberPoints.geometry.dispose();
    (this.emberPoints.material as THREE.Material).dispose();
    this.tornadoFunnel.geometry.dispose();
    (this.tornadoFunnel.material as THREE.Material).dispose();
    this.tornadoDebris.geometry.dispose();
    (this.tornadoDebris.material as THREE.Material).dispose();
  }
}
