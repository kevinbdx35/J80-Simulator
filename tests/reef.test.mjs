// Ris, étape 1 : l'état du gréement et ses effets physiques. Aucun gain de vitesse n'est exigé.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80 } from '../src/data/j80.js';
import { stepBoat } from '../src/sim/boat/boat.js';
import { crewMoment } from '../src/sim/boat/hydro.js';
import { createReef, reefedMain, sailHold, stepReef } from '../src/sim/boat/reef.js';
import { shapeMain } from '../src/sim/boat/shape.js';
import { TRIMS, createBoat, createControls } from '../src/sim/boat/state.js';
import { DEG, KNOT } from '../src/sim/util.js';

const { main: M, reef: R } = J80;
const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) <= tolerance, `${what} : ${a} au lieu de ${b}`);
const strips = M.shares.map((s, i) => ({ area: M.area * s, level: M.levels[i], z: M.boomHeight + M.levels[i] * M.luff, chord: 1, wind: 1 }));
const CLOTH = M.girths.slice(1).reduce((a, [h, w], i) => a + ((w + M.girths[i][1]) / 2) * (h - M.girths[i][0]) * M.luff, 0);
const REEFED = { drop: R.height, hooked: true, grip: 1, line: R.height, mate: 0, ease: 0, eased: false };

/** Voile seule : surface, centre d'effort et tranches pour une descente donnée. */
function geometry(drop) {
  const own = strips.map((s) => ({ ...s }));
  const { area, span } = reefedMain(drop, strips, own, {});
  return { area, span, own, center: own.reduce((a, s) => a + s.area * s.z, 0) / area };
}

/** Force de la voile et du bateau, bateau tenu immobile dans son état : seul le ris change. */
function force(reef, { tws = 15, twa = 45, trim = {} } = {}) {
  const b = createBoat({ heading: -twa * DEG, u: 2.8, crewSide: 1, boom: -(twa < 60 ? 5 : 60) * DEG });
  const c = createControls({ mainSheet: twa < 60 ? 0.85 : 0.2, jibSheet: twa < 60 ? 0.9 : 0.3, ...trim, mate: reef.mate, halyard: reef.drop, tackHook: +reef.hooked, reefLine: reef.line });
  for (const k of TRIMS) b.trim[k] = c[k];
  Object.assign(b.reef, reef);
  stepBoat(b, c, { wind: { speed: tws * KNOT, dir: 0 } }, 1e-6);
  return b;
}

/** Ordres donnés à la main, dans l'ordre du métier ; chaque étape attend l'état voulu, jamais une durée. */
const TAKE = [
  [{ mate: 1 }, (r) => r.mate === 1],
  [{ halyard: R.maxDrop }, (r) => r.drop === R.maxDrop],
  [{ tackHook: 1 }, (r) => r.hooked],
  [{ halyard: R.height }, (r) => r.drop === R.height],
  [{ reefLine: R.height }, (r) => r.line === R.height],
  [{ mate: 0 }, (r) => r.mate === 0],
];
const SHAKE = [
  [{ mate: 1 }, (r) => r.mate === 1],
  [{ reefLine: 0 }, (r) => r.line === 0],
  [{ halyard: R.maxDrop }, (r) => r.drop === R.maxDrop],
  [{ tackHook: 0 }, (r) => !r.hooked],
  [{ halyard: 0 }, (r) => r.drop === 0],
  [{ mate: 0 }, (r) => r.mate === 0],
];

/** Navigue en vent constant et mer plate en exécutant `steps` ; relève les plus grandes variations par pas. */
function maneuver(steps, dt, { twa = 45, tws = 15, reef = createReef(), hold = 0 } = {}) {
  const b = createBoat({ heading: -twa * DEG, u: 2.8, crewSide: 1, reef: { ...reef } });
  const c = createControls({ mate: reef.mate, halyard: reef.drop, tackHook: +reef.hooked, reefLine: reef.line });
  const env = { wind: { speed: tws * KNOT, dir: 0 } };
  const helm = () => { c.helm = Math.max(-1, Math.min(1, (2.2 * (b.twa - twa * DEG) - 1.7 * b.r) / (35 * DEG))); };
  for (let t = 0; t < 25; t += dt) { helm(); stepBoat(b, c, env, dt); } // régime établi avant de mesurer
  const most = { area: 0, drive: 0, side: 0, moment: 0 };
  let area = geometry(b.reef.drop).area;
  let last = { drive: b.drive, side: b.sideForce, moment: b.heelMoment };
  let t = 0;
  for (const [orders, done] of steps) {
    Object.assign(c, orders);
    for (let after = 0; after < hold || !done(b.reef); after += dt) {
      helm();
      stepBoat(b, c, env, dt);
      const now = { area: geometry(b.reef.drop).area, drive: b.drive, side: b.sideForce, moment: b.heelMoment };
      most.area = Math.max(most.area, Math.abs(now.area - area));
      for (const k of ['drive', 'side', 'moment']) most[k] = Math.max(most[k], Math.abs(now[k] - last[k]));
      area = now.area;
      last = now;
      t += dt;
      assert.ok(t < 120, `bloqué : ${JSON.stringify(b.reef)}`);
    }
  }
  return { b, most, t };
}

test('ris pris : 16,6 m², guindant de 7,94 m, centre d’effort à 4,94 m', () => {
  const g = geometry(R.height);
  near(g.area, 16.6, 0.05, 'surface');
  near(M.luff - R.height, 7.94, 0.001, 'guindant');
  near(g.center, 4.94, 0.01, "centre d'effort");
  const h = sailHold(REEFED);
  assert.deepEqual([h.luff, h.leech, h.slack], [0, 0, 0], 'voile tenue partout');
});

test('pleine surface : la géométrie du ris redonne exactement la voile documentée', () => {
  const g = geometry(0);
  near(g.area, M.area, 1e-9, 'surface');
  g.own.forEach((s, i) => near(s.z, strips[i].z, 1e-9, `tranche ${i}`));
  assert.equal(g.span, 1);
  assert.deepEqual(sailHold(createReef()), { luff: 0, leech: 0, seat: 0, tension: 0, slack: 0 });
});

test('surface et centre d’effort suivent la drisse, sans saut ni retour en arrière', () => {
  let last = geometry(0);
  for (let d = 0.001; d <= R.maxDrop; d += 0.001) {
    const g = geometry(d);
    assert.ok(g.area < last.area && last.area - g.area < 0.001 * M.foot * 1.1, `surface à ${d.toFixed(3)} m`);
    assert.ok(g.center < last.center + 1e-6, `centre à ${d.toFixed(3)} m`);
    last = g;
  }
});

test('voile à moitié affalée : moins de force et un bateau mal servi, comparé à une voile propre de même surface', () => {
  const drop = 0.6;
  for (const twa of [45, 135]) {
    const loose = force({ drop, hooked: false, grip: 0, line: 0, mate: 1 }, { twa });
    // Voile propre fictive de même hauteur : mêmes tranches, sans aucun mou.
    const kept = [R.luffSlack, R.leechSlack];
    R.luffSlack = R.leechSlack = 1e9;
    const clean = force({ drop, hooked: false, grip: 0, line: 0, mate: 1 }, { twa });
    [R.luffSlack, R.leechSlack] = kept;
    assert.ok(loose.drive < 0.85 * clean.drive, `${twa}° : poussée ${loose.drive.toFixed(0)} N, propre ${clean.drive.toFixed(0)} N`);
    assert.ok(loose.main.luff > 0.5 && loose.main.twist > clean.main.twist + 10 * DEG, 'elle bat et sa chute s’ouvre');
  }
});

test('chaque défaut a son effet : guindant mou, chute lâche', () => {
  const t = createControls();
  const shape = (r) => shapeMain(t, 8, { camber: [0, 0, 0] }, { ...REEFED, ...r });
  const ok = shape({});
  const luff = shape({ drop: R.maxDrop, line: R.maxDrop });
  const leech = shape({ line: 0 });
  assert.ok(luff.draft > ok.draft + 0.05 && luff.camber[1] > ok.camber[1] + 0.03);
  assert.ok(leech.twist > ok.twist + 10 * DEG && leech.slack > ok.slack + 0.4);
  // Bordure et cunningham n'agissent plus ris pris : ils tiennent une toile qui n'est plus établie.
  assert.deepEqual(shapeMain({ ...t, outhaul: 0, cunningham: 1 }, 8, { camber: [0, 0, 0] }, REEFED), shapeMain({ ...t, outhaul: 1, cunningham: 0 }, 8, { camber: [0, 0, 0] }, REEFED));
});

test('guindant étarqué : le creux avance avec la tension réelle, sans saut, et jamais par la commande de cunningham', () => {
  const shape = (drop, cunningham = 0, hooked = true) => shapeMain(createControls({ cunningham }), 10, { camber: [0, 0, 0] }, { ...REEFED, drop, hooked });
  assert.equal(sailHold({ ...REEFED, drop: R.height + R.hookSlack }).tension, 0, 'nulle au crochage');
  assert.equal(sailHold({ ...REEFED, hooked: false }).tension, 0, 'nulle si rien ne retient le guindant');
  let last = shape(R.height + R.hookSlack);
  for (let d = R.height + R.hookSlack; d >= R.height; d -= 0.0005) {
    const s = shape(d);
    assert.ok(s.draft <= last.draft + 1e-12 && last.draft - s.draft < 0.004, `creux à ${d.toFixed(4)} m`);
    assert.equal(shape(d, 1).draft, s.draft, 'commande sans effet');
    last = s;
  }
  // Étarquée, la voile est comme avec un cunningham à mi-course à pleine surface.
  const half = shapeMain(createControls({ cunningham: R.luffTension }), 10, { camber: [0, 0, 0] });
  near(shape(R.height).draft, half.draft, 1e-9, 'position du creux');
});

test('crocher ou décrocher l’amure ne change ni la surface ni la force à cet instant', () => {
  for (const drop of [R.height + R.hookSlack, 1.32, R.maxDrop]) {
    for (const line of [0, 0.5]) {
      const [off, on] = [false, true].map((hooked) => force({ drop, hooked, grip: +hooked, line, mate: 1 }));
      for (const k of ['drive', 'sideForce', 'heelMoment']) assert.equal(on[k], off[k], `${k} à ${drop} m`);
    }
  }
});

test('gréement : pas de crochage sans mou, pas de hissage œillet croché, rien sans équipier au mât', () => {
  const work = (r, c, seconds = 30) => { for (let i = 0; i < seconds * 120; i++) stepReef(r, { ...createControls(), ...c }, 1 / 120); return r; };
  assert.equal(work(createReef(), { halyard: 1.2 }).drop, 0, 'personne au mât');
  assert.equal(work(createReef(), { mate: 1, halyard: 1.2, tackHook: 1 }).hooked, false, "l'œillet n'atteint pas le crochet");
  const hooked = work(createReef(), { mate: 1, halyard: R.maxDrop, tackHook: 1 });
  assert.ok(hooked.hooked);
  assert.equal(work(hooked, { mate: 1, halyard: 0, tackHook: 1 }).drop, R.height, 'retenue par le crochet');
  assert.equal(work(hooked, { mate: 1, halyard: R.height, tackHook: 0 }).hooked, true, 'guindant tendu : impossible de décrocher');
  const pulled = work(createReef(), { mate: 1, halyard: 0.7, reefLine: R.height });
  assert.equal(pulled.line, 0.7, 'la bosse ne reprend que le mou de la chute');
  assert.equal(work(pulled, { mate: 1, halyard: 0, reefLine: R.height }).drop, 0.7, 'la bosse retient la voile');
});

test('équipier au mât : le rappel perd son poids, qui monte aussi', () => {
  near(crewMoment(1, 0, 1) / crewMoment(1, 0), 0.75, 1e-9, 'à plat');
  assert.ok(crewMoment(1, -20 * DEG, 1) < 0.75 * crewMoment(1, -20 * DEG));
  assert.equal(crewMoment(1, -0.3, 0), crewMoment(1, -0.3));
});

for (const twa of [45, 135]) {
  for (const [name, steps, reef] of [['prise', TAKE, createReef()], ['largage', SHAKE, REEFED]]) {
    test(`${name} à ${twa}° : aucun saut ; pas divisé par deux, variations divisées par deux`, () => {
      const [a, b] = [1 / 120, 1 / 240].map((dt) => maneuver(steps, dt, { twa, reef }).most);
      // Vitesse de drisse × plus grande largeur de voile, à l'échelle des 21 m² ; 0,1 % pour l'arrondi de l'intégrale.
      const limit = ((Math.max(R.lower, R.hoist) * M.foot * M.area) / CLOTH / 120) * 1.001;
      assert.ok(a.area > 0 && a.area <= limit, `surface : ${a.area} m² par pas, limite ${limit}`);
      for (const k of Object.keys(a)) assert.ok(b[k] / a[k] > 0.4 && b[k] / a[k] < 0.6, `${k} : ${a[k].toFixed(4)} puis ${b[k].toFixed(4)}`);
    });
  }
}

test('prise puis largage : retour exact à la pleine surface', () => {
  const { b } = maneuver([...TAKE, ...SHAKE], 1 / 120);
  assert.deepEqual(b.reef, createReef());
  const { b: taken } = maneuver(TAKE, 1 / 120);
  assert.deepEqual(taken.reef, REEFED);
});
