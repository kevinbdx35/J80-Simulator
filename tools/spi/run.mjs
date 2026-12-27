// Bateau complet sous spi. `game` : équipage Régate, mer et risées du simulateur, 6 minutes après 60 s de mise en route.
// `steady` : vent constant et mer de référence du bassin d'essai, barreur parfait, écoute tenue par le même équipier.
import { Simulation } from '../../src/sim/simulation.js';
import { SPI } from '../../src/data/spinnaker.js';
import { createSpi } from '../../src/sim/boat/spinnaker.js';
import { SpiCrew } from '../../src/sim/boat/spi-crew.js';
import { Helmsman, autoCrew, autoTrim } from '../../src/sim/boat/assist.js';
import { stepBoat } from '../../src/sim/boat/boat.js';
import { createBoat, createControls } from '../../src/sim/boat/state.js';
import { DEG, KNOT, wrap } from '../../src/sim/util.js';
import { referenceSea } from '../bench.mjs';

export const STEP = 1 / 120;
const TRY = JSON.parse(process.env.ESSAI ?? '{}'); // valeurs d'essai du spi : ESSAI='{"byClew":false}'
const apparent = (w, a, v) => Math.atan2(w * Math.sin(a * DEG), w * Math.cos(a * DEG) + v) / DEG;

export function start({ tws, twa, draw = 1, v = 6, puff = 0.8, spi = true, options = {} }) {
  const s = new Simulation({ windFrom: 0, knots: tws, puff });
  s.wind.time = draw * 23; s.waves.time = draw * 12;
  const b = s.boat;
  b.heading = -twa * DEG; b.twa = twa * DEG; b.u = v * KNOT * 0.9; s.course = b.heading; b.crewSide = 0.5;
  if (spi) s.setSpi(apparent(tws, twa, v), { ...options, params: { ...(options.params ?? SPI), ...TRY } });
  s.crew.prepare(b, s.controls, tws * KNOT);
  return s;
}
export function game({ seconds = 360, warm = 60, ...o }) {
  const s = start(o); const b = s.boat;
  const r = { v: 0, vmc: 0, heel: 0, max: 0, twa: 0, awa: 0, aws: 0, ease: 0, x: 0, main: 0, res: 0, broach: 0, capsize: 0, over: 0, spiX: 0, spiY: 0, events: [], n: 0 };
  let out = false; let event = null; // départ au lof en cours
  for (let t = 0; t < warm + seconds; t += STEP) {
    s.step(STEP);
    const h = Math.abs(b.heel) / DEG;
    r.max = Math.max(r.max, h);
    if (h > 60) r.capsize += STEP;
    const away = Math.abs(wrap(b.heading - s.course)) > 25 * DEG;
    if (away && !out) r.broach++;
    if (h > 90) r.over += STEP;
    if (away && !event) r.events.push(event = { at: t, heel: 0, low: 99, back: null });
    if (event) {
      event.heel = Math.max(event.heel, h); event.low = Math.min(event.low, b.u / KNOT);
      if (Math.abs(wrap(b.heading - s.course)) < 10 * DEG && b.u > 0.8 * (o.v ?? 6) * KNOT) { event.back = t - event.at; event = null; }
    }
    out = away;
    if (t < warm) continue;
    r.v += Math.hypot(b.u, b.v) / KNOT; r.heel += h; r.twa += Math.abs(b.twa) / DEG; r.awa += Math.abs(b.awa) / DEG; r.aws += b.aws / KNOT;
    r.ease += s.spiCrew?.level ?? 0; r.x += b.drive; r.spiX += b.spi?.x ?? 0; r.spiY += Math.abs(b.spi?.y ?? 0); r.res += b.resistance; r.n++;
  }
  for (const k of ['v', 'heel', 'twa', 'awa', 'aws', 'ease', 'x', 'spiX', 'spiY', 'res']) r[k] /= r.n;
  return r;
}
export function steady({ tws, twa, v = 6, seconds = 90, params = SPI, ease = true, sheet = null }) {
  const b = createBoat({ heading: -twa * DEG, u: v * KNOT * 0.9, crewSide: 1 }); const c = createControls();
  b.spi = createSpi(apparent(tws, twa, v), params);
  const crew = new SpiCrew(undefined, { bear: false, ease, params }); const helm = new Helmsman();
  const wind = { speed: tws * KNOT, dir: 0 }; const sea = referenceSea(tws, twa);
  const r = { v: 0, heel: 0, max: 0, twa: 0, ease: 0, x: 0, spiX: 0, spiY: 0, spiZ: 0, res: 0, beta: 0, helm: 0, n: 0 };
  for (let t = 0; t < seconds; t += STEP) {
    autoTrim(b, c, STEP); autoCrew(b, c);
    if (t > 0) crew.update(b, STEP, -twa * DEG);
    if (sheet !== null) b.spi.order = sheet;
    c.helm = helm.steer(b, -twa * DEG, STEP);
    stepBoat(b, c, { wind, sea }, STEP);
    if (t < seconds - 15) continue;
    const h = Math.abs(b.heel) / DEG; r.max = Math.max(r.max, h);
    r.v += Math.hypot(b.u, b.v) / KNOT; r.heel += h; r.twa += Math.abs(b.twa) / DEG; r.ease += crew.level; r.x += b.drive; r.spiX += b.spi.x; r.spiY += Math.abs(b.spi.y); r.spiZ += b.spi.z; r.res += b.resistance; r.beta += b.spi.beta; r.helm += -b.side * b.rudder / DEG; r.n++;
  }
  for (const k of Object.keys(r)) if (k !== 'n' && k !== 'max') r[k] /= r.n;
  return r;
}
