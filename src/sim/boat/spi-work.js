// Conduite du hissage et de l'affalage : elle lit l'état du gréement, en déduit le geste suivant et donne des ordres (spi-rig.js).
// Comme pour le ris, aucun avancement n'est mémorisé : interrompre, reprendre ou annuler repart toujours de l'état réel.
import { J80 } from '../../data/j80.js';
import { DEG } from '../util.js';
import { HANDS, lineLoad } from './spi-rig.js';

const { reef: R } = J80;
// Qui fait quoi : North pour l'ordre et les rôles, répartition simplifiée à trois équipiers et un barreur.
const WHO = {
  sprit: ['mid'], tack: ['aft'], free: ['mid'], hoist: ['front', 'mid'], furl: ['aft'], sheet: ['aft'],
  unfurl: ['aft'], release: ['mid'], gather: ['mid', 'front'], lower: ['front', 'mid'], retract: ['aft'],
};
// Geste d'après : l'équipier s'y prépare pendant que l'autre travaille.
const THEN = { sprit: 'tack', tack: 'hoist', free: 'hoist', hoist: 'furl', furl: 'sheet', unfurl: 'release', release: 'gather', gather: 'lower', lower: 'retract' };
const PULLS = { tack: 'tackLoad', hoist: 'halyardLoad', gather: 'sheetLoad', lower: 'sheetLoad' };
const STUCK = 1.5; // secondes de traction trop forte avant de le dire
const FREE = 3; // puis secondes de travail retrouvé avant de se taire

/** Geste suivant pour `goal` ('up' ou 'down') ; 'return' quand il ne reste qu'à regagner le rappel. */
export function nextAct(b, goal) {
  const { spi } = b;
  if (goal === 'up') {
    if (b.sprit < 1) return 'sprit';
    if (spi.tack < 1) return 'tack';
    if (spi.gather > 0) return 'free';
    if (spi.hoist < 1) return 'hoist';
    if (spi.furl < 1) return 'furl';
    return spi.eased || (!b.loose && spi.sheet > spi.order + 0.1) ? 'sheet' : 'return';
  }
  if (spi.furl > 0) return 'unfurl';
  if (spi.tack > 0) return 'release';
  if (spi.hoist > 0) return spi.gather < 1 ? 'gather' : 'lower';
  return b.sprit > 0 ? 'retract' : 'return';
}

export class SpiWork {
  constructor() {
    this.goal = null; // 'up' hisser, 'down' affaler, ou null
    this.paused = false;
    this.act = null; // geste en cours, pour l'affichage
    this.halt = null; // 'heel' : ils se tiennent ; 'side' : spi à contre ; 'turn' : manœuvre du bateau en cours
    this.stuck = null; // geste que la traction arrête, ou null
    this.time = 0; // depuis quand la traction est trop forte
    this.light = 0; // ou redevenue supportable
    this.lean = 0; // gîte de pointe récente (rad)
    this.order = { act: null, hold: false, front: 0, mid: 0, aft: 0 };
  }

  start(goal) {
    if (this.goal) return;
    this.goal = goal;
    this.paused = false;
  }

  pause() {
    if (this.goal) this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  /** Repart en sens inverse, depuis l'état présent. */
  cancel() {
    if (!this.goal) return;
    this.goal = this.goal === 'up' ? 'down' : 'up';
    this.paused = false;
  }

  /** @param turning un virement ou un empannage commandé est en cours. @returns true quand le spi est rentré et chacun à sa place */
  update(b, c, dt, turning = false) {
    this.lean = Math.min(Math.max(Math.abs(b.heel), this.lean - R.leanFade * DEG * dt), (R.stopHeel + 5) * DEG);
    if (!this.goal) return false;
    const { spi, hands } = b;
    const { order: o } = this;
    if (spi.hoist === 0) spi.set = b.side; // encore au sac : il ira du côté sous le vent
    const act = nextAct(b, this.goal);
    this.act = this.paused ? 'paused' : act;
    const leaving = this.paused || act === 'return';
    const tilted = this.lean > (this.halt === 'heel' ? R.resumeHeel : R.stopHeel) * DEG;
    this.halt = leaving ? null : turning ? 'turn' : tilted ? 'heel' : this.goal === 'up' && b.side !== spi.set ? 'side' : null;

    // Larguer l'amure se fait d'une main, même bateau couché ; tout le reste attend.
    const still = this.halt !== null && act !== 'release';
    for (const k of HANDS) o[k] = !leaving && (WHO[act].includes(k) || WHO[THEN[act]]?.includes(k)) ? 1 : 0;
    o.hold = this.halt === 'heel'; // ils ne se déplacent plus que si la gîte les retient
    const ready = !leaving && !still && WHO[act].every((k) => hands[k] === 1);
    o.act = ready ? act : null;
    c.spiWork = o;
    c.sprit = ready && act === 'sprit' ? 1 : ready && act === 'retract' ? 0 : b.sprit; // sinon, il reste où il est

    if (!leaving) {
      if (this.goal === 'up' ? act === 'tack' || act === 'free' || act === 'hoist' : act !== 'unfurl') spi.eased = true;
      if (ready && act === 'sheet') spi.eased = false;
    }
    const load = ready && PULLS[act] ? lineLoad(spi, PULLS[act]) : 0;
    const heavy = load > 0.95 * spi.params.pull;
    this.time = heavy ? this.time + dt : 0;
    this.light = heavy ? 0 : this.light + dt;
    if (this.time > STUCK) this.stuck = act;
    else if (this.stuck !== act || this.light > FREE) this.stuck = null; // une accalmie ne suffit pas : le message ne clignote pas

    if (act !== 'return' || this.paused || HANDS.some((k) => hands[k] > 0)) return false;
    const done = this.goal === 'down';
    this.goal = this.act = c.spiWork = null;
    return done;
  }
}
