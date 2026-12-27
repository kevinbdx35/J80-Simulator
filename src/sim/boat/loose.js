// « Choquer tout » : grand-voile, hale-bas, foc déroulé et spi larguent ensemble. Les réglages demandés ne sont pas modifiés : ils sont
// plafonnés, comme pendant une prise de ris, et les voiles les retrouvent aux vitesses normales de l'équipage. Aucune force n'est touchée.
import { SPI } from '../../data/spinnaker.js';
import { easedTrim } from './reef.js';

const furled = (b) => b.spi !== null && b.spi.furl === 1;

/** Ce réglage est-il largué par « Choquer tout » ? Le foc roulé ne l'est pas. */
export const isLoose = (b, key) => b.loose && (key === 'mainSheet' || key === 'vang' || (key === 'jibSheet' && !furled(b)));

/** Réglage à atteindre, plafonné par la prise de ris et par « Choquer tout ». */
export const cappedAim = (b, key, asked) => (isLoose(b, key) ? 0 : easedTrim(b.reef, key, asked));

/** Longueur d'écoute de spi à atteindre (m) : filée jusqu'au bout du curseur, sans jamais rien reprendre, si tout est choqué ou pendant un hissage. */
export const sheetAim = (b) => (b.loose || b.spi.eased ? Math.max(b.spi.order, SPI.sheetRange[1]) : b.spi.order);
