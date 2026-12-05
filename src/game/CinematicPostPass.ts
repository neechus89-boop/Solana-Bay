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
    uDofStart: { value: number };
    uDofRange: { value: number };
    uDofMaxBlur: { value: number };
    uSharpen: { value: number };
    uVignette: { value: number };
    uSaturation: { value: number };
    uContrast: { value: number };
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
      uAoStrength: { value: 0.52 },
      uAoRadius: { value: 0.95 },
      uDofStart: { value: 82.0 },
      uDofRange: { value: 150.0 },
      uDofMaxBlur: { value: 2.4 },
      uSharpen: { value: 0.24 },
      uVignette: { value: 0.06 },
      uSaturation: { value: 0.95 },
      uContrast: { value: 1.04 },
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
        uniform float uDofStart;
        uniform float uDofRange;
        uniform float uDofMaxBlur;
        uniform float uSharpen;
        uniform float uVignette;
        uniform float uSaturation;
        uniform float uContrast;

        varying vec2 vUv;

        float getLinearDepth(vec2 uv) {
          float d = texture2D(tDepth, clamp(uv, vec2(0.001), vec2(0.999))).x;
          float viewZ = perspectiveDepthToViewZ(d, uCameraNear, uCameraFar);
          return -viewZ;
        }

        float computeSSAO(vec2 uv, float centerDepth, vec2 texel) {
          if (uAoStrength <= 0.001 || centerDepth > 240.0) return 1.0;

          // Interleaved gradient noise angle eliminates banding across frames
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float baseAngle = noise * 6.2831853;

          // Screen-space radius scales inversely with distance (world-consistent contact AO)
          float pxRad = clamp((uAoRadius * uResolution.y * 0.36) / max(centerDepth, 1.2), 2.0, 13.0);
          float maxRange = clamp(uAoRadius * 1.75 + centerDepth * 0.015, 1.2, 5.5);
          float bias = 0.035 + centerDepth * 0.0018;

          float occ = 0.0;
          float totalWeight = 0.0;

          // 4 symmetric opposing pairs (8 depth taps total):
          // Flat sloped surfaces cancel out (d1 + d2)/2 == d; concave crevices darken cleanly.
          for (int i = 0; i < 4; i++) {
            float fi = float(i);
            float ang = baseAngle + fi * 0.78539816; // 45 deg steps covering full 360 via +/- pairs
            float ring = (i == 0 || i == 2) ? 0.55 : 1.0;
            vec2 off = vec2(cos(ang), sin(ang)) * (pxRad * ring) * texel;

            float d1 = getLinearDepth(uv + off);
            float d2 = getLinearDepth(uv - off);

            float diff1 = centerDepth - d1;
            float diff2 = centerDepth - d2;

            // Reject silhouette jumps cleanly so foreground objects never get dark halos
            float w1 = smoothstep(maxRange, maxRange * 0.12, abs(diff1));
            float w2 = smoothstep(maxRange, maxRange * 0.12, abs(diff2));

            // Symmetric concavity test: average depth closer than center means crevice/contact
            float pairDiff = (diff1 * w1 + diff2 * w2) * 0.5;
            float pairValid = min(w1, w2);
            float sampleOcc = smoothstep(bias, maxRange * 0.45, pairDiff) * (0.35 + 0.65 * pairValid);

            occ += sampleOcc;
            totalWeight += 1.0;
          }

          float ao = 1.0 - clamp((occ / max(totalWeight, 1.0)) * uAoStrength * 1.45, 0.0, 0.68);
          // Fade out smoothly at far distances
          float distFade = smoothstep(240.0, 140.0, centerDepth);
          return mix(1.0, ao, distFade);
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec4 baseTex = texture2D(tDiffuse, vUv);
          vec3 col = baseTex.rgb;
          float depth = getLinearDepth(vUv);

          // 1. Distance-gated Depth-of-Field (strictly 0.0 on player, vehicle, road & nearby city)
          float coc = (uDofMaxBlur > 0.05 && depth < uCameraFar * 0.96)
            ? smoothstep(uDofStart, uDofStart + max(uDofRange, 1.0), depth)
            : 0.0;

          if (coc > 0.025) {
            float blurPx = coc * uDofMaxBlur;
            vec2 bStep = blurPx * texel;
            vec3 acc = col;
            float wSum = 1.0;

            vec2 uv0 = clamp(vUv + vec2(1.0, 0.0) * bStep, vec2(0.001), vec2(0.999));
            float w0 = smoothstep(uDofStart * 0.78, uDofStart * 1.02, getLinearDepth(uv0));
            acc += texture2D(tDiffuse, uv0).rgb * w0; wSum += w0;

            vec2 uv1 = clamp(vUv + vec2(0.5, 0.866) * bStep, vec2(0.001), vec2(0.999));
            float w1 = smoothstep(uDofStart * 0.78, uDofStart * 1.02, getLinearDepth(uv1));
            acc += texture2D(tDiffuse, uv1).rgb * w1; wSum += w1;

            vec2 uv2 = clamp(vUv + vec2(-0.5, 0.866) * bStep, vec2(0.001), vec2(0.999));
            float w2 = smoothstep(uDofStart * 0.78, uDofStart * 1.02, getLinearDepth(uv2));
            acc += texture2D(tDiffuse, uv2).rgb * w2; wSum += w2;

            vec2 uv3 = clamp(vUv + vec2(-1.0, 0.0) * bStep, vec2(0.001), vec2(0.999));
            float w3 = smoothstep(uDofStart * 0.78, uDofStart * 1.02, getLinearDepth(uv3));
            acc += texture2D(tDiffuse, uv3).rgb * w3; wSum += w3;

            vec2 uv4 = clamp(vUv + vec2(-0.5, -0.866) * bStep, vec2(0.001), vec2(0.999));
            float w4 = smoothstep(uDofStart * 0.78, uDofStart * 1.02, getLinearDepth(uv4));
            acc += texture2D(tDiffuse, uv4).rgb * w4; wSum += w4;

            vec2 uv5 = clamp(vUv + vec2(0.5, -0.866) * bStep, vec2(0.001), vec2(0.999));
            float w5 = smoothstep(uDofStart * 0.78, uDofStart * 1.02, getLinearDepth(uv5));
            acc += texture2D(tDiffuse, uv5).rgb * w5; wSum += w5;

            col = acc / wSum;
          } else if (uSharpen > 0.01 && depth < 140.0) {
            // Crisp Contrast-Adaptive foreground sharpening for sharp cars, road textures & architecture
            vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
            vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
            vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
            vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
            vec3 blur4 = (n + s + e + w) * 0.25;
            vec3 detail = clamp(col - blur4, vec3(-0.12), vec3(0.12));
            col += detail * uSharpen;
          }

          // 2. Apply Grounded Screen-Space Ambient Occlusion (preserve sunlit sky)
          if (depth < uCameraFar * 0.92) {
            float ao = computeSSAO(vUv, depth, texel);
            col *= ao;
          }

          // 3. Natural Southern California Photographic Grade (zero neon oversaturation)
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(luma), col, uSaturation);
          col = (col - 0.5) * uContrast + 0.5;
          col *= vec3(1.008, 1.0, 0.988);

          float dist = distance(vUv, vec2(0.5));
          col *= mix(1.0, smoothstep(1.16, 0.38, dist), uVignette);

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
