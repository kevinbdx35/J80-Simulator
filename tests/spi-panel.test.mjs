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

test('conseil d’affalage : au-delà de 16 nœuds, trop près du vent, et adapté à ce qui est déjà fait', () => {
  const shown = (kn, twa, over = {}) => { const t = new SpiTips(); t.update({ steadyWind: kn * KNOT, boat: { heading: 0, twa: -twa * DEG }, spiWork: { goal: null }, spiBusy: true, reefBusy: false, ...over }, 0.1); return t.shown; };
  assert.equal(shown(15.9, 120), null); assert.equal(shown(16.1, 120), 'drop'); assert.equal(shown(20, 150), null); assert.equal(shown(20, 120, { spiWork: { goal: 'up' } }), null); assert.equal(shown(20, 120, { spiBusy: false }), null);
  const s = sail(); s.setSpi(100); assert.match(spiStatus(s, { shown: 'drop' }).tip, /choquez tout, abattez vers 150°/); s.loosen(true); assert.doesNotMatch(spiStatus(s, { shown: 'drop' }).tip, /choquez/);
});

test('conseil de hissage et d’empannage : un angle par force de vent, « vous y êtes » une fois atteint', () => {
  const advice = (kn, twa) => { const t = new SpiTips(); t.update({ steadyWind: kn * KNOT, boat: { heading: 0, twa: twa * DEG }, spiWork: { goal: null }, spiBusy: false, reefBusy: false }, 0.1); return t.advice; };
  assert.equal(advice(13.9, 120), null);
  for (const [kn, angle] of [[14, 120], [16, 130], [18, 140], [20, 150], [24, 150]]) { assert.equal(advice(kn + 0.01, 100).angle, angle); assert.ok(!advice(kn + 0.01, angle - 5).there && advice(kn + 0.01, -angle).there); }
  const s = sail(); const at = (a) => spiStatus(s, { advice: a }).tip;
  assert.match(at(advice(16.1, 100)), /Vers 16 nœuds, abattez à 130° avant de hisser/); assert.match(at(advice(16.1, 135)), /hissez à 130°. Vous y êtes/); assert.equal(at(null), '');
  s.setSpi(100); assert.match(at(advice(18.1, 100)), /Avant d’empanner dans cette brise, abattez vers 140°/); assert.equal(at(advice(18.1, 145)), '');
});

test('conseils : 30 minutes de vent du jeu, sans changement rapide', () => {
  for (const knots of [15, 17]) {
    const s = new Simulation({ windFrom: 0, knots, puff: 0.8 }); s.boat.twa = 125 * DEG; const tips = new SpiTips(); const at = []; let was;
    for (let t = 0; t < 1800; t += 0.05) { // le vent seul, au même endroit : assez pour juger le conseil
      s.wind.update(0.05); s.wind.sample(0, 0, null, s.env.wind); s.steadyWind += (s.env.wind.speed - s.steadyWind) * (1 - Math.exp(-0.05 / 4));
      tips.update(s, 0.05); const now = tips.advice?.angle ?? 0; if (now !== was) at.push(t); was = now;
    }
    for (let i = 2; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 10, `${knots} nœuds : ${at.map(Math.round)}`);
    assert.ok(at.length <= 60, `${knots} nœuds : ${at.length} changements`);
  }
});

test('« Vous y êtes » ne clignote pas à cap constant, même juste sous l’angle conseillé, et suit la barre', () => {
  for (const twa of [125, 127, 129]) {
    const s = new Simulation({ windFrom: 0, knots: 16, puff: 0.8 }); s.boat.heading = s.course = -twa * DEG; s.boat.twa = twa * DEG; const tips = new SpiTips(); let n = 0; let was;
    for (let t = 0; t < 420; t += STEP) { s.step(STEP); tips.update(s, STEP); const now = tips.advice?.there; if (t > 20 && was !== undefined && now !== was) n++; was = now; }
    assert.ok(n <= 2, `${twa}° : ${n} changements en 7 minutes`);
  }
  const tips = new SpiTips(); const sim = { steadyWind: 16 * KNOT, boat: { heading: 0, twa: 110 * DEG }, spiWork: { goal: null }, spiBusy: false, reefBusy: false };
  for (let t = 0; t < 5; t += 0.1) tips.update(sim, 0.1); assert.ok(!tips.advice.there);
  sim.boat = { heading: -30 * DEG, twa: 140 * DEG }; let t = 0; for (; t < 60 && !tips.advice.there; t += 0.1) tips.update(sim, 0.1); assert.ok(t < 20, `${t} s`);
});
