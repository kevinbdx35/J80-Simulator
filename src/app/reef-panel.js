// Panneau du ris.
import { ACTIONS, reefActions, reefStatus, runAction, stopCause } from './reef-status.js';
import { WorkPanel } from './work-panel.js';

export class ReefPanel extends WorkPanel {
  constructor(sim) {
    super(sim, 'Ris', 'R');
    this.from = null; // angle au vent au départ de la manœuvre
    this.cause = null;
    this.follow();
    this.draw();
  }

  read() { return reefActions(this.sim); }

  texts(action) { return ACTIONS[action]; }

  run(action) {
    if (!this.sim.reefing.goal) this.from = this.sim.boat.twa;
    runAction(this.sim, action);
  }

  status() {
    return reefStatus(this.sim, { from: this.from, cause: this.sim.reefing.halt ? this.cause ?? stopCause(this.sim) : null });
  }

  update(dt) {
    // La raison d'un arrêt reste celle du début : l'allure change pendant qu'on vire.
    const cause = stopCause(this.sim);
    const passing = this.cause === 'tack' || this.cause === 'gybe';
    if (!(passing && cause && cause !== 'heel')) this.cause = cause;
    super.update(dt);
  }

  draw() {
    const s = super.draw();
    this.root.classList.toggle('reef-quiet', !s.step && !this.sim.boat.reef.hooked); // l'action principale est alors celle du spi
    this.heading.hidden = !s.step || !!s.stop;
    return s;
  }
}
