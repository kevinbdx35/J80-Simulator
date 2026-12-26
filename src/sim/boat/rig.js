// Mât, haubans et bôme : positions, et angle où la bôme touche les haubans. Lu par la physique et par le dessin.
// Repère des plans : x tribord, y vers le haut depuis la flottaison, z vers l'arrière.
import { J80 } from '../../data/j80.js';
import { DEG, clamp } from '../util.js';

/** Point de l'axe du mât à la hauteur `h` au-dessus de l'emplanture, décalé de `x` sur tribord. */
export const mastPoint = (g, h, x = 0) => [x, g.mastFoot + h * Math.cos(g.mastRake), g.mastZ + h * Math.sin(g.mastRake)];

/** Haubans et barres de flèche d'un bord (`s` : 1 tribord, -1 bâbord), chacun par ses deux bouts. */
export function shrouds(g, s = 1) {
  const upper = [s * g.chainplateHalf, g.chainplateHeight, g.chainplateZ];
  const lower = [s * g.lowerHalf, g.chainplateHeight, g.chainplateZ + g.lowerBack];
  const [low, high] = [[g.spreaderHeights[0], g.spreaderLow], [g.spreaderHeights[1], g.spreaderHigh]].map(([h, w]) => {
    const p = mastPoint(g, h, s * w);
    p[2] += w * g.spreaderSweep;
    return p;
  });
  return {
    upper: [upper, low],
    middle: [low, high],
    top: [high, mastPoint(g, g.hounds)],
    diagonal: [low, mastPoint(g, g.spreaderHeights[1] - g.lowerDrop)],
    lower: [lower, mastPoint(g, g.spreaderHeights[0] - g.lowerDrop)],
    spreaders: [[mastPoint(g, g.spreaderHeights[0]), low], [mastPoint(g, g.spreaderHeights[1]), high]],
  };
}

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Plus courte distance entre deux segments. */
function distance([a, b], [c, d]) {
  const u = minus(b, a);
  const v = minus(d, c);
  const w = minus(a, c);
  const [uu, uv, vv, uw, vw] = [dot(u, u), dot(u, v), dot(v, v), dot(u, w), dot(v, w)];
  const det = uu * vv - uv * uv;
  let s = det > 1e-12 ? clamp((uv * vw - vv * uw) / det, 0, 1) : 0;
  const t = clamp((uv * s + vw) / vv, 0, 1);
  s = clamp((uv * t - uw) / uu, 0, 1);
  return Math.hypot(...[0, 1, 2].map((i) => w[i] + s * u[i] - t * v[i]));
}

/** Axe de la bôme ouverte de `angle` (rad) sur tribord. */
export function boomLine(g, angle) {
  const y = g.mastFoot + g.boomHeight;
  const z = g.mastZ + g.gooseneckBack;
  return [[0, y, z], [Math.sin(angle) * g.boomLength, y - g.boomDrop, z + Math.cos(angle) * g.boomLength]];
}

/** Premier angle (rad) où la bôme touche un hauban, à son rayon près. */
export function contactAngle(g) {
  const { upper, lower } = shrouds(g);
  const gap = (a) => Math.min(...[upper, lower].map((l) => distance(boomLine(g, a), l))) - g.boomRadius;
  let a = 0;
  while (gap(a) > 0 && a < 120 * DEG) a += 0.25 * DEG;
  let [free, touching] = [a - 0.25 * DEG, a];
  for (let i = 0; i < 40; i++) {
    const mid = (free + touching) / 2;
    if (gap(mid) > 0) free = mid; else touching = mid;
  }
  return free;
}

/** Angle (rad) depuis l'axe arrière du plan où tiennent haubans et barres de flèche d'un bord, vu du mât. */
export function shroudPlane(g) {
  const { upper, middle } = shrouds(g);
  return Math.min(...[...upper, ...middle].map(([x, y, z]) => Math.atan2(x, z - mastPoint(g, (y - g.mastFoot) / Math.cos(g.mastRake))[2])));
}

/** Butée de la bôme (rad), et angle où elle commence à appuyer. */
export const BOOM_STOP = contactAngle(J80.rig);
const WIDTH = J80.rig.contactWidth * DEG;
export const BOOM_TOUCH = BOOM_STOP - WIDTH;

/** Angle réel de la bôme pour l'angle `a` (rad, positif) qu'elle prendrait sans haubans : le même jusqu'au contact, puis de plus en plus retenu. */
export const againstShrouds = (a) => (a <= BOOM_TOUCH ? a : BOOM_TOUCH + WIDTH * (1 - Math.exp(-(a - BOOM_TOUCH) / WIDTH)));

/** Réciproque de `againstShrouds`. */
export const withoutShrouds = (a) => (a <= BOOM_TOUCH ? a : BOOM_TOUCH - WIDTH * Math.log(Math.max(1 - (a - BOOM_TOUCH) / WIDTH, 1e-9)));
