// Compare le simulateur aux vitesses publiées. Usage : npm run polar
import { JIB_POLAR } from '../src/data/j80.js';
import { sail } from './bench.mjs';

let sum = 0; let worst = 0; let bias = 0;
console.log('vent  angle  publié  simulé  écart   gîte  dérive  barre');
for (const [tws, twa, want] of JIB_POLAR) {
  const r = sail({ tws, twa });
  const e = r.speed - want;
  sum += Math.abs(e); bias += e; worst = Math.max(worst, Math.abs(e));
  console.log([tws, twa, want.toFixed(2), r.speed.toFixed(2), (e >= 0 ? '+' : '') + e.toFixed(2), r.heel.toFixed(1), r.leeway.toFixed(1), r.helm.toFixed(1)].map((v) => String(v).padStart(6)).join(' '));
}
const n = JIB_POLAR.length;
console.log(`écart moyen ${(sum / n).toFixed(2)} nd, biais ${(bias / n).toFixed(2)}, pire ${worst.toFixed(2)}`);
