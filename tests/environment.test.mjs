// Grains et feux de navigation.
import assert from 'node:assert/strict';
import test from 'node:test';
import { lit, sailingLight, seen } from '../src/sim/env/lights.js';
import { Showers } from '../src/sim/env/showers.js';

test('un grain est annoncé, apporte pluie et vent, puis passe', () => {
  const s = new Showers(() => 0.5);
  s.set({ rain: 4, showers: true, gust: 20, knots: 12, ceiling: 20, played: 12 });
  const news = [];
  let rain = 0;
  let blow = 1;
  for (let t = 0; t < 130; t += 0.1) {
    const n = s.update(0.1);
    if (n) news.push(n);
    rain = Math.max(rain, s.level);
    blow = Math.max(blow, s.blow);
  }
  assert.deepEqual(news.slice(0, 2), ['coming', 'over']);
  assert.ok(rain > 0.5 && blow > 1.4 && blow <= 1.6);
});

test('feux de route et feux à éclats', () => {
  assert.equal(sailingLight(0, 0.5), 'green');
  assert.equal(sailingLight(0, -0.5), 'red');
  assert.equal(sailingLight(1, 1 + Math.PI), 'white');
  const light = { x: 0, z: 0, character: 'Fl', group: 2, period: 6, sectors: [[350, 10, 'white', 5]] };
  assert.ok(lit(light, 0.1) && !lit(light, 1.5) && lit(light, 2.1) && !lit(light, 5));
  assert.equal(seen(light, 0, 1852).color, 'white');
  assert.equal(seen(light, 0, 1852 * 6), null, 'hors de portée');
  assert.equal(seen(light, 1852, 0), null, 'hors secteur');
});
