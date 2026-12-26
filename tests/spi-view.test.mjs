// Spi d'essai : forme dessinée et textes, sans navigateur.
import assert from 'node:assert/strict';
import test from 'node:test';
import { shapeSpi } from '../src/render/boat/spinnaker.js';
import { looseAction } from '../src/app/loose-button.js';
import { command } from '../src/app/keyboard.js';
import { OrbitView } from '../src/render/orbit.js';
import { sheetToSlider, sliderToSheet, spiState } from '../src/app/spi-status.js';
import { createSpi } from '../src/sim/boat/spinnaker.js';
import { SPI } from '../src/data/spinnaker.js';
import { createBoat } from '../src/sim/boat/state.js';
import { DEG } from '../src/sim/util.js';

const at = (over = {}, side = 1, awa = 90) => { const b = createBoat({ side, awa: side * awa * DEG, aws: 7 }); b.spi = Object.assign(createSpi(90, SPI, side), over); const p = new Float32Array(19 * 15 * 3); shapeSpi(b, 0, p); return p; };
const wide = (p) => { let a = Infinity; let z = -Infinity; for (let i = 0; i < p.length; i += 3) { a = Math.min(a, p[i]); z = Math.max(z, p[i]); } return z - a; };

test('forme du spi : sous le vent, symétrique, surface proche des 65 m²', () => {
  const s = at(); const t = at({}, -1); let area = 0;
  for (let i = 0; i < 19 * 15; i++) assert.ok(Math.abs(s[3 * i + 1] - t[3 * i + 1]) < 1e-5);
  const mean = (p) => { let m = 0; for (let i = 0; i < p.length; i += 3) m += p[i]; return m / (p.length / 3); };
  assert.ok(mean(s) < -1 && mean(t) > 1);
  const v = (n) => [s[3 * n], s[3 * n + 1], s[3 * n + 2]];
  const tri = (a, b, c) => { const [u, w] = [b, c].map((q) => q.map((x, k) => x - a[k])); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; };
  for (let i = 0; i < 18; i++) for (let j = 0; j < 14; j++) { const n = i * 15 + j; area += tri(v(n), v(n + 15), v(n + 1)) + tri(v(n + 1), v(n + 15), v(n + 16)); }
  assert.ok(area > 58 && area < 78, `${area}`);
});

test('forme du spi : dégonflé, il se replie ; aucun saut quand le remplissage ou le vent changent', () => {
  assert.ok(wide(at({ fill: 0 })) < 0.6 * wide(at()));
  const jump = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
  for (let f = 0; f < 1; f += 0.01) { assert.ok(jump(at({ fill: f }), at({ fill: f + 0.01 })) < 0.25); assert.ok(jump(at({ on: f, fill: 1 }), at({ on: f + 0.01, fill: 1 })) < 0.4); }
  for (let a = -40; a < 40; a++) assert.ok(jump(at({ fill: 0.2 }, 1, a), at({ fill: 0.2 }, 1, a + 1)) < 0.25);
});

test('curseur d’écoute : 1 bordée, 0 filée, aller et retour', () => {
  assert.equal(sheetToSlider(SPI.sheetRange[0]), 1); assert.equal(sheetToSlider(SPI.sheetRange[1]), 0);
  for (const v of [0, 0.3, 1]) assert.ok(Math.abs(sheetToSlider(sliderToSheet(v)) - v) < 1e-12);
});

test('état du spi : chaque situation a son texte', () => {
  const say = (over, side = 1) => spiState({ side, spi: { ...createSpi(90), ...over } });
  assert.equal(say({}), 'Porte'); assert.equal(say({}, -1), 'À contre'); assert.equal(say({ on: 0.5 }), 'Se met en place'); assert.equal(say({ want: 0 }), 'Se retire');
  assert.match(say({ open: 0.2 }), /vent trop de l’avant/); assert.match(say({ delta: 1.5 }), /trop choquée/); assert.equal(say({ fill: 0.4 }), 'Se gonfle'); assert.match(say({ delta: -0.8 }), /trop bordée/);
});

test('bouton « Choquer tout » : son sens suit l’état, la touche C aussi', () => {
  assert.equal(looseAction({ spiBusy: false, boat: { loose: false } }), null); assert.equal(looseAction({ spiBusy: true, boat: { loose: false } }), 'loosen'); assert.equal(looseAction({ spiBusy: false, boat: { loose: true } }), 'resume');
  assert.equal(command({ code: 'KeyC' }).type, 'loose'); assert.equal(command({ code: 'KeyC', repeat: true }), null); assert.equal(command({ code: 'KeyC', ctrlKey: true }), null);
});

test('vue sur téléphone : elle recule avec le spi, tient compte des panneaux et respecte le zoom du joueur', () => {
  const canvas = { addEventListener() {} }; const camera = { fov: 52, position: { set() {} }, lookAt() {}, setViewOffset() {}, clearViewOffset() {} };
  const view = (floor) => { const v = new OrbitView(canvas, camera); v.resize(375, 760); v.floor = floor; return v; }; const run = (v) => { for (let i = 0; i < 600; i++) v.update({ x: 0, z: 0 }, 1 / 60); return v.now.distance; };
  const v = view(320); assert.equal(run(v), 22); v.spi = 1; const far = run(v); assert.ok(far > 28 && far < 50, `${far}`); v.spi = 0; assert.ok(Math.abs(run(v) - 22) < 0.1);
  v.spi = 1; run(v); v.zoom(0.8); assert.ok(Math.abs(run(v) - far * 0.8) < 0.1); v.spi = 0; assert.ok(Math.abs(run(v) - far * 0.8) < 0.1);
  const desk = view(null); desk.spi = 1; assert.equal(run(desk), 22);
});
