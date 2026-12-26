// Houle partagée : le JS fait flotter bateaux et bouées, le GLSL déforme la surface.
// Les deux évaluent exactement la même somme de sinus.
import { J80 } from '../../data/j80.js';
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
    SPEC.forEach(([spread, length, , phase], i) => {
      const to = windFrom + Math.PI + spread;
      const k = TAU / length;
      const w = this.k[i];
      w.x = Math.sin(to) * k;
      w.z = -Math.cos(to) * k;
      w.w = Math.sqrt(9.81 * k);
      w.p = phase;
      this.uniform.set([w.x, w.z, w.w], i * 4);
    });
    this.grow(strength, chop);
  }

  /** Change la hauteur des vagues sans toucher à leur marche : la mer grossit ou se calme sans saut. */
  grow(strength, chop = 1) {
    const scale = (J80.sea.growth[0] + strength * J80.sea.growth[1]) * chop;
    SPEC.forEach(([, , amp], i) => {
      this.k[i].a = amp * scale;
      this.uniform[i * 4 + 3] = amp * scale;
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

  /**
   * Mer ressentie par une coque : chaque vague est moyennée sur sa longueur et sa largeur, les plus courtes s'effacent.
   * @returns out {heave (m), ahead, abeam : pentes vers l'avant et vers tribord, u, v : vitesse de l'eau (m/s), energy, head}
   */
  feel(x, z, heading, length, beam, out = {}) {
    const sh = Math.sin(heading);
    const ch = Math.cos(heading);
    out.heave = out.ahead = out.abeam = out.u = out.v = out.energy = out.head = 0;
    for (const w of this.k) {
      if (!w.a) continue;
      const ka = w.x * sh - w.z * ch;
      const kb = w.x * ch + w.z * sh;
      const k = Math.hypot(ka, kb);
      const phase = x * w.x + z * w.z - this.time * w.w + w.p;
      const a = w.a * sinc((ka * length) / 2) * sinc((kb * beam) / 2);
      const s = a * Math.sin(phase);
      const c = a * Math.cos(phase);
      out.heave += s;
      out.ahead += ka * c;
      out.abeam += kb * c;
      out.u += (w.w * s * ka) / k;
      out.v += (w.w * s * kb) / k;
      out.energy += (w.a * w.a) / 2;
      out.head += ((w.a * w.a) / 2) * (0.5 - (0.5 * ka) / k); // 1 : vague de face, 0 : vague de l'arrière
    }
    return out;
  }
}

const sinc = (v) => (Math.abs(v) < 1e-3 ? 1 : Math.sin(v) / v);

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
