// Pas fixe : même résultat quelle que soit la cadence d'affichage.
import assert from 'node:assert/strict';
import test from 'node:test';
import { OPEN_SEA } from '../src/data/conditions.js';
import { FixedClock, STEP } from '../src/sim/clock.js';
import { Simulation } from '../src/sim/simulation.js';

const run = (fps, seconds) => {
  const sim = new Simulation(OPEN_SEA);
  for (let i = 0; i < fps * seconds; i++) sim.update(1 / fps);
  return sim;
};

test('30, 60 et 144 images/s donnent exactement la même mer et le même vent', () => {
  const ref = run(60, 20);
  for (const fps of [30, 144]) {
    const sim = run(fps, 20);
    assert.equal(sim.waves.time, ref.waves.time, `${fps} images/s`);
    assert.equal(sim.waves.height(12, -7), ref.waves.height(12, -7));
    assert.deepEqual(sim.wind.sample(40, 25), ref.wind.sample(40, 25));
  }
});

test('le temps simulé suit le temps réel, ou l’accélère sur demande', () => {
  assert.ok(Math.abs(run(60, 20).waves.time - 20) < STEP);
  const clock = new FixedClock();
  clock.scale = 4;
  let n = 0;
  for (let i = 0; i < 60; i++) n += clock.advance(1 / 60, () => {});
  assert.ok(Math.abs(n * STEP - 4) < STEP * 1.5);
});

test('une longue pause ne provoque pas de rattrapage', () => {
  assert.ok(new FixedClock().advance(30, () => {}) <= 12);
});
