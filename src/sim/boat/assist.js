// Aides facultatives : barre automatique, réglage automatique et manœuvres. Elles n'agissent que sur les commandes.
import { J80 } from '../../data/j80.js';
import { DEG, KNOT, clamp, smoothstep, table, wrap } from '../util.js';
import { Delayed } from './delay.js';
import { BLADE } from './hydro.js';
import { BOOM_STOP, BOOM_TOUCH } from './rig.js';
import { idealAngle, jibSheetFor, sheetFor } from './shape.js';

const { sails: S, jib: F, rudder: R, trim: T, helm: H, tack: K } = J80;


/** Barre vers un cap (rad), rotation amortie. */
export const steerTo = (b, heading) => clamp((2.2 * wrap(heading - b.heading) - 1.7 * b.r) / (R.maxAngle * DEG), -1, 1);

/** Barre vers un angle au vent réel ; positif : vent sur tribord. */
export const steerToWind = (b, twa) => steerTo(b, wrap(b.heading + b.twa - twa));

/**
 * Tient un cap moyen. Un bateau ardent demande une barre décalée en permanence : `steerTo` seul ne la donne qu'au prix
 * d'une erreur de cap. Le barreur apprend ici ce décalage, peu à peu.
 */
export class Helmsman {
  /** @param level réglages humains (J80.regate), ou null : barreur parfait */
  constructor(level = null) {
    this.zone = level ? level.helmZone * DEG : 0;
    this.seen = level ? new Delayed(level.helmDelay) : null;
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
    const s = this.seen ? this.seen.see({ heading: b.heading, r: b.r }, dt) : b;
    const error = wrap(heading - s.heading);
    const helm = steerTo(s, wrap(heading + this.bias - clamp(error, -this.zone, this.zone)));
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

/** Vitesse (m/s) sous laquelle un virement a peu de chances de passer, par ce vent moyen (m/s) : vent et mer arrêtent le bateau en route. */
const tackSpeed = (b, wind) => Math.max(table(K.need, wind / KNOT), b.reef.ease > 0.5 ? table(K.needReefing, wind / KNOT) : 0) * KNOT;

/** Vitesse normale au près (m/s) pour le vent du moment. */
export const closeHauled = (b) => table(K.closeHauled, b.tws / KNOT) * KNOT;

/** Barre qui tient le safran à son meilleur angle dans l'eau, sans le faire décrocher. `turn` : sens de rotation voulu. */
function dosedHelm(b, turn) {
  const flow = Math.atan2(b.v * R.wash + BLADE.x * b.r, Math.abs(b.u)); // eau qui arrive sur le safran, rotation comprise
  return clamp(((turn * K.bladeAngle * DEG - flow) * (b.u < 0 ? -1 : 1)) / (R.maxAngle * DEG), -1, 1);
}

/** Constat d'un virement manqué, sur l'état du bateau : il est lent et s'éloigne du vent alors qu'on barre pour le passer. */
export class Refusal {
  /** @param from bord de départ : signe de l'angle au vent réel */
  constructor(b, from) {
    this.from = from;
    this.closest = b.twa * from; // au plus près du vent ; négatif, il l'a passé
  }

  /** @returns true si le bateau vient de renoncer */
  update(b) {
    const angle = b.twa * this.from;
    this.closest = Math.min(this.closest, angle);
    return angle > 0 && angle > this.closest + K.refusal * DEG && b.u < K.slow * closeHauled(b);
  }
}

/** Le bateau a-t-il retrouvé une vitesse normale après un virement manqué ? */
export const recovered = (b, wind) => b.u > Math.max(0.85 * closeHauled(b), tackSpeed(b, wind));

/**
 * Virement ou empannage, barré jusqu'au même angle sur l'autre bord.
 * Phases : `gather`, il abat pour prendre de la vitesse ; `turn`, il tourne ; `recover`, virement manqué, il repart sur l'ancien bord.
 */
export class Maneuver {
  /** @param wind vent moyen des dernières secondes (m/s) */
  constructor(b, wind = b.tws) {
    this.wind = wind;
    const angle = Math.abs(b.twa);
    this.type = angle < Math.PI / 2 ? 'tack' : 'gybe';
    this.from = Math.sign(b.twa) || 1;
    this.angle = this.type === 'tack' ? clamp(angle, 44 * DEG, 60 * DEG) : clamp(angle, 120 * DEG, 160 * DEG);
    this.target = -this.from * this.angle; // angle au vent à tenir à la fin
    this.fast = this.from * Math.max(K.gatherAngle * DEG, angle); // allure pour reprendre de la vitesse
    this.time = 0; // depuis le début de la phase
    this.done = false;
    this.phase = 'turn';
    this.refusal = null;
    if (this.type === 'tack' && b.u < tackSpeed(b, wind)) this.phase = 'gather';
  }

  /** L'équipage est pris par la manœuvre, prise de vitesse comprise : un ris continué là viderait la grand-voile avant de virer. */
  get passing() {
    return this.phase !== 'recover';
  }

  enter(phase) {
    this.phase = phase;
    this.time = 0;
  }

  update(b, c, dt) {
    this.time += dt;
    if (this.type === 'gybe') this.gybe(b, c);
    else this.tack(b, c);
  }

  tack(b, c) {
    if (this.phase === 'gather' && (b.u >= tackSpeed(b, this.wind) || this.time > K.gatherMax)) this.enter('turn');
    if (this.phase !== 'turn') {
      c.helm = steerToWind(b, this.fast);
      this.done = this.phase === 'recover' && (recovered(b, this.wind) || this.time > K.recoverMax);
      return;
    }
    this.refusal ??= new Refusal(b, this.from);
    const across = Math.sign(b.twa) !== this.from;
    c.helm = across && Math.abs(b.twa) > 0.3 ? steerToWind(b, this.target) : dosedHelm(b, this.from);
    if (this.refusal.update(b)) {
      this.enter('recover');
      this.target = this.from * this.angle; // il reste sur son bord
    } else this.done = across && Math.abs(wrap(b.twa - this.target)) < 5 * DEG && Math.abs(b.r) < 0.08;
  }

  gybe(b, c) {
    const across = Math.sign(b.twa) !== this.from;
    // Barre franche mais pas à fond : au-delà, le safran freine plus qu'il ne tourne.
    c.helm = across && Math.abs(b.twa) > 0.3 && Math.abs(b.twa) < 2.95 ? steerToWind(b, this.target) : -this.from * 0.45;
    this.done = (across && Math.abs(wrap(b.twa - this.target)) < 5 * DEG && Math.abs(b.r) < 0.08) || this.time > 25;
    c.haul = this.done ? 0 : 1; // le guide North fait tirer la bôme à deux
  }
}
