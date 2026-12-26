// Grand-voile pleine surface : puissance, gîte et dépuissancement, de 8 à 25 nœuds.
import assert from 'node:assert/strict';
import test from 'node:test';
import { JIB_POLAR } from '../src/data/j80.js';
import { hullResistance } from '../src/sim/boat/hydro.js';
import { TRIMS } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';
import { sail } from '../tools/bench.mjs';

const WINDS = [8, 12, 15, 18, 20, 25];
const upwind = WINDS.map((tws) => sail({ tws, twa: 45, seconds: 45 }));

/** Vitesse moyenne dans les vagues du simulateur, vent régulier, équipage parfait. */
function inWaves(knots, twa) {
  const s = new Simulation({ windFrom: 0, knots, puff: 0, level: null });
  s.wind.sample = (x, z, q, o) => Object.assign(o, { speed: knots * KNOT, dir: 0 });
  s.boat.heading = s.course = -twa * DEG;
  let sum = 0;
  for (let i = 0; i < 7200; i++) {
    s.step(1 / 120);
    if (i >= 3600) sum += s.boat.u;
  }
  return sum / 3600 / KNOT;
}

test('au près, la vitesse plafonne puis baisse, sans jamais s’emballer ni coucher le bateau', () => {
  const v = upwind.map((r) => r.speed);
  assert.ok(v[1] > v[0] + 0.4, 'de 8 à 12 nœuds, le bateau accélère');
  assert.ok(Math.max(...v) - v[2] < 0.15, 'dès 15 nœuds, presque plus de gain');
  assert.ok(v[5] < v[4] - 0.2, 'à 25 nœuds, trop de toile');
  upwind.forEach((r, i) => assert.ok(r.heel < 33, `${WINDS[i]} nœuds : ${r.heel.toFixed(0)}°`));
});

test('au travers et au grand largue, la vitesse grandit avec le vent', () => {
  for (const twa of [90, 135]) {
    const v = WINDS.map((tws) => sail({ tws, twa, seconds: 45 }).speed);
    for (let i = 1; i < v.length; i++) assert.ok(v[i] > v[i - 1], `${twa}°, ${WINDS[i]} nœuds`);
  }
});

test('dans les vagues du simulateur, les vitesses publiées sont tenues', () => {
  for (const [tws, twa] of [[8, 45], [12, 45], [12, 60], [16, 45], [20, 45], [20, 60]]) {
    const want = JIB_POLAR.find((p) => p[0] === tws && p[1] === twa)[2];
    const got = inWaves(tws, twa);
    assert.ok(Math.abs(got - want) < 0.25, `${tws} nœuds à ${twa}° : ${got.toFixed(2)} pour ${want}`);
  }
});

test('le réglage automatique ôte de la puissance quand le vent monte', () => {
  const [light, , , strong] = upwind.map((r) => r.controls);
  assert.ok(light.traveller > 0.3 && strong.traveller < -0.7);
  for (const k of ['backstay', 'cunningham', 'outhaul', 'vang']) assert.ok(strong[k] > light[k] + 0.3 && strong[k] > 0.6, k);
});

test('dans la brise, garder les réglages du petit temps couche le bateau, qui finit par partir au lof', () => {
  const trim = Object.fromEntries(TRIMS.map((k) => [k, upwind[0].controls[k]]));
  const full = sail({ tws: 15, twa: 45, trim, seconds: 45 });
  assert.ok(full.heel > upwind[2].heel + 8 && full.speed < upwind[2].speed - 0.5);
  // À 20 nœuds, plus de régime stable : la barre va d'une butée à l'autre et la vitesse s'effondre.
  const broach = sail({ tws: 20, twa: 45, trim, seconds: 45, average: 30 });
  assert.ok(broach.speed < upwind[4].speed - 2);
});

test('la gîte coûte peu à la carène : sa pénalité ne remplace pas l’effet des voiles', () => {
  assert.ok(hullResistance(3, 20 * DEG) / hullResistance(3, 0) < 1.1);
});
