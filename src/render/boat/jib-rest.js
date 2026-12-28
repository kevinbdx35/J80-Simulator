// Foc contre le bateau. Bordé, sa toile reste en dedans du balcon et de la filière et sa bordure passe sur le roof. Choqué, il tourne d'un bloc autour de l'étai :
// le point d'écoute sort et monte, et le bas de la toile passe par-dessus le tube. Dessin seulement, la physique l'ignore.
import { lerp } from '../../sim/util.js';
import { railing, roofAt, sheer } from './model.js';

const GAP = 0.04; // du milieu du tube à la toile
const FREE = 0.3; // au-dessus du tube, hauteur où la toile reste droite : une rangée du maillage, pour ne pas couper le tube entre deux points
const LEAN = 0.62; // pente à laquelle elle se penche ensuite : plus forte, elle étirerait la chute. Estimée
const OVER = 0.02; // sur le roof et le pont
const LIFT = 0.3; // au plus, montée du point d'écoute quand la toile retenue tire la chute (m)

const STEP = 0.02;
// Clôture d'un bord, du nez du balcon vers l'arrière : [demi-largeur, hauteur] tous les 2 cm. Les deux bords sont symétriques.
const { pulpit, cable, legs, posts } = railing(1);
const line = [...pulpit.getPoints(80).reverse(), ...cable.slice(1)];
const START = line[0].z;
const FENCE = [];
for (let z = START, i = 1; z < 1; z += STEP) {
  while (i < line.length - 1 && line[i].z < z) i++;
  const [a, b] = [line[i - 1], line[i]];
  const t = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z || 1)));
  FENCE.push([lerp(a.x, b.x, t), lerp(a.y, b.y, t)]);
}

const TUBES = [...legs, ...posts.slice(0, 2)]; // pieds du balcon et chandeliers : la toile passe en dedans

/** Demi-largeur du balcon et de la filière à la place `z`. */
export const fenceAt = (z) => FENCE[Math.round(Math.min(FENCE.length - 1, Math.max(0, (z - START) / STEP)))][0];

/** Demi-largeur permise à la toile, à la hauteur `y`. */
function limit(y, z) {
  const u = Math.min(FENCE.length - 1.001, Math.max(0, (z - START) / STEP));
  const i = Math.floor(u);
  const [a, b] = [FENCE[i], FENCE[i + 1]];
  const above = Math.max(0, y - lerp(a[1], b[1], u - i) - FREE);
  let wide = lerp(a[0], b[0], u - i) - GAP;
  for (const [foot, top] of TUBES) {
    const t = Math.min(1, Math.max(0, (y - foot.y) / (top.y - foot.y)));
    wide = Math.min(wide, lerp(foot.x, top.x, t) - GAP - 0.03 + 0.6 * Math.abs(z - lerp(foot.z, top.z, t)));
  }
  return Math.max(0.01, wide) + (LEAN * above * above) / (above + 0.5);
}

const leech = (p, count) => {
  let long = 0;
  for (let a = 3 * (count - 1); a + 3 * count < p.length; a += 3 * count) long += Math.hypot(p[a] - p[a + 3 * count], p[a + 1] - p[a + 3 * count + 1], p[a + 2] - p[a + 3 * count + 2]);
  return long;
};

/** Une rangée arrêtée par la clôture la longe vers l'arrière en gardant sa longueur : rien ne saute au contact. */
function hold(raw, p, count) {
  for (let n = 0; n < p.length; n += 3 * count) {
    for (let k = 0; k < 3; k++) p[n + k] = raw[n + k];
    for (let a = n + 3; a < n + 3 * count; a += 3) {
      const [dx, dz] = [raw[a] - raw[a - 3], raw[a + 2] - raw[a - 1]];
      const [px, pz] = [p[a - 3], p[a - 1]];
      const y = raw[a + 1];
      let [x, z] = [px + dx, pz + dz];
      if (Math.abs(x) > limit(y, z)) {
        const s = Math.sign(x);
        const long = dx * dx + dz * dz;
        for (let k = 0; k < 12; k++) z = (z + pz + Math.sqrt(Math.max(0, long - (s * limit(y, z) - px) ** 2))) / 2;
        x = s * limit(y, z);
      }
      p[a] = x;
      p[a + 1] = y;
      p[a + 2] = z;
    }
  }
}

let raw = new Float32Array(0);
let free = new Float32Array(0);
const rest = new Float32Array(64); // écart à la clôture des rangées du bas, foc au près
/** Pose les rangées du foc, du guindant à la chute, `count` points chacune. @param loose 0 : toile retenue en dedans de la clôture, 1 : toile libre */
export function restJib(p, count, loose = 0) {
  if (raw.length !== p.length) [raw, free] = [new Float32Array(p.length), new Float32Array(p.length)];
  raw.set(p);
  free.set(p);
  hold(raw, p, count);
  // La toile ne s'allonge pas : retenue en bas et ouverte en haut, elle soulève le point d'écoute.
  const up = Math.min(LIFT, Math.max(0, leech(p, count) - leech(raw, count)));
  if (up > 1e-6) {
    const rows = p.length / (3 * count) - 1;
    for (let a = 0; a < p.length; a += 3) {
      const n = a / 3;
      raw[a + 1] += up * ((n % count) / (count - 1)) * (1 - Math.floor(n / count) / rows) ** 2;
    }
    hold(raw, p, count);
  }
  // Écart du bas de la toile à la clôture, au près ; remontée à la hauteur du tube, elle suivrait la rangée du dessus.
  for (let a = 0; a < 3 * OVERS * count; a += 3) {
    const u = a + 3 * count;
    const f = Math.min(TIGHT, Math.max(0, tubeAt(p[a + 2]) + CLEAR + APART * Math.floor(a / (3 * count)) - p[a + 1]) / Math.max(1e-4, p[u + 1] - p[a + 1]));
    rest[a / 3] = Math.max(beyond(p[a], p[a + 2]), beyond(lerp(p[a], p[u], f), lerp(p[a + 2], p[u + 2], f)));
  }
  if (loose > 0) for (let a = 0; a < p.length; a++) p[a] = lerp(p[a], free[a], loose);
  floor(p);
}

/** Le bas de la voile : sur le roof quand il passe au-dessus, sinon au ras du pont. */
function floor(p) {
  for (let a = 0; a < p.length; a += 3) if (p[a + 1] < 1.4) p[a + 1] = Math.max(p[a + 1], roofAt(p[a], p[a + 2]) + OVER, sheer(p[a + 2]) + 0.035 + OVER);
}

const CLEAR = 0.04; // de l'axe du tube au bas de la toile qui passe dessus : le rayon du tube (12,5 mm) et la flèche d'une maille
const APART = 0.05; // entre deux rangées ramassées sur le tube
const TIGHT = 0.95; // au plus, part d'une maille qui se ramasse
const WIDE = 0.1; // de part et d'autre du passage, part de la rangée tenue à la hauteur du tube : une maille
const EASE = 0.5; // pente à laquelle la toile redescend une fois dehors (m par m). Estimée
const CLOSE = 0.03; // dehors, à moins de cette distance du tube, la toile reste à sa hauteur (m)
const AWAY = 0.25; // puis elle peut redescendre, peu à peu sur cette distance
const REACH = 0.2; // la toile commence à monter à cette distance du tube, au plus (m)
const OUT = 0.45; // point d'écoute sorti d'autant : la toile est redescendue derrière le passage (m)
const TAPER = 5; // rangées sur lesquelles le premier point de la bordure, posé sur le tube, retrouve sa place
const OVERS = 3; // rangées du bas qui peuvent rencontrer le tube ; les autres partent de plus haut que lui

const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const fence = (z, c) => {
  const u = Math.min(FENCE.length - 1.001, Math.max(0, (z - START) / STEP));
  const i = Math.floor(u);
  return lerp(FENCE[i][c], FENCE[i + 1][c], u - i);
};
const beyond = (x, z) => Math.abs(x) - fence(z, 0);
const tubeAt = (z) => fence(z, 1);

/**
 * Tourne chaque rangée autour de l'étai, de l'angle que l'écoute a rendu depuis le près : la toile garde ses longueurs, le point d'écoute sort et monte.
 * @param turn hauteur 0 à 1 → angle vers tribord (rad) @param from un point de l'étai @param axis sa direction, unitaire
 */
export function swingJib(p, count, turn, from, axis) {
  const rows = p.length / (3 * count) - 1;
  const [ax, ay, az] = axis;
  for (let i = 0; i <= rows; i++) {
    const a = turn(i / rows);
    if (a === 0) continue;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let n = 3 * i * count; n < 3 * (i + 1) * count; n += 3) {
      const [x, y, z] = [p[n] - from[0], p[n + 1] - from[1], p[n + 2] - from[2]];
      const d = (ax * x + ay * y + az * z) * (1 - c);
      p[n] = from[0] + x * c + (ay * z - az * y) * s + ax * d;
      p[n + 1] = from[1] + y * c + (az * x - ax * z) * s + ay * d;
      p[n + 2] = from[2] + z * c + (ax * y - ay * x) * s + az * d;
    }
  }
}

const row = new Float32Array(64);
const gap = new Float32Array(16);
const spots = new Float32Array(256); // [place sur la rangée, part de la montée] des endroits où une rangée passe le tube ou s'en approche
const counts = new Int32Array(OVERS + 1);
/**
 * Le bas de la toile qui sort franchit le tube par-dessus. Là où une rangée le croise, et une maille de part et d'autre, elle remonte à sa hauteur, le long de la toile,
 * vers la rangée du dessus ; elle y monte depuis l'étai et en redescend ensuite, dedans comme dehors. Les rangées du dessus lui font la place.
 */
export function overFence(p, count) {
  const last = count - 1;
  const at = (src, base, s, c) => {
    const a = Math.min(last - 1, Math.floor(s * last));
    return lerp(src[base + 3 * a + c], src[base + 3 * a + 3 + c], s * last - a);
  };
  const need = (src, base, i, s) => Math.max(0, tubeAt(at(src, base, s, 2)) + CLEAR + APART * i - at(src, base, s, 1));
  // Où la bordure sort, quand c'est avant son premier point : elle y pose ce point, sur le tube, et la rangée du dessus aussi.
  const tack = Math.min(1, Math.max(0, beyond(p[0], p[2]) / (beyond(p[0], p[2]) - Math.max(1e-9, beyond(p[3], p[5]))))) / last;
  // Passages de chaque rangée, de la bordure vers le haut.
  let found = 0;
  for (let i = 0; i < OVERS; i++) {
    const [n, up] = [3 * i * count, 3 * (i + 1) * count];
    for (let j = 0; j <= last; j++) {
      // Remontée, la toile suit la rangée du dessus, plus ouverte : c'est là qu'il faut regarder si elle est dehors.
      const f = Math.min(TIGHT, need(p, n, i, j / last) / Math.max(1e-4, p[up + 3 * j + 1] - p[n + 3 * j + 1]));
      const here = beyond(p[n + 3 * j], p[n + 3 * j + 2]);
      const g = gap[j] = Math.max(here, beyond(lerp(p[n + 3 * j], p[up + 3 * j], f), lerp(p[n + 3 * j + 2], p[up + 3 * j + 2], f)));
      // Au-dessus du tube ou à peine dehors, elle reste à sa hauteur : elle ne redescend que franchement sortie.
      if (j && g >= 0 && here < CLOSE + AWAY) [spots[found++], spots[found++]] = [j / last, 1 - smooth((here - CLOSE) / AWAY)];
      // En dedans, la toile monte à mesure qu'elle s'approche du tube, depuis sa place du près ou de moins loin.
      const far = Math.max(-REACH, Math.min(-0.005, rest[i * count + j]));
      if (g < 0 && g > far) [spots[found++], spots[found++]] = [j / last, 1 - g / far];
      if (j && g >= 0 !== gap[j - 1] >= 0) [spots[found++], spots[found++]] = [(j - 1 + gap[j - 1] / (gap[j - 1] - g)) / last, 1];
    }
    // Le point d'écoute vient de sortir : la toile redescend peu à peu derrière le passage.
    if (gap[last] >= 0 && gap[last] < OUT) [spots[found++], spots[found++]] = [1, 1 - smooth(gap[last] / OUT)];
    counts[i + 1] = found;
  }
  if (!found) return;
  for (let i = OVERS - 1; i >= 0; i--) {
    const [n, up] = [3 * i * count, 3 * (i + 1) * count];
    row.set(p.subarray(n, n + 3 * count));
    let long = 0;
    for (let j = 1; j <= last; j++) long += Math.hypot(row[3 * j] - row[3 * j - 3], row[3 * j + 1] - row[3 * j - 2], row[3 * j + 2] - row[3 * j - 1]);
    for (let j = 1; j <= last; j++) {
      const s = j === 1 && i < 2 ? tack : j / last;
      let lift = 0;
      for (let k = 0; k < counts[i + 1]; k += 2) { // ses passages et ceux des rangées du dessous
        const [rise, hold] = [Math.max(0, spots[k] - WIDE), Math.min(1, spots[k] + WIDE)];
        lift = Math.max(lift, spots[k + 1] * (s < rise ? (need(row, 0, i, rise) * s) / rise : s <= hold ? need(row, 0, i, s) : need(row, 0, i, hold) - (s - hold) * long * EASE));
      }
      if (lift <= 0) continue;
      const [x, y, z] = [at(row, 0, s, 0), at(row, 0, s, 1), at(row, 0, s, 2)];
      const above = j === 1 && i === 0 ? 1 / last : s; // la rangée du dessus a posé son premier point au même endroit
      const [ux, uy, uz] = [at(p, up, above, 0), at(p, up, above, 1), at(p, up, above, 2)];
      const f = uy - y > 1e-4 ? Math.min(TIGHT, lift / (uy - y)) : 0;
      p[n + 3 * j] = x + f * (ux - x);
      p[n + 3 * j + 1] = y + f * (uy - y);
      p[n + 3 * j + 2] = z + f * (uz - z);
    }
  }
  // Les rangées suivantes rapprochent peu à peu leur premier point de l'étai, pour que la maille reste droite.
  for (let i = 2; i < TAPER + 1; i++) {
    const [a, k] = [3 * i * count, lerp(tack * last, 1, (i - 1) / TAPER)];
    for (let c = 0; c < 3; c++) p[a + 3 + c] = lerp(p[a + c], p[a + 3 + c], k);
  }
  floor(p);
}
