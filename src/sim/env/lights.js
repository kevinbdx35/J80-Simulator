// Rythme, secteurs et portée des feux, sans Three.js ni DOM.
const MILE = 1852;

/** Le feu est-il allumé à l'instant t (s) ? */
export function lit({ character, group, period }, t) {
  const p = ((t % period) + period) % period;
  if (character === 'Fl') {
    const gap = Math.min(2, period / (group + 1)); // d'un éclat au suivant
    return p < gap * group && p % gap < Math.min(0.7, gap * 0.4);
  }
  if (character === 'Q+LFl') return p < group * 1.2 ? p % 1.2 < 0.45 : p > group * 1.2 + 0.6 && p < group * 1.2 + 2.6; // scintillements puis éclat long
  return true;
}

/** Couleur vue depuis (x, z), ou null hors secteur ou hors portée. */
export function seen(light, x, z) {
  const dx = light.x - x;
  const dz = light.z - z;
  const miles = Math.hypot(dx, dz) / MILE;
  const bearing = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  for (const [from, to, color, range] of light.sectors) {
    const inside = from < to ? bearing >= from && bearing < to : bearing >= from || bearing < to;
    if (inside) return miles <= range ? { color, strength: 1 - 0.55 * (miles / range), miles } : null;
  }
  return null;
}

/** Feu de route d'un bateau selon l'angle sous lequel on le voit : rouge à bâbord, vert à tribord, blanc derrière. */
export function sailingLight(heading, bearingToViewer) {
  let a = (bearingToViewer - heading) % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a < -Math.PI) a += 2 * Math.PI;
  if (Math.abs(a) > (112.5 * Math.PI) / 180) return 'white';
  return a > 0 ? 'green' : 'red';
}
