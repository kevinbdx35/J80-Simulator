// État et commandes du bateau. Angles en radians, vitesses en m/s, positions en mètres.
import { createHands } from './spi-rig.js';
import { createReef } from './reef.js';

/** Commandes, de 0 (largué) à 1 (à fond), sauf mention. Les valeurs de départ conviennent au près par brise moyenne. */
export const createControls = (over = {}) => ({
  helm: 0, // -1 à 1, positif : le bateau tourne à droite
  crew: 1, // -1 sous le vent, 0 au milieu, 1 au rappel au vent
  mainSheet: 0.85,
  traveller: 0, // -1 sous le vent, 1 au vent
  vang: 0.3,
  cunningham: 0.2,
  outhaul: 0.7,
  backstay: 0.35,
  jibSheet: 0.9,
  jibCar: 0.4, // 0 avancé, 1 reculé
  // Ordres du ris (reef.js) : place de l'équipier (1 au mât), descente de drisse (m), œillet croché (0 ou 1), bosse reprise (m).
  mate: 0,
  halyard: 0,
  tackHook: 0,
  reefLine: 0,
  reefEase: 0, // 1 : écoute et hale-bas choqués pour la manœuvre
  haul: 0, // 1 : l'équipage tire la bôme vers l'axe à la main, pour empanner
  sprit: 0, // bout-dehors demandé : 0 rentré, 1 sorti
  spiWork: null, // ordres pour le hissage et l'affalage (spi-work.js)
  reefHold: 0, // 1 : l'équipier se tient, rien ne bouge au mât
  ...over,
});

export const TRIMS = ['mainSheet', 'traveller', 'vang', 'cunningham', 'outhaul', 'backstay', 'jibSheet', 'jibCar'];

export function createBoat(over = {}) {
  const c = createControls();
  return {
    x: 0, z: 0, heading: 0,
    u: 0, v: 0, r: 0, // vitesses par rapport à l'eau : avant, tribord, lacet (positif à droite)
    heel: 0, p: 0, // gîte (positive vers tribord) et sa vitesse
    rudder: 0,
    crewSide: 0, // place de l'équipage : -1 bâbord, 1 tribord
    trim: Object.fromEntries(TRIMS.map((k) => [k, c[k]])), // réglages réellement atteints
    side: 1, // bord d'où vient le vent dans les voiles : 1 tribord, -1 bâbord
    reef: createReef(), // état réel du ris (reef.js)
    loose: false, // « Choquer tout » en cours (loose.js)
    sprit: 0, // bout-dehors réel : 0 rentré, 1 sorti
    hands: createHands(), // équipiers au travail sur le spi (spi-rig.js)
    spi: null, // spi d'essai (spinnaker.js), ou null
    boom: 0, // angle de bôme, positif vers tribord
    jibSide: 1, // bord du vent pour lequel le foc est bordé, -1 à 1
    // Mesures, remises à jour à chaque pas.
    tws: 0, twa: 0, aws: 0, awa: 0, // vent réel et apparent à 10 m, angles positifs à tribord
    drive: 0, sideForce: 0, heelMoment: 0, resistance: 0, leeway: 0, // forces en N, moment en N·m
    main: { luff: 0, luffs: [0, 0, 0], stall: 0, twist: 0, boom: 0, push: 0, face: over.side ?? 1 }, // push : moment du vent sur la bôme ; face : côté du vent dans la toile, -1 à 1 ; luffs : faseyement de chaque tranche, de bas en haut, pour l'affichage
    jib: { luff: 0, luffs: [0, 0, 0], stall: 0, twist: 0, load: 1 },
    heave: 0, pitch: 0, // mouvement dans les vagues, pour l'affichage
    sog: 0, cog: 0, // vitesse et route sur le fond
    ...over,
  };
}
