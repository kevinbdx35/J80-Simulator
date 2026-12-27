// Gestes du joueur : barre seule, ratés, interruptions, annulations. node tools/spi/gybe-fail.mjs <genre> <vent> [tirages]
import { start } from './run.mjs'; import { SPI } from '../../src/data/spinnaker.js'; import { DEG, KNOT, wrap } from '../../src/sim/util.js';
const dt = 1 / 120; const [kind, tws, n = 12] = [process.argv[2], +process.argv[3], +(process.argv[4] ?? 12)];
const POINTS = { bas: (b) => b.spi.near > 0.4, etai: (b) => b.spi.near === 1, passe: (b) => b.spi.set === -1, mi: (b) => b.spi.set === -1 && b.spi.near < 0.5, gv: (b) => b.side === -1 };
/** Tient un angle au vent réel signé, à la main (0,7 s de retard ignoré : barre proportionnelle). */
const hold = (s, twa) => s.steer(Math.max(-1, Math.min(1, (2 * wrap(s.boat.twa - twa * DEG) - 1.7 * s.boat.r) / 0.6)));
const good = (s, v0) => { const b = s.boat; return b.spi.near === 0 && b.side === b.spi.set && b.spi.fill > 0.5 && !s.maneuver && Math.abs(b.twa) < 150 * DEG && Math.abs(wrap(b.heading - s.course)) < 10 * DEG && b.u > 0.8 * v0; };
function run(point, draw) {
  const s = start({ tws, twa: 140, draw, v: 6.5, options: { params: SPI } }); const b = s.boat; for (let t = 0; t < 45; t += dt) s.step(dt);
  const v0 = b.u; let heel = 0; let at = null; let stage = 0; let mark = 0; let first = null; const seen = {};
  if (kind !== 'barre') s.turn();
  for (let t = 0; t < 240; t += dt) {
    if (kind === 'barre') { // le joueur tourne sans rien commander ; `point` : barre
      if (stage === 0) { s.steer(-point); if (b.twa < 0 && b.twa > -140 * DEG) { s.steer(null); s.course = b.heading + b.twa + 140 * DEG; stage = 1; at = t; } }
      if (stage === 1 && good(s, v0)) { first = { t: t - at }; break; }
      if (stage === 1 && t > at + 25) { stage = 2; at = t; seen.contre = b.side !== b.spi.set; }
      if (stage === 2) { hold(s, Math.sign(b.twa) * 170); if (b.spi.near === 0 && b.side === b.spi.set) { stage = 3; s.steer(null); s.course = b.heading + b.twa - Math.sign(b.twa) * 140 * DEG; } } // il abat jusqu'à ce que le spi passe
      if (stage === 3 && good(s, v0)) { first = { t: t - at, abattu: true }; break; }
    } else if (kind === 'rate') { // au point choisi, il lofe en grand 6 s ; 1 s après, il choque et abat
      if (stage === 0 && POINTS[point](b)) { stage = 1; mark = t; }
      if (stage === 1) { hold(s, Math.sign(b.twa) * 80); if (t > mark + 7) { stage = 2; at = t; s.loosen(true); seen.twa = b.twa / DEG; } }
      if (stage === 2) { hold(s, Math.sign(b.twa) * 170); if (Math.abs(b.twa) > 160 * DEG) { s.loosen(false); stage = 3; } }
      if (stage === 3) { hold(s, Math.sign(b.twa) * 170); if (b.spi.near < 0.4 && b.side === b.spi.set) { stage = 4; s.steer(null); s.course = b.heading + b.twa - Math.sign(b.twa) * 140 * DEG; } }
      if (stage === 4 && good(s, v0)) { first = { t: t - at }; break; }
    } else { // pause 15 s puis reprise, annulation, ou annulation puis nouvel ordre
      if (stage === 0 && POINTS[point](b)) { stage = 1; mark = t; if (kind === 'pause') s.holdGybe(true); else s.cancelGybe(); seen.fill = b.spi.fill; }
      if (stage === 1 && kind === 'pause' && t > mark + 15) { stage = 2; at = t; seen.fill2 = b.spi.fill; s.holdGybe(false); }
      if (stage === 1 && kind !== 'pause') { stage = 2; at = t; }
      if (stage === 2 && good(s, v0)) { first = { t: t - at, set: b.spi.set }; break; }
      if (stage === 0 && !s.maneuver) return { manque: true };
    }
    s.step(dt); heel = Math.max(heel, Math.abs(b.heel) / DEG);
  }
  return { ...first, heel, seen, end: first ? null : { twa: b.twa / DEG, v: b.u / KNOT, near: b.spi.near, set: b.spi.set, side: b.side, fill: b.spi.fill, man: !!s.maneuver, stage } };
}
for (const point of kind === 'barre' ? [0.15, 0.45, 1] : Object.keys(POINTS)) {
  const L = []; for (let k = 1; k <= n; k++) L.push(run(point, k)); const ok = L.filter((r) => r.t !== undefined); const T = ok.map((r) => r.t);
  console.log(`${kind} ${tws} nd « ${point} » : repartis ${ok.length}/${L.length}, ${(T.reduce((a, b) => a + b, 0) / T.length).toFixed(0)} s en moyenne, pire ${Math.max(...T).toFixed(0)} s, > 60 s : ${T.filter((t) => t > 60).length} ; gîte max ${Math.max(...L.map((r) => r.heel ?? 0)).toFixed(0)}°${kind === 'barre' ? ` ; repartis sans abattre ${ok.filter((r) => !r.abattu).length}` : ''}`);
  L.filter((r) => r.t === undefined).slice(0, 3).forEach((r) => console.log('   ', JSON.stringify(r)));
}
