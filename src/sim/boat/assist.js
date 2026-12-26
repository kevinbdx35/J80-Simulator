// Aides facultatives : barre automatique, réglage automatique et manœuvres. Elles n'agissent que sur les commandes.
import { J80 } from '../../data/j80.js';
import { DEG, KNOT, clamp, smoothstep, table, wrap } from '../util.js';
import { BOOM_STOP, BOOM_TOUCH } from './rig.js';
import { idealAngle, jibSheetFor, sheetFor } from './shape.js';

const { sails: S, jib: F, rudder: R, trim: T, helm: H } = J80;

/** Barre vers un cap (rad), rotation amortie. */
export const steerTo = (b, heading) => clamp((2.2 * wrap(heading - b.heading) - 1.7 * b.r) / (R.maxAngle * DEG), -1, 1);

/** Barre vers un angle au vent réel ; positif : vent sur tribord. */
export const steerToWind = (b, twa) => steerTo(b, wrap(b.heading + b.twa - twa));

/**
 * Tient un cap moyen. Un bateau ardent demande une barre décalée en permanence : `steerTo` seul ne la donne qu'au prix
 * d'une erreur de cap. Le barreur apprend ici ce décalage, peu à peu.
 */
export class Helmsman {
  constructor() {
    this.reset();
  }

  /** À rappeler dès que quelqu'un d'autre a barré ou que le bateau a changé de bord. */
  reset() {
    this.bias = 0; // décalage appris, en cap (rad)
    this.side = 0;
  }

  /** @returns commande de barre, de -1 à 1 */
  steer(b, heading, dt) {
    if (b.side !== this.side) this.bias = 0;
    this.side = b.side;
    const error = wrap(heading - b.heading);
    const helm = steerTo(b, wrap(heading + this.bias));
    // Loin du cap, ou barre en butée vers le cap : l'erreur n'apprend rien, le décalage attend.
    const stuck = Math.abs(helm) === 1 && helm * error > 0;
    if (!stuck && Math.abs(error) < H.learnWithin * DEG) this.bias = clamp(this.bias + H.learnRate * error * dt, -H.maxBias * DEG, H.maxBias * DEG);
    return helm;
  }
}

/**
 * Règle le bateau comme le conseille le guide North : voiles creuses au médium, plates et ouvertes dans la brise,
 * puis écoutes ajustées à l'angle du vent apparent.
 */
export function autoTrim(b, c, dt) {
  const kn = b.tws / KNOT;
  const beta = Math.abs(b.awa);
  const reach = smoothstep(36 * DEG, 62 * DEG, beta);
  const ease = 1 - reach;
  const over = clamp((Math.abs(b.heel) / DEG - 18) / 9, 0, 1.4); // trop gîté : on ôte de la puissance
  c.backstay = ease * table(T.north.backstay, kn);
  c.outhaul = ease * clamp((kn - 5) / 8, 0, 1);
  c.cunningham = ease * table(T.north.cunningham, kn);
  // Au largue, trop gîté : hale-bas choqué pour ouvrir le haut de la voile et éviter le départ au lof. Plein vent arrière, il tient la bôme.
  const aft = smoothstep(100 * DEG, 140 * DEG, beta);
  c.vang = Math.max(0.8 * reach * (1 - (1 - aft) * Math.min(over, 1)), table(T.north.vang, kn) * ease);
  c.jibCar = ease * clamp((kn - 9) / 9, 0, 0.9);
  c.traveller = ease * clamp((13 - kn) / 9, -0.6, 0.6) - Math.min(over, 1) * 0.4;
  const near = 1 - smoothstep(60 * DEG, 100 * DEG, beta);
  const main = beta - S.downwash * DEG * near - idealAngle(0.105) - b.main.twist * 0.33 + over * 7 * DEG;
  const jib = beta + S.upwash * DEG * near - idealAngle(0.12) - b.jib.twist * 0.3 + over * 3 * DEG;
  const k = 1 - Math.exp(-2.5 * dt);
  const widest = Math.abs(b.boom) > BOOM_TOUCH ? BOOM_STOP : Infinity; // bôme contre les haubans : inutile de choquer plus
  c.mainSheet += (sheetFor(clamp(main, 0, widest), c.traveller) - c.mainSheet) * k;
  c.jibSheet += (jibSheetFor(clamp(jib, F.sheeting[0] * DEG, 1.2)) - c.jibSheet) * k;
}

/** Place l'équipage pour garder le bateau presque à plat. */
export function autoCrew(b, c) {
  const lee = -(b.heel + 0.9 * b.p) * b.side; // gîte sous le vent, telle qu'elle sera à l'arrivée de l'équipage
  c.crew = clamp((lee / DEG + 1) / 8, -0.4, 1);
}

/** Virement ou empannage, barré jusqu'au même angle sur l'autre bord. */
export class Maneuver {
  constructor(b) {
    const angle = Math.abs(b.twa);
    this.type = angle < Math.PI / 2 ? 'tack' : 'gybe';
    this.from = Math.sign(b.twa) || 1;
    this.target = -this.from * (this.type === 'tack' ? clamp(angle, 44 * DEG, 60 * DEG) : clamp(angle, 120 * DEG, 160 * DEG));
    this.time = 0;
    this.done = false;
  }

  update(b, c, dt) {
    this.time += dt;
    const across = Math.sign(b.twa) !== this.from;
    const turn = this.type === 'tack' ? this.from : -this.from; // sens de rotation
    // Barre franche mais pas à fond : au-delà, le safran freine plus qu'il ne tourne.
    c.helm = across && Math.abs(b.twa) > 0.3 && Math.abs(b.twa) < 2.95 ? steerToWind(b, this.target) : turn * (this.type === 'tack' ? 0.8 : 0.45);
    this.done = (across && Math.abs(wrap(b.twa - this.target)) < 5 * DEG && Math.abs(b.r) < 0.08) || this.time > 25;
    c.haul = this.type === 'gybe' && !this.done ? 1 : 0; // le guide North fait tirer la bôme à deux
  }
}
