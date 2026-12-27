// Empannage du spi par l'intérieur : état réel, passage à vide, interruption, annulation, barre seule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../tools/spi/run.mjs';
import { SPI } from '../src/data/spinnaker.js';
import { DEG, wrap } from '../src/sim/util.js';

const dt = 1 / 120;
const ready = (tws = 12) => { const s = start({ tws, twa: 140, draw: 1, v: 6.5, options: { params: SPI } }); run(s, 30); return s; };
const run = (s, seconds, each) => { for (let t = 0; t < seconds; t += dt) { s.step(dt); if (each?.(s, t)) return t; } return null; };

test("le spi ne change de bord qu'à l'étai, vide, passage ouvert et sans saut", () => {
  const s = ready(); const { spi } = s.boat; s.turn(); let before = null;
  const t = run(s, 60, () => { if (spi.set === -1) return true; before = { near: spi.near, fill: spi.fill, x: spi.x, heel: spi.heelMoment, yaw: spi.yawMoment, awa: Math.abs(s.boat.awa) / DEG }; return false; });
  assert.ok(t !== null);
  assert.ok(before.near > 0.99); // il touche l'étai et change de bord dans le même pas
  assert.ok(before.fill < SPI.empty * 1.02 && before.awa > SPI.passage - 0.5);
  assert.ok(Math.abs(spi.x - before.x) < 1 && Math.abs(spi.heelMoment - before.heel) < 1 && Math.abs(spi.yawMoment - before.yaw) < 1);
});

test('la grand-voile passe après le spi, puis le bateau repart sur l’autre bord', () => {
  const s = ready(); const b = s.boat; s.turn();
  run(s, 60, () => { assert.ok(!(b.side === -1 && b.spi.set === 1)); return !s.maneuver; });
  assert.equal(s.maneuver, null);
  assert.equal(b.side, -1);
  run(s, 25);
  assert.ok(b.spi.fill > 0.8 && b.spi.near === 0);
});

test('vent trop de travers : le point d’écoute attend devant l’étai, même longtemps', () => {
  const s = ready(); const b = s.boat; s.turn(); s.maneuver.update = (boat, c) => { c.helm = Math.max(-1, Math.min(1, (2 * wrap(boat.twa - 150 * DEG) - 1.7 * boat.r) / 0.6)); };
  run(s, 60, () => { assert.equal(b.spi.set, 1); });
  assert.ok(b.spi.near < 1 && b.spi.near > 0.9);
});

test('interruption : rien ne bouge aux écoutes, puis la manœuvre reprend', () => {
  const s = ready(); const { spi } = s.boat; s.turn(); run(s, 20, () => spi.near > 0.4); s.holdGybe(true); s.step(dt);
  const { near, sheet } = spi; run(s, 15);
  assert.equal(spi.near, near); assert.equal(spi.sheet, sheet); assert.ok(spi.fill > 0.5);
  s.holdGybe(false); assert.ok(run(s, 70, () => !s.maneuver) !== null); assert.equal(spi.set, -1);
});

test('annulation, avant ou après le passage : le spi revient sur l’ancien bord', () => {
  for (const when of [(p) => p.near > 0.4, (p) => p.near === 1, (p) => p.set === -1]) {
    const s = ready(); const { spi } = s.boat; s.turn(); assert.ok(run(s, 60, () => when(spi)) !== null); s.cancelGybe();
    assert.ok(run(s, 90, () => !s.maneuver) !== null); assert.equal(spi.set, 1); assert.equal(s.boat.side, 1); run(s, 25); assert.ok(spi.fill > 0.8);
  }
});

test('à la barre seule, puis affalage demandé avec le spi resté devant l’étai : aucun blocage', () => {
  const s = ready(); const b = s.boat; s.steer(-0.45); assert.ok(run(s, 40, () => b.twa < 0 && b.twa > -140 * DEG) !== null);
  s.steer(null); s.course = b.heading + b.twa + 140 * DEG; run(s, 20);
  assert.ok(b.spi.near > 0.9 && b.spi.set !== b.side);
  s.askSpi(false); assert.ok(run(s, 150, () => b.spi === null) !== null);
});

test('« Choquer tout » pendant le passage, puis reprise : le spi se regonfle', () => {
  const s = ready(); const b = s.boat; s.turn(); run(s, 60, () => b.spi.near === 1); s.loosen(true); run(s, 5); s.loosen(false);
  assert.ok(run(s, 90, () => !s.maneuver && b.spi.near === 0 && b.spi.fill > 0.8) !== null);
});

test('le spi se vide du chemin fait par le point d’écoute, quel que soit le vent ; arrêté, il ne change plus', () => {
  const at = (tws) => { const s = ready(tws); const { spi } = s.boat; const seen = []; s.turn(); run(s, 20, () => { if (spi.near > 0.55 && spi.near < 0.85) seen.push([spi.near, spi.fill]); return spi.near > 0.85; }); return seen; };
  for (const seen of [at(8), at(16)]) for (const [near, fill] of seen) { const k = (near - SPI.clewEmpty[0]) / (SPI.clewEmpty[1] - SPI.clewEmpty[0]); assert.ok(Math.abs(fill - (1 - k * k * (3 - 2 * k))) < 1e-9); }
  const s = ready(); const { spi } = s.boat; s.turn(); run(s, 20, () => spi.near > 0.6); s.holdGybe(true); s.step(dt); const { fill } = spi; run(s, 15); assert.equal(spi.fill, fill);
  s.cancelGybe(); run(s, 40); assert.ok(spi.fill > 0.8 && spi.near === 0);
});

test('passage commencé à la barre seule, puis commandé : aucun saut de gonflement', () => {
  const s = ready(); const b = s.boat; s.steer(-0.45); assert.ok(run(s, 40, () => b.spi.near > 0.6 && b.side === b.spi.set) !== null);
  s.turn(); assert.ok(s.maneuver); let last = b.spi.fill;
  run(s, 60, () => { assert.ok(Math.abs(b.spi.fill - last) < 0.02); last = b.spi.fill; return !s.maneuver; }); assert.equal(s.maneuver, null); assert.equal(b.spi.set, b.side);
});

test("pause puis reprise, annulation, double annulation, à chaque geste : ni le point d'écoute ni les efforts ne sautent", () => {
  const K = { x: 30, y: 30, heelMoment: 90, yawMoment: 90 }; // N et N·m par pas, dans la seconde qui suit l'ordre. Au-delà, spi plein, le réglage d'écoute en fait davantage, en proportion du pas
  const STEPS = [(p) => p.set === 1 && p.near > 0.1, (p) => p.set === 1 && p.near > 0.6, (p) => p.set === 1 && p.near > 0.97, (p, b) => p.set === -1 && b.side === 1, (p, b) => p.set === -1 && b.side === -1 && p.near < 0.4, (p, b) => p.set === -1 && b.side === -1 && p.near === 0];
  for (const kind of ['pause', 'annule', 'double']) for (const [n, step] of STEPS.entries()) {
    const s = ready(16); const b = s.boat; const p = b.spi; s.turn(); assert.ok(run(s, 60, () => step(p, b)) !== null, `geste ${n}`);
    let last = null;
    const steady = (seconds) => run(s, seconds, (_, t) => {
      const now = { at: SPI.clewPath * p.set * (1 - p.near), x: p.x, y: p.y, heelMoment: p.heelMoment, yawMoment: p.yawMoment };
      if (last) { assert.ok(Math.abs(now.at - last.at) < 0.05, `${kind}, geste ${n} : ${Math.abs(now.at - last.at).toFixed(2)} m`); if (t <= 1) for (const k in K) assert.ok(Math.abs(now[k] - last[k]) < K[k], `${kind}, geste ${n}, ${k} : ${Math.abs(now[k] - last[k]).toFixed(0)}`); }
      last = now; return false;
    });
    steady(dt); if (kind === 'pause') s.holdGybe(true); else s.cancelGybe();
    steady(15); if (kind === 'pause') s.holdGybe(false); else if (kind === 'double') s.cancelGybe();
    steady(15);
  }
});
