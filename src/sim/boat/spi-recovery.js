// Où en est le bateau après un virement subi sous spi. Sert aux messages seulement : aucune commande, aucune force.
import { DEG } from '../util.js';
import { closeHauled } from './assist.js';

const HOLD = 1; // un état doit durer avant d'être annoncé (s) : ni une vague ni un coup de barre ne changent le message
const SHOWN = 2; // durée minimale d'un message (s)
const AWAY = 90 * DEG; // plus près du vent, il faut encore abattre : voiles choquées, le bateau y accélère mal
const MOVING = 0.5; // part de la vitesse normale au près : atteinte même toutes voiles choquées, vent de travers ou plus arrière
const REMIND = 8; // rappel (s) à qui a choqué curseur par curseur : rien ne dit quand il a fini de reprendre

export class SpiRecovery {
  constructor() {
    this.stage = null; // 'back' à contre, 'steady' revenu du bon bord, 'trim' reparti, sinon null
    this.time = 0; // depuis le dernier changement (s)
    this.held = 0; // depuis quand l'état suivant est constaté (s)
    this.next = null;
  }

  /** État que la situation demande. @param byHand le joueur règle lui-même des voiles */
  aim(b, byHand) {
    const { stage } = this;
    if (b.side !== b.spi.set) return 'back';
    if (stage === 'back') return b.twa * b.spi.set > AWAY ? 'steady' : 'back';
    if (stage === 'steady' && b.u > MOVING * closeHauled(b)) return b.loose || byHand ? 'trim' : null;
    if (stage === 'trim' && !b.loose && (!byHand || this.time > REMIND)) return null;
    return stage;
  }

  update(b, byHand, dt) {
    const aim = this.aim(b, byHand);
    this.time += dt;
    this.held = aim !== this.stage && aim === this.next ? this.held + dt : 0;
    this.next = aim;
    if (this.held < HOLD || (this.stage && this.time < SHOWN)) return;
    this.stage = aim;
    this.time = this.held = 0;
  }
}
