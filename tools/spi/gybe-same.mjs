// Empreinte de tout l'état, pas à pas : empannage commandé sans interruption, ou à la barre seule. node tools/spi/gybe-same.mjs <commande|barre> <vent> <angle signé>
import { createHash } from 'node:crypto'; import { start } from './run.mjs'; import { SPI } from '../../src/data/spinnaker.js'; import { DEG, wrap } from '../../src/sim/util.js';
const [kind, tws, twa] = [process.argv[2], +process.argv[3], +process.argv[4]]; const dt = 1 / 120; const out = []; let halts = 0;
for (let draw = 1; draw <= 4; draw++) {
  const h = createHash('sha256'); const s = start({ tws, twa: Math.abs(twa), draw, v: 6.5, options: { params: SPI } }); const b = s.boat; const p = b.spi;
  if (twa < 0) { b.heading = -b.heading; b.twa = -b.twa; b.side = -1; p.set = -1; s.course = b.heading; b.crewSide *= -1; b.boom = -b.boom; b.jibSide = -1; b.main.face = -1; }
  const old = p.set; let halt = false; const hold = (a) => s.steer(Math.max(-1, Math.min(1, (2 * wrap(b.twa - a * DEG) - 1.7 * b.r) / 0.6)));
  for (let t = 0; t < 30; t += dt) s.step(dt);
  if (kind === 'commande') s.turn();
  for (let t = 0; t < 70; t += dt) {
    if (kind === 'barre' && s.boat.spi.near >= 0 && (t === 0 || s.steering)) { hold(-old * 170); if (p.set !== old && p.near < 0.4) { s.steer(null); s.course = b.heading + b.twa + old * 140 * DEG; } }
    s.step(dt); halt ||= s.spiShift.halt && s.spiShift.paused === false && p.near > 0;
    h.update(Float64Array.of(b.x, b.z, b.u, b.v, b.r, b.heel, b.heading, b.boom, b.side, b.drive, p.near, p.set, p.sheet, p.fill, p.x, p.y, p.z, p.heelMoment, p.yawMoment));
  }
  halts += halt; out.push(h.digest('hex').slice(0, 10) + (halt ? '!' : '') + (p.set === old ? '(pas passé)' : ''));
}
console.log(kind, tws, twa, out.join(' '), halts ? `; ${halts} avec arrêt pour gîte` : '');
