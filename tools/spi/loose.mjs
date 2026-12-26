// Sortie d'un virement subi avec « Choquer tout » et la barre seulement, par 20 nœuds. Il voit avec 0,7 s de retard. node tools/spi/loose.mjs <part> <parts> <vent> <1 : il suit les messages>
import { start } from './run.mjs';
import { Delayed } from '../../src/sim/boat/delay.js';
import { DEG, KNOT, wrap } from '../../src/sim/util.js';

export function escape({ twa, at, kn, draw, seconds = 120, tws = 20, obey = false }) {
  const ref = tws === 12 ? 7.6 : twa === 110 ? 8.47 : 8.79; const s = start({ tws, twa, draw, v: ref }); const b = s.boat; const base = s.course; const seen = new Delayed(0.7); const dt = 1 / 120;
  b.heading = wrap(b.heading + b.twa - at * DEG); b.twa = at * DEG; b.u = kn * KNOT; b.v = b.r = b.heel = 0; b.side = -1; b.boom = 0; b.spi.fill = 0;
  let stage = 'choquer'; let heel = 0; let said = null; let told = 0; let at2 = null; let at3 = null;
  for (let t = 0; t < seconds; t += dt) {
    const o = seen.see({ twa: b.twa, u: b.u }, dt);
    if (obey) { // il ne fait que ce que disent les messages, 1 s après leur apparition
      told = s.notice === said ? told + dt : 0; said = s.notice;
      if (told > 1 && said === 'back') { s.loosen(true); s.steer((o.u < -0.2 ? -1 : 1) * (o.twa > 0 && o.twa < 100 * DEG ? -1 : 1)); stage = 'abattre'; }
      if (told > 1 && said === 'steady' && stage === 'abattre') { s.steer(null); stage = 'attendre'; at2 = t; }
      if (told > 1 && said === 'trim' && stage === 'attendre') { s.loosen(false); s.course = base; stage = 'reprendre'; at3 = t; }
    } else if (stage === 'choquer' && t > 0.7) { s.loosen(true); s.steer(1); stage = 'abattre'; }
    if (!obey && stage === 'abattre') { s.steer((o.u < -0.2 ? -1 : 1) * (o.twa > 0 && o.twa < 100 * DEG ? -1 : 1)); // abattre : le sens de barre change avec le bord, et en marche arrière
      if (o.twa > 100 * DEG && o.twa < 150 * DEG) { s.steer(null); s.course = base; s.loosen(false); stage = 'reprendre'; } }
    s.step(dt); heel = Math.max(heel, Math.abs(b.heel) / DEG);
    if ((stage === 'reprendre' || (obey && stage === 'choquer' && t > 3)) && // sans message, le bateau est revenu seul
      Math.abs(wrap(b.heading - base)) < 10 * DEG && b.u > 0.8 * ref * KNOT) return { t, heel, at2, at3 };
  }
  return { t: null, heel, at2, at3, stage, twa: b.twa / DEG, u: b.u / KNOT, side: b.side };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [part, parts, tws = 20, obey = 0] = process.argv.slice(2).map(Number); const out = []; let i = 0;
  for (const twa of [110, 120]) for (const at of [-10, -30, -50, -70, -90, -120]) for (const kn of [-3, 0, 4]) for (const draw of [1, 2, 3, 4]) if (i++ % parts === part) out.push({ twa, at, kn, draw, ...(({ twa: end, ...r }) => ({ ...r, end }))(escape({ twa, at, kn, draw, tws, obey: obey === 1 })) });
  console.log(JSON.stringify(out));
}
