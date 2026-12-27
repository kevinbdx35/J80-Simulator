// Instruments : compas, mesures et état des voiles. Affiche ce que dit instruments-status.js, sans jamais toucher au simulateur.
import { DEG } from '../sim/util.js';
import { el, say, svg } from './dom.js';
import { Instruments } from './instruments-status.js';

/**
 * Bandes du cadran, distances au centre : bateau, vent réel, lettres, vent apparent, puis son « A ».
 * Elles ne se recouvrent pas : aucune flèche ne touche une lettre, quels que soient le cap et le vent.
 */
export const DIAL = { real: [10, 20.5], letters: 31.5, ring: 48, apparent: [41.5, 52], mark: 61, half: 67 };
const LETTERS = [['N', 0], ['E', 90], ['S', 180], ['O', 270]];
const arrow = ([tip, base], half) => `M0 ${-tip}L${-half} ${-base}H${half}Z`;
const turn = (degrees) => `rotate(${degrees})`;
const place = (degrees, radius) => `translate(${(Math.sin(degrees * DEG) * radius).toFixed(2)} ${(-Math.cos(degrees * DEG) * radius).toFixed(2)})`;
const tenth = (angle) => Math.round((angle / DEG) * 10) / 10;

/** Compas : le bateau reste étrave en haut, la rose tourne. Muet pour un lecteur d'écran : tout est chiffré à côté. */
export class Compass {
  constructor() {
    const ticks = Array.from({ length: 12 }, (_, i) => svg('path', { d: `M0 ${-DIAL.ring}V${i % 3 ? -43 : -42}`, transform: turn(i * 30) }));
    this.card = svg('g', { class: 'ticks' }, ...ticks);
    this.letters = LETTERS.map(([name]) => svg('text', { dy: '.36em', class: name === 'N' ? 'north' : 'letter' }, name));
    this.real = svg('path', { d: arrow(DIAL.real, 4.5), class: 'wind-real' });
    this.apparent = svg('path', { d: arrow(DIAL.apparent, 6), class: 'wind-apparent' });
    this.mark = svg('text', { dy: '.36em', class: 'mark' }, 'A');
    const { half, ring } = DIAL;
    this.root = svg('svg', { class: 'compass', viewBox: `${-half} ${-half} ${2 * half} ${2 * half}`, 'aria-hidden': 'true' },
      this.card, ...this.letters, svg('circle', { r: ring, class: 'ring' }), svg('path', { d: `M0 ${-ring}V-42`, class: 'lubber' }),
      svg('path', { d: 'M0 -8C4 -4 4 3 3 8H-3C-4 3 -4 -4 0 -8Z', class: 'hull' }), this.real, this.apparent, this.mark);
    this.shown = [];
  }

  /** À chaque image, mais n'écrit que ce qui a bougé d'un dixième de degré. */
  update({ heading, twa, awa }) {
    const now = [tenth(heading), tenth(twa), tenth(awa)];
    const [cap, real, apparent] = now;
    if (cap !== this.shown[0]) {
      this.card.setAttribute('transform', turn(-cap));
      this.letters.forEach((e, i) => e.setAttribute('transform', place(LETTERS[i][1] - cap, DIAL.letters))); // elles restent droites
    }
    if (real !== this.shown[1]) this.real.setAttribute('transform', turn(real));
    if (apparent !== this.shown[2]) {
      this.apparent.setAttribute('transform', turn(apparent));
      this.mark.setAttribute('transform', place(apparent, DIAL.mark));
    }
    this.shown = now;
  }
}

/** Première lettre en minuscule : sur téléphone, l'état suit le nom de la voile sur la même ligne. */
const low = (text) => text[0].toLowerCase() + text.slice(1);

/** Compas, mesures et voiles. Sur téléphone, `sails` remplace les lignes des voiles, à côté du titre des réglages. */
export class InstrumentPanel {
  constructor() {
    this.watch = new Instruments();
    this.compass = new Compass();
    const out = this.out = {};
    const value = (key, unit = '') => el('dd', {}, out[key] = el('span'), ...(unit ? [el('small', { textContent: unit })] : []));
    const row = (label, ...values) => el('div', {}, el('dt', { textContent: label }), ...values);
    const wind = (key, name) => {
      const [angle, knots, side] = ['angle', 'knots', 'side'].map((part) => (out[`${key}.${part}`] = el('span', { className: part })));
      const sign = svg('svg', { class: 'key', viewBox: '-7 -7 14 14', 'aria-hidden': 'true' }, svg('path', { d: 'M0 5L-4.5 -5H4.5Z', class: `wind-${key}` }));
      return el('div', { className: `by-${key}` }, el('dt', {}, sign, el('span', { className: 'unseen', textContent: 'Vent ' }), name), el('dd', {}, angle, knots, side));
    };
    const sail = (key, name) => el('div', {}, el('dt', { textContent: name }), out[`${key}.short`] = el('dd'));
    this.sails = el('dl', { className: 'sails' }, sail('main', 'GV'), sail('jib', 'Foc'), sail('spi', 'Spi'));
    const heading = row('Cap', value('heading'));
    this.cap = heading.children[0]; // porte aussi la direction en lettres, sur téléphone
    this.root = el('div', { className: 'instruments' }, this.compass.root,
      el('div', {},
        el('dl', { className: 'nums' }, row('Vitesse', value('speed', 'nd')), heading, row('Gîte', value('heel'))),
        el('dl', { className: 'winds' }, wind('apparent', 'Apparent'), wind('real', 'Réel'))),
      el('dl', { className: 'more' }, row('Glissement latéral', value('leeway')), row('Gain au vent', value('vmg')), row('Grand-voile', value('main'))),
      el('dl', { className: 'more fore' }, row('Foc', value('jib')), row('Spi', value('spi'))));
  }

  /** À chaque image. */
  update(sim, dt) {
    this.watch.update(sim, dt);
    this.compass.update(sim.boat);
  }

  /** Les chiffres, au rythme choisi par le panneau. */
  show(sim) {
    const r = this.watch.read(sim);
    const { out } = this;
    for (const key of ['speed', 'main', 'jib', 'spi']) say(out[key], r[key]);
    for (const key of ['main', 'jib', 'spi']) say(out[`${key}.short`], low(r[key]));
    // Foc roulé, le spi a besoin de place ; sinon c'est le foc. La colonne ne dépend de rien d'autre : « Spi » ne bouge pas quand le foc change d'état.
    const name = r.jib === 'Roulé' ? 'instruments furled' : 'instruments';
    if (this.root.className !== name) this.root.className = name;
    if (r.sector !== this.sector) this.cap.setAttribute('data-sector', this.sector = r.sector);
    for (const key of ['heading', 'heel', 'leeway']) say(out[key], `${r[key]}°`);
    say(out.vmg, `${r.vmg} nd`);
    for (const key of ['apparent', 'real']) {
      say(out[`${key}.angle`], `${r[key].angle}°`);
      say(out[`${key}.knots`], `${r[key].knots} nd`);
      say(out[`${key}.side`], r[key].side);
    }
  }
}
