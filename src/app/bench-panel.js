// Panneau d'essai provisoire : barre, réglages et mesures brutes. L'interface définitive viendra à l'étape 6, après audit.
import { version } from '../../package.json';
import { DEG, KNOT, clamp, damp } from '../sim/util.js';

const TRIM = [
  ['mainSheet', 'Écoute de grand-voile', 0], ['traveller', 'Chariot de grand-voile', -1], ['vang', 'Hale-bas', 0], ['cunningham', 'Cunningham', 0],
  ['outhaul', 'Bordure', 0], ['backstay', 'Pataras', 0], ['jibSheet', 'Écoute de foc', 0], ['jibCar', 'Chariots de foc', 0], ['crew', 'Équipage au rappel', -1],
];
const REEF_STEPS = {
  ease: 'écoute et hale-bas choqués', walk: 'équipier vers le mât', lower: 'drisse mollie', hook: "crochage de l'amure", tighten: 'drisse étarquée',
  pull: 'bosse reprise', release: 'bosse larguée', unhook: "décrochage de l'amure", hoist: 'grand-voile hissée', return: 'retour au rappel', paused: 'interrompu',
};
const KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

export class BenchPanel {
  constructor(sim) {
    this.sim = sim;
    this.held = new Map(); // commandes de barre maintenues
    this.wait = 0;
    this.leeway = 0;
    this.values = {};
    const read = el('dl', { className: 'readout' });
    for (const [key, label] of [['speed', 'Vitesse'], ['heel', 'Gîte'], ['twa', 'Vent réel'], ['awa', 'Vent apparent'], ['leeway', 'Glissement latéral'], ['vmg', 'Gain au vent'], ['main', 'Grand-voile'], ['jib', 'Foc']]) {
      this.values[key] = el('dd', { textContent: '0' });
      read.append(el('div', {}, el('dt', { textContent: label }), this.values[key]));
    }
    this.sliders = {};
    const box = el('div', { className: 'sliders' });
    for (const [key, label, min] of TRIM) {
      const input = el('input', { type: 'range', min, max: 1, step: 0.01 });
      // Toucher un réglage le reprend à l'aide automatique.
      input.addEventListener('input', () => {
        this.toggle(key === 'crew' ? 'crew' : 'trim', false);
        sim.controls[key] = +input.value;
      });
      this.sliders[key] = input;
      box.append(el('label', {}, el('span', { textContent: label }), input));
    }
    this.windOut = el('span');
    const wind = el('input', { type: 'range', min: 4, max: 25, step: 1, value: Math.round(sim.wind.baseSpeed / KNOT) });
    const setWind = () => { this.windOut.textContent = `Vent moyen : ${wind.value} nœuds`; };
    wind.addEventListener('input', () => {
      sim.wind.shift(sim.wind.baseDir / DEG, +wind.value, sim.wind.puff);
      setWind();
    });
    setWind();
    box.append(el('label', {}, this.windOut, wind));

    this.checks = {};
    const checks = el('div', { className: 'checks' });
    for (const [key, label] of [['trim', 'Réglage automatique'], ['crew', 'Équipage automatique'], ['hold', 'Maintien du cap']]) {
      const input = el('input', { type: 'checkbox', checked: sim.assist[key] });
      input.addEventListener('change', () => this.toggle(key, input.checked));
      this.checks[key] = input;
      checks.append(el('label', {}, input, el('span', { textContent: label })));
    }

    const button = (text, action, name = text) => {
      const b = el('button', { type: 'button', textContent: text, ariaLabel: name });
      b.addEventListener('click', action);
      return b;
    };
    this.turnButton = button('Virer', () => sim.turn());
    const helm = (text, name, side) => {
      const b = el('button', { type: 'button', textContent: text, ariaLabel: name });
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); this.hold(name, side); });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => this.release(name));
      return b;
    };
    const bar = el('div', { className: 'helm' }, helm('◀ Bâbord', 'Tourner à bâbord', -1), this.turnButton, button('Repartir', () => sim.reset()), helm('Tribord ▶', 'Tourner à tribord', 1));
    // Commande d'essai du ris. Le vrai bouton et la touche R viendront avec l'interface du ris.
    this.reefState = el('p', { role: 'status' });
    this.reefMain = button('Prendre le ris', () => {
      const { reefing, boat } = sim;
      if (!reefing.goal) reefing.start(boat.reef.hooked ? 'shake' : 'take');
      else if (reefing.paused) reefing.resume();
      else reefing.pause();
    });
    this.reefCancel = button('Annuler', () => sim.reefing.cancel(), 'Annuler la manœuvre de ris');
    const reef = el('div', { className: 'reef-test' }, this.reefState, this.reefMain, this.reefCancel);
    const more = el('details', { open: window.innerWidth > 700 }, el('summary', { textContent: 'Réglages' }), checks, reef, box, el('p', { className: 'version', textContent: `Version ${version}` }));
    this.root = el('section', { className: 'bench', ariaLabel: "Banc d'essai" }, read, more, bar);
    document.body.append(this.root);

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input')) return;
      if (KEYS[e.code]) { e.preventDefault(); this.hold(e.code, KEYS[e.code]); }
      else if (e.code === 'KeyV' && !e.repeat) sim.turn();
    });
    window.addEventListener('keyup', (e) => this.release(e.code));
    window.addEventListener('blur', () => { for (const k of [...this.held.keys()]) this.release(k); });
  }

  toggle(key, on) {
    this.sim.assist[key] = on;
    this.checks[key].checked = on;
    if (key === 'hold') this.sim.steer(null);
  }

  hold(key, side) {
    this.held.set(key, side);
  }

  release(key) {
    if (this.held.delete(key) && !this.held.size) this.sim.steer(null);
  }

  update(dt) {
    const { sim } = this;
    const b = sim.boat;
    if (this.held.size) {
      const side = [...this.held.values()].at(-1);
      const now = sim.steering ? sim.controls.helm : 0;
      sim.steer(clamp(now * side < 0 ? 0 : now + side * dt * 1.4, -1, 1)); // la barre s'enfonce tant qu'on appuie
    }
    this.leeway = damp(this.leeway, b.leeway, 1, dt); // les vagues la font osciller
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.15;
    const set = (k, text) => { if (this.values[k].textContent !== text) this.values[k].textContent = text; };
    const deg = (a) => `${Math.round(Math.abs(a) / DEG)}°`;
    const state = (s) => (s.luff > 0.3 ? 'faseye' : s.stall > 0.4 ? 'décroche' : 'porte');
    set('speed', `${(b.u / KNOT).toFixed(1)} nd`);
    set('heel', deg(b.heel));
    set('twa', `${(b.tws / KNOT).toFixed(0)} nd, ${deg(b.twa)}`);
    set('awa', `${(b.aws / KNOT).toFixed(0)} nd, ${deg(b.awa)}`);
    set('leeway', deg(this.leeway));
    set('vmg', `${((b.u * Math.cos(b.twa) + b.v * Math.sin(b.twa)) / KNOT).toFixed(1)} nd`);
    set('main', state(b.main));
    set('jib', b.jib.load < 0.2 ? 'déventé' : state(b.jib));
    const { goal, paused, step, halt } = sim.reefing;
    const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };
    say(this.reefState, `Ris (essai) : ${!goal ? (b.reef.hooked ? 'pris' : 'largué') : halt === 'heel' ? "gîte excessive, l'équipier se tient" : halt === 'boom' ? "la bôme passe, l'équipier se tient" : REEF_STEPS[step] ?? ''}`);
    say(this.reefMain, goal ? (paused ? 'Reprendre' : 'Interrompre') : b.reef.hooked ? 'Larguer le ris' : 'Prendre le ris');
    this.reefCancel.disabled = !goal;
    this.turnButton.textContent = Math.abs(b.twa) < Math.PI / 2 ? 'Virer' : 'Empanner';
    for (const [k, input] of Object.entries(this.sliders)) if (document.activeElement !== input || sim.assist[k === 'crew' ? 'crew' : 'trim']) input.value = sim.controls[k];
  }
}
