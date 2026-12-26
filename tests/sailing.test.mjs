// Barre, manœuvres, vagues et courant, avec le simulateur complet.
import assert from 'node:assert/strict';
import test from 'node:test';
import { stepBoat } from '../src/sim/boat/boat.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT, wrap } from '../src/sim/util.js';
import { sail } from '../tools/bench.mjs';

const STEP = 1 / 120;
function start(knots, twa, sea = true) {
  const s = new Simulation({ windFrom: 0, knots, puff: 0 });
  if (!sea) for (const w of s.waves.k) w.a = 0;
  s.boat.heading = s.course = -twa * DEG;
  s.boat.side = Math.sign(twa);
  run(s, 30);
  return s;
}
const run = (s, seconds) => { for (let t = 0; t < seconds; t += STEP) s.step(STEP); };

test('la barre tourne du bon côté, et plus vite quand le bateau va vite', () => {
  const turn = (helm, u) => {
    const b = createBoat({ u });
    for (let i = 0; i < 120; i++) stepBoat(b, createControls({ helm }), { wind: { speed: 0, dir: 0 } }, STEP);
    return b.heading;
  };
  assert.ok(turn(0.4, 3) > 0.05 && turn(-0.4, 3) < -0.05);
  assert.ok(turn(0.4, 3) > 1.7 * turn(0.4, 1.5));
  assert.ok(Math.abs(turn(0.4, 0)) < 1e-6, 'à l’arrêt, le safran est sans effet');
});

test('le bateau ralentit écoutes choquées et s’arrête face au vent, sans freiner net', () => {
  const s = start(12, 60, false);
  const v = s.boat.u;
  s.assist.trim = false;
  Object.assign(s.controls, { mainSheet: 0, jibSheet: 0 });
  run(s, 3);
  assert.ok(s.boat.u > 0.5 * v, 'l’inertie le porte');
  run(s, 30);
  assert.ok(s.boat.u < 0.75 * v);
  s.course = 0;
  run(s, 60);
  assert.ok(s.boat.u < 0.3 * v);
});

for (const knots of [6, 12, 20]) {
  test(`virements des deux bords par ${knots} nœuds, dans les vagues`, () => {
    for (const twa of [45, -45]) {
      const s = start(knots, twa);
      s.turn();
      run(s, 22);
      assert.equal(s.maneuver, null, 'manœuvre terminée');
      assert.equal(Math.sign(s.boat.twa), -Math.sign(twa));
      assert.equal(s.boat.side, Math.sign(s.boat.twa));
      assert.equal(Math.sign(s.boat.boom), -s.boat.side);
      run(s, 15);
      assert.ok(s.boat.u > 1, `relancé à ${s.boat.u}`);
    }
  });
}

test('empannages des deux bords : la bôme change de côté', () => {
  for (const twa of [150, -150]) {
    const s = start(12, twa);
    s.turn();
    run(s, 25);
    assert.equal(s.maneuver, null);
    assert.equal(Math.sign(s.boat.twa), -Math.sign(twa));
    assert.ok(Math.abs(s.boat.boom) > 1 && Math.sign(s.boat.boom) === -s.boat.side);
  }
});

test('les deux bords sont symétriques', () => {
  const [a, b] = [55, -55].map((twa) => sail({ tws: 14, twa }).state);
  assert.ok(Math.abs(a.u - b.u) < 0.01 && Math.abs(a.heel + b.heel) < 0.2 * DEG && Math.abs(a.boom + b.boom) < 0.01);
});

test('vent apparent : plus fort et plus pointu que le vent réel au près, plus faible au portant', () => {
  const up = sail({ tws: 12, twa: 45 }).state;
  const down = sail({ tws: 12, twa: 170 }).state;
  assert.ok(up.aws > up.tws * 1.2 && Math.abs(up.awa) < Math.abs(up.twa) - 10 * DEG);
  assert.ok(down.aws < down.tws * 0.75);
});

test('les vagues de face freinent et font rouler', () => {
  const mean = (sea) => {
    const s = start(12, 45, sea);
    let u = 0; let p = 0;
    for (let i = 0; i < 2400; i++) { s.step(STEP); u += s.boat.u / 2400; p = Math.max(p, Math.abs(s.boat.p)); }
    return { u, p };
  };
  const [flat, rough] = [mean(false), mean(true)];
  assert.ok(rough.u < flat.u - 0.05 && rough.u > 0.75 * flat.u);
  assert.ok(rough.p > flat.p + 0.01);
});

test('le courant déplace le bateau et change son vent', () => {
  const drift = createBoat();
  const current = { x: 0.5, z: 0 };
  for (let i = 0; i < 1200; i++) stepBoat(drift, createControls(), { wind: { speed: 0, dir: 0 }, current }, STEP);
  assert.ok(Math.abs(drift.x - 5) < 0.3 && drift.sog > 0.45, 'sans vent, il part avec l’eau');
  // Courant contre le vent (venu du nord) : le bateau reçoit plus de vent et marche plus vite sur l'eau.
  const against = sail({ tws: 8, twa: 60, env: { current: { x: 0, z: -2 * KNOT } } });
  const along = sail({ tws: 8, twa: 60, env: { current: { x: 0, z: 2 * KNOT } } });
  assert.ok(against.speed > along.speed + 0.5);
});

test('même route à 30, 60 ou 144 images par seconde', () => {
  const end = (fps) => {
    const s = new Simulation({ windFrom: 270, knots: 14, puff: 0.8 });
    for (let i = 0; i < 30 * fps; i++) s.update(1 / fps);
    return s;
  };
  const [a, b, c] = [30, 60, 144].map(end);
  for (const s of [b, c]) assert.ok(Math.hypot(s.boat.x - a.boat.x, s.boat.z - a.boat.z) < 0.1);
});

test('commandes extrêmes : jamais de valeur absurde', () => {
  let n = 7;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const s = new Simulation({ windFrom: 40, knots: 25, puff: 1.2 });
  Object.assign(s.assist, { trim: false, crew: false, hold: false });
  for (let i = 0; i < 120 * 180; i++) {
    if (i % 240 === 0) for (const k of Object.keys(s.controls)) s.controls[k] = rand() * 2 - 1;
    s.step(STEP);
    const b = s.boat;
    if (!(Math.abs(b.u) < 10 && Math.abs(b.v) < 5 && Math.abs(b.r) < 2.5 && Math.abs(b.heel) < 2)) assert.fail(`pas ${i} : u ${b.u} v ${b.v} r ${b.r} gîte ${b.heel}`);
  }
  assert.equal(wrap(s.boat.heading), s.boat.heading);
});

test('coût du calcul : bien moins qu’une image', () => {
  const s = new Simulation({ windFrom: 270, knots: 12, puff: 0.8 });
  run(s, 5);
  const t = performance.now();
  run(s, 20);
  const perStep = (performance.now() - t) / 2400;
  assert.ok(perStep < 0.2, `${perStep} ms par pas`);
});
