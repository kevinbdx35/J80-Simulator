// Continuité des forces : plus grande variation en un pas, pendant chaque changement d'état du spi. Divisée par deux avec le pas, elle est
// une pente ; inchangée, un saut. node tools/spi/continuity.mjs <vent> <pas par seconde> <tirages>
import { start } from './run.mjs';
import { DEG } from '../../src/sim/util.js';

const KEYS = { poussée: (b) => b.drive, latérale: (b) => b.sideForce, 'spi, poussée': (b) => b.spi?.x ?? 0, 'spi, latérale': (b) => b.spi?.y ?? 0 };
/** Une séquence complète. @returns {événement: {force: [variation max (N), instant]}} */
export function sequence({ tws, n, draw }) {
  const s = start({ tws, twa: 110, v: 7, draw, spi: false }); const b = s.boat; const dt = 1 / n; const out = {}; let last = null; let t = 0;
  const run = (name, seconds, stop) => {
    const r = name ? out[name] ??= Object.fromEntries(Object.keys(KEYS).map((k) => [k, [0, 0]])) : null;
    for (let i = 0; i < Math.round(seconds * n); i++) {
      s.step(dt); t += dt;
      const now = Object.fromEntries(Object.entries(KEYS).map(([k, f]) => [k, f(b)]));
      if (r) for (const k in now) { const d = Math.abs(now[k] - last[k]); if (d > r[k][0]) r[k] = [d, t, b.twa / DEG, b.side, b.spi?.on]; }
      last = now;
      if (stop?.()) break;
    }
  };
  run(null, 15); run('sans spi', 10);
  const away = s.course - 30 * DEG; s.course = away; run(null, 6); // hissé à 140°, puis retour à 110°
  s.askSpi(true); run('hissage', 80, () => !s.spiWork.goal); s.course = away + 30 * DEG;
  run('spi établi', 10);
  s.assist.spi = false; const { sheet } = b.spi; b.spi.order = 9.4; run('dégonflement', 8);
  b.spi.order = sheet; run('regonflement', 16);
  s.assist.spi = true; s.loosen(true); run('choquer tout', 6); s.loosen(false); run('reprise', 14);
  s.course = away; run(null, 8); s.askSpi(false); run('affalage', 80, () => !s.spiWork.goal); out.down = b.spi === null;
  s.askSpi(true); run(null, 80, () => b.spi.hoist > 0.6); s.askSpi(false); run('annulation à mi-drisse', 80, () => !s.spiWork.goal);
  s.setSpi(80); s.course = away + 30 * DEG; run(null, 14);
  s.steer(1); run('passage à contre', 25, () => b.twa < -60 * DEG); s.steer(0); run('passage à contre', 3); out.aback = b.side !== b.spi.set; // barre à fond vers le vent
  s.loosen(true); s.steer(1); run('retour du bon bord', 25, () => b.side === b.spi.set && b.twa > 100 * DEG); // abattre et empanner
  // Le même passage, imposé : le bateau tourne à 15°/s, spi plein, du largue jusqu'à l'autre bord, puis revient. Il réussit à tous les vents.
  const f = start({ tws, twa: 110, v: 7, draw }); const g = f.boat; 
  const turn = (name, seconds, rate) => { let was = null; const r = out[name] ??= Object.fromEntries(Object.keys(KEYS).map((k) => [k, [0, 0]])); for (let i = 0; i < Math.round(seconds * n); i++) { g.r = rate * DEG; f.step(dt); const now = Object.fromEntries(Object.entries(KEYS).map(([k, h]) => [k, h(g)])); if (was) for (const k in now) { const d = Math.abs(now[k] - was[k]); if (d > r[k][0]) r[k] = [d, i * dt, g.twa / DEG]; } was = now; } };
  for (let i = 0; i < 15 * n; i++) f.step(dt);
  turn('à contre, imposé', 12, 15); out.forced = g.side !== g.spi.set && g.twa < 0; turn('retour, imposé', 12, -15);
  out.fin = b.twa / DEG; return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [tws, n, ...draws] = process.argv.slice(2).map(Number); console.log(JSON.stringify({ tws, n, draws: draws.map((draw) => sequence({ tws, n, draw })) }));
}
