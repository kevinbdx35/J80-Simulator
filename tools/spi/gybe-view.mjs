// Dessin de l'empannage sous spi : traversées, contacts et déplacement par image. node tools/spi/gybe-view.mjs <vent> <angle signé> <tirages> [rien|pause|annule|barre|choque]
import { start } from './run.mjs'; import { cloth, crossings, drawSpi, ropes, touches } from './cross.mjs'; import { DEG, wrap } from '../../src/sim/util.js';
const off = (p, line) => { let m = Infinity; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; const u = b.map((x, k) => x - a[k]); const w = p.map((x, k) => x - a[k]); const t = Math.min(1, Math.max(0, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1))); m = Math.min(m, Math.hypot(...w.map((x, k) => x - t * u[k]))); } return m; };
const [tws, twa, draws, what = 'rien'] = [+process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]]; const dt = 1 / 120;
const hold = (s, a) => s.steer(Math.max(-1, Math.min(1, (2 * wrap(s.boat.twa - a * DEG) - 1.7 * s.boat.r) / 0.6)));
const seen = {}; const near = {}; const worst = { toile: 0, écoute: 0 }; let frames = 0; let flips = 0;
for (let draw = 1; draw <= draws; draw++) for (const point of what === 'rien' || what === 'barre' ? [0] : (process.argv[6] ?? '0.3,0.6,0.85,1,-0.7,-0.3').split(',').map(Number)) {
  const s = start({ tws, twa: Math.abs(twa), draw, v: 6.5 }); const b = s.boat;
  if (twa < 0) { b.heading = -b.heading; b.twa = -b.twa; b.side = -1; b.spi.set = -1; s.course = b.heading; b.crewSide *= -1; b.boom = -b.boom; b.jibSide = -1; b.main.face = -1; }
  for (let t = 0; t < 30; t += dt) s.step(dt);
  const old = b.spi.set; let done = 0; let acted = 0; const was = new Float32Array(cloth.length); let rope = null; let set = old; worst.q = b.spi.set;
  if (what === 'barre') s.steer(-0.45 * Math.sign(b.twa)); else s.turn();
  for (let i = 0, t = 0; t < 55; i++, t = i / 60) {
    s.step(dt); s.step(dt); const p = b.spi; const at = p.set === old ? p.near : p.near - 1; // 0 à 1 avant, -1 à 0 après : -0,7 : revenu à 0,3...
if (what === 'barre' && b.twa * old < 0 && s.steering) { hold(s, -170 * old); if (p.set !== old && p.near < 0.4) { s.steer(null); s.course = b.heading + b.twa + old * 140 * DEG; } }
    if (point && !acted && (point > 0 ? p.set === old && p.near >= point : p.set !== old && p.near <= -point)) { acted = t; if (what === 'pause') s.holdGybe(true); else if (what === 'annule') s.cancelGybe(); else s.loosen(true); }
    if (acted && t > acted + 4 && acted > 0) { if (what === 'pause') s.holdGybe(false); if (what === 'choque') s.loosen(false); acted = -1; }
    const shown = b; worst.sautPhysique = Math.max(worst.sautPhysique ?? 0, i ? Math.abs(p.set * (1 - p.near) - worst.q) : 0); worst.q = p.set * (1 - p.near);
    if (i % 6 === 0) { for (const k of Object.keys(crossings(shown, t))) (seen[k] ??= []).push(`${draw}/${point} ${t.toFixed(1)}s near ${p.near.toFixed(2)} set ${p.set} side ${b.side} bôme ${(b.boom / DEG).toFixed(0)} fill ${p.fill.toFixed(2)}`); for (const k of touches()) near[k] = (near[k] ?? 0) + 1; frames++; } else drawSpi(shown, t);
    if (i > 0) { for (let n = 0; n < was.length; n += 3) { const d = Math.hypot(cloth[n] - was[n], cloth[n + 1] - was[n + 1], cloth[n + 2] - was[n + 2]); if (process.env.TRACE && d > 0.15) console.log(t.toFixed(2), n / 3, 'near', p.near.toFixed(3), 'fill', p.fill.toFixed(3), 'on', p.on.toFixed(3), 'sheet', p.sheet.toFixed(2), 'awa', (b.awa / DEG).toFixed(1), [...was.slice(n, n + 3)].map((x) => x.toFixed(2)).join(), '->', [...cloth.slice(n, n + 3)].map((x) => x.toFixed(2)).join()); if (d > worst.toile) { worst.toile = d; worst.où = `${draw}/${point} ${t.toFixed(2)}s near ${p.near.toFixed(2)} set ${p.set} side ${b.side} fill ${p.fill.toFixed(2)} pt ${n / 3} awa ${(b.awa / DEG).toFixed(0)}`; } } }
    if (p.set !== set) { flips++; let d = 0; for (let n = 0; n < was.length; n += 3) d = Math.max(d, Math.hypot(cloth[n] - was[n], cloth[n + 1] - was[n + 1], cloth[n + 2] - was[n + 2])); worst.bord = Math.max(worst.bord ?? 0, d); set = p.set; }
    { const now = shown.spi.set > 0 ? ropes : [ropes[1], ropes[0]]; if (rope) for (const k of [0, 1]) for (const q of now[k]) { const d = off(q, rope[k]); if (d > worst.écoute) { worst.écoute = d; worst.oùécoute = `${draw}/${point} ${t.toFixed(2)}s near ${p.near.toFixed(2)} set ${p.set} ${k}`; } } rope = now; }
    was.set(cloth);
    if (!s.maneuver && !done && p.set !== old && p.near === 0 && p.fill > 0.8 && acted <= 0) done = t; if (done && t > done + 3) break;
  }
}
const f = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]));
delete worst.q; console.log(`${tws} nd ${twa}° ${what} : ${frames} dessins, ${flips} changements de bord ; traversées ${Object.keys(seen).length ? JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [v.length, v[0], v.at(-1)]]))) : 'aucune'} ; contacts ${JSON.stringify(near)} ; déplacement par image ${JSON.stringify(f(worst))}`);
