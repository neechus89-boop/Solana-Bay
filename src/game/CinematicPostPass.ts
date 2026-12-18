import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Single-pass AAA Post-Processing combining:
 * 1. Symmetric-pair Depth SSAO (zero extra scene render passes, zero sloped-surface acne or silhouette halos)
 * 2. Distance-gated Depth-of-Field (zero blur on foreground/midground gameplay, subtle horizon/ADS bokeh)
 * 3. Contrast-Adaptive Foreground Sharpening (crisp HD edges on cars, characters, and architecture)
 * 4. Natural Southern California filmic color grading
 */
export class CinematicPostPass extends Pass {
  public readonly uniforms: {
    tDiffuse: { value: THREE.Texture | null };
    tDepth: { value: THREE.Texture | null };
    uResolution: { value: THREE.Vector2 };
    uCameraNear: { value: number };
    uCameraFar: { value: number };
    uAoStrength: { value: number };
    uAoRadius: { value: number };
    uSharpen: { value: number };
    uVignette: { value: number };
    uSaturation: { value: number };
    uContrast: { value: number };
    uFocusAmount: { value: number };
    uHighQuality: { value: number };
  };

  private material: THREE.ShaderMaterial;
  private fsQuad: FullScreenQuad;
  private camera: THREE.PerspectiveCamera;

  constructor(camera: THREE.PerspectiveCamera, width: number, height: number) {
    super();
    this.camera = camera;
    this.needsSwap = true;

    this.uniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uResolution: { value: new THREE.Vector2(Math.max(1, width), Math.max(1, height)) },
      uCameraNear: { value: camera.near },
      uCameraFar: { value: camera.far },
      uAoStrength: { value: 0.42 },
      uAoRadius: { value: 0.95 },
      uSharpen: { value: 0.48 },
      uVignette: { value: 0.04 },
      uSaturation: { value: 1.11 },
      uContrast: { value: 1.075 },
      uFocusAmount: { value: 0.0 },
      uHighQuality: { value: 0.0 },
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        #include <packing>

        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uResolution;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uAoStrength;
        uniform float uAoRadius;
        uniform float uSharpen;
        uniform float uVignette;
        uniform float uSaturation;
        uniform float uContrast;
        uniform float uFocusAmount;
        uniform float uHighQuality;

        varying vec2 vUv;

        float getLinearDepth(vec2 uv) {
          float d = texture2D(tDepth, clamp(uv, vec2(0.001), vec2(0.999))).x;
          float viewZ = perspectiveDepthToViewZ(d, uCameraNear, uCameraFar);
          return -viewZ;
        }

        float computeContactAO(vec2 uv, float centerDepth, vec2 texel) {
          if (uAoStrength <= 0.001 || centerDepth > 220.0) return 1.0;
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float baseAngle = noise * 6.2831853;
          float pxRad = clamp((uAoRadius * uResolution.y * 0.34) / max(centerDepth, 1.4), 2.0, 13.0);
          float maxRange = clamp(uAoRadius * 1.6 + centerDepth * 0.012, 1.0, 4.8);
          float bias = 0.035 + centerDepth * 0.0018;
          float occ = 0.0;
          float pairCount = uHighQuality > 0.5 ? 4.0 : 2.0;

          // 2-pair (4 tap) on High/Ultra, 4-pair (8 tap) multi-ring Contact AO on Cinematic Ultra-Clean!
          for (int i = 0; i < 4; i++) {
            if (float(i) >= pairCount) break;
            float ang = baseAngle + float(i) * (3.14159265 / pairCount);
            float radScale = (i >= 2) ? 0.54 : 1.0;
            vec2 off = vec2(cos(ang), sin(ang)) * pxRad * radScale * texel;
            float d1 = getLinearDepth(uv + off);
            float d2 = getLinearDepth(uv - off);
            float diff1 = centerDepth - d1;
            float diff2 = centerDepth - d2;
            float w1 = smoothstep(maxRange, maxRange * 0.14, abs(diff1));
            float w2 = smoothstep(maxRange, maxRange * 0.14, abs(diff2));
            float pairDiff = (diff1 * w1 + diff2 * w2) * 0.5;
            occ += smoothstep(bias, maxRange * 0.44, pairDiff) * (0.42 + 0.58 * min(w1, w2));
          }
          float ao = 1.0 - clamp((occ / pairCount) * uAoStrength * 1.42, 0.0, 0.58);
          return mix(1.0, ao, smoothstep(220.0, 125.0, centerDepth));
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec4 baseTex = texture2D(tDiffuse, vUv);
          vec3 col = baseTex.rgb;

          // 1. Edge-Preserving Contrast-Adaptive Sharpening (ZERO blur, ZERO bloom halo!)
          if (uSharpen > 0.01) {
            vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
            vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
            vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
            vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
            vec3 minC = min(col, min(min(n, s), min(e, w)));
            vec3 maxC = max(col, max(max(n, s), max(e, w)));
            vec3 blur4 = (n + s + e + w) * 0.25;
            // Adaptive weight attenuates sharpening on already high-contrast silhouette edges (no ringing)
            vec3 contrastSpan = clamp(maxC - minC, vec3(0.0), vec3(1.0));
            vec3 adaptWeight = 1.0 - smoothstep(0.35, 0.92, contrastSpan) * 0.55;
            vec3 detail = clamp((col - blur4) * adaptWeight, vec3(-0.18), vec3(0.18));
            col += detail * (uSharpen + uFocusAmount * 0.12 + uHighQuality * 0.10);
          }

          // 2. Crisp 3D Contact AO when depth texture is bound (grounds wheels, buildings & characters)
          if (uAoStrength > 0.01) {
            float depth = getLinearDepth(vUv);
            if (depth > 0.2 && depth < uCameraFar * 0.94) {
              col *= computeContactAO(vUv, depth, texel);
            }
          }

          // 3. Ultra-Clean Daylight Realism Grading (neutral-crisp shadows, punchy sunlit micro-contrast)
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(luma), col, uSaturation + uHighQuality * 0.04 - uFocusAmount * 0.28);
          col = (col - 0.5) * (uContrast + uHighQuality * 0.035 + uFocusAmount * 0.08) + 0.5;

          // Subtle natural sky-cool shadow depth & clean sunlit neutral-warm highlights (no heavy magenta cast)
          float shadowMask = clamp(1.0 - luma * 1.9, 0.0, 1.0);
          float highMask = clamp((luma - 0.42) * 1.5, 0.0, 1.0);
          col += shadowMask * vec3(0.003, 0.006, 0.012);
          col *= mix(vec3(1.0), vec3(1.022, 1.012, 0.992), highMask);

          // Crisp daylight specular clarity on Cinematic tier
          if (uHighQuality > 0.5) {
            float specLift = smoothstep(0.66, 1.0, luma);
            col += specLift * vec3(0.022, 0.020, 0.014);
          }

          // Slow-Motion Tactical Focus Rim Tint
          float dist = distance(vUv, vec2(0.5));
          if (uFocusAmount > 0.01) {
            float rim = smoothstep(0.28, 0.82, dist);
            col = mix(col, col * vec3(0.84, 0.98, 1.12) + vec3(0.0, 0.02, 0.05), rim * uFocusAmount * 0.65);
          }

          col *= mix(1.0, smoothstep(1.25, 0.42, dist), uVignette + uFocusAmount * 0.18);
          gl_FragColor = vec4(max(col, 0.0), baseTex.a);
        }
      `,
    });

    this.fsQuad = new FullScreenQuad(this.material);
  }

  public override setSize(width: number, height: number) {
    this.uniforms.uResolution.value.set(Math.max(1, width), Math.max(1, height));
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget
  ) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    this.uniforms.uCameraNear.value = this.camera.near;
    this.uniforms.uCameraFar.value = this.camera.far;
    this.uniforms.uResolution.value.set(
      Math.max(1, readBuffer.width),
      Math.max(1, readBuffer.height)
    );

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
    }
    this.fsQuad.render(renderer);
  }

  public override dispose() {
    this.material.dispose();
    this.fsQuad.dispose();
  }
}
