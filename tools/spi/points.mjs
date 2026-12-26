// Points et tolérances de l'étape A, figés avant tout essai du modèle. Ne pas modifier pour améliorer un résultat.
import { SPI } from '../../src/data/spinnaker.js';
export const SPEEDS = [
  // vent réel (nd), angle au vent réel (°), vitesse du guide 2000 (nd, calculée par le constructeur), emploi
  ...[[8, 90, 6.64], [12, 90, 7.17], [8, 110, 6.77], [12, 110, 7.61], [16, 110, 8.10], [8, 120, 6.59], [12, 120, 7.72], [16, 120, 8.35]].map((p) => [...p, 'calage']),
  ...[[6, 90, 6.06], [10, 90, 6.96], [14, 90, 7.36], [6, 110, 6.02], [10, 110, 7.28], [14, 110, 7.88], [20, 110, 8.47], [6, 120, 5.73], [10, 120, 7.21], [14, 120, 8.10], [20, 120, 8.79]].map((p) => [...p, 'contrôle']),
];
export const speedTolerance = (tws) => (tws <= 14 ? 0.25 : 0.4);
export const MEAN_TOLERANCE = 0.1; // écart moyen absolu
/** Fourchettes, sans calage : [vent, angle, guide, certificat]. */
export const RANGES = [6, 8, 10, 12, 14, 16, 20].flatMap((w, i) => [
  [w, 135, [5.03, 5.95, 6.58, 7.08, 7.57, 8.02, 8.81][i], [4.98, 6.08, 6.67, 7.27, 7.96, 8.81, 10.82][i]],
  [w, 150, [3.52, 4.59, 5.34, 5.97, 6.46, 6.88, 7.68][i], [4.23, 5.30, 6.11, 6.59, 7.00, 7.61, 9.68][i]],
]);
/** Forces : coefficients rapportés à `area` m². `delta` : écoute choquée depuis le faseyement (m). `tol` : part de la valeur ; `abs` : écart absolu. */
/** Étape B5 : la mer est mesurée en tête de mât. Ses points sont ramenés au vent non perturbé, celui du simulateur ; tolérances inchangées. */
const [slow, turn] = SPI.measuredWind; const k2 = 1 / slow ** 2;
const upstream = (p) => (p.from !== 'mer' ? p : { ...p, beta: p.beta + turn, ...Object.fromEntries(['x', 'y', 'absY'].filter((k) => k in p).map((k) => [k, p[k] * k2])), ...Object.fromEntries(['rangeX', 'rangeY'].filter((k) => k in p).map((k) => [k, p[k].map((v) => v * k2)])) });
export const RAW_FORCES = [
  { id: 'F1', beta: 66, delta: -0.1, area: 68, x: 0.43, y: 0.43, tol: 0.3, use: 'calage', from: 'mer' },
  { id: 'F2', beta: 99, delta: -0.1, area: 68, x: 0.86, y: 0.43, tol: 0.3, use: 'calage', from: 'mer' },
  { id: 'F3', beta: 124, delta: -0.1, area: 68, x: 0.85, y: 0.26, tol: 0.3, absY: 0.1, use: 'contrôle', from: 'mer' },
  { id: 'F4', beta: 138, delta: -0.1, area: 68, rangeX: [0.12, 0.74], rangeY: [-0.15, 0.5], use: 'fourchette', from: 'mer' },
  { id: 'F5', beta: 80, delta: 0.07, area: 65, x: 1.05, tol: 0.15, use: 'contrôle', from: 'soufflerie' },
  { id: 'F6', beta: 100, delta: 0.07, area: 65, x: 1.14, tol: 0.15, use: 'calage du réglage', from: 'soufflerie' },
  { id: 'F7', beta: 120, delta: 0.07, area: 65, x: 1.11, tol: 0.15, use: 'contrôle', from: 'soufflerie' },
];
export const FORCES = RAW_FORCES.map(upstream);
/** Effet de l'écoute : poussée ÷ poussée maximale (± 0,06), force latérale à 100° (± 0,04, en coefficient mesuré). */
export const SHEET_X = [[80, -0.92, 0.79], [80, 0.5, 0.87], [100, -0.92, 0.77], [100, 0.6, 0.86], [120, -0.92, 0.81], [120, 0.6, 0.9]];
export const SHEET_Y = [[100, -0.92, 0.85], [100, 0.07, 0.46], [100, 0.6, 0.335]];
/** Gîte mesurée (lue sur la figure 3.1), spi seul : [angle apparent, vent apparent (m/s), gîte (°)], ± 6°. */
export const HEELS = [['G1', 64, 7, 20], ['G2', 96, 5.3, 5]].map(([id, a, v, h]) => [id, a + turn, v * slow, h]);
