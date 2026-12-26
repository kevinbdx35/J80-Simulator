// Position réelle du soleil au-dessus d'un lieu {lat, lon} en degrés. Formules de l'almanach astronomique, au centième de degré près.
import { DEG } from '../util.js';

const NIGHT = -5; // sous cette hauteur, il fait nuit (degrés)
const LOW = 3.5; // lumière la plus basse d'une sortie de jour (degrés)

/** @returns {azimuth, elevation} en degrés, azimut depuis le nord dans le sens horaire */
export function sunAt({ lat, lon }, now = Date.now()) {
  const phi = lat * DEG;
  const d = now / 86400e3 - 10957.5; // jours depuis le 1er janvier 2000 à midi UTC
  const g = (357.529 + 0.98560028 * d) * DEG;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const tilt = (23.439 - 0.00000036 * d) * DEG;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(l));
  const hour = (280.46061837 + 360.98564736629 * d + lon) * DEG - ra;
  return {
    elevation: Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour)) / DEG,
    azimuth: ((Math.atan2(-Math.sin(hour), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(hour)) / DEG) + 360) % 360,
  };
}

export const isDark = (place, now = Date.now()) => sunAt(place, now).elevation < NIGHT;

/** Soleil d'une sortie de jour : le vrai, ou celui du lever ou du coucher le plus proche s'il fait trop sombre. */
export function daySun(place, now = Date.now()) {
  const step = 5 * 60e3;
  for (let k = 0; k < 160; k++) for (const t of [now - k * step, now + k * step]) {
    const s = sunAt(place, t);
    if (s.elevation >= LOW) return s;
  }
  return sunAt(place, now);
}
