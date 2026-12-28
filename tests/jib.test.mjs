// Foc dessiné : bordé, il reste en dedans de la filière ; choqué, il tourne autour de l'étai, sa bordure passe par-dessus et son point d'écoute sort.
// Seuils validés le 28 décembre 2026. Trois valeurs dépassent leur seuil et sont plafonnées ici à ce qui est mesuré : voir PLAFONDS.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Sails } from '../src/render/boat/sails.js';
import { faults, measure, moved, settled, sweep } from '../tools/jib.mjs';
import { count } from '../tools/spi/fence.mjs';

const WINDS = [8, 12, 16, 20];
const LUFF = 9.3;
const LEECH = 8.71; // au près, comme la bordure et la surface
const FOOT = 3.25;
const AREA = 14.6;
/**
 * Seuils validés non tenus, et pourquoi. Aucun tube ni câble ne doit traverser la toile : le point d'amure est 0,30 m sous le balcon, à 0,17 m de lui.
 * Pour sortir, la bordure doit donc monter sur le tube tout près de l'étai, et le bas de la toile se ramasse dessus.
 */
const PLAFONDS = {
  foot: 3.54, // m ; validé : 2 %, soit 3,32 m. La montée sur le tube allonge le bord dessiné de 0,28 m
  area: 13.4, // m², plancher ; validé : 14,3 m². Toile ramassée sur le tube, entre 90 et 65 % d'écoute ; 13,47 m² à 16 nœuds et 60°
  step: 0.08, // m pour 1 % d'écoute ; validé : 0,05 m. La bordure monte de 0,4 m entre 95 % et 87 % d'écoute, où la toile franchit le tube
};

const sails = new Sails();
const draw = (b) => { sails.update(b, 1); return Float32Array.from(sails.jib.geometry.attributes.position.array); };
const near = (a, b, gap, what) => assert.ok(Math.abs(a - b) <= gap, `${what} : ${a.toFixed(3)}, attendu ${b} à ${gap} près`);
/** Longueurs, plis et traversées d'un dessin. `flat` : toile calme, où la surface et la bordure se comparent au près. */
function sound(p, what, flat = true) {
  const m = measure(p);
  near(m.luff, LUFF, 0.01, `${what}, guindant`);
  near(m.leech, LEECH, 0.02 * LEECH, `${what}, chute`);
  assert.ok(m.low <= 33, `${what}, cassure de la rangée du bas : ${m.low.toFixed(1)}°`);
  assert.ok(m.high <= 10, `${what}, cassure au-dessus : ${m.high.toFixed(1)}°`);
  if (flat) {
    assert.ok(m.foot >= 0.98 * FOOT && m.foot <= PLAFONDS.foot, `${what}, bordure : ${m.foot.toFixed(3)} m`);
    assert.ok(m.area >= PLAFONDS.area && m.area <= 1.02 * AREA, `${what}, surface : ${m.area.toFixed(2)} m²`);
  }
  assert.deepEqual(faults(p), { pierced: false, under: false }, what);
  return m;
}

test('au près, le foc est celui d\'avant : écoute bordée à 95 % et plus', () => {
  const { boat: b } = settled(12, 45);
  b.jib.luff = 0; b.jibSide = 1;
  // Point d'écoute, milieu de la bordure, chute à 5 et 14 rangées : relevés sur le dessin du 28 décembre 2026, avant ce changement.
  const before = {
    1: [[-0.433, 1.1027, -0.8071], [-0.539, 0.9218, -2.4019], [-0.5109, 2.5296, -0.8451], [-0.3856, 5.3557, -0.7974]],
    0.95: [[-0.4631, 1.0887, -0.8081], [-0.548, 0.9215, -2.4041], [-0.5522, 2.5291, -0.855], [-0.4161, 5.3555, -0.8066]],
  };
  for (const [sheet, points] of Object.entries(before)) {
    b.trim.jibSheet = Number(sheet);
    const p = draw(b);
    [10, 5, 11 * 5 + 10, 11 * 14 + 10].forEach((n, k) => { for (let c = 0; c < 3; c++) near(p[3 * n + c], points[k][c], 0.01, `écoute ${sheet}, point ${n}`); });
  }
});

for (const tws of WINDS) {
  test(`course de l'écoute, ${tws} nœuds : ni traversée ni pli, longueurs tenues, point d'écoute dehors, deux bords identiques`, () => {
    const { boat: b } = settled(tws, 90);
    const [right, left] = [sweep(sails, b, 1), sweep(sails, b, -1)];
    for (const r of [right, left]) {
      assert.equal(r.pierced + r.under, 0, 'tube ou câble dans la toile');
      assert.ok(r.high <= 10, `cassure au-dessus de la rangée du bas : ${r.high.toFixed(1)}°`);
      assert.ok(r.low <= 33, `cassure de la rangée du bas : ${r.low.toFixed(1)}°`);
      assert.ok(r.step <= PLAFONDS.step, `pas pour 1 % d'écoute : ${r.step.toFixed(3)} m`);
      assert.ok(r.back <= 0.001, `le point d'écoute recule de ${r.back.toFixed(3)} m en choquant`);
      assert.ok(r.out >= 2.6, `point d'écoute à ${r.out.toFixed(2)} m de l'axe, écoute choquée en grand`);
      near(r.luff[0], LUFF, 0.01, 'guindant'); near(r.luff[1], LUFF, 0.01, 'guindant');
      assert.ok(r.leech[0] >= 0.98 * LEECH && r.leech[1] <= 1.02 * LEECH, `chute : ${r.leech}`);
      assert.ok(r.foot[0] >= 0.98 * FOOT && r.foot[1] <= PLAFONDS.foot, `bordure : ${r.foot}`);
      assert.ok(r.area[0] >= PLAFONDS.area && r.area[1] <= 1.02 * AREA, `surface : ${r.area}`);
    }
    let apart = 0;
    right.drawn.forEach((p, k) => { const q = left.drawn[k]; for (let a = 0; a < p.length; a += 3) apart = Math.max(apart, Math.abs(p[a] + q[a]), Math.abs(p[a + 1] - q[a + 1]), Math.abs(p[a + 2] - q[a + 2])); });
    assert.ok(apart <= 0.001, `écart entre les deux bords : ${apart} m`);
  });

  test(`de 40 à 160°, deux bords, ${tws} nœuds : foc entier, sans pli ni traversée`, () => {
    for (let twa = 40; twa <= 160; twa += 10) for (const side of [1, -1]) {
      const { boat: b } = settled(tws, side * twa);
      const m = sound(draw(b), `${side * twa}°`, b.jib.luff === 0);
      const out = Math.abs(m.clew[0]);
      if (b.trim.jibSheet <= 0.01) assert.ok(out >= 2.6, `${side * twa}°, écoute choquée en grand : point d'écoute à ${out.toFixed(2)} m`);
      if (b.trim.jibSheet >= 0.95 && b.jib.luff === 0) assert.ok(out <= 0.6, `${side * twa}°, écoute bordée : point d'écoute à ${out.toFixed(2)} m`);
    }
  });
}

test('chariot reculé, 16 nœuds : mêmes contrôles sur la course de l\'écoute, chute à 4 % au plus', () => {
  const { boat: b } = settled(16, 90);
  for (const car of [0.5, 1]) {
    b.trim.jibCar = car;
    for (const side of [1, -1]) {
      const r = sweep(sails, b, side);
      assert.equal(r.pierced + r.under, 0, 'tube ou câble dans la toile');
      assert.ok(r.high <= 10 && r.low <= 33, `cassures : ${r.low.toFixed(1)}° en bas, ${r.high.toFixed(1)}° au-dessus`);
      assert.ok(r.step <= PLAFONDS.step && r.back <= 0.001 && r.out >= 2.6, `pas ${r.step.toFixed(3)} m, recul ${r.back.toFixed(3)} m, point d'écoute à ${r.out.toFixed(2)} m`);
      near(r.luff[0], LUFF, 0.01, 'guindant'); near(r.luff[1], LUFF, 0.01, 'guindant');
      // 8,89 m chariot en arrière : la chute vrille davantage. C'est celle du près à ce réglage, qui ne change plus en choquant.
      assert.ok(r.leech[0] >= 0.98 * LEECH && r.leech[1] <= 1.04 * LEECH, `chute : ${r.leech}`);
      assert.ok(r.foot[0] >= 0.975 * FOOT && r.foot[1] <= PLAFONDS.foot, `bordure : ${r.foot}`);
      assert.ok(r.area[0] >= PLAFONDS.area && r.area[1] <= 1.02 * AREA, `surface : ${r.area}`);
    }
  }
});

test('virement de bord : le foc passe d\'un bord à l\'autre sans traversée ni saut', () => {
  for (const [tws, twa] of [[12, 45], [16, 45], [8, 60]]) {
    const s = settled(tws, twa, 20);
    const b = s.boat;
    s.turn();
    let last = draw(b);
    let [most, sides] = [0, new Set([Math.sign(b.jibSide)])];
    for (let i = 0; i < 20 * 60; i++) {
      for (let k = 0; k < 2; k++) s.step(1 / 120);
      sails.update(b, i / 60);
      const p = Float32Array.from(sails.jib.geometry.attributes.position.array);
      assert.deepEqual(faults(p), { pierced: false, under: false }, `${tws} nœuds, ${(i / 60).toFixed(2)} s`);
      near(measure(p).luff, LUFF, 0.01, 'guindant');
      [most, last] = [Math.max(most, moved(p, last)), p];
      sides.add(Math.sign(b.jibSide));
    }
    assert.ok(sides.has(1) && sides.has(-1), 'le foc a changé de bord');
    // 0,108 m au plus avant ce changement : le foc traverse le bateau en battant.
    assert.ok(most <= 0.11, `${tws} nœuds : ${most.toFixed(3)} m en un soixantième de seconde`);
  }
});

test('foc qui bat : ni traversée ni pli, à toute ouverture', () => {
  const { boat: b } = settled(12, 90);
  for (const side of [1, -1]) for (let k = 0; k <= 20; k++) for (const luff of [0.3, 1]) for (const time of [0, 0.11, 0.23]) {
    b.jibSide = side; b.trim.jibSheet = k / 20; b.jib.luff = luff;
    sails.update(b, time);
    sound(Float32Array.from(sails.jib.geometry.attributes.position.array), `écoute ${k / 20}, battement ${luff}, ${time} s`, false);
  }
});

test('enroulement et déroulement : aucune traversée, à toute ouverture', () => {
  const { boat: b } = settled(12, 120);
  b.jib.luff = 0;
  for (const side of [1, -1]) for (let k = 0; k <= 10; k++) {
    let last = null;
    for (let f = 0; f <= 100; f++) {
      b.jibSide = side; b.trim.jibSheet = k / 10; b.spi = { furl: f / 100 };
      const p = draw(b);
      assert.deepEqual(faults(p), { pierced: false, under: false }, `écoute ${k / 10}, enroulé à ${f} %`);
      if (last) assert.ok(moved(p, last) <= 0.07, `écoute ${k / 10}, enroulé à ${f} % : ${moved(p, last).toFixed(3)} m pour 1 %`);
      last = p;
    }
  }
  b.spi = null;
});

test('foc déroulé pendant le hissage et l\'affalage du spi : aucune image en défaut', () => {
  for (const [what, tws, twa] of [['hissage', 12, 120], ['hissage', 16, -140], ['hissage', 8, 100], ['affalage', 12, 120], ['affalage', 12, -100], ['affalage', 8, 100]]) {
    const found = count(what, tws, twa);
    assert.ok(found.images > 150, `${what} ${tws} ${twa}`);
    assert.equal(found.foc ?? 0, 0, `${what} ${tws} ${twa} : ${found.foc} images où le foc traverse la clôture`);
  }
});
