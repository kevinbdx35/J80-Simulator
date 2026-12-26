// Équipage Régate : il réagit en retard, se fie à une moyenne, et accompagne les manœuvres commandées.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80 } from '../src/data/j80.js';
import { Crew } from '../src/sim/boat/crew.js';
import { Delayed } from '../src/sim/boat/delay.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT, approach, wrap } from '../src/sim/util.js';

const L = J80.regate;
const STEP = 1 / 120;
const start = (knots, twa, { level = L, seconds = 40, calm = false, puff = 0 } = {}) => {
  const s = new Simulation({ windFrom: 0, knots, puff, level });
  if (calm) for (const w of s.waves.k) w.a = 0;
  s.boat.heading = s.course = -twa * DEG;
  if (twa > 90) Object.assign(s.boat, { u: 3.5, boom: -60 * DEG });
  run(s, seconds);
  return s;
};
const run = (s, seconds, each = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) {
    s.step(STEP);
    if (each(t) === false) return t;
  }
  return null;
};
/** Fait vivre à l'équipage une gîte imposée. `heel` en degrés, sous le vent, vent sur tribord. */
const feel = (crew, b, c, heel, seconds, each = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) {
    b.heel = -(typeof heel === 'function' ? heel(t) : heel) * DEG;
    crew.hike(b, c, STEP, null);
    each(c.crew, t);
  }
};

test('retard : la valeur rendue est celle d’il y a le délai demandé, quel que soit le pas', () => {
  for (const dt of [1 / 60, 1 / 120]) {
    const late = new Delayed(0.5);
    for (let i = 0; i < 300; i++) {
      const { v } = late.see({ v: i * dt }, dt);
      assert.ok(Math.abs(v - Math.max(0, i * dt - 0.5)) < dt + 1e-9);
    }
  }
});

test('il ne suit pas le roulis, mais répond à une gîte qui dure', () => {
  const [crew, b, c] = [new Crew(L), createBoat(), createControls()];
  feel(crew, b, c, 8, 20);
  const before = c.crew;
  let moves = 0;
  feel(crew, b, c, (t) => 8 + 8 * Math.sin((2 * Math.PI * t) / 3), 30, (place) => { if (place !== before) moves++; });
  assert.equal(moves, 0, 'roulis de 8° en 3 s : il reste assis');
  let at = null;
  feel(crew, b, c, 20, 10, (place, t) => { if (at === null && place === 1) at = t; });
  assert.ok(at > L.heelDelay && at < 6, `au rappel après ${at} s`);
});

test('presque au rappel, il y va à fond, et n’en revient pas pour une petite variation', () => {
  const [crew, b, c] = [new Crew(L), createBoat(), createControls()];
  feel(crew, b, c, L.heelFull * L.fullFrom - 0.5, 20);
  assert.equal(c.crew, 1);
  let changes = 0;
  let last = c.crew;
  feel(crew, b, c, (t) => 13 + 1.5 * Math.sin(t / 4), 120, (place) => { if (Math.abs(place - last) > 1e-6) changes++; last = place; });
  assert.equal(changes, 0);
  feel(crew, b, c, 5, 20);
  assert.ok(c.crew < 0.6);
});

test('virement commandé : il traverse avec le bateau ; pendant la prise de vitesse, il reste au rappel', () => {
  const s = start(15, 45, { calm: true });
  assert.equal(s.boat.crewSide, 1);
  s.turn();
  let left = null;
  run(s, 20, () => { if (left === null && s.boat.crewSide < 0.98) left = s.boat.twa / DEG; return !!s.maneuver; });
  assert.ok(left > 0 && left <= L.tackAt, `parti à ${left.toFixed(0)}°`);
  run(s, 2);
  assert.ok(s.boat.crewSide < -0.8, 'assis au vent sur le nouveau bord 2 s après la manœuvre');

  const slow = start(25, 45);
  slow.boat.u = 3 * KNOT;
  slow.turn();
  assert.equal(slow.notice, 'gather');
  run(slow, 12, () => {
    if (slow.maneuver.phase !== 'gather') return false;
    assert.ok(slow.boat.crewSide > 0.4, 'il ne traverse pas pendant l’abattée');
    return true;
  });
});

test('virement manqué : il revient au vent sans attendre sa moyenne de gîte', () => {
  const s = start(25, 45);
  s.boat.u = 1.5 * KNOT;
  s.turn();
  s.maneuver.enter('turn');
  assert.notEqual(run(s, 40, () => s.maneuver?.phase !== 'recover'), null);
  const t = run(s, 10, () => s.boat.crewSide < 0.9);
  assert.ok(t !== null && t < 2.2 / J80.crew.rate, `revenu en ${t} s`);
});

test('changement de bord involontaire : il réagit avec retard, puis se replace', () => {
  const [crew, b, c] = [new Crew(L), createBoat({ crewSide: 1 }), createControls()];
  feel(crew, b, c, 18, 20);
  const place = () => c.crew * b.side; // place absolue
  assert.equal(place(), 1);
  b.side = -1;
  let left = null;
  for (let t = 0; t < 15; t += STEP) {
    b.heel = 15 * DEG; // le bateau gîte maintenant de l'autre côté
    crew.hike(b, c, STEP, null);
    b.crewSide = approach(b.crewSide, place(), J80.crew.rate * STEP); // il se déplace vraiment, à sa vitesse
    if (left === null && place() < 0.95) left = t;
  }
  assert.ok(left >= L.heelDelay - STEP, `parti après ${left} s`);
  assert.ok(place() < -0.8);
});

test('au portant, il n’entretient pas le roulis : guère plus de mouvement qu’avec un équipage immobile', () => {
  const spread = (still) => {
    const s = start(15, 135, { calm: true, seconds: 60 });
    if (still) s.assist.crew = false;
    let [n, sum, square] = [0, 0, 0];
    run(s, 180, () => { const h = s.boat.heel / DEG; n++; sum += h; square += h * h; });
    return Math.sqrt(square / n - (sum / n) ** 2);
  };
  assert.ok(spread(false) < spread(true) + 1); // avec une moyenne de 1 s, l'écart dépassait 6°
});

test('barreur Régate : cap moyen juste, malgré le retard et l’écart toléré', () => {
  for (const [knots, twa] of [[15, 45], [20, 90], [20, 135]]) {
    const s = start(knots, twa, { seconds: 60 });
    let [sum, n] = [0, 0];
    run(s, 180, () => { sum += wrap(s.boat.heading - s.course) / DEG; n++; });
    assert.ok(Math.abs(sum / n) < 0.4, `${knots} nœuds, ${twa}° : ${(sum / n).toFixed(2)}°`);
  }
});

test('au départ et quand on lui rend la main, il part de sa place au lieu de croire le bateau à plat', () => {
  for (const knots of [12, 25]) {
    const s = new Simulation({ windFrom: 0, knots, puff: 1 });
    let worst = 0;
    run(s, 10, () => { worst = Math.max(worst, Math.abs(s.boat.heel) / DEG); assert.ok(s.boat.crewSide > 0.4); });
    assert.ok(worst < 48, `${knots} nœuds : ${worst.toFixed(0)}°`);
    s.assist.crew = false;
    run(s, 10);
    s.assist.crew = true;
    run(s, 5, () => assert.ok(s.boat.crewSide > 0.9));
  }
});

test('écoutes : sans délai pendant une manœuvre commandée, avec délai le reste du temps', () => {
  const first = (ready) => {
    const [crew, b, c] = [new Crew(L), createBoat({ awa: 0.5, tws: 6, aws: 8 }), createControls()];
    const go = (seconds, each = () => true) => {
      for (let t = 0; t < seconds; t += STEP) {
        crew.trim(b, c, STEP, ready);
        Object.assign(b.trim, Object.fromEntries(Object.keys(b.trim).map((k) => [k, c[k]])));
        if (!each(t)) return t;
      }
      return null;
    };
    go(30);
    const before = c.mainSheet;
    b.awa = 1.2;
    return go(5, () => Math.abs(c.mainSheet - before) < 0.02);
  };
  assert.ok(first(false) - first(true) > L.trimDelay * 0.7);
});

test('sans hasard : deux navigations identiques donnent le même résultat', () => {
  const [a, b] = [0, 1].map(() => { const s = start(20, 45, { puff: 1 }); s.turn(); run(s, 30); return s.boat; });
  assert.deepEqual([a.x, a.z, a.heel, a.crewSide], [b.x, b.z, b.heel, b.crewSide]);
});
