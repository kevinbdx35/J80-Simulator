// Courant : pour l'instant uniforme sur tout le plan d'eau. Les cartes de courant viendront avec les marées.
import { DEG, KNOT } from '../util.js';

export class Current {
  /** @param towardDeg direction vers laquelle l'eau se déplace (degrés), @param knots vitesse */
  constructor(towardDeg = 0, knots = 0) {
    this.set(towardDeg, knots);
  }

  set(towardDeg, knots) {
    this.x = Math.sin(towardDeg * DEG) * knots * KNOT;
    this.z = -Math.cos(towardDeg * DEG) * knots * KNOT;
  }

  /** Vitesse de l'eau (m/s) en un point. */
  sample(x, z, out = {}) {
    out.x = this.x;
    out.z = this.z;
    return out;
  }
}
