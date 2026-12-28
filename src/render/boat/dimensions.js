// Cotes du J/80 pour le dessin, en mètres. x tribord, y vers le haut depuis la flottaison, z vers l'arrière, étrave à z = -4.
// `verified` : lu sur les plans du chantier (SOURCES.builder, SOURCES.plan) ou le certificat ORC.
// `approximate` : interprété, faute de cote publiée. Le détail est dans docs/modele-3d.md.
import { J80 } from '../../data/j80.js';
import { SPI } from '../../data/spinnaker.js';

const G = J80.rig; // cotes du gréement, partagées avec la physique ; leur classement est dans j80.js

/** Place du centre de gravité supposé sur l'axe z du dessin. */
export const ORIGIN = J80.jib.x - J80.hull.length / 2;

// Bout-dehors rentré : il sort à tribord, dans l'axe tracé sur le plan A2, et dépasse l'étrave d'autant que la jauge le permet.
const SPRIT = { root: [0.25, 0.8, -3.4], far: [0.14, 0.8, -4.32] };
const TIP_Z = -J80.hull.length / 2 - SPI.sprit[0];
const along = (TIP_Z - SPRIT.root[2]) / (SPRIT.far[2] - SPRIT.root[2]);

export const verified = {
  sprit: { root: SPRIT.root, tip: [SPRIT.root[0] + along * (SPRIT.far[0] - SPRIT.root[0]), 0.8, TIP_Z], radius: 0.045 },
  length: J80.hull.length,
  beam: J80.hull.beam,
  draft: J80.hull.draft,
  // [abscisse 0 = étrave, 1 = tableau ; demi-bau au pont ; dessous de coque ; livet]
  lines: [
    [0, 0.03, 0.02, 0.916], [0.06, 0.24, -0.05, 0.89], [0.18, 0.65, -0.16, 0.845], [0.35, 1.045, -0.29, 0.775],
    [0.55, 1.245, -0.33, 0.71], [0.75, 1.16, -0.225, 0.66], [0.9, 0.955, -0.035, 0.63], [1, 0.79, 0.12, 0.616],
  ],
  keel: J80.keel.profile,
  rudder: J80.rudder.profile,
  rudderHead: [[-4.15, 0.18], [-3.99, 0.6], [-3.86, 0.62], [-3.8, 0.55]],
  cockpit: { front: 0.2, halfWidth: 0.54, floor: 0.37 },
  roof: { front: -2.2, back: 0.2, top: 1.12, halfFront: 0.32, halfBack: 0.63 },
  // Trappe de pont avant : 420 × 420 mm (fiche technique 2024, spécifications de construction). [y, z] de son centre et pente : plans A2 et A3.
  hatch: { size: 0.42, y: 1.015, z: -1.87, slope: -0.2 },
  mast: { z: G.mastZ, foot: G.mastFoot, length: G.mastLength, rake: G.mastRake, hounds: G.hounds },
  stay: [0, 0.93, -3.98],
  boom: { height: G.boomHeight, length: G.boomLength, drop: G.boomDrop },
  traveller: 2.2,
  winch: [0.72, 1.19],
  stanchions: [-1.16, 0.29, 1.79],
  // Poulie d'écoute de spi, au pied du chandelier du milieu du cockpit, et son taquet : plan A2 (repère 363), et photo à 3 et 7 cm près.
  spiBlock: [1.13, 0.735, 1.82],
  spiCleat: [0.94, 0.75, 1.82],
  railHeight: 0.45, // filières et balcons au-dessus du livet : spécifications de construction, lignes 26 et 27
  // Balcon avant, [x, z] : largeur et pieds arrière du plan A2. Fermé devant l'étai, sans barre à mi-hauteur, comme sur les photos de J/80 étudiées
  // (le plan A2 le montre en deux moitiés). Pieds avant mesurés sur photo, à 5 cm près.
  pulpit: { end: [0.43, -3.32], front: [0.17, -3.93], nose: -4.03, feet: [[0.337, -3.15], [0.12, -3.6]], tops: [[0.396, -3.4], [0.225, -3.8]] },
  // Diamètres (m) : spécifications de construction, lignes 59 à 65. Le manuel J Europe donne 5 mm au lieu de 4,7.
  wires: { stay: 0.0047, upper: 0.0047, lower: 0.0047, diagonal: 0.004, backstay: 0.004, bridle: 0.003, lifeline: 0.005, post: 0.025 }, // filière : estimée, le devis ne la donne pas ; chandelier : 1 pouce, guide du propriétaire
  // Largeurs de la grand-voile [part du guindant, corde] et du foc : certificat ORC.
  main: { luff: J80.main.luff, girths: J80.main.girths },
  jib: { luff: J80.jib.luff, girths: [[0, 2.95], [0.5, 1.475], [1, 0.05]] },
};

export const approximate = {
  bilge: [1.15, 1.25, 1.6, 2.1, 2.4, 2.6, 2.7, 2.7], // rondeur des sections, aucun plan de formes publié
  finThickness: 0.1, // part de la corde
  // Bulbe [x, dessous, dessus, demi-largeur] : silhouette du plan, largeur interprétée.
  bulb: [[0.45, -1.41, -1.35, 0.12], [0.38, -1.47, -1.3, 0.55], [0.2, -1.5, -1.26, 0.93], [-0.05, -1.5, -1.24, 1], [-0.27, -1.49, -1.24, 0.87], [-0.55, -1.47, -1.355, 0.47], [-0.79, -1.452, -1.446, 0.03]],
  bulbHalf: J80.keel.bulbWidth / 2,
  tiller: 1.28,
  boomRadius: G.boomRadius,
  gooseneckBack: G.gooseneckBack,
  hatchOpen: 100, // degrés, charnière à l'arrière ; le chantier la monte à l'avant ou à l'arrière
  // Bordure du foc : point d'écoute 10 cm sous l'amure, soit environ 20 cm au-dessus du livet (photos : 7 et 38 cm), et rond de 8 cm.
  jibFoot: { clew: -0.1, round: 0.08 },
  clothGap: 4.7, // degrés entre la toile appuyée et le plan des haubans : place pour le creux entre deux points du maillage
  bunt: [0.085, 0.065], // demi-largeur et demi-hauteur de chaque boudin de toile, ris pris
  reefLineAlong: 3.62, // retour de bosse le long de la bôme, un peu en arrière de l'œillet pour tendre la bordure
};
