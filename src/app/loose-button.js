// Bouton « Choquer tout » et sa touche : choquer d'un geste, puis reprendre les réglages. Barrer reste au joueur.
import { el, say } from './dom.js';
import { GuardedAction } from './reef-status.js';

const TEXT = { loosen: 'Choquer tout', resume: 'Reprendre les réglages' };

/** Action du moment, ou null. Toujours possible quand le spi est là ; voiles choquées, il faut aussi pouvoir les reprendre sans lui. */
export const looseAction = ({ boat, spiBusy }) => (boat.loose ? 'resume' : spiBusy ? 'loosen' : null);

export class LooseButton {
  constructor(sim) {
    this.sim = sim;
    this.guard = new GuardedAction(); // une seconde sans réponse après chaque changement de sens
    this.verb = el('span');
    this.node = el('button', { type: 'button', className: 'loose', hidden: true }, this.verb, el('kbd', { textContent: 'C', ariaHidden: 'true' }));
    this.node.setAttribute('aria-keyshortcuts', 'C');
    // Le clic part au relâchement : il ne vaut que pour l'action visée à l'appui.
    const aim = () => { this.update(); this.aimed = this.guard.action; };
    this.node.addEventListener('pointerdown', aim);
    this.node.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.repeat) e.preventDefault();
      else aim();
    });
    this.node.addEventListener('click', () => {
      const { aimed } = this;
      this.aimed = undefined;
      this.press(aimed);
    });
  }

  press(aimed) {
    this.update();
    const { action } = this.guard;
    if (!this.guard.ready(performance.now()) || (aimed !== undefined && aimed !== action)) return;
    this.sim.loosen(action === 'loosen');
    this.update();
  }

  update(now = performance.now()) {
    const action = looseAction(this.sim);
    if (action && !this.guard.action) this.guard.action = undefined; // il vient d'apparaître : prêt tout de suite
    this.guard.follow(action, now);
    this.node.hidden = !action;
    if (!action) return;
    say(this.verb, TEXT[action]);
    this.node.classList.toggle('resume', action === 'resume');
    this.node.classList.toggle('waiting', !this.guard.ready(now));
  }
}
