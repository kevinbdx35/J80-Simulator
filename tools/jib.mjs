// Foc dessiné : longueurs, surface, plis, traversées. Lit la géométrie affichée, sans navigateur.
// node tools/jib.mjs [vent] : course de l'écoute, des deux bords.
import { railing } from '../src/render/boat/model.js';
import { Sails } from '../src/render/boat/sails.js';
import { piercedBy } from './spi/cross.mjs';
import { under } from './spi/fence.mjs';
import { start } from './spi/run.mjs';

const COLS = 10;
const DEG = Math.PI / 180;
/** Tubes et câbles des deux bords, en morceaux droits : balcons, chandeliers, pieds et filières. */
export const TUBES = [1, -1].flatMap((s) => {
  const { pulpit, legs, pushpit, posts, cable } = railing(s);
  const cut = (curve, n) => { const p = curve.getPoints(n).map((v) => v.toArray()); return p.slice(1).map((q, i) => [p[i], q]); };
  const line = cable.map((v) => v.toArray());
  return [...cut(pulpit, 24), ...cut(pushpit, 14), ...[...posts, ...legs].map(([a, b]) => [a.toArray(), b.toArray()]), ...line.slice(1).map((q, i) => [line[i], q])];
});

/** @returns longueurs (m), surface (m²), cassure entre rangées voisines (°) : rangée du bas, puis au-dessus ; point d'écoute. */
export function measure(p) {
  const n = COLS + 1;
  const rows = p.length / (3 * n) - 1;
  const at = (i, j) => [p[3 * (i * n + j)], p[3 * (i * n + j) + 1], p[3 * (i * n + j) + 2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const far = (a, b) => Math.hypot(...sub(a, b));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1)))) / DEG;
  const r = { luff: 0, leech: 0, foot: 0, area: 0, low: 0, high: 0, clew: at(0, COLS) };
  for (let i = 0; i < rows; i++) { r.luff += far(at(i, 0), at(i + 1, 0)); r.leech += far(at(i, COLS), at(i + 1, COLS)); }
  for (let j = 0; j < COLS; j++) r.foot += far(at(0, j), at(0, j + 1));
  for (let i = 0; i < rows; i++) for (let j = 0; j < COLS; j++) r.area += 0.5 * Math.hypot(...cross(sub(at(i, j + 1), at(i, j)), sub(at(i + 1, j), at(i, j)))) + 0.5 * Math.hypot(...cross(sub(at(i + 1, j), at(i + 1, j + 1)), sub(at(i, j + 1), at(i + 1, j + 1))));
  for (let i = 1; i < rows; i++) for (let j = 1; j <= COLS; j++) {
    const k = angle(sub(at(i, j), at(i - 1, j)), sub(at(i + 1, j), at(i, j)));
    if (i === 1) r.low = Math.max(r.low, k); else r.high = Math.max(r.high, k);
  }
  return r;
}

/** Ce qui traverse le foc : un tube ou un câble dans la toile, ou la bordure sous la clôture. */
export function faults(p) {
  const foot = Array.from({ length: COLS + 1 }, (_, q) => [p[3 * q], p[3 * q + 1], p[3 * q + 2]]);
  return { pierced: TUBES.some(([a, b]) => piercedBy(a, b, p)), under: under(foot).length > 0 };
}

/** Plus grand déplacement d'un point entre deux dessins (m). */
export function moved(p, q) {
  let most = 0;
  for (let a = 0; a < p.length; a += 3) most = Math.max(most, Math.hypot(p[a] - q[a], p[a + 1] - q[a + 1], p[a + 2] - q[a + 2]));
  return most;
}

/** Bateau stabilisé à cette allure, sans spi. */
export function settled(tws, twa, seconds = 30) {
  const s = start({ tws, twa, spi: false });
  for (let i = 0; i < seconds * 120; i++) s.step(1 / 120);
  return s;
}

/** Course de l'écoute sur un bord, toile calme : pires valeurs, par pas de 1 %. */
export function sweep(sails, b, side) {
  const r = { luff: [99, 0], leech: [99, 0], foot: [99, 0], area: [99, 0], low: 0, high: 0, step: 0, back: 0, out: 0, pierced: 0, under: 0, drawn: [] };
  b.jib.luff = 0; b.jibSide = side;
  let [last, widest] = [null, 0];
  for (let k = 0; k <= 100; k++) {
    b.trim.jibSheet = 1 - k / 100;
    sails.update(b, 1);
    const p = Float32Array.from(sails.jib.geometry.attributes.position.array);
    const m = measure(p);
    for (const key of ['luff', 'leech', 'foot', 'area']) r[key] = [Math.min(r[key][0], m[key]), Math.max(r[key][1], m[key])];
    [r.low, r.high] = [Math.max(r.low, m.low), Math.max(r.high, m.high)];
    if (last) r.step = Math.max(r.step, moved(p, last));
    const x = Math.abs(m.clew[0]);
    [r.back, widest, r.out, last] = [Math.max(r.back, widest - x), Math.max(widest, x), x, p];
    const f = faults(p);
    r.pierced += f.pierced; r.under += f.under;
    r.drawn.push(p);
  }
  return r;
}

if (process.argv[1]?.endsWith('jib.mjs')) {
  const tws = Number(process.argv[2] ?? 12);
  const { boat } = settled(tws, 90);
  const sails = new Sails();
  for (const side of [1, -1]) {
    const r = sweep(sails, boat, side);
    const f = (v) => v.map((x) => x.toFixed(3)).join(' à ');
    console.log(`${tws} nœuds, bord ${side} : guindant ${f(r.luff)} m, chute ${f(r.leech)} m, bordure ${f(r.foot)} m, surface ${f(r.area)} m²`);
    console.log(`  cassure : ${r.low.toFixed(1)}° en bas, ${r.high.toFixed(1)}° au-dessus ; ${(100 * r.step).toFixed(1)} cm au plus pour 1 % d'écoute ; point d'écoute à ${r.out.toFixed(2)} m, recul ${r.back.toFixed(3)} m ; percé ${r.pierced}, sous la clôture ${r.under}`);
  }
}
