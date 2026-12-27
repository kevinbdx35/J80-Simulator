// Panneau d'une manœuvre d'équipage (ris, spi) : état, geste en cours, raison d'un arrêt, et deux boutons qui changent de sens. Tout est relu dans l'état réel.
import { el, say } from './dom.js';
import { GuardedAction, announcement } from './reef-status.js';

export class WorkPanel {
  /** @param label titre ; @param key lettre de la touche */
  constructor(sim, label, key) {
    this.sim = sim;
    this.wait = 0;
    this.name = el('span', { className: 'reef-name' });
    this.spoken = el('p', { className: 'unseen', role: 'status' });
    this.title = el('span');
    this.place = el('span', { className: 'reef-place' });
    this.stopTitle = el('strong');
    this.stopText = el('p', { className: 'reef-why' });
    this.stopTodo = el('span');
    this.stopAdvice = el('p', {}, el('b', { textContent: 'À faire : ' }), this.stopTodo);
    this.stop = el('div', { className: 'reef-stop' }, this.stopTitle, this.stopText, this.stopAdvice);
    this.bar = el('progress');
    this.barLabel = el('span');
    this.barText = el('span');
    this.steps = el('ol');
    this.info = el('p', { className: 'reef-info' });
    this.heading = el('p', { className: 'reef-title' }, this.title, this.place);
    this.measure = el('div', {}, this.bar, el('p', { className: 'reef-measure' }, this.barLabel, this.barText));
    this.letter = key;
    this.main = this.button('main', 'reef-main');
    this.cancel = this.button('cancel', '');
    this.actions = el('div', { className: 'reef-actions' }, this.main.node, this.cancel.node);
    this.root = el('section', { className: 'reef box', ariaLabel: label },
      el('header', {}, el('h2', { textContent: label }), this.name),
      el('div', { className: 'reef-body' }, this.heading, this.stop, this.measure, this.steps, this.info),
      this.actions, this.spoken);
  }

  // À fournir : read() → {main, cancel} ; texts(action) → [verbe, suite, touche si ce n'est pas celle du panneau] ; run(action) ; status().

  button(slot, className) {
    const b = { slot, key: el('kbd', { ariaHidden: 'true' }), guard: new GuardedAction(), aimed: undefined, verb: el('span'), result: el('span', { className: 'reef-result' }) };
    b.node = el('button', { type: 'button', className }, el('span', {}, b.verb, b.key), b.result);
    // Le clic part au relâchement : il ne vaut que pour l'action visée à l'appui.
    b.node.addEventListener('pointerdown', () => { this.follow(); b.aimed = b.guard.action; });
    b.node.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.repeat) e.preventDefault();
      else { this.follow(); b.aimed = b.guard.action; }
    });
    b.node.addEventListener('click', () => {
      const aimed = b.aimed;
      b.aimed = undefined;
      this.press(slot, aimed);
    });
    return b;
  }

  /** Suit le sens des boutons ; à appeler avant toute décision et à chaque image. */
  follow(now = performance.now()) {
    const actions = this.read();
    this.main.guard.follow(actions.main, now);
    this.cancel.guard.follow(actions.cancel, now);
  }

  /** @param aimed action visée au début de l'appui, si l'appui a duré */
  press(slot, aimed) {
    const now = performance.now();
    this.follow(now);
    const { guard } = this[slot];
    if (!guard.ready(now) || (aimed !== undefined && aimed !== guard.action)) return;
    this.run(guard.action);
    this.follow(now);
    this.draw();
  }

  update(dt) {
    this.follow();
    this.wait -= dt;
    if (this.wait <= 0) this.draw();
  }

  /** @returns l'état affiché */
  draw() {
    this.wait = 0.15;
    const s = this.status();
    this.root.classList.toggle('reef-rest', !s.step);
    say(this.name, s.name);
    say(this.spoken, announcement(s));
    this.root.classList.toggle('reef-stopped', !!s.stop);
    this.heading.hidden = !s.step;
    if (s.step) { say(this.title, s.title); say(this.place, s.place); }
    this.stop.hidden = !s.stop;
    if (s.stop) {
      say(this.stopTitle, s.stop.title);
      say(this.stopText, s.stop.text);
      this.stopAdvice.hidden = !s.stop.todo;
      say(this.stopTodo, s.stop.todo ?? '');
    }
    this.measure.hidden = !s.measure;
    if (s.measure) {
      this.bar.max = s.measure.max;
      this.bar.value = s.measure.value;
      this.bar.ariaLabel = s.measure.label;
      say(this.barLabel, s.measure.label);
      say(this.barText, s.measure.text);
    }
    this.steps.hidden = !s.steps.length;
    if (this.steps.children.length !== s.steps.length) this.steps.replaceChildren(...s.steps.map(() => el('li', {}, el('span'), el('span'))));
    s.steps.forEach((step, i) => {
      const li = this.steps.children[i];
      say(li.children[0], step.label);
      say(li.children[1], step.state);
      if (step.current) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    say(this.info, s.info);
    this.main.node.disabled = !!s.blocked;
    const now = performance.now();
    for (const b of [this.main, this.cancel]) {
      const { action } = b.guard;
      if (!action) {
        if (document.activeElement === b.node) this.main.node.focus(); // le bouton disparaît : le clavier reste dans le panneau
        b.node.hidden = true;
        continue;
      }
      b.node.hidden = false;
      const [verb, result = '', letter = this.letter] = this.texts(action);
      say(b.verb, verb);
      say(b.result, result);
      say(b.key, b === this.cancel ? `Maj + ${letter}` : letter);
      b.node.setAttribute('aria-keyshortcuts', b === this.cancel ? `Shift+${letter}` : letter);
      const name = `${verb}${b === this.cancel ? ' et' : ''} ${result}`.trim();
      if (b.node.ariaLabel !== name) b.node.ariaLabel = name;
      b.node.classList.toggle('waiting', !b.guard.ready(now));
    }
    return s;
  }
}
