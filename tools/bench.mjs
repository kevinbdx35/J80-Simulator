// Bassin d'essai : tient un angle au vent réel et mesure la vitesse établie. Utilisé par les tests et par `npm run polar`.
import { stepBoat } from '../src/sim/boat/boat.js';
import { autoCrew, autoTrim, steerToWind } from '../src/sim/boat/assist.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { STEP } from '../src/sim/clock.js';
import { DEG, KNOT } from '../src/sim/util.js';

/** @returns moyenne des dernières secondes : {speed (nœuds), heel, leeway, helm (degrés), vmg, state, controls} */
export function sail({ tws, twa, trim = null, crew = null, seconds = 60, average = 8, tweak = null, u = 2.5, env = {}, step = STEP }) {
  const b = createBoat({ heading: -twa * DEG, u, crewSide: 1 });
  const c = createControls(trim ?? {});
  if (trim) for (const k of Object.keys(b.trim)) b.trim[k] = c[k];
  const wind = { speed: tws * KNOT, dir: 0 };
  const sum = { speed: 0, heel: 0, leeway: 0, helm: 0, n: 0 };
  for (let t = 0; t < seconds; t += step) {
    if (!trim) autoTrim(b, c, step);
    if (crew === null) autoCrew(b, c); else c.crew = crew;
    if (tweak) Object.assign(c, tweak);
    c.helm = steerToWind(b, twa * DEG);
    stepBoat(b, c, { wind, ...env }, step);
    if (t < seconds - average) continue;
    sum.speed += Math.hypot(b.u, b.v) / KNOT;
    sum.heel += Math.abs(b.heel) / DEG;
    sum.leeway += Math.abs(b.leeway) / DEG;
    sum.helm += (-b.side * b.rudder) / DEG; // positif : barre au vent, bateau ardent
    sum.n++;
  }
  const out = { state: b, controls: c };
  for (const k of ['speed', 'heel', 'leeway', 'helm']) out[k] = sum[k] / sum.n;
  out.vmg = out.speed * Math.cos((twa + out.leeway) * DEG); // route réelle, dérive comprise
  return out;
}
