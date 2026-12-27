// Équipier d'écoute de spi : il voit avec retard, choque quand le bateau gîte trop, et file en grand quand le bateau part au lof.
// Il n'agit que sur la longueur d'écoute, jamais sur une force. L'abattée demandée au barreur est gardée à part, désactivée.
import { SPI } from '../../data/spinnaker.js';
import { J80 } from '../../data/j80.js';
import { DEG, approach, clamp, damp, wrap } from '../util.js';
import { Delayed } from './delay.js';
import { curlLength } from './spinnaker.js';

export class SpiCrew {
  /** @param level réglages de l'équipage ; `late` multiplie ses retards ; `ease`, `urgent` : false pour figer un geste ; `bear` : true pour étudier l'abattée */
  constructor(level = J80.regate, { late = 1, ease = true, urgent = true, bear = false, params = SPI } = {}) {
    Object.assign(this, { ease, urgent, bear, P: params });
    this.angleMemory = level.angleMemory;
    this.windSeen = new Delayed(level.trimDelay * late);
    this.heelSeen = new Delayed(level.heelDelay * late);
    this.level = 0; // part de l'écoute déjà donnée en réglage normal, 0 à 1
    this.away = 0; // abattée demandée (°)
    this.felt = null;
    this.moving = false;
    this.alarm = false; // choqué d'urgence en cours
    this.held = 0; // longueur d'écoute quand l'alerte commence (m)
    this.extra = 0; // longueur filée en plus depuis (m)
    this.quiet = 0; // secondes de calme
  }

  /** @param course cap voulu (rad), pour juger un départ au lof ; sans lui, il ne juge que la gîte et la barre */
  update(b, dt, course = b.heading) {
    const { P } = this;
    const { spi } = b;
    const want = wrap(b.twa + b.heading - course); // angle au vent du cap voulu
    const wind = this.windSeen.see({ beta: spi.beta }, dt);
    const lean = this.heelSeen.see({
      heel: Math.max(0, -b.heel * b.side) / DEG,
      stop: Math.abs(b.rudder) > 0.95 * J80.rudder.maxAngle * DEG,
      off: (wrap(b.heading - course) * (Math.sign(want) || 1)) / DEG, // écart vers le vent
    }, dt);
    this.felt ??= { beta: wind.beta, heel: lean.heel };
    const f = this.felt;
    f.beta = damp(f.beta, wind.beta, 1 / this.angleMemory, dt);
    f.heel = damp(f.heel, lean.heel, 1 / P.heelMemory, dt);
    if (b.loose) this.rest();
    else if (this.urgent && P.emergency) this.watch(lean, spi, dt);

    const need = clamp((f.heel - P.easeHeel[0]) / (P.easeHeel[1] - P.easeHeel[0]), 0, 1);
    if (this.ease) this.level = need > this.level ? need : f.heel < P.trimBack ? approach(this.level, 0, (P.sheetIn / (P.easeMax - P.best)) * dt) : this.level;
    if (this.alarm) {
      spi.order = this.held + this.extra; // il file, et ne reprend rien tant que le bateau n'est pas revenu
      this.moving = true;
    } else this.trim(spi, f);
    if (this.bear) this.bearAway(f, lean, dt);
  }

  /** Le spi vient de changer de bord : il repart de ce qu'il voit, écoute en main. */
  resume(b) {
    this.rest();
    this.level = 0;
    this.felt = null;
    b.spi.order = b.spi.sheet;
  }

  /** Tout est déjà choqué : il attend, et reprendra l'écoute au réglage du moment. */
  rest() {
    this.alarm = false;
    this.quiet = 0;
    this.moving = true;
  }

  /** Alerte : départ au lof, barre en butée bateau gîté, ou forte gîte. Elle cesse après un temps de calme. */
  watch(lean, spi, dt) {
    const E = this.P.emergency;
    const danger = lean.off > E.off || (lean.stop && lean.heel > E.heel) || lean.heel > E.hard;
    if (danger && !this.alarm) {
      this.alarm = true;
      this.held = spi.sheet;
      this.extra = 0;
    }
    if (!this.alarm) return;
    this.quiet = !danger && lean.heel < E.calmHeel && Math.abs(lean.off) < E.calmOff ? this.quiet + dt : 0;
    if (this.quiet > E.calm) {
      this.alarm = false;
      this.quiet = 0;
    } else this.extra = approach(this.extra, this.held < this.P.sheetRange[1] ? E.extra : 0, E.rate * dt); // déjà filée jusqu'au bout : rien à ajouter
  }

  /** Réglage normal : au meilleur réglage, ou choqué selon la gîte, sans dépasser les mesures. */
  trim(spi, f) {
    const { P } = this;
    const want = curlLength(f.beta, P) + P.best + this.level * (P.easeMax - P.best);
    if (Math.abs(want - spi.sheet) > P.sheetStep) this.moving = true;
    if (!this.moving) return;
    spi.order = want;
    if (Math.abs(want - spi.sheet) < P.sheetStep / 4) this.moving = false;
  }

  /** Désactivée : pas au point (étape B, départ au lof à 135°). */
  bearAway(f, lean, dt) {
    const B = this.P.bearAway;
    const ask = B.angle * Math.max(clamp((f.heel - B.heel[0]) / (B.heel[1] - B.heel[0]), 0, 1), lean.stop && f.heel > B.back ? 1 : 0);
    if (ask > this.away) this.away = approach(this.away, ask, B.out * dt);
    else if (f.heel < B.back) this.away = approach(this.away, 0, B.home * dt);
  }

  /** Cap à demander au barreur (rad), à partir du cap normal. */
  course(b, course) {
    return course - b.side * this.away * DEG;
  }
}
