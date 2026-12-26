// Bassin d'essai : tient un angle au vent réel et mesure la vitesse établie. Utilisé par les tests et par `npm run polar`.
import { stepBoat } from '../src/sim/boat/boat.js';
import { Helmsman, autoCrew, autoTrim } from '../src/sim/boat/assist.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { J80, REFERENCE_SEA } from '../src/data/j80.js';
import { STEP } from '../src/sim/clock.js';
import { DEG, KNOT, table, wrap } from '../src/sim/util.js';

/** Mer moyenne des vitesses publiées, exprimée comme celle du simulateur : un frein, sans mouvement. */
export function referenceSea(tws, twa) {
  const force = REFERENCE_SEA.newtons * table(REFERENCE_SEA.state, tws) * Math.max(0, Math.cos(twa * DEG));
  const { hull: H, sea: S } = J80;
  const head = force / (S.addedResistance * 1025 * 9.81 * ((H.beam * H.beam) / H.waterline) * 2);
  return { heave: 0, ahead: 0, abeam: 0, u: 0, v: 0, energy: 0, head };
}

/** `reef` : état du ris (reef.js), tenu tel quel. `calm` : eau plate au lieu de la mer de référence. @returns moyenne des dernières secondes : {speed (nœuds), heel, leeway, helm (degrés), vmg, state, controls} */
export function sail({ tws, twa, trim = null, crew = null, seconds = 60, average = 8, tweak = null, u = 2.5, env = {}, calm = false, reef = null, step = STEP }) {
  const b = createBoat({ heading: -twa * DEG, u, crewSide: 1 });
  const c = createControls(trim ?? {});
  if (trim) for (const k of Object.keys(b.trim)) b.trim[k] = c[k];
  if (reef) {
    Object.assign(b.reef, reef);
    Object.assign(c, { mate: reef.mate, halyard: reef.drop, tackHook: +reef.hooked, reefLine: reef.line });
  }
  const helmsman = new Helmsman();
  const wind = { speed: tws * KNOT, dir: 0 };
  const sea = calm ? undefined : referenceSea(tws, Math.abs(twa));
  const sum = { speed: 0, heel: 0, leeway: 0, helm: 0, n: 0 };
  for (let t = 0; t < seconds; t += step) {
    if (!trim) autoTrim(b, c, step);
    if (crew === null) autoCrew(b, c); else c.crew = crew;
    if (tweak) Object.assign(c, tweak);
    c.helm = helmsman.steer(b, wrap(b.heading + b.twa - twa * DEG), step);
    stepBoat(b, c, { wind, sea, ...env }, step);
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
