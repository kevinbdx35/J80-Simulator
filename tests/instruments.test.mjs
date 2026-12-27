// Instruments : textes déduits de l'état réel, sans jamais y écrire.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AXIS, Instruments, SHORT, WindSide, compassText, jibSide, jibText, mainSide, meanWindText, sailLabel, sector, shortState, spiSide, spiText } from '../src/app/instruments-status.js';
import { spiState } from '../src/app/spi-status.js';
import { sailState } from '../src/app/trim-status.js';
import { SPI } from '../src/data/spinnaker.js';
import { createBoat } from '../src/sim/boat/state.js';
import { Simulation } from '../src/sim/simulation.js';
import { DEG, KNOT } from '../src/sim/util.js';
import { start } from '../tools/spi/run.mjs';

const STEP = 1 / 120;
const AXE = 'dans l’axe';
/** Fait avancer bateau et instruments ensemble ; `each` reçoit les textes à chaque pas. */
const run = (s, ins, seconds, each = () => {}) => {
  for (let i = 0; i < seconds / STEP; i++) { s.step(STEP); ins.update(s, STEP); each(ins.read(s), s.boat); }
};
const steady = (knots, twa) => {
  const s = new Simulation({ windFrom: 0, knots, puff: 0 });
  s.boat.heading = s.course = -twa * DEG;
  const ins = new Instruments();
  run(s, ins, 25);
  return { s, ins };
};

test('cap de 000 à 359, jamais 360, quel que soit le nombre de tours', () => {
  for (const [deg, text] of [[0, '000'], [7, '007'], [359.4, '359'], [359.6, '000'], [360, '000'], [-0.2, '000'], [-90, '270'], [725, '005'], [-1085, '355']]) assert.equal(compassText(deg * DEG), text, `${deg}°`);
});

test('huit directions, justes à leurs limites et d’accord avec le cap affiché', () => {
  ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'].forEach((name, i) => { for (const d of [-22, 0, 22]) assert.equal(sector((i * 45 + d) * DEG), name, `${i * 45 + d}°`); });
  for (const [deg, name] of [[22, 'N'], [22.4, 'N'], [22.6, 'NE'], [337.4, 'NO'], [337.6, 'N'], [359.9, 'N']]) assert.equal(sector(deg * DEG), name, `${deg}°`);
});

test('côté du vent : seuils provisoires de 3° et 5°, à l’étrave comme à l’arrière', () => {
  assert.deepEqual(AXIS, { enter: 3, leave: 5 });
  const follow = (...degs) => { const w = new WindSide(); return degs.map((d) => w.update(d * DEG)); };
  assert.deepEqual(follow(60, -60), ['tribord', 'bâbord']);
  assert.deepEqual(follow(0), [AXE]); assert.deepEqual(follow(180), [AXE]); assert.deepEqual(follow(-180), [AXE]);
  assert.deepEqual(follow(4), ['tribord'], 'sans passé, le côté réel');
  assert.deepEqual(follow(10, 3.1, 2.9, 4.9, 5.1), ['tribord', 'tribord', AXE, AXE, 'tribord']);
  assert.deepEqual(follow(-170, -176.9, -177.1, -175.1, -174.9), ['bâbord', 'bâbord', AXE, AXE, 'bâbord']);
  assert.deepEqual(follow(10, -4, -6), ['tribord', AXE, 'bâbord'], 'un saut ne laisse jamais le mauvais côté');
  assert.deepEqual(follow(174, 186), ['tribord', 'bâbord']);
});

test('côté du vent : une oscillation autour de l’axe ou d’un seuil ne clignote pas', () => {
  const changes = (centre, width) => {
    const w = new WindSide(); let n = -1; let last;
    for (let i = 0; i < 2000; i++) { const side = w.update((centre + width * Math.sin(i / 7)) * DEG); if (side !== last) n++; last = side; }
    return n;
  };
  for (const centre of [0, 180]) assert.equal(changes(centre, 2.9), 0, `${centre}°`);
  for (const centre of [3, 5, 177, 175]) assert.ok(changes(centre, 0.9) <= 1, `${centre}°`);
});

test('chaque état possible a son libellé court', () => {
  const seen = new Set(['Roulé', 'Voile déventée', 'Au sac', 'Hissage', 'Affalage']);
  for (const low of [0, 1]) for (const mid of [0, 1]) for (const top of [0, 1]) for (const stall of [0, 1]) seen.add(sailState({ luffs: [low, mid, top], stall }));
  for (const near of [0, 0.5]) for (const side of [1, -1]) for (const loose of [false, true]) for (const open of [0, 1]) for (const fill of [0, 1]) for (const delta of [-1, 0, SPI.beyond[0] + 1]) seen.add(spiState({ side, loose, spi: { near, set: 1, open, fill, delta } }));
  assert.deepEqual([...seen].sort(), Object.keys(SHORT).sort());
  assert.equal(shortState('Porte, haut ouvert'), 'Porte, haut bat');
  assert.ok(Object.values(SHORT).every((t) => t.length <= 15));
  assert.equal(shortState('État inconnu'), 'État inconnu', 'un oubli montre le texte d’origine, jamais un vide');
});

test('le côté suit l’état seulement s’il a un sens', () => {
  assert.equal(sailLabel('Porte, haut ouvert', 'bâbord'), 'Porte, haut bat, bâbord');
  assert.equal(sailLabel('Écoute choquée', 'tribord'), 'Choqué, tribord');
  assert.equal(sailLabel('Voile porte', null), 'Porte');
  for (const t of ['Roulé', 'Au sac', 'Hissage', 'Affalage', 'Change de bord']) assert.equal(sailLabel(t, 'bâbord'), t);
});

test('les voiles sont sous le vent, sur les deux bords, du près au portant', () => {
  for (const twa of [45, 90, 140]) for (const sign of [1, -1]) {
    const { s, ins } = steady(12, twa * sign);
    const r = ins.read(s);
    const [wind, lee] = sign > 0 ? ['tribord', 'bâbord'] : ['bâbord', 'tribord'];
    assert.deepEqual([r.real.side, r.apparent.side, mainSide(s.boat), jibSide(s.boat)], [wind, wind, lee, lee], `${twa * sign}°`);
    assert.ok(r.main.endsWith(lee) && r.jib.endsWith(lee), `${r.main} / ${r.jib}`);
  }
});

test('virement puis empannage : un seul changement de côté par voile, et jamais un côté contredit par la bôme', () => {
  for (const twa of [45, 140]) {
    const { s, ins } = steady(12, twa);
    s.turn();
    const seen = { main: [], jib: [] };
    let axis = false;
    run(s, ins, 25, (r, b) => {
      for (const [k, side] of [['main', mainSide(b)], ['jib', jibSide(b)]]) if (side !== seen[k].at(-1)) seen[k].push(side);
      if (Math.abs(b.boom) > 3 * DEG && mainSide(b)) assert.equal(mainSide(b), b.boom > 0 ? 'tribord' : 'bâbord');
      axis ||= r.apparent.side === AXE;
      if (r.main.startsWith('Faseye') && Math.abs(b.boom) < 3 * DEG) assert.equal(r.main, 'Faseye');
    });
    for (const k of ['main', 'jib']) assert.deepEqual(seen[k].filter(Boolean), ['bâbord', 'tribord'], `${twa}° ${k}`);
    assert.ok(axis, 'le vent passe dans l’axe');
  }
});

test('grand-voile : aucun côté tant que la bôme n’a pas suivi le vent', () => {
  const at = (face, boom) => mainSide({ main: { face }, boom: boom * DEG });
  assert.equal(at(1, -60), 'bâbord'); assert.equal(at(-1, 60), 'tribord');
  assert.equal(at(1, 60), null, 'vent de tribord, bôme encore à tribord'); assert.equal(at(-1, -60), null);
  assert.equal(at(0.6, -10), null, 'la toile se retourne');
  assert.equal(at(1, 1), 'bâbord', 'au près, bôme presque dans l’axe'); assert.equal(at(1, 0), 'bâbord');
});

test('foc : roulé, vide pendant le passage, sinon l’état suivi', () => {
  const b = createBoat();
  assert.equal(jibText(b, 'Voile porte'), 'Voile porte');
  b.jib.load = 0.19;
  assert.equal(jibText(b, 'Voile porte'), 'Voile déventée');
  b.spi = { furl: 1 };
  assert.equal(jibText(b, 'Voile porte'), 'Roulé');
});

test('spi : au sac, hissage, établi, empannage, affalage', () => {
  const { s, ins } = steady(12, 130);
  assert.equal(ins.read(s).spi, 'Au sac'); assert.equal(spiSide(s.boat), null);
  s.askSpi(true);
  const seen = [];
  const note = (r) => { if (seen.at(-1) !== r.spi) seen.push(r.spi); };
  run(s, ins, 90, note);
  assert.equal(seen[0], 'Hissage'); assert.equal(s.spiWork.goal, null); assert.equal(seen.at(-1), 'Porte, bâbord'); assert.ok(ins.read(s).jib === 'Roulé');
  s.turn(); assert.ok(s.gybe, 'empannage accepté'); run(s, ins, 90, note);
  assert.ok(seen.includes('Change de bord')); assert.equal(s.boat.spi.set, -1); assert.equal(seen.at(-1), 'Porte, tribord');
  s.askSpi(false); run(s, ins, 90, note);
  assert.equal(seen.at(-1), 'Au sac'); assert.equal(seen.at(-2), 'Affalage');
});

test('spi à contre : il est du côté du vent, comme il l’est vraiment', () => {
  const boat = { ...createBoat(), side: -1, spi: { near: 0, set: 1 } };
  assert.equal(sailLabel(spiText({ boat, spiWork: { goal: null } }), spiSide(boat)), 'À contre, bâbord');
});

test('valeurs affichées : celles du simulateur, à l’arrondi près, avec une virgule', () => {
  const s = start({ tws: 16, twa: 130 }); const ins = new Instruments();
  const near = (text, value, half) => assert.ok(Math.abs(Number(text.replace(',', '.')) - value) <= half + 1e-9, `${text} pour ${value}`);
  run(s, ins, 20, (r, b) => {
    near(r.speed, b.u / KNOT, 0.05); near(r.heel, Math.abs(b.heel) / DEG, 0.5);
    near(r.real.angle, Math.abs(b.twa) / DEG, 0.5); near(r.real.knots, b.tws / KNOT, 0.5);
    near(r.apparent.angle, Math.abs(b.awa) / DEG, 0.5); near(r.apparent.knots, b.aws / KNOT, 0.5);
    near(r.vmg, (b.u * Math.cos(b.twa) + b.v * Math.sin(b.twa)) / KNOT, 0.05);
    assert.match(r.speed, /^\d+,\d$/); assert.match(r.vmg, /^-?\d+,\d$/); assert.match(r.heading, /^[0-3]\d\d$/);
  });
  s.boat.u = -0.01; s.boat.v = 0;
  assert.equal(ins.read(s).speed, '0,0', 'jamais « -0,0 »');
});

test('vent moyen : la forme courte ne sert que pendant le changement', () => {
  const { s } = steady(12, 60);
  assert.equal(meanWindText(s.wind, 12), 'Vent moyen : 12 nœuds');
  s.wind.shift(s.wind.baseDir / DEG, 20, s.wind.puff);
  assert.equal(meanWindText(s.wind, 20), 'Vent : 12 → 20 nœuds');
  for (let i = 0; i < 600 / STEP && s.wind.target; i++) s.wind.update(STEP);
  assert.equal(s.wind.target, null);
  assert.equal(meanWindText(s.wind, 20), 'Vent moyen : 20 nœuds');
});

/** Tout l'état atteignable depuis un objet, nombres exacts et -0 compris. */
function picture(root) {
  const seen = new Map(); const out = [];
  const visit = (v, path) => {
    if (typeof v === 'number') out.push(`${path}=${Object.is(v, -0) ? '-0' : v}`);
    else if (typeof v === 'function') out.push(`${path}=f`);
    else if (v === null || typeof v !== 'object') out.push(`${path}=${v}`);
    else if (seen.has(v)) out.push(`${path}->${seen.get(v)}`);
    else {
      seen.set(v, path);
      out.push(`${path}:${v.constructor?.name}`);
      const entries = v instanceof Map ? [...v] : v instanceof Set ? [...v].entries() : Reflect.ownKeys(v).map((k) => [String(k), v[k]]);
      for (const [k, x] of entries) visit(x, `${path}.${String(k)}`);
    }
  };
  visit(root, 'sim');
  return out;
}

test('lecture seule : ni l’état, ni les commandes, ni les aides ne changent', () => {
  const s = start({ tws: 14, twa: 135 }); const ins = new Instruments();
  const check = () => { const before = picture(s); ins.update(s, STEP); ins.read(s); meanWindText(s.wind, 14); assert.deepEqual(picture(s), before); };
  assert.ok(picture(s).length > 200);
  const go = (seconds) => { for (let i = 0; i < seconds * 2; i++) { for (let k = 0; k < 60; k++) s.step(STEP); check(); } };
  go(5); s.turn(); go(20); s.loosen(true); go(3); s.loosen(false); go(5); s.askSpi(false); go(40);
});
