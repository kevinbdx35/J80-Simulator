// Rafale de + 30 % en 1 s, tenue 20 s, eau plate, cap tenu par le barreur. Équipier d'écoute figé, normal, ou en retard.
import { STEP } from './run.mjs'; import { createSpi } from '../../src/sim/boat/spinnaker.js'; import { SpiCrew } from '../../src/sim/boat/spi-crew.js';
import { Helmsman } from '../../src/sim/boat/assist.js'; import { Crew } from '../../src/sim/boat/crew.js'; import { J80 } from '../../src/data/j80.js';
import { stepBoat } from '../../src/sim/boat/boat.js'; import { createBoat, createControls } from '../../src/sim/boat/state.js'; import { DEG, KNOT, clamp, wrap } from '../../src/sim/util.js';
export function gust({ tws, twa, who, step = STEP, hold = 20, up = 0.3 }) {
  const b = createBoat({ heading: -twa * DEG, u: 7.5 * KNOT, crewSide: 1 }); const c = createControls(); b.spi = createSpi(75);
  const spi = who === 'figé' ? null : new SpiCrew(undefined, { late: who === 'retard' ? 3 : 1 });
  const crew = new Crew(J80.regate); const helm = new Helmsman(J80.regate); b.tws = tws * KNOT; b.twa = twa * DEG; crew.prepare(b, c, tws * KNOT);
  const first = new SpiCrew(undefined, { bear: false }); // avant la rafale, réglage normal pour tous
  const r = { max: 0, before: 0, off: 0, eased: 0, t40: null, v: 0 };
  for (let t = 0; t < 60 + hold; t += step) {
    const g = 1 + up * clamp(t - 60, 0, 1); const wind = { speed: tws * KNOT * g, dir: 0 };
    if (t > 0 && t < 60) first.update(b, step, -twa * DEG); else if (t >= 60 && spi) { if (!spi.on) { Object.assign(spi, { level: first.level, on: true }); } spi.update(b, step, -twa * DEG); }
    crew.trim(b, c, step); crew.hike(b, c, step, null);
    c.helm = helm.steer(b, spi ? spi.course(b, -twa * DEG) : -twa * DEG, step); stepBoat(b, c, { wind }, step);
    const h = Math.abs(b.heel) / DEG; if (t < 60) { r.before = h; continue; }
    if (h > r.max) r.max = h; if (h > 40) r.t40 ??= t - 60;
    r.off = Math.max(r.off, wrap(b.heading + twa * DEG) / DEG); r.eased = Math.max(r.eased, b.spi.delta);
  }
  r.v = b.u / KNOT; r.end = Math.abs(b.heel) / DEG; return r;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const f = (v) => (v == null ? '–' : v.toFixed(1));
  for (const [w, a] of [[12, 110], [16, 110], [20, 110], [12, 120], [16, 120], [20, 120], [14, 90]]) for (const who of ['figé', 'sans abattée', 'normal', 'retard']) { const r = gust({ tws: w, twa: a, who }); console.log(`${a}/${w} +30 %`, who.padEnd(13), 'gîte avant', f(r.before), 'max', f(r.max), 'fin', f(r.end), 'lof max', f(r.off), '> 40° après', f(r.t40), 's, écoute', f(r.eased), 'm, V', f(r.v)); }
  for (const s of [60, 120, 240, 480]) { const r = gust({ tws: 16, twa: 110, who: 'normal', step: 1 / s }); console.log('pas 1/' + s, 'gîte max', r.max.toFixed(3), 'fin', r.end.toFixed(3), 'V', r.v.toFixed(4)); }
}
