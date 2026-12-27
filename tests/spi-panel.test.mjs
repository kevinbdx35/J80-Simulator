// Panneau du spi : ce qu'il dit vient de l'état réel, chaque bouton fait ce qu'il annonce, et les conseils ne clignotent pas.
import assert from 'node:assert/strict';
import test from 'node:test';
import { command } from '../src/app/keyboard.js';
import { GuardedAction, announcement } from '../src/app/reef-status.js';
import { SPI_ACTIONS, SpiTips, runSpi, spiActions, spiStatus, spiStop } from '../src/app/spi-status.js';
import { SPI } from '../src/data/spinnaker.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';

const STEP = 1 / 120;
const sail = (knots = 10, twa = 130) => {
  const s = new Simulation({ windFrom: 0, knots, puff: 0 });
  s.boat.heading = s.course = -twa * DEG; s.boat.twa = twa * DEG;
  for (let t = 0; t < 15; t += STEP) s.step(STEP);
  return s;
};
const until = (s, ready, each = () => {}) => {
  for (let t = 0; t < 120; t += STEP) { if (ready()) return; s.step(STEP); each(); }
  assert.fail('état jamais atteint');
};
const act = (s, slot) => runSpi(s, spiActions(s)[slot]);

test('les boutons disent et font la même chose dans chaque état', () => {
  const s = sail(); const is = (main, cancel) => { assert.deepEqual(spiActions(s), { main, cancel }); for (const a of [main, cancel]) assert.ok(a === null || SPI_ACTIONS[a]); };
  is('hoist', null); act(s, 'main'); is('pause-up', 'undo-up');
  act(s, 'main'); assert.ok(s.spiWork.paused); is('resume-up', 'undo-up');
  act(s, 'main'); is('pause-up', 'undo-up'); act(s, 'cancel'); assert.equal(s.spiWork.goal, 'down'); is('pause-down', 'undo-down');
  act(s, 'cancel'); until(s, () => !s.spiWork.goal); is('drop', null);
  act(s, 'main'); is('pause-down', 'undo-down'); act(s, 'main'); is('resume-down', 'undo-down'); act(s, 'main'); until(s, () => !s.spiWork.goal); is('hoist', null);
  assert.equal(SPI_ACTIONS['undo-up'][1], 'affaler le spi'); assert.equal(SPI_ACTIONS['undo-down'][1], 'rehisser le spi');
});

test('avec un ris : grisé, la raison est donnée, et le bouton ne fait rien', () => {
  const s = sail(); s.reefing.start('take'); s.step(STEP); let st = spiStatus(s, 'hoist');
  assert.ok(st.blocked); assert.match(st.info, /Annulez d’abord la prise de ris/); assert.equal(st.tip, ''); act(s, 'main'); assert.equal(s.boat.spi, null);
  until(s, () => !s.reefing.goal); st = spiStatus(s); assert.ok(st.blocked); assert.match(st.info, /Larguez d’abord le ris/);
});

test('la progression suit la voile, un seul geste à la fois ; les annonces ne la lisent pas', () => {
  const s = sail(); const seen = new Set(); const said = [];
  const watch = () => {
    const st = spiStatus(s);
    if (st.step) { seen.add(st.step); assert.equal(st.steps.filter((x) => x.current).length, 1); assert.ok(st.measure.value >= 0 && st.measure.value <= 1); if (st.step === 'hoist') assert.equal(st.measure.value, s.boat.spi.hoist); }
    const a = announcement(st); if (said.at(-1) !== a) said.push(a);
  };
  for (const want of [true, false]) { s.askSpi(want); s.step(STEP); until(s, () => !s.spiWork.goal, watch); watch(); }
  assert.deepEqual([...seen].sort(), ['furl', 'gather', 'hoist', 'lower', 'release', 'retract', 'return', 'sheet', 'sprit', 'tack', 'unfurl']);
  assert.ok(said.length <= 16, `${said.length} annonces`); assert.ok(said.every((a) => !/\d,\d| %/.test(a)));
});

test('chaque arrêt donne sa raison et le geste à faire ; « choquez tout » disparaît quand c’est fait', () => {
  const s = sail(); s.askSpi(true); until(s, () => s.boat.spi?.hoist > 0.3); assert.equal(spiStop(s), null);
  for (const [k, v, title, todo] of [['stuck', 'hoist', /drisse tire trop fort/, /abattez vers 150°, ou annulez/], ['stuck', 'tack', /amure tire trop fort/, /finir l’affalage/], ['stuck', 'lower', /voile tire trop fort/, /abattez/], ['halt', 'heel', /Trop de gîte/, /choquez tout et abattez/], ['halt', 'side', /à contre/, /autre bord/]]) {
    s.spiWork.stuck = s.spiWork.halt = null; s.spiWork[k] = v; const st = spiStatus(s);
    assert.match(st.stop.title, title); assert.match(st.stop.todo, todo); assert.match(st.name, /arrêté/); assert.ok(st.stop.text);
  }
  s.boat.loose = true; assert.doesNotMatch(spiStop(s).todo, /choquez/);
  s.spiWork.pause(); assert.equal(spiStatus(s).stop, null); assert.match(spiStatus(s).name, /interrompu/);
});

test('H agit seule ou avec Maj, jamais avec Ctrl, Cmd, Alt ou AltGr, ni en répétition', () => {
  const key = (more = {}) => command({ code: 'KeyH', ...more })?.type ?? null;
  assert.equal(key(), 'spi-main'); assert.equal(key({ shiftKey: true }), 'spi-cancel');
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) for (const shiftKey of [false, true]) assert.equal(key({ [mod]: true, shiftKey }), null);
  assert.equal(key({ getModifierState: (m) => m === 'AltGraph' }), null); assert.equal(key({ repeat: true }), null);
});

test('fin du hissage et de l’affalage : un appui juste avant interrompt, juste après il ne fait rien, une seconde plus tard il agit', () => {
  for (const [want, next] of [[true, 'down'], [false, 'up']]) {
    const s = sail(); if (!want) { s.askSpi(true); until(s, () => !s.spiWork.goal); }
    const g = new GuardedAction(); let now = 0; const follow = () => { now += STEP * 1000; g.follow(spiActions(s).main, now); }; const press = () => { if (g.ready(now)) runSpi(s, g.action); g.follow(spiActions(s).main, now); };
    const wait = (t) => { for (let x = 0; x < t; x += STEP) { s.step(STEP); follow(); } };
    follow(); s.askSpi(want); const { hands } = s.boat; until(s, () => s.spiWork.act === 'return' && Math.max(...Object.values(hands)) < 0.02, follow);
    press(); assert.ok(s.spiWork.paused, 'juste avant'); wait(1.1); press(); assert.ok(!s.spiWork.paused); until(s, () => !s.spiWork.goal, follow);
    press(); assert.equal(s.spiWork.goal, null, 'juste après'); wait(0.98); press(); assert.equal(s.spiWork.goal, null); wait(0.05); press(); assert.equal(s.spiWork.goal, next);
  }
});

test('conseils : seuils estimés de 14 et 16 nœuds, seulement trop près du vent, et adaptés à ce qui est déjà fait', () => {
  assert.equal(SPI.tips.hoist, 14); assert.equal(SPI.tips.drop, 16);
  const shown = (kn, twa, over = {}) => { const t = new SpiTips(); const s = { steadyWind: kn * KNOT, boat: { twa: -twa * DEG }, spiWork: { goal: null }, spiBusy: false, reefBusy: false, ...over }; t.update(s, 0.1); return t.shown; };
  assert.equal(shown(13.9, 120), null); assert.equal(shown(14.1, 120), 'hoist'); assert.equal(shown(20, 150), null); assert.equal(shown(20, 120, { spiWork: { goal: 'up' } }), null); assert.equal(shown(20, 120, { reefBusy: true, reefing: { goal: null } }), null);
  assert.equal(shown(15.9, 120, { spiBusy: true }), null); assert.equal(shown(16.1, 120, { spiBusy: true }), 'drop');
  const s = sail(); assert.match(spiStatus(s, 'hoist').tip, /Abattez vers 150° avant de hisser/); s.setSpi(100); assert.match(spiStatus(s, 'drop').tip, /choquez tout, abattez vers 150°/); s.loosen(true); assert.doesNotMatch(spiStatus(s, 'drop').tip, /choquez/);
});

test('conseils : le vent de la mer du jeu ne les fait pas clignoter, même juste au seuil', () => {
  for (const knots of [13, 14, 15]) for (const draw of [1, 2]) {
    const s = new Simulation({ windFrom: 0, knots, puff: 0.8 }); s.wind.time = draw * 23; s.boat.heading = s.course = -125 * DEG; s.boat.twa = 125 * DEG;
    const tips = new SpiTips(); const at = []; let was = null;
    for (let t = 0; t < 300; t += STEP) { s.step(STEP); tips.update(s, STEP); if (tips.shown !== was) { at.push(t); was = tips.shown; } }
    for (let i = 2; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 10, `${knots} nœuds : ${at}`);
    assert.ok(at.length <= 8, `${knots} nœuds : ${at.length} changements en 5 minutes`);
  }
});
