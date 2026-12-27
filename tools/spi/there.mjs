// « Vous y êtes » : apparitions et disparitions en 30 minutes à cap constant, et changements d'angle conseillé. node tools/spi/there.mjs <vent> <tirage> <angle tenu>
import { start } from './run.mjs'; import { SpiTips } from '../../src/app/spi-status.js'; const [kn, draw, twa] = process.argv.slice(2).map(Number);
const s = start({ tws: kn, twa, draw, v: 6.5, spi: false }); const tips = new SpiTips(); const dt = 1 / 120; let was = null; let n = 0; let m = 0;
for (let t = 0, i = 0; t < 1800; t += dt, i++) { s.step(dt); if (i % 2) continue; tips.update(s, 2 * dt); const a = tips.advice; if (was && a) { if (a.angle !== was.angle) m++; else if (a.there !== was.there) n++; } was = a; }
console.log(`${kn} nd ${twa}° tirage ${draw} : ${n} changements de « vous y êtes » à conseil égal, ${m} de l'angle conseillé`);
