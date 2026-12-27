// Panneau pendant l'empannage : ce qu'il dit vient de l'état réel, V et Maj + V font ce qui est annoncé.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GYBE_ACTIONS, GybeWatch, gybeActions, gybeStatus, runGybe } from '../src/app/gybe-status.js';
import { command } from '../src/app/keyboard.js';
import { announcement } from '../src/app/reef-status.js';
import { turnAction } from '../src/app/turn-button.js';
import { DEG, wrap } from '../src/sim/util.js';
import { start } from '../tools/spi/run.mjs';

const dt = 1 / 120;
/** Bateau prêt, avec la mémoire du panneau, relue à chaque pas. */
function ready(tws = 12) {
  const s = start({ tws, twa: 140, draw: 1, v: 6.5 }); const watch = new GybeWatch(); const said = [];
  const run = (seconds, until, each) => { for (let t = 0; t < seconds; t += dt) { each?.(); s.step(dt); watch.update(s, dt); const st = gybeStatus(s, watch); if (st) { const a = announcement(st); if (said.at(-1) !== a) said.push(a); if (st.step) { assert.equal(st.steps.filter((x) => x.current).length, 1); assert.ok(st.measure.value >= 0 && st.measure.value <= 1); } } if (until?.(st)) return true; } return false; };
  run(30); return { s, watch, run, said, status: () => gybeStatus(s, watch) };
}

test('V et Maj + V : jamais avec Ctrl, Cmd, Alt ou AltGr, ni en répétition', () => {
  const key = (more = {}) => command({ code: 'KeyV', ...more })?.type ?? null;
  assert.equal(key(), 'turn-main'); assert.equal(key({ shiftKey: true }), 'turn-cancel'); assert.equal(key({ repeat: true }), null);
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) for (const shiftKey of [false, true]) assert.equal(key({ [mod]: true, shiftKey }), null);
  assert.equal(key({ getModifierState: (m) => m === 'AltGraph' }), null);
});

test('empannage commandé : les cinq gestes dans l’ordre, sans retour en arrière ni annonce de chiffres', () => {
  const { s, run, said, status } = ready(); assert.equal(turnAction(s), 'spi-gybe'); assert.equal(status(), null);
  s.turn(); assert.equal(turnAction(s), null); const seen = [];
  run(90, () => !s.gybe, () => { const st = status(); if (st && seen.at(-1) !== st.step) seen.push(st.step); });
  assert.deepEqual(seen, ['bear', 'clew', 'main', 'sheet', 'fill']); assert.equal(status(), null); assert.equal(turnAction(s), 'spi-gybe');
  assert.ok(said.every((a) => !/\d/.test(a)), said.join(' / '));
});

test('interrompre, reprendre, annuler, empanner quand même : le bouton dit et fait la même chose', () => {
  const { s, run, status } = ready(); s.turn(); run(20, () => s.boat.spi.near > 0.6);
  const act = (slot, want) => { const a = gybeActions(s)[slot]; assert.equal(a, want); assert.ok(GYBE_ACTIONS[a]); runGybe(s, a); run(1); };
  act('main', 'pause-gybe'); assert.match(status().name, /interrompu/); assert.match(status().title, /Reste à faire : passer le point/);
  act('main', 'resume-gybe'); act('cancel', 'undo-gybe'); assert.match(status().name, /annulé/); assert.equal(status().steps.length, 2);
  act('cancel', 'redo-gybe'); assert.ok(run(90, () => !s.gybe)); assert.equal(s.boat.spi.set, -1); assert.equal(gybeActions(s), null);
});

test('annulé après le passage : le retour montre tous ses gestes, sans changer de liste en route', () => {
  const { s, run, status } = ready(); s.turn(); assert.ok(run(60, () => s.boat.spi.set === -1 && s.boat.spi.near < 0.6)); s.cancelGybe(); const sizes = new Set();
  assert.ok(run(90, () => !s.gybe, () => { const st = status(); if (st) sizes.add(st.steps.length); })); assert.deepEqual([...sizes], [5]); assert.equal(s.boat.spi.set, 1);
});

test('à la barre seule : le spi attend devant l’étai, dit d’abattre encore, et V ne lance rien', () => {
  const { s, run, status } = ready(14); const hold = (a) => () => s.steer(Math.max(-1, Math.min(1, (2 * wrap(s.boat.twa - a * DEG) - 1.7 * s.boat.r) / 0.6)));
  assert.ok(run(60, (st) => !!st?.stop, hold(-145))); assert.match(status().stop.title, /attend devant l’étai/); assert.match(status().stop.todo, /abattez encore pour laisser passer le spi/);
  assert.equal(turnAction(s), null); assert.equal(gybeActions(s), null); assert.deepEqual(status().steps.map((x) => x.state), ['fait', 'arrêté', 'à venir', 'à venir']);
  assert.ok(run(60, () => s.boat.spi.near === 0 && s.boat.spi.set === s.boat.side, hold(-170))); run(2, null, hold(-150)); assert.equal(status(), null);
});

test('trop de gîte, départ au lof, marche arrière, voiles choquées : chacun sa raison et son geste', () => {
  const { s, watch, run } = ready(); s.turn(); run(60, () => s.boat.spi.set === -1 && s.boat.side === -1); const stop = () => gybeStatus(s, watch).stop;
  assert.equal(stop(), null); s.spiShift.halt = true; assert.match(stop().title, /Trop de gîte/); assert.match(stop().todo, /choquez tout et abattez/); s.spiShift.halt = false;
  s.boat.loose = true; assert.match(stop().todo, /reprenez les réglages/); s.boat.loose = false;
  run(60, () => s.boat.spi.near === 0); s.steer(0); s.boat.twa = -90 * DEG; assert.match(stop().title, /Départ au lof/); s.boat.loose = true; assert.doesNotMatch(stop().todo, /choquez/);
  s.boat.u = -0.5; assert.match(stop().todo, /^inversez la barre/);
});

test('virer sous spi : refusé ; sans spi, rien ne change', () => {
  const { s } = ready(); s.boat.twa = 80 * DEG; assert.equal(turnAction(s), null); s.turn(); assert.equal(s.maneuver, null);
  s.boat.spi = null; assert.equal(turnAction(s), 'tack'); s.boat.twa = 120 * DEG; assert.equal(turnAction(s), 'gybe');
});
