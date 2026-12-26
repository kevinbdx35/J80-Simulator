// État complet du simulateur. Ne connaît ni Three.js ni le navigateur : il tourne tel quel dans les tests.
import { Helmsman, Maneuver, Refusal, recovered } from './boat/assist.js';
import { Crew } from './boat/crew.js';
import { Reefing } from './boat/reefing.js';
import { SpiCrew } from './boat/spi-crew.js';
import { SpiRecovery } from './boat/spi-recovery.js';
import { createSpi } from './boat/spinnaker.js';
import { stepBoat } from './boat/boat.js';
import { createBoat, createControls } from './boat/state.js';
import { FixedClock } from './clock.js';
import { Current } from './env/current.js';
import { Waves } from './env/waves.js';
import { Wind } from './env/wind.js';
import { J80 } from '../data/j80.js';
import { DEG, damp, wrap } from './util.js';

const K = J80.tack;

export class Simulation {
  /** @param conditions {windFrom: degrés, knots, puff}, `level` : réglages de l'équipage ; null, équipage parfait pour les essais */
  constructor({ windFrom, knots, puff, level = J80.regate }) {
    this.level = level;
    this.clock = new FixedClock();
    this.wind = new Wind(windFrom, knots, puff);
    this.waves = new Waves();
    this.current = new Current();
    this.controls = createControls();
    this.assist = { trim: true, crew: true, hold: true, spi: true }; // aides, toutes débrayables
    this.env = { wind: {}, current: {}, sea: {} };
    this.reset();
  }

  /** Replace le bateau au bon plein, tribord amures. */
  reset() {
    this.wind.settle();
    this.waves.configure(this.wind.baseDir, this.wind.seaStrength);
    this.seaWind = this.wind.baseSpeed; // vent moyen qui a levé la mer du moment
    this.recovery = null; // retour après un virement subi sous spi, pour les messages
    this.boat = createBoat({ heading: this.wind.baseDir - 55 * DEG, u: 2, crewSide: 0.5 });
    this.course = this.boat.heading;
    Object.assign(this.controls, { mate: 0, halyard: 0, tackHook: 0, reefLine: 0, reefEase: 0, reefHold: 0, sprit: 0 });
    this.reefing = new Reefing(() => !this.spiBusy);
    this.spiWanted = false; // spi demandé par le joueur
    this.spritIdle = 0; // secondes, bout-dehors sorti sans spi
    this.helmsman = new Helmsman(this.level);
    this.crew = new Crew(this.level);
    this.spiCrew = null;
    this.boat.twa = 55 * DEG;
    if (this.assist.trim) this.crew.prepare(this.boat, this.controls, this.wind.baseSpeed);
    this.maneuver = null;
    this.steering = false; // quelqu'un tient la barre
    this.refusal = null; // virement tenté à la main, en cours
    this.steadyWind = this.wind.baseSpeed; // vent moyen ressenti, sans les risées
    this.missed = 0; // secondes depuis un virement manqué, 0 sinon
    this.stuck = 0; // secondes barre à fond sans pouvoir repasser le vent
  }

  /** Spi d'essai : demande de l'établir ou de le retirer, foc roulé et déroulé en même temps. Ni hissage ni affalage. */
  askSpi(want) {
    if (want && this.reefBusy) return;
    this.spiWanted = want;
    this.controls.sprit = want ? 1 : 0; // il sort d'abord, et rentre après
    if (this.boat.spi) this.boat.spi.want = want ? 1 : 0;
    else this.setWhenReady();
  }

  /** Le spi demandé n'arrive qu'une fois le bout-dehors sorti, et jamais au milieu d'une manœuvre commandée. */
  setWhenReady() {
    const { boat: b } = this;
    if (!this.spiWanted || b.spi || b.sprit < 1 || this.maneuver) return;
    this.setSpi(Math.abs(b.awa) / DEG);
    Object.assign(b.spi, { on: 0, fill: 0 });
    this.assist.spi = true;
  }

  /** Bout-dehors seul. Sous spi, il ne peut pas être rentré : simplification. */
  askSprit(want) {
    if (!this.spiBusy) this.controls.sprit = want ? 1 : 0;
  }

  /** Spi et ris s'excluent : le premier en place ou en mouvement bloque l'autre, et le libère en s'en allant. */
  get spiBusy() {
    return this.spiWanted || this.boat.spi !== null;
  }

  get reefBusy() {
    return this.reefing.goal !== null || this.boat.reef.hooked;
  }

  /** « Choquer tout », ou reprendre les réglages. Ne touche ni à la barre, ni aux valeurs demandées. */
  loosen(on) {
    const { boat: b } = this;
    if (!on || this.spiBusy) b.loose = on;
  }

  /** Le spi d'essai ne sait pas changer de bord : tant qu'il est du bon côté, ni virement ni empannage commandé. */
  get spiBlocks() {
    const { boat: b } = this;
    return b.spi !== null && b.side === b.spi.set;
  }

  /** Pose un spi déjà établi, pour les mesures. @param options voir SpiCrew */
  setSpi(beta, options = {}) {
    this.spiWanted = true;
    this.boat.sprit = this.controls.sprit = 1;
    this.boat.spi = createSpi(beta, options.params, this.boat.side);
    this.recovery = new SpiRecovery();
    this.spiCrew = new SpiCrew(this.level ?? J80.regate, options);
  }

  /** Barre à la main, de -1 à 1 ; null la rend au maintien de cap. */
  steer(helm) {
    this.steering = helm !== null;
    if (this.steering) this.maneuver = null;
    else this.course = this.boat.heading + this.boat.r * 0.6;
    this.controls.helm = helm ?? 0;
  }

  /** Virement ou empannage, selon l'allure. Redemandé pendant la prise de vitesse, il l'annule. */
  turn() {
    const { maneuver: m, boat: b } = this;
    if (this.spiBlocks) return;
    if (m?.phase === 'gather') {
      if (m.time < 0.5) return; // double appui
      this.maneuver = null;
      this.course = b.heading + b.twa - m.from * m.angle;
      if (!this.assist.hold) this.controls.helm = 0;
    } else if (!m || m.phase === 'recover') {
      this.maneuver = new Maneuver(b, this.steadyWind);
      this.missed = 0;
    }
  }

  /** Message pour le joueur : après un virement subi sous spi, 'back' à contre, 'steady' revenu du bon bord, 'trim' reparti ; 'gather', prise de vitesse avant de virer ; 'missed', virement manqué ; sinon null. */
  get notice() {
    if (this.recovery?.stage) return this.recovery.stage;
    if (this.maneuver?.phase === 'gather') return 'gather';
    return this.missed ? 'missed' : null;
  }

  /** Constate un virement manqué, à la barre comme en automatique, jusqu'à ce que le bateau ait retrouvé sa vitesse. */
  watchTack(dt) {
    const { boat: b, controls: c, maneuver: m } = this;
    if (this.missed) {
      this.missed += dt;
      if (recovered(b, this.steadyWind) && this.missed > 4) this.missed = 0;
    }
    if (m) this.refusal = null;
    if (m?.phase === 'recover' && !this.missed) this.missed = dt;
    if (m) return;
    const near = Math.abs(b.twa) < K.attempt * DEG;
    if (!this.refusal && this.steering && near && c.helm * b.twa > 0 && Math.abs(c.helm) > 0.3) this.refusal = new Refusal(b, Math.sign(b.twa));
    if (!this.refusal) return;
    if (c.helm * this.refusal.from < 0.3 || b.twa * this.refusal.from < -40 * DEG) this.refusal = null; // il n'essaie plus, ou il a viré
    else if (this.refusal.update(b)) {
      this.refusal = null;
      this.missed = dt;
    }
  }

  /**
   * Après une sortie de route, le bateau peut se retrouver sur l'autre bord, trop lent pour repasser le vent vers son cap : la barre à fond
   * l'arrête sans le faire tourner. Le barreur renonce et vire normalement, en prenant d'abord de la vitesse, puis reprend son cap.
   */
  regainCourse(dt) {
    const { boat: b, controls: c } = this;
    const want = wrap(b.twa + b.heading - this.course); // angle au vent du cap à tenir
    const across = b.twa * want < 0 && Math.abs(b.twa) < Math.PI / 2 && Math.abs(want) > K.attempt * DEG && Math.abs(b.twa) + Math.abs(want) < Math.PI;
    this.stuck = across && Math.abs(c.helm) === 1 ? this.stuck + dt : 0;
    if (this.stuck < K.regain) return;
    this.stuck = 0;
    this.maneuver = new Maneuver(b, this.steadyWind);
    this.maneuver.resume = this.course;
  }

  /** Suit le retour après un virement subi. Le spi retiré rend sa place au foc. */
  watchSpi(dt) {
    const { boat: b } = this;
    this.recovery.update(b, !this.assist.trim || !this.assist.spi, dt);
    if (this.recovery.stage) this.missed = 0; // un seul conseil à la fois
    if (b.spi.want || b.spi.on > 0) return;
    b.spi = this.spiCrew = this.recovery = null;
  }

  update(dt) {
    this.clock.advance(dt, (step) => this.step(step));
  }

  step(dt) {
    const { boat: b, controls: c, env } = this;
    this.wind.update(dt);
    this.waves.update(dt);
    if (this.wind.baseSpeed !== this.seaWind) { // le vent moyen change : la mer le suit
      this.seaWind = this.wind.baseSpeed;
      this.waves.grow(this.wind.seaStrength);
    }
    this.wind.sample(b.x, b.z, null, env.wind);
    this.steadyWind = damp(this.steadyWind, env.wind.speed, 1 / K.windMemory, dt);
    this.current.sample(b.x, b.z, env.current);
    this.waves.feel(b.x, b.z, b.heading, J80.hull.waterline, J80.hull.beam, env.sea);
    if (this.assist.trim) this.crew.trim(b, c, dt, this.maneuver !== null);
    else this.crew.dropTrim();
    if (this.assist.spi) this.spiCrew?.update(b, dt, this.course);
    if (this.assist.crew) this.crew.hike(b, c, dt, this.maneuver);
    else this.crew.dropHike();
    c.haul = this.assist.trim && !b.loose ? this.crew.clear(b, dt) : 0; // une manœuvre commandée décide à sa place
    if (this.maneuver) {
      this.maneuver.update(b, c, dt);
      if (this.maneuver.done) {
        this.course = this.maneuver.resume ?? b.heading + b.twa - this.maneuver.target;
        this.maneuver = null;
        if (!this.assist.hold) c.helm = 0;
      }
    } else if (this.assist.hold && !this.steering) {
      c.helm = this.helmsman.steer(b, this.spiCrew ? this.spiCrew.course(b, this.course) : this.course, dt);
      this.regainCourse(dt);
    } else this.stuck = 0;
    if (this.maneuver || this.steering || !this.assist.hold) this.helmsman.reset();
    this.reefing.update(b, c, dt, this.maneuver?.passing ?? false);
    stepBoat(b, c, env, dt);
    this.watchTack(dt);
    if (b.spi) this.watchSpi(dt);
    else if (this.spiWanted) this.setWhenReady();
    this.spritIdle = b.sprit === 1 && c.sprit === 1 && !this.spiBusy ? this.spritIdle + dt : 0;
  }
}
