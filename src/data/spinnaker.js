// Spi asymétrique du J/80, amuré au bout-dehors sorti. Modèle provisoire (étape B) : forces du spi établi. Même convention que j80.js, avec une classe de plus :
//   measured : issue d'un essai publié, en mer ou en soufflerie.
export const SPI_SOURCES = {
  orc19: 'ORC VPP Documentation 2019, table 5.7, § 5.2.3 : https://orc2.orc.org/rules/ORC%20VPP%20Documentation%202019.pdf',
  cert: 'Certificat ORC monotype J/80, 2019 : https://data.orc.org/public/od/2019/j80.od.pdf',
  thesis: 'J. Deparday, thèse 2016, mesures en mer sur J/80, fig. 3.21 : https://theses.hal.science/tel-01368071v1/file/Deparday2016_ExperimentalStudiesDownwindSails_FinalThesis.pdf',
  aubin: 'Aubin et al. 2018, Ocean Engineering 169, spi de J/80 en soufflerie, fig. 6 à 9 : https://www.juliendeparday.com/wp-content/uploads/2023/03/Aubin2018_OE_FlappingWT.pdf',
  rules: 'Règles de classe J/80, C.8.3, et leur guide d’application (2014)',
  stepA: 'Décision validée à l’étape A',
};
const doc = (value, unit, source, note = '') => ({ kind: 'documented', value, unit, source, note });
const mes = (value, unit, source, note = '') => ({ kind: 'measured', value, unit, source, note });
const cal = (value, unit, source, note) => ({ kind: 'calibrated', value, unit, source, note });
const est = (value, unit, note) => ({ kind: 'estimated', value, unit, note });

export const SPI_PARAMETERS = {
  area: doc(65, 'm²', 'cert', '64,99 m² ; maximum de jauge 65'),
  lift: doc([[0, 0], [28, 0.0183], [41, 0.735], [50, 0.94666], [60, 1.08342], [67, 1.10494], [75, 1.09059], [100, 0.94709], [115, 0.75337], [130, 0.32287], [150, 0.03587], [170, 0], [180, 0]], '° ; –', 'orc19', 'amure dans l’axe, ombre de la grand-voile comprise ; le point à 0° est ajouté (estimé)'),
  drag: doc([[0, 0.16215], [28, 0.16215], [41, 0.25184], [50, 0.32502], [60, 0.40897], [67, 0.4592], [75, 0.50225], [100, 0.574], [115, 0.59552], [130, 0.50225], [150, 0.38027], [170, 0.30852], [180, 0.287]], '° ; –', 'orc19', 'hors traînée visqueuse et induite ; le point à 0° est ajouté (estimé)'),
  viscous: doc(0.02648, '', 'orc19', 'kpp : traînée visqueuse = kpp × Cl²'),
  measuredWind: est([0.85, -10], '× ; °', 'de l’anémomètre de tête de mât au vent non perturbé, celui du simulateur : correction de premier ordre de la thèse (§ 3.2), calculée à 65° et supposée constante'),
  sideScale: { ...est([0.5, 0.85], '', 'force latérale ÷ table ORC, en dessous du premier angle puis au-dessus du second. 0,5 : mesuré à 57° de vent non perturbé (0,46 à 0,56). 0,85 : choix, estimé ; la mesure donne 0,72 à 89° (0,60 à 0,83), le modèle 0,74'), kinds: ['calibrated', 'estimated'] },
  sideAngles: cal([70, 100], '°', 'stepA', 'bornes de la transition ; entre les deux, 3t² − 2t³'),
  driveScale: cal([1, 1], '', 'thesis', 'poussée ÷ table ORC, plafonnée à 1. En vent non perturbé, la mesure donne 1,26 à 57° et 1,38 à 89°, mais sans grand-voile, alors que la table en contient l’ombre. Mesuré vers 10 nœuds de vent réel : au-delà, extrapolé'),
  driveAngles: est([66, 80], '°', 'bornes de la transition, sans effet quand les deux facteurs sont égaux ; gardées pour les essais de sensibilité'),
  sheetDrive: mes([[-0.92, 0.7675], [-0.74, 0.8289], [-0.46, 0.886], [-0.23, 0.9035], [-0.05, 0.9035], [0, 0.9649], [0.07, 1], [0.18, 0.9561], [0.28, 0.9298], [0.46, 0.886], [0.6, 0.8596]], 'm ; part du maximum', 'aubin', 'poussée à 100° ; écart de 0,06 au plus à 80 et 120°. Lecture à l’œil, ± 0,02'),
  sheetSide: mes([[-0.92, 1.8478], [-0.74, 1.6957], [-0.46, 1.3913], [-0.23, 1.2283], [-0.05, 1.1304], [0, 1.087], [0.07, 1], [0.18, 0.913], [0.28, 0.837], [0.46, 0.7609], [0.6, 0.7283]], 'm ; part de la valeur au meilleur réglage', 'aubin', 'force latérale, mesurée à 100° seulement ; appliquée aux autres angles : estimé'),
  curl: mes([[80, 4.76], [100, 5.45], [120, 6.05]], '° ; m', 'aubin', 'longueur d’écoute où le guindant commence à battre, maquette × 4,6 ; seules les différences comptent'),
  curlSlope: est([0.0345, 0.03], 'm/°', 'prolongement de cette longueur sous 80°, puis au-dessus de 120° : mêmes pentes que les mesures voisines'),
  beyond: est([0.6, 2.6, 0.3], 'm ; m ; part', 'écoute choquée au-delà de 0,6 m : le remplissage passe de 1 à 0,3 entre 0,6 et 2,6 m, puis ne baisse plus. Aucune mesure ; null : inactif'),
  luffed: est([15, 35], '°', 'spi à contre : vide sous le premier angle du vent apparent et de l’autre côté, plein au-delà du second. La table ORC y passe de presque rien (28°) à 0,74 (41°)'),
  byLee: est([190, 215], '°', 'vent passé derrière : le spi se vide entre ces deux angles, comptés depuis l’avant du côté où il est réglé'),
  fillTime: est(3, '', 'temps de gonflage = valeur × √surface / vent apparent'),
  vertical: mes([[0, 0], [66, 0.251], [99, 0.481], [124, 0.544], [137, 0.293], [146, 0.22], [180, 0]], '° ; –', 'thesis', 'force vers le haut, ramenée à 65 m² ; un seul essai à 124°, très dispersé au-delà ; hors de 66 à 146°, prolongé (estimé)'),
  luff: doc(12.2, 'm', 'cert', 'guindant ; dessin seulement'),
  leech: doc(9.9, 'm', 'cert', 'chute ; dessin seulement'),
  foot: doc(7.37, 'm', 'cert', 'bordure ; dessin seulement'),
  half: doc(6.98, 'm', 'cert', 'largeur à mi-hauteur ; dessin seulement'),
  tack: doc(4.8, 'm', 'cert', 'du mât au point d’amure, bout-dehors sorti ; dessin seulement'),
  sprit: doc([0.076, 1.905], 'm', 'rules', 'bout-dehors devant la coque : rentré au plus, sorti (règle C.8.3)'),
  spritTime: est(3, 's', 'étape C : pour le sortir ou le rentrer entièrement, à la main'),
  spritReminder: est(10, 's', 'étape C : bout-dehors sorti sans spi avant de rappeler la règle de classe. Choix d’affichage'),
  setTime: est(6, 's', 'étape B bis : durée pendant laquelle le spi d’essai prend la place du foc, ou la lui rend. Pas une manœuvre'),
  sheetRange: est([3.2, 9.6], 'm', 'étape B bis : course du curseur d’écoute, de bordé à filé ; couvre le faseyement de 45 à 150° et le choqué d’urgence'),
  height: doc(6.43, 'm', 'orc19', '0,565 × 10,073 + franc-bord 0,744, depuis la flottaison'),
  ahead: est(3, 'm', 'centre de poussée devant le centre de gravité ; plausible de 2 à 4'),
  leeward: est(2, 'm', 'centre de poussée sous le vent de l’axe ; plausible de 1 à 3'),
  mainShift: est(1, '', 'le spi fait refuser le vent de la grand-voile autant que le foc : 1 ; pas du tout : 0'),
  // Équipier d'écoute : aucune mesure, tout est estimé.
  best: mes(0.07, 'm', 'aubin', 'écoute au meilleur réglage, depuis le début du faseyement'),
  easeMax: mes(0.6, 'm', 'aubin', 'limite des mesures : en réglage normal, l’équipier ne choque pas plus'),
  easeHeel: est([15, 22], '°', 'gîte ressentie où il commence à choquer, puis où il a tout donné'),
  trimBack: est(12, '°', 'il reborde sous cette gîte'),
  sheetOut: est(1.5, 'm/s', 'écoute filée'),
  sheetIn: est(0.4, 'm/s', 'écoute reprise à la main'),
  emergency: est({ off: 15, heel: 22, hard: 35, extra: 2, rate: 1, calmHeel: 20, calmOff: 15, calm: 1.5 }, '° ; ° ; ° ; m ; m/s ; ° ; ° ; s', 'choqué d’urgence : écart au lof, gîte avec barre en butée, ou gîte seule qui le déclenchent ; longueur filée au plus en plus de celle du moment, vitesse ; gîte, écart et durée du retour au calme'),
  flogging: est(0.1, '', 'Cx de la part vide du spi, qui bat, comme les autres voiles'),
  heelMemory: est(1, 's', 'gîte moyenne à laquelle il se fie, après le retard de l’équipage Régate'),
  sheetStep: est(0.04, 'm', 'écart qu’il laisse'),
  bearAway: est({ heel: [22, 30], angle: 15, back: 15, out: 5, home: 2 }, '° ; ° ; ° ; °/s ; °/s', 'DÉSACTIVÉE depuis l’étape B2 ; abattée demandée au barreur : gîte de début et de plein effet, angle, gîte de retour, vitesses'),
};
export const SPI = Object.fromEntries(Object.entries(SPI_PARAMETERS).map(([k, p]) => [k, p.value]));
