// Butée de la bôme sur les haubans : tirée de la géométrie, progressive, sans rebond.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sail } from '../tools/bench.mjs';
import { J80 } from '../src/data/j80.js';
import { autoTrim } from '../src/sim/boat/assist.js';
import { stepBoat } from '../src/sim/boat/boat.js';
import { BOOM_STOP, BOOM_TOUCH, againstShrouds, contactAngle, withoutShrouds } from '../src/sim/boat/rig.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { DEG, KNOT } from '../src/sim/util.js';

test('la butée vient de la géométrie : une cote mesurée la déplace sans toucher au code', () => {
  assert.equal(BOOM_STOP, contactAngle(J80.rig));
  assert.ok(Math.abs(BOOM_STOP / DEG - 68.6) < 0.3, `${BOOM_STOP / DEG}°`);
  const at = (over) => contactAngle({ ...J80.rig, ...over }) / DEG;
  const now = BOOM_STOP / DEG;
  assert.ok(at({ chainplateHalf: 0.93, lowerHalf: 0.88 }) < now - 1.5, 'cadènes plus près de l’axe');
  assert.ok(at({ boomRadius: 0.06 }) < now - 0.5, 'bôme plus grosse');
  assert.ok(at({ gooseneckBack: 0.09 }) > now + 1.5, 'pivot plus en arrière');
});

test('contact progressif : même angle avant, ralentissement continu, jamais au-delà', () => {
  assert.equal(againstShrouds(BOOM_TOUCH - 1e-9), BOOM_TOUCH - 1e-9);
  let last = 0;
  for (let a = 0; a < 95 * DEG; a += 0.05 * DEG) {
    const b = againstShrouds(a);
    assert.ok(b >= last && b - last <= 0.05 * DEG + 1e-12 && b < BOOM_STOP);
    assert.ok(Math.abs(withoutShrouds(b) - a) < 1e-6);
    last = b;
  }
  const slope = (againstShrouds(BOOM_TOUCH + 1e-6) - againstShrouds(BOOM_TOUCH)) / 1e-6;
  assert.ok(Math.abs(slope - 1) < 1e-3, 'aucune cassure au premier contact');
});

/** Empannage écoute filée par 25 nœuds, barre imposée. @returns suite des angles de bôme (rad) et de leurs pas */
function gybe(dt, side = 1) {
  const b = createBoat({ heading: -side * 170 * DEG, u: 3.6, side, jibSide: side, boom: -side * againstShrouds(82 * DEG), crewSide: 0 });
  const c = createControls({ mainSheet: 0, vang: 0.8, crew: 0 });
  Object.assign(b.trim, { mainSheet: 0, vang: 0.8 });
  const boom = [];
  for (let t = 0; t < 8; t += dt) {
    c.helm = b.side === side ? -side * 0.6 : 0; // barre tenue jusqu'à ce que le vent emporte la bôme
    stepBoat(b, c, { wind: { speed: 25 * KNOT, dir: 0 } }, dt);
    boom.push(b.boom * side);
  }
  return boom;
}

for (const side of [1, -1]) {
  test(`empannage violent à 25 nœuds, bord ${side > 0 ? 'tribord' : 'bâbord'} : ni saut, ni dépassement, ni rebond, même avec un pas divisé par deux`, () => {
    const runs = [1 / 120, 1 / 240].map((dt) => gybe(dt, side));
    const most = runs.map((r) => Math.max(...r.slice(1).map((v, i) => Math.abs(v - r[i]))));
    // Changement de vitesse de la bôme dans la zone de contact, d'un pas au suivant : il doit s'effacer avec le pas.
    // Le freinage dure environ 0,012 s : il faut un pas nettement plus court pour le voir converger.
    const jerk = [1 / 960, 1 / 1920].map((dt) => {
      const r = gybe(dt, side);
      return Math.max(...r.slice(2).map((v, i) => (r[i] > BOOM_TOUCH ? Math.abs(v - 2 * r[i + 1] + r[i]) / dt : 0)));
    });
    for (const r of runs) {
      assert.ok(r[0] < 0 && Math.max(...r) > BOOM_TOUCH, 'la bôme traverse et touche les haubans');
      assert.ok(Math.max(...r.map(Math.abs)) < BOOM_STOP);
      const hit = r.findIndex((v) => v > BOOM_TOUCH);
      const settle = r.slice(hit, hit + r.length / 16);
      assert.ok(settle.every((v, i) => i === 0 || v >= settle[i - 1] - 1e-9), 'elle ne repart pas en arrière');
    }
    assert.ok(Math.abs(most[1] / most[0] - 0.5) < 0.1, `${most}`);
    assert.ok(Math.abs(jerk[1] / jerk[0] - 0.5) < 0.1, `${jerk}`);
    assert.ok(Math.abs(runs[0].at(-1) - runs[1].at(-1)) < 0.5 * DEG);
  });
}

test('le réglage automatique ne choque pas au-delà des haubans', () => {
  const r = sail({ tws: 15, twa: 160, seconds: 40 });
  assert.ok(Math.abs(r.state.boom) > BOOM_TOUCH && Math.abs(r.state.boom) < BOOM_STOP);
  assert.ok(r.controls.mainSheet > 0.05, `écoute ${r.controls.mainSheet}`);
  // Bôme loin des haubans, il ignore la butée.
  const c = createControls();
  const b = createBoat({ awa: 170 * DEG, tws: 8, boom: -0.3 });
  for (let i = 0; i < 600; i++) autoTrim(b, c, 1 / 60);
  assert.ok(c.mainSheet < 0.02);
});
