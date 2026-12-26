// Effet du pas de calcul : équipage retiré (réglages, écoute et place tenus fixes), puis équipage complet.
import { createSpi } from '../../src/sim/boat/spinnaker.js'; import { autoTrim, Helmsman } from '../../src/sim/boat/assist.js';
import { stepBoat } from '../../src/sim/boat/boat.js'; import { createBoat, createControls } from '../../src/sim/boat/state.js'; import { DEG, KNOT, clamp } from '../../src/sim/util.js';
import { gust } from './gusts.mjs';
/** Commandes figées ; seul le barreur parfait tient le cap. Rafale de + 30 % à 20 s. */
export function fixed(step, tws = 12, twa = 120) {
  const b = createBoat({ heading: -twa * DEG, u: 4, crewSide: 1 }); b.spi = createSpi(80); b.spi.order = b.spi.sheet; const c = createControls({ mainSheet: 0.3, vang: 0.6, backstay: 0, cunningham: 0, outhaul: 0, traveller: 0 });
  for (const k of Object.keys(b.trim)) b.trim[k] = c[k];
  const helm = new Helmsman(); const r = { max: 0 };
  for (let i = 0, n = Math.round(40 / step); i < n; i++) { const t = i * step; const wind = { speed: tws * KNOT * (1 + 0.3 * clamp(t - 20, 0, 1)), dir: 0 }; c.helm = helm.steer(b, -twa * DEG, step); stepBoat(b, c, { wind }, step); r.max = Math.max(r.max, Math.abs(b.heel) / DEG); }
  r.v = b.u / KNOT; r.end = Math.abs(b.heel) / DEG; return r;
}
if (process.argv[1] === new URL(import.meta.url).pathname) for (const n of [60, 120, 240, 480, 960]) { const r = fixed(1 / n); const g = gust({ tws: 16, twa: 110, who: 'normal', step: 1 / n }); console.log(`1/${n}`.padEnd(6), 'équipage retiré : gîte max', r.max.toFixed(3), 'fin', r.end.toFixed(3), 'V', r.v.toFixed(4), '| complet : max', g.max.toFixed(2), 'V', g.v.toFixed(3)); }
