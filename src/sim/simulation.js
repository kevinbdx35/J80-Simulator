// État complet du simulateur. Ne connaît ni Three.js ni le navigateur : il tourne tel quel dans les tests.
import { Helmsman, Maneuver, autoCrew, autoTrim } from './boat/assist.js';
import { Reefing } from './boat/reefing.js';
import { stepBoat } from './boat/boat.js';
import { createBoat, createControls } from './boat/state.js';
import { FixedClock } from './clock.js';
import { Current } from './env/current.js';
import { Waves } from './env/waves.js';
import { Wind } from './env/wind.js';
import { J80 } from '../data/j80.js';
import { DEG } from './util.js';

export class Simulation {
  /** @param conditions {windFrom: degrés, knots, puff} */
  constructor({ windFrom, knots, puff }) {
    this.clock = new FixedClock();
    this.wind = new Wind(windFrom, knots, puff);
    this.waves = new Waves();
    this.waves.configure(this.wind.baseDir, this.wind.strength);
    this.current = new Current();
    this.controls = createControls();
    this.assist = { trim: true, crew: true, hold: true }; // aides, toutes débrayables
    this.env = { wind: {}, current: {}, sea: {} };
    this.reset();
  }

  /** Replace le bateau au bon plein, tribord amures. */
  reset() {
    this.boat = createBoat({ heading: this.wind.baseDir - 55 * DEG, u: 2, crewSide: 0.5 });
    this.course = this.boat.heading;
    Object.assign(this.controls, { mate: 0, halyard: 0, tackHook: 0, reefLine: 0, reefEase: 0, reefHold: 0 });
    this.reefing = new Reefing();
    this.helmsman = new Helmsman();
    this.maneuver = null;
    this.steering = false; // quelqu'un tient la barre
  }

  /** Barre à la main, de -1 à 1 ; null la rend au maintien de cap. */
  steer(helm) {
    this.steering = helm !== null;
    if (this.steering) this.maneuver = null;
    else this.course = this.boat.heading + this.boat.r * 0.6;
    this.controls.helm = helm ?? 0;
  }

  /** Virement ou empannage, selon l'allure. */
  turn() {
    if (!this.maneuver) this.maneuver = new Maneuver(this.boat);
  }

  update(dt) {
    this.clock.advance(dt, (step) => this.step(step));
  }

  step(dt) {
    const { boat: b, controls: c, env } = this;
    this.wind.update(dt);
    this.waves.update(dt);
    this.wind.sample(b.x, b.z, null, env.wind);
    this.current.sample(b.x, b.z, env.current);
    this.waves.feel(b.x, b.z, b.heading, J80.hull.waterline, J80.hull.beam, env.sea);
    if (this.assist.trim) autoTrim(b, c, dt);
    if (this.assist.crew) autoCrew(b, c);
    c.haul = 0;
    if (this.maneuver) {
      this.maneuver.update(b, c, dt);
      if (this.maneuver.done) {
        this.course = b.heading + b.twa - this.maneuver.target;
        this.maneuver = null;
        if (!this.assist.hold) c.helm = 0;
      }
    } else if (this.assist.hold && !this.steering) c.helm = this.helmsman.steer(b, this.course, dt);
    if (this.maneuver || this.steering || !this.assist.hold) this.helmsman.reset();
    this.reefing.update(b, c, dt, this.maneuver !== null);
    stepBoat(b, c, env, dt);
  }
}
