// Horloge à pas fixe : le calcul avance toujours par tranches égales, quel que soit l'affichage.

/** Durée d'un pas de calcul (s). */
export const STEP = 1 / 120;
const MAX_FRAME = 0.1; // après une longue pause, le temps perdu n'est pas rattrapé (s réelles)
const EPSILON = 1e-9;

export class FixedClock {
  constructor(step = STEP) {
    this.step = step;
    this.scale = 1; // 1 : temps réel ; plus : temps accéléré
    this.lead = 0; // temps écoulé depuis le dernier pas (s)
  }

  /** Appelle `tick(step)` autant de fois que nécessaire. Renvoie le nombre de pas. */
  advance(dt, tick) {
    this.lead += Math.min(Math.max(dt, 0), MAX_FRAME) * this.scale;
    let n = 0;
    while (this.lead >= this.step - EPSILON) {
      tick(this.step);
      this.lead -= this.step;
      n++;
    }
    this.lead = Math.max(0, this.lead);
    return n;
  }
}
