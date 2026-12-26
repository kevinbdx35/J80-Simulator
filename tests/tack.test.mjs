// Virement automatique : prise de vitesse dans la brise seulement, échec constaté sur l'état du bateau, reprise sur l'ancien bord.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80 } from '../src/data/j80.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT, clamp, wrap } from '../src/sim/util.js';

const K = J80.tack;
const STEP = 1 / 120;
const start = (knots, twa = 45, seconds = 30, shift = 0) => {
  const s = new Simulation({ windFrom: 0, knots, puff: 1 });
  s.wind.time = shift * 23.1;
  s.waves.time = shift * 11.9;
  s.boat.heading = s.course = -twa * DEG;
  run(s, seconds);
  return s;
};
/** Avance jusqu'à ce que `stop` soit vrai. @returns durée, ou null si le temps est écoulé */
function run(s, seconds, stop = () => false) {
  for (let t = 0; t < seconds; t += STEP) {
    s.step(STEP);
    if (stop()) return t;
  }
  return null;
}
/** Virement voué à l'échec : 25 nœuds, bateau presque arrêté, sans prise de vitesse. */
function doomed() {
  const s = start(25);
  s.boat.u = 1.5 * KNOT;
  s.turn();
  s.maneuver.enter('turn');
  return s;
}

test('de 6 à 20 nœuds, à vitesse normale, il vire sans abattre, et même lent par petit temps', () => {
  for (const knots of [6, 8, 10, 12, 15, 18, 20]) {
    for (const shift of [0, 1, 2]) {
      const s = start(knots, 45, 30, shift);
      s.turn();
      assert.equal(s.maneuver.phase, 'turn', `${knots} nœuds`);
      assert.notEqual(run(s, 40, () => !s.maneuver), null);
      assert.ok(s.boat.twa < 0 && s.notice === null);
    }
  }
  const s = start(6);
  s.boat.u = 2 * KNOT;
  s.turn();
  assert.equal(s.maneuver.phase, 'turn');
});

test('en pleine prise de ris, il vire quand même, sans abattre par petit temps', () => {
  for (const [knots, phase] of [[8, 'turn'], [15, 'gather']]) {
    const s = start(knots);
    s.reefing.start('take');
    run(s, 18);
    s.turn();
    assert.equal(s.maneuver.phase, phase);
    const { drop } = s.boat.reef;
    run(s, 60, () => s.maneuver?.phase !== 'gather');
    assert.equal(s.boat.reef.drop, drop, 'l’équipier attend pendant la prise de vitesse');
    run(s, 60, () => !s.maneuver);
    assert.ok(s.boat.twa < 0 && s.notice === null);
  }
});

test('à 25 nœuds et trop lent, il abat, prend de la vitesse, puis vire', () => {
  const s = start(25);
  s.boat.u = 3.5 * KNOT;
  s.turn();
  assert.equal(s.notice, 'gather');
  let low = 0;
  assert.notEqual(run(s, K.gatherMax + 1, () => { low = Math.max(low, s.boat.twa / DEG); return s.maneuver.phase === 'turn'; }), null);
  assert.ok(low > 50, `abattu à ${low.toFixed(0)}°`);
  run(s, 40, () => !s.maneuver);
  assert.ok(s.boat.twa < 0);
});

test('la vitesse ne vient pas : il tente quand même après un temps limité', () => {
  const s = start(25);
  s.boat.u = 2 * KNOT;
  s.turn();
  const t = run(s, 60, () => { s.boat.u = Math.min(s.boat.u, 3 * KNOT); return s.maneuver.phase === 'turn'; });
  assert.ok(Math.abs(t - K.gatherMax) < 0.1);
});

test('virer redemandé pendant la prise de vitesse l’annule, sauf double appui ; prendre la barre aussi', () => {
  const slow = () => { const s = start(25); s.boat.u = 3 * KNOT; s.turn(); return s; };
  const s = slow();
  s.turn();
  assert.equal(s.notice, 'gather', 'double appui ignoré');
  run(s, 1);
  s.turn();
  assert.equal(s.maneuver, null);
  assert.equal(s.notice, null);
  run(s, 25);
  assert.ok(Math.abs(s.boat.twa / DEG - 45) < 12, `revenu au près, à ${(s.boat.twa / DEG).toFixed(0)}°`);
  const other = slow();
  run(other, 1);
  other.steer(0.2);
  assert.equal(other.maneuver, null);
  assert.equal(other.notice, null);
});

test('virement manqué : constaté vite, le bateau repart sur l’ancien bord et peut revirer', () => {
  const s = doomed();
  const t = run(s, 25, () => s.maneuver?.phase === 'recover');
  assert.ok(t !== null && t < 15, `constaté après ${t} s`);
  assert.equal(s.notice, 'missed');
  assert.notEqual(run(s, K.recoverMax + 1, () => !s.maneuver), null);
  run(s, 20);
  assert.ok(s.boat.twa > 35 * DEG && s.boat.twa < 60 * DEG && s.boat.u > 4 * KNOT);
  assert.equal(s.notice, null, 'vitesse retrouvée, message effacé');
  s.turn();
  run(s, 50, () => !s.maneuver);
  assert.ok(s.boat.twa < 0);
});

test('à la barre, un virement manqué est signalé ; un virement réussi ou un cap tenu ne l’est pas', () => {
  const steer = (s, helm) => { s.steer(helm); };
  const s = start(25);
  s.boat.u = 1.5 * KNOT;
  steer(s, 0.8);
  assert.notEqual(run(s, 25, () => s.notice === 'missed'), null);
  // Il abat, retrouve sa vitesse, et le message s'efface.
  const bear = () => s.steer(clamp((2.2 * wrap(s.boat.twa - 60 * DEG) - 1.7 * s.boat.r) / (35 * DEG), -1, 1));
  assert.notEqual(run(s, 30, () => { bear(); return s.notice === null; }), null);
  for (const knots of [8, 15, 20]) {
    const good = start(knots);
    steer(good, 0.8);
    run(good, 25, () => { assert.equal(good.notice, null); return good.boat.twa < -45 * DEG; });
    const held = start(knots, 40, 0);
    run(held, 60, () => { assert.equal(held.notice, null); return false; });
  }
});
