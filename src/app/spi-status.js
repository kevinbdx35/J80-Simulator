// Spi : ce que le joueur lit, déduit de l'état réel. Sans DOM : testé tel quel.
import { J80 } from '../data/j80.js';
import { SPI } from '../data/spinnaker.js';
import { nextAct } from '../sim/boat/spi-work.js';
import { DEG, KNOT, clamp, damp } from '../sim/util.js';

const { reef: R } = J80;

const [IN, OUT] = SPI.sheetRange;

/** Curseur d'écoute, comme les autres : 1 bordée, 0 filée. */
export const sheetToSlider = (length) => clamp((OUT - length) / (OUT - IN), 0, 1);
export const sliderToSheet = (value) => OUT - value * (OUT - IN);

/** Bout-dehors : { text, part }, lus dans l'état réel. */
export function spritState({ sprit }) {
  return { part: sprit, text: sprit === 0 ? 'rentré' : sprit === 1 ? 'sorti' : `en mouvement, ${Math.min(99, Math.max(1, Math.round(sprit * 100)))} %` };
}

/** Rappel discret de la règle de classe C.8.3, sinon une chaîne vide. */
export const spritReminder = ({ spritIdle }) => (spritIdle > SPI.spritReminder ? 'Règle de classe : sans spi, le bout-dehors se rentre.' : '');

/** Pourquoi le spi est refusé, et comment le débloquer ; sinon une chaîne vide. */
export function spiBlock({ reefBusy, reefing }) {
  if (!reefBusy) return '';
  if (reefing.goal === 'take') return 'Pas de spi avec un ris. Annulez d’abord la prise de ris.';
  return reefing.goal ? 'Pas de spi avec un ris. Finissez d’abord de le larguer.' : 'Pas de spi avec un ris. Larguez d’abord le ris.';
}

/** Actions des deux boutons, lues dans l'état du moment. */
export function spiActions({ spiBusy, spiWork: { goal, paused } }) {
  if (!goal) return { main: spiBusy ? 'drop' : 'hoist', cancel: null };
  return { main: `${paused ? 'resume' : 'pause'}-${goal}`, cancel: `undo-${goal}` };
}

/** Verbe du bouton, puis ce sur quoi il porte ou ce qu'il produit. */
export const SPI_ACTIONS = {
  hoist: ['Hisser le spi'], drop: ['Affaler le spi'],
  'pause-up': ['Interrompre', 'le hissage'], 'pause-down': ['Interrompre', 'l’affalage'],
  'resume-up': ['Reprendre', 'le hissage'], 'resume-down': ['Reprendre', 'l’affalage'],
  'undo-up': ['Annuler', 'affaler le spi'], 'undo-down': ['Annuler', 'rehisser le spi'],
};

export function runSpi(sim, action) {
  if (action === 'hoist' || action === 'drop') sim.askSpi(action === 'hoist');
  else sim.spiWork[{ pause: 'pause', resume: 'resume', undo: 'cancel' }[action.split('-')[0]]]();
}

const LABELS = {
  sprit: 'Sortir le bout-dehors', tack: 'Amener l’amure', free: 'Lâcher la bordure', hoist: 'Hisser le spi', furl: 'Rouler le foc', sheet: 'Border le spi',
  unfurl: 'Dérouler le foc', release: 'Larguer l’amure', gather: 'Ramasser la bordure', lower: 'Affaler le spi', retract: 'Rentrer le bout-dehors', return: 'Regagner le rappel',
};
const STEPS = { up: ['sprit', 'tack', 'hoist', 'furl', 'sheet', 'return'], down: ['unfurl', 'release', 'gather', 'lower', 'retract', 'return'] };
const metres = (v) => `${v.toFixed(1).replace('.', ',')} m`;
const percent = (v) => `${Math.round(v * 100)} %`;

function measure({ sprit, spi, hands }, act) {
  const part = (label, value) => ({ label, value: clamp(value, 0, 1), max: 1, text: percent(clamp(value, 0, 1)) });
  const height = metres(spi.hoist * SPI.halyard);
  switch (act) {
    case 'sprit': return part('Bout-dehors sorti', sprit);
    case 'tack': return part('Amure amenée', spi.tack);
    case 'free': return part('Bordure lâchée', 1 - spi.gather);
    case 'hoist': return { ...part('Drisse hissée', spi.hoist), text: `${height} sur ${metres(SPI.halyard)}` };
    case 'furl': return part('Foc roulé', spi.furl);
    case 'sheet': return { ...part('Écoute reprise', (OUT - spi.sheet) / (OUT - spi.order || 1)), text: `${metres(spi.sheet)}, réglage à ${metres(spi.order)}` };
    case 'unfurl': return part('Foc déroulé', 1 - spi.furl);
    case 'release': return part('Amure larguée', 1 - spi.tack);
    case 'gather': return part('Bordure ramassée', spi.gather);
    case 'lower': return { ...part('Reste à descendre', spi.hoist), text: height };
    case 'retract': return part('Bout-dehors rentré', 1 - sprit);
    default: return part('Équipage au rappel', 1 - (hands.front + hands.mid + hands.aft) / 3);
  }
}

/** Ce qui arrête l'équipage, pourquoi, et quoi faire ; sinon null. */
export function spiStop({ boat, spiWork: { stuck, halt } }) {
  const ease = boat.loose ? 'abattez' : 'choquez tout et abattez';
  if (halt === 'heel') return { title: 'Trop de gîte : l’équipage se tient', text: `Gîte : ${Math.round(Math.abs(boat.heel) / DEG)}°. Il s’arrête à ${R.stopHeel}° et repart quelques secondes après être revenu sous ${R.resumeHeel}°.`, todo: `${ease}.` };
  if (halt === 'side') return { title: 'Spi à contre : l’équipage attend', text: 'Le bateau a changé de bord pendant le hissage.', todo: `${ease} pour revenir sur l’autre bord, ou annulez.` };
  if (halt === 'turn') return { title: 'Le bateau tourne : l’équipage attend', text: 'Il reprendra à la fin de la manœuvre.' };
  if (stuck === 'hoist') return { title: 'La drisse tire trop fort', text: 'Personne n’arrive plus à la hisser. Le taquet la tient, rien ne redescend.', todo: `abattez vers ${SPI.tips.to}°, ou annulez pour affaler.` };
  if (stuck === 'tack') return { title: 'L’amure tire trop fort', text: 'Le spi reprend le vent avant que son amure soit revenue au bout-dehors.', todo: `${ease}, ou annulez pour finir l’affalage.` };
  if (stuck) return { title: 'La voile tire trop fort', text: 'L’équipage n’arrive plus à la ramener à bord.', todo: `${ease}.` };
  return null;
}

/** Tout ce qu'affiche le panneau du spi. @param tip conseil à montrer, voir SpiTips */
export function spiStatus(sim, tip = null) {
  const { boat, spiWork: work } = sim;
  const { goal, paused } = work;
  const none = { steps: [], measure: null, stop: null, step: null, title: null, tip: '' };
  const { to } = SPI.tips;
  if (!goal && !boat.spi) {
    const block = spiBlock(sim);
    return {
      ...none, name: 'Au sac', blocked: !!block, info: block || spritReminder(sim) || 'Trois équipiers quittent le rappel pour le hisser.',
      tip: !block && tip === 'hoist' ? `Abattez vers ${to}° avant de hisser : dans cette brise, la drisse risque de tirer trop fort.` : '',
    };
  }
  if (!goal) {
    const aback = boat.side !== boat.spi.set;
    return {
      ...none, name: aback ? 'À contre' : boat.loose ? 'Voiles choquées' : 'Établi',
      info: aback ? 'Le bateau a changé de bord sans le spi.' : boat.loose ? 'Le spi se vide. Affalez, ou reprenez les réglages.' : 'Pour virer ou empanner, affalez d’abord le spi.',
      tip: tip !== 'drop' || aback ? '' : boat.loose ? `Abattez vers ${to}°, puis affalez.` : `Pour affaler dans cette brise : choquez tout, abattez vers ${to}°, puis affalez.`,
    };
  }
  const act = nextAct(boat, goal);
  const list = STEPS[goal];
  const at = list.indexOf(act === 'free' ? 'hoist' : act);
  const stop = paused ? null : spiStop(sim);
  const state = paused ? 'interrompu' : stop ? 'arrêté' : 'en cours';
  return {
    name: `${goal === 'up' ? 'Hissage' : 'Affalage'} ${state}`, step: act, stop, tip: '',
    title: paused ? `Reste à faire : ${LABELS[act][0].toLowerCase()}${LABELS[act].slice(1)}` : LABELS[act],
    place: `Geste ${at + 1} sur ${list.length}`,
    steps: list.map((key, i) => ({ key, label: LABELS[key], current: i === at, state: i === at ? state : i < at ? 'fait' : 'à venir' })),
    measure: measure(boat, act),
    info: paused ? 'L’équipage regagne le rappel. La manœuvre reprendra d’ici.' : 'Pour virer ou empanner, finissez ou annulez d’abord la manœuvre.',
  };
}

/**
 * Conseils avant de hisser ou d'affaler dans la brise. Vent et angle sont moyennés, et le seuil pour cesser est plus loin que celui pour
 * apparaître : une risée ou une embardée ne fait pas clignoter le conseil.
 */
export class SpiTips {
  constructor() {
    this.shown = null; // 'hoist', 'drop' ou null
    this.wind = null; // vent réel moyen (nœuds)
    this.angle = 0; // angle au vent réel moyen (°)
    this.held = 0; // depuis quand un changement est demandé (s)
    this.kind = null;
  }

  update(sim, dt) {
    const T = SPI.tips;
    const kn = sim.steadyWind / KNOT;
    const angle = Math.abs(sim.boat.twa) / DEG;
    if (this.wind === null) { this.wind = kn; this.angle = angle; }
    this.wind = damp(this.wind, kn, 1 / T.memory, dt);
    this.angle = damp(this.angle, angle, 1 / T.angleMemory, dt);
    const kind = sim.spiWork.goal || spiBlock(sim) ? null : sim.spiBusy ? 'drop' : 'hoist';
    const on = this.shown !== null;
    const want = kind !== null && this.wind >= T[kind] - (on ? T.windBack : 0) && this.angle < T.angle + (on ? T.angleBack : 0);
    if (kind !== this.kind) { // autre situation : le conseil est jugé tout de suite
      this.kind = kind;
      this.shown = want ? kind : null;
      this.held = 0;
      return;
    }
    this.held = want === on ? 0 : this.held + dt;
    if (this.held < T.hold) return;
    this.shown = want ? kind : null;
    this.held = 0;
  }
}

/** État du spi en quelques mots. @param b bateau, spi présent */
export function spiState({ side, spi, loose = false }) {
  if (side !== spi.set) return 'À contre';
  if (loose) return 'Écoute choquée';
  if (spi.open < 0.5) return 'Vide : vent trop de l’avant';
  if (spi.delta > SPI.beyond[0] + 0.1) return 'Se vide : écoute trop choquée';
  if (spi.fill < 0.8) return 'Se gonfle';
  return spi.delta < -0.5 ? 'Porte, écoute trop bordée' : 'Porte';
}
