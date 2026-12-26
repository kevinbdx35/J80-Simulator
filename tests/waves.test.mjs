// Houle : hauteur réaliste, et valeurs envoyées à la carte graphique identiques à celles du calcul.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WAVE_COUNT, Waves } from '../src/sim/env/waves.js';

test('le vent creuse la mer, sans jamais dépasser la somme des amplitudes', () => {
  const peak = (strength) => {
    const w = new Waves();
    w.configure(0.8, strength);
    const limit = w.k.reduce((s, k) => s + k.a, 0);
    let max = 0;
    for (let x = 0; x < 200; x += 3) for (let z = 0; z < 200; z += 3) max = Math.max(max, Math.abs(w.height(x, z)));
    assert.ok(max <= limit);
    return max;
  };
  assert.ok(peak(1) > peak(0.2) * 1.5);
});

test('les uniformes du shader reprennent les vagues du calcul', () => {
  const w = new Waves();
  w.configure(2.1, 0.6);
  w.update(7.3);
  let h = 0;
  for (let i = 0; i < WAVE_COUNT; i++) {
    const [kx, kz, speed, amp] = w.uniform.subarray(i * 4, i * 4 + 4);
    h += amp * Math.sin(5 * kx - 9 * kz - w.time * speed + w.phases[i]);
  }
  assert.ok(Math.abs(h - w.height(5, -9)) < 1e-5);
});
