// Quille fixe lestée : force latérale, dérive du bateau et stabilité.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80, PARAMETERS } from '../src/data/j80.js';
import { KEEL, UPPER_HEIGHT, crewMoment, righting, waterForces } from '../src/sim/boat/hydro.js';
import { TRIMS, createBoat, createControls } from '../src/sim/boat/state.js';
import { DEG } from '../src/sim/util.js';
import { sail } from '../tools/bench.mjs';

test('la quille est fixe : aucune commande ne la règle', () => {
  const names = [...TRIMS, ...Object.keys(createControls()), ...Object.keys(createBoat())].join(' ');
  assert.doesNotMatch(names, /keel|quille|board|d[ée]rive/i);
  assert.equal(Math.min(...J80.keel.profile.map((p) => p[1])), -J80.hull.draft);
});

test("la quille s'oppose à la dérive, et la force grandit avec l'angle puis décroche", () => {
  const force = (deg) => waterForces(createBoat(), 3, 3 * Math.tan(deg * DEG)).y;
  assert.ok(force(3) < 0 && force(-3) > 0);
  assert.ok(Math.abs(force(6) / force(3) - 2) < 0.15, 'proportionnelle aux petits angles');
  assert.ok(Math.abs(force(30)) < 2 * Math.abs(force(12)), 'décroche');
});

test('sans quille, le bateau glisse de côté et ne remonte plus au vent', () => {
  const kept = KEEL.slope;
  const normal = sail({ tws: 12, twa: 45 });
  KEEL.slope = 0;
  const without = sail({ tws: 12, twa: 45 });
  KEEL.slope = kept;
  assert.ok(normal.leeway > 2 && normal.leeway < 6, `dérive ${normal.leeway}`);
  assert.ok(without.leeway > 3 * normal.leeway, `sans quille ${without.leeway}`);
  assert.ok(without.vmg < 0.75 * normal.vmg);
});

test('le lest donne la stabilité du certificat', () => {
  const at = (deg, o) => -righting(deg * DEG, { crew: 0, ...o });
  assert.ok(Math.abs(at(1) / 9.81 - J80.hull.rightingPerDegree) < 0.1, 'moment mesuré à 1°');
  assert.ok(at(111) > 0 && at(112.5) < 0, 'limite de stabilité positive');
  assert.ok(UPPER_HEIGHT > 0.4 && UPPER_HEIGHT < 1.1, 'coque, pont et mât pèsent au-dessus de l’eau');
  // Même poids de plomb remonté à la flottaison : le bateau se retourne bien plus tôt.
  assert.ok(at(30, { ballastHeight: 0 }) < 0.6 * at(30));
  assert.ok(at(90) > 0 && at(90, { ballastHeight: 0 }) < 0);
});

test("l'équipage au vent redresse, surtout à plat", () => {
  assert.ok(crewMoment(1, 0) > 3000 && crewMoment(1, 0) < 3800);
  assert.ok(crewMoment(1, 60 * DEG) < 0.6 * crewMoment(1, 0));
});

test('chaque paramètre dit son origine', () => {
  for (const [group, items] of Object.entries(PARAMETERS)) {
    for (const [name, p] of Object.entries(items)) {
      assert.ok(['documented', 'estimated', 'calibrated'].includes(p.kind), `${group}.${name}`);
      if (p.kind === 'documented') assert.ok(p.source, `${group}.${name} sans source`);
      if (p.kind === 'calibrated') assert.ok(p.note, `${group}.${name} sans cible`);
    }
  }
});
