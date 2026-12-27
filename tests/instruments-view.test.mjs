// Affichage des instruments sur ordinateur, avec un document réduit au strict nécessaire. La mise en page se vérifie dans un navigateur.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Instruments } from '../src/app/instruments-status.js';
import { DEG } from '../src/sim/util.js';
import { start } from '../tools/spi/run.mjs';

let writes = 0;
class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.className = ''; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { writes++; this.attributes[name] = String(value); }
  get textContent() { return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  set textContent(text) { writes++; this.children = [text]; }
  all(test) { return this.children.flatMap((c) => (typeof c === 'string' ? [] : [...(test(c) ? [c] : []), ...c.all(test)])); }
}
globalThis.document = { createElement: (tag) => new Node(tag), createElementNS: (_, tag) => new Node(tag) };
const { PHONE, PHONE_WIDE } = await import('../src/app/layout.js');
const { Compass, DIAL, InstrumentPanel } = await import('../src/app/instruments.js');

const STEP = 1 / 120;
const pairs = (panel) => Object.fromEntries(panel.root.all((e) => e.tag === 'div' && e.children[0]?.tag === 'dt').map((e) => [e.children[0].textContent, e.children.slice(1).map((d) => d.textContent).join('')]));

test('chaque mesure a son nom et la valeur calculée, vents nommés en entier pour un lecteur d’écran', () => {
  const s = start({ tws: 14, twa: 135 }); const panel = new InstrumentPanel(); const twin = new Instruments();
  for (let i = 0; i < 10 / STEP; i++) {
    s.step(STEP); panel.update(s, STEP); twin.update(s, STEP);
    if (i % 18) continue;
    panel.show(s);
    const r = twin.read(s);
    assert.deepEqual(pairs(panel), {
      Vitesse: `${r.speed}nd`, Cap: `${r.heading}°`, Gîte: `${r.heel}°`,
      'Vent Apparent': `${r.apparent.angle}°${r.apparent.knots} nd${r.apparent.side}`, 'Vent Réel': `${r.real.angle}°${r.real.knots} nd${r.real.side}`,
      'Glissement latéral': `${r.leeway}°`, 'Gain au vent': `${r.vmg} nd`, 'Grand-voile': r.main, Foc: r.jib, Spi: r.spi,
    });
  }
});

test('foc et spi sur une ligne : les deux textes longs ne se rencontrent jamais, le foc est roulé dès que le spi est établi', () => {
  const s = start({ tws: 14, twa: 135, spi: false }); const panel = new InstrumentPanel();
  const seen = new Set();
  const go = (seconds) => {
    for (let i = 0; i < seconds / STEP; i++) {
      s.step(STEP); panel.update(s, STEP);
      if (i % 12) continue;
      panel.show(s);
      const { Foc, Spi } = pairs(panel);
      seen.add(Spi);
      if (!['Au sac', 'Hissage', 'Affalage'].includes(Spi)) assert.equal(Foc, 'Roulé', Spi);
    }
  };
  go(10); s.askSpi(true); go(5); s.askSpi(false); go(40); s.askSpi(true); go(70); s.turn(); go(40); s.loosen(true); go(4); s.askSpi(false); go(60);
  for (const t of ['Au sac', 'Hissage', 'Affalage', 'Change de bord']) assert.ok(seen.has(t), t);
  assert.ok([...seen].some((t) => t.startsWith('Porte')) && [...seen].some((t) => t.startsWith('Choqué')), [...seen].join(' / '));
});

test('rien n’est réécrit quand rien ne change', () => {
  const s = start({ tws: 12, twa: 60, spi: false }); const panel = new InstrumentPanel();
  panel.update(s, STEP); panel.show(s);
  writes = 0;
  panel.compass.update(s.boat); panel.show(s);
  assert.equal(writes, 0);
});

test('compas : le bateau est fixe, la rose tourne à l’envers du cap, les lettres restent droites', () => {
  const c = new Compass();
  const at = (e) => e.attributes.transform.match(/-?[\d.]+/g).map(Number);
  c.update({ heading: 90 * DEG, twa: 45 * DEG, awa: -30 * DEG });
  assert.deepEqual(at(c.card), [-90]);
  const close = (e, x, y) => { const [ax, ay] = at(e); assert.ok(Math.hypot(ax - x, ay - y) < 0.02, `${e.textContent} : ${ax}, ${ay}`); };
  const R = DIAL.letters;
  c.letters.forEach((e, i) => close(e, [-R, 0, R, 0][i], [0, -R, 0, R][i])); // cap à l'est : N à gauche, E devant
  assert.ok(c.letters.every((l) => !l.attributes.transform.includes('rotate')));
  assert.deepEqual([at(c.real), at(c.apparent)], [[45], [-30]]);
  assert.ok(at(c.mark)[0] < 0 && at(c.mark)[1] < 0, 'A à bâbord, devant');
  assert.equal(c.root.attributes['aria-hidden'], 'true');
});

test('compas : les bandes du cadran ne se recouvrent pas, donc aucune flèche ne touche une lettre', () => {
  const reach = 8.2; // demi-diagonale du N, la plus grande lettre, mesurée dans le navigateur
  const line = 0.9;
  assert.ok(DIAL.real[0] - line > 8.7, 'pointe hors du bateau');
  assert.ok(Math.hypot(DIAL.real[1], 4.5) + line < DIAL.letters - reach);
  assert.ok(DIAL.apparent[0] - line > DIAL.letters + reach);
});

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('mise en page : le code et la feuille de style emploient les mêmes conditions', () => {
  for (const query of [PHONE, PHONE_WIDE]) assert.ok(css.includes(`@media ${query} {`), query);
  assert.doesNotMatch(css + readFileSync(new URL('../src/app/bench-panel.js', import.meta.url), 'utf8'), /readout|innerWidth/, 'un seul affichage, sur tous les écrans');
});

test('mise en page : chaque écran a une seule disposition, et une grande largeur ne fait pas un ordinateur', () => {
  // Évalue les conditions de la feuille de style pour une fenêtre donnée.
  const fits = (query, w, h) => query.split(', ').some((part) => part.split(' and ').every((c) => {
    const [name, value] = c.slice(1, -1).split(': ');
    if (name === 'orientation') return (value === 'portrait') === (h >= w);
    const size = name.endsWith('width') ? w : h;
    return name.startsWith('max') ? size <= parseFloat(value) : size >= parseFloat(value);
  }));
  const before = (rule) => { const at = css.indexOf(rule); assert.ok(at > 0, rule); const from = css.lastIndexOf('@media ', at) + 7; return css.slice(from, css.indexOf(' {', from)); };
  const desktop = before('.sliders label { grid-template-columns: 154px'); const tall = before('.deck { flex-direction: column-reverse');
  const kind = (w, h) => [['ordinateur', desktop], ['vertical', tall], ['horizontal', PHONE_WIDE]].filter(([, q]) => fits(q, w, h)).map(([n]) => n).join('+');
  for (const [w, h, name] of [[375, 812, 'vertical'], [360, 640, 'vertical'], [375, 553, 'vertical'], [360, 450, 'vertical'], [700, 900, 'vertical'], [812, 375, 'horizontal'], [932, 430, 'horizontal'], [667, 375, 'horizontal'], [640, 360, 'horizontal'], [1280, 800, 'ordinateur'], [1280, 720, 'ordinateur'], [768, 1024, 'ordinateur'], [1024, 560, 'ordinateur']]) assert.equal(kind(w, h), name, `${w} × ${h}`);
  for (let w = 320; w < 1400; w += 20) for (let h = 320; h < 1000; h += 20) {
    assert.ok(['ordinateur', 'vertical', 'horizontal'].includes(kind(w, h)), `${w} × ${h} : ${kind(w, h)}`);
    assert.equal(fits(PHONE, w, h), kind(w, h) !== 'ordinateur');
  }
});

test('aucun texte sous 11 px', () => {
  for (const [, size] of css.matchAll(/font(?:-size)?:[^;]*?([\d.]+)px/g)) assert.ok(+size >= 11, `${size} px`);
});

test('téléphone : voiles abrégées en minuscules, cap avec sa direction', () => {
  const s = start({ tws: 14, twa: 135, spi: false }); const panel = new InstrumentPanel();
  for (let i = 0; i < 5 / STEP; i++) { s.step(STEP); panel.update(s, STEP); }
  panel.show(s);
  const r = panel.watch.read(s);
  const low = (t) => t[0].toLowerCase() + t.slice(1);
  assert.deepEqual(panel.sails.all((e) => e.tag === 'dt' || e.tag === 'dd').map((e) => e.textContent), ['GV', low(r.main), 'Foc', low(r.jib), 'Spi', 'au sac']);
  assert.equal(panel.cap.attributes['data-sector'], r.sector);
});

test('« Spi » ne se décale pas quand le foc change d’état : la colonne ne suit que le foc roulé', () => {
  const s = start({ tws: 14, twa: 135, spi: false }); const panel = new InstrumentPanel();
  const names = {};
  const go = (seconds) => { for (let i = 0; i < seconds / STEP; i++) { s.step(STEP); panel.update(s, STEP); if (i % 12 === 0) { panel.show(s); (names[panel.root.className] ??= new Set()).add(panel.out.jib.textContent); } } };
  go(20); s.turn(); go(20); s.askSpi(true); go(70);
  assert.deepEqual([...names['instruments furled']], ['Roulé']);
  assert.ok(names.instruments.size > 2 && !names.instruments.has('Roulé'), [...names.instruments].join(' / '));
});
