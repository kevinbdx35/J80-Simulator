// Lots d'empannages : node tools/spi/gybe-all.mjs '<[[vent, angle, params, risée, moment], …]>' [tirages]
import { gybe, summary } from './gybe.mjs';
const WHEN = { passage: (b) => b.spi.near === 1, pris: (b) => b.spi.set === -1 && b.spi.near === 0, gv: (b) => b.side === -1, lof: (b) => b.side === -1 && Math.abs(b.twa) < 2.62 };
for (const [tws, twa, params = {}, up = 0, at = 'pris'] of JSON.parse(process.argv[2])) {
  const L = []; for (let k = 1; k <= +(process.argv[3] ?? 12); k++) L.push(gybe({ tws, twa, draw: k, params, up, when: WHEN[at] }));
  console.log(`${tws} nd ${twa}° ${JSON.stringify(params)}${up ? ` risée +${up * 100} % au moment « ${at} »` : ''} : ${summary(L)}`);
  L.forEach((r, i) => { if (r.t === null || r.skip) console.log('   NON', i + 1, r.skip ? 'départ raté' : JSON.stringify(r.now), r.tpass); });
}
