// Risées : portées par le vent, moyenne nulle, durée et force jouables, annonce exacte.
import assert from 'node:assert/strict';
import { GUST_GAIN, Wind } from '../src/sim/env/wind.js';

for (const from of [0, 98, 200, 266]) {
  const w = new Wind(from, 12, 1);
  for (let i = 0; i < 600; i++) w.update(1 / 60);
  // Moyenne et étendue sur un grand carré.
  let sum = 0;
  let max = 0;
  let under = 0;
  let n = 0;
  for (let x = -1600; x < 1600; x += 7) for (let z = -1600; z < 1600; z += 7) {
    const g = w.gust(x, z);
    sum += g;
    max = Math.max(max, g);
    if (w.patch(x, z) > 0.45) under++;
    n++;
  }
  console.log(`vent du ${from}° : moyenne ${(sum / n).toFixed(3)}, pointe ${max.toFixed(2)}, eau couverte ${((100 * under) / n).toFixed(0)} %`);
  assert.ok(Math.abs(sum / n) < 0.02, 'le vent moyen reste celui annoncé');
  assert.ok(max * GUST_GAIN * 12 > 2.5 && max * GUST_GAIN * 12 < 4.2, 'environ 3 à 4 nœuds de plus');
  // Un point emporté par le vent garde sa risée : elles descendent bien le vent.
  const pts = [];
  for (let i = 0; i < 400; i++) pts.push([(i % 20) * 23 - 200, Math.floor(i / 20) * 23 - 200]);
  const before = pts.map(([x, z]) => w.patch(x, z));
  const ahead = pts.map(([x, z]) => w.patch(x, z, 5));
  for (let i = 0; i < 300; i++) w.update(1 / 60);
  const a = (from * Math.PI) / 180;
  const d = w.baseSpeed * 5;
  pts.forEach(([x, z], i) => {
    assert.ok(Math.abs(w.patch(x - Math.sin(a) * d, z + Math.cos(a) * d) - before[i]) < 1e-6);
    assert.ok(Math.abs(w.patch(x, z) - ahead[i]) < 1e-6, "l'annonce dit vrai");
  });
}

// Bateau arrêté : à quel rythme, et combien de temps ?
const w = new Wind(98, 12, 0.7);
const s = { x: 40, z: 10, heading: 0, u: 0 };
let inside = false;
let count = 0;
let time = 0;
let warned = 0;
let last = null;
for (let i = 0; i < 1800 * 10; i++) {
  w.update(0.1);
  const now = w.patch(s.x, s.z) > 0.45;
  if (now && !inside) {
    count++;
    if (last && last.eta <= 1) warned++;
  }
  if (now) time += 0.1;
  inside = now;
  last = w.incoming(s);
  if (last) assert.ok(Math.abs(last.bearing - (98 * Math.PI) / 180) < 1e-6, 'elle vient du côté du vent');
}
console.log(`une risée toutes les ${(1800 / count).toFixed(0)} s, durée ${(time / count).toFixed(1)} s, annoncées ${warned}/${count}`);
assert.ok(1800 / count > 15 && 1800 / count < 60);
assert.ok(time / count > 3 && time / count < 12);
assert.ok(warned / count > 0.9);
console.log('Risées : tout est bon.');
