// Conduite de la prise de ris : elle lit l'état du gréement, en déduit le geste suivant et donne des ordres.
// Aucune durée ni avancement n'est mémorisé : interrompre, reprendre ou annuler repart toujours de l'état réel.
import { J80 } from '../../data/j80.js';
import { DEG } from '../util.js';

const { reef: R } = J80;
const LOW = R.height + R.hookSlack; // assez de mou pour passer l'œillet

/** Geste suivant pour `goal` ('take' ou 'shake') ; 'return' quand la voile est établie et qu'il reste à regagner le rappel. */
export function nextStep(r, goal) {
  const eased = r.eased;
  if (goal === 'take') {
    if (r.hooked && r.grip === 1 && r.drop === R.height && r.line === R.height) return 'return';
    if (!eased) return 'ease';
    if (r.mate < 1) return 'walk';
    if (!r.hooked || r.grip < 1) return r.drop < LOW ? 'lower' : 'hook';
    return r.drop > R.height ? 'tighten' : 'pull';
  }
  if (!r.hooked && r.grip === 0 && r.drop === 0 && r.line === 0) return 'return';
  if (!eased) return 'ease';
  if (r.mate < 1) return 'walk';
  if (r.line > 0) return 'release';
  if (r.hooked || r.grip > 0) return r.drop < LOW ? 'lower' : 'unhook';
  return 'hoist';
}

export class Reefing {
  /** @param free dit si le ris peut commencer : le spi l'interdit */
  constructor(free = () => true) {
    this.free = free;
    this.goal = null; // 'take', 'shake' ou null
    this.paused = false; // interrompue par le joueur
    this.step = null; // geste en cours, pour l'affichage
    this.halt = null; // 'heel' ou 'boom' : l'équipier se tient
    this.lean = 0; // gîte de pointe récente (rad)
    this.boom = 0;
    this.stops = 0;
  }

  /** Prend ou largue le ris, selon l'état de la voile. */
  start(goal) {
    if (this.goal || !this.free()) return;
    this.goal = goal;
    this.paused = false;
    this.stops = 0;
  }

  pause() {
    if (this.goal) this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  /** Défait ce qui est commencé, depuis l'état présent. */
  cancel() {
    if (!this.goal) return;
    this.goal = this.goal === 'take' ? 'shake' : 'take';
    this.paused = false;
  }

  /** @param turning un virement ou un empannage est en cours */
  update(b, c, dt, turning = false) {
    // La gîte de pointe retombe lentement : entre deux coups de roulis, l'équipier ne lâche pas prise.
    // Plafonnée : après un coup de gîte extrême, l'attente reste la même.
    this.lean = Math.min(Math.max(Math.abs(b.heel), this.lean - R.leanFade * DEG * dt), (R.stopHeel + 5) * DEG);
    const swing = Math.abs(b.boom - this.boom) / dt;
    this.boom = b.boom;
    if (!this.goal) return;
    const r = b.reef;

    this.step = this.paused ? 'paused' : nextStep(r, this.goal);
    if (this.step === 'walk' && r.mate === 0 && swing > R.boomSwing) this.step = 'ease'; // il ne part qu'une fois la bôme calmée
    const leaving = this.paused || this.step === 'return';
    const crossing = turning || b.jibSide * b.side < 0.99 || swing > R.boomSwing;
    const tilted = this.lean > (this.halt === 'heel' ? R.resumeHeel : R.stopHeel) * DEG;
    const halt = leaving || this.step === 'ease' ? null : tilted ? 'heel' : crossing ? 'boom' : null;
    if (halt && !this.halt) this.stops++;
    this.halt = halt;

    // Cockpit : écoute et hale-bas choqués pendant tout le travail, même équipier arrêté ; rendus dès qu'il repart au rappel.
    c.reefEase = leaving ? 0 : 1;
    // Mât : sans ordre contraire, tout reste bloqué où il en est.
    c.reefHold = halt ? 1 : 0;
    c.mate = leaving || this.step === 'ease' ? 0 : 1;
    c.halyard = r.drop;
    c.reefLine = r.line;
    c.tackHook = r.hooked ? 1 : 0;
    if (this.step === 'lower') c.halyard = LOW;
    else if (this.step === 'hook') c.tackHook = 1;
    else if (this.step === 'tighten') c.halyard = R.height;
    else if (this.step === 'pull') c.reefLine = R.height;
    else if (this.step === 'release') c.reefLine = 0;
    else if (this.step === 'unhook') c.tackHook = 0;
    else if (this.step === 'hoist') c.halyard = 0;

    if (this.step === 'return' && r.mate === 0 && r.ease === 0) {
      this.goal = null;
      this.step = null;
    }
  }
}
