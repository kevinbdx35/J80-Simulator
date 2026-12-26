// Après une sortie de route, le bateau revient : la grand-voile retrouve son bord, le barreur son cap. Équipage Régate, celui du jeu.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80 } from '../src/data/j80.js';
import { stepBoat } from '../src/sim/boat/boat.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { STEP } from '../src/sim/clock.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT, wrap } from '../src/sim/util.js';

/** Bateau lancé de force à `twa` : lent, voiles et équipage pas prêts. `start` choisit l'instant et le lieu. */
function launch(twa, { knots = 25, puff = 0.8, start = 1 } = {}) {
  const s = new Simulation({ windFrom: 0, knots, puff });
  const b = s.boat;
  s.wind.time = start * 31.7;
  s.waves.time = start * 11.9;
  Object.assign(b, { x: start * 137.3, z: start * -91.7, heading: -twa * DEG, u: 3 });
  b.side = b.jibSide = Math.sign(twa);
  if (Math.abs(twa) > 90) b.boom = -b.side * 60 * DEG;
  s.course = b.heading;
  return s;
}

const off = (s) => Math.abs(wrap(s.boat.heading - s.course)) / DEG;
/** Angle (°) dont le vent apparent a passé l'arrière, la bôme restant de son côté. */
const byTheLee = (b) => (b.awa * b.side < 0 && Math.abs(b.awa) > Math.PI / 2 ? 180 - Math.abs(b.awa) / DEG : 0);

/** Bateau revenu à son cap, bôme encore ouverte du côté du vent. */
function wrongSide(twa = 135, knots = 25) {
  const s = launch(twa, { knots, puff: 0 });
  s.boat.twa = twa * DEG;
  s.crew.prepare(s.boat, s.controls, knots * KNOT); // écoute choquée pour cette allure
  Object.assign(s.boat, { side: -1, jibSide: -1, boom: 68 * DEG });
  return s;
}

for (const start of [2, 4, 9]) {
  test(`135°, 25 nœuds, départ forcé n° ${start} : au lof, tour complet, puis la grand-voile retrouve le bon bord`, () => {
    const s = launch(135, { start });
    const b = s.boat;
    let [luffed, lee, longest, fastest, last] = [false, 0, 0, 0, b.boom];
    for (let t = 0; t < 120; t += STEP) {
      s.step(STEP);
      luffed ||= off(s) > 100;
      lee = byTheLee(b) > 30 ? lee + STEP : 0;
      longest = Math.max(longest, lee);
      fastest = Math.max(fastest, Math.abs(b.boom - last) / STEP);
      last = b.boom;
    }
    assert.ok(luffed, 'ce départ doit reproduire la sortie de route');
    assert.equal(b.side, Math.sign(b.twa));
    assert.ok(longest < 6, `${longest.toFixed(1)} s sur le mauvais bord`);
    assert.ok(off(s) < 10, `${off(s).toFixed(0)}° du cap`);
    assert.ok(fastest < 3.6, `bôme à ${fastest.toFixed(1)} rad/s : elle balaie, elle ne saute pas`);
  });
}

test('grand-voile sur le mauvais bord : l’équipage attend, tire, et la bôme traverse', () => {
  for (const [twa, knots] of [[135, 25], [145, 25], [145, 15], [150, 15]]) {
    const s = wrongSide(twa, knots);
    let [pulled, crossed] = [0, 0];
    for (let t = 0; t < 40; t += STEP) {
      s.step(STEP);
      if (!pulled && s.controls.haul) pulled = t;
      if (!crossed && s.boat.side === 1) crossed = t;
    }
    assert.ok(crossed, `${twa}°, ${knots} nœuds : jamais passée`);
    assert.ok(!pulled || pulled >= J80.regate.byTheLee[1] - STEP, 'pas de réaction instantanée');
    assert.ok(crossed < 10, `${crossed.toFixed(1)} s`);
    assert.ok(s.boat.boom < -40 * DEG, 'bôme ouverte sous le vent');
    assert.ok(off(s) < 10);
  }
});

test('un peu passé l’arrière, l’équipage ne tire pas : plein vent arrière, le roulis ne fait pas empanner', () => {
  for (const twa of [165, 175]) {
    const s = launch(twa, { knots: 15 });
    for (let t = 0; t < 90; t += STEP) {
      s.step(STEP);
      assert.equal(s.controls.haul, 0);
    }
  }
});

test('équipier au mât pour le ris : personne ne tire la bôme', () => {
  const s = wrongSide();
  s.boat.reef.mate = 1;
  s.boat.awa = -115 * DEG * s.boat.side;
  for (let i = 0; i < 10 / STEP; i++) assert.equal(s.crew.clear(s.boat, STEP), 0);
});

test('sans aide, le joueur ramène la grand-voile en bordant l’écoute', () => {
  const b = createBoat({ heading: -135 * DEG, u: 3.5, boom: 68 * DEG, crewSide: 0 });
  b.side = b.jibSide = -1;
  const c = createControls({ mainSheet: 0.1, vang: 0.8, crew: 0 });
  Object.assign(b.trim, { mainSheet: 0.1, vang: 0.8 });
  c.mainSheet = 1;
  const env = { wind: { speed: 15 * KNOT, dir: 0 } };
  for (let i = 0; i < 4 / STEP && b.side === -1; i++) stepBoat(b, c, env, STEP);
  assert.equal(b.side, 1);
});

/** Bateau lent sur l'autre bord, au près, son cap de l'autre côté du vent. */
function stranded(twa, want, knots) {
  const s = launch(twa, { knots });
  s.boat.u = 1.2;
  s.course = wrap(s.boat.heading + twa * DEG - want * DEG);
  return s;
}

test('trop lent pour repasser le vent : le barreur renonce, vire normalement et reprend son cap', () => {
  for (const [twa, want, knots] of [[-35, 120, 25], [35, -120, 25], [-40, 100, 20], [-50, 60, 25]]) {
    const s = stranded(twa, want, knots);
    const { course } = s;
    let back = 0;
    for (let t = 0; t < 90; t += STEP) {
      s.step(STEP);
      if (off(s) > 10) back = t;
    }
    assert.ok(back < 60, `${twa}° vers ${want}°, ${knots} nœuds : ${back.toFixed(0)} s`);
    assert.equal(s.course, course, 'le cap demandé ne change pas');
    assert.equal(s.boat.side, Math.sign(want));
  }
});

test('ce virement de secours s’annule comme les autres, et ne se déclenche pas à la barre', () => {
  const s = stranded(-35, 120, 25);
  for (let t = 0; t < 30 && !s.maneuver; t += STEP) s.step(STEP);
  assert.equal(s.notice, 'gather');
  for (let t = 0; t < 0.6; t += STEP) s.step(STEP);
  s.turn();
  for (let t = 0; t < 20; t += STEP) s.step(STEP);
  assert.ok(s.boat.twa < 0 && !s.maneuver, 'il reste sur son bord');

  const hand = stranded(-35, 120, 25);
  hand.steer(-1);
  for (let t = 0; t < 20; t += STEP) hand.step(STEP);
  assert.equal(hand.maneuver, null);
});

// Conditions plus dures que le jeu (irrégularité 1,5 au lieu de 0,8) : les sorties de route existent, mais le bateau en revient seul.
for (const [twa, starts] of [[120, [1, 2, 3, 4, 5, 6]], [45, [1, 2, 3, 4, 5, 6]]]) {
  test(`${twa}°, 25 nœuds, très fortes risées : écarté de plus de 20° de son cap, il y revient`, () => {
    let events = 0;
    for (const start of starts) {
      const s = launch(twa, { puff: 1.5, start });
      let out = 0;
      for (let t = 0; t < 110; t += STEP) {
        s.step(STEP);
        if (t < 30) continue; // mise en route
        if (!out && off(s) > 20) { out = t; events++; }
        if (out && off(s) < 8) out = 0;
        assert.ok(!out || t - out < 20, `départ ${start} : parti depuis 20 s`);
        assert.ok(Math.abs(s.boat.heel) < 70 * DEG, `départ ${start} : couché`);
      }
    }
    assert.ok(events > 0, 'l’essai doit contenir au moins une sortie de route');
  });
}
