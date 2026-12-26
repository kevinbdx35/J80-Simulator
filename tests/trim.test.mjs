// Chaque réglage doit avoir une conséquence physique mesurable, dans le sens attendu.
import assert from 'node:assert/strict';
import test from 'node:test';
import { shapeJib, shapeMain } from '../src/sim/boat/shape.js';
import { TRIMS } from '../src/sim/boat/state.js';
import { sail } from '../tools/bench.mjs';

const cache = new Map();
/** Part du réglage automatique figé, puis change une seule commande. */
function vary(tws, twa, change, crew) {
  const key = `${tws}/${twa}`;
  if (!cache.has(key)) {
    const base = sail({ tws, twa });
    cache.set(key, { trim: Object.fromEntries(TRIMS.map((k) => [k, base.controls[k]])), crew: base.controls.crew, u: base.state.u });
  }
  const { trim, crew: held, u } = cache.get(key);
  return sail({ tws, twa, trim: { ...trim, ...change }, crew: crew ?? held, seconds: 35, u });
}

test('écoute de grand-voile : choquée elle faseye et ralentit, trop bordée elle décroche', () => {
  const [ref, eased, tight] = [{}, { mainSheet: 0 }, { mainSheet: 1 }].map((c) => vary(14, 90, c));
  assert.ok(eased.speed < ref.speed - 0.5 && eased.heel < ref.heel - 2.5);
  assert.ok(tight.speed < ref.speed - 0.5 && tight.state.main.stall > ref.state.main.stall);
});

test('écoute de foc : choquée elle ralentit et redresse', () => {
  const [ref, eased] = [vary(16, 45, {}), vary(16, 45, { jibSheet: 0 })];
  assert.ok(eased.speed < ref.speed - 0.3 && eased.heel < ref.heel - 5 && eased.state.jib.luff > 0.5);
});

test('chariot sous le vent : moins de gîte et une barre plus douce', () => {
  const [up, down] = [1, -1].map((traveller) => vary(16, 45, { traveller }));
  assert.ok(down.heel < up.heel - 4 && down.helm < up.helm - 1);
});

test('hale-bas au portant : il ferme la chute, donc plus de puissance', () => {
  const [off, on] = [0, 1].map((vang) => vary(14, 90, { vang }));
  assert.ok(on.state.main.twist < off.state.main.twist - 0.1 && on.speed > off.speed + 0.1 && on.heel > off.heel + 3);
});

test('pataras : il aplatit et ouvre, donc gîte moins et va plus vite dans la brise, moins dans le petit temps', () => {
  const [soft, hard] = [0, 1].map((backstay) => vary(16, 45, { backstay }));
  assert.ok(hard.heel < soft.heel - 2 && hard.speed > soft.speed + 0.08);
  assert.ok(vary(8, 45, { backstay: 1 }).speed < vary(8, 45, { backstay: 0 }).speed - 0.02);
});

test('cunningham : il ramène le creux vers l’avant, utile dans la brise', () => {
  const [off, on] = [0, 1].map((cunningham) => vary(16, 45, { cunningham }));
  assert.ok(on.speed > off.speed + 0.08);
  assert.ok(vary(8, 45, { cunningham: 1 }).speed < vary(8, 45, { cunningham: 0 }).speed - 0.02);
});

test('bordure : étarquée, elle aplatit le bas de la grand-voile et ôte de la puissance au portant', () => {
  const [loose, tight] = [0, 1].map((outhaul) => vary(14, 90, { outhaul }));
  assert.ok(tight.heel < loose.heel - 0.6 && tight.speed < loose.speed - 0.02);
});

test('chariots de foc reculés : le haut du foc s’ouvre, moins de gîte', () => {
  const [front, back] = [0, 1].map((jibCar) => vary(16, 45, { jibCar }));
  assert.ok(back.state.jib.twist > front.state.jib.twist + 0.1 && back.heel < front.heel - 2);
});

test('équipage : au rappel, moins de gîte et plus de vitesse', () => {
  const [middle, rail] = [0, 1].map((crew) => vary(14, 45, {}, crew));
  assert.ok(rail.heel < middle.heel - 5 && rail.speed > middle.speed + 0.2);
});

test('les réglages ne changent que la forme des voiles', () => {
  const t = { mainSheet: 0.8, traveller: 0, vang: 0.3, cunningham: 0, outhaul: 0, backstay: 0, jibSheet: 0.9, jibCar: 0 };
  const shape = (f, c) => f({ ...t, ...c }, 8, { camber: [0, 0, 0] });
  assert.ok(shape(shapeMain, { outhaul: 1 }).camber[0] < shape(shapeMain, {}).camber[0] - 0.05);
  assert.ok(shape(shapeMain, { backstay: 1 }).camber[2] < shape(shapeMain, {}).camber[2] - 0.05);
  assert.ok(shape(shapeMain, { cunningham: 1 }).draft < shape(shapeMain, {}).draft - 0.1);
  assert.ok(shape(shapeJib, { backstay: 1 }).camber[1] < shape(shapeJib, {}).camber[1]);
});
