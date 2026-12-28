// Spi : forme provisoire. Il lit l'état de la physique (amure, drisse, bordure ramassée, remplissage, écoute, vent apparent) et la forme du foc dessiné. Aucun effet sur les forces.
// Cotes de la voile : certificat ORC (data/spinnaker.js), guindant, chute, bordure et mi-hauteur ; le creux et la hauteur du point d'écoute en découlent.
// Estimés : corde de la bordure, sens où partent guindant et chute, rond de bordure, plis, angle selon l'écoute, trajet de la toile jusqu'à la trappe.
import * as THREE from 'three';
import { DEG, clamp, lerp, smoothstep, table } from '../../sim/util.js';
import { SPI } from '../../data/spinnaker.js';
import { THROUGH, clothMaterial } from './cloth.js';
import { verified as V } from './dimensions.js';
import { fenceAt } from './jib-rest.js';
import { sheer } from './model.js';
import { layFlat, spiPaint } from './sail-paint.js';
import { AROUND, LEAD, STRANDS, foldedAt, hang, overPulpit, passing, roundPath, stayAt, underBoom } from './spi-pass.js';

export const ROWS = 34;
export const COLS = 14;
const TACK = [0, 0.86, V.mast.z - SPI.tack]; // Bout du bout-dehors sorti, ramené dans l'axe du bateau (le tube dessiné finit 4 cm à bâbord) : les deux bords sont le miroir l'un de l'autre
const HEAD = [0, 10.8, V.mast.z + 0.2]; // drisse : 10,07 m au certificat, plus le franc-bord ; devant le mât, incliné vers l'arrière
const CLEW_UP = 1.1; // point d'écoute au-dessus du point d'amure, toile vide
const TIP = 0.15; // têtière
/** Largeur de toile à la part `h` de la hauteur : parabole par la bordure, la mi-hauteur et la tête. Elle redonne la surface du certificat. */
export const girthAt = (h) => SPI.foot + h * (4 * SPI.half - 3 * SPI.foot) + h * h * (2 * SPI.foot - 4 * SPI.half) + TIP * h ** 8;
const CAMBER = 0.24; // toile vide
const CHORD = 0.88; // corde de la bordure ÷ toile
const ROUND = 0.4; // rond de bordure (m), au milieu
const LUFF_OUT = 38 * DEG; // sens où le guindant s'écarte de la ligne amure-têtière, de l'extérieur vers l'avant
const LEECH_OUT = 48 * DEG; // de même pour la chute, de l'extérieur vers l'arrière
const H = V.hatch;

// Trajet de la toile entre le sac et la tête de mât, côté sous le vent (x × bord) : trappe, plage avant, sous la bordure du foc, puis montée devant l'étai.
const PATH = [
  [0, H.y - 0.3, H.z], [0, H.y + 0.045, H.z - 0.05], [0.03, 0.99, H.z - 0.33], [0.05, 0.95, -2.45], [0.06, 0.94, -2.7], [0.05, 0.945, -2.95], [0.03, 0.955, -3.2], [0.01, 0.965, -3.42],
  // En dedans du pied avant du balcon, puis au pied du nez ; montée en dedans, devant l'étai ; par-dessus le tube.
  [0.06, 0.975, -3.66], [0.11, 1.0, -3.9], [0.11, 1.15, -3.91], [0.11, 1.3, -3.92], [0.11, 1.44, -3.93], [0.11, 1.45, -4.06], [0.25, 1.62, -4.22],
];
const OUT = 13; // premier point du trajet dehors : il vient de passer le tube du balcon
const CLIMB = 9; // pied de la montée : plus loin, la toile n'est plus sous la bordure du foc
// Tas de toile sur la plage avant : demi-largeur (dans les filières) et hauteur à chaque point du trajet.
const HEAP = [[0.12, 0], [0.16, 0.03], [0.24, 0.15], [0.36, 0.32], [0.42, 0.38], [0.34, 0.35], [0.2, 0.24], [0.07, 0.03], [0.045, 0], [0.035, 0], [0.035, 0], [0.035, 0], [0.035, 0], [0.035, 0]];
const LANDED = 0.3; // part de drisse à laquelle la têtière touche le pont ; le reste est le tas qui rentre
while (PATH.length <= ROWS) PATH.push([0, 1, 2].map((k) => lerp(PATH[OUT + 1][k], HEAD[k], (PATH.length - OUT - 1) / (ROWS - OUT - 1))));
const ARC = PATH.map(() => 0);
for (let i = 1; i <= ROWS; i++) ARC[i] = ARC[i - 1] + Math.hypot(...PATH[i].map((x, k) => x - PATH[i - 1][k]));
const FREE = [0.9, 1.1, -4.6]; // où va l'amure larguée : sous le vent, devant le foc
const LINE = Math.hypot(TACK[0] - PATH[OUT][0], TACK[1] - PATH[OUT][1], TACK[2] - PATH[OUT][2]);

/** Point du trajet à la distance `a` du sac. */
function along(a, lee, out) {
  let i = 1;
  while (i < ROWS && ARC[i] < a) i++;
  const t = clamp((a - ARC[i - 1]) / (ARC[i] - ARC[i - 1]), 0, 1);
  for (let k = 0; k < 3; k++) out[k] = lerp(PATH[i - 1][k], PATH[i][k], t);
  out[0] *= lee;
  return out;
}

/** Point à la distance `a` du sac, sur le trajet puis sur l'amure tendue jusqu'au bout-dehors. */
function onward(a, lee, out) {
  if (a <= ARC[OUT]) return along(a, lee, out);
  const t = Math.min(1, (a - ARC[OUT]) / LINE);
  for (let k = 0; k < 3; k++) out[k] = lerp(PATH[OUT][k], TACK[k], t);
  out[0] = lerp(lee * PATH[OUT][0], TACK[0], t);
  return out;
}
// Le long du trajet, les points de la toile se serrent là où elle passe le tube : aucune maille ne coupe sous lui.
const TIGHT = 2;
const [ZONE, WIDE_ZONE] = [() => ARC[CLIMB + 1], () => ARC[OUT] - ARC[CLIMB + 1]];
const weigh = (a) => a + (TIGHT - 1) * clamp(a - ZONE(), 0, WIDE_ZONE());
const unweigh = (w) => (w <= ZONE() ? w : w >= ZONE() + TIGHT * WIDE_ZONE() ? w - (TIGHT - 1) * WIDE_ZONE() : ZONE() + (w - ZONE()) / TIGHT);
/** Tas à la distance `a` du sac : [demi-largeur, hauteur]. Il s'amincit avec la place, pas avec la rangée : la toile tirée vers l'avant passe en boudin. */
function heapAt(a) {
  let i = 1;
  while (i < OUT && ARC[i] < a) i++;
  const t = clamp((a - ARC[i - 1]) / (ARC[i] - ARC[i - 1]), 0, 1);
  return [lerp(HEAP[i - 1][0], HEAP[i][0], t), lerp(HEAP[i - 1][1], HEAP[i][1], t)];
}

/** Où est la têtière sur le trajet. Au hissage, elle part de l'avant, amure déjà dehors ; à l'affalage, elle se pose sur le tas, puis rentre avec lui. */
function headAt({ tack, hoist }) {
  const up = lerp(Math.min(ARC[OUT], tack * (ARC[OUT] + LINE)), ARC[ROWS], hoist);
  const down = hoist > LANDED ? lerp(ARC[OUT], ARC[ROWS], (hoist - LANDED) / (1 - LANDED)) : (ARC[OUT] * hoist) / LANDED;
  return lerp(down, up, tack);
}

/** Ouverture de la trappe, 0 à 1 : l'équipier arrière l'ouvre en prenant son poste et la ferme en le quittant, bout-dehors rentré ; elle reste ouverte tant que de la toile est dehors, sauf foc roulé, spi établi. */
export const hatchOpening = ({ spi, hands }) => (spi ? Math.max(smoothstep(0, 1, hands.aft), smoothstep(0, 0.05, spi.tack + spi.hoist)) * (1 - smoothstep(0, 1, spi.furl)) : 0);

const NEAR = 0.14; // écart gardé entre les deux toiles
const JIB = 11; // points par rangée du foc
const section = Array.from({ length: JIB }, () => [0, 0]);
/** Coupe d'une voile à la hauteur `y`, dans `section` : [x, z] du guindant à la chute. */
function cut(sail, y) {
  const last = sail.length - 3 * JIB;
  const rows = last / (3 * JIB);
  for (let q = 0; q < JIB; q++) {
    const [low, high] = [sail[3 * q + 1], sail[last + 3 * q + 1]];
    const r = clamp((y - low) / (high - low), 0, 1) * rows;
    const i = Math.min(rows - 1, Math.floor(r));
    const a = 3 * (i * JIB + q);
    section[q][0] = lerp(sail[a], sail[a + 3 * JIB], r - i);
    section[q][1] = lerp(sail[a + 2], sail[a + 3 * JIB + 2], r - i);
  }
}

/** Appui sur l'étai et le foc : un point passé derrière est ramené devant, sous le vent. Dessin seulement, la physique l'ignore. */
function clear(p, n, jib, lee) {
  const last = jib.length - 3 * JIB;
  const y = p[n + 1];
  const top = jib[last + 1];
  if (y > top + 0.5 || y < jib[1] - 0.02) return;
  cut(jib, y);
  const [[x0, z0], [x1, z1]] = [section[0], section[JIB - 1]];
  // Derrière l'étai, même foc roulé, la toile reste du côté sous le vent.
  const back = p[n + 2] - z0;
  const aside = smoothstep(-0.8, -0.35, back) * (1 - smoothstep(2, 3, back)) * (1 - smoothstep(top + 0.3, top + 0.5, y)) * Math.max(0, NEAR + 0.02 - lee * p[n]);
  p[n] += lee * aside;
  const chord = Math.hypot(x1 - x0, z1 - z0);
  const [dx, dz] = [(x1 - x0) / chord, (z1 - z0) / chord];
  const [nx, nz] = [lee * dz, -lee * dx]; // vers l'avant et sous le vent
  const u = (p[n] - x0) * dx + (p[n + 2] - z0) * dz;
  const fade = smoothstep(0, 0.4, chord) * smoothstep(-0.35, 0, u) * (1 - smoothstep(chord + 0.1, chord + 0.6, u)) * (1 - smoothstep(top, top + 0.5, y));
  if (fade === 0) return;
  const v = (p[n] - x0) * nx + (p[n + 2] - z0) * nz;
  let face = 0;
  for (let q = 1; q < JIB; q++) {
    const [ua, ub] = [q - 1, q].map((k) => (section[k][0] - x0) * dx + (section[k][1] - z0) * dz);
    if (u < ua || u > ub) continue;
    const [va, vb] = [q - 1, q].map((k) => (section[k][0] - x0) * nx + (section[k][1] - z0) * nz);
    face = lerp(va, vb, (u - ua) / (ub - ua || 1));
    break;
  }
  const deep = face + NEAR - v;
  const push = fade * Math.max(0, deep) * (1 - smoothstep(1, 1.8, deep)); // bien plus loin, il n'est pas contre ce foc
  p[n] += nx * push;
  p[n + 2] += nz * push;
}

/** Toile posée sur le pont : là où le foc passe au-dessus, elle reste sous sa bordure. */
function under(p, n, jib, hold = 1) {
  let near = Infinity;
  let y = 0;
  for (let q = 1; q < JIB; q++) {
    const a = 3 * (q - 1);
    const [dx, dz] = [jib[a + 3] - jib[a], jib[a + 5] - jib[a + 2]];
    const t = clamp(((p[n] - jib[a]) * dx + (p[n + 2] - jib[a + 2]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const far = Math.hypot(p[n] - jib[a] - t * dx, p[n + 2] - jib[a + 2] - t * dz);
    if (far < near) [near, y] = [far, lerp(jib[a + 1], jib[a + 4], t)];
  }
  p[n + 1] = lerp(p[n + 1], Math.min(p[n + 1], y - 0.05 + smoothstep(0.2, 0.5, near)), hold);
}

/** Écart (m), à mi-hauteur, qui donne la longueur `length` au bord tendu de `from` à `to` et bombé vers (ux, uz). */
function bow(from, to, ux, uz, length) {
  const d = to.map((x, k) => x - from[k]);
  const N = 40;
  const arc = (f) => {
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const k = (4 * f * (N - 1 - 2 * i)) / N; // 4 h (1 - h), entre deux points
      sum += Math.hypot(d[0] + k * ux, d[1], d[2] + k * uz) / N;
    }
    return sum;
  };
  let [low, high] = [0, 5];
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (arc(mid) < length) low = mid; else high = mid;
  }
  return low;
}

// Pour chaque angle de la voile : hauteur du point d'écoute au-dessus de l'amure, écart du guindant, écart de la chute.
const FOOT = CHORD * SPI.foot;
const LEECH = SPI.leech / 1.045; // de la têtière au point d'écoute, en ligne droite : la chute est un peu bombée (estimé)
const [RISE, LUFF, BACK] = [[], [], []];
for (let deg = 8; deg <= 85; deg++) {
  const a = deg * DEG;
  const [dx, dy, dz] = HEAD.map((x, k) => x - TACK[k]);
  // Le point d'écoute est à la fois au bout de la bordure et au bout de la chute.
  const flat = dx * Math.sin(a) + dz * Math.cos(a);
  const up = Math.atan2(dy, flat) - Math.acos((FOOT ** 2 + dx * dx + dy * dy + dz * dz - LEECH ** 2) / (2 * FOOT * Math.hypot(flat, dy)));
  const clew = [TACK[0] + FOOT * Math.cos(up) * Math.sin(a), TACK[1] + FOOT * Math.sin(up), TACK[2] + FOOT * Math.cos(up) * Math.cos(a)];
  RISE.push([deg, FOOT * Math.sin(up)]);
  LUFF.push([deg, bow(TACK, HEAD, Math.cos(a + LUFF_OUT), -Math.sin(a + LUFF_OUT), SPI.luff)]);
  BACK.push([deg, bow(clew, [HEAD[0] + TIP * Math.sin(a), HEAD[1], HEAD[2] + TIP * Math.cos(a)], Math.cos(a - LEECH_OUT), -Math.sin(a - LEECH_OUT), SPI.leech)]);
}

// Creux d'une parabole (part de la corde) selon toile ÷ corde.
const DEPTH = Array.from({ length: 41 }, (_, i) => {
  const k = 4 * (i / 40) * 0.6;
  return [k ? Math.sqrt(1 + k * k) / 2 + Math.asinh(k) / (2 * k) : 1, k / 4];
});

const head = [0, 0, 0];
const foot = [0, 0, 0];
const full = { deg: 0, rise: 0, luffBow: 0, leechBow: 0, reachOut: 0, wind: 0, open: 1, lee: 1, hoist: 1 }; // voile pleine, à l'angle essayé
const row = { wx: 0, wz: 0, plan: 1, deep: 0, round: 0 };
const start = [0, 0, 0]; // guindant et chute de la voile pleine, sur la rangée en cours
const stop = [0, 0, 0];
const corner = [0, 0, 0];
const spot = [0, 0, 0];
const spot2 = [0, 0, 0];
const luff0 = [0, 0, 0];
const fold = [0, 0, 0];

function turnTo(deg) {
  full.deg = deg;
  full.rise = table(RISE, deg);
  full.luffBow = table(LUFF, deg) * full.open;
  full.leechBow = table(BACK, deg) * full.open;
  full.reachOut = Math.sqrt(FOOT ** 2 - full.rise ** 2); // corde de la bordure, vue de dessus
}

/** Rangée à la hauteur `h` de la voile pleine : guindant et chute à leur longueur, puis le creux que laisse la largeur de toile entre les deux. */
function fullRow(h) {
  const { rise, luffBow, leechBow, reachOut, wind, lee, hoist } = full;
  const angle = full.deg * DEG;
  const [ax, az] = [lee * Math.sin(angle), Math.cos(angle)];
  const bulge = 4 * h * (1 - h);
  start[0] = lerp(foot[0], head[0], h) + bulge * luffBow * lee * Math.cos(angle + LUFF_OUT);
  start[2] = lerp(foot[2], head[2], h) - bulge * luffBow * Math.sin(angle + LUFF_OUT);
  stop[0] = lerp(foot[0] + ax * reachOut, head[0] + ax * TIP, h) + bulge * leechBow * lee * Math.cos(angle - LEECH_OUT);
  stop[1] = lerp(foot[1] + rise * hoist, head[1], h);
  stop[2] = lerp(foot[2] + az * reachOut, head[2] + az * TIP, h) - bulge * leechBow * Math.sin(angle - LEECH_OUT);
  start[1] = lerp(foot[1], head[1], h);
  row.wx = stop[0] - start[0];
  row.wz = stop[2] - start[2];
  row.plan = Math.hypot(row.wx, row.wz) || 1;
  const span = Math.hypot(row.plan, stop[1] - start[1]);
  row.round = ROUND * (1 - h) ** 4;
  row.deep = Math.sqrt(Math.max(0, (table(DEPTH, girthAt(h) / span) * span) ** 2 - row.round ** 2)) * wind; // le rond prend sa part de la toile
}

// Appui sur la grand-voile, dans le dessin seulement : la physique ne connaît que la longueur d'écoute.
const GAP = 0.12; // entre les deux toiles (estimé)
const LEAN = 3; // derniers degrés où le spi ralentit en s'appuyant (estimé)
const BELOW = 0.2; // sous la bordure, la bôme et son rayon
/** Plus petit écart (m) entre la voile pleine, à l'angle `deg`, et la face sous le vent de la grand-voile dessinée ; négatif si elles se coupent. */
function clearOf(main, deg) {
  turnTo(deg);
  let least = Infinity;
  for (let i = 0; i <= 26; i += 2) {
    fullRow(i / 30);
    for (let j = 2; j <= 10; j++) {
      const s = j / 10;
      const hollow = 4 * s * (1 - s);
      const x = start[0] + row.wx * s + (full.lee * row.wz * row.deep * hollow) / row.plan;
      const y = lerp(start[1], stop[1], s) - row.round * hollow;
      const z = start[2] + row.wz * s - (full.lee * row.wx * row.deep * hollow) / row.plan;
      cut(main, y);
      const [[x0, z0], [x1, z1]] = [section[0], section[JIB - 1]];
      const chord = Math.hypot(x1 - x0, z1 - z0);
      const [dx, dz] = [(x1 - x0) / chord, (z1 - z0) / chord];
      const u = (x - x0) * dx + (z - z0) * dz;
      const v = full.lee * ((x - x0) * dz - (z - z0) * dx); // vers l'avant et sous le vent
      const at = clamp(u / chord, 0, 1) * (JIB - 1);
      const q = Math.min(JIB - 2, Math.floor(at));
      const face = (k) => full.lee * ((section[k][0] - x0) * dz - (section[k][1] - z0) * dx);
      // Au-delà de la chute, devant le mât ou sous la bôme, la grand-voile ne gêne plus : l'écart y grandit sans saut.
      const away = Math.max(0, -u, u - chord) + 2 * Math.max(0, main[3 * (JIB - 1) + 1] - BELOW - y);
      least = Math.min(least, v - lerp(face(q), face(q + 1), at - q) - GAP + away);
    }
  }
  return least;
}

/** Angle dessiné pour l'angle `deg` que donnerait l'écoute seule : le même loin de la grand-voile, puis de plus en plus retenu. @returns [angle, degrés demandés au-delà du contact] */
function against(main, deg) {
  let low = deg - LEAN;
  if (clearOf(main, low) >= 0) return [deg, 0];
  let high = low;
  do { low = high; high += 3; } while (high < 85 && clearOf(main, high) < 0);
  for (let i = 0; i < 9; i++) {
    const mid = (low + high) / 2;
    if (clearOf(main, mid) < 0) low = mid; else high = mid;
  }
  const touch = high + LEAN;
  return deg >= touch ? [deg, 0] : [touch - LEAN * (1 - Math.exp((deg - touch) / LEAN)), Math.max(0, high - deg)];
}
/** Degrés d'écoute bordée au-delà du contact avec la grand-voile, au dernier dessin. */
export let pressed = 0;

/** Remplit `p` (x, y, z par point). @param jib points du foc dessiné, s'il faut s'en écarter @param main ceux de la grand-voile, où le spi trop bordé s'appuie. @returns place du point d'écoute */
export function shapeSpi(b, time, p, jib = null, main = null) {
  const { spi } = b;
  const lee = -spi.set; // le point d'écoute reste du bord où le spi est réglé
  // L'amure sort la première par la trappe et passe sous le foc ; la têtière suit, puis monte.
  const drawn = spi.tack * (ARC[OUT] + LINE);
  const end = headAt(spi);
  along(end, lee, head);
  // Toile encore au sac, ou déjà ramenée : elle est sur le trajet. `free` : tout est dehors ; `fly` : le spi vole, tenu par ses trois coins.
  const free = smoothstep(0.45, 0.7, spi.hoist) * (1 - smoothstep(0.55, 1, spi.gather));
  const fly = smoothstep(0.7, 1, spi.hoist) * (1 - smoothstep(0, 0.55, spi.gather));
  // Le trajet est plus long par-dessus le balcon : la toile le parcourt d'un pas plus égal, pour ne pas aller plus vite qu'avant au milieu de la course.
  const even = (u) => lerp(clamp(u, 0, 1), smoothstep(0, 1, u), 0.25);
  const gone = even((spi.hoist - 0.45) / 0.25) * (1 - even((spi.gather - 0.55) / 0.45)); // part du chemin parcourue
  const [A_, F_] = [ARC[OUT], ARC[OUT] + LINE]; const run = (A_ + F_ - Math.sqrt((A_ + F_) ** 2 - 4 * A_ * F_ * gone)) / (2 * A_);
  const heap = smoothstep(0, LANDED, spi.hoist) * (1 - free) * lerp(0.35, lerp(1, 0.5, spi.hoist), spi.gather); // le tas grossit avec la bordure, puis avec la toile qui descend, et se vide dans la trappe

  const swell = smoothstep(0, 0.85, spi.on * spi.fill);
  const loose = 1 - swell;
  const wind = clamp((Math.sin(b.awa) * spi.set) / 0.3, -1, 1); // à contre, le creux s'inverse sans saut
  const limp = 0.3 * smoothstep(0, 0.2, spi.on); // largeur d'une toile vide
  const open = lerp(0.4, 1, Math.abs(wind));
  foot[0] = lerp(lee * FREE[0], TACK[0], spi.tack);
  foot[1] = lerp(FREE[1], TACK[1], spi.tack);
  foot[2] = lerp(FREE[2], TACK[2], spi.tack);
  Object.assign(full, { wind, open, lee, hoist: spi.hoist });
  let deg = clamp(12 + (spi.sheet - 3.5) * 13, 8, 85);
  pressed = 0;
  // Bôme du même bord que le spi seulement ; près de l'axe, elle ne le gêne pas : l'appui naît et disparaît sans saut.
  const same = smoothstep(0, 10 * DEG, lee * b.boom);
  if (main && fly > 0 && same > 0) {
    const [held, past] = against(main, deg);
    deg = lerp(deg, held, same);
    pressed = past * same;
  }
  turnTo(deg);
  const angle = deg * DEG;
  // Point d'amure sur le trajet, puis de la sortie du foc au bout-dehors.
  const reach = clamp((drawn - ARC[OUT]) / LINE, 0, 1);
  along(Math.min(end, ARC[OUT]), lee, corner);
  for (let k = 0; k < 3; k++) corner[k] = lerp(corner[k], TACK[k], reach);

  // Empannage : la toile vide se replie devant l'étai, où elle est la même pour les deux bords.
  const near = spi.near * fly;
  const { ahead, across } = passing(near);
  const guard = 1 - smoothstep(0.85, 1, near); // appui sur l'étai : il dépend du bord, il s'efface donc avant le changement

  let n = 0;
  for (let i = 0; i <= ROWS; i++) {
    const h = i / ROWS;
    for (let k = 0; k < 3; k++) luff0[k] = lerp(foot[k], head[k], h);
    const cloth = girthAt(h);
    const a = angle;
    const [ax, az] = [lee * Math.sin(a), Math.cos(a)]; // du guindant vers la chute
    const [ox, oz] = [lee * Math.cos(a), -Math.sin(a)]; // vers l'extérieur du creux
    const chord = CHORD * cloth * limp;
    const belly = 4 * h * (1 - h) * 0.35 * open;
    fullRow(h);
    const { wx, wz, plan, deep, round } = row;

    const led = 1 - smoothstep(0, 0.4, spi.hoist); // l'amure sort : toute la toile la suit en boudin ; elle le quitte peu à peu quand la drisse commence à monter
    const lip = Math.min(end, ARC[1]); // en boudin, la toile part du bord de la trappe : aucune maille ne coupe le coin du pont
    const place = Math.min(end, Math.max(lerp(ARC[i], Math.max(ARC[i], lip), led), run * ARC[OUT]));
    along(place, lee, spot);
    const up = Math.max(0, place - ARC[OUT]);
    const left = end - place; // toile entre ce point et la têtière
    const luff = i === OUT ? 1 : i < OUT ? Math.max(run, led) : Math.max(led, left <= 0 ? 0 : 1 - up / (end - ARC[OUT]));
    const low = 1 - smoothstep(0, 2.6, up);
    const girth = i < OUT ? 0 : lerp(0.07, 0.95, smoothstep(0, 2.2, up)) * smoothstep(0, 4.5, left); // demi-largeur de la toile qui pend : large en bas, en pointe à la têtière
    const front = Math.max(place, Math.min(drawn, ARC[OUT] + LINE)); // jusqu'où l'amure a tiré la toile, le long du trajet
    for (let j = 0; j <= COLS; j++) {
      const s = j / COLS;
      const folds = loose * (0.16 * Math.sin(s * 21 + h * 4) + 0.3 * s * Math.sin(time * 8 - s * 5 + h * 6)) * Math.sin(Math.PI * Math.min(1, h + 0.12)) * smoothstep(0, 0.2, spi.on);
      const hollow = 4 * s * (1 - s);
      const out = belly + hollow * CAMBER * chord * 0.25 * wind;
      // La toile qui vole.
      const fx = lerp(lerp(foot[0], head[0], h) + ax * s * chord + ox * out, start[0] + wx * s + (lee * wz * deep * hollow) / plan, swell) + ox * folds;
      const fy = lerp(lerp(foot[1] + CLEW_UP * s * spi.hoist, head[1], h), lerp(start[1], stop[1], s) - round * hollow, swell);
      const fz = lerp(lerp(foot[2], head[2], h) + az * s * chord + oz * out, start[2] + wz * s - (lee * wx * deep * hollow) / plan, swell) + oz * folds;
      // La toile qui pend, en plis qui descendent avec la têtière ; vers l'amure, elle s'étale entre bout-dehors, têtière et trappe.
      const away = luff * (1 - s) * reach;
      let px; let py; let pz;
      const far = unweigh(lerp(weigh(place), weigh(front), luff * (1 - s))); // rangées du pont et bande d'amure : la toile suit le trajet, par-dessus le balcon, jusqu'au bout-dehors
      if (place <= ARC[OUT]) [px, py, pz] = onward(far, lee, spot2);
      else {
        px = spot[0] + (corner[0] - lee * PATH[OUT][0]) * away;
        py = spot[1] + (corner[1] - PATH[OUT][1]) * away;
        pz = spot[2] + (corner[2] - PATH[OUT][2]) * away;
      }
      if (i < OUT) { // sur le pont : un tas bosselé, posé
        const lump = 0.6 + 0.26 * Math.sin(s * 9 + i * 2.3 + end * 1.6) + 0.18 * Math.sin(s * 17 - i * 1.7 - end * 2.3);
        const [wide, tall] = heapAt(Math.min(far, ARC[OUT]));
        const flat = lerp(Math.min(0.07, wide), wide, heap) * smoothstep(0, 0.3, left + reach) * (1 - clamp((far - ARC[OUT]) / LINE, 0, 1)); // en pointe au bout-dehors
        px += lee * flat * (2 * s - 1);
        py += heap * tall * Math.sqrt(Math.sin(Math.PI * s)) * lump - heap * 0.03 * (2 * s - 1) ** 2;
        pz += heap * 0.05 * Math.sin(s * 11 + i * 1.9 + end) * Math.min(1, tall * 8);
      } else {
        const wave = 0.5 + 0.3 * Math.sin(s * 15 + left * 1.1) + 0.2 * Math.sin(s * 8 - left * 1.9 + time * 3);
        px += lee * girth * lerp(2 * s - 1, 2 * s, smoothstep(0, 0.5, up)) * (1 + 0.12 * Math.sin(left * 2.1 + time * 2));
        py += girth * 0.75 * s * low; // le bas remonte vers le large : il est tenu par le pied, hors de l'eau
        pz -= girth * (0.42 * wave + 0.5 * Math.sin(Math.PI * s) * smoothstep(0, 3, left)) * smoothstep(0.2, 1.8, up);
      }
      p[n] = lerp(px, fx, fly);
      p[n + 1] = lerp(py, fy, fly);
      p[n + 2] = lerp(pz, fz, fly);
      if (jib && near === 0) { // en plein passage, l'écart se prend une seule fois, sur la toile repliée
        if (i >= OUT && far >= ARC[OUT]) clear(p, n, jib, lee);
        else if (far < ARC[OUT]) under(p, n, jib, 1 - smoothstep(ARC[CLIMB], ARC[CLIMB + 1], far));
      }
      if (near > 0) {
        foldedAt(h, s, cloth, luff0, time, fold);
        p[n] = lerp(p[n], fold[0], across);
        p[n + 1] = lerp(p[n + 1], fold[1], ahead);
        p[n + 2] = lerp(p[n + 2], fold[2], ahead);
        if (jib && guard > 0) {
          const [x, z] = [p[n], p[n + 2]];
          clear(p, n, jib, lee);
          p[n] = lerp(x, p[n], guard);
          p[n + 2] = lerp(z, p[n + 2], guard);
        }
      }
      n += 3;
    }
  }
  const c = 3 * COLS;
  return [p[c], p[c + 1], p[c + 2]];
}

/** Foc encore déroulé : son côté sous le vent, vu de dessus, de `from` vers l'étai ; l'autre écoute passe au large. */
function leeOf(jib, lee, from) {
  const out = [];
  for (let q = JIB - 1; q > 0; q--) {
    let [x, z] = [0, 0];
    for (let a = 3 * q; a < jib.length && jib[a + 1] < 3.2; a += 3 * JIB) if (lee * jib[a] > x) [x, z] = [lee * jib[a], jib[a + 2]];
    if (x > 0 && z < from[2]) out.push([-x - 0.1, z, 0]);
  }
  return out;
}

const ROLL = stayAt(1.6) + 0.05;
/** Foc roulé : l'écoute au vent, tendue du point d'écoute à l'avant de l'étai, s'en écarte peu à peu quand elle s'en approche ; plus rien pendant le passage du spi. */
function besideRoll(from, near) {
  const [, tip, high] = AROUND[0];
  const t = (ROLL - from[2]) / (tip - from[2]);
  const x = Math.abs(from[0]) * (1 - t);
  const push = 0.07 * (1 - smoothstep(0.055, 0.085, x)) * (1 - smoothstep(0, 0.2, near));
  return push > 0 ? [[-x - push, ROLL, lerp(from[1], high, t)]] : [];
}
const RAIL_END = V.pulpit.end[1]; // bout arrière du balcon avant, où commence la filière
const POST = V.stanchions[0];
const OVER = 0.03; // de l'axe du tube à celui de l'écoute qui passe dessus ou le longe : leurs rayons (12,5 et 5 mm) et un centimètre pour son mou
/** Dessus du balcon avant, puis de la filière jusqu'au premier chandelier. */
const railTop = (z) => (z <= RAIL_END ? sheer(z) : lerp(sheer(RAIL_END), sheer(POST), (z - RAIL_END) / (POST - RAIL_END))) + V.railHeight;
/**
 * Écoute au repos, sous le vent de l'étai : là où elle franchit le balcon avant, elle passe sur le tube ; en dedans, elle ne redescend pas plus bas.
 * Ailleurs le trajet est inchangé, et il l'est partout si elle passait déjà assez haut. @param slack son mou, flèche (m) d'un brin de 4 m ou plus
 */
function overRail(path, lee, slack) {
  const within = (p) => p[2] < POST && lee * p[0] < fenceAt(p[2]) + OVER; // en dedans, ou contre le tube
  const lift = (p) => [p[0], Math.max(p[1], railTop(p[2]) + OVER), p[2]];
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    if (lee * p[0] <= 0 && lee * q[0] <= 0) return [...out, ...path.slice(i)]; // passé l'étai : l'autre bord a déjà ses hauteurs
    const inside = within(q);
    if (within(p) !== inside) { // elle franchit la clôture sur ce brin
      let [low, high] = [0, 1];
      for (let k = 0; k < 20; k++) { const t = (low + high) / 2; if (within(p.map((x, c) => lerp(x, q[c], t))) === inside) high = t; else low = t; }
      const at = p.map((x, c) => lerp(x, q[c], high));
      at[1] -= slack * clamp(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 4, 0, 1) * 4 * high * (1 - high); // où son mou l'aurait menée, voir `hang`
      if (at[1] < railTop(at[2]) + OVER) out.push(lift(at)); // assez haute, elle garde son brin entier et son mou
    }
    out.push(inside ? lift(q) : q);
  }
  return out;
}
/** Écoute qui ne travaille pas, sur l'autre bord : du même point, devant l'étai, entre lui et le guindant, puis à l'extérieur du balcon et des haubans. */
export function lazyPath(b, clew, jib = null) {
  const lee = -b.spi.set;
  const start = [];
  if (b.spi.gather > 0.55 || b.spi.hoist < 0.7) { // toile encore sous le foc : l'écoute en sort avec elle
    const from = Math.min(headAt(b.spi), ARC[OUT]);
    start.push(along(from, lee, [0, 0, 0]));
    for (let i = 1; i <= OUT; i++) if (ARC[i] > from) start.push([lee * PATH[i][0], PATH[i][1], PATH[i][2]]);
  } else start.push(clew);
  const from = start.at(-1);
  const path = roundPath(from, -lee, jib && b.spi.furl < 1 ? leeOf(jib, lee, from) : besideRoll(from, b.spi.near));
  return underBoom([...start.slice(0, -1), ...(start.length === 1 ? overRail(overPulpit(path), lee, slacks(b.spi)[1]) : path)], b.boom);
}

// Clôture d'un bord vue de dessus, du balcon avant au chandelier du milieu : [demi-largeur où s'appuie une écoute, z]. Plus en arrière, la filière est droite
// jusqu'à la poulie, qui est en dehors : rien n'y retient l'écoute.
const BEAR = 0.02; // de l'axe du tube ou du câble à celui de l'écoute appuyée : leurs rayons (12,5 et 5 mm) et la flèche du balcon entre deux points
const HOLDS = [...Array.from({ length: 49 }, (_, i) => -3.9 + 0.1 * i), ...V.stanchions.filter((z) => z < 0.9)].sort((a, b) => a - b).map((z) => [fenceAt(z) + BEAR, z]);
/**
 * Dernier brin de l'écoute, tendu jusqu'au renvoi `last` : droit s'il passe au large de la clôture ; s'il la couperait, il s'y appuie par l'extérieur, comme un fil tendu.
 * @returns les points d'appui [x, y, z], aucun le plus souvent. Ils naissent sur le brin droit : le trajet ne saute pas.
 */
function bearing(from, last, lee, more = []) {
  if (from[2] >= last[2]) return [];
  const chain = [[lee * from[0], from[2]]];
  for (const v of [...(more.length ? [...HOLDS, ...more].sort((p, q) => p[1] - q[1]) : HOLDS), [lee * last[0], last[2]]]) {
    if (v[1] <= from[2] || v[1] > last[2]) continue;
    while (chain.length > 1) {
      const [p, q] = [chain.at(-2), chain.at(-1)];
      if ((q[1] - p[1]) * (v[0] - q[0]) - (q[0] - p[0]) * (v[1] - q[1]) < -1e-9) break; // elle tourne autour de ce point : il la tient
      chain.pop();
    }
    chain.push(v);
  }
  const far = [0];
  for (let i = 1; i < chain.length; i++) far.push(far[i - 1] + Math.hypot(chain[i][0] - chain[i - 1][0], chain[i][1] - chain[i - 1][1]));
  return chain.slice(1, -1).map(([x, z], i) => [lee * x, lerp(from[1], last[1], far[i + 1] / far.at(-1)), z]);
}

/** Mou de l'écoute qui travaille, puis de l'autre : égaux quand le point d'écoute est à l'étai, où elles échangent leurs rôles. */
export const slacks = ({ near }) => [0.16 * near * near, 0.16 + 0.14 * (1 - near)];

const ALONG = 0.1; // de la toile du foc à l'écoute qui la longe, comme pour l'autre écoute
/**
 * Foc dessiné, vu de dessus : ses points sous le vent à la hauteur où passe l'écoute tendue de `from` à `last`, et sa bordure.
 * L'écoute de spi est gréée en dehors du foc et de son écoute : foc sorti, elle contourne son point d'écoute, à toute hauteur.
 */
function clothAt(jib, lee, from, last) {
  const out = [];
  if (last[2] <= from[2]) return out;
  const k = (last[1] - from[1]) / (last[2] - from[2]);
  for (let q = 1; q < JIB; q++) {
    out.push([lee * jib[3 * q] + ALONG, jib[3 * q + 2]]);
    for (let a = 3 * q; a + 3 * JIB < jib.length; a += 3 * JIB) {
      const b = a + 3 * JIB;
      const t = (from[1] + k * (jib[a + 2] - from[2]) - jib[a + 1]) / (jib[b + 1] - jib[a + 1] - k * (jib[b + 2] - jib[a + 2]));
      if (t >= 0 && t < 1) out.push([lee * lerp(jib[a], jib[b], t) + ALONG, lerp(jib[a + 2], jib[b + 2], t)]);
    }
  }
  return out;
}
/** Écoute : du point d'écoute au renvoi, en passant sous le foc avec la toile puis au large de son point d'écoute. */
export function sheetPath(b, clew, jib = null) {
  const { spi } = b;
  const lee = -spi.set;
  const end = headAt(spi);
  const inside = spi.gather > 0.55 || spi.hoist < 0.7;
  if (!inside && spi.furl === 1) return underBoom(roundPath(clew, lee), b.boom); // spi établi ou en train de changer de bord : elle ne contourne que l'étai et les haubans
  const last = [lee * LEAD[0], LEAD[1], LEAD[2]];
  if (inside) {
    const points = [];
    const from = Math.min(end, ARC[OUT]);
    points.push(along(from, lee, [0, 0, 0]));
    for (let i = 1; i <= OUT; i++) if (ARC[i] > from) points.push([lee * PATH[i][0], PATH[i][1], PATH[i][2]]);
    return underBoom([...points, ...bearing(points.at(-1), last, lee, jib ? clothAt(jib, lee, points.at(-1), last) : []), last], b.boom);
  }
  const points = [clew];
  return underBoom([...points, ...bearing(clew, last, lee, jib ? clothAt(jib, lee, clew, last) : []), last], b.boom);
}

export class SpiView {
  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    const index = [];
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
      const a = i * (COLS + 1) + j;
      const c = a + COLS + 1;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ROWS + 1) * (COLS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const paint = spiPaint(girthAt, (SPI.luff + SPI.leech) / 2);
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((ROWS + 1) * (COLS + 1) * 2), 2));
    layFlat(g.attributes.uv, COLS, girthAt, paint, [0, 0], true);
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5.5, -2), 12);
    this.cloth = new THREE.Mesh(g, clothMaterial('#c9452c', 0.7, THROUGH.spi, paint));
    this.cloth.castShadow = true;
    const dark = new THREE.MeshStandardMaterial({ color: '#23282e', roughness: 0.5 });
    // Bout-dehors : prolonge le tube dessiné rentré jusqu'au point d'amure.
    const from = new THREE.Vector3(...V.sprit.tip);
    this.reach = new THREE.Vector3(TACK[0], 0.8, TACK[2] - 0.05).sub(from);
    this.sprit = new THREE.Mesh(new THREE.CylinderGeometry(V.sprit.radius, V.sprit.radius, 1, 12).translate(0, 0.5, 0), dark);
    this.sprit.position.copy(from);
    this.sprit.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.reach.clone().normalize());
    const strand = new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0);
    this.rope = new THREE.InstancedMesh(strand, dark, 2 * (STRANDS + OUT)); // les deux écoutes, en un seul appel de rendu
    this.rope.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rope.frustumCulled = false;
    for (const m of [this.cloth, this.sprit, this.rope]) m.renderOrder = -2;
    this.group.add(this.cloth, this.sprit, this.rope);
    this.way = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.size = new THREE.Vector3(1, 1, 1);
    this.matrix = new THREE.Matrix4();
    this.up = new THREE.Vector3(0, 1, 0);
  }

  /** @param jib, main points des voiles dessinées au même instant */
  update(b, time, jib, main = null) {
    this.pressed = 0;
    this.group.visible = b.sprit > 0 || b.spi !== null;
    if (!this.group.visible) return;
    this.sprit.scale.y = this.reach.length() * Math.max(0.001, b.sprit); // place réelle du bout-dehors
    this.cloth.visible = b.spi !== null && b.spi.tack + b.spi.hoist > 0;
    this.rope.visible = this.cloth.visible;
    if (!this.cloth.visible) return;
    const { geometry } = this.cloth;
    const clew = shapeSpi(b, time, geometry.attributes.position.array, jib, main);
    this.pressed = pressed; // lu par l'affichage
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    const [taut, idle] = slacks(b.spi);
    this.rope.count = 0;
    this.lay(hang(sheetPath(b, clew, jib), taut));
    this.lay(hang(lazyPath(b, clew, jib), idle));
    this.rope.instanceMatrix.needsUpdate = true;
  }

  /** Pose les brins d'une écoute. */
  lay(points) {
    for (let i = 1; i < points.length; i++) {
      this.way.fromArray(points[i]).sub(this.at.fromArray(points[i - 1]));
      this.size.y = Math.max(0.001, this.way.length());
      this.matrix.compose(this.at, this.turn.setFromUnitVectors(this.up, this.way.normalize()), this.size);
      this.rope.setMatrixAt(this.rope.count++, this.matrix);
    }
  }
}
