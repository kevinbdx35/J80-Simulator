import { J80 } from '../../data/j80.js';
import { DEG, KNOT, clamp, damp, wrap } from '../util.js';

// Risées : des taches en croissant, semées une par case d'un quadrillage que le vent emporte.
// La même fonction existe en GLSL, à l'entier près : les taches sombres sur l'eau sont les vraies rafales.
const CELL = 80; // côté d'une case, m
const CHANCE = 0.8; // part des cases qui portent une risée
const MEAN = 0.173; // moyenne de `patch`, retirée pour garder le vent moyen annoncé
/** Force d'une risée, en part du vent moyen, pour une irrégularité de 1. */
export const GUST_GAIN = 0.3;
/** Pointe réellement atteinte par `gust`, pour une irrégularité de 1. */
export const GUST_PEAK = 0.83;

export const GUST_GLSL = /* glsl */ `
uniform vec2 uGustShift;
uniform vec2 uGustDir;
float gustCell(vec2 q, vec2 id) {
  ivec2 c = ivec2(id);
  highp uint h = uint(c.x) * 0x9E3779B1u ^ uint(c.y) * 0x85EBCA77u;
  h = (h ^ (h >> 15)) * 0x2C1B3C6Du;
  h = (h ^ (h >> 12)) * 0x297A2D39u;
  h ^= h >> 15;
  vec4 r = vec4(float(h & 255u), float((h >> 8) & 255u), float((h >> 16) & 255u), float(h >> 24)) / 255.0;
  if (r.x > ${CHANCE}) return 0.0;
  vec2 o = q - (id + 0.3 + 0.4 * r.yz) * ${CELL}.0;
  float across = dot(o, vec2(-uGustDir.y, uGustDir.x));
  float v = across / (18.0 + 13.0 * r.w);
  float u = dot(o, uGustDir) / (28.0 + 14.0 * r.y) + 0.35 * v * v + 0.1 * sin(across * 0.23 + r.z * 6.0);
  return (1.0 - smoothstep(0.74, 1.0, u)) * smoothstep(-1.0, 0.3, u) * (1.0 - smoothstep(0.5, 1.0, abs(v))) * (0.75 + 0.25 * r.z);
}
float gustPatch(vec2 p) {
  vec2 q = p - uGustShift;
  vec2 id = floor(q / ${CELL}.0 - 0.5);
  return max(max(gustCell(q, id), gustCell(q, id + vec2(1.0, 0.0))), max(gustCell(q, id + vec2(0.0, 1.0)), gustCell(q, id + 1.0)));
}
`;

const ramp = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function gustCell(qx, qz, cx, cz, dx, dz) {
  let h = Math.imul(cx, 0x9e3779b1) ^ Math.imul(cz, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h = (h ^ (h >>> 15)) >>> 0;
  if ((h & 255) / 255 > CHANCE) return 0;
  const ry = ((h >>> 8) & 255) / 255;
  const rz = ((h >>> 16) & 255) / 255;
  const ox = qx - (cx + 0.3 + 0.4 * ry) * CELL;
  const oz = qz - (cz + 0.3 + 0.4 * rz) * CELL;
  const across = ox * -dz + oz * dx;
  const v = across / (18 + (13 * (h >>> 24)) / 255);
  if (v > 1 || v < -1) return 0;
  // Le front, sous le vent, est net et bombé ; l'arrière s'éteint en douceur.
  const u = (ox * dx + oz * dz) / (28 + 14 * ry) + 0.35 * v * v + 0.1 * Math.sin(across * 0.23 + rz * 6);
  return (1 - ramp(0.74, 1, u)) * ramp(-1, 0.3, u) * (1 - ramp(0.5, 1, Math.abs(v))) * (0.75 + 0.25 * rz);
}

export class Wind {
  constructor(fromDeg = 0, knots = 12, puff = 1) {
    this.set(fromDeg, knots, puff);
    this.time = 0;
    this.shiftX = 0; // chemin parcouru par les risées
    this.shiftZ = 0;
  }

  /** @param puff irrégularité : <1 brise de mer établie, >1 vent de terre haché */
  set(fromDeg, knots, puff = 1) {
    this.puff = puff;
    this.baseDir = fromDeg * DEG; // direction d'où vient le vent
    this.baseSpeed = knots * KNOT;
    this.dir = this.baseDir;
    this.speed = this.baseSpeed;
    this.blockers = [];
    this.target = null;
    this.squall = 1; // coup de vent d'un grain, voir showers.js
  }

  /** Fait évoluer le vent en douceur vers de nouvelles conditions, bateau en route. */
  shift(fromDeg, knots, puff) {
    this.target = { dir: fromDeg * DEG, speed: knots * KNOT, puff };
  }

  /** Termine aussitôt un changement en cours : le bateau repart dans le vent demandé. */
  settle() {
    if (!this.target) return;
    const { dir, speed, puff } = this.target;
    Object.assign(this, { baseDir: dir, dir, baseSpeed: speed, speed, puff, target: null });
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    if (this.target) {
      const { dir, speed, puff } = this.target;
      const turn = wrap(dir - this.baseDir);
      this.baseDir += clamp(turn, -0.03 * dt, 0.03 * dt);
      this.baseSpeed = damp(this.baseSpeed, speed, 0.06, dt);
      this.puff = damp(this.puff, puff, 0.06, dt);
      if (Math.abs(turn) < 0.001 && Math.abs(speed - this.baseSpeed) < 0.02) this.target = null;
    }
    this.shiftX += this.gustX * dt;
    this.shiftZ += this.gustZ * dt;
    // Oscillations lentes de direction (bascules) et de force.
    this.dir = this.baseDir + (0.1 * Math.sin(t * 0.071 + 0.6) + 0.045 * Math.sin(t * 0.19 + 2.1)) * (0.6 + 0.4 * this.puff);
    this.speed = this.baseSpeed * this.squall * (1 + 0.07 * Math.sin(t * 0.113) + 0.04 * Math.sin(t * 0.31 + 1));
  }

  /** Vitesse des risées : elles descendent le vent moyen, à son allure. */
  get gustX() { return -Math.sin(this.baseDir) * this.baseSpeed; }
  get gustZ() { return Math.cos(this.baseDir) * this.baseSpeed; }

  /** Risée en un point, de 0 (rien) à 1 (plein coeur), `ahead` secondes plus tard. */
  patch(x, z, ahead = 0) {
    const dx = -Math.sin(this.baseDir);
    const dz = Math.cos(this.baseDir);
    const qx = x - this.shiftX - this.gustX * ahead;
    const qz = z - this.shiftZ - this.gustZ * ahead;
    const cx = Math.floor(qx / CELL - 0.5);
    const cz = Math.floor(qz / CELL - 0.5);
    let g = 0;
    for (let i = 0; i < 4; i++) g = Math.max(g, gustCell(qx, qz, cx + (i & 1), cz + (i >> 1), dx, dz));
    return g;
  }

  gust(x, z) {
    return (this.patch(x, z) - MEAN) * this.puff;
  }

  /**
   * Prochaine risée sur la route d'un bateau, dans les 8 s.
   * @returns {{eta: number, bearing: number}|null} délai (s) et gisement (rad, positif à droite)
   */
  incoming(s) {
    if (this.patch(s.x, s.z) > 0.45) return null;
    const vx = Math.sin(s.heading) * s.u;
    const vz = -Math.cos(s.heading) * s.u;
    for (let t = 0.5; t <= 8; t += 0.5) {
      if (this.patch(s.x + vx * t, s.z + vz * t, t) < 0.45) continue;
      return { eta: t, bearing: wrap(Math.atan2(vx - this.gustX, this.gustZ - vz) - s.heading) };
    }
    return null;
  }

  /**
   * Vent réel ressenti en un point, dévent des autres voiliers compris.
   * @param self bateau à ignorer dans le calcul du dévent
   */
  sample(x, z, self = null, out = {}) {
    let speed = this.speed * (1 + GUST_GAIN * this.gust(x, z));
    const dir = this.dir + 0.05 * Math.sin(x * 0.021 - z * 0.027 + this.time * 0.09);
    const dx = -Math.sin(dir);
    const dz = Math.cos(dir); // vecteur vers lequel souffle le vent
    let shadow = 0;
    for (const b of this.blockers) {
      if (b === self || b.capsized) continue;
      const rx = x - b.x;
      const rz = z - b.z;
      const along = rx * dx + rz * dz;
      if (along < 0.8 || along > 14) continue;
      const across = Math.abs(rx * -dz + rz * dx);
      const width = 1.1 + along * 0.14;
      if (across < width) {
        shadow = Math.max(shadow, 0.34 * (1 - along / 14) * (1 - across / width) ** 0.5);
      }
    }
    speed *= 1 - shadow;
    out.speed = Math.max(0.4, speed);
    out.dir = dir;
    out.shadow = shadow;
    return out;
  }

  /** Force du vent moyen, 0..1 : elle fait la mer, que risées et bascules ne creusent pas. Plafonnée : voir `sea.growthWind`. */
  get seaStrength() {
    const [from, to] = J80.sea.growthWind;
    return clamp((this.baseSpeed / KNOT - from) / (to - from), 0, 1);
  }

  /** Force normalisée 0..1 utilisée par les effets visuels et sonores. */
  get strength() {
    return clamp((this.speed / KNOT - 4) / 16, 0, 1);
  }
}
