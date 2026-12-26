// Houle partagée : le JS fait flotter bateaux et bouées, le GLSL déforme la surface.
// Les deux évaluent exactement la même somme de sinus.
import { TAU } from '../util.js';

const SPEC = [
  // [écart au vent (rad), longueur d'onde (m), amplitude (m), phase]
  [0.15, 19, 0.115, 0.0],
  [-0.42, 12.5, 0.08, 1.3],
  [0.6, 8.2, 0.052, 4.0],
  [-0.12, 5.6, 0.036, 2.2],
  [0.95, 3.9, 0.018, 5.1],
];

export const WAVE_COUNT = SPEC.length;

export class Waves {
  constructor() {
    this.time = 0;
    this.k = SPEC.map(() => ({ x: 0, z: 0, w: 0, a: 0, p: 0 }));
    this.uniform = new Float32Array(WAVE_COUNT * 4);
    this.phases = new Float32Array(SPEC.map((s) => s[3]));
    this.configure(0, 0.5);
  }

  /** Oriente et dimensionne la houle selon le vent (strength 0..1) et l'abri (chop). */
  configure(windFrom, strength, chop = 1) {
    const scale = (0.55 + strength * 1.05) * chop;
    SPEC.forEach(([spread, length, amp, phase], i) => {
      const to = windFrom + Math.PI + spread;
      const k = TAU / length;
      const w = this.k[i];
      w.x = Math.sin(to) * k;
      w.z = -Math.cos(to) * k;
      w.w = Math.sqrt(9.81 * k);
      w.a = amp * scale;
      w.p = phase;
      this.uniform.set([w.x, w.z, w.w, w.a], i * 4);
    });
  }

  update(dt) {
    this.time += dt;
  }

  height(x, z) {
    let h = 0;
    for (const w of this.k) h += w.a * Math.sin(x * w.x + z * w.z - this.time * w.w + w.p);
    return h;
  }
}

export const WAVES_GLSL = /* glsl */ `
uniform vec4 uWaves[${WAVE_COUNT}];
uniform float uWavePhase[${WAVE_COUNT}];
uniform float uTime;
float waveHeight(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < ${WAVE_COUNT}; i++) {
    vec4 w = uWaves[i];
    h += w.w * sin(dot(p, w.xy) - uTime * w.z + uWavePhase[i]);
  }
  return h;
}
vec2 waveGradient(vec2 p) {
  vec2 g = vec2(0.0);
  for (int i = 0; i < ${WAVE_COUNT}; i++) {
    vec4 w = uWaves[i];
    g += w.w * w.xy * cos(dot(p, w.xy) - uTime * w.z + uWavePhase[i]);
  }
  return g;
}
`;
