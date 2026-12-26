// Panneau d'essai provisoire : barre, réglages et mesures brutes. L'interface définitive viendra à l'étape 6, après audit.
import { version } from '../../package.json';
import { DEG, KNOT, clamp, damp } from '../sim/util.js';
import { el, say } from './dom.js';
import { LooseButton } from './loose-button.js';
import { listenKeys } from './keyboard.js';
import { ReefPanel } from './reef-panel.js';
import { cappedTrim, idleTrims, percent } from './reef-status.js';
import { sheetToSlider, sliderToSheet, spiBlock, spiState, spritReminder, spritState } from './spi-status.js';
import { SailWatch, realTrim } from './trim-status.js';

const TRIM = [
  ['mainSheet', 'Écoute de grand-voile', 0], ['traveller', 'Chariot de grand-voile', -1], ['vang', 'Hale-bas', 0], ['cunningham', 'Cunningham', 0],
  ['outhaul', 'Bordure', 0], ['backstay', 'Pataras', 0], ['jibSheet', 'Écoute de foc', 0], ['jibCar', 'Chariots de foc', 0], ['crew', 'Équipage au rappel', -1],
];
const IDLE = {
  outhaul: 'Sans effet : la voile ne tire plus sur la bordure.',
  cunningham: 'Sans effet : la commande de cunningham n’agit plus sur le guindant.',
};
const NOTICES = {
  back: 'Viré sans le vouloir : choquez toutes les voiles (C), puis abattez', steady: 'Bon bord : redressez la barre et laissez le bateau prendre de la vitesse', trim: 'Reprenez les réglages', gather: 'Prise de vitesse avant de virer', missed: 'Virement manqué : abattez pour reprendre de la vitesse',
};
const CAPPED = { mainSheet: 'Choquée', vang: 'Choqué', jibSheet: 'Choquée' };

export class BenchPanel {
  constructor(sim) {
    this.sim = sim;
    this.held = new Map(); // commandes de barre maintenues
    this.wait = 0;
    this.leeway = 0;
    this.values = {};
    this.sails = { main: new SailWatch(), jib: new SailWatch() };
    const read = el('dl', { className: 'readout' });
    for (const [key, label] of [['speed', 'Vitesse'], ['heel', 'Gîte'], ['twa', 'Vent réel'], ['awa', 'Vent apparent'], ['leeway', 'Glissement latéral'], ['vmg', 'Gain au vent'], ['main', 'Grand-voile'], ['jib', 'Foc']]) {
      this.values[key] = el('dd', { textContent: '0' });
      read.append(el('div', {}, el('dt', { textContent: label }), this.values[key]));
    }
    this.sliders = {};
    this.marks = {}; // position réelle, sous chaque curseur
    this.notes = {};
    const box = el('div', { className: 'sliders' }, el('p', { className: 'legend' },
      el('span', { className: 'key-asked' }), 'demandé', el('span', { className: 'key-real' }), 'position réelle'));
    for (const [key, label, min] of TRIM) {
      const input = el('input', { type: 'range', min, max: 1, step: 0.01 });
      // Toucher un réglage le reprend à l'aide automatique.
      input.addEventListener('input', () => {
        this.toggle(key === 'crew' ? 'crew' : 'trim', false);
        sim.controls[key] = +input.value;
      });
      this.sliders[key] = input;
      const mark = el('i');
      this.marks[key] = { mark, min, at: null };
      const row = el('label', {}, el('span', { textContent: label }), el('span', { className: 'track' }, input, el('span', { className: 'real', ariaHidden: 'true' }, mark)));
      box.append(row);
      if (key in IDLE || key in CAPPED) {
        const note = el('p', { className: 'note', id: `note-${key}`, hidden: true });
        input.setAttribute('aria-describedby', note.id);
        this.notes[key] = { note, row };
        box.append(note);
      }
    }
    this.windOut = el('span');
    const wind = el('input', { type: 'range', min: 4, max: 25, step: 1, value: Math.round(sim.wind.baseSpeed / KNOT) });
    this.showWind = () => {
      const now = Math.round(sim.wind.baseSpeed / KNOT);
      say(this.windOut, `Vent moyen : ${sim.wind.target && now !== +wind.value ? `${now} → ` : ''}${wind.value} nœuds`);
    };
    wind.addEventListener('input', () => {
      sim.wind.shift(sim.wind.baseDir / DEG, +wind.value, sim.wind.puff);
      this.showWind();
    });
    this.showWind();
    box.append(el('label', {}, this.windOut, wind));

    this.checks = {};
    const checks = el('div', { className: 'checks' });
    for (const [key, label] of [['trim', 'Réglage automatique'], ['crew', 'Équipage automatique'], ['hold', 'Maintien du cap']]) {
      const input = el('input', { type: 'checkbox', checked: sim.assist[key] });
      input.addEventListener('change', () => this.toggle(key, input.checked));
      this.checks[key] = input;
      checks.append(el('label', {}, input, el('span', { textContent: label })));
    }

    this.spiCheck = el('input', { type: 'checkbox' });
    this.spiCheck.addEventListener('change', () => sim.askSpi(this.spiCheck.checked));
    this.spiNote = el('p', { className: 'note', id: 'note-spi', hidden: true });
    this.spiCheck.setAttribute('aria-describedby', 'note-spi');
    checks.append(el('label', {}, this.spiCheck, el('span', { textContent: 'Spi, essai provisoire' })), this.spiNote);
    this.spritCheck = el('input', { type: 'checkbox' });
    this.spritCheck.addEventListener('change', () => sim.askSprit(this.spritCheck.checked));
    this.spritText = el('span', { className: 'aside' });
    checks.append(el('label', {}, this.spritCheck, el('span', { textContent: 'Sortir le bout-dehors' }), this.spritText));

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
    const more = el('details', { open: window.innerWidth > 700 }, el('summary', { textContent: 'Réglages' }), checks, box, el('p', { className: 'version', textContent: `Version ${version}` }));
    // Toujours présent, vide au repos : un lecteur d'écran n'annonce que les changements d'une zone déjà connue.
    this.notice = el('p', { className: 'notice', role: 'status' });
    this.root = el('section', { className: 'bench box', ariaLabel: "Banc d'essai" }, read, more, this.spiBox(button), this.notice, this.spiBar, bar);
    this.reef = new ReefPanel(sim);
    this.deck = el('main', { className: 'deck' }, this.root, this.reef.root);
    document.body.append(this.deck);
    // Sur téléphone, les panneaux couvrent le bas de la vue : `top` dit où commence la partie cachée.
    this.top = null;
    const narrow = this.narrow = window.matchMedia('(max-width: 700px)');
    const measure = () => { this.top = narrow.matches ? this.reef.root.getBoundingClientRect().top : null; };
    const watch = new ResizeObserver(measure);
    for (const e of [this.deck, this.root, this.reef.root]) watch.observe(e);

    listenKeys({
      helm: (code, side) => this.hold(code, side), release: (code) => this.release(code),
      releaseAll: () => { for (const k of [...this.held.keys()]) this.release(k); },
      turn: () => sim.turn(), loose: () => this.loose.press(), reef: (slot) => this.reef.press(slot),
    });
  }

  /** Commandes du spi d'essai, visibles seulement quand il est là. */
  spiBox(button) {
    const { sim } = this;
    const input = el('input', { type: 'range', min: 0, max: 1, step: 0.01 });
    input.addEventListener('input', () => {
      if (!sim.boat.spi) return;
      sim.assist.spi = this.spiAuto.checked = false; // toucher l'écoute la reprend à l'équipier
      sim.boat.spi.order = sliderToSheet(+input.value);
    });
    this.spiAuto = el('input', { type: 'checkbox', checked: true });
    this.spiAuto.addEventListener('change', () => { sim.assist.spi = this.spiAuto.checked; });
    this.spiInput = input;
    this.spiMark = el('i');
    this.spiState = el('span', { className: 'spi-state' });
    this.spi = el('div', { className: 'spi sliders', role: 'group', ariaLabel: 'Spi, essai provisoire', hidden: true },
      el('div', { className: 'spi-head' }, el('p', { className: 'spi-title', textContent: 'Spi, essai provisoire' }), this.spiState),
      this.sheetRow = el('label', {}, el('span', { textContent: 'Écoute de spi' }), el('span', { className: 'track' }, input, el('span', { className: 'real', ariaHidden: 'true' }, this.spiMark))),
      this.autoRow = el('label', { className: 'spi-auto' }, this.spiAuto, el('span', { textContent: 'Écoute automatique' })),
      this.sprit = el('div', { className: 'sprit' }, this.spritLine = el('span'), this.spritBar = el('progress', { max: 1, ariaLabel: 'Bout-dehors sorti' })),
      this.spritNote = el('p', { className: 'note reminder', role: 'status' }),
      this.turnNote = el('p', { className: 'note', textContent: 'Pour virer ou empanner, retirez d’abord le spi.' }));
    // Hors du groupe : voiles choquées, « Reprendre les réglages » doit rester là même quand le spi est retiré.
    this.loose = new LooseButton(sim);
    this.spiRemove = button('Retirer', () => (sim.spiBusy ? sim.askSpi(false) : sim.askSprit(false)));
    this.spiBar = el('div', { className: 'spi-bar', hidden: true }, this.spiRemove, this.loose.node);
    return this.spi;
  }

  showSpi() {
    const { sim } = this;
    const { spi } = sim.boat;
    const { spiBusy } = sim;
    const block = spiBlock(sim);
    this.spiCheck.checked = sim.spiWanted;
    this.spiCheck.disabled = !!block;
    this.spiNote.hidden = !block;
    say(this.spiNote, block);
    this.spritCheck.checked = spiBusy || sim.controls.sprit === 1;
    this.spritCheck.disabled = spiBusy;
    const sprit = spritState(sim.boat);
    const out = sim.boat.sprit > 0 || sim.controls.sprit === 1;
    say(this.spritText, sprit.text);
    if (this.turnButton.disabled !== sim.spiBlocks) this.turnButton.disabled = sim.spiBlocks;
    this.spi.hidden = !spiBusy && !out;
    this.sheetRow.hidden = this.autoRow.hidden = this.turnNote.hidden = !spi;
    say(this.spritLine, `Bout-dehors ${sprit.text}`);
    this.spritBar.hidden = sprit.part === 0 || sprit.part === 1;
    this.spritBar.value = sprit.part;
    say(this.spritNote, spritReminder(sim));
    this.spiRemove.hidden = !sim.spiWanted && sim.controls.sprit === 0; // déjà demandé : plus rien à retirer
    const verb = spiBusy ? 'Retirer' : 'Rentrer';
    say(this.spiRemove, verb);
    this.spiRemove.ariaLabel = spiBusy ? 'Retirer le spi' : 'Rentrer le bout-dehors';
    this.loose.update();
    this.spiBar.hidden = this.loose.node.hidden && this.spiRemove.hidden;
    if (!spi) say(this.spiState, spiBusy ? 'Attend le bout-dehors' : '');
    if (!spi) return;
    say(this.spiState, spiState(sim.boat));
    this.spiAuto.checked = sim.assist.spi;
    if (document.activeElement !== this.spiInput || sim.assist.spi) this.spiInput.value = sheetToSlider(spi.order);
    this.spiMark.style.transform = `translateX(${(sheetToSlider(spi.sheet) * 100).toFixed(1)}%)`;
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
    this.reef.update(dt);
    this.showSpi();
    const text = NOTICES[sim.notice] ?? '';
    say(this.notice, this.narrow.matches ? text.replace(' (C)', '') : text); // pas de clavier sur téléphone
    const gathering = sim.notice === 'gather';
    say(this.turnButton, gathering ? 'Annuler' : Math.abs(b.twa) < Math.PI / 2 ? 'Virer' : 'Empanner');
    const name = gathering ? 'Annuler le virement' : this.turnButton.textContent;
    if (this.turnButton.ariaLabel !== name) this.turnButton.ariaLabel = name;
    this.leeway = damp(this.leeway, b.leeway, 1, dt); // les vagues la font osciller
    this.showReal();
    const main = this.sails.main.update(b.main, dt);
    const jib = this.sails.jib.update(b.jib, dt);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.15;
    this.showWind();
    const set = (k, text) => { if (this.values[k].textContent !== text) this.values[k].textContent = text; };
    const deg = (a) => `${Math.round(Math.abs(a) / DEG)}°`;
    set('speed', `${(b.u / KNOT).toFixed(1)} nd`);
    set('heel', deg(b.heel));
    set('twa', `${(b.tws / KNOT).toFixed(0)} nd, ${deg(b.twa)}`);
    set('awa', `${(b.aws / KNOT).toFixed(0)} nd, ${deg(b.awa)}`);
    set('leeway', deg(this.leeway));
    set('vmg', `${((b.u * Math.cos(b.twa) + b.v * Math.sin(b.twa)) / KNOT).toFixed(1)} nd`);
    set('main', main);
    set('jib', b.spi?.on === 1 ? 'Roulé' : b.jib.load < 0.2 ? 'Voile déventée' : jib);
    for (const [k, input] of Object.entries(this.sliders)) if (document.activeElement !== input || sim.assist[k === 'crew' ? 'crew' : 'trim']) input.value = sim.controls[k];
    this.explainTrims();
  }

  /** Place chaque repère là où le réglage est vraiment, à chaque image : pendant une manœuvre, il suit le mouvement. */
  showReal() {
    for (const [key, m] of Object.entries(this.marks)) {
      const real = realTrim(this.sim.boat, key);
      const at = real === null ? null : (((real - m.min) / (1 - m.min)) * 100).toFixed(1);
      if (at === m.at) continue;
      m.at = at;
      m.mark.hidden = at === null;
      if (at !== null) m.mark.style.transform = `translateX(${at}%)`;
    }
  }

  /** Dit au joueur ce que la manœuvre plafonne et ce que le ris rend inutile. La valeur demandée n'est jamais modifiée. */
  explainTrims() {
    const { boat, controls } = this.sim;
    const idle = idleTrims(boat.reef);
    for (const [key, { note, row }] of Object.entries(this.notes)) {
      const input = this.sliders[key];
      let text = '';
      if (key in IDLE) {
        if (idle) text = IDLE[key];
        if (input.disabled !== idle) {
          if (idle && document.activeElement === input) input.blur(); // un curseur désactivé retiendrait le clavier
          input.disabled = idle;
          row.classList.toggle('idle', idle);
        }
      } else {
        const cap = cappedTrim(boat, controls, key);
        if (cap?.all) text = `${CAPPED[key]} par « Choquer tout ». Demandé : ${percent(cap.asked)}, rendu à la reprise.`;
        else if (cap) text = `${CAPPED[key]} pour le ris, à ${percent(cap.real)}. Demandé : ${percent(cap.asked)}, rendu à la fin.`;
      }
      if (note.textContent !== text) note.textContent = text;
      note.hidden = !text;
    }
  }
}
