import * as THREE from 'three';
import { WAVES_GLSL } from '../sim/env/waves.js';
import { GUST_GLSL } from '../sim/env/wind.js';
import { CLOUD_GLSL, SKY_GLSL } from './sky.js';
import { createWaterTexture } from './textures.js';

const CELL = 0.8;

/** Carte de sillages vide, tant qu'aucun bateau n'en dessine. */
function calmWake() {
  const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  texture.needsUpdate = true;
  return { texture, center: new THREE.Vector2(1e6, 1e6), range: 1, texel: 1 };
}

/** Grille fine et régulière au centre, de plus en plus large vers l'horizon. */
function createGrid(quality) {
  const inner = quality === 'low' ? 40 : 58;
  const outer = quality === 'low' ? 20 : 26;
  const cell = quality === 'low' ? CELL * 1.5 : CELL;
  const axis = [];
  for (let i = -inner; i <= inner; i++) axis.push(i * cell);
  let step = cell;
  let edge = inner * cell;
  const grow = (6500 / edge) ** (1 / outer);
  for (let i = 0; i < outer; i++) {
    step = edge * (grow - 1);
    edge += step;
    axis.push(edge);
    axis.unshift(-edge);
  }
  const n = axis.length;
  const pos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.set([axis[i], 0, axis[j]], (j * n + i) * 3);
  const index = new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], k);
      k += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.userData.cell = cell;
  return g;
}

export class Water {
  constructor({ waves, sky, wake = calmWake(), quality }) {
    this.waves = waves;
    this.wake = wake;
    this.reflectMatrix = new THREE.Matrix4();
    this.mirrorCamera = new THREE.PerspectiveCamera();
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.lights]);
    Object.assign(this.uniforms, {
      uZenith: sky.uniforms.uZenith,
      uMid: sky.uniforms.uMid,
      uHorizon: sky.uniforms.uHorizon,
      uSunColor: sky.uniforms.uSunColor,
      uSunDir: sky.uniforms.uSunDir,
      uGlow: sky.uniforms.uGlow,
      uMist: sky.uniforms.uMist,
      uRain: { value: 0 },
      uLamp: { value: 0 },
      uLampPos: { value: new THREE.Vector3() },
      uLampDir: { value: new THREE.Vector3(0, 0, -1) },
      uWaves: { value: null },
      uWavePhase: { value: waves.phases },
      uTime: sky.uniforms.uTime,
      uClouds: sky.uniforms.uClouds,
      uCloudShift: sky.uniforms.uCloudShift,
      uCloudShade: sky.uniforms.uCloudShade,
      uCover: sky.uniforms.uCover,
      uCenter: { value: new THREE.Vector2() },
      uDetail: { value: createWaterTexture() },
      uDeep: { value: new THREE.Color('#04304f') },
      uScatter: { value: new THREE.Color('#0f7a86') },
      uStrength: { value: 0.5 },
      uWindTo: { value: new THREE.Vector2(0, 1) },
      uWake: { value: wake.texture },
      uWakeCenter: { value: wake.center },
      uWakeRange: { value: wake.range },
      uWakeTexel: { value: wake.texel },
      uReflect: { value: null },
      uReflectMatrix: { value: this.reflectMatrix },
      uGustShift: { value: new THREE.Vector2() },
      uGustDir: { value: new THREE.Vector2(0, 1) },
      uPuff: { value: 1 },
      uShore: { value: null },
      uShoreRect: { value: new THREE.Vector4() },
      uTide: sky.uniforms.uTide,
    });
    // uWaves : Vector4 par vague (tableau de vec4 aplati).
    this.uniforms.uWaves.value = waves.uniform;
    this.mesh = new THREE.Mesh(createGrid(quality), this.createMaterial(quality));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 3;
    this.setReflection(quality);
  }

  setReflection(quality) {
    this.target?.dispose();
    this.target = null;
    if (quality !== 'low') {
      this.target = new THREE.WebGLRenderTarget(quality === 'high' ? 768 : 512, quality === 'high' ? 432 : 288, {
        type: THREE.HalfFloatType,
      });
      this.uniforms.uReflect.value = this.target.texture;
    }
  }

  setQuality(quality) {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.geometry = createGrid(quality);
    this.mesh.material = this.createMaterial(quality);
    this.setReflection(quality);
  }

  createMaterial(quality) {
    return new THREE.ShaderMaterial({
      name: 'Ocean',
      lights: true,
      uniforms: this.uniforms,
      defines: quality === 'low' ? {} : { MIRROR: 1 },
      vertexShader: /* glsl */ `
        ${WAVES_GLSL}
        uniform vec2 uCenter;
        uniform mat4 uReflectMatrix;
        varying vec3 vWorld;
        varying float vFade;
        varying vec4 vMirror;
        #include <common>
        #include <shadowmap_pars_vertex>
        void main() {
          vec4 worldPosition = vec4(position.x + uCenter.x, 0.0, position.z + uCenter.y, 1.0);
          float d = max(abs(position.x), abs(position.z));
          vFade = 1.0 - smoothstep(60.0, 260.0, d);
          worldPosition.y = vFade > 0.0 ? waveHeight(worldPosition.xz) * vFade : 0.0;
          vWorld = worldPosition.xyz;
          vMirror = uReflectMatrix * vec4(worldPosition.x, 0.0, worldPosition.z, 1.0);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          vec3 objectNormal = vec3(0.0, 1.0, 0.0);
          vec3 transformedNormal = normalMatrix * objectNormal;
          #include <shadowmap_vertex>
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${WAVES_GLSL}
        ${SKY_GLSL}
        ${GUST_GLSL}
        uniform sampler2D uDetail;
        uniform sampler2D uClouds;
        ${CLOUD_GLSL}
        uniform sampler2D uWake;
        uniform vec2 uWakeCenter;
        uniform float uWakeRange;
        uniform float uWakeTexel;
        uniform vec3 uDeep;
        uniform vec3 uScatter;
        uniform float uStrength;
        uniform float uPuff;
        uniform sampler2D uShore;
        uniform vec4 uShoreRect;
        uniform float uTide;
        uniform vec2 uWindTo;
        uniform float uLamp;
        uniform float uMist;
        uniform float uRain;
        uniform vec3 uLampPos;
        uniform vec3 uLampDir;
        #ifdef MIRROR
          uniform sampler2D uReflect;
        #endif
        varying vec3 vWorld;
        varying float vFade;
        varying vec4 vMirror;
        #include <common>
        #include <packing>
        #include <bsdfs>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        // Ronds de pluie : une goutte par case, à un rythme et un endroit différents.
        vec2 rings(vec2 p, float t) {
          vec2 id = floor(p);
          float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
          float age = t * 1.1 + h * 7.0;
          float k = fract(sin(dot(id + floor(age) * 17.0, vec2(269.5, 183.3))) * 43758.5453);
          if (k > uRain * 0.9 + 0.1) return vec2(0.0);
          age = fract(age);
          vec2 o = fract(p) - 0.5 - (vec2(h, k / (uRain * 0.9 + 0.1)) - 0.5) * 0.4;
          float r = length(o) + 1e-4;
          float wave = sin((r - age * 0.3) * 70.0) * smoothstep(0.09, 0.0, abs(r - age * 0.3)) * (1.0 - age);
          return o / r * wave;
        }
        // Moutons : une crête par case, qui déferle, s'étire au vent en traînée puis se dissout.
        // Renvoie la densité d'écume et l'usure de la dentelle.
        vec2 whitecap(vec2 p, float chance) {
          vec2 across = vec2(-uWindTo.y, uWindTo.x);
          vec2 q = vec2(dot(p, across), dot(p, uWindTo) - uTime * 1.7);
          vec2 size = vec2(8.0, 9.5);
          vec2 id = floor(q / size);
          float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
          float turn = uTime * (0.2 + 0.1 * h) + h * 11.0;
          vec3 r = fract(sin(vec3(dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)), dot(id, vec2(97.3, 157.1))) + floor(turn) * vec3(1.7, 2.3, 3.1)) * 43758.5453);
          if (r.x > chance) return vec2(0.0);
          float life = fract(turn);
          vec2 o = q - (id + 0.5) * size - (r.yz - 0.5) * vec2(2.6, 2.4);
          float wide = 0.7 + 1.7 * r.y * r.z + 0.5 * life;
          float u = o.x / wide;
          o.y += u * u * 0.5 + sin(o.x * 2.3 + h * 9.0) * 0.16; // crête cintrée, irrégulière
          float tail = 0.35 + 3.0 * life;
          float body = o.y > 0.0 ? smoothstep(0.3, 0.0, o.y) : smoothstep(-tail, 0.0, o.y);
          return vec2(body * smoothstep(1.0, 0.45, abs(u)) * smoothstep(0.0, 0.08, life) * pow(1.0 - life, 1.3), life);
        }
        void main() {
          vec2 p = vWorld.xz;
          vec3 toEye = cameraPosition - vWorld;
          float dist = length(toEye);
          vec3 V = toEye / dist;

          vec2 drift = uWindTo * uTime;
          vec4 d1 = texture2D(uDetail, p * 0.16 + drift * 0.045);
          vec4 d2 = texture2D(uDetail, p.yx * 0.061 - drift.yx * 0.022 + 0.37);
          vec4 d3 = texture2D(uDetail, p * 0.013 + drift * 0.004);
          // Risées : les vraies rafales, bord déchiqueté, eau plus ridée et plus sombre.
          float gust = gustPatch(p + (d3.xy - 0.5) * 9.0 + (d2.xy - 0.5) * 5.0) * min(0.55 + 0.45 * uPuff, 1.15);
          float ruffle = clamp(0.58 + uStrength * 0.7 + gust * 0.3, 0.2, 1.8);
          float nearDetail = 1.0 / (1.0 + dist * 0.022);
          vec4 d4 = texture2D(uDetail, p.yx * 0.47 + drift * 0.09);
          vec2 rip = (d1.xy - 0.5) * 0.4 * nearDetail + (d4.xy - 0.5) * 0.24 / (1.0 + dist * 0.06) + (d2.xy - 0.5) * 0.5 * (0.35 + 0.65 * nearDetail) + (d3.xy - 0.5) * 0.3;
          rip *= ruffle;

          vec4 wake = vec4(0.0);
          vec2 wuv = (p - uWakeCenter) / uWakeRange + 0.5;
          vec2 edge = smoothstep(vec2(0.0), vec2(0.06), wuv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - wuv);
          float inMap = edge.x * edge.y;
          if (inMap > 0.0) wake = texture2D(uWake, wuv) * inMap;

          vec2 slope = waveGradient(p) * vFade + rip * (1.0 - wake.g * 0.5);
          // Relief des vagues du sillage. Le reflet des bateaux, lui, n'en suit qu'une partie : trop dévié, il se déchire.
          vec2 bend = slope;
          float relief = 0.0;
          if (inMap > 0.0 && dist < 160.0) {
            vec2 rise = vec2(texture2D(uWake, wuv + vec2(uWakeTexel, 0.0)).a, texture2D(uWake, wuv + vec2(0.0, uWakeTexel)).a) * inMap - wake.a;
            rise *= (0.8 / (uWakeTexel * uWakeRange)) * (1.0 - smoothstep(70.0, 160.0, dist));
            rise /= 1.0 + 1.3 * length(rise);
            slope += rise;
            bend += rise * 0.06;
            // Face tournée vers nous : on voit dans l'eau, plus sombre ; dos de la vague : il renvoie le ciel.
            relief = clamp(dot(rise, V.xz) * 1.5, -0.3, 0.42);
          }
          if (uRain > 0.0 && dist < 34.0) slope += (rings(p * 2.6, uTime) + rings(p * 3.7 + 9.3, uTime + 0.4)) * 0.3 * (1.0 - smoothstep(12.0, 34.0, dist));
          vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
          // Vue rasante : les pentes tournées vers l'arrière sont cachées par les vagues, seules les plus douces se voient.
          vec2 seenSlope = slope * clamp(0.22 + V.y * 1.5, 0.0, 1.0);
          N = normalize(vec3(-seenSlope.x, 1.0, -seenSlope.y));
          float tip = dot(N, V);
          float NdV = 0.5 * (tip + sqrt(tip * tip + 0.012)); // jamais nul, et sans palier : un palier ferait des aplats pâles
          // Fresnel moyen d'une eau ridée (Bruneton) : reflet progressif, plus faible quand le vent la froisse.
          float rough = clamp(0.13 + 0.11 * ruffle, 0.12, 0.34);
          float level = pow(1.0 - max(V.y, 0.0), 5.0 * exp(-2.69 * rough)) / (1.0 + 22.7 * pow(rough, 1.5));
          float fres = 0.02 + 0.98 * mix(pow(1.0 - NdV, 5.0), level, 0.55);
          // Au loin la houle non résolue empêche le miroir parfait.
          fres = min(fres, mix(0.78, 0.56, smoothstep(40.0, 600.0, dist)));

          vec3 R = reflect(-V, N);
          R.y = abs(R.y) + 0.02;
          vec3 refl = skyBase(normalize(R));
          #ifdef MIRROR
            vec2 muv = vMirror.xy / vMirror.w + bend * vec2(0.09, 0.16) / (1.0 + dist * 0.012);
            vec4 m = texture2D(uReflect, clamp(muv, 0.001, 0.999));
            refl = mix(refl, m.rgb / max(m.a, 0.001), clamp(m.a, 0.0, 1.0) * (1.0 - smoothstep(90.0, 420.0, dist) * 0.8));
          #endif

          float shadow = getShadowMask();
          float sunUp = clamp(uSunDir.y * 1.6, 0.0, 1.0);
          float crest = clamp(vWorld.y * 1.9 + 0.38, 0.0, 1.0);
          float through = pow(max(dot(-V, normalize(vec3(uSunDir.x, 0.12, uSunDir.z))), 0.0), 3.0);
          float facing = max(dot(N, uSunDir), 0.0);
          vec3 body = mix(uDeep, uScatter, 0.16 + crest * 0.3 + facing * 0.12);
          body += uScatter * through * crest * 0.55;
          // Sillage : l'eau brassée, pleine de fines bulles, est plus claire ; les crêtes laissent passer le jour.
          body = mix(body, vec3(0.2, 0.5, 0.5) * uGlow, wake.g * wake.g * (0.15 + 0.6 * d3.b));
          body *= 1.0 + wake.a * 0.5;
          // Hauts-fonds : le sable éclaircit l'eau en approchant de la plage.
          float off = 1000.0;
          vec2 suv = (p - uShoreRect.xy) * uShoreRect.zw;
          if (uShoreRect.z > 0.0 && min(suv.x, suv.y) > 0.0 && max(suv.x, suv.y) < 1.0) off = texture2D(uShore, suv).r * 12.0 - 3.0 + uTide;
          if (off < 9.0) {
            // Herbiers et roches du fond : taches brun-vert aux bords nets, visibles dans les petits fonds seulement.
            float bed = texture2D(uClouds, p * 0.0052).r * 0.7 + d3.b * 0.3;
            float weed = smoothstep(0.52, 0.64, bed) * smoothstep(0.9, 2.2, off) * smoothstep(8.5, 4.0, off);
            float patches = 0.75 + d3.b * 0.5;
            body = mix(body, vec3(0.075, 0.36, 0.36) * uGlow, exp(-off * 0.62) * 0.95 * patches);
            body = mix(body, vec3(0.42, 0.44, 0.32) * uGlow, smoothstep(1.2, 0.0, off) * 0.7);
            body = mix(body, vec3(0.012, 0.085, 0.07) * uGlow, weed * 0.72);
          }
          body *= (0.55 + 0.6 * sunUp) * (0.62 + 0.38 * shadow);
          float cloudy = cloudShade(p);
          body *= (1.0 - wake.b * 0.45) * cloudy;

          vec3 col = mix(body, refl * mix(1.0, cloudy, 0.6), fres) * (1.0 + relief);
          // Sous la risée, les rides serrées cassent le reflet clair de l'horizon : l'eau vire au bleu sombre.
          col *= mix(vec3(1.0), vec3(0.36, 0.46, 0.58), smoothstep(0.08, 0.62, gust));

          // Soleil : large nappe brillante plus paillettes serrées.
          vec3 H = normalize(V + uSunDir);
          vec2 fine = (d4.xy - 0.5) * (0.35 + 0.65 * nearDetail) * 0.85 * ruffle;
          float ndh = max(dot(normalize(vec3(-slope.x - fine.x, 1.0, -slope.y - fine.y)), H), 0.0);
          float glint = pow(ndh, 900.0) * 7.0 + pow(ndh, 60.0) * 0.16;
          col += uSunColor * glint * shadow * (cloudy * 2.0 - 1.0) * (0.35 + 0.65 * smoothstep(2.0, 30.0, dist));

          // Écume : sillages, contacts, moutons sur les crêtes par vent soutenu.
          float lace = texture2D(uDetail, p * 0.34 + rip * 0.12).a;
          float lace2 = texture2D(uDetail, p * 0.9 - rip * 0.1).a;
          float web = clamp(lace * 0.75 + lace2 * 0.55, 0.0, 1.0);
          wake.r *= 0.55 + 0.9 * mix(d3.b, texture2D(uDetail, p * 0.13).a, 0.5); // plaques inégales
          float foam = smoothstep(1.0 - wake.r * 1.05, 1.42 - wake.r * 0.72, web + wake.r * 0.35);
          // Peu dense, la mousse est translucide : jamais un trait blanc.
          foam *= smoothstep(0.02, 0.2, wake.r) * (0.4 + 0.6 * smoothstep(0.15, 0.7, wake.r));
          foam = max(foam, smoothstep(0.75, 1.0, wake.r) * 0.85 * (0.6 + 0.4 * web));
          // Premiers moutons vers 10 noeuds, plus nombreux dans les risées. Au loin, la mer blanchit à peine.
          float chance = clamp((uStrength - 0.24) * 0.42 + gust * 0.16 * smoothstep(0.2, 0.5, uStrength), 0.0, 0.5);
          if (chance > 0.0 && dist < 420.0) {
            vec2 cap = whitecap(p, chance);
            float torn = smoothstep(0.22 + cap.y * 0.45, 0.62 + cap.y * 0.4, web + cap.x * 0.3);
            foam = max(foam, cap.x * torn * (1.0 - smoothstep(140.0, 420.0, dist)));
          }
          if (off < 1.0) {
            // Vaguelettes qui viennent mourir sur le sable.
            // En mètres depuis la laisse : l'estran presque plat de basse mer garderait sinon une nappe d'écume démesurée.
            vec2 side = vec2(24.0 * uShoreRect.z, 0.0);
            float tilt = abs(texture2D(uShore, suv + side).r - texture2D(uShore, suv - side).r) * 0.25;
            float swash = off / clamp(tilt, 0.014, 0.0714) + (d3.r - 0.5) * 5.0 + sin(uTime * 0.8 + p.y * 0.07 + p.x * 0.05) * 0.9;
            float line = smoothstep(2.6, 0.4, swash) + 0.7 * smoothstep(1.1, 0.0, abs(swash - 5.5 + fract(uTime * 0.11) * 3.0));
            line *= mix(0.3, 1.0, smoothstep(-7.0, -0.5, swash)); // film d'eau très mince : il ne reste qu'une dentelle
            foam = max(foam, clamp(line, 0.0, 1.0) * smoothstep(0.2, 0.7, web));
          }
          vec3 foamCol = mix(uHorizon * 0.62, vec3(1.02, 1.0, 0.97) * uGlow, 0.45 + 0.55 * shadow) * (0.72 + 0.3 * sunUp);
          col = mix(col, foamCol, clamp(foam, 0.0, 0.94));

          // Lampe du bord : une tache claire, surtout sur l'écume.
          if (uLamp > 0.0) {
            vec3 beam = vWorld - uLampPos;
            float reach = length(beam);
            float cone = smoothstep(0.88, 1.0, dot(beam / reach, uLampDir));
            cone *= cone;
            col += (vec3(0.05, 0.075, 0.07) * (0.6 + 0.8 * web) + foam * vec3(0.8, 0.76, 0.66)) * cone * uLamp / (1.0 + reach * reach * 0.006);
          }

          // Brume : l'eau rejoint la couleur exacte de l'horizon.
          vec3 haze = skyBase(normalize(vec3(-V.x, 0.012, -V.z)));
          float fog = 1.0 - exp(-pow(dist * 0.00062 * uMist, 1.35));
          col = mix(col, haze, clamp(fog, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
  }

  /** @param shore {texture, rect} profondeur autour d'un lieu, ou null */
  setShore(shore) {
    this.uniforms.uShore.value?.dispose();
    this.uniforms.uShore.value = shore?.texture ?? null;
    if (shore) this.uniforms.uShoreRect.value.set(...shore.rect);
    else this.uniforms.uShoreRect.value.set(0, 0, 0, 0);
  }

  applyPreset(preset, windFrom) {
    this.uniforms.uDeep.value.set(preset.deep);
    this.uniforms.uScatter.value.set(preset.scatter);
    this.uniforms.uWindTo.value.set(-Math.sin(windFrom), Math.cos(windFrom));
  }

  /** @param lead temps écoulé depuis le dernier pas de calcul (s), pour un mouvement fluide */
  update(camera, wind, lead = 0) {
    const cell = this.mesh.geometry.userData.cell;
    this.uniforms.uTime.value = this.waves.time + lead;
    this.uniforms.uGustShift.value.set(wind.shiftX + wind.gustX * lead, wind.shiftZ + wind.gustZ * lead);
    this.uniforms.uGustDir.value.set(-Math.sin(wind.baseDir), Math.cos(wind.baseDir));
    this.uniforms.uStrength.value = wind.strength;
    this.uniforms.uPuff.value = wind.puff;
    this.uniforms.uCenter.value.set(
      Math.round(camera.position.x / cell) * cell,
      Math.round(camera.position.z / cell) * cell,
    );
  }

  /** Rend bateaux, bouées et côte en miroir par rapport au plan moyen de l'eau. */
  renderReflection(renderer, scene, camera, hidden) {
    if (!this.target) return;
    const m = this.mirrorCamera;
    m.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const e = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    m.up.set(up.x, -up.y, up.z);
    m.lookAt(m.position.x + e.x, m.position.y - e.y, m.position.z + e.z);
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    this.reflectMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.reflectMatrix.multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // Plan de coupe oblique : ignore tout ce qui est sous la surface.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02).applyMatrix4(m.matrixWorldInverse);
    const c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pe = m.projectionMatrix.elements;
    const q = new THREE.Vector4(
      (Math.sign(c.x) + pe[8]) / pe[0], (Math.sign(c.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]);
    c.multiplyScalar(2 / c.dot(q));
    pe[2] = c.x; pe[6] = c.y; pe[10] = c.z + 1; pe[14] = c.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();

    const states = hidden.map((o) => o.visible);
    hidden.forEach((o) => { o.visible = false; });
    this.mesh.visible = false;
    const shadow = renderer.shadowMap.autoUpdate;
    const color = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, m);
    renderer.setRenderTarget(null);
    renderer.setClearColor(color, alpha);
    renderer.shadowMap.autoUpdate = shadow;
    this.mesh.visible = true;
    hidden.forEach((o, i) => { o.visible = states[i]; });
  }
}
