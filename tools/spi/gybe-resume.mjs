// Continuité à chaque changement d'ordre pendant l'empannage : pause puis reprise, annulation, deux annulations, « Choquer tout » puis reprise, arrêt pour gîte.
// Position du point d'écoute (m, sur son trajet) et efforts du spi, d'un pas à l'autre. node tools/spi/gybe-resume.mjs <vent> <angle signé> [tirages] [pas par seconde] [genres]
import { start } from './run.mjs'; import { SPI } from '../../src/data/spinnaker.js'; import { DEG } from '../../src/sim/util.js';
const [tws, twa, draws = 1, rate = 120] = process.argv.slice(2, 6).map(Number); const kinds = (process.argv[6] ?? 'pause,annule,double,choque').split(','); const dt = 1 / rate;
/** Gestes du panneau, par leur état. */
export const STEPS = { abattre: (p, b, old) => p.set === old && p.near > 0.1, ecoute: (p, b, old) => p.set === old && p.near > 0.6, etai: (p, b, old) => p.set === old && p.near > 0.97, voile: (p, b, old) => p.set !== old && b.side === old, reprendre: (p, b, old) => p.set !== old && b.side !== old && p.near < 0.4 && p.near > 0, regonfler: (p, b, old) => p.set !== old && b.side !== old && p.near === 0 };
const K = ['x', 'y', 'heelMoment', 'yawMoment'];
for (const kind of kinds) for (const step in STEPS) {
  const worst = { m: 0, x: 0, y: 0, heelMoment: 0, yawMoment: 0 }; let free = { m: 0 }; let back = 0; let missed = 0; let slow = 0;
  for (let draw = 1; draw <= draws; draw++) for (const rest of kind === 'annule' ? [0] : [1, 4, 15]) {
    const s = start({ tws, twa: Math.abs(twa), draw, v: 6.5, options: { params: SPI } }); const b = s.boat; const p = b.spi;
    if (twa < 0) { b.heading = -b.heading; b.twa = -b.twa; b.side = -1; p.set = -1; s.course = b.heading; b.crewSide *= -1; b.boom = -b.boom; b.jibSide = -1; b.main.face = -1; }
    for (let t = 0; t < 30; t += dt) s.step(dt);
    const old = p.set; let act = 0; let done = null; let last = null; s.turn();
    for (let t = 0; t < 150; t += dt) {
      if (act === 0 && STEPS[step](p, b, old)) { act = t || dt; if (kind === 'pause') s.holdGybe(true); else if (kind === 'choque') s.loosen(true); else s.cancelGybe(); }
      else if (act > 0 && t > act + rest && kind !== 'annule' && done === null) { done = t; if (kind === 'pause') s.holdGybe(false); else if (kind === 'choque') s.loosen(false); else s.cancelGybe(); }
      if (act === 0 && !s.maneuver) break;
      s.step(dt);
      const now = { m: SPI.clewPath * p.set * (1 - p.near), ...Object.fromEntries(K.map((k) => [k, p[k]])) };
      if (last) { const near = act > 0 && (t < act + 2 * dt || (done !== null && t < done + 2 * dt)); for (const k in now) { const d = Math.abs(now[k] - last[k]); if (near) worst[k] = Math.max(worst[k], d); if (k === 'm') free.m = Math.max(free.m, d); } }
      last = now;
      if (act > 0 && !s.maneuver && p.near === 0 && p.fill > 0.8 && b.side === p.set) { back++; slow = Math.max(slow, t - (done ?? act)); act = -1; break; }
    }
    if (act === 0) missed++; else if (act > 0) back += 0;
  }
  const all = draws * (kind === 'annule' ? 1 : 3) - missed;
  console.log(`${tws} nd ${twa}° ${kind} pendant « ${step} » : regonflés ${back}/${all}, pire ${slow.toFixed(0)} s ; au changement d'ordre, point d'écoute ${worst.m.toFixed(3)} m, efforts ${K.map((k) => worst[k].toFixed(1)).join(' / ')} (N, N, N·m, N·m) ; plus grand pas de tout le reste ${free.m.toFixed(3)} m`);
}
