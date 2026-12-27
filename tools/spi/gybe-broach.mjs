// Départs au lof par 20 nœuds : risée de +40 % au moment où le spi est repris, avec empannage ou sans, puis barre seule. Le joueur ne fait rien, ou choque et abat.
// node tools/spi/gybe-broach.mjs <risee|temoin|barre> <0 : ne fait rien | 1 : choque et abat>
import { start } from './run.mjs'; import { SPI } from '../../src/data/spinnaker.js'; import { DEG, KNOT, wrap } from '../../src/sim/util.js';
const [kind, act] = [process.argv[2], process.argv[3] === '1']; const dt = 1 / 120;
const hold = (s, a) => s.steer(Math.max(-1, Math.min(1, (2 * wrap(s.boat.twa - a * DEG) - 1.7 * s.boat.r) / 0.6)));
const out = [];
for (let draw = 1; draw <= 12; draw++) for (const helm of kind === 'barre' ? [0.15, 0.45] : [0]) {
  const s = start({ tws: 20, twa: 140, draw, v: 6.5, options: { params: SPI } }); const b = s.boat; let boost = 1;
  const sample = s.wind.sample.bind(s.wind); s.wind.sample = (x, z, y, o) => { const r = sample(x, z, y, o); o.speed *= boost; return r; };
  for (let t = 0; t < 45; t += dt) s.step(dt); const v0 = b.u; if (kind === 'risee') s.turn(); if (kind === 'barre') s.steer(-helm);
  let gust = kind === 'temoin' ? 20 : null; let broach = null; let back = null; let heel = 0; let stage = 0; let turned = false; let course = 0; let side = 0;
  for (let t = 0; t < 240; t += dt) {
    if (kind === 'risee' && gust === null && b.spi.set === -1 && b.spi.near === 0) gust = t;
    if (gust !== null) boost = 1 + 0.4 * Math.min(1, Math.max(0, t - gust), Math.max(0, 16 - t + gust));
    if (kind === 'barre' && !turned && stage === 0 && b.twa < 0 && b.twa > -140 * DEG) { turned = true; hold(s, -170); }
    if (kind === 'barre' && turned && stage === 0) { hold(s, -170); if (b.spi.set === b.side && b.spi.near === 0) { s.steer(null); s.course = b.heading + b.twa + 140 * DEG; turned = null; } }
    if (broach === null && Math.abs(b.twa) < 100 * DEG && b.spi.near === 0) { broach = t; side = b.spi.set; course = b.heading + b.twa - side * 140 * DEG; }
    if (broach !== null && act) {
      if (stage === 0 && t > broach + 1.7) { s.loosen(true); stage = 1; } // 0,7 s pour voir, 1 s pour agir
      if (stage === 1) { hold(s, side * 150); if (b.twa * side > 115 * DEG) { s.steer(null); s.course = course; s.loosen(false); stage = 2; } }
    }
    s.step(dt); heel = Math.max(heel, Math.abs(b.heel) / DEG);
    if (broach !== null && t > broach + 2 && Math.abs(b.twa) > 125 * DEG && b.side === b.spi.set && b.spi.fill > 0.5 && b.u > 0.8 * v0) { back = t - broach; break; }
  }
  out.push({ draw, helm, broach, back, heel });
}
const B = out.filter((r) => r.broach !== null); const R = B.filter((r) => r.back !== null);
console.log(`${kind}, ${act ? 'choque et abat' : 'ne fait rien'} : départs au lof ${B.length}/${out.length} ; repartis ${R.length}/${B.length} ; pire ${Math.max(0, ...R.map((r) => r.back)).toFixed(0)} s ; > 60 s : ${R.filter((r) => r.back > 60).length} ; gîte max ${Math.max(...out.map((r) => r.heel)).toFixed(0)}°`);
