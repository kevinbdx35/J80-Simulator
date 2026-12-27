// Spi trop bordé : dans le dessin, la toile s'appuie sur la grand-voile au lieu de la traverser. La physique n'en sait rien.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TightWatch, spiStatus } from '../src/app/spi-status.js';
import { pressed } from '../src/render/boat/spinnaker.js';
import { SPI } from '../src/data/spinnaker.js';
import { createSpi } from '../src/sim/boat/spinnaker.js';
import { createBoat } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG } from '../src/sim/util.js';
import { cloth, crossings, drawSpi, ropes } from '../tools/spi/cross.mjs';

const [IN, OUT] = SPI.sheetRange;
const full = (side, boom, sheet, luff = 0) => {
  const b = createBoat({ side, awa: side * 110 * DEG, aws: 7 });
  b.boom = -side * boom * DEG; b.main.face = side; b.main.luff = luff;
  b.spi = Object.assign(createSpi(110, SPI, side), { sheet, furl: 1 });
  return b;
};
const far = (a, b) => { let m = 0; for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return m; };

test('aucune traversée de la grand-voile, de la bôme ni du foc roulé, sur toute la course et des deux bords, même si la grand-voile faseye', () => {
  for (const side of [1, -1]) for (const boom of [15, 30, 45, 60, 68]) for (const luff of [0, 1]) for (let k = 0; k <= 20; k++) {
    const b = full(side, boom, OUT - ((OUT - IN) * k) / 20, luff); const kept = JSON.stringify(b.spi); const hit = crossings(b, k);
    for (const what of ['grand-voile', 'bôme', 'écoute dans le foc']) assert.ok(!hit[what], `${what}, bôme ${boom * side}°, curseur ${k * 5} %, faseyement ${luff}`);
    assert.equal(JSON.stringify(b.spi), kept);
  }
});

test('l’appui est progressif : ni la bôme, ni l’écoute, ni les battements ne font sauter la toile', () => {
  const was = new Float32Array(cloth.length);
  for (const sheet of [IN, 4]) { let first = true; for (let boom = -68; boom <= 68; boom += 0.1) { drawSpi(full(1, boom, sheet), 0); if (!first) assert.ok(far(cloth, was) < 0.05, `${far(cloth, was).toFixed(2)} m, bôme ${boom}°`); was.set(cloth); first = false; } }
  drawSpi(full(1, 60, OUT), 0); was.set(cloth);
  for (let sheet = OUT; sheet >= IN; sheet -= 0.02) { drawSpi(full(1, 60, sheet), 0); assert.ok(far(cloth, was) < 0.06); was.set(cloth); }
  drawSpi(full(1, 60, IN, 1), 0); was.set(cloth); for (let i = 1; i < 60; i++) { drawSpi(full(1, 60, IN, 1), i / 60); assert.ok(far(cloth, was) < 0.02, `${far(cloth, was)}`); was.set(cloth); }
});

test('bôme de l’autre bord ou écoute choquée : le dessin ne change pas', () => {
  const same = (b) => { drawSpi(b, 0); const kept = cloth.slice(); assert.equal(pressed, 0); const free = structuredClone(b); free.boom = 0; free.main.face = b.main.face; drawSpi(free, 0); assert.equal(far(cloth, kept), 0); };
  same(full(1, -60, IN)); same(full(1, 60, 7)); same(full(-1, 60, 7)); assert.ok(ropes);
});

test('message : il attend, ne clignote pas, et ne touche à aucun réglage', () => {
  const w = new TightWatch(); const run = (p, t, able = true) => { for (let i = 0; i < t * 60; i++) w.update(p, able, 1 / 60); return w.on; };
  assert.ok(!run(1, 0.9)); assert.ok(run(1, 0.2)); assert.ok(run(0, 1.9)); assert.ok(run(1, 0.1)); assert.ok(run(0, 1.9)); assert.ok(!run(0, 0.2));
  let flips = 0; for (let i = 0; i < 3600; i++) { const on = w.on; w.update(i % 40 < 20 ? 1 : 0, true, 1 / 60); if (w.on !== on) flips++; } assert.ok(flips <= 1);
  run(1, 2); assert.ok(!run(1, 0.02, false));
  const s = new Simulation({ windFrom: 0, knots: 12, puff: 0 }); s.setSpi(100); const kept = JSON.stringify(s.boat);
  assert.equal(spiStatus(s, { tight: true }).tip, 'Spi trop bordé : choquez l’écoute'); assert.equal(JSON.stringify(s.boat), kept);
});
