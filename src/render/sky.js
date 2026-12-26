import * as THREE from 'three';
import { DEG } from '../sim/util.js';
import { createCloudTexture } from './textures.js';

const CLEAR = 7200; // portée de vue du décor par temps clair (m)

const PRESETS = {
  day: {
    zenith: '#1558a6', mid: '#5b9fd6', horizon: '#c3dbe8', sun: '#fff1d6',
    sunPower: 3.5, ambient: 0.85, cover: 0.5, deep: '#04304f', scatter: '#0f7a86',
  },
  // Lumière claire et mer d'émeraude du Morbihan.
  brittany: {
    zenith: '#2464a8', mid: '#74abd3', horizon: '#d2e0e6', sun: '#fff0d8',
    sunPower: 3.3, ambient: 0.9, cover: 0.46, deep: '#063a50', scatter: '#148078',
  },
  golden: {
    zenith: '#25568f', mid: '#86a9c4', horizon: '#f3d3a8', sun: '#ffd49a',
    sunPower: 3.4, ambient: 0.8, cover: 0.45, deep: '#082c45', scatter: '#1a6f78',
  },
};

const EVENING = {
  zenith: '#27487c', mid: '#8a8fa8', horizon: '#f2b27c', sun: '#ff9f58',
  sunPower: 2.3, ambient: 0.62, deep: '#08263a', scatter: '#175a66',
};

/** Lumière selon la hauteur réelle du soleil : dorée quand il descend, orangée au ras de l'eau. */
function lowSun(p, elevation) {
  const blend = (from, to, k) => {
    const out = { ...from };
    for (const key of Object.keys(EVENING)) {
      out[key] = typeof from[key] === 'number' ? from[key] + (to[key] - from[key]) * k : `#${new THREE.Color(from[key]).lerp(new THREE.Color(to[key]), k).getHexString()}`;
    }
    return out;
  };
  const ease = (a, b) => { const t = Math.min(1, Math.max(0, (a - elevation) / (a - b))); return t * t * (3 - 2 * t); };
  return blend(blend(p, PRESETS.golden, ease(24, 9) * 0.8), EVENING, ease(11, 3.5));
}

/** Ciel d'un parcours, voilé selon la couverture nuageuse réelle. */
function overcast(p, { cloud, gray }) {
  const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
  const c = cloud / 100;
  return {
    ...p,
    zenith: mix(p.zenith, '#7d8d9a', gray * 0.85),
    mid: mix(p.mid, '#9fabb4', gray * 0.85),
    horizon: mix(p.horizon, '#c2cace', gray * 0.8),
    sun: mix(p.sun, '#5d6266', gray * 0.9),
    deep: mix(p.deep, '#0b2f3d', gray * 0.7),
    scatter: mix(p.scatter, '#2b6a6c', gray * 0.7),
    sunPower: p.sunPower * (1 - 0.72 * gray),
    ambient: p.ambient * (1 + 0.12 * gray),
    cover: c < 0.5 ? 0.72 - 0.5 * c : 0.47 - 0.72 * (c - 0.5),
  };
}

/** Nuit de pleine lune : la lune prend la place du soleil, voilée par les nuages réels. */
function moonlit(p, gray) {
  return {
    ...p, zenith: '#060e1f', mid: '#0e2040', horizon: '#1e3350', sun: '#4a5a78', light: '#a9c2ee',
    sunPower: 0.85 * (1 - 0.7 * gray), ambient: 0.2, deep: '#030d16', scatter: '#07262e', glow: 0.1,
  };
}

export const SKY_GLSL = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uGlow; // clarté ambiante : 1 le jour, 0,1 la nuit
vec3 skyBase(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
  c = mix(c, uZenith, smoothstep(0.12, 0.85, h));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunColor * (0.22 * pow(s, 6.0) * (1.0 - h * 0.5) + 0.35 * pow(s, 60.0));
  return c;
}
`;

/** Ombres des nuages au sol et sur l'eau. `uClouds` doit être déclaré avant. */
export const CLOUD_GLSL = /* glsl */ `
uniform vec2 uCloudShift;
uniform float uCloudShade;
uniform float uCover;
float cloudShade(vec2 p) {
  float n = texture2D(uClouds, p * 0.0013 + uCloudShift).r * 0.78 + 0.11; // une seule lecture : une ombre de nuage est floue
  return 1.0 - uCloudShade * smoothstep(uCover, uCover + 0.28, n);
}
`;

/** Dôme de ciel : dégradé, soleil et deux couches de nuages qui défilent avec le vent. */
export class Sky {
  constructor() {
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.uniforms = {
      uZenith: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: this.sunDir },
      uClouds: { value: createCloudTexture() },
      uDrift: { value: new THREE.Vector2() },
      uCover: { value: 0.5 },
      uGlow: { value: 1 },
      uCloudShift: { value: new THREE.Vector2() },
      uCloudShade: { value: 0 }, // force des ombres de nuages
      uTime: { value: 0 },
      uTide: { value: 0 },
      uMist: { value: 1 }, // épaisseur de la brume : 1 par temps clair
    };
    const material = new THREE.ShaderMaterial({
      name: 'SkyDome',
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform sampler2D uClouds;
        uniform vec2 uDrift;
        uniform float uCover;
        uniform float uMist;
        ${SKY_GLSL}
        float cloudDensity(vec2 p) {
          float a = texture2D(uClouds, p * 0.055 + uDrift).r;
          float b = texture2D(uClouds, p * 0.21 + uDrift * 1.7).g;
          return a * 0.72 + b * 0.28;
        }
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = skyBase(d);
          float sun = dot(d, uSunDir);
          if (uGlow < 0.5) {
            // Étoiles : une cellule sur deux cents, d'éclat inégal.
            vec3 q = d * 150.0;
            float h = fract(sin(dot(floor(q), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float star = smoothstep(0.42, 0.05, length(fract(q) - 0.5)) * step(0.995, h);
            c += vec3(0.85, 0.92, 1.0) * star * (0.35 + 1.5 * fract(h * 7919.0)) * smoothstep(0.02, 0.3, d.y);
          }
          if (d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.16);
            float n = cloudDensity(p);
            float density = smoothstep(uCover, uCover + 0.2, n);
            // Éclairage : densité mesurée un peu plus loin vers le soleil.
            float lit = cloudDensity(p + normalize(uSunDir.xz + 1e-4) * 0.55);
            float shade = clamp(0.5 + (n - lit) * 2.6, 0.0, 1.0);
            vec3 dark = mix(uMid * 0.95, uHorizon, 0.55) * 0.86;
            vec3 bright = mix(vec3(1.0), uSunColor, 0.35) * 1.22 * uGlow;
            vec3 cloud = mix(dark, bright, shade);
            cloud += uSunColor * pow(max(sun, 0.0), 14.0) * (1.0 - density) * 0.9;
            float fade = smoothstep(0.015, 0.16, d.y);
            c = mix(c, mix(uHorizon, cloud, fade), density * 0.93 * smoothstep(0.0, 0.07, d.y));
          }
          c += uSunColor * smoothstep(0.99935, 0.9997, sun) * 14.0;
          // Pluie et brouillard : le ciel se fond dans l'horizon, d'abord près de l'eau.
          float veil = 1.0 - exp(-(uMist - 1.0) * 0.16);
          c = mix(c, uHorizon, veil * mix(1.0, 0.35 + 0.6 * veil, smoothstep(0.02, 0.55, d.y)));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5; // après les opaques : seuls les pixels libres sont calculés
  }

  /** @param weather conditions réelles {cloud 0..100, gray 0..1, dir}, ou null pour le ciel du parcours */
  apply(course, weather = null, night = false, sun = null) {
    let p = PRESETS[course.sky] || PRESETS.day;
    if (sun && !night) p = lowSun(p, sun.elevation);
    if (weather) p = overcast(p, weather);
    if (night) p = moonlit(p, weather?.gray ?? 0);
    this.preset = p;
    const u = this.uniforms;
    u.uGlow.value = p.glow ?? 1;
    u.uZenith.value.set(p.zenith);
    u.uMid.value.set(p.mid);
    u.uHorizon.value.set(p.horizon);
    u.uSunColor.value.set(p.sun);
    u.uCover.value = p.cover;
    // Ciel bouché : plus de soleil, donc plus d'ombres.
    u.uCloudShade.value = 0.36 * (1 - (weather?.gray ?? 0)) * (night ? 0.4 : 1);
    this.visibility = weather?.visibility ?? CLEAR;
    this.setRain(0);
    const az = (sun && !night ? sun.azimuth : course.windFrom + course.sun.azimuth) * DEG;
    const el = (night ? 27 : sun?.elevation ?? course.sun.elevation) * DEG;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    this.driftDir = ((weather?.dir ?? course.windFrom) + 180) * DEG;
  }

  /** La pluie bouche la vue ; la visibilité réelle garde le dernier mot si elle est plus courte. */
  setRain(level) {
    const seen = Math.min(CLEAR, this.visibility, level > 0 ? 6500 - 4300 * level : CLEAR);
    this.uniforms.uMist.value = CLEAR / seen;
  }

  update(dt) {
    const v = this.uniforms.uDrift.value;
    v.x -= Math.sin(this.driftDir) * dt * 0.0014;
    v.y += Math.cos(this.driftDir) * dt * 0.0014;
    const c = this.uniforms.uCloudShift.value; // 9 m/s au sol
    c.x -= Math.sin(this.driftDir) * dt * 0.0117;
    c.y += Math.cos(this.driftDir) * dt * 0.0117;
  }
}
