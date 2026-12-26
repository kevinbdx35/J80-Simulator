// Ris, étape 2 : la manœuvre, ses interruptions et les incidents. Aucun gain de vitesse n'est exigé.
import assert from 'node:assert/strict';
import test from 'node:test';
import { J80 } from '../src/data/j80.js';
import { crewMoment } from '../src/sim/boat/hydro.js';
import { createReef } from '../src/sim/boat/reef.js';
import { Reefing } from '../src/sim/boat/reefing.js';
import { createBoat, createControls } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';

const { reef: R } = J80;
const STEP = 1 / 120;
const FULL = createReef();
const REEFED = { drop: R.height, hooked: true, grip: 1, line: R.height, mate: 0, ease: 0, eased: false };
const END = { take: REEFED, shake: FULL };
const other = (goal) => (goal === 'take' ? 'shake' : 'take');

/** Simulateur lancé par vent régulier, voile établie selon `reef`. */
function start(knots, twa, { sea = false, aids = true, reef = FULL, settle = 20, level = J80.regate } = {}) {
  const s = new Simulation({ windFrom: 0, knots, puff: 0, level });
  s.wind.sample = (x, z, q, o) => Object.assign(o, { speed: knots * KNOT, dir: 0 });
  if (!sea) for (const w of s.waves.k) w.a = 0;
  s.boat.heading = s.course = -twa * DEG;
  Object.assign(s.boat.reef, reef);
  Object.assign(s.controls, { halyard: reef.drop, tackHook: +reef.hooked, reefLine: reef.line });
  for (let t = 0; t < settle; t += STEP) s.step(STEP);
  if (!aids) Object.assign(s.assist, { trim: false, crew: false, hold: false });
  return s;
}

/** Un pas, en vérifiant ce qui doit rester vrai à tout instant : pas de saut, drisse seulement si la voile est choquée. */
function step(s, dt = STEP) {
  const r = s.boat.reef;
  const was = { ...r };
  s.step(dt);
  const e = 1e-9;
  assert.ok(Math.abs(r.drop - was.drop) <= Math.max(R.lower, R.hoist) * dt + e, 'drisse');
  assert.ok(Math.abs(r.line - was.line) <= R.ease * dt + e, 'bosse');
  assert.ok(Math.abs(r.mate - was.mate) <= R.walk * dt + e, 'équipier');
  assert.ok(Math.abs(r.ease - was.ease) <= R.easeOut * dt + e, 'écoute');
  if (r.drop !== was.drop) {
    assert.ok(was.mate === 1 && r.mate === 1, 'drisse sans équipier');
    assert.ok(r.eased && s.boat.trim.mainSheet <= R.easedSheet + e && s.boat.trim.vang <= e, 'drisse sur une voile bordée');
  }
  if (r.hooked !== was.hooked) assert.ok(r.drop >= R.height + R.hookSlack - e, 'crochage sans mou');
}
function until(s, done, limit = 240) {
  let t = 0;
  while (!done(s)) {
    step(s);
    t += STEP;
    assert.ok(t < limit, `bloqué : ${s.reefing.step} ${s.reefing.halt} ${JSON.stringify(s.boat.reef)}`);
  }
  return t;
}
const idle = (s) => !s.reefing.goal;
/** Sans barreur, l'équipier peut rester bloqué par la gîte, et par elle seule. Reprendre la barre et revenir à la route de départ doit suffire à finir, sans autre aide. */
function untilHelmed(s, twa, watch, limit = 90) {
  let t = 0;
  while (!idle(s) && t < limit) { step(s); watch(s); t += STEP; }
  if (idle(s)) return { time: t, helped: false };
  assert.equal(s.reefing.halt, 'heel', `bloqué : ${s.reefing.step} ${s.reefing.halt}`);
  s.course = -twa * DEG;
  s.assist.hold = true;
  t += until(s, (x) => { watch(x); return idle(x); }, 120);
  s.assist.hold = false;
  return { time: t, helped: true };
}
const home = (s) => s.boat.reef.mate === 0 && s.boat.reef.ease === 0;
const sail = ({ drop, hooked, line }) => ({ drop, hooked, line });
const grade = (goal) => (goal === 'take' ? FULL : REEFED);

/** Instants où couper : chaque geste, à son début et en cours, et de part et d'autre du crochage. */
const CUTS = {
  take: {
    'écoute en cours': (s) => s.boat.reef.ease > 0.5,
    'équipier en route': (s) => s.boat.reef.mate > 0.5,
    'drisse à peine mollie': (s) => s.boat.reef.drop > 0,
    'drisse à mi-hauteur': (s) => s.boat.reef.drop > 0.6,
    'juste avant le crochage': (s) => s.boat.reef.grip > 0.97,
    'juste après le crochage': (s) => s.boat.reef.hooked,
    'guindant en cours d’étarquage': (s) => s.boat.reef.hooked && s.boat.reef.drop < R.height + 0.05,
    'bosse à mi-course': (s) => s.boat.reef.line > 0.6,
    'retour au rappel': (s) => s.boat.reef.line === R.height && s.boat.reef.mate < 0.5,
  },
  shake: {
    'équipier en route': (s) => s.boat.reef.mate > 0.5,
    'bosse à mi-course': (s) => s.boat.reef.line < 0.6,
    'drisse mollie pour décrocher': (s) => s.boat.reef.line === 0 && s.boat.reef.drop > R.height + 0.05,
    'juste avant le décrochage': (s) => s.boat.reef.line === 0 && s.boat.reef.grip < 0.03,
    'juste après le décrochage': (s) => !s.boat.reef.hooked,
    'drisse à mi-hauteur': (s) => !s.boat.reef.hooked && s.boat.reef.drop < 0.6,
    'retour au rappel': (s) => s.boat.reef.drop === 0 && s.boat.reef.mate < 0.5,
  },
};

for (const goal of ['take', 'shake']) {
  const name = goal === 'take' ? 'prise' : 'largage';
  const at = (cut) => {
    const s = start(15, 45, { reef: grade(goal) });
    s.reefing.start(goal);
    until(s, cut);
    return s;
  };

  test(`${name} : interrompre puis reprendre, à chaque geste`, () => {
    for (const [when, cut] of Object.entries(CUTS[goal])) {
      const s = at(cut);
      const kept = sail(s.boat.reef);
      s.reefing.pause();
      until(s, home);
      // La voile reste telle quelle ; seul un geste de crochage entamé est lâché.
      assert.deepEqual(sail(s.boat.reef), kept, when);
      assert.ok(s.reefing.goal === goal && s.reefing.paused);
      s.reefing.resume();
      until(s, idle);
      assert.deepEqual(s.boat.reef, END[goal], when);
    }
  });

  test(`${name} : annuler à chaque geste, directement ou après une interruption`, () => {
    for (const [when, cut] of Object.entries(CUTS[goal])) {
      for (const pause of [false, true]) {
        const s = at(cut);
        if (pause) { s.reefing.pause(); until(s, home); }
        s.reefing.cancel();
        until(s, idle);
        assert.deepEqual(s.boat.reef, END[other(goal)], when);
      }
    }
  });
}

test('interrompre, reprendre et annuler dix fois de suite, à des instants quelconques', () => {
  const s = start(15, 45);
  s.reefing.start('take');
  let n = 11;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 10; i++) {
    for (let t = rand() * 14; t > 0; t -= STEP) step(s);
    if (!s.reefing.goal) s.reefing.start(s.boat.reef.hooked ? 'shake' : 'take');
    else if (i % 3 === 0) s.reefing.cancel();
    else if (s.reefing.paused) s.reefing.resume();
    else s.reefing.pause();
  }
  s.reefing.resume();
  const { goal } = s.reefing;
  until(s, idle);
  assert.deepEqual(s.boat.reef, END[goal]);
});

test('interrompue ou non, la prise mène à la même vitesse', () => {
  const [a, b] = [0, 1].map(() => start(15, 45, { level: null })); // un équipage humain s'arrête à une place un peu différente
  for (const s of [a, b]) s.reefing.start('take');
  until(b, CUTS.take['drisse à mi-hauteur']);
  b.reefing.pause();
  until(b, home);
  b.reefing.resume();
  for (const s of [a, b]) { until(s, idle); for (let t = 0; t < 90; t += STEP) s.step(STEP); }
  assert.ok(Math.abs(a.boat.u - b.boat.u) < 0.005 && Math.abs(a.boat.heel - b.boat.heel) < 0.1 * DEG);
});

test('réglages du joueur : jamais modifiés, plafonnés pendant le travail, rendus progressivement', () => {
  const s = start(15, 45, { aids: false });
  s.assist.hold = true;
  Object.assign(s.controls, { mainSheet: 0.8, vang: 0.6 });
  for (let t = 0; t < 5; t += STEP) s.step(STEP);
  s.reefing.start('take');
  until(s, CUTS.take['drisse à mi-hauteur']);
  assert.ok(s.boat.trim.mainSheet <= R.easedSheet && s.boat.trim.vang === 0);
  s.reefing.pause();
  let last = s.boat.trim.mainSheet;
  let shared = false;
  until(s, (x) => {
    const now = x.boat.trim.mainSheet;
    assert.ok(now >= last - 1e-9 && now - last < 0.002, 'rendue sans à-coup');
    shared ||= now > 0.5 && now < 0.75 && x.boat.reef.mate > 0.1 && x.boat.reef.mate < 0.9;
    last = now;
    return home(x);
  });
  assert.ok(shared, "rendue pendant que l'équipier marche");
  for (let t = 0; t < 1; t += STEP) s.step(STEP);
  assert.deepEqual([s.controls.mainSheet, s.controls.vang], [0.8, 0.6]);
  assert.ok(Math.abs(s.boat.trim.mainSheet - 0.8) < 1e-9 && Math.abs(s.boat.trim.vang - 0.6) < 1e-9);
  s.reefing.resume(); // `step` vérifie que rien ne bouge au mât avant que tout soit de nouveau choqué
  until(s, idle);
});

test('l’aide au réglage ne contrarie pas la manœuvre', () => {
  const s = start(20, 45);
  s.reefing.start('take');
  until(s, (x) => x.boat.reef.eased);
  while (s.reefing.step !== 'return') {
    step(s);
    assert.ok(s.boat.trim.mainSheet <= R.easedSheet + 1e-9 && s.boat.trim.vang === 0);
  }
});

/** Conduite seule, bateau fictif : la gîte est imposée. */
function crewOnly(heel, seconds, reefing = new Reefing()) {
  const b = createBoat();
  const c = createControls();
  Object.assign(b.reef, { mate: 1, ease: 1, eased: true, drop: 0.5 });
  if (!reefing.goal) reefing.start('take');
  const orders = [];
  for (let t = 0; t < seconds; t += STEP) {
    b.heel = heel(t) * DEG;
    reefing.update(b, c, STEP);
    orders.push([c.reefHold, c.reefEase]);
  }
  return { reefing, orders };
}

test('gîte excessive : l’équipier se tient, le cockpit continue de choquer', () => {
  const { reefing, orders } = crewOnly(() => 45, 5);
  assert.equal(reefing.halt, 'heel');
  assert.ok(orders.every(([hold, ease]) => hold === 1 && ease === 1));
});

test('roulis de forte amplitude : un seul arrêt, puis reprise quand il se calme', () => {
  for (const period of [2, 3, 5]) {
    const roll = (t) => (t < 40 ? 43 : 20) * Math.sin((2 * Math.PI * t) / period);
    const { reefing, orders } = crewOnly(roll, 60);
    assert.equal(reefing.stops, 1, `période ${period} s`);
    assert.equal(reefing.halt, null);
    assert.equal(orders.filter(([hold], i) => i && hold !== orders[i - 1][0]).length <= 2, true);
  }
});

test('bateau couché puis redressé : la manœuvre repart en moins de 10 s', () => {
  const { reefing } = crewOnly((t) => (t < 5 ? 120 : 10), 15);
  assert.equal(reefing.halt, null);
  assert.equal(reefing.stops, 1);
});

test('départ au lof : barre lâchée par 25 nœuds, la voile ne bouge plus au-delà du seuil, et la manœuvre finit au plus tard barre reprise', () => {
  const s = start(25, 45, { sea: true, aids: false, settle: 30 });
  s.reefing.start('take');
  let heel = 0;
  untilHelmed(s, 45, (x) => {
    heel = Math.max(heel, Math.abs(x.boat.heel) / DEG);
    if (x.reefing.halt === 'heel') assert.equal(x.controls.reefHold, 1);
  });
  assert.ok(heel > R.stopHeel && s.reefing.stops >= 1, `gîte ${heel.toFixed(0)}°`);
  assert.deepEqual(s.boat.reef, REEFED);
});

for (const [name, twa, goal] of [['virement', 45, 'take'], ['virement', -45, 'shake'], ['empannage', 150, 'take'], ['empannage', -150, 'shake']]) {
  test(`${name} pendant ${goal === 'take' ? 'la prise' : 'le largage'} (${twa}°) : le mât attend, puis reprend sur l’autre bord`, () => {
    for (const cut of Object.values(CUTS[goal])) {
      const s = start(15, twa, { reef: grade(goal) });
      s.reefing.start(goal);
      until(s, cut);
      s.turn();
      step(s);
      const kept = sail(s.boat.reef);
      while (s.maneuver) {
        step(s);
        if (s.maneuver) assert.deepEqual(sail(s.boat.reef), kept, 'rien ne bouge pendant le passage de la bôme');
      }
      until(s, idle);
      assert.deepEqual(s.boat.reef, END[goal]);
      assert.equal(Math.sign(s.boat.twa), -Math.sign(twa));
    }
  });
}

test('virement barré à la main : le mât attend que le foc et la bôme soient passés', () => {
  const s = start(15, 45);
  s.reefing.start('take');
  until(s, CUTS.take['drisse à peine mollie']);
  s.steer(0.8);
  until(s, (x) => x.boat.side === -1, 20);
  const { drop } = s.boat.reef;
  let waited = 0;
  while (s.boat.jibSide * s.boat.side < 0.99) {
    step(s);
    if (s.boat.twa < -45 * DEG) s.steer(null);
    if (s.boat.jibSide * s.boat.side < 0.99) { waited += STEP; assert.equal(s.boat.reef.drop, drop); }
  }
  assert.ok(waited > 1 && s.reefing.stops >= 1);
  s.steer(null);
  until(s, idle);
  assert.deepEqual(s.boat.reef, REEFED);
});

test('interruption, virement, reprise : l’équipier rappelle du bon côté', () => {
  const s = start(15, 45);
  s.reefing.start('take');
  until(s, CUTS.take['drisse à mi-hauteur']);
  s.reefing.pause();
  s.turn();
  until(s, (x) => home(x) && !x.maneuver);
  for (let t = 0; t < 15; t += STEP) step(s);
  const b = s.boat;
  assert.ok(b.twa < 0 && b.side === -1 && b.crewSide < -0.5, `équipage à ${b.crewSide.toFixed(2)}`);
  // Au complet : son poids compte de nouveau, et il redresse vers le nouveau bord au vent.
  assert.equal(crewMoment(b.crewSide, b.heel, b.reef.mate), crewMoment(b.crewSide, b.heel));
  assert.ok(crewMoment(b.crewSide, b.heel) * b.heel < 0);
  s.reefing.resume();
  until(s, idle);
  assert.deepEqual(b.reef, REEFED);
  assert.ok(b.twa < 0);
});

for (const [twa, knots] of [[45, 15], [45, 20], [45, 25], [135, 25]]) {
  test(`prise et largage complets à ${twa}° par ${knots} nœuds dans les vagues, avec et sans aides`, (t) => {
    for (const aids of [true, false]) {
      const s = start(knots, twa, { sea: true, aids, settle: 30 });
      for (const goal of ['take', 'shake']) {
        s.reefing.start(goal);
        let heel = 0;
        const watch = (x) => { heel = Math.max(heel, Math.abs(x.boat.heel) / DEG); };
        const { time, helped } = aids
          ? { time: until(s, (x) => { watch(x); return idle(x); }, 120), helped: false }
          : untilHelmed(s, twa, watch);
        assert.deepEqual(s.boat.reef, END[goal]);
        assert.ok(s.reefing.stops <= 2);
        t.diagnostic(`${aids ? 'aides' : 'sans aides'}, ${goal === 'take' ? 'prise' : 'largage'} : ${time.toFixed(0)} s, gîte max ${heel.toFixed(0)}°, arrêts ${s.reefing.stops}${helped ? ', barre reprise' : ''}`);
        for (let i = 0; i < 2400; i++) s.step(STEP);
      }
    }
  });
}

test('continuité de toute la manœuvre, interruption et annulation comprises : pas divisé par deux, variations divisées par deux', () => {
  const most = (dt) => {
    const s = start(15, 45);
    const max = { drive: 0, sideForce: 0, heelMoment: 0 };
    const go = (done) => {
      let last = null;
      for (let t = 0; !done(s); t += dt) {
        step(s, dt);
        for (const k of Object.keys(max)) if (last) max[k] = Math.max(max[k], Math.abs(s.boat[k] - last[k]));
        last = { drive: s.boat.drive, sideForce: s.boat.sideForce, heelMoment: s.boat.heelMoment };
        assert.ok(t < 120);
      }
    };
    s.reefing.start('take');
    go(CUTS.take['juste après le crochage']);
    s.reefing.pause();
    go(home);
    s.reefing.resume();
    go(CUTS.take['bosse à mi-course']);
    s.reefing.cancel();
    go(idle);
    return max;
  };
  const [a, b] = [most(1 / 120), most(1 / 240)];
  for (const k of Object.keys(a)) assert.ok(b[k] / a[k] > 0.4 && b[k] / a[k] < 0.6, `${k} : ${a[k].toFixed(2)} puis ${b[k].toFixed(2)}`);
});

test('« Repartir » en pleine manœuvre rend un bateau à pleine surface, équipage complet', () => {
  const s = start(15, 45);
  s.reefing.start('take');
  until(s, CUTS.take['juste après le crochage']);
  s.reset();
  for (let i = 0; i < 600; i++) s.step(STEP);
  assert.deepEqual(s.boat.reef, FULL);
  assert.equal(s.reefing.goal, null);
});
