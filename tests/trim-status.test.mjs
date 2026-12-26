// Lecture des réglages et des voiles : le repère montre la position atteinte, et le message l'état réel de la toile.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SailWatch, realTrim, sailState } from '../src/app/trim-status.js';
import { TRIMS, createBoat } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';

const STEP = 1 / 120;
const run = (s, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += STEP) { s.step(STEP); each(); } };
const sail = (knots, twa, manual = null) => {
  const s = new Simulation({ windFrom: 0, knots, puff: 0 });
  s.wind.sample = (x, z, q, o) => Object.assign(o, { speed: knots * KNOT, dir: 0 });
  s.boat.heading = s.course = -twa * DEG;
  run(s, 25);
  if (manual) {
    s.assist.trim = false;
    Object.assign(s.controls, manual);
    run(s, 12);
  }
  return s;
};
/** Messages affichés pendant quelques secondes, et leur part du temps. */
const messages = (s, key, seconds = 20) => {
  const watch = new SailWatch();
  run(s, 3, () => watch.update(s.boat[key], STEP));
  const seen = {};
  run(s, seconds, () => { const m = watch.update(s.boat[key], STEP); seen[m] = (seen[m] ?? 0) + STEP / seconds; });
  return seen;
};

test('commande et position réelle sont deux valeurs distinctes, et le repère rejoint la commande', () => {
  const s = sail(12, 60);
  s.assist.trim = false;
  const before = realTrim(s.boat, 'mainSheet');
  s.controls.mainSheet = 0;
  s.step(STEP);
  assert.equal(s.controls.mainSheet, 0);
  assert.ok(realTrim(s.boat, 'mainSheet') > before - 0.05, 'le repère ne saute pas avec le curseur');
  let last = realTrim(s.boat, 'mainSheet');
  run(s, 5, () => {
    const now = realTrim(s.boat, 'mainSheet');
    assert.ok(now <= last);
    last = now;
  });
  assert.equal(last, 0);
});

test('chaque réglage de voile a sa position réelle, lue dans le bateau', () => {
  const b = createBoat();
  TRIMS.forEach((k, i) => { b.trim[k] = i / 10; });
  TRIMS.forEach((k, i) => assert.equal(realTrim(b, k), i / 10));
});

test("pendant un virement, le repère de l'équipage traverse avec lui", () => {
  const s = sail(12, 45);
  assert.ok(realTrim(s.boat, 'crew') > 0.5);
  const side = s.boat.side;
  s.turn();
  let gap = 0;
  let least = 1;
  run(s, 25, () => {
    const real = realTrim(s.boat, 'crew');
    assert.ok(real >= -1 && real <= 1);
    gap = Math.max(gap, Math.abs(real - s.controls.crew));
    least = Math.min(least, real);
  });
  assert.equal(s.boat.side, -side);
  assert.ok(gap > 0.5 && least < 0, `${gap} ${least}`);
  assert.ok(realTrim(s.boat, 'crew') > 0.5, 'revenu au rappel, sur le nouveau bord');
});

test("prise de ris : l'écoute réelle s'écarte de la demande, et les réglages sans effet perdent leur repère", () => {
  const s = sail(15, 60);
  for (const k of ['outhaul', 'cunningham']) assert.notEqual(realTrim(s.boat, k), null);
  s.reefing.start('take');
  let gap = 0;
  run(s, 90, () => { gap = Math.max(gap, s.controls.mainSheet - realTrim(s.boat, 'mainSheet')); });
  assert.ok(s.boat.reef.hooked && !s.reefing.goal);
  assert.ok(gap > 0.1, `${gap}`);
  for (const k of ['outhaul', 'cunningham']) assert.equal(realTrim(s.boat, k), null);
  assert.notEqual(realTrim(s.boat, 'mainSheet'), null);
});

test('sans donnée fiable, aucune position réelle', () => {
  const b = createBoat();
  b.trim.vang = NaN;
  assert.equal(realTrim(b, 'vang'), null);
  assert.equal(realTrim(b, 'spi'), null);
});

test('le message suit les tranches de la voile', () => {
  assert.equal(sailState({ luffs: [0, 0, 0], stall: 0 }), 'Voile porte');
  assert.equal(sailState({ luffs: [0, 0, 1], stall: 0 }), 'Porte, haut ouvert');
  assert.equal(sailState({ luffs: [0, 1, 1], stall: 0 }), 'Voile faseye');
  assert.equal(sailState({ luffs: [1, 0, 0], stall: 0 }), 'Voile faseye');
  assert.equal(sailState({ luffs: [0, 0, 0], stall: 1 }), 'Voile décroche');
});

test('voile bien réglée par vent moyen : elle porte', () => {
  for (const twa of [60, 90]) assert.ok(messages(sail(10, twa), 'main')['Voile porte'] > 0.95, `${twa}°`);
});

test('20 nœuds au près : le haut est ouvert, le bas porte vraiment', () => {
  const s = sail(20, 42);
  const seen = messages(s, 'main');
  assert.ok(seen['Porte, haut ouvert'] > 0.8, JSON.stringify(seen));
  assert.ok(s.boat.main.luffs[0] < 0.1 && s.boat.main.luffs[2] > 0.5);
});

test('écoute choquée au près : la voile faseye, chacune pour elle', () => {
  const main = sail(12, 45, { mainSheet: 0 });
  assert.ok(messages(main, 'main')['Voile faseye'] > 0.99);
  assert.ok(messages(main, 'jib')['Voile porte'] > 0.95);
  const jib = sail(12, 45, { jibSheet: 0 });
  assert.ok(messages(jib, 'jib')['Voile faseye'] > 0.99);
});

test('foc à la limite dans les vagues de 20 nœuds : le message reste stable', () => {
  for (const twa of [42, 60]) {
    const s = new Simulation({ windFrom: 0, knots: 20, puff: 1 });
    s.boat.heading = s.course = -twa * DEG;
    run(s, 30);
    const watch = new SailWatch();
    let last = null;
    let changes = -1;
    run(s, 120, () => {
      const m = watch.update(s.boat.jib, STEP);
      if (m !== last) changes++;
      last = m;
    });
    assert.ok(changes <= 12, `${twa}° : ${changes} changements en 2 minutes`);
  }
});

test("le message attend que le haut s'ouvre pour de bon, mais annonce sans attendre une voile qui faseye", () => {
  const delay = (from, to, wanted) => {
    const watch = new SailWatch();
    for (let t = 0; t < 10; t += STEP) watch.update({ luffs: from, stall: 0 }, STEP);
    for (let t = 0; t < 10; t += STEP) if (watch.update({ luffs: to, stall: 0 }, STEP) === wanted) return t;
    return Infinity;
  };
  const open = delay([0, 0, 0], [0, 0, 1], 'Porte, haut ouvert');
  assert.ok(open > 2 && open < 2.6, `${open}`);
  assert.ok(delay([0, 0, 0], [1, 1, 1], 'Voile faseye') < 0.5);
  assert.ok(delay([0, 0, 1], [0, 1, 1], 'Voile faseye') < 0.5);
});
