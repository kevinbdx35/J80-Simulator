// Banc de la voile seule : vent apparent uniforme imposé, sans grand-voile. Usage : node tools/spi/forces.mjs
import { SPI } from '../../src/data/spinnaker.js';
import { coefficients } from '../../src/sim/boat/spinnaker.js';
import { crewMoment, righting } from '../../src/sim/boat/hydro.js';
import { J80 } from '../../src/data/j80.js';
import { DEG, table } from '../../src/sim/util.js';
import { FORCES, HEELS, SHEET_X, SHEET_Y } from './points.mjs';

const H = J80.sails.effectiveHeight;
export const alone = (beta, delta, P = SPI) => coefficients(beta, delta, (table(P.lift, beta) * P.area) / (Math.PI * H * H), 1, P, {});
export function forceTable(P = SPI) {
  return FORCES.map((p) => {
    const k = alone(p.beta, p.delta, P); const s = P.area / p.area; const x = k.x * s; const y = k.y * s;
    const okX = p.rangeX ? x >= p.rangeX[0] && x <= p.rangeX[1] : Math.abs(x - p.x) <= p.tol * p.x + 1e-9;
    const okY = p.rangeY ? y >= p.rangeY[0] && y <= p.rangeY[1] : p.y === undefined ? null : Math.abs(y - p.y) <= (p.absY ?? p.tol * p.y) + 1e-9;
    return { ...p, simX: x, simY: y, okX, okY };
  });
}
/** Gîte d'équilibre, spi seul. `out` : part de l'équipage au rappel. */
export function heelAt(beta, v, delta, out, P = SPI, vertical = true) {
  const k = alone(beta, delta, P); const f = 0.5 * 1.225 * v * v * P.area;
  const K = f * (k.y * P.height - (vertical ? k.z * P.leeward : 0));
  for (let d = -30; d <= 60; d += 0.1) if (K <= -righting(d * DEG) + crewMoment(out, d * DEG)) return d;
  return null;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const f = (v, n = 2) => (v === undefined ? '–' : v.toFixed(n)); const m = (b) => (b === null ? '–' : b ? 'oui' : 'NON');
  console.log('point angle | X réf, simulé, écart, tenu | Y réf, simulé, écart, tenu');
  for (const p of forceTable()) console.log(p.id, p.beta, p.from, '|', f(p.x), f(p.simX), p.x ? `${((p.simX / p.x - 1) * 100).toFixed(0)} %` : p.rangeX, m(p.okX), '|', f(p.y), f(p.simY), p.y ? `${((p.simY / p.y - 1) * 100).toFixed(0)} %` : (p.rangeY ?? ''), m(p.okY));
  for (const [b, d, want] of SHEET_X) { const r = alone(b, d).x / alone(b, 0.07).x; console.log('écoute, poussée', b, d, want, f(r, 3), m(Math.abs(r - want) <= 0.06)); }
  for (const [b, d, want] of SHEET_Y) { const r = 0.46 * alone(b, d).y / alone(b, 0.07).y; console.log('écoute, latérale', b, d, want, f(r, 3), m(Math.abs(r - want) <= 0.04)); }
  for (const [id, b, v, want] of HEELS) for (const z of [true, false]) console.log(id, b, v, 'mesuré', want, z ? 'avec' : 'sans', 'force verticale : au rappel', f(heelAt(b, v, -0.1, 1, SPI, z) ?? NaN, 1), 'centré', f(heelAt(b, v, -0.1, 0, SPI, z) ?? NaN, 1));
  for (let b = 60; b <= 110; b += 5) { const k = alone(b, 0.07); console.log('angle', b, 'X', f(k.x, 3), 'Y', f(k.y, 3), 'Z', f(k.z, 3)); }
}
