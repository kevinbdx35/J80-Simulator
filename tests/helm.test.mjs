// Barreur automatique : cap moyen juste, sans emballement quand il ne peut pas l'atteindre ou qu'on change de bord.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80 } from '../src/data/j80.js';
import { Helmsman, autoTrim } from '../src/sim/boat/assist.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT, wrap } from '../src/sim/util.js';

const STEP = 1 / 120;
const start = (knots, twa, level = null) => {
  const s = new Simulation({ windFrom: 0, knots, puff: 0, level });
  s.boat.heading = s.course = -twa * DEG;
  return s;
};
const run = (s, seconds, each = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) {
    s.step(STEP);
    each();
  }
};
/** Écart moyen de cap (°). */
const drift = (s, seconds = 30) => {
  let [sum, n] = [0, 0];
  run(s, seconds, () => { sum += wrap(s.boat.heading - s.course) / DEG; n++; });
  return sum / n;
};

test('dans les vagues, le cap moyen est le cap demandé, sur les deux bords', () => {
  for (const [knots, twa] of [[15, 45], [20, 90], [25, -90], [20, 135]]) {
    const s = start(knots, twa);
    run(s, 40);
    assert.ok(Math.abs(drift(s)) < 0.4, `${knots} nœuds à ${twa}°`);
  }
});

test('après un virement ou un empannage : cap retrouvé, sans grande embardée', () => {
  for (const [knots, twa] of [[15, 45], [25, 45], [15, 140], [25, 140]]) {
    const s = start(knots, twa);
    run(s, 30);
    s.turn();
    run(s, 30, () => assert.ok(Math.abs(s.helmsman.bias) <= J80.helm.maxBias * DEG));
    assert.equal(s.maneuver, null);
    let far = 0;
    run(s, 20, () => { far = Math.max(far, Math.abs(wrap(s.boat.heading - s.course)) / DEG); });
    assert.ok(far < 6, `${knots} nœuds, ${twa}° : écart ${far.toFixed(1)}°`);
    assert.ok(Math.abs(drift(s)) < 0.4);
  }
});

test('barre en butée ou cap lointain : le décalage n’enfle pas', () => {
  const h = new Helmsman();
  const b = createBoat({ heading: 0 });
  for (let t = 0; t < 60; t += STEP) h.steer(b, 14.9 * DEG, STEP); // cap hors d'atteinte, bateau immobile
  assert.ok(h.bias < 3 * DEG && h.bias >= 0, `${(h.bias / DEG).toFixed(1)}°`);
  h.reset();
  for (let t = 0; t < 60; t += STEP) h.steer(b, 60 * DEG, STEP);
  assert.equal(h.bias, 0);
});

test('le décalage repart de zéro quand le joueur barre et quand le vent change de bord', () => {
  const s = start(20, 90);
  run(s, 40);
  assert.ok(Math.abs(s.helmsman.bias) > 1 * DEG);
  s.steer(0.1);
  s.step(STEP);
  assert.equal(s.helmsman.bias, 0);
  const h = new Helmsman();
  const b = createBoat({ heading: 0, side: 1 });
  for (let i = 0; i < 600; i++) h.steer(b, 3 * DEG, STEP);
  b.side = -1;
  h.steer(b, 0, STEP);
  assert.equal(h.bias, 0);
});

test('réglage selon North : progressif jusqu’à 20 nœuds, cunningham largué au portant, hale-bas choqué si le bateau gîte trop', () => {
  const at = (knots, awa, heel = 10) => {
    const b = createBoat({ tws: knots * KNOT, awa: awa * DEG, heel: heel * DEG });
    const c = createControls();
    autoTrim(b, c, STEP);
    return c;
  };
  for (const k of ['backstay', 'cunningham', 'vang']) {
    const v = [6, 10, 14, 18, 20, 25].map((kn) => at(kn, 28)[k]);
    assert.ok(v.every((x, i) => i === 0 || x >= v[i - 1]) && v[3] < 1 && v[4] === 1);
  }
  assert.equal(at(25, 90).cunningham, 0);
  assert.equal(at(25, 90).backstay, 0);
  assert.ok(at(25, 80, 27).vang < 0.05 && at(25, 80, 10).vang > 0.75);
  assert.ok(at(25, 150, 27).vang > 0.75, 'plein vent arrière, il tient la bôme');
});
