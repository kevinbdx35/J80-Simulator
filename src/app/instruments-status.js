// Instruments : ce que le joueur lit, déduit de l'état réel. Sans DOM : testé tel quel. Lit le simulateur, n'y écrit jamais.
import { DEG, KNOT, damp, toDegrees360, wrap } from '../sim/util.js';
import { spiState } from './spi-status.js';
import { SailWatch } from './trim-status.js';

/** Seuils d'affichage ESTIMÉS et provisoires (°) : « dans l'axe » en deçà du premier, retour au côté au-delà du second. Sans effet sur les forces. */
export const AXIS = { enter: 3, leave: 5 };
const SECTORS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const IN_AXIS = 'dans l’axe';

/** Libellé court de chaque état des voiles. Les textes d'origine restent ceux des autres panneaux. */
export const SHORT = {
  'Voile porte': 'Porte', 'Porte, haut ouvert': 'Porte, haut bat', 'Voile faseye': 'Faseye', 'Voile décroche': 'Décroche',
  'Voile déventée': 'Vide', Roulé: 'Roulé',
  'Au sac': 'Au sac', Hissage: 'Hissage', Affalage: 'Affalage', 'Change de bord': 'Change de bord', 'À contre': 'À contre',
  'Écoute choquée': 'Choqué', 'Vide : vent trop de l’avant': 'Vide', 'Se vide : écoute trop choquée': 'Trop choqué',
  'Se gonfle': 'Se gonfle', 'Porte, écoute trop bordée': 'Trop bordé', Porte: 'Porte',
};
const SIDELESS = ['Roulé', 'Au sac', 'Hissage', 'Affalage', 'Change de bord'];

/** Cap sur trois chiffres, de 000 à 359. */
export const compassText = (heading) => String(toDegrees360(heading)).padStart(3, '0');
/** Direction en lettres, déduite du cap affiché : les deux ne se contredisent jamais. */
export const sector = (heading) => SECTORS[Math.round(toDegrees360(heading) / 45) % 8];

const degrees = (a) => Math.round(Math.abs(a) / DEG);
const knots = (v, digits = 0) => {
  const text = (v / KNOT).toFixed(digits);
  return (Number(text) === 0 ? text.replace('-', '') : text).replace('.', ',');
};
const sideName = (sign) => (sign > 0 ? 'tribord' : 'bâbord');

/** Côté d'où vient le vent, sans clignoter près de l'étrave ni de l'arrière. */
export class WindSide {
  constructor() {
    this.shown = null;
  }

  /** @param angle vent par rapport à l'étrave (rad), positif à tribord */
  update(angle) {
    const a = wrap(angle);
    const off = Math.min(Math.abs(a), Math.PI - Math.abs(a)) / DEG;
    const side = sideName(a);
    if (off < AXIS.enter) this.shown = IN_AXIS;
    else if (off > AXIS.leave || this.shown === null) this.shown = side;
    else if (this.shown !== side) this.shown = IN_AXIS; // entre les deux seuils, jamais le mauvais côté
    return this.shown;
  }
}

/** Côté où se trouve chaque voile, opposé au vent qui la gonfle ; null pendant qu'elle traverse. */
export function mainSide({ main: { face }, boom }) {
  if (Math.abs(face) < 1) return null;
  if (boom * face > 0 && Math.abs(boom) > AXIS.enter * DEG) return null; // le vent a changé de face, la bôme n'a pas encore suivi
  return sideName(-face);
}
export const jibSide = ({ jibSide: s }) => (Math.abs(s) < 1 ? null : sideName(-s));
export const spiSide = ({ spi }) => (spi && spi.near === 0 ? sideName(-spi.set) : null);

export const shortState = (text) => SHORT[text] ?? text;
/** État court, suivi du côté s'il a un sens. */
export function sailLabel(text, side = null) {
  const short = shortState(text);
  return side && !SIDELESS.includes(short) ? `${short}, ${side}` : short;
}

/** État du foc, mêmes règles que le panneau de la 0.13.0. @param watched état suivi par SailWatch */
export function jibText({ spi, jib }, watched) {
  if (spi?.furl === 1) return 'Roulé';
  return jib.load < 0.2 ? 'Voile déventée' : watched;
}

/** État du spi, manœuvre comprise. */
export function spiText({ boat, spiWork: { goal } }) {
  if (goal) return goal === 'up' ? 'Hissage' : 'Affalage';
  return boat.spi ? spiState(boat) : 'Au sac';
}

/** Vent moyen, au-dessus de son curseur. @param asked valeur demandée (nœuds) ; la forme courte ne sert que pendant le changement */
export function meanWindText({ baseSpeed, target }, asked) {
  const now = Math.round(baseSpeed / KNOT);
  return target && now !== asked ? `Vent : ${now} → ${asked} nœuds` : `Vent moyen : ${asked} nœuds`;
}

/** Garde les mémoires d'affichage : voiles suivies, côtés du vent, glissement latéral lissé. */
export class Instruments {
  constructor() {
    this.sails = { main: new SailWatch(), jib: new SailWatch() };
    this.sides = { real: new WindSide(), apparent: new WindSide() };
    this.states = { main: null, jib: null };
    this.leeway = 0;
  }

  /** À chaque image. */
  update({ boat: b }, dt) {
    this.leeway = damp(this.leeway, b.leeway, 1, dt); // les vagues la font osciller
    for (const key of ['main', 'jib']) this.states[key] = this.sails[key].update(b[key], dt);
    this.sides.real.update(b.twa);
    this.sides.apparent.update(b.awa);
  }

  /** Textes à afficher, après `update`. */
  read(sim) {
    const { boat: b } = sim;
    const { real, apparent } = this.sides;
    // Une voile qui bat face au vent, ou bôme dans l'axe, n'est d'aucun côté.
    const label = (text, side, centred = false) => sailLabel(text, text === 'Voile faseye' && (centred || apparent.shown === IN_AXIS) ? null : side);
    return {
      speed: knots(b.u, 1), heading: compassText(b.heading), sector: sector(b.heading), heel: `${degrees(b.heel)}`,
      apparent: { angle: `${degrees(b.awa)}`, side: apparent.shown, knots: knots(b.aws) },
      real: { angle: `${degrees(b.twa)}`, side: real.shown, knots: knots(b.tws) },
      leeway: `${degrees(this.leeway)}`, vmg: knots(b.u * Math.cos(b.twa) + b.v * Math.sin(b.twa), 1),
      main: label(this.states.main, mainSide(b), Math.abs(b.boom) < AXIS.enter * DEG), jib: label(jibText(b, this.states.jib), jibSide(b)), spi: label(spiText(sim), spiSide(b)),
    };
  }
}
