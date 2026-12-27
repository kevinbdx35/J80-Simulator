// Spi établi : forces, signes, transition, écoute, continuité, et rôle de la gîte.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SPI, SPI_PARAMETERS, SPI_SOURCES } from '../src/data/spinnaker.js';
import { addSpi, coefficients, createSpi, curlLength, driveScale, fillTarget, openTo, sideScale, spiWind, stepSpi } from '../src/sim/boat/spinnaker.js';
import { createBoat } from '../src/sim/boat/state.js';
import { J80 } from '../src/data/j80.js';
import { sailForces } from '../src/sim/boat/aero.js';
import { DEG } from '../src/sim/util.js';
import { Simulation } from '../src/sim/simulation.js';
import { crewMoment } from '../src/sim/boat/hydro.js';
import { exposed, hauling, lineLoad, settleRig, stepRig, workMoment } from '../src/sim/boat/spi-rig.js';
import { reefActions, reefStatus, runAction } from '../src/app/reef-status.js';
import { spiBlock, spiStop, spritReminder, spritState } from '../src/app/spi-status.js';
import { SpiRecovery } from '../src/sim/boat/spi-recovery.js';
import { SpiCrew } from '../src/sim/boat/spi-crew.js';
import { SHEET_X, SHEET_Y } from '../tools/spi/points.mjs';
import { alone, forceTable } from '../tools/spi/forces.mjs';
import { gust } from '../tools/spi/gusts.mjs';
import { fixed } from '../tools/spi/timestep.mjs';

const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m ?? ''} ${a} au lieu de ${b}`);
/** Forces du spi seul dans un vent donné (m/s, depuis `angle`°), bateau arrêté. */
function push({ angle, side = 1, heel = 0, speed = 8, delta = SPI.best }) {
  const b = createBoat({ side, heel }); b.spi = createSpi(angle, SPI, side); const sum = { x: 0, y: 0, k: 0, n: 0 };
  spiWind(b, speed * Math.cos(angle * DEG), side * speed * Math.sin(angle * DEG) / Math.cos(heel), 0, 0, 0);
  b.spi.delta = delta; addSpi(b, 0.1, sum); return { ...sum, spi: b.spi };
}

test('chaque paramètre est classé ; les sources citées existent', () => {
  for (const [k, p] of Object.entries(SPI_PARAMETERS)) {
    assert.ok(['documented', 'measured', 'calibrated', 'estimated'].includes(p.kind), k);
    if (p.kind !== 'estimated') assert.ok(SPI_SOURCES[p.source], k);
  }
});

test('table ORC 2019 : poussée et force latérale à 100°, unités en newtons', () => {
  const cl = 0.94709; const cd = 0.574 + 0.02648 * cl * cl + 0.1 * cl; const q = 0.5 * 1.225 * 64 * 65;
  const { spi } = push({ angle: 100 });
  near(spi.x, q * (cl * Math.sin(100 * DEG) - cd * Math.cos(100 * DEG)), 0.01);
  near(-spi.y, q * 0.85 * (cl * Math.cos(100 * DEG) + cd * Math.sin(100 * DEG)), 0.01);
});

test('facteur latéral : 0,5 jusqu’à 70°, 0,85 dès 100°, transition croissante et lisse', () => {
  for (const a of [0, 40, 60, 70]) assert.equal(sideScale(a), 0.5);
  for (const a of [100, 120, 180]) near(sideScale(a), 0.85, 1e-12);
  near(sideScale(85), 0.675, 1e-12);
  let last = 0.5; let slope = 0;
  for (let a = 69; a <= 101; a += 0.1) { const v = sideScale(a); assert.ok(v >= last - 1e-12); assert.ok(Math.abs(v - last - slope) < 2e-4); slope = v - last; last = v; }
});

test('le facteur latéral ne touche pas la poussée', () => {
  for (const a of [50, 70, 85, 100, 130]) {
    const one = { ...SPI, sideScale: [1, 1] };
    assert.equal(coefficients(a, 0.07, 0.1).x, coefficients(a, 0.07, 0.1, 1, one).x);
    near(coefficients(a, 0.07, 0.1).y, sideScale(a) * coefficients(a, 0.07, 0.1, 1, one).y, 1e-12);
  }
});

test('écoute : 60 cm choqués à 100° ôtent 27 % de force latérale et 14 % de poussée', () => {
  near(alone(100, 0.6).y / alone(100, 0.07).y, 0.73, 0.005);
  near(alone(100, 0.6).x / alone(100, 0.07).x, 0.86, 0.005);
  for (const [b, d, want] of SHEET_X) near(alone(b, d).x / alone(b, 0.07).x, want, 0.06, `${b}° ${d} m`);
  for (const [b, d, want] of SHEET_Y) near((0.46 * alone(b, d).y) / alone(b, 0.07).y, want, 0.04, `${b}° ${d} m`);
  let last = Infinity; for (let d = -1; d <= 1; d += 0.01) { const y = alone(100, d).y; assert.ok(y <= last + 1e-12); last = y; }
});

test('au-delà de 60 cm : la voile se vide peu à peu, garde 30 % de sa force, et tout y est classé estimé', () => {
  for (const k of ['beyond', 'emergency', 'flogging']) assert.equal(SPI_PARAMETERS[k].kind, 'estimated');
  for (const d of [-1, 0.07, 0.6]) assert.equal(fillTarget(d), 1); // les mesures restent intactes
  let last = 1; for (let d = 0.6; d < 6; d += 0.01) { const v = fillTarget(d); assert.ok(v <= last && last - v < 0.01); last = v; }
  near(last, 0.3, 1e-12);
  const [full, empty] = [1, last].map((fill) => coefficients(90, 5, 0.1, fill));
  assert.ok(empty.x > 0.25 * full.x && empty.y > 0.25 * full.y);
});

test('poussée : table ORC entière, jamais augmentée ; un facteur d’essai reste lisse et sans effet sur la force latérale', () => {
  for (let a = 0; a <= 180; a += 1) assert.equal(driveScale(a), 1);
  const trial = { ...SPI, driveScale: [0.68, 1] };
  let last = 0; for (let a = 0; a <= 180; a += 0.1) { const v = driveScale(a, trial); assert.ok(v >= last && v <= 1); last = v; }
  for (const a of [20, 50, 66, 73, 90]) {
    assert.equal(coefficients(a, 0.07, 0.1).y, coefficients(a, 0.07, 0.1, 1, trial).y);
    assert.ok(coefficients(a, 0.07, 0.1, 1, trial).x <= coefficients(a, 0.07, 0.1).x); // un spi qui freine n'est pas allégé
  }
});

test('signes : poussée vers l’avant, gîte et force sous le vent, symétrie des deux bords', () => {
  for (const angle of [60, 80, 100, 120]) {
    const a = push({ angle }); const b = push({ angle, side: -1 });
    assert.ok(a.x > 0 && a.y < 0 && a.k < 0, `${angle}°`); // vent de tribord : tout part à bâbord
    near(a.x, b.x, 1e-9); near(a.y, -b.y, 1e-9); near(a.k, -b.k, 1e-9); near(a.n, -b.n, 1e-9);
  }
  assert.ok(push({ angle: 100, heel: -25 * DEG }).n > push({ angle: 100 }).n); // gîté, il fait lofer davantage
});

test('la gîte ne réduit pas la force : même vent sur la voile, même force à 0, 20 et 45°', () => {
  const at = (h) => push({ angle: 95, heel: -h * DEG }).spi;
  for (const h of [20, 45, 60]) for (const k of ['x', 'y', 'z', 'heelMoment']) near(at(h)[k], at(0)[k], 1e-6 * Math.abs(at(0)[k]));
});

test('aucun saut : 0,1° ou 1 cm changent la force de moins de 2 % du maximum', () => {
  const top = Math.max(...[60, 80, 100, 120].map((b) => alone(b, 0.07).x));
  for (const delta of [-1, 0, 0.6, 1]) for (let b = 0; b < 180; b += 0.1) for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(alone(b + 0.1, delta)[k] - alone(b, delta)[k]) < 0.02 * top, `${b}° ${k}`);
  for (const b of [60, 80, 100, 130]) for (let d = -1.2; d < 1.5; d += 0.01) for (const k of ['x', 'y']) assert.ok(Math.abs(alone(b, d + 0.01)[k] - alone(b, d)[k]) < 0.02 * top, `${b}° ${d} m ${k}`);
  for (let b = 30; b < 178; b += 0.1) assert.ok(Math.abs(curlLength(b + 0.1) - curlLength(b)) < 0.01);
});

test('écoute filée plus vite que reprise ; ordre atteint sans dépassement', () => {
  const s = createSpi(100); const from = s.sheet; s.order = from + 0.6;
  for (let i = 0; i < 48; i++) stepSpi(s, 1 / 120);
  near(s.sheet, from + 0.6, 0.01); s.order = from; for (let i = 0; i < 48; i++) stepSpi(s, 1 / 120);
  near(s.sheet, from + 0.6 - 0.16, 0.01);
});

test('spi établi : foc sans effet, grand-voile toujours calculée, aucune valeur invalide', () => {
  const b = createBoat({ heel: -0.2, awa: 90 * DEG, aws: 7, boom: -0.8 }); b.spi = createSpi(90);
  const a = { ...sailForces(b, 1, 7, 3, 0) }; b.jibSide = -1; b.trim.jibSheet = 0; const c = sailForces(b, 1, 7, 3, 0);
  for (const k of ['x', 'y', 'k', 'n']) { assert.ok(Number.isFinite(a[k])); assert.equal(a[k], c[k]); }
  assert.equal(b.jib.load, 0);
});

test('forces mesurées : les points tenus le restent, les écarts connus sont signalés', () => {
  const T = Object.fromEntries(forceTable().map((p) => [p.id, p]));
  for (const id of ['F1', 'F2', 'F3', 'F4']) assert.ok(T[id].okX && T[id].okY, id);
  for (const id of ['F5', 'F6']) assert.ok(T[id].okX, id);
  assert.ok(!T.F7.okX); // hors tolérance depuis B : s'il passe, le rapport de l'étape B5 est à revoir
});

test('rafale : l’équipier limite la gîte, son retard la laisse monter, figé c’est pire', () => {
  const [stuck, late, good] = ['figé', 'retard', 'normal'].map((who) => gust({ tws: 16, twa: 110, who }).max);
  assert.ok(good < late && late <= stuck + 0.5, `${good} ${late} ${stuck}`);
});

test('écoute figée dans la brise : le bateau se couche, rien ne le retient', () => {
  const r = gust({ tws: 20, twa: 110, who: 'figé' });
  assert.ok(r.max > 45 && r.off > 25, `${r.max} ${r.off}`);
});

test('pas de calcul : les forces donnent le même résultat à 1/60, 1/120 et 1/480 s, équipage retiré', () => {
  const [a, b, c] = [60, 120, 480].map((n) => fixed(1 / n));
  for (const r of [a, b]) { near(r.max, c.max, 0.01); near(r.v, c.v, 0.001); }
});

test('pas de calcul : avec l’équipage, ses seuils de décision décalent un peu ses gestes', () => {
  const [b, c] = [120, 480].map((n) => gust({ tws: 16, twa: 110, who: 'normal', step: 1 / n }));
  near(b.max, c.max, 0.3); near(b.v, c.v, 0.15); // écart observé : 0,11° et 0,10 nœud
});

/** Équipier seul face à un bateau immobile : `see` change ce qu'il observe. */
function watchman(options) {
  const b = createBoat({ heading: -110 * DEG, twa: 110 * DEG, heel: -10 * DEG }); b.spi = createSpi(80); const crew = new SpiCrew(undefined, options);
  const run = (seconds) => { for (let i = 0; i < seconds * 120; i++) { crew.update(b, 1 / 120, -110 * DEG); stepSpi(b.spi, 1 / 120); } };
  run(3); return { b, crew, run };
}

test('réglage normal : il ne dépasse pas les 60 cm mesurés', () => {
  const { b, crew, run } = watchman(); b.heel = -30 * DEG; run(5);
  assert.ok(!crew.alarm && b.spi.sheet - curlLength(b.spi.beta) <= SPI.easeMax + 1e-9);
});

test('choqué d’urgence : après son retard, progressif, 2 m au plus, puis repris lentement', () => {
  const { b, crew, run } = watchman(); const from = b.spi.sheet;
  b.heading += 30 * DEG; b.twa -= 30 * DEG; run(0.6); assert.ok(!crew.alarm); // il n'a pas encore vu
  run(0.6); assert.ok(crew.alarm); const early = b.spi.sheet - from; assert.ok(early > 0.2 && early < 0.7, early);
  run(10); near(b.spi.sheet - from, SPI.emergency.extra, 0.01);
  b.heading -= 30 * DEG; b.twa += 30 * DEG; run(1.5); assert.ok(crew.alarm); // il attend d'être sûr
  run(2); assert.ok(!crew.alarm && b.spi.sheet > from + 1); run(6); near(b.spi.sheet, from, 0.05);
});

test('choqué d’urgence : un lof vers bâbord ou tribord est vu pareil, abattre ne le déclenche pas', () => {
  for (const [side, turn, want] of [[1, 1, true], [1, -1, false], [-1, -1, true], [-1, 1, false]]) {
    const course = -side * 110 * DEG; const b = createBoat({ side, heading: course + turn * 30 * DEG, twa: side * 110 * DEG - turn * 30 * DEG, heel: -side * 10 * DEG }); b.spi = createSpi(80, SPI, side);
    const crew = new SpiCrew(); for (let i = 0; i < 240; i++) crew.update(b, 1 / 120, course); assert.equal(crew.alarm, want);
  }
});

test('reprise après un départ au lof : avec le geste il repart, écoute figée il reste couché', () => {
  const [stuck, good] = ['figé', 'normal'].map((who) => gust({ tws: 20, twa: 110, who }));
  assert.ok(good.max > 45 && good.off > 25); // le geste n'empêche pas le lof
  assert.ok(good.v > 7 && good.end < 30 && stuck.v < 5 && stuck.end > 35);
});

test('abattée automatique : désactivée par défaut, code conservé', () => {
  const { b, crew, run } = watchman(); b.heel = -40 * DEG; run(10);
  assert.equal(crew.bear, false); assert.equal(crew.away, 0); assert.equal(crew.course(b, 1), 1);
  const study = watchman({ bear: true }); study.b.heel = -40 * DEG; study.run(10); assert.ok(study.crew.away > 10);
});

test('bateau complet, 60 s : aucune valeur invalide, écoute dans ses limites', () => {
  const s = new Simulation({ windFrom: 0, knots: 20, puff: 0.8 }); s.boat.heading = -110 * DEG; s.course = s.boat.heading; s.setSpi(80);
  for (let i = 0; i < 120 * 60; i++) { s.step(1 / 120); assert.ok(s.spiCrew.extra <= SPI.emergency.extra); assert.ok(s.boat.spi.fill >= 0 && s.boat.spi.fill <= 1); }
  for (const v of Object.values(s.boat)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
});

test('spi à contre : vide face au vent et de l’autre côté, plein aux allures normales, sans saut', () => {
  for (const a of [35, 45, 90, 150, 180, -175]) assert.equal(openTo(a), 1, `${a}°`);
  for (const a of [15, 0, -30, -89, -91, -120, -145]) assert.equal(openTo(a), 0, `${a}°`);
  let last = openTo(-180); for (let a = -180; a < 180; a += 0.1) { const v = openTo(a); assert.ok(Math.abs(v - last) < 0.01); last = v; }
});

test('spi à contre : il se dégonfle, freine un peu, puis se regonfle ; symétrique des deux bords', () => {
  for (const side of [1, -1]) {
    const b = createBoat({ side }); const s = b.spi = createSpi(80, SPI, side);
    const blow = (angle, seconds) => { const f = { x: 0, y: 0, k: 0, n: 0 }; for (let i = 0; i < seconds * 120; i++) { spiWind(b, 10 * Math.cos(angle * DEG), 10 * side * Math.sin(angle * DEG), 0, 0, 0); Object.assign(f, { x: 0, y: 0, k: 0, n: 0 }); addSpi(b, 0.1, f); stepSpi(s, 1 / 120); } return f; };
    const full = blow(80, 5); assert.ok(full.x > 1500 && s.fill > 0.95);
    b.side = -side; // le bateau a viré, le spi non
    const back = blow(-30, 15); assert.ok(s.fill < 0.01 && back.x < 0 && back.x > -0.2 * full.x, `${back.x}`);
    b.side = side; const again = blow(80, 15); near(again.x, full.x, 0.02 * full.x);
  }
});

const steps = (s, seconds, each = () => {}) => { for (let i = 0; i < seconds * 120; i++) { s.step(1 / 120); each(); } };
/** Mène la manœuvre de spi à son terme. @returns durée (s) */
const finish = (s, most = 90, each) => { let t = 0; while (s.spiWork.goal && t < most) { steps(s, 0.1, each); t += 0.1; } assert.equal(s.spiWork.goal, null, `inachevé en ${most} s`); return t; };
const hoist = (s) => { s.askSpi(true); finish(s); steps(s, 5); };
/** Simulateur au largue, cap tenu, bout-dehors déjà sorti sauf mention. */
function reaching({ twa = 110, knots = 12, seconds = 20, side = 1, sprit = 1 } = {}) {
  const s = new Simulation({ windFrom: 0, knots, puff: 0.3 }); s.boat.heading = -side * twa * DEG; s.boat.twa = side * twa * DEG; s.boat.side = side; s.course = s.boat.heading;
  for (let i = 0; i < seconds * 120; i++) s.step(1 / 120);
  s.boat.sprit = s.controls.sprit = sprit;
  return s;
}

test('hissage : à peine demandé, les forces sont celles du bateau sans spi, au bit près', () => {
  const s = reaching(); assert.equal(s.boat.spi, null); assert.equal(s.spiCrew, null); const { boat: b } = s; const bare = { ...sailForces(b, -5, 6, 3, 0.1) }; const load = b.jib.load;
  s.askSpi(true); assert.equal(b.spi.on, 0); assert.deepEqual({ ...sailForces(b, -5, 6, 3, 0.1) }, bare); assert.equal(b.jib.load, load);
});

test('hissé puis affalé des deux bords, sans saut de force ni de gîte ; hissé, le spi est celui de l’étape B ; à la fin, foc et équipage sont rendus', () => {
  for (const side of [1, -1]) {
    const s = reaching({ side, sprit: 0 }); const b = s.boat; let most = 0; let last = b.drive; let { heel } = b;
    const each = () => { most = Math.max(most, Math.abs(b.drive - last)); assert.ok(Math.abs(b.heel - heel) < 0.4 * DEG); last = b.drive; heel = b.heel; };
    s.askSpi(true); assert.ok(finish(s, 60, each) > 30); steps(s, 5, each); const { spi } = b; const full = createSpi(90, SPI, side);
    for (const k of ['on', 'tack', 'hoist', 'furl', 'gather', 'eased', 'hold', 'height', 'ahead', 'set']) assert.equal(spi[k], full[k], k);
    assert.ok(spi.fill > 0.9 && spi.x > 400 && b.jib.load === 0);
    s.askSpi(false); finish(s, 60, each); assert.equal(b.spi, null); assert.equal(s.spiCrew, null); assert.equal(b.sprit, 0); assert.ok(b.jib.load > 0.9); assert.deepEqual(b.hands, { front: 0, mid: 0, aft: 0 });
    assert.ok(most < 40, `${most} N en un pas`);
  }
});

test('gréement du spi : interrompu, repris ou annulé à chaque geste, sans saut, à vitesse limitée ; interrompu, tous au rappel et le bateau obéit', () => {
  const P = SPI; const pace = { tack: [1 / P.tackTime, 1 / P.letGo], hoist: [P.hoistRate / P.halyard, P.lowerRate / P.halyard], furl: [1 / P.furlTime, 1 / P.furlTime], gather: [1 / P.gatherTime, 1 / P.letGo] }; const parts = Object.keys(pace);
  for (const [goal, acts] of [['up', ['sprit', 'tack', 'hoist', 'furl', 'sheet']], ['down', ['unfurl', 'release', 'gather', 'lower', 'retract']]]) for (const act of acts) {
    const s = reaching({ sprit: 0 }); const b = s.boat; if (goal === 'down') hoist(s); s.askSpi(goal === 'up'); const w = s.spiWork; let last = { ...b.spi, sprit: b.sprit }; let { heel } = b;
    const each = () => {
      const now = b.spi; if (!now) return;
      for (const k of parts) { const d = now[k] - last[k]; if (k !== 'gather' || now.hoist > 0) assert.ok(d <= pace[k][0] / 120 + 1e-9 && -d <= pace[k][1] / 120 + 1e-9, `${act} : ${k} ${d}`); }
      assert.ok(Math.abs(b.sprit - last.sprit) <= 1 / P.spritTime / 120 + 1e-9 && Math.abs(b.heel - heel) < 0.4 * DEG && Math.abs(now.on - last.on) < 0.01); last = { ...now, sprit: b.sprit }; heel = b.heel;
    };
    for (let i = 0; i < 6000 && w.order.act !== act; i++) steps(s, 1 / 120, each); assert.equal(w.act, act); steps(s, 0.6, each);
    w.pause(); steps(s, 1 / 60, each); const held = parts.map((k) => b.spi[k]); const out = b.sprit; steps(s, 8, each);
    assert.deepEqual(parts.map((k) => b.spi[k]), held); assert.equal(b.sprit, out); assert.deepEqual(b.hands, { front: 0, mid: 0, aft: 0 });
    const { heading } = b; s.steer(b.side * 0.4); steps(s, 3, each); assert.ok(Math.abs(b.heading - heading) > 3 * DEG, `${act} : il répond à la barre`); s.steer(null); s.course = -110 * DEG; steps(s, 10, each);
    w.resume(); steps(s, 2, each); s.askSpi(goal !== 'up'); finish(s, 120, each); assert.equal(b.spi === null, goal === 'up', act);
  }
});

test('surface exposée : exacte aux deux bouts, croissante, un tiers à mi-hauteur', () => {
  assert.equal(exposed(0), 0); assert.equal(exposed(1), 1); let last = 0; for (let h = 0.01; h <= 1; h += 0.01) { assert.ok(exposed(h) > last); last = exposed(h); } near(exposed(0.5), 0.343, 0.01);
});

test('tensions : celles de l’essai en mer ; au-delà de la force des bras, drisse et amure ne bougent plus, mais larguer reste possible', () => {
  const spi = createSpi(75); spi.q = 0.5 * 1.225 * (7 * 0.85) ** 2; near(lineLoad(spi, 'halyardLoad'), 897, 40); assert.equal(hauling(0), 1); assert.equal(hauling(SPI.pull), 0); assert.equal(hauling(9999), 0);
  const b = createBoat(); b.spi = Object.assign(createSpi(90), { hoist: 0.6, tack: 0.7, q: 60 }); settleRig(b.spi); const all = { front: 1, mid: 1, aft: 1 }; b.hands = { ...all };
  stepRig(b, { act: 'hoist', hold: false, ...all }, 1); assert.equal(b.spi.hoist, 0.6); stepRig(b, { act: 'tack', hold: false, ...all }, 1); assert.equal(b.spi.tack, 0.7); stepRig(b, { act: 'release', hold: true, ...all }, 0.1); assert.ok(b.spi.tack < 0.7);
});

test('poids de l’équipage : 328 kg à tout instant, chacun compté une seule fois', () => {
  const M = J80.reef.mateMass; assert.equal(J80.crew.mass, 4 * M); const b = createBoat(); assert.equal(workMoment(b, 1, 0.3), 0); const one = crewMoment(1, 0) / 4;
  b.hands = { front: 1, mid: 1, aft: 1 }; near(crewMoment(1, 0) - workMoment(b, 1, 0), one, 1e-6); b.hands.front = 0.5; near(workMoment(b, 1, 0), 2.5 * one, 1e-6); // reste le barreur, puis la moitié d'un équipier en route
});

test('annuler une fois l’amure larguée : dans la brise elle ne revient pas, c’est dit, et finir l’affalage reste possible', () => {
  const s = reaching({ knots: 22, twa: 130 }); const b = s.boat; s.setSpi(100); steps(s, 5); s.askSpi(false); for (let i = 0; i < 6000 && b.spi.tack > 0; i++) steps(s, 1 / 120); assert.equal(b.spi.tack, 0);
  s.askSpi(true); let told = false; let { tack } = b.spi; steps(s, 40, () => { told ||= /amure tire trop fort.*finir l’affalage/.test(Object.values(spiStop(s) ?? {}).join(' ')); assert.ok(b.spi.tack - tack <= 1 / SPI.tackTime / 120 + 1e-9); tack = b.spi.tack; });
  assert.ok(told && b.spi.tack < 1, `${told} ${b.spi.tack}`); s.askSpi(false); s.loosen(true); s.course = b.heading + b.twa - 150 * DEG; finish(s, 90); assert.equal(b.spi, null);
});

test('virer ou empanner : refusé pendant la manœuvre du spi comme une fois établi', () => {
  const s = reaching({ sprit: 0 }); s.askSpi(true); steps(s, 1); assert.ok(s.spiBlocks); s.turn(); assert.equal(s.maneuver, null); steps(s, 20); s.turn(); assert.equal(s.maneuver, null); s.spiWork.pause(); steps(s, 1); s.turn(); assert.equal(s.maneuver, null);
  s.askSpi(false); finish(s); assert.equal(s.spiBlocks, false); s.turn(); assert.ok(s.maneuver);
});

test('spi d’essai : écoute au joueur, l’équipier n’y touche plus ; « Repartir » retire le spi', () => {
  const s = reaching(); hoist(s);
  s.assist.spi = false; s.boat.spi.order = 9; for (let i = 0; i < 1200; i++) s.step(1 / 120);
  assert.equal(s.boat.spi.order, 9); near(s.boat.spi.sheet, 9, 1e-9); assert.ok(s.boat.spi.fill < 0.6);
  s.reset(); assert.equal(s.boat.spi, null); assert.equal(s.spiCrew, null); assert.equal(s.notice, null);
});

test('spi d’essai : pas de virement commandé du bon bord ; viré malgré soi, le message prévient puis s’efface', () => {
  const s = reaching(); hoist(s);
  const b = s.boat; const { twa } = b; b.twa = 60 * DEG; s.turn(); assert.equal(s.maneuver, null); assert.equal(s.notice, null); b.twa = twa; // virement toujours refusé ; l'empannage est permis depuis D2
  b.side = -1; b.heading = 60 * DEG; b.twa = -60 * DEG; b.heel = 0; s.course = b.heading; s.step(1 / 120); assert.equal(s.notice, null); for (let i = 0; i < 150; i++) s.step(1 / 120); assert.equal(s.notice, 'back');
  s.turn(); assert.ok(s.maneuver); s.maneuver = null; // de l'autre bord, il peut virer pour revenir
  b.heading = -110 * DEG; b.twa = 110 * DEG; b.side = 1; b.u = 3; s.course = b.heading; for (let i = 0; i < 120 * 8; i++) s.step(1 / 120); assert.equal(s.notice, null);
});

test('« Choquer tout » : grand-voile, hale-bas et spi larguent aux vitesses normales ; foc roulé et barre inchangés ; puis tout revient', () => {
  const s = reaching(); hoist(s); const b = s.boat; s.assist.trim = s.assist.spi = false; s.steer(0.1);
  Object.assign(s.controls, { mainSheet: 0.6, vang: 0.5, jibSheet: 0.7 }); b.spi.order = 4.6; steps(s, 6); const asked = { ...s.controls };
  s.loosen(true); let last = { ...b.trim, sheet: b.spi.sheet }; const { rates } = J80.trim;
  const pace = () => { for (const k of ['mainSheet', 'vang']) { const d = b.trim[k] - last[k]; assert.ok(d <= rates[k][1] / 120 + 1e-12 && -d <= rates[k][0] / 120 + 1e-12); } const d = b.spi.sheet - last.sheet; assert.ok(d <= SPI.sheetOut / 120 + 1e-12 && -d <= SPI.sheetIn / 120 + 1e-12); last = { ...b.trim, sheet: b.spi.sheet }; };
  steps(s, 5, pace); assert.equal(b.trim.mainSheet, 0); assert.equal(b.trim.vang, 0); near(b.trim.jibSheet, 0.7, 1e-9); near(b.spi.sheet, SPI.sheetRange[1], 1e-9); assert.equal(s.controls.helm, 0.1); assert.ok(b.spi.fill < 0.6);
  for (const k of ['mainSheet', 'vang', 'jibSheet', 'traveller']) assert.equal(s.controls[k], asked[k]);
  s.loosen(false); steps(s, 15, pace); near(b.trim.mainSheet, 0.6, 1e-9); near(b.trim.vang, 0.5, 1e-9); near(b.spi.sheet, 4.6, 1e-9);
});

test('« Choquer tout » : avec les réglages automatiques, chacun reprend sa place à la reprise', () => {
  const s = reaching({ seconds: 40 }); hoist(s); const b = s.boat; const before = { ...b.trim, sheet: b.spi.sheet };
  s.loosen(true); steps(s, 8); assert.ok(b.trim.mainSheet < 1e-9 && b.spi.sheet > 9.5); s.loosen(false); steps(s, 40);
  assert.ok(s.assist.trim && s.assist.spi); near(b.trim.mainSheet, before.mainSheet, 0.2); near(b.spi.sheet, before.sheet, 0.9); assert.ok(b.spi.fill > 0.9);
});

test('« Choquer tout » pendant l’établissement : le foc encore déroulé largue aussi, le spi arrive choqué ; retiré, tout reste choqué jusqu’à la reprise', () => {
  const s = reaching(); const b = s.boat; s.loosen(true); assert.equal(b.loose, false); // rien à choquer sans spi
  s.askSpi(true); steps(s, 12); s.loosen(true); steps(s, 3); assert.ok(b.spi.on < 1 && b.trim.jibSheet < 0.05); finish(s); assert.equal(b.spi.on, 1); assert.ok(b.spi.sheet > 9.5);
  s.askSpi(false); finish(s); assert.equal(b.spi, null); assert.ok(b.loose && b.trim.mainSheet < 1e-9 && b.trim.jibSheet < 1e-9);
  s.loosen(false); steps(s, 20); assert.ok(b.trim.mainSheet > 0.1 && b.trim.jibSheet > 0.02); s.loosen(true); assert.equal(b.loose, false);
  s.askSpi(true); steps(s, 1); s.loosen(true); s.reset(); assert.equal(s.boat.loose, false);
});

test('« Choquer tout », spi retiré, puis prise de ris : elle se termine, et la grand-voile reste choquée jusqu’à la reprise', () => {
  const s = reaching({ knots: 14 }); s.setSpi(80); steps(s, 10); const b = s.boat; s.loosen(true); s.askSpi(false); finish(s); assert.ok(b.spi === null && b.loose); s.reefing.start('take'); assert.equal(s.reefing.goal, 'take');
  for (let i = 0; i < 120 && s.reefing.goal; i++) steps(s, 1); assert.equal(s.reefing.goal, null); assert.ok(b.reef.hooked); assert.equal(b.reef.ease, 0); assert.equal(b.trim.mainSheet, 0); assert.equal(b.trim.vang, 0);
  s.loosen(false); steps(s, 15); assert.ok(b.trim.mainSheet > 0.05);
});

/** Suit les messages d'une situation imposée. `at(t)` : {side, twa, u, loose} */
function messages(at, seconds, byHand = false) {
  const r = new SpiRecovery(); const seen = []; const b = createBoat({ tws: 8 }); b.spi = createSpi(90); let last = null;
  for (let i = 0; i < seconds * 120; i++) { Object.assign(b, at(i / 120)); r.update(b, byHand, 1 / 120); if (r.stage !== last) seen.push([r.stage, i / 120]); last = r.stage; }
  return seen;
}
const wind = (deg) => deg * DEG;

test('messages de retour : à contre, bon bord, reparti, puis plus rien une fois les réglages repris', () => {
  const seen = messages((t) => t < 10 ? { side: -1, twa: wind(-50), u: 0, loose: t > 3 } : t < 14 ? { side: 1, twa: wind(30), u: 1 } : t < 20 ? { side: 1, twa: wind(110), u: 1 } : { side: 1, twa: wind(110), u: 4, loose: t < 30 }, 40);
  assert.deepEqual(seen.map((s) => s[0]), ['back', 'steady', 'trim', null]); // à 30° du vent, il faut encore abattre : le premier message reste
  assert.ok(seen[1][1] > 14.9 && seen[2][1] > 20.9 && seen[3][1] > 30.9);
});

test('messages de retour : aucun clignotement quand le bateau hésite, et rien si les voiles n’ont pas été choquées', () => {
  assert.deepEqual(messages((t) => ({ side: Math.floor(t / 0.8) % 2 ? -1 : 1, twa: wind(100), u: 3 }), 30), []);
  const seen = messages((t) => t < 5 ? { side: -1, twa: wind(-50), u: 0 } : { side: Math.floor(t / 1.3) % 2 ? -1 : 1, twa: wind(100), u: 0.5 }, 60);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i][1] - seen[i - 1][1] >= 2 - 0.02);
  const auto = (t) => t < 5 ? { side: -1, twa: wind(-50), u: 0 } : { side: 1, twa: wind(110), u: 4 };
  assert.deepEqual(messages(auto, 30).map((s) => s[0]), ['back', 'steady', null]);
  assert.deepEqual(messages(auto, 30, true).map((s) => s[0]), ['back', 'steady', 'trim', null]); // choquées aux curseurs : rappel de quelques secondes
});

test('messages de retour : ils ne touchent ni aux commandes ni au bateau', () => {
  const run = (mute) => { const s = reaching({ knots: 20 }); s.setSpi(80); steps(s, 12); const b = s.boat; b.heading = 50 * DEG; b.twa = -50 * DEG; b.side = -1; b.u = 0; if (mute) s.recovery.update = () => {}; s.missed = 0; s.watchTack = () => {}; s.loosen(true); s.steer(1); steps(s, 15); return [b.x, b.z, b.heel, b.u, s.controls.helm, s.controls.mainSheet, b.loose]; };
  assert.deepEqual(run(false), run(true));
});

test('bout-dehors : il sort et rentre à vitesse limitée, même contrarié en route, et ne change aucune force', () => {
  const s = reaching({ sprit: 0 }); const bare = reaching({ sprit: 0 }); const b = s.boat; let last = 0; const most = 1 / SPI.spritTime / 120 + 1e-12;
  const pace = () => { assert.ok(Math.abs(b.sprit - last) <= most && b.sprit >= 0 && b.sprit <= 1); last = b.sprit; };
  s.askSprit(true); steps(s, 1.5, pace); near(b.sprit, 0.5, 0.01); s.askSprit(false); steps(s, 0.5, pace); s.askSprit(true); steps(s, 3, pace); assert.equal(b.sprit, 1); s.askSprit(false); steps(s, 4, pace); assert.equal(b.sprit, 0);
  steps(bare, 9); assert.deepEqual([b.x, b.z, b.heel, b.u], [bare.boat.x, bare.boat.z, bare.boat.heel, bare.boat.u]);
});

test('spi demandé pendant un virement : il attend la fin de la manœuvre', () => {
  const s = reaching({ twa: 50, sprit: 0 }); s.turn(); assert.ok(s.maneuver); s.askSpi(true); steps(s, 60, () => { if (s.maneuver) assert.equal(s.boat.spi.hoist, 0); }); assert.ok(s.boat.spi.hoist > 0); assert.equal(s.boat.spi.set, s.boat.side);
});

test('ris et spi s’excluent par toutes les commandes, et chacun se libère', () => {
  const s = reaching({ sprit: 0 }); const b = s.boat; const run = () => runAction(s, reefActions(s).main); // bouton, toucher et touche R passent tous par là
  s.askSpi(true); run(); assert.equal(s.reefing.goal, null); assert.ok(reefStatus(s).blocked); steps(s, 12); run(); assert.equal(s.reefing.goal, null);
  s.askSpi(false); steps(s, 1); run(); assert.equal(s.reefing.goal, null); finish(s); assert.equal(reefStatus(s).blocked, false); run(); assert.equal(s.reefing.goal, 'take');
  s.askSpi(true); assert.equal(s.spiBusy, false); assert.match(spiBlock(s), /Annulez/); steps(s, 5); s.reefing.pause(); steps(s, 5); s.askSpi(true); assert.equal(s.spiBusy, false); s.reefing.cancel(); assert.match(spiBlock(s), /Finissez/); steps(s, 40); assert.equal(s.reefBusy, false); assert.equal(spiBlock(s), '');
  run(); steps(s, 60); assert.ok(b.reef.hooked && !s.reefing.goal); s.askSpi(true); assert.equal(s.spiBusy, false); assert.match(spiBlock(s), /Larguez/); run(); steps(s, 60); s.askSpi(true); assert.ok(s.spiBusy);
  s.reset(); assert.ok(!s.spiBusy && !s.reefBusy); assert.equal(s.boat.sprit, 0);
});

test('commandes au hasard : jamais ris et spi ensemble, et toujours un chemin vers l’un comme vers l’autre', () => {
  let seed = 7; const pick = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let game = 0; game < 12; game++) {
    const s = reaching({ knots: 10 + 3 * (game % 4), seconds: 2, sprit: 0 }); const never = () => assert.ok(!(s.boat.spi && (s.reefing.goal || s.boat.reef.hooked)) && !(s.spiBusy && s.reefBusy));
    for (let i = 0; i < 60; i++) { [() => s.askSpi(true), () => s.askSpi(false), () => runAction(s, reefActions(s).main), () => { const { cancel } = reefActions(s); if (cancel) runAction(s, cancel); }, () => s.askSprit(pick(2) === 1), () => s.loosen(pick(2) === 1), () => s.turn(), () => (pick(2) ? s.spiWork.pause() : s.spiWork.resume())][pick(8)](); steps(s, 0.2 + pick(30) / 10, never); }
    s.loosen(false); if (s.reefing.goal === 'take') s.reefing.cancel(); s.reefing.resume(); s.spiWork.resume(); s.askSpi(false); for (let i = 0; i < 150 && (s.spiBusy || s.reefing.goal); i++) steps(s, 1, never);
    if (s.boat.reef.hooked) { s.reefing.start('shake'); for (let i = 0; i < 150 && s.reefBusy; i++) steps(s, 1, never); }
    assert.ok(!s.spiBusy && !s.reefBusy, `partie ${game}`); s.askSpi(true); assert.ok(s.spiBusy); s.askSpi(false); finish(s); s.reefing.start('take'); assert.equal(s.reefing.goal, 'take');
  }
});

test('rappel de la règle de classe : bout-dehors sorti sans spi pendant 10 s, jamais sous spi ni avant', () => {
  const s = reaching({ sprit: 0 }); s.askSprit(true); steps(s, 12.8); assert.equal(spritReminder(s), ''); steps(s, 0.5); assert.match(spritReminder(s), /Règle de classe/);
  s.askSpi(true); steps(s, 0.1); assert.equal(spritReminder(s), ''); steps(s, 20); assert.equal(spritReminder(s), ''); s.askSpi(false); finish(s); assert.equal(spritReminder(s), '');
  assert.deepEqual([0, 0.45, 1].map((sprit) => spritState({ sprit }).text), ['rentré', 'en mouvement, 45 %', 'sorti']);
});
