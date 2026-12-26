// Mer et vent : la hauteur des vagues suit le vent moyen, en route comme après « Repartir ».
import assert from 'node:assert/strict';
import test from 'node:test';
import { Simulation } from '../src/sim/simulation.js';
import { KNOT } from '../src/sim/util.js';

const STEP = 1 / 120;
const start = (knots, puff = 0.8) => new Simulation({ windFrom: 270, knots, puff });
const run = (s, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += STEP) { s.step(STEP); each(); } };
/** Hauteur significative (m) : quatre écarts-types de la surface. */
const height = (s) => 4 * Math.sqrt(s.waves.k.reduce((sum, w) => sum + (w.a * w.a) / 2, 0));
const mean = (s) => s.wind.baseSpeed / KNOT;
const near = (a, b, gap, what = '') => assert.ok(Math.abs(a - b) < gap, `${what} ${a} pour ${b}`);

test('la mer grossit avec le vent : 0,36 m à 8 nœuds, 0,47 à 12, 0,70 à 20 ; au-delà elle ne grossit plus (limite du modèle)', () => {
  const [a, b, c, d] = [8, 12, 20, 25].map((knots) => height(start(knots)));
  near(a, 0.355, 0.005);
  near(b, 0.47, 0.005);
  near(c, 0.7, 0.005);
  assert.equal(d, c);
});

for (const [from, to] of [[12, 8], [8, 12], [12, 20], [12, 25], [25, 8]]) {
  test(`de ${from} à ${to} nœuds en route : la mer suit, sans saut, et finit comme si le bateau était parti dans ce vent`, () => {
    const s = start(from);
    run(s, 5);
    s.wind.shift(270, to, 0.8);
    const same = s.waves.k.map((w) => [w.x, w.z, w.w, w.p]);
    const sign = Math.sign(to - from);
    let [last, surface] = [height(s), s.waves.height(s.boat.x, s.boat.z)];
    run(s, 180, () => {
      const [h, z] = [height(s), s.waves.height(s.boat.x, s.boat.z)];
      assert.ok((h - last) * sign >= 0 && Math.abs(h - last) < 1e-3, 'progressif, dans un seul sens');
      assert.ok(Math.abs(z - surface) < 0.04, 'la surface ne saute pas sous le bateau');
      [last, surface] = [h, z];
    });
    assert.deepEqual(s.waves.k.map((w) => [w.x, w.z, w.w, w.p]), same, 'seule la hauteur change');
    near(mean(s), to, 0.05, 'vent');
    near(height(s), height(start(to)), 0.003, 'mer');
    s.waves.k.forEach((w, i) => near(s.waves.uniform[i * 4 + 3], w.a, 1e-6, 'mer dessinée'));
  });
}

test('« Repartir » pendant un changement de vent : vent et mer sont aussitôt ceux demandés', () => {
  for (const to of [8, 20, 25]) {
    const s = start(12);
    s.wind.shift(270, to, 0.8);
    run(s, 3);
    assert.ok(Math.abs(mean(s) - to) > 1, 'le changement est encore en cours');
    s.reset();
    near(mean(s), to, 1e-9, 'vent');
    near(s.steadyWind / KNOT, to, 1e-9, 'vent ressenti');
    assert.deepEqual([...s.waves.uniform], [...start(to).waves.uniform]);
    run(s, 10);
    near(mean(s), to, 1e-9);
    assert.equal(height(s), height(start(to)));
  }
});

test('risées et oscillations du vent ne creusent pas la mer', () => {
  const s = start(15, 1.5);
  const before = height(s);
  run(s, 60, () => assert.equal(height(s), before));
});

test('le vent que sent le bateau est celui du plan d’eau, vent moyen changé ou non', () => {
  const s = start(12);
  s.wind.shift(270, 20, 0.8);
  run(s, 120, () => assert.equal(s.boat.tws, s.env.wind.speed));
  let [sum, n] = [0, 0];
  run(s, 120, () => { sum += s.boat.tws / KNOT; n++; });
  near(sum / n, 20, 1.5);
});

test('à vent changé en route, le bateau va aussi vite que s’il était parti dans ce vent', () => {
  const speed = (s) => {
    let [sum, n] = [0, 0];
    run(s, 60, () => { sum += Math.hypot(s.boat.u, s.boat.v) / KNOT; n++; });
    return sum / n;
  };
  for (const to of [8, 20]) {
    const [moved, fresh] = [start(12, 0), start(to, 0)];
    moved.wind.shift(270, to, 0);
    for (const s of [moved, fresh]) run(s, 150);
    near(speed(moved), speed(fresh), 0.12, `${to} nœuds`);
  }
});
