// Empannages sous spi. node tools/spi/gybe.mjs <vent> <angle> <tirages> [paramètres JSON] [risée 0.4] [trace]
import { start } from './run.mjs';
import { SPI } from '../../src/data/spinnaker.js';
import { DEG, KNOT } from '../../src/sim/util.js';

/** `up` : risée lancée quand `when(b)` devient vrai, montée 1 s, tenue 15 s. */
export function gybe({ tws, twa = 140, draw = 1, params = {}, up = 0, when = null, dt = 1 / 120, trace = false, act = null, limit = 150 }) {
  const s = start({ tws, twa, draw, v: 6.5, options: { params: { ...SPI, ...params } } }); const b = s.boat;
  let boost = 1; const sample = s.wind.sample.bind(s.wind); s.wind.sample = (x, z, y, o) => { const r = sample(x, z, y, o); o.speed *= boost; return r; };
  for (let t = 0; t < 45; t += dt) s.step(dt);
  const r = { ready: b.spi.fill, v0: b.u / KNOT, vmin: 99, heel: 0, lof: 0, t: null, passed: null, tpass: null, tmain: null, full: null, etai: null, refill: null, back: null, end: null };
  if (b.side !== b.spi.set) return { ...r, skip: true };
  const aim = Math.min(160, Math.max(120, Math.abs(b.twa) / DEG)); s.turn(); let gust = null; let settled = 0; let last = 0; let state = {};
  for (let t = 0; t < limit; t += dt) {
    if (up && gust === null && when(b, s, t)) gust = t;
    boost = gust === null ? 1 : 1 + up * Math.min(1, Math.max(0, t - gust), Math.max(0, 16 - t + gust));
    act?.(s, t, state);
    s.step(dt);
    r.vmin = Math.min(r.vmin, b.u / KNOT); r.heel = Math.max(r.heel, Math.abs(b.heel) / DEG);
    if (b.spi.set === -1 && r.tpass === null) { r.tpass = t; r.passed = b.spi.passed; r.awa = b.awa / DEG; }
    if (b.side === -1) r.tmain ??= t;
    if (b.spi.near === 1) r.etai ??= t;
    if (r.tpass !== null && b.spi.set === -1 && b.spi.fill > 0.8) r.refill ??= t - r.tpass;
    if (!s.maneuver && b.spi.set === -1) r.end ??= t;
    if (r.tmain !== null) { const o = aim - Math.abs(b.twa) / DEG; if (o > 25) { if (!last) r.lof++; last = 1; } else if (o < 10) last = 0; } // plus de 25° au-dessus de la route, manœuvre comprise
    if (r.end !== null && b.spi.fill > 0.8) r.full ??= t;
    if (trace && Math.floor(t / 2) !== Math.floor((t - dt) / 2)) console.log(t.toFixed(0), 'twa', (b.twa / DEG).toFixed(0), 'awa', (b.awa / DEG).toFixed(0), 'aws', (b.aws / KNOT).toFixed(1), 'V', (b.u / KNOT).toFixed(1), 'gîte', (b.heel / DEG).toFixed(0), 'near', b.spi.near.toFixed(2), 'fill', b.spi.fill.toFixed(2), 'set', b.spi.set, 'side', b.side, 'écoute', b.spi.sheet.toFixed(1), 'to', b.spi.to, s.maneuver ? 'man' : '');
    if (r.full !== null && !act && t > r.full + 20) break;
  }
  r.t = r.full; r.now = { twa: b.twa / DEG, v: b.u / KNOT, near: b.spi?.near, set: b.spi?.set, side: b.side, fill: b.spi?.fill, man: !!s.maneuver }; return r;
}
export function summary(L) {
  const ok = L.filter((r) => r.t !== null); const m = (f, A = L) => (A.length ? A.reduce((q, r) => q + f(r), 0) / A.length : NaN); const M = (f) => Math.max(...L.map(f)); const P = L.filter((r) => r.passed);
  return `réussis ${ok.length}/${L.length} ; à l'étai ${m((r) => r.etai, P).toFixed(1)} s ; AVANT PASSAGE ${m((r) => r.tpass, P).toFixed(1)} s (pire ${Math.max(...P.map((r) => r.tpass)).toFixed(1)}) ; REGONFLEMENT ${m((r) => r.refill, ok).toFixed(1)} s (pire ${Math.max(...ok.map((r) => r.refill)).toFixed(1)}) ; au cap ${m((r) => r.end, ok).toFixed(0)} s ; regonflé ${m((r) => r.t, ok).toFixed(0)} s (pire ${Math.max(...ok.map((r) => r.t)).toFixed(0)}) ; V ${m((r) => r.v0).toFixed(1)}→${m((r) => r.vmin).toFixed(1)} (pire ${Math.min(...L.map((r) => r.vmin)).toFixed(1)}) ; gîte ${m((r) => r.heel).toFixed(0)}° (pire ${M((r) => r.heel).toFixed(0)}) ; lof ${L.reduce((q, r) => q + r.lof, 0)}`
    + (P.length ? ` ; au changement |force| ${M((r) => (r.passed ? Math.hypot(r.passed.x, r.passed.y, r.passed.z) : 0)).toFixed(0)} N, gîte ${M((r) => (r.passed ? Math.abs(r.passed.heelMoment) : 0)).toFixed(0)} N·m, lacet ${M((r) => (r.passed ? Math.abs(r.passed.yawMoment) : 0)).toFixed(0)} N·m` : '');
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [tws, twa, n, params = '{}', up = 0, trace] = process.argv.slice(2);
  const L = []; for (let k = 1; k <= +n; k++) L.push(gybe({ tws: +tws, twa: +twa, draw: k, params: JSON.parse(params), up: +up, when: (b) => b.spi.set === -1 && b.spi.near === 0, trace: !!trace }));
  console.log(`${tws} nd ${twa}° ${params} risée ${up} : ${summary(L)}`); for (const r of L) if (r.t === null) console.log('  NON', JSON.stringify(r.now), r.tpass);
}
