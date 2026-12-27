// Géométrie du J/80, quillard à quille fixe lestée. Toutes les cotes viennent de dimensions.js.
// Reprise du modèle J/80 de Voiles de Quiberon, recalée sur les plans du chantier.
import * as THREE from 'three';
import { J80 } from '../../data/j80.js';
import { mastPoint, shrouds } from '../../sim/boat/rig.js';
import { lerp } from '../../sim/util.js';
import { Builder, cap, loft } from '../geometry.js';
import { ORIGIN, approximate as A, verified as V } from './dimensions.js';

const LENGTH = V.length;
const BOW = -LENGTH / 2;
const WHITE = '#eceeea';
const GRIP = '#d5dad8'; // antidérapant
const BLACK = '#171b20';
const GREY = '#59646e';
const STEEL = '#b9c2c8';
const ALU = '#d4dadd';
const KEEL = '#1d242b';
const BOOT = 0.07; // haut de l'antifouling
const FLOOR = V.cockpit.floor;
const COCKPIT = V.cockpit.front;
const M = V.mast;
const LINES = V.lines.map((l, i) => [...l, A.bilge[i]]);

function lineAt(t) {
  let i = 0;
  while (i < LINES.length - 2 && LINES[i + 1][0] < t) i++;
  const [a, b] = [LINES[i], LINES[i + 1]];
  const p = LINES[Math.max(0, i - 1)];
  const q = LINES[Math.min(LINES.length - 1, i + 2)];
  const d = b[0] - a[0];
  const u = (t - a[0]) / d;
  const f = (k) => {
    const m1 = ((b[k] - p[k]) / (b[0] - p[0])) * d;
    const m2 = ((q[k] - a[k]) / (q[0] - a[0])) * d;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m2;
  };
  return { hb: f(1), yb: f(2), yg: f(3), n: f(4) };
}

const tAt = (z) => (z - BOW) / LENGTH;
const sheer = (z) => lineAt(tAt(z)).yg;
/** Étrave élancée : le pied d'étrave est en retrait du pont. */
const zAt = (t, y) => BOW + t * LENGTH + (1 - t) ** 7 * (lineAt(t).yg - y) * 0.42;
const breadth = (l, y) => l.hb * Math.max(0, 1 - Math.max(0, (l.yg - y) / (l.yg - l.yb)) ** (l.n + 0.35)) ** (1 / l.n);

/** Bande de coque entre deux hauteurs, d'un bord à l'autre ou sur un seul bord. */
const side = (t, from, to, n, s) => {
  const l = lineAt(t);
  return Array.from({ length: n + 1 }, (_, i) => {
    const y = lerp(from(l), to(l), 1 - (1 - i / n) ** 2);
    return [s * breadth(l, y), y, zAt(t, y)];
  });
};
/** Bas et haut du liseré ; il s'efface vers l'arrière, où la carène sort de l'eau. */
const bootLow = (l) => Math.max(BOOT, l.yb);
const bootTop = (l) => Math.max(BOOT + 0.035 * Math.min(1, Math.max(0, -l.yb / 0.08)), l.yb);
const STATIONS = [0, 0.01, 0.025, 0.05, ...Array.from({ length: 26 }, (_, i) => 0.08 + (i / 25) * 0.92)];

function band(from, to, n) {
  return [-1, 1].map((s) => loft(STATIONS.map((t) => side(t, from, to, n, s)), { flip: s > 0 }));
}

function hullGeometry() {
  const b = new Builder();
  for (const g of band(bootTop, (l) => l.yg, 12)) b.add(g, '#ffffff');
  // Tableau.
  const l = lineAt(1);
  const n = 14;
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const y = lerp(l.yb, FLOOR - 0.01, i / n);
    const w = breadth(l, y);
    return [[-w, y, LENGTH / 2], [0, y, LENGTH / 2], [w, y, LENGTH / 2]];
  });
  b.add(loft(rows, { flip: true }), '#ffffff');
  for (const s of [-1, 1]) {
    const post = Array.from({ length: 6 }, (_, i) => {
      const y = lerp(FLOOR - 0.01, l.yg, i / 5);
      return [[s * V.cockpit.halfWidth, y, LENGTH / 2], [s * breadth(l, y), y, LENGTH / 2]];
    });
    b.add(loft(post, { flip: s > 0 }), '#ffffff');
  }
  return b.build();
}

/** Pont, cockpit ouvert à l'arrière. */
function deckRow(t) {
  const { hb, yg } = lineAt(t);
  const z = BOW + t * LENGTH;
  const open = z > COCKPIT;
  const inner = Math.min(V.cockpit.halfWidth, hb * 0.7);
  const crown = (x) => yg + 0.035 * (1 - (x / hb) ** 2);
  const lip = open ? 0.075 : 0;
  const half = open
    ? [[0, FLOOR], [inner * 0.7, FLOOR], [inner - 0.01, FLOOR + 0.02], [inner, crown(inner) + lip - 0.02], [inner + 0.03, crown(inner) + lip], [inner + 0.09, crown(inner) + lip * 0.8], [inner + 0.13, crown(inner + 0.13)]]
    : [0, 0.7, 0.98, 1, 1.05, 1.15, 1.2].map((k) => [inner * k, crown(inner * k)]);
  half.push([lerp(half.at(-1)[0], hb, 0.5), crown(lerp(half.at(-1)[0], hb, 0.5))], [hb - 0.03, yg + 0.012], [hb, yg]);
  const out = [];
  for (let i = half.length - 1; i > 0; i--) out.push([-half[i][0], half[i][1], z]);
  for (const [x, y] of half) out.push([x, y, z]);
  return out;
}

/** Roof : sections trapézoïdales arrondies. [z, demi-largeur, bas, haut] */
const roofRing = ([z, w, y0, y1]) => Array.from({ length: 19 }, (_, i) => {
  const a = (i / 18) * Math.PI;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [Math.sign(c) * Math.abs(c) ** 0.38 * w * (1.1 - 0.12 * s), lerp(y0, y1, s ** 0.42), z];
});
const R = V.roof;
const ROOF = [[R.front - 0.06, 0.24, 0.84, 0.86], [R.front + 0.06, R.halfFront, 0.79, 0.92], [-1.8, 0.4, 0.76, 1.03], [-1.2, 0.49, 0.74, 1.1], [-0.6, 0.56, 0.72, R.top], [R.back, R.halfBack, 0.7, R.top]];

export const mastAt = (h, x = 0) => mastPoint(J80.rig, h, x);

function interiorGeometry() {
  const b = new Builder();
  const zs = [...Array.from({ length: 16 }, (_, i) => i / 15 * 0.524), 0.5249, 0.5251, ...Array.from({ length: 14 }, (_, i) => 0.54 + (i / 13) * 0.46)];
  b.add(loft(zs.map(deckRow)), WHITE);
  // Antifouling noir et liseré de flottaison.
  for (const g of band((l) => l.yb, bootLow, 12)) b.add(g, '#1d242b');
  for (const g of band(bootLow, bootTop, 1)) b.add(g, '#1c5fa8');
  // Antidérapant des passavants, de la plage avant et du cockpit.
  const patch = (x0, x1, z0, z1, y) => {
    const rows = Array.from({ length: 13 }, (_, i) => {
      const z = lerp(z0, z1, i / 12);
      const hb = lineAt(tAt(z)).hb;
      return Array.from({ length: 7 }, (_, k) => lerp(x0(hb), x1(hb), k / 6)).map((x) => [x, y ?? sheer(z) + 0.035 * (1 - (x / hb) ** 2) + 0.016, z]);
    });
    b.add(loft(rows), GRIP);
  };
  patch((h) => 0.76, (h) => h - 0.08, 0.35, 3.5);
  patch((h) => -h + 0.08, (h) => -0.76, 0.35, 3.5);
  patch((h) => -h + 0.1, (h) => h - 0.1, -3.4, -2.4);
  patch(() => -0.5, () => 0.5, 0.35, 3.95, FLOOR + 0.012);
  // Roof, descente, capot et hublots.
  b.add(loft(ROOF.map(roofRing), { flip: true }), WHITE);
  b.add(cap(roofRing(ROOF.at(-1))), WHITE);
  b.add(cap(roofRing(ROOF.at(-1)), true), WHITE);
  b.add(new THREE.BoxGeometry(0.56, 0.58, 0.02), '#20272e', { pos: [0, 0.78, COCKPIT + 0.012] });
  b.add(new THREE.BoxGeometry(0.61, 0.035, 1.08), '#dfe3e1', { pos: [0, 1.135, -0.37], rot: [0, 0, 0] });
  const H = V.hatch;
  b.add(new THREE.BoxGeometry(H.size, 0.01, H.size), '#07090b', { pos: [0, H.y + 0.002, H.z], rot: [H.slope, 0, 0] }); // l'ouverture, sous le couvercle
  // Listons, balcons, chandeliers et filières.
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.02, 0.08, 0.53), '#1d242b', { pos: [s * 0.622, 0.915, -0.4], rot: [0, s * 0.09, -s * 0.12] });
    b.rod([s * 0.42, 1.13, -0.85], [s * 0.5, 1.15, 0.05], 0.011, STEEL);
    const edge = (z, up, inset = 0.05) => new THREE.Vector3(s * (lineAt(tAt(z)).hb - inset), sheer(z) + up, z);
    const rail = Array.from({ length: 22 }, (_, i) => edge(lerp(-3.7, -1.2, i / 21), 0.03, 0.03));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 24, 0.013, 5), '#cfd5d6');
    const H = 0.6;
    const posts = V.stanchions;
    for (const z of posts) b.rod(edge(z, 0).toArray(), edge(z, H, 0.02).toArray(), 0.0125, STEEL, 0.011, 7);
    const tops = [edge(-3.05, H, 0.03), ...posts.map((z) => edge(z, H, 0.02)), edge(3.35, H, 0.04)];
    for (let i = 1; i < tops.length; i++) b.rod(tops[i - 1].toArray(), tops[i].toArray(), 0.005, STEEL, 0.005, 5);
    const tube = (pts) => b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)))), 18, 0.0125, 6), STEEL);
    tube([edge(-3.05, 0), edge(-3.07, H * 0.7, 0.03), edge(-3.2, H + 0.02, 0.02), edge(-3.65, H + 0.05, -0.05), [s * 0.1, 1.52, -4.05], [s * 0.06, 1.26, -4.0], [s * 0.05, 0.93, -3.86]]);
    tube([edge(3.35, 0), edge(3.35, H * 0.7, 0.04), edge(3.45, H, 0.04), edge(3.85, H, 0.05), edge(3.95, H * 0.6, 0.06), edge(3.95, 0, 0.08)]);
    // Winchs, rails de foc et poulies de spi.
    b.add(new THREE.CylinderGeometry(0.055, 0.07, 0.13, 18), STEEL, { pos: [s * V.winch[0], sheer(1.2) + 0.13, V.winch[1]] });
    b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 18), BLACK, { pos: [s * V.winch[0], sheer(1.2) + 0.07, V.winch[1]] });
    b.add(new THREE.BoxGeometry(0.035, 0.022, 0.65), BLACK, { pos: [s * 0.66, sheer(-0.65) + 0.045, -0.65], rot: [0, s * 0.13, 0] });
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), BLACK, { pos: [s * 0.98, sheer(2.9) + 0.07, 2.9], rot: [0, 0, Math.PI / 2] });
    // Haubans, deux étages de barres de flèche, pataras en patte d'oie.
    const w = shrouds(J80.rig, s);
    b.rod(...w.upper, 0.006, STEEL, 0.006, 5);
    for (const l of [w.middle, w.top, w.lower]) b.rod(...l, 0.005, STEEL, 0.005, 5);
    b.rod(...w.diagonal, 0.004, STEEL, 0.004, 5);
    b.rod([s * 0.7, sheer(3.9) + 0.02, 3.92], [0, 3.1, 3.4], 0.004, STEEL, 0.004, 5);
    for (const l of w.spreaders) b.rod(...l, 0.02, STEEL, 0.012, 8);
  }
  b.rod([0, 3.1, 3.4], mastAt(M.length), 0.005, STEEL, 0.005, 5);
  // Étai et tambour d'enrouleur.
  b.rod(V.stay, mastAt(M.hounds), 0.006, STEEL, 0.006, 5);
  b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 18), BLACK, { pos: [0, 1.0, -3.95], rot: [0.31, 0, 0] });
  // Barre d'écoute en travers du cockpit, et bout-dehors rentré, qui sort à tribord de l'étrave.
  b.rod([-0.54, FLOOR + 0.16, V.traveller], [0.54, FLOOR + 0.16, V.traveller], 0.022, BLACK);
  b.rod([0.14, 0.8, -4.32], [0.25, 0.8, -3.4], 0.045, '#23282e', 0.045, 12);
  b.merge(keelGeometry(), new THREE.Matrix4());
  return b.build();
}

/** Quille fixe : voile profilé pris dans la coque et bulbe de plomb, d'après la silhouette du plan. */
export function keelGeometry() {
  const b = new Builder();
  const P = V.keel;
  const lead = [P[0], P[1]]; // bord d'attaque
  const trail = [P[5], P[4]]; // bord de fuite
  const along = ([p, q], y) => lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1]));
  const rows = [-0.24, -0.33, -0.6, -0.9, -1.24, -1.36].map((y) => {
    const front = along(lead, y);
    const back = along(trail, Math.max(y, trail[1][1]));
    const chord = front - back;
    const ring = [];
    const N = 10;
    const half = (s) => A.finThickness * chord * 5 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4);
    for (let i = 0; i < 2 * N; i++) {
      const s = (1 - Math.cos((Math.PI * i) / N)) / 2;
      ring.push([(i < N ? 1 : -1) * half(s), y, ORIGIN - (front - s * chord)]);
    }
    return ring;
  });
  b.add(loft(rows, { closed: true }), KEEL);
  const rings = A.bulb.map(([x, low, high, w]) => Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return [Math.cos(a) * w * A.bulbHalf, (low + high) / 2 + (Math.sin(a) * (high - low)) / 2, ORIGIN - x];
  }));
  b.add(loft(rings, { closed: true, flip: true }), KEEL);
  return b.build();
}

/** Safran suspendu au tableau ; il tourne autour de son bord avant. Origine : l'axe. */
const HINGE = V.rudder[0][0];
function rudderGeometry() {
  const b = new Builder();
  const outline = [...V.rudder, ...V.rudderHead].map(([x, y]) => new THREE.Vector2(HINGE - x, y));
  b.add(new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.012, bevelSegments: 2 }), WHITE, { pos: [0.015, 0, 0], rot: [0, -Math.PI / 2, 0] });
  const arm = [[0, 0.56, 0.14], [0, 0.68, -0.15], [0, 0.78, -0.7], [0, 0.82, -A.tiller]].map((p) => new THREE.Vector3(...p));
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arm), 20, 0.024, 8), '#a5693a');
  for (const y of [0.25, 0.5]) b.add(new THREE.BoxGeometry(0.06, 0.04, 0.12), STEEL, { pos: [0, y, 0] });
  return b.build();
}

/** Couvercle invisible : la mer n'entre pas dans le cockpit. */
function lidGeometry() {
  return loft(Array.from({ length: 12 }, (_, i) => {
    const z = lerp(COCKPIT + 0.01, LENGTH / 2 - 0.01, i / 11);
    const y = lerp(sheer(z), FLOOR + 0.03, Math.max(0, i - 8) / 3);
    return [[-V.cockpit.halfWidth, y, z], [0, y, z], [V.cockpit.halfWidth, y, z]];
  }), { flip: true });
}

function mastGeometry() {
  const b = new Builder();
  b.add(new THREE.CylinderGeometry(0.05, 0.056, 8, 18), ALU, { pos: [0, 4, 0], scale: [0.8, 1, 1.3] });
  b.add(new THREE.CylinderGeometry(0.032, 0.05, M.length - 8, 18), ALU, { pos: [0, (M.length + 8) / 2, 0], scale: [0.8, 1, 1.3] });
  b.add(new THREE.BoxGeometry(0.05, 0.04, 0.26), GREY, { pos: [0, M.length, 0.05] });
  b.rod([0, M.length, 0], [0, M.length + 0.26, 0], 0.005, GREY, 0.004, 5);
  return b.build();
}

function boomGeometry() {
  const b = new Builder();
  const L = V.boom.length;
  b.rod([0, 0, 0.05], [0, -V.boom.drop, L], A.boomRadius, ALU, A.boomRadius, 14);
  b.add(new THREE.BoxGeometry(0.07, 0.12, 0.05), GREY, { pos: [0, -V.boom.drop, L] });
  b.rod([0, -0.8, 0.06], [0, -0.08, 1.05], 0.018, STEEL, 0.014, 8); // hale-bas
  return b.build();
}

/** Couvercle de la trappe avant ; il tourne autour de son bord arrière. Origine : la charnière. */
function hatchGeometry() {
  const b = new Builder();
  const size = V.hatch.size + 0.02;
  b.add(new THREE.BoxGeometry(size, 0.03, size), '#2b3640', { pos: [0, 0, -size / 2] });
  return b.build();
}

export const j80Geometry = () => ({ hatch: hatchGeometry(), hull: hullGeometry(), deck: interiorGeometry(), rudder: rudderGeometry(), lid: lidGeometry(), mast: mastGeometry(), boom: boomGeometry() });
export const RUDDER_Z = ORIGIN - HINGE;
