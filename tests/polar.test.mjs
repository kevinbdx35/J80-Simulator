// Vitesses établies, comparées aux valeurs publiées au foc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { JIB_POLAR } from '../src/data/j80.js';
import { sail } from '../tools/bench.mjs';

test('vitesses publiées par J/Boats, de 6 à 20 nœuds et de 45 à 100°', () => {
  let sum = 0;
  for (const [tws, twa, want] of JIB_POLAR) {
    const e = Math.abs(sail({ tws, twa, seconds: 45 }).speed - want);
    assert.ok(e < 0.35, `${tws} nœuds à ${twa}° : écart ${e.toFixed(2)}`);
    sum += e;
  }
  assert.ok(sum / JIB_POLAR.length < 0.1);
});

test('face au vent, le bateau ne remonte pas ; le meilleur gain au vent est vers 40°', () => {
  const vmg = (twa) => sail({ tws: 12, twa, seconds: 45 }).vmg;
  const best = [36, 40, 44].map(vmg);
  assert.ok(vmg(15) < 0.6 * Math.max(...best));
  assert.ok(Math.max(...best) > 3.8 && Math.max(...best) < 4.7);
});

test('portant sans spi : plausible et stable (aucune vitesse publiée au foc)', () => {
  for (const tws of [6, 12, 16]) {
    const run = [100, 135, 175].map((twa) => sail({ tws, twa, seconds: 60 }));
    assert.ok(run[0].speed > run[1].speed && run[1].speed > run[2].speed);
    assert.ok(run[2].speed > tws * 0.35 && run[2].speed < tws * 0.55);
    assert.ok(run[2].heel < 8);
  }
});

test('la gîte grandit avec le vent, la barre devient plus ardente', () => {
  const [a, b, c] = [6, 12, 20].map((tws) => sail({ tws, twa: 45 }));
  assert.ok(a.heel < b.heel && b.heel < c.heel && c.heel < 35);
  assert.ok(a.helm < b.helm && b.helm > 0 && b.helm < 5);
});
