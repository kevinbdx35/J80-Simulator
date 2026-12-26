// Changement de bord : la voile passe d'une face à l'autre sans saut de force, et la bôme suit la force.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sail } from '../tools/bench.mjs';
import { stepBoat } from '../src/sim/boat/boat.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';

/** Virement ou empannage commandé, eau plate. @returns plus grande variation de force par pas (N), gîte maximale (°), passages */
function turn(twa, knots, dt, reef, trim = null) {
  const s = new Simulation({ windFrom: 0, knots, puff: 0, level: null }); // équipage parfait : seule la physique est jugée
  const b = s.boat;
  s.wind.sample = (x, z, q, o) => Object.assign(o, { speed: knots * KNOT, dir: 0 });
  for (const w of s.waves.k) w.a = 0;
  b.heading = s.course = -twa * DEG;
  if (Math.abs(twa) > 90) Object.assign(b, { u: 3.5, boom: -Math.sign(twa) * 60 * DEG, side: Math.sign(twa), jibSide: Math.sign(twa) });
  let [jump, heel, crossings, side, last] = [0, 0, 0, b.side, null];
  for (let i = 0; i < 45 / dt; i++) {
    if (i === Math.round(20 / dt) && reef) s.reefing.start('take');
    if (i === Math.round(20 / dt) && trim) { s.assist.trim = false; Object.assign(s.controls, trim); }
    if (i === Math.round(26 / dt)) { side = b.side; s.turn(); }
    s.step(dt);
    if (i * dt <= 26) continue;
    if (last) jump = Math.max(jump, Math.hypot(b.drive - last[0], b.sideForce - last[1]));
    last = [b.drive, b.sideForce];
    heel = Math.max(heel, Math.abs(b.heel) / DEG);
    if (b.side !== side) { crossings++; side = b.side; }
  }
  return { jump, heel, crossings };
}

for (const [twa, knots] of [[150, 15], [-150, 25], [45, 15], [-45, 25]]) {
  for (const reef of [false, true]) {
    test(`${Math.abs(twa) > 90 ? 'empannage' : 'virement'} à ${twa}°, ${knots} nœuds${reef ? ', prise de ris en cours' : ''} : pas divisé par deux, variation de force divisée par deux`, () => {
      const [a, b] = [1 / 120, 1 / 240].map((dt) => turn(twa, knots, dt, reef));
      assert.equal(a.crossings, 1);
      assert.ok(Math.abs(b.jump / a.jump - 0.5) < 0.06, `${a.jump.toFixed(1)} puis ${b.jump.toFixed(1)} N`);
      assert.ok(Math.abs(a.heel - b.heel) < 0.5);
    });
  }
}

// Réglages du joueur : chariot au vent, chute ouverte. La voile est encore pleine en bas quand le vent passe l'étrave.
for (const [twa, knots] of [[45, 15], [-45, 20]]) {
  test(`virement à ${twa}°, ${knots} nœuds, chariot au vent et hale-bas largué : aucun saut de force`, () => {
    const [a, b] = [1 / 120, 1 / 240].map((dt) => turn(twa, knots, dt, false, { traveller: 0.6, vang: 0 }));
    assert.equal(a.crossings, 1);
    assert.ok(Math.abs(b.jump / a.jump - 0.5) < 0.06, `${a.jump.toFixed(1)} puis ${b.jump.toFixed(1)} N`);
  });
}

test('un peu passé l’arrière, bôme ouverte : le vent la tient encore, elle ne passe pas toute seule', () => {
  const b = createBoat({ heading: 165 * DEG, u: 3.5, boom: -60 * DEG, crewSide: 0 }); // vent 15° de l'autre côté de l'arrière
  const c = createControls({ mainSheet: 0.1, vang: 0.8, crew: 0 });
  Object.assign(b.trim, { mainSheet: 0.1, vang: 0.8 });
  const env = { wind: { speed: 12 * KNOT, dir: 0 } };
  for (let i = 0; i < 60; i++) stepBoat(b, c, env, 1 / 120);
  assert.equal(b.side, 1);
  assert.ok(b.main.push > 0 && b.boom < -55 * DEG && b.drive > 0);
  // Tirée à la main, elle passe.
  c.haul = 1;
  for (let i = 0; i < 360; i++) stepBoat(b, c, env, 1 / 120);
  assert.equal(b.side, -1);
  assert.ok(b.boom > 0);
});

test('les deux amures restent symétriques', () => {
  const [a, b] = [150, -150].map((twa) => turn(twa, 20, 1 / 120, false));
  assert.ok(Math.abs(a.heel - b.heel) < 0.3, `${a.heel} ${b.heel}`);
  const [c, d] = [120, -120].map((twa) => sail({ tws: 15, twa }).speed);
  assert.ok(Math.abs(c - d) < 0.02);
});
