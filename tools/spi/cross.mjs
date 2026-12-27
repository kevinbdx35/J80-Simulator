// Ce que le spi dessiné traverse à un instant : foc, étai, grand-voile, mât, et l'écoute dans le foc.
// Sur les maillages réellement affichés : arêtes de l'un dans les triangles de l'autre, dans les deux sens.
import { verified as V } from '../../src/render/boat/dimensions.js';
import { mastAt, railing } from '../../src/render/boat/model.js';
import { Sails } from '../../src/render/boat/sails.js';
import { COLS, ROWS, lazyPath, shapeSpi, sheetPath, slacks } from '../../src/render/boat/spinnaker.js';
import { hang } from '../../src/render/boat/spi-pass.js';
import { J80 } from '../../src/data/j80.js';
import { boomLine, shrouds } from '../../src/sim/boat/rig.js';

const sails = new Sails();
/** Points du spi au dernier appel de `crossings`. */
export const cloth = new Float32Array((ROWS + 1) * (COLS + 1) * 3);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (x) => Math.min(1, Math.max(0, x));
/** Plus courte distance entre deux segments. */
export function distance([a, b], [c, d]) {
  const [u, v, w] = [sub(b, a), sub(d, c), sub(a, c)]; const [uu, uv, vv, uw, vw] = [dot(u, u) || 1e-12, dot(u, v), dot(v, v) || 1e-12, dot(u, w), dot(v, w)];
  const det = uu * vv - uv * uv; let s = det > 1e-12 ? unit((uv * vw - vv * uw) / det) : 0; const t = unit((uv * s + vw) / vv); s = unit((uv * t - uw) / uu);
  return Math.hypot(...[0, 1, 2].map((i) => w[i] + s * u[i] - t * v[i]));
}

/** Arêtes et triangles d'une grille de `n` points par rangée ; index de la première coordonnée. */
function grid(n, rows) {
  const edges = [];
  const faces = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
    const a = 3 * (i * n + j);
    if (j < n - 1) edges.push([a, a + 3]);
    if (i < rows) edges.push([a, a + 3 * n]);
    if (i < rows && j < n - 1) {
      edges.push([a + 3, a + 3 * n]);
      faces.push([a, a + 3 * n, a + 3], [a + 3, a + 3 * n, a + 3 * n + 3]);
    }
  }
  return { edges, faces };
}

/** Le segment i-j de A coupe-t-il le triangle a-b-c de B ? (Möller et Trumbore) */
function cuts(A, i, j, B, a, b, c) {
  const [px, py, pz] = [A[i], A[i + 1], A[i + 2]];
  const dx = A[j] - px; const dy = A[j + 1] - py; const dz = A[j + 2] - pz;
  const ex = B[b] - B[a]; const ey = B[b + 1] - B[a + 1]; const ez = B[b + 2] - B[a + 2];
  const fx = B[c] - B[a]; const fy = B[c + 1] - B[a + 1]; const fz = B[c + 2] - B[a + 2];
  const hx = dy * fz - dz * fy; const hy = dz * fx - dx * fz; const hz = dx * fy - dy * fx;
  const k = ex * hx + ey * hy + ez * hz;
  if (Math.abs(k) < 1e-12) return false;
  const sx = px - B[a]; const sy = py - B[a + 1]; const sz = pz - B[a + 2];
  const u = (sx * hx + sy * hy + sz * hz) / k;
  if (u < 0 || u > 1) return false;
  const gx = sy * ez - sz * ey; const gy = sz * ex - sx * ez; const gz = sx * ey - sy * ex;
  const v = (dx * gx + dy * gy + dz * gz) / k;
  if (v < 0 || u + v > 1) return false;
  const t = (fx * gx + fy * gy + fz * gz) / k;
  return t >= 0 && t <= 1;
}

const box = Array.from({ length: 6 }, () => new Float64Array(4000));
/** Première arête de A qui coupe une face de B, ou null. */
function pierced(A, edges, B, faces) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < A.length; i++) { const k = i % 3; if (A[i] < low[k]) low[k] = A[i]; if (A[i] > high[k]) high[k] = A[i]; }
  const near = [];
  for (const f of faces) {
    let out = false;
    for (let k = 0; k < 3; k++) {
      const l = Math.min(B[f[0] + k], B[f[1] + k], B[f[2] + k]);
      const h = Math.max(B[f[0] + k], B[f[1] + k], B[f[2] + k]);
      if (l > high[k] || h < low[k]) { out = true; break; }
      box[2 * k][near.length] = l;
      box[2 * k + 1][near.length] = h;
    }
    if (!out) near.push(f);
  }
  const [x0, x1, y0, y1, z0, z1] = box;
  if (near.length === 0) return null;
  const [bx0, bx1, by0, by1, bz0, bz1] = box.map((a, k) => { let m = a[0]; for (let n = 1; n < near.length; n++) m = k % 2 ? Math.max(m, a[n]) : Math.min(m, a[n]); return m; });
  for (const [i, j] of edges) {
    const xl = Math.min(A[i], A[j]); const xh = Math.max(A[i], A[j]);
    const yl = Math.min(A[i + 1], A[j + 1]); const yh = Math.max(A[i + 1], A[j + 1]);
    const zl = Math.min(A[i + 2], A[j + 2]); const zh = Math.max(A[i + 2], A[j + 2]);
    if (xh < bx0 || xl > bx1 || yh < by0 || yl > by1 || zh < bz0 || zl > bz1) continue;
    for (let n = 0; n < near.length; n++) {
      if (y0[n] > yh || y1[n] < yl || x0[n] > xh || x1[n] < xl || z0[n] > zh || z1[n] < zl) continue;
      if (cuts(A, i, j, B, ...near[n])) return [i / 3, A[i], A[i + 1], A[i + 2]];
    }
  }
  return null;
}

const SPI = grid(COLS + 1, ROWS);
const grids = new Map();
const sail = (p) => grids.get(p.length) ?? grids.set(p.length, grid(11, p.length / 33 - 1)).get(p.length);
const both = (p) => pierced(cloth, SPI.edges, p, sail(p).faces) ?? pierced(p, sail(p).edges, cloth, SPI.faces);
const line = (a, b) => Float32Array.from([...a, ...b]);
const ONE = [[0, 3]];
const stay = line(V.stay, mastAt(V.mast.hounds));
const mast = line(mastAt(0), mastAt(V.mast.length));

/** Remplit `cloth` et `ropes` sans rien contrôler. */
export function drawSpi(b, time) {
  sails.update(b, time);
  const jib = sails.jib.geometry.attributes.position.array;
  const clew = shapeSpi(b, time, cloth, jib, sails.lean);
  const [taut, idle] = slacks(b.spi);
  ropes = [hang(sheetPath(b, clew, jib), taut), hang(lazyPath(b, clew, jib), idle)];
}

const SHROUDS = [1, -1].map((side) => { const w = shrouds(J80.rig, side); return ['upper', 'middle', 'top', 'lower', 'diagonal'].map((k) => line(...w[k])).concat(w.spreaders.map((l) => line(...l))); }).flat();
// Balcon avant tel qu'il est dessiné : une ligne brisée par bord.
const RAILS = [1, -1].flatMap((side) => { const { pulpit, legs } = railing(side); const p = pulpit.getPoints(16).map((v) => v.toArray()); return [...p.slice(1).map((q, i) => line(p[i], q)), ...legs.map(([a, b]) => line(a.toArray(), b.toArray()))]; });

/** Dessine l'instant présent. @returns { obstacle: point de contact } ; vide si rien ne se touche. Les contacts sont à part : `touches`. */
export function crossings(b, time) {
  drawSpi(b, time);
  const jib = sails.jib.geometry.attributes.position.array;
  const main = sails.main.geometry.attributes.position.array;
  const boom = line(...boomLine(J80.rig, b.boom));
  const cut = (p) => { for (const rope of ropes) for (let i = 1; i < rope.length; i++) { const hit = pierced(line(rope[i - 1], rope[i]), ONE, p, sail(p).faces); if (hit) return hit; } return null; };
  const all = {
    foc: both(jib), étai: pierced(stay, ONE, cloth, SPI.faces), 'grand-voile': both(main), mât: pierced(mast, ONE, cloth, SPI.faces), bôme: pierced(boom, ONE, cloth, SPI.faces),
    'écoute dans le foc': cut(jib), 'écoute dans la grand-voile': cut(main), "écoute dans l'étai": close(stay, 0.02), 'écoute dans le mât': close(mast, 0.06), 'écoute dans la bôme': close(boom, J80.rig.boomRadius + 0.01),
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v));
}
/** Écoutes au dernier dessin : celle qui travaille, puis l'autre. */
export let ropes = [];
const close = (l, gap) => { const [p, q] = [[l[0], l[1], l[2]], [l[3], l[4], l[5]]]; for (const rope of ropes) for (let i = 1; i < rope.length; i++) if (distance([rope[i - 1], rope[i]], [p, q]) < gap) return rope[i]; return null; };
/** Contacts de la toile et des écoutes avec les haubans et le balcon, au dernier appel de `crossings`. */
export function touches() {
  const all = { 'toile et haubans': SHROUDS.some((l) => pierced(l, ONE, cloth, SPI.faces)), 'toile et balcon': RAILS.some((l) => pierced(l, ONE, cloth, SPI.faces)), 'écoute et haubans': SHROUDS.some((l) => close(l, 0.02)), 'écoute et balcon': RAILS.some((l) => close(l, 0.02)) };
  return Object.keys(all).filter((k) => all[k]);
}
/** Pour fence.mjs : arêtes de la toile, foc du dernier dessin, et si un segment perce une voile. */
export const clothEdges = SPI.edges;
export const jibPoints = () => sails.jib.geometry.attributes.position.array;
export const piercedBy = (a, b, p) => pierced(line(a, b), ONE, p, p === cloth ? SPI.faces : sail(p).faces) !== null;
export const spiOut = (b) => b.spi !== null && b.spi.tack + b.spi.hoist > 0;
