// Même empannage, pas de calcul divisé par deux. node tools/spi/gybe-step.mjs <vent> [tirages]
import { gybe, summary } from './gybe.mjs';
for (const n of [120, 240]) { const L = []; for (let k = 1; k <= +(process.argv[3] ?? 6); k++) L.push(gybe({ tws: +process.argv[2], draw: k, dt: 1 / n })); console.log(`${process.argv[2]} nd, pas 1/${n} : ${summary(L)}`); }
