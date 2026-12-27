// Coque fermée : aucun jour ni vue sur l'intérieur, de face, de l'arrière, des côtés et de dessus. Bout-dehors rentré dans la jauge.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SPI } from '../src/data/spinnaker.js';
import { verified as V } from '../src/render/boat/dimensions.js';
import { shellGeometry } from '../src/render/boat/model.js';
import { NAMES, holes } from '../tools/holes.mjs';

const shell = shellGeometry();
const CELL = 0.004;
for (const view of NAMES) test(`aucun trou dans la coque, vue : ${view}`, () => {
  const found = holes(shell, view, CELL);
  assert.ok(found.length <= 3, `${found.length} points, ${(found.length * CELL * CELL * 1e4).toFixed(1)} cm² : ${JSON.stringify(found.slice(0, 3))}`); // 0,5 cm² : arrondis au ras du pont
});

test('le contrôle voit une étrave ouverte et une face retournée', () => {
  const [hull, deck] = shell;
  const cut = (g, keep) => { const p = g.attributes.position.array; const list = []; for (let i = 0; i < p.length; i += 9) { const f = p.slice(i, i + 9); if (keep(f)) list.push(...f); } return { attributes: { position: { array: Float32Array.from(list) } } }; };
  const stem = (f) => [0, 3, 6].every((k) => Math.abs(f[k]) < 0.0301 && f[k + 2] < -3.6);
  assert.ok(holes([cut(hull, (f) => !stem(f)), deck], 'face', CELL).length > 1000);
  const p = hull.attributes.position.array.slice(); for (let i = 0; i < 9 * 40; i += 9) for (let k = 0; k < 3; k++) [p[i + k], p[i + 3 + k]] = [p[i + 3 + k], p[i + k]];
  assert.ok(NAMES.some((v) => holes([{ attributes: { position: { array: p } } }, deck], v, CELL).length > 50));
});

test('bout-dehors rentré : il dépasse l’étrave de 7,6 cm, le maximum de la règle C.8.3', () => {
  assert.ok(Math.abs(-V.length / 2 - V.sprit.tip[2] - SPI.sprit[0]) < 1e-9); assert.ok(V.sprit.tip[0] > 0.1, 'à tribord');
});
