// Dessin de l'empannage sous spi : aucune traversée, pas de saut, même toile pour les deux bords au passage, écoutes qui échangent leurs rôles sans bouger.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cloth, crossings, drawSpi, ropes, touches } from '../tools/spi/cross.mjs';
import { start } from '../tools/spi/run.mjs';

const dt = 1 / 120;
const settled = (tws) => { const s = start({ tws, twa: 140, draw: 1, v: 6.5 }); for (let t = 0; t < 25; t += dt) s.step(dt); return s; };
const far = (a, b) => { let m = 0; for (let n = 0; n < a.length; n += 3) m = Math.max(m, Math.hypot(a[n] - b[n], a[n + 1] - b[n + 1], a[n + 2] - b[n + 2])); return m; };

for (const tws of [8, 16]) test(`à ${tws} nœuds, tout l'empannage se dessine sans rien traverser, à moins de 0,25 m par image`, () => {
  const s = settled(tws);
  const was = new Float32Array(cloth.length);
  s.turn();
  let flips = 0;
  let set = s.boat.spi.set;
  let i = 0;
  for (; i < 60 * 40 && (s.maneuver || s.boat.spi.near > 0 || flips === 0); i++) {
    s.step(dt); s.step(dt);
    const b = s.boat;
    if (i % 12 === 0) { assert.deepEqual(crossings(b, i / 60), {}, `à ${(i / 60).toFixed(1)} s`); assert.deepEqual(touches(), []); } else drawSpi(b, i / 60);
    if (i > 0) assert.ok(far(cloth, was) < 0.25, `${far(cloth, was).toFixed(2)} m à ${(i / 60).toFixed(1)} s`);
    if (b.spi.set !== set) { flips++; set = b.spi.set; }
    was.set(cloth);
  }
  assert.equal(flips, 1);
});

test("à l'étai, la toile est la même des deux bords et les écoutes échangent leurs rôles sans bouger", () => {
  const { boat } = settled(12);
  boat.spi.near = 1; boat.spi.fill = 0.03;
  drawSpi(boat, 3);
  const [before, [work, idle]] = [Float32Array.from(cloth), ropes];
  boat.spi.set = -boat.spi.set;
  drawSpi(boat, 3);
  assert.ok(far(cloth, before) < 1e-6);
  assert.ok(far(ropes[0].flat(), idle.flat()) < 1e-6 && far(ropes[1].flat(), work.flat()) < 1e-6);
});

test("le dessin n'écrit rien dans l'état", () => {
  const { boat } = settled(16);
  for (const near of [0, 0.3, 0.8, 1]) { boat.spi.near = near; const kept = JSON.stringify(boat.spi); drawSpi(boat, 1); assert.equal(JSON.stringify(boat.spi), kept); }
});

test("reprise après une longue pause, spi passé : la toile suit l'état sans sauter", () => {
  const s = settled(16); const { spi } = s.boat; const was = new Float32Array(cloth.length);
  s.turn(); for (let t = 0; t < 60 && !(spi.set === -1 && spi.near < 0.4); t += dt) s.step(dt);
  s.holdGybe(true); for (let t = 0; t < 15; t += dt) s.step(dt);
  s.holdGybe(false); drawSpi(s.boat, 0); was.set(cloth);
  for (let i = 1; i < 600; i++) { s.step(dt); s.step(dt); drawSpi(s.boat, i / 60); assert.ok(far(cloth, was) < 0.25, `${far(cloth, was).toFixed(2)} m`); was.set(cloth); }
});
