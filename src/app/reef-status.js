// Prise de ris : ce que le joueur voit et peut faire, déduit de l'état réel du bateau. Sans DOM : testé tel quel.
import { J80 } from '../data/j80.js';
import { DEG } from '../sim/util.js';
import { isLoose } from '../sim/boat/loose.js';
import { reefedMain, sailHold } from '../sim/boat/reef.js';
import { nextStep } from '../sim/boat/reefing.js';

const { reef: R, main: M } = J80;
const LOW = R.height + R.hookSlack; // descente nécessaire pour crocher ou décrocher
const CM = Math.round(R.hookSlack * 100);

const LABELS = {
  ease: 'Choquer écoute et hale-bas', walk: 'Envoyer l’équipier au mât', lower: 'Mollir la drisse', hook: 'Crocher le point d’amure',
  tighten: 'Étarquer la drisse', pull: 'Border la bosse', release: 'Larguer la bosse', unhook: 'Décrocher le point d’amure',
  hoist: 'Hisser la grand-voile', return: 'Ramener l’équipier au rappel',
};
const STEPS = {
  take: ['ease', 'walk', 'lower', 'hook', 'tighten', 'pull', 'return'],
  shake: ['ease', 'walk', 'release', 'lower', 'unhook', 'hoist', 'return'],
};
// Surface sous ris, demandée au calcul des voiles lui-même.
const REEFED = reefedMain(R.height, [1, 1, 1].map(() => ({ area: 1, level: 0, chord: 1 })), [{}, {}, {}], {}).area;
const NOUN = { take: 'Prise', shake: 'Largage' };

export const metres = (v) => `${v.toFixed(2).replace('.', ',')} m`;
export const percent = (v) => `${Math.round(v * 100)} %`;
const area = (v) => `${v.toFixed(1).replace('.', ',').replace(',0', '')} m²`;

/** Bordure et cunningham n'agissent plus : le calcul des voiles ne les lit plus du tout. */
export const idleTrims = (reef) => sailHold(reef).seat === 1;

/** Plafond imposé à un réglage par la manœuvre ou par « Choquer tout », ou null. */
export function cappedTrim(boat, controls, key) {
  if (isLoose(boat, key)) return { real: boat.trim[key], asked: controls[key], all: true };
  const cap = { mainSheet: R.easedSheet, vang: 0 }[key];
  return cap !== undefined && boat.reef.ease > 0 && controls[key] > cap + 0.005 ? { real: boat.trim[key], asked: controls[key] } : null;
}

/** Actions des deux boutons, lues dans l'état du moment : le sens peut changer entre deux affichages. */
export function reefActions({ boat, reefing }) {
  const { goal, paused } = reefing;
  if (!goal) return { main: boat.reef.hooked ? 'shake' : 'take', cancel: null };
  return { main: `${paused ? 'resume' : 'pause'}-${goal}`, cancel: `undo-${goal}` };
}

/** Verbe du bouton, puis ce sur quoi il porte ou ce qu'il produit. */
export const ACTIONS = {
  take: ['Prendre le ris'], shake: ['Larguer le ris'],
  'pause-take': ['Interrompre', 'la prise'], 'pause-shake': ['Interrompre', 'le largage'],
  'resume-take': ['Reprendre', 'la prise'], 'resume-shake': ['Reprendre', 'le largage'],
  'undo-take': ['Annuler', 'renvoyer la voile'], 'undo-shake': ['Annuler', 'reprendre le ris'],
};

export function runAction({ reefing }, action) {
  const [verb, goal] = action.split('-');
  if (!goal) reefing.start(verb);
  else reefing[{ pause: 'pause', resume: 'resume', undo: 'cancel' }[verb]]();
}

/** Premier geste sur la voile qui reste à faire, comme si l'équipier était déjà au mât. */
const sailStep = (r, goal) => nextStep({ ...r, eased: true, mate: 1 }, goal);

/** Pourquoi l'équipier attend : 'heel', 'tack', 'gybe', 'boom' ou null. */
export function stopCause({ boat: b, reefing, maneuver }) {
  if (reefing.halt === 'heel') return 'heel';
  if (reefing.halt !== 'boom') return null;
  if (maneuver?.passing) return maneuver.type;
  if (b.jibSide * b.side >= 0.99) return 'boom'; // elle balaie sans changement de bord
  return Math.abs(b.twa) < Math.PI / 2 ? 'tack' : 'gybe';
}

function measure(r, step) {
  const bar = (label, value, max, text) => ({ label, value: Math.min(Math.max(value, 0), max), max, text });
  switch (step) {
    case 'ease': return bar('Écoute et hale-bas choqués', r.ease, 1, percent(r.ease));
    case 'walk': return bar('Équipier vers le mât', r.mate, 1, percent(r.mate));
    case 'lower': return bar('Drisse descendue', r.drop, LOW, `${metres(r.drop)} sur ${metres(LOW)}`);
    case 'hook': return bar('Point d’amure croché', r.grip, 1, percent(r.grip));
    case 'tighten': return bar('Mou repris', LOW - r.drop, R.hookSlack, `${Math.round((LOW - r.drop) * 100)} cm sur ${CM} cm`);
    case 'pull': return bar('Bosse bordée', r.line, R.height, `${metres(r.line)} sur ${metres(R.height)}`);
    case 'release': return bar('Bosse encore bordée', R.height - r.line, R.height, metres(r.line));
    case 'unhook': return bar('Point d’amure décroché', 1 - r.grip, 1, percent(1 - r.grip));
    case 'hoist': return bar('Reste à hisser', LOW - r.drop, LOW, metres(r.drop));
    case 'return': return bar('Équipier vers le rappel', 1 - r.mate, 1, percent(1 - r.mate));
    default: return null;
  }
}

/** @param from angle au vent réel au départ de la manœuvre (rad), s'il est connu ; @param cause raison de l'arrêt */
function stopText(cause, boat, from) {
  if (cause === 'heel') {
    const route = from === null ? '' : `, à ${Math.round(Math.abs(from) / DEG)}° du vent`;
    return {
      title: 'Trop de gîte : l’équipier se tient',
      text: `Gîte : ${Math.round(Math.abs(boat.heel) / DEG)}°. Il s’arrête à ${R.stopHeel}° et repart après quelques secondes sous ${R.resumeHeel}°.`,
      todo: `revenez à votre route de départ${route}. Si la gîte persiste, lofez ou abattez franchement.`,
    };
  }
  if (cause === 'tack') return { title: 'Virement : l’équipier attend', text: 'Il reprendra quand la bôme et le foc seront passés.' };
  if (cause === 'gybe') return { title: 'Empannage : l’équipier s’écarte de la bôme', text: 'Il reprendra quand la bôme et le foc seront passés.' };
  if (cause === 'boom') return { title: 'La bôme balaie : l’équipier attend', text: 'Il reprendra quand elle sera calmée.' };
  return null;
}

/** Tout ce qu'affiche le panneau du ris. */
export function reefStatus(sim, { from = null, cause = stopCause(sim) } = {}) {
  const { boat, reefing } = sim;
  const r = boat.reef;
  const { goal, paused } = reefing;
  if (!goal) {
    const blocked = sim.spiBusy === true;
    const taken = r.hooked;
    return {
      name: taken ? 'Ris pris' : 'Pleine surface', steps: [], measure: null, stop: null, step: null, title: null, blocked,
      info: blocked ? 'Pas de ris avec le spi. Retirez d’abord le spi.' : taken ? `Grand-voile réduite, ${area(REEFED)}. Bordure et cunningham sont sans effet.` : `Grand-voile entière, ${area(M.area)}. Le ris réduit la surface et la gîte.`,
    };
  }
  const step = paused ? sailStep(r, goal) : nextStep(r, goal);
  const list = STEPS[goal];
  const at = list.indexOf(step);
  const crew = { ease: r.eased, walk: r.mate === 1 };
  const state = paused ? 'interrompu' : cause ? 'arrêté' : 'en cours';
  const steps = list.map((key, i) => ({
    key, label: LABELS[key], current: i === at,
    // En pause, l'écoute est rendue et l'équipier est reparti : ces deux gestes seront à refaire.
    state: i === at ? state : i > at ? 'à venir' : paused && step !== 'return' && key in crew && !crew[key] ? 'à refaire' : 'fait',
  }));
  const info = cause && !paused ? 'Écoute et hale-bas restent choqués.' : paused
    ? 'Équipier au rappel, écoute et hale-bas rendus. La manœuvre reprendra d’ici.'
    : step === 'ease' ? 'L’équipier attend que l’écoute et le hale-bas soient choqués.'
      : step === 'return' ? 'L’équipier regagne le rappel, écoute et hale-bas sont rendus.'
        : step === 'lower' ? `Il faut ${metres(LOW)} pour ${goal === 'take' ? 'crocher' : 'décrocher'} : ${metres(R.height)} de ris et ${CM} cm de mou.`
          : 'Écoute et hale-bas choqués jusqu’à la fin. Un équipier est au mât, absent du rappel.';
  return {
    name: `${NOUN[goal]} ${paused ? (goal === 'take' ? 'interrompue' : 'interrompu') : cause ? (goal === 'take' ? 'arrêtée' : 'arrêté') : 'en cours'}`,
    title: paused ? `Reste à faire : ${LABELS[step].toLowerCase()}` : LABELS[step],
    place: `Geste ${at + 1} sur ${list.length}`,
    step, steps, measure: measure(r, step), stop: stopText(cause, boat, from), info,
  };
}

/** Phrase lue par les lecteurs d'écran : elle ne change qu'avec l'état, le geste ou la raison de l'arrêt, jamais avec la progression. */
export function announcement(status) {
  if (status.stop) return `${status.name}. ${status.stop.title}. ${status.stop.todo ? `À faire : ${status.stop.todo}` : status.stop.text}`;
  return status.title ? `${status.name}. ${status.title}.` : `${status.name}.`;
}

/**
 * Un bouton dont l'action change seule. Pendant une seconde après un changement, il ne répond pas :
 * un appui destiné à l'action d'avant ne déclenche pas la nouvelle.
 */
export class GuardedAction {
  constructor(hold = 1000) {
    this.hold = hold;
    this.action = undefined;
    this.since = -Infinity;
  }

  /** Suit l'action du moment ; @param now temps (ms) */
  follow(action, now) {
    if (this.action !== undefined && action !== this.action) this.since = now;
    this.action = action;
  }

  ready(now) {
    return this.action !== null && this.action !== undefined && now - this.since >= this.hold;
  }
}
