// Réglages et voiles : ce que le joueur lit, déduit de l'état réel du bateau. Sans DOM : testé tel quel.
import { damp } from '../sim/util.js';
import { idleTrims } from './reef-status.js';

/**
 * Position atteinte par un réglage, sur la même échelle que sa commande. `null` si elle n'existe pas ou ne veut rien dire :
 * sous ris, la bordure et le cunningham ne tiennent plus la voile.
 */
export function realTrim(boat, key) {
  if ((key === 'outhaul' || key === 'cunningham') && idleTrims(boat.reef)) return null;
  const real = key === 'crew' ? boat.crewSide * boat.side : boat.trim[key];
  return Number.isFinite(real) ? real : null;
}

const LUFFS = 0.3; // une tranche bat au-delà : seuil d'affichage, sans effet sur les forces
const STALLS = 0.4;

/** @param sail {luffs, stall}. État d'une voile, tranche par tranche : le haut seul peut s'ouvrir pour perdre de la puissance pendant que le reste porte. */
export function sailState({ luffs: [low, mid, top], stall }) {
  if (low > LUFFS || mid > LUFFS) return 'Voile faseye';
  if (stall > STALLS) return 'Voile décroche';
  return top > LUFFS ? 'Porte, haut ouvert' : 'Voile porte';
}

const CARRIES = ['Voile porte', 'Porte, haut ouvert'];
const HOLD = 2; // secondes, affichage seulement

/**
 * Suit une voile en moyenne sur une seconde environ, sinon le message clignoterait à chaque vague. Quand le haut est à la limite, cela ne
 * suffit pas : entre « porte » et « haut ouvert », le nouvel état doit durer avant de s'afficher. Une voile qui faseye est dite sans cette attente.
 */
export class SailWatch {
  constructor() {
    this.mean = { luffs: [0, 0, 0], stall: 0 };
    this.shown = null;
    this.since = 0; // depuis quand l'état diffère du message affiché
  }

  update(sail, dt) {
    const { mean } = this;
    for (let i = 0; i < 3; i++) mean.luffs[i] = damp(mean.luffs[i], sail.luffs[i], 1, dt);
    mean.stall = damp(mean.stall, sail.stall, 1, dt);
    const now = sailState(mean);
    this.since = now === this.shown ? 0 : this.since + dt;
    if (this.since >= HOLD || !CARRIES.includes(now) || !CARRIES.includes(this.shown)) {
      this.shown = now;
      this.since = 0;
    }
    return this.shown;
  }
}
