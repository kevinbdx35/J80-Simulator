// Bouton de virement et d'empannage, et sa touche V. Pendant un empannage sous spi, V passe au panneau du spi, qui l'interrompt ou l'annule.
import { shifting } from '../sim/boat/spi-gybe.js';
import { el, say } from './dom.js';
import { GuardedAction } from './reef-status.js';

const TEXT = { tack: 'Virer', gybe: 'Empanner', 'spi-gybe': 'Empanner', abort: 'Annuler' };

/** Action du moment, ou null quand virer ou empanner est refusé. */
export function turnAction(sim) {
  if (sim.gybe) return null;
  if (sim.maneuver?.phase === 'gather') return 'abort';
  if (sim.spiBlocks) return sim.canGybeSpi && !shifting(sim.boat) ? 'spi-gybe' : null;
  return Math.abs(sim.boat.twa) < Math.PI / 2 ? 'tack' : 'gybe';
}

export class TurnButton {
  constructor(sim) {
    this.sim = sim;
    this.guard = new GuardedAction(); // une seconde sans réponse après chaque changement de sens
    this.node = el('button', { type: 'button' });
    this.node.setAttribute('aria-keyshortcuts', 'V');
    // Le clic part au relâchement : il ne vaut que pour l'action visée à l'appui.
    const aim = () => { this.follow(); this.aimed = this.guard.action; };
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

  follow(now = performance.now()) { this.guard.follow(turnAction(this.sim), now); }

  press(aimed) {
    const now = performance.now();
    this.follow(now);
    const { action } = this.guard;
    if (!this.guard.ready(now) || (aimed !== undefined && aimed !== action)) return;
    this.sim.turn();
    this.update();
  }

  update() {
    const now = performance.now();
    this.follow(now);
    const { action } = this.guard;
    const text = TEXT[action ?? (Math.abs(this.sim.boat.twa) < Math.PI / 2 ? 'tack' : 'gybe')];
    const name = action === 'abort' ? 'Annuler le virement' : text;
    say(this.node, text);
    if (this.node.ariaLabel !== name) this.node.ariaLabel = name;
    if (this.node.disabled !== !action) this.node.disabled = !action;
  }
}
