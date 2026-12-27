// Hissage puis affalage du spi, équipage Régate, mer et risées du jeu. node tools/spi/hoist.mjs <vents> <angles> <tirages> <essai JSON> [risée au pire moment : 1]
// Il hisse ; au bout de 90 s il renonce et affale. Au bout de 60 s d'affalage, il choque tout et abat à 150°. Un essai change des valeurs estimées : {"partial":0.7}.
import { start } from './run.mjs';
import { SPI } from '../../src/data/spinnaker.js';
import { DEG, KNOT, wrap } from '../../src/sim/util.js';

const DT = 1 / 120;
export function hoistAndDrop({ tws, twa, draw, params = {}, gust = 0, only = null }) {
  const s = start({ tws, twa, draw, v: 6.5, spi: false }); const b = s.boat; const base = s.course; const P = { ...SPI, ...params };
  const r = { tws, twa, draw }; let blow = 0; const { sample } = s.wind;
  if (gust) s.wind.sample = function (...a) { const w = sample.apply(this, a); w.speed *= 1 + gust * blow; return w; };
  const phase = (name, most, stop, each) => {
    const o = r[name] = { t: null, heel: 0, off: 0, tack: 0, capsize: 0, stuck: 0, halt: 0, hoist: 0 }; let out = false; const { side } = b; let t = 0;
    for (; t < most; t += DT) {
      each?.(t); s.step(DT);
      const h = Math.abs(b.heel) / DEG; o.heel = Math.max(o.heel, h); if (h > 60) o.capsize += DT;
      const away = Math.abs(wrap(b.heading - s.course)) > 25 * DEG; if (away && !out) o.off++; out = away;
      if (b.side !== side) o.tack = 1; if (s.spiWork.stuck) o.stuck += DT; if (s.spiWork.halt) o.halt += DT; if (b.spi) o.hoist = Math.max(o.hoist, b.spi.hoist);
      if (stop()) { o.t = t; break; }
    }
    return o;
  };
  // Risée d'essai : +40 % par exemple, montée en 1 s, 6 s, retombée en 2 s, à mi-drisse au hissage, foc et spi ensemble à l'affalage.
  const puff = (act) => { let at = null; return (t) => { if (at === null && s.spiWork.act === act && s.spiWork.order.act === act && (act !== 'hoist' || b.spi.hoist > 0.5)) at = t; const x = at === null ? -1 : t - at; blow = x < 0 || x > 9 ? 0 : x < 1 ? x : x < 7 ? 1 : (9 - x) / 2; }; };
  phase('avant', 20, () => false);
  if (only === 'drop') { s.setSpi(Math.abs(b.awa) / DEG, { params: P }); phase('établi', 15, () => false); } else {
    s.askSpi(true, P); phase('hisser', 90, () => !s.spiWork.goal, gust ? puff('hoist') : null); blow = 0;
    if (r.hisser.t !== null) phase('établi', 10, () => false);
  }
  s.askSpi(false); phase('affaler', 60, () => !s.spiWork.goal, gust ? puff('unfurl') : null); blow = 0;
  if (r.affaler.t === null) { s.loosen(true); s.steer(0); s.steer(null); s.course = wrap(b.heading + b.twa - b.side * 150 * DEG); phase('secours', 120, () => !s.spiWork.goal); s.loosen(false); s.course = base; }
  r.fin = b.spi === null; return r;
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
/** Une ligne par vent et angle. */
export function line(rs) {
  const g = (k) => rs.map((r) => r[k]).filter(Boolean); const f = (x, n = 0) => (Number.isFinite(x) ? x.toFixed(n) : '–');
  const say = (k) => { const a = g(k); const ok = a.filter((x) => x.t !== null); return `${k} ${ok.length}/${a.length} ${f(mean(ok.map((x) => x.t)))} s (max ${f(Math.max(...ok.map((x) => x.t)))}) gîte max ${f(Math.max(...a.map((x) => x.heel)))}° (moy ${f(mean(a.map((x) => x.heel)))}) lof ${a.reduce((n, x) => n + x.off, 0)} vir ${a.reduce((n, x) => n + x.tack, 0)} >60° ${a.filter((x) => x.capsize > 0).length}`; };
  const bad = g('hisser').filter((x) => x.t === null);
  return `${rs[0].tws} nd ${rs[0].twa}° | ${['hisser', 'affaler', 'secours'].filter((k) => g(k).length).map(say).join(' | ')}${bad.length ? ` | drisse arrêtée à ${bad.map((x) => (100 * x.hoist).toFixed(0)).join(',')} %` : ''} | spi rentré ${rs.filter((r) => r.fin).length}/${rs.length}`;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [winds, angles, draws, params = '{}', gust = '0', only = ''] = process.argv.slice(2); const list = (x) => x.split(',').map(Number);
  for (const tws of list(winds)) for (const twa of list(angles)) console.log(line(Array.from({ length: Number(draws) }, (_, i) => hoistAndDrop({ tws, twa, draw: i + 1, params: JSON.parse(params), gust: Number(gust), only }))));
}
