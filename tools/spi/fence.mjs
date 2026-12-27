// Balcons, chandeliers et filières : par où passent la voile, l'amure, les écoutes et le bas du foc. Lit la géométrie dessinée.
// node tools/spi/fence.mjs <hissage|affalage|interruption|annulation|empannage> <vent> <angle signé> ; une image tous les dixièmes de seconde.
import { railing } from '../../src/render/boat/model.js';
import { COLS } from '../../src/render/boat/spinnaker.js';
import { cloth, clothEdges, distance, drawSpi, jibPoints, piercedBy, ropes, spiOut } from './cross.mjs';
import { start } from './run.mjs';

const TUBE = 0.0125; // rayon des tubes du balcon et des chandeliers
const ROPE = 0.005;
// Morceaux droits : [départ, arrivée, nature, rayon]. Seuls le haut du balcon et la filière forment une clôture qu'on ne doit pas franchir par-dessous.
const PIECES = [1, -1].flatMap((s) => {
  const { pulpit, legs, pushpit, posts, cable } = railing(s);
  const cut = (curve, n, name) => { const p = curve.getPoints(n).map((v) => v.toArray()); return p.slice(1).map((q, i) => [p[i], q, name, TUBE]); };
  const line = cable.map((v) => v.toArray());
  return [...cut(pulpit, 24, 'balcon avant'), ...cut(pushpit, 14, 'balcon arrière'), ...[...posts, ...legs].map(([a, b]) => [a.toArray(), b.toArray(), 'chandelier', TUBE]), ...line.slice(1).map((q, i) => [line[i], q, 'filière', 0.005])];
});
const WALL = PIECES.filter((p) => p[2] !== 'chandelier');

/** Passages d'une ligne brisée sous la clôture : où, et de combien (m, négatif). Vu de dessus ; plus de 5 cm sous le livet, elle est encore dans le bateau. */
export function under(path, wall = WALL) {
  const out = [];
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    for (const [a, b, name] of wall) {
      const [ex, ez] = [b[0] - a[0], b[2] - a[2]];
      const k = dx * ez - dz * ex;
      if (Math.abs(k) < 1e-12) continue;
      const t = ((a[0] - p[0]) * ez - (a[2] - p[2]) * ex) / k;
      const u = ((a[0] - p[0]) * dz - (a[2] - p[2]) * dx) / k;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const y = p[1] + (q[1] - p[1]) * t;
      const over = y - a[1] - (b[1] - a[1]) * u;
      if (over < 0 && y > 0.85) out.push([name, over]);
    }
  }
  return out;
}

const touches = (path, extra) => PIECES.some(([a, b, , r]) => path.some((p, i) => i && distance([path[i - 1], p], [a, b]) < r + extra));

/** Défauts du dernier dessin, par élément : passe dessous, traverse ou touche. */
export function fence() {
  const at = (n) => [cloth[3 * n], cloth[3 * n + 1], cloth[3 * n + 2]];
  const tack = Array.from({ length: 11 }, (_, i) => at(i * (COLS + 1)));
  const edges = clothEdges.map(([i, j]) => [at(i / 3), at(j / 3)]);
  const jib = jibPoints();
  const foot = Array.from({ length: 11 }, (_, q) => [jib[3 * q], jib[3 * q + 1], jib[3 * q + 2]]);
  const all = {
    voile: edges.some((l) => under(l).length) || PIECES.some(([a, b]) => piercedBy(a, b, cloth)),
    amure: under(tack).length > 0 || touches(tack, 0),
    'écoute sous le vent': under(ropes[0]).length > 0 || touches(ropes[0], ROPE),
    'écoute au vent': under(ropes[1]).length > 0 || touches(ropes[1], ROPE),
    foc: under(foot).length > 0 || PIECES.some(([a, b]) => piercedBy(a, b, jib)),
  };
  return Object.keys(all).filter((k) => all[k]);
}

const mirror = (s) => { const b = s.boat; b.heading = -b.heading; b.twa = -b.twa; b.side = -1; s.course = b.heading; b.crewSide *= -1; b.boom = -b.boom; b.jibSide = -1; b.main.face = -1; if (b.spi) b.spi.set = -1; };

/** Compte les images en défaut pendant une manœuvre. @returns { images, voile, amure... } */
export function count(what, tws, twa, every = 12) {
  const up = what !== 'affalage';
  const spi = what === 'affalage' || what === 'empannage';
  const s = start({ tws, twa: Math.abs(twa), draw: 1, v: 6, spi });
  if (twa < 0) mirror(s);
  const dt = 1 / 120;
  for (let i = 0; i < 20 / dt; i++) s.step(dt);
  if (what === 'empannage') s.turn(); else s.askSpi(up);
  const found = { images: 0 };
  let held = 0;
  for (let i = 0; i < 130 / dt; i++) {
    s.step(dt);
    const { spi: p } = s.boat;
    if ((what === 'interruption' || what === 'annulation') && !held && p?.hoist >= 0.5) { held = i; if (what === 'annulation') s.spiWork.cancel(); else s.spiWork.pause(); }
    if (what === 'interruption' && held && i === held + 4 / dt) s.spiWork.resume();
    if (what === 'empannage' ? i > 45 / dt : i > 1 / dt && !s.spiWork.goal) break;
    if (i % every || !p || !spiOut(s.boat)) continue;
    drawSpi(s.boat, i * dt);
    found.images++;
    for (const k of fence()) found[k] = (found[k] ?? 0) + 1;
  }
  return found;
}

if (process.argv[1]?.endsWith('fence.mjs')) { const [what, tws, twa] = process.argv.slice(2); console.log(what, tws, twa, JSON.stringify(count(what, +tws, +twa))); }
