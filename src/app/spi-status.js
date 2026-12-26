// Spi d'essai : ce que le joueur lit, déduit de l'état réel. Sans DOM : testé tel quel.
import { SPI } from '../data/spinnaker.js';
import { clamp } from '../sim/util.js';

const [IN, OUT] = SPI.sheetRange;

/** Curseur d'écoute, comme les autres : 1 bordée, 0 filée. */
export const sheetToSlider = (length) => clamp((OUT - length) / (OUT - IN), 0, 1);
export const sliderToSheet = (value) => OUT - value * (OUT - IN);

/** État du spi en quelques mots. @param b bateau, spi présent */
export function spiState({ side, spi, loose = false }) {
  if (!spi.want) return 'Se retire';
  if (side !== spi.set) return 'À contre';
  if (spi.on < 1) return 'Se met en place';
  if (loose) return 'Écoute choquée';
  if (spi.open < 0.5) return 'Vide : vent trop de l’avant';
  if (spi.delta > SPI.beyond[0] + 0.1) return 'Se vide : écoute trop choquée';
  if (spi.fill < 0.8) return 'Se gonfle';
  return spi.delta < -0.5 ? 'Porte, écoute trop bordée' : 'Porte';
}
