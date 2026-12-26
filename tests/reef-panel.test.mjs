// Interface du ris : ce qu'elle dit vient de l'état réel, et chaque bouton fait ce qu'il annonce.
import assert from 'node:assert/strict';
import test from 'node:test';
import { command } from '../src/app/keyboard.js';
import { ACTIONS, GuardedAction, announcement, cappedTrim, idleTrims, reefActions, reefStatus, runAction, stopCause } from '../src/app/reef-status.js';
import { J80 } from '../src/data/j80.js';
import { shapeMain } from '../src/sim/boat/shape.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';

const { reef: R } = J80;
const STEP = 1 / 120;
const sail = (knots = 15, twa = 60) => {
  const s = new Simulation({ windFrom: 0, knots, puff: 0 });
  s.wind.sample = (x, z, q, o) => Object.assign(o, { speed: knots * KNOT, dir: 0 });
  s.boat.heading = s.course = -twa * DEG;
  for (let t = 0; t < 15; t += STEP) s.step(STEP);
  return s;
};
const until = (s, ready, each = () => {}) => {
  for (let t = 0; t < 120; t += STEP) {
    if (ready()) return;
    s.step(STEP);
    each();
  }
  assert.fail('état jamais atteint');
};
const act = (s, slot) => runAction(s, reefActions(s)[slot]);

test("les boutons disent et font la même chose dans chaque état", () => {
  const s = sail();
  assert.deepEqual(reefActions(s), { main: 'take', cancel: null });
  act(s, 'main');
  assert.deepEqual(reefActions(s), { main: 'pause-take', cancel: 'undo-take' });
  act(s, 'main');
  assert.equal(s.reefing.paused, true);
  assert.deepEqual(reefActions(s), { main: 'resume-take', cancel: 'undo-take' });
  act(s, 'main');
  assert.equal(s.reefing.paused, false);
  act(s, 'cancel');
  assert.deepEqual(reefActions(s), { main: 'pause-shake', cancel: 'undo-shake' });
  act(s, 'cancel');
  until(s, () => !s.reefing.goal);
  assert.deepEqual(reefActions(s), { main: 'shake', cancel: null });
  act(s, 'main');
  until(s, () => !s.reefing.goal);
  assert.deepEqual(reefActions(s), { main: 'take', cancel: null });
  assert.equal(ACTIONS['undo-take'][1], 'renvoyer la voile');
  assert.equal(ACTIONS['undo-shake'][1], 'reprendre le ris');
});

test('la progression suit la voile, et les annonces ne changent pas avec elle', () => {
  const s = sail();
  const said = [];
  const seen = new Set();
  const watch = () => {
    const st = reefStatus(s);
    if (st.step) {
      seen.add(st.step);
      assert.equal(st.steps.filter((x) => x.current).length, 1);
      assert.ok(st.measure.value >= 0 && st.measure.value <= st.measure.max);
      if (st.step === 'lower') assert.equal(st.measure.value, s.boat.reef.drop);
    }
    const a = announcement(st);
    if (said.at(-1) !== a) said.push(a);
  };
  for (const goal of ['take', 'shake']) {
    s.reefing.start(goal);
    s.step(STEP);
    until(s, () => !s.reefing.goal, watch);
    watch();
  }
  assert.equal(seen.size, 10, 'les dix gestes sont montrés');
  assert.ok(said.length <= 18, `${said.length} annonces`);
  assert.ok(said.every((a) => !/\d,\d/.test(a)), 'aucune mesure lue');
});

test("1,30 m est la descente pour crocher, 1,20 m celle du ris", () => {
  const s = sail();
  s.reefing.start('take');
  until(s, () => s.reefing.step === 'lower');
  assert.match(reefStatus(s).measure.text, /sur 1,30 m$/);
  assert.match(reefStatus(s).info, /1,30 m pour crocher : 1,20 m de ris et 10 cm de mou/);
  until(s, () => !s.reefing.goal);
  assert.equal(s.boat.reef.drop, R.height);
});

test('chaque arrêt donne sa raison, et la gîte dit quoi faire', () => {
  for (const [twa, type] of [[50, 'tack'], [140, 'gybe']]) {
    const s = sail(10, twa);
    s.reefing.start('take');
    until(s, () => s.reefing.step === 'lower');
    s.turn();
    s.step(STEP);
    assert.equal(stopCause(s), type);
    assert.match(announcement(reefStatus(s)), type === 'tack' ? /Virement/ : /Empannage/);
  }
  const s = sail();
  s.reefing.start('take');
  s.step(STEP);
  assert.match(reefStatus(s).info, /attend que l’écoute et le hale-bas soient choqués/);
  s.reefing.halt = 'heel';
  const { stop } = reefStatus(s, { from: 45 * DEG });
  assert.match(stop.todo, /route de départ, à 45° du vent.*lofez ou abattez/);
});

test("bordure et cunningham sont grisés exactement quand le calcul ne les lit plus", () => {
  const b = createBoat({ heading: 0 });
  const shape = (drop, hooked, trim) => {
    const out = { camber: [0, 0, 0] };
    shapeMain({ ...createControls(), ...trim }, 8, out, { ...b.reef, drop, hooked });
    return JSON.stringify(out);
  };
  for (const hooked of [false, true]) {
    for (let cm = 0; cm <= 130; cm++) {
      const reef = { ...b.reef, drop: cm / 100, hooked };
      const read = ['outhaul', 'cunningham'].some((k) => shape(cm / 100, hooked, { [k]: 0 }) !== shape(cm / 100, hooked, { [k]: 1 }));
      assert.equal(idleTrims(reef), !read, `${cm} cm`);
    }
  }
});

test('les valeurs demandées sont conservées pendant la manœuvre et reviennent', () => {
  const s = sail();
  Object.assign(s.assist, { trim: false });
  Object.assign(s.controls, { mainSheet: 0.8, vang: 0.5, outhaul: 0.33, cunningham: 0.44 });
  for (const goal of ['take', 'shake']) {
    s.reefing.start(goal);
    until(s, () => s.reefing.step === 'lower');
    assert.equal(cappedTrim(s.boat, s.controls, 'mainSheet').asked, 0.8);
    assert.ok(cappedTrim(s.boat, s.controls, 'mainSheet').real <= R.easedSheet + 1e-9);
    until(s, () => !s.reefing.goal);
  }
  for (let t = 0; t < 4; t += STEP) s.step(STEP);
  const { mainSheet, vang, outhaul, cunningham } = s.boat.trim;
  for (const [got, want] of [[mainSheet, 0.8], [vang, 0.5], [outhaul, 0.33], [cunningham, 0.44]]) assert.ok(Math.abs(got - want) < 1e-9);
  assert.equal(cappedTrim(s.boat, s.controls, 'mainSheet'), null);
  assert.equal(idleTrims(s.boat.reef), false);
});

test("un bouton qui change de sens attend une seconde", () => {
  const g = new GuardedAction();
  g.follow('take', 0);
  assert.ok(g.ready(0), 'prêt dès le départ');
  g.follow('pause-take', 500);
  assert.ok(!g.ready(500) && !g.ready(1499) && g.ready(1500));
  g.follow(null, 2000);
  assert.ok(!g.ready(9000), 'pas de bouton, pas d’action');
  g.follow('undo-take', 9000);
  assert.ok(!g.ready(9999) && g.ready(10000));
});

test('R agit seule ou avec Maj, jamais avec Ctrl, Cmd ou Alt, ni en répétition', () => {
  const key = (code, more = {}) => command({ code, ...more }, more.slider ?? null)?.type ?? null;
  assert.equal(key('KeyR'), 'reef-main');
  assert.equal(key('KeyR', { shiftKey: true }), 'reef-cancel');
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) for (const shiftKey of [false, true]) assert.equal(key('KeyR', { [mod]: true, shiftKey }), null);
  assert.equal(key('KeyR', { repeat: true }), null);
  assert.equal(key('ArrowLeft', { slider: 'keys' }), null);
  assert.equal(key('ArrowLeft', { slider: 'pointer' }), 'helm');
  for (const code of ['KeyA', 'KeyD', 'KeyV', 'KeyR']) assert.ok(key(code, { slider: 'keys' }), code);
});

test('fin automatique de la prise et du largage : un appui juste avant interrompt, un appui juste après ne fait rien', () => {
  for (const [goal, next] of [['take', 'shake'], ['shake', 'take']]) {
    const s = sail();
    if (goal === 'shake') {
      s.reefing.start('take');
      until(s, () => !s.reefing.goal);
    }
    const g = new GuardedAction();
    let now = 0; // ms, au rythme du calcul
    const follow = () => { now += STEP * 1000; g.follow(reefActions(s).main, now); };
    const press = () => { if (g.ready(now)) runAction(s, g.action); g.follow(reefActions(s).main, now); };
    follow();
    s.reefing.start(goal);
    until(s, () => s.reefing.step === 'return' && s.boat.reef.mate < 0.02, follow);
    press();
    assert.equal(s.reefing.paused, true, `${goal} : juste avant`);
    for (let t = 0; t < 1.1; t += STEP) { s.step(STEP); follow(); }
    press();
    assert.equal(s.reefing.paused, false);
    until(s, () => !s.reefing.goal, follow);
    press();
    assert.equal(s.reefing.goal, null, `${goal} : juste après`);
    for (let t = 0; t < 0.98; t += STEP) { s.step(STEP); follow(); }
    press();
    assert.equal(s.reefing.goal, null, `${goal} : avant une seconde`);
    for (let t = 0; t < 0.05; t += STEP) { s.step(STEP); follow(); }
    press();
    assert.equal(s.reefing.goal, next, `${goal} : après une seconde`);
  }
});
