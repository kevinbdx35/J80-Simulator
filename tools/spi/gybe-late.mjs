// Barre seule par 20 nœuds, départ au lof après le passage du spi (cas de 93 s sans choquer). Le joueur choque et abat, barre inversée en marche arrière comme dans loose.mjs.
// node tools/spi/gybe-late.mjs <part> <parts>
import { start } from './run.mjs'; import { SPI } from '../../src/data/spinnaker.js'; import { DEG, KNOT, wrap } from '../../src/sim/util.js';
const [part, parts] = process.argv.slice(2).map(Number); const dt = 1 / 120; let i = 0;
const hold = (s, a) => s.steer(Math.max(-1, Math.min(1, (2 * wrap(s.boat.twa - a * DEG) - 1.7 * s.boat.r) / 0.6)));
for (const helm of [0.3, 0.45, 0.7, 1]) for (let draw = 1; draw <= 12; draw++) {
  if (i++ % parts !== part) continue;
  const s = start({ tws: 20, twa: 140, draw, v: 6.5, options: { params: SPI } }); const b = s.boat; for (let t = 0; t < 45; t += dt) s.step(dt);
  const v0 = b.u; let stage = 0; let at = 0; let lof = null; let side = 0; let course = 0; let done = null; let heel = 0; let back = 0;
  for (let t = 0; t < 300; t += dt) {
    if (stage === 0) { s.steer(-helm); if (b.twa < 0 && b.twa > -140 * DEG) { s.steer(null); s.course = b.heading + b.twa + 140 * DEG; stage = 1; at = t; } }
    if (stage === 1 && t > at + 25) stage = 2;
    if (stage === 2) { hold(s, Math.sign(b.twa) * 170); if (b.spi.near === 0 && b.side === b.spi.set) { stage = 3; side = b.spi.set; s.steer(null); course = s.course = b.heading + b.twa - side * 140 * DEG; } }
    if (stage === 3 && Math.abs(b.twa) < 100 * DEG) { stage = 4; lof = t; }
    if (stage === 4 && t > lof + 1.7) { s.loosen(true); const w = b.twa * side; s.steer(side * (b.u < -0.2 ? -1 : 1) * (w > 0 && w < 100 * DEG ? -1 : 1)); if (w > 100 * DEG && w < 150 * DEG) { s.steer(null); s.course = course; s.loosen(false); stage = 5; } }
    s.step(dt); heel = Math.max(heel, Math.abs(b.heel) / DEG); back = Math.min(back, b.u / KNOT);
    if ((stage === 3 || stage === 5) && b.side === b.spi.set && b.spi.near === 0 && b.spi.fill > 0.5 && b.u > 0.8 * v0 && Math.abs(wrap(b.heading - course)) < 10 * DEG) { done = t - (lof ?? at + 25); break; }
  }
  console.log(JSON.stringify({ helm, draw, lof: lof !== null, done: done && +done.toFixed(1), heel: Math.round(heel), recul: +back.toFixed(1) }));
}
