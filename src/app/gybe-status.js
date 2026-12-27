// Empannage du spi : ce que le joueur lit et peut faire, déduit de l'état réel. Sans DOM : testé tel quel.
import { J80 } from '../data/j80.js';
import { SPI } from '../data/spinnaker.js';
import { passageOpen, shifting } from '../sim/boat/spi-gybe.js';
import { DEG, clamp } from '../sim/util.js';

const { reef: R } = J80;
const LABELS = { bear: 'Abattre', clew: 'Passer le point d’écoute', main: 'Passer la grand-voile', sheet: 'Reprendre l’écoute', fill: 'Regonfler' };
const ORDER = ['bear', 'clew', 'main', 'sheet', 'fill'];
const BACK = ['sheet', 'fill']; // annulé avant le passage
const percent = (v) => `${Math.round(clamp(v, 0, 1) * 100)} %`;

// Affichage seul, valeurs estimées : départ au lof (° au vent réel, s après le passage) et marche arrière (m/s).
const BROACH = { on: 100, off: 115, within: 30 };
const ASTERN = { on: -0.25, off: 0 };

/** Verbe du bouton, ce sur quoi il porte ou ce qu'il produit, et sa touche. */
export const GYBE_ACTIONS = {
  'pause-gybe': ['Interrompre', 'l’empannage', 'V'], 'resume-gybe': ['Reprendre', 'l’empannage', 'V'],
  'undo-gybe': ['Annuler', 'revenir à l’ancien bord', 'V'], 'redo-gybe': ['Empanner', 'quand même', 'V'],
};

/** Actions des deux boutons pendant un empannage commandé, sinon null. */
export function gybeActions({ gybe }) {
  return gybe && { main: gybe.paused ? 'resume-gybe' : 'pause-gybe', cancel: gybe.to === gybe.start ? 'redo-gybe' : 'undo-gybe' };
}

export function runGybe(sim, action) {
  if (action === 'pause-gybe' || action === 'resume-gybe') sim.holdGybe(action === 'pause-gybe');
  else sim.cancelGybe();
}

/** Ce que l'état d'un instant ne dit pas : ce qui a déjà traversé, un départ au lof, une marche arrière. Ne touche jamais au bateau. */
export class GybeWatch {
  constructor() { this.clear(null); }

  clear(spi) {
    this.spi = spi;
    this.set = spi?.set ?? 0;
    this.gybe = null;
    this.side = 0; // bord visé
    this.start = 0; // bord du spi au départ
    this.first = null; // à la barre seule : 'main' ou 'clew', le premier passé
    this.over = false; // la bôme a fini de traverser
    this.full = true; // tous les gestes, ou seulement le retour
    this.since = Infinity; // depuis le passage du spi (s)
    this.broach = this.astern = false;
  }

  update(sim, dt) {
    const { boat: b, gybe, controls: c } = sim;
    const { spi } = b;
    if (spi !== this.spi) this.clear(spi);
    if (!spi) return;
    this.since = spi.set === this.set ? this.since + dt : 0;
    this.set = spi.set;
    if (gybe !== this.gybe) {
      this.gybe = gybe;
      if (gybe) { this.start = gybe.start; this.full = true; this.over = false; }
    }
    const moving = shifting(b);
    if (!moving && !gybe) { this.start = spi.set; this.first = null; }
    const side = gybe ? gybe.to : spi.to || spi.set;
    if (side !== this.side) {
      this.side = side;
      this.over = false;
      this.full = side !== this.start || spi.set !== side || b.side !== side;
    }
    if (b.side !== side) this.over = false;
    else if (b.boom * side < -20 * DEG) this.over = true;
    if (moving && !this.first && (b.side === side) !== (spi.set === side)) this.first = b.side === side ? 'main' : 'clew';

    const angle = Math.abs(b.twa) / DEG;
    if (b.side !== spi.set || angle > BROACH.off) this.broach = false;
    else if (this.since < BROACH.within && spi.near < 0.5 && angle < BROACH.on && c.helm * b.side < 0.1) this.broach = true;
    this.astern = b.u < (this.astern ? ASTERN.off : ASTERN.on);
  }
}

function measure(b, act, side) {
  const { spi } = b;
  const awa = Math.round(Math.abs(b.awa) / DEG);
  const part = (label, value, text = percent(value)) => ({ label, value: clamp(value, 0, 1), max: 1, text });
  switch (act) {
    case 'bear': return part('Vent apparent', awa / SPI.passage, `${awa}°, passage à ${SPI.passage}°`);
    case 'clew': return part('Point d’écoute vers l’étai', spi.near);
    case 'main': return part('Bôme vers l’autre bord', 1 - Math.abs(b.boom / DEG + side * 60) / 120, `${Math.round(Math.abs(b.boom) / DEG)}°`);
    case 'sheet': return part('Écoute reprise', 1 - spi.near);
    default: return part('Spi gonflé', spi.fill);
  }
}

/** Ce qui arrête l'empannage, pourquoi, et quoi faire ; sinon null. */
export function gybeStop(sim, watch) {
  const { boat: b, gybe } = sim;
  const { spi } = b;
  const ease = b.loose ? 'abattez' : 'choquez tout et abattez';
  if (watch.astern && !gybe) return { title: 'Le bateau recule', text: 'En marche arrière, le safran agit à l’envers.', todo: `${b.loose ? '' : 'choquez tout, puis '}inversez la barre jusqu’à ce qu’il reparte en avant.` };
  if (sim.spiShift.halt && shifting(b)) return { title: 'Trop de gîte : l’équipage se tient', text: `Gîte : ${Math.round(Math.abs(b.heel) / DEG)}°. Il repart quelques secondes après être revenu sous ${R.resumeHeel}°.`, todo: `${ease}.` };
  if (watch.broach) return { title: 'Départ au lof', text: 'Le spi est passé, mais le bateau remonte tout seul vers le vent.', todo: `${ease}.` };
  if (b.loose && spi.set === watch.side && spi.near > 0) return { title: 'Voiles choquées : le spi attend', text: 'L’écoute ne peut pas être reprise tant que tout est choqué.', todo: 'reprenez les réglages.' };
  if (!gybe && spi.near > 0.9 && spi.set !== watch.side && !passageOpen(b)) {
    return { title: 'Le spi attend devant l’étai', text: `${b.side === watch.side ? 'La grand-voile a changé de bord, pas lui. ' : ''}Vent apparent : ${Math.round(Math.abs(b.awa) / DEG)}°, il faut ${SPI.passage}°.`, todo: 'abattez encore pour laisser passer le spi.' };
  }
  return null;
}

/** Tout ce qu'affiche le panneau pendant un changement de bord du spi, sinon null. */
export function gybeStatus(sim, watch) {
  const { boat: b, gybe } = sim;
  const { spi } = b;
  if (!spi || sim.spiWork.goal) return null;
  watch.update(sim, 0); // un ordre vient peut-être d'être donné
  const { side } = watch;
  const paused = !!gybe?.paused;
  const stop = paused ? null : gybeStop(sim, watch);
  const moving = !!gybe || shifting(b) || watch.broach;
  if (!moving) return stop && { name: 'Marche arrière', steps: [], measure: null, step: null, title: null, tip: '', stop, info: 'Le spi est du bon bord ou à contre : la barre d’abord.' };

  const list = !watch.full ? BACK : gybe ? ORDER : watch.first === 'main' ? ['main', 'clew', 'sheet', 'fill'] : ['clew', 'main', 'sheet', 'fill'];
  const crossed = spi.set === side;
  const mained = gybe ? watch.over : b.side === side;
  const act = !crossed && gybe && spi.near < 0.5 && !passageOpen(b) ? 'bear'
    : !crossed && (gybe || mained) ? 'clew'
      : !crossed ? 'clew'
        : !mained && list.includes('main') ? 'main' : spi.near > 0 ? 'sheet' : 'fill';
  const at = list.indexOf(act);
  const back = !!gybe && gybe.to === gybe.start;
  const state = paused ? 'interrompu' : stop ? 'arrêté' : 'en cours';
  return {
    name: back && !paused && !stop ? 'Empannage annulé' : `Empannage ${state}`, step: act, stop, tip: '',
    title: paused ? `Reste à faire : ${LABELS[act][0].toLowerCase()}${LABELS[act].slice(1)}` : LABELS[act],
    place: `Geste ${at + 1} sur ${list.length}`,
    steps: list.map((key, i) => ({ key, label: LABELS[key], current: i === at, state: i === at ? state : i < at ? 'fait' : 'à venir' })),
    measure: measure(b, act, side),
    info: paused ? 'L’équipage tient les écoutes. Le barreur reste presque vent arrière.'
      : back ? 'Le spi revient à son ancien bord.'
        : gybe ? 'Pour affaler, finissez ou annulez d’abord l’empannage.'
          : sim.steering ? 'Vous tenez la barre : l’équipage suit le bateau.' : 'Rien n’est commandé : l’équipage suit le bateau.',
  };
}
