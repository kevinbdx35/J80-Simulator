// Panneau du spi, encore provisoire : hisser, interrompre, reprendre, affaler ou annuler, avec un conseil quand la brise le demande.
import { el, say } from './dom.js';
import { LooseButton } from './loose-button.js';
import { SPI_ACTIONS, SpiTips, runSpi, spiActions, spiStatus } from './spi-status.js';
import { WorkPanel } from './work-panel.js';

export class SpiPanel extends WorkPanel {
  constructor(sim) {
    super(sim, 'Spi', 'H');
    this.tips = new SpiTips();
    this.loose = new LooseButton(sim);
    this.tip = el('p', { className: 'spi-tip', role: 'status' });
    this.root.classList.add('spi-panel');
    this.root.querySelector('h2').append(el('small', { textContent: 'provisoire' }));
    const commands = el('div', { className: 'spi-commands' });
    this.actions.replaceWith(this.tip, commands);
    commands.append(this.actions, this.loose.node);
    this.follow();
    this.draw();
  }

  read() { return spiActions(this.sim); }

  texts(action) { return SPI_ACTIONS[action]; }

  run(action) { runSpi(this.sim, action); }

  status() { return spiStatus(this.sim, this.tips.shown); }

  update(dt) {
    this.tips.update(this.sim, dt);
    this.loose.update();
    super.update(dt);
  }

  draw() {
    const s = super.draw();
    this.root.classList.toggle('spi-set', !s.step && this.sim.spiBusy);
    say(this.tip, s.tip);
    this.loose.update();
    return s;
  }
}
