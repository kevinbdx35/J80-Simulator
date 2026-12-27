// Panneau du spi, encore provisoire : hisser, interrompre, reprendre, affaler ou annuler, avec un conseil quand la brise le demande.
import { el, say } from './dom.js';
import { GYBE_ACTIONS, GybeWatch, gybeActions, gybeStatus, runGybe } from './gybe-status.js';
import { LooseButton } from './loose-button.js';
import { SPI_ACTIONS, SpiTips, TightWatch, runSpi, spiActions, spiStatus } from './spi-status.js';
import { WorkPanel } from './work-panel.js';

export class SpiPanel extends WorkPanel {
  constructor(sim) {
    super(sim, 'Spi', 'H');
    this.tips = new SpiTips();
    this.watch = new GybeWatch();
    this.tight = new TightWatch();
    this.pressed = 0; // spi appuyé sur la grand-voile dessinée, donné par app.js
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

  read() { return gybeActions(this.sim) ?? spiActions(this.sim); }

  texts(action) { return SPI_ACTIONS[action] ?? GYBE_ACTIONS[action]; }

  run(action) { (action in GYBE_ACTIONS ? runGybe : runSpi)(this.sim, action); }

  status() { return gybeStatus(this.sim, this.watch) ?? spiStatus(this.sim, { shown: this.tips.shown, advice: this.tips.advice, tight: this.tight.on }); }

  update(dt) {
    this.tips.update(this.sim, dt);
    this.watch.update(this.sim, dt);
    const { boat, spiWork, gybe } = this.sim;
    this.tight.update(this.pressed, !!boat.spi && !spiWork.goal && !gybe && !boat.loose && boat.side === boat.spi.set, dt);
    this.loose.update();
    super.update(dt);
  }

  draw() {
    const s = super.draw();
    this.root.classList.toggle('spi-set', !s.step && this.sim.spiBusy);
    this.root.classList.toggle('two', !!s.step && !this.cancel.guard.action); // sur téléphone, deux boutons au lieu de trois
    this.stopped = !!s.stop;
    say(this.tip, s.tip);
    this.loose.update();
    return s;
  }
}
