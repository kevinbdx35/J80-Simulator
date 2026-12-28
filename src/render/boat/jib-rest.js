// Foc contre le bateau : sa toile bute sur le balcon et la filière, puis se penche peu à peu par-dessus ; sa bordure passe sur le roof. Dessin seulement, la physique l'ignore.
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
/** Pose les rangées du foc, du guindant à la chute, `count` points chacune. */
export function restJib(p, count) {
  if (raw.length !== p.length) raw = new Float32Array(p.length);
  raw.set(p);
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
  // Le bas de la voile : sur le roof quand il passe au-dessus, sinon au ras du pont.
  for (let a = 0; a < p.length; a += 3) if (p[a + 1] < 1.4) p[a + 1] = Math.max(p[a + 1], roofAt(p[a], p[a + 2]) + OVER, sheer(p[a + 2]) + 0.035 + OVER);
}
