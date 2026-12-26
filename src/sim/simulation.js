// État complet du simulateur. Ne connaît ni Three.js ni le navigateur : il tourne tel quel dans les tests.
import { FixedClock } from './clock.js';
import { Waves } from './env/waves.js';
import { Wind } from './env/wind.js';

export class Simulation {
  /** @param conditions {windFrom: degrés, knots, puff} */
  constructor({ windFrom, knots, puff }) {
    this.clock = new FixedClock();
    this.wind = new Wind(windFrom, knots, puff);
    this.waves = new Waves();
    this.waves.configure(this.wind.baseDir, this.wind.strength);
  }

  update(dt) {
    this.clock.advance(dt, (step) => this.step(step));
  }

  step(dt) {
    this.wind.update(dt);
    this.waves.update(dt);
  }
}
