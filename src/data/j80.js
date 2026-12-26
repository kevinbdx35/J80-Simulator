// Paramètres physiques du J/80, quillard à quille fixe lestée. Chaque valeur dit d'où elle vient :
//   documented : lue dans une source publiée (SOURCES) ;
//   estimated  : ordre de grandeur choisi, aucune source propre au J/80 trouvée ;
//   calibrated : réglée pour retrouver un résultat publié, indiqué dans `note`.
// Repère du bateau : x vers l'avant depuis le centre de gravité, y vers tribord, z vers le haut depuis la flottaison.

export const SOURCES = {
  builder: 'Manuel du propriétaire J/80, J Europe : https://yachting.web.cern.ch/documentation/keelboats/files/j80/J80_Owner_Guide_Europe.pdf',
  plan: 'Plan de voilure du même manuel, page A3. Le dessin est étiré de 5 % en hauteur : longueurs à l’échelle de J et E, hauteurs à celle de I, P et du tirant d’eau',
  guide: 'J/80 Owner Guide, J/Boats 2000, diagramme de vitesses p. 11 : https://yachting.web.cern.ch/documentation/keelboats/files/j80/J80_User_Guide.pdf',
  orc: 'Certificat ORC monotype J/80, 2019 : https://data.orc.org/public/od/2019/j80.od.pdf',
  vpp: 'ORC VPP Documentation 2023 : https://orc2.orc.org/rules/ORC%20VPP%20Documentation%202023.pdf',
  rules: 'Modification des règles de classe J/80, 1er juin 2024 (C.4.1) : https://arbitrage.ffvoile.fr/media/wnsdm2pv/j80_crc_2024-06june-01.pdf',
  cem: 'Croissance des vagues selon le vent et la distance, USACE, Coastal Engineering Manual, EM 1110-2-1100, partie II, éq. II-2-36 : https://coastalengineeringmanual.tpub.com/Part-II-Chap2/Part-II-Chap20049.htm',
  north: 'Guide de réglage J/80, North Sails : https://yachting.web.cern.ch/documentation/keelboats/files/j80/North_Sails_Tuning_Guide.pdf',
};

const doc = (value, unit, source, note = '') => ({ kind: 'documented', value, unit, source, note });
const est = (value, unit, note) => ({ kind: 'estimated', value, unit, note });
const cal = (value, unit, note) => ({ kind: 'calibrated', value, unit, note });

export const PARAMETERS = {
  hull: {
    length: doc(8, 'm', 'builder', 'longueur de coque'),
    waterline: doc(6.7, 'm', 'builder'),
    beam: doc(2.5, 'm', 'builder'),
    draft: doc(1.5, 'm', 'builder'),
    mass: doc(1450, 'kg', 'builder', 'déplacement lège, lest de 675 kg compris'),
    wetted: doc(11.89, 'm²', 'orc', 'surface mouillée WS'),
    dynamicLength: doc(6.967, 'm', 'orc', 'LSM0'),
    rightingPerDegree: doc(27, 'kg·m/°', 'orc', 'moment de redressement mesuré à 1°'),
    gravityHeight: doc(-0.076, 'm', 'orc', 'centre de gravité du bateau lège, quille comprise (VCGM)'),
    vanishingAngle: doc(111.7, '°', 'orc', 'limite de stabilité positive'),
    formFactor: doc(1.05, '', 'vpp', 'équation 6.2'),
    // Résistance de vagues divisée par le poids, selon le nombre de Froude.
    residuary: cal([[0, 0], [0.15, 0.0004], [0.2, 0.0011], [0.25, 0.0012], [0.3, 0.0016], [0.35, 0.0053], [0.4, 0.013], [0.45, 0.0363], [0.5, 0.074], [0.6, 0.13], [0.7, 0.16], [1, 0.22]], '', 'diagramme J/Boats, 6 à 20 nœuds au foc, dans la mer de référence'),
    heelDrag: cal(0.15, '1/rad²', 'supplément de traînée de coque à la gîte : le calage le veut faible, sans le fixer précisément (0,05 à 0,4 conviennent)'),
    railUnder: doc(0.0004, '1/°²', 'vpp', 'traînée au-delà de 30° de gîte, équation 6.60'),
    heelYaw: est(260, 'kg', 'la carène gîtée, dissymétrique, pousse le bateau à lofer : moment = valeur × vitesse² × sin(gîte)'),
    addedMassSurge: est(0.06, '', "part de la masse, eau entraînée vers l'avant"),
    addedMassSway: est(0.55, '', "part de la masse, eau entraînée de côté"),
    yawInertia: est(9500, 'kg·m²', 'eau entraînée comprise'),
    rollInertia: est(2500, 'kg·m²', 'mât, quille et eau entraînée compris'),
    rollDamping: est(1100, 'N·m·s', 'coque seule ; quille et voiles amortissent en plus'),
    yawDamping: est([900, 2600], 'N·s ; N·m·s²', 'coque seule : part liée à la vitesse, part quadratique'),
    crossFlow: est([2.6, 1], 'm² ; Cx', 'coque poussée de travers : surface latérale et coefficient'),
  },
  // Quille fixe en plomb, boulonnée sous la coque : aucune partie mobile, donc aucune commande.
  keel: {
    ballast: doc(675, 'kg', 'builder', 'quille à bulbe, comprise dans le déplacement lège'),
    // Contour [x, z], de l'avant de l'emplanture au bord de fuite ; le tirant d'eau est celui du bateau lège.
    profile: doc([[0.82, -0.33], [0.42, -1.43], [0.25, -1.5], [-0.79, -1.45], [-0.27, -1.24], [-0.2, -0.33]], 'm', 'plan'),
    ballastHeight: est(-1, 'm', 'centre de gravité du plomb, entre le voile et le bulbe'),
    bulbWidth: est(0.3, 'm', 'largeur du bulbe, pour le dessin seulement'),
    stall: est(13, '°', "angle de dérive où la quille décroche"),
    effectiveDraft: est(1.42, 'm', 'envergure utile pour la traînée induite'),
    // Multiplicateur de la traînée induite selon la gîte (°), au près seulement ; il s'efface quand la poussée dépasse 0,4 fois la force latérale.
    uprightPenalty: doc([[0, 1.56], [5, 1.25], [10, 1.06], [15, 1]], '', 'vpp', 'figure 6.9'),
    uprightFade: doc([0.3, 0.4], '', 'vpp', '0,4 : § 6.5 ; début du fondu à 0,3 : choisi'),
    centerDepth: doc(0.645, 'm', 'vpp', "0,43 × tirant d'eau, équation 4.29"),
    x: est(0.75, 'm', 'centre de poussée : quart avant de la quille (0,42 m sur le plan), avancé par la coque'),
  },
  rudder: {
    // Contour [x, z] de la partie immergée, sur le plan. Le safran pivote sur son bord avant.
    profile: doc([[-3.8, 0], [-3.8, -0.98], [-4.07, -0.98], [-4.15, 0]], 'm', 'plan'),
    liftSlope: est(3.6, '1/rad', ''),
    stall: est(21, '°', ''),
    maxAngle: est(35, '°', 'débattement utile'),
    rate: est(50, '°/s', 'vitesse de la main à la barre, joueur compris'),
    wash: est(0.6, '', 'part de la dérive encore sentie derrière la quille'),
    ventilation: est([32, 58], '°', "gîte où le safran commence à prendre l'air, puis ne tient presque plus"),
  },
  // Barreur automatique : correction de son erreur moyenne de cap.
  helm: {
    learnRate: est(0.15, '1/s', 'erreur moyenne corrigée en 7 s environ'),
    learnWithin: est(15, '°', "au-delà, c'est un changement de cap, pas une erreur à corriger"),
    maxBias: est(8, '°', 'environ 18° de barre au plus'),
  },
  // Virement automatique : vitesse à avoir avant de lofer, dosage de la barre et constat d'échec.
  tack: {
    need: est([[15, 1.5], [18, 2.5], [20, 3.7], [22, 5], [25, 6]], 'nd ; nd', 'vitesse pour réussir, selon le vent réel ; mesurée dans le simulateur, vitesse de départ imposée, 12 essais par cas'),
    needReefing: est([[10, 0], [15, 4.5]], 'nd ; nd', 'au moins cette vitesse si la grand-voile est choquée pour un ris en cours ; mesurée à 8, 15, 20 et 25 nœuds'),
    windMemory: est(15, 's', 'moyenne du vent sur laquelle il juge sa vitesse : une risée ne suffit pas à le faire abattre'),
    gatherAngle: est(60, '°', "allure où il reprend de la vitesse, avant de virer ou après un échec"),
    gatherMax: est(10, 's', 'au-delà, il tente quand même'),
    recoverMax: est(20, 's', "au-delà, il reprend le près quelle que soit la vitesse"),
    bladeAngle: est(15, '°', "incidence de l'eau sur le safran en virant ; il décroche à 21°"),
    refusal: est(4, '°', "le bateau s'éloigne d'autant du vent alors qu'on barre pour virer : virement manqué"),
    attempt: est(30, '°', "à la barre, plus près du vent que cet angle, c'est une tentative de virement"),
    regain: est(5, 's', "barre à fond pour revenir à un cap de l'autre côté du vent, sans y arriver : au-delà, il vire pour de bon"),
    slow: est(0.6, '', 'part de la vitesse normale au près, sous laquelle un virement peut être manqué'),
    closeHauled: doc([[6, 4.5], [8, 5.36], [10, 5.75], [12, 5.98], [14, 6.11], [16, 6.19], [20, 6.2]], 'nd ; nd', 'guide', 'courbes à 45° ; à 6 nœuds, valeur prolongée'),
  },
  // Équipage de niveau Régate : aucune mesure trouvée sur de vrais équipages, tout est estimé. Ces retards ne concernent que les aides.
  regate: {
    helmDelay: est(0.25, 's', 'temps de réaction du barreur'),
    helmZone: est(1, '°', 'écart de cap qu’il ne corrige pas'),
    heelDelay: est(0.7, 's', "avant que l'équipage réagisse à la gîte"),
    heelMemory: est(3, 's', 'gîte moyenne à laquelle il se fie : plus court, il entretient le roulis'),
    heelFull: est(16, '°', "gîte qui l'envoie au rappel complet, à 1° près"),
    heelStep: est(4, '°', 'écart de gîte qui mérite de changer de place'),
    fullFrom: est(0.9, '', 'part du rappel à partir de laquelle il va au rappel complet'),
    tackAt: est(10, '°', "virement commandé : il traverse quand l'angle au vent réel tombe sous cette valeur"),
    gybeBoom: est(45, '°', "empannage commandé : il traverse quand la bôme est ramenée à cet angle, ou que le vent passe l'arrière"),
    gybePlace: est(0.5, '', "part du rappel qu'il vise au moins sur le nouveau bord après un empannage"),
    trimDelay: est(0.5, 's', 'avant de toucher un réglage'),
    angleMemory: est(0.5, 's', "moyenne de l'angle du vent"),
    windMemory: est(4, 's', 'moyenne de la force du vent'),
    sheetStep: est(0.02, '', "écart d'écoute qu'il corrige, en part de la course"),
    byTheLee: est([25, 2], '° ; s', "grand-voile restée au vent : au-delà de cet angle passé l'arrière (vent apparent), et après ce temps, il tire la bôme sur l'autre bord"),
    slowStep: est(0.08, '', 'écart des réglages lents qui mérite de les reprendre ; un seul à la fois'),
  },
  crew: {
    mass: est(328, 'kg', 'quatre équipiers de 82 kg'),
    maxMass: doc(350, 'kg', 'rules', 'poids maximal, sans limite de nombre'),
    arm: est(1.05, 'm', 'deux au rappel à 1,22 m, deux à 70 % du demi-bau (répartition du VPP ORC, § 4.4.3)'),
    height: doc(0.71, 'm', 'vpp', '0,05 × LSM0 + 0,36, équation 4.3'),
    rate: est(0.45, '1/s', "l'équipage traverse le cockpit en 4,4 s environ, joueur compris"),
  },
  main: {
    area: doc(21, 'm²', 'builder'),
    luff: doc(9.14, 'm', 'builder', 'P'),
    foot: doc(3.81, 'm', 'builder', 'E'),
    boomHeight: doc(2.044, 'm', 'orc', 'BAS 1,300 + franc-bord au mât 0,744'),
    // Trois tranches de même hauteur. Parts de surface tirées des largeurs du certificat (E, MQW, MHW, MTW, MUW, MHB).
    shares: doc([0.49, 0.35, 0.16], '', 'orc'),
    levels: doc([0.16, 0.48, 0.79], '', 'orc', "centre de chaque tranche, en part du guindant"),
    girths: doc([[0, 3.81], [0.25, 3.24], [0.5, 2.48], [0.75, 1.45], [0.875, 0.79], [1, 0.16]], 'part du guindant ; m', 'orc', 'E, MQW, MHW, MTW, MUW, MHB'),
    x: est(1.26, 'm', 'mât sur le plan, depuis le centre de gravité supposé'),
    center: est(0.4, '', 'centre de poussée, en part de la corde'),
    parasitic: doc(0.0138, '', 'vpp', 'kpm, tableau 5.1'),
    baseDrag: doc(0.023, '', 'vpp', 'Cd0 à 12° de vent apparent, tableau 5.1, coefficients bas'),
    camber: est({ low: [0.15, 0.055], mid: [0.14, 0.07], top: [0.125, 0.055] }, '', 'creux relatif, réglages mous puis étarqués'),
  },
  // Un seul ris. Documenté : son existence, le crochet d'amure, une bosse, la drisse au mât. Estimé : tout le reste.
  reef: {
    height: est(1.2, 'm', "minimum de la jauge (G.3.3), pris comme position provisoire : la hauteur réelle dépend du voilier"),
    boomSag: est(0, 'm', "descente de la bôme, drisse mollie : la balancine est documentée (`guide`, « Boom Lift »), sa hauteur de retenue ne l'est pas ; bôme supposée soutenue sans s'abaisser"),
    boomAboveDeck: doc(1.3, 'm', 'orc', 'BAS'),
    foretriangle: doc(9.563, 'm', 'orc', 'IG'),
    maxDrop: est(1.35, 'm', 'descente la plus basse utile pour crocher'),
    hookSlack: est(0.1, 'm', "mou nécessaire pour passer l'œillet sur le crochet"),
    luffSlack: est(0.08, 'm', 'mou qui suffit à détendre tout le guindant ; plus petit que hookSlack'),
    leechSlack: est(0.35, 'm', 'mou qui suffit à lâcher toute la chute'),
    seatDrop: est(0.3, 'm', "descente au-delà de laquelle bordure et cunningham n'ont plus d'effet"),
    luffTension: est(0.5, 'part du cunningham à fond', "effet du guindant étarqué sous ris. Milieu d'un intervalle inconnu : 0, la drisse n'avance pas le creux ; 1, elle vaut un cunningham à fond. Aucune mesure sur J/80 ; valeur non calée sur la vitesse"),
    flap: est([0.3, 0.6], '', 'part de la force perdue quand le guindant, puis la chute, sont lâches'),
    bagCamber: est([0.05, 0.04], '', 'creux ajouté par un guindant, puis une chute lâches'),
    bagDraft: est(0.1, '', 'recul du creux quand le guindant est lâche'),
    bagTwist: est(14, '°', 'chute lâche : le haut de la voile s’ouvre'),
    lower: est(0.25, 'm/s', 'drisse mollie à la main'),
    hoist: est(0.15, 'm/s', 'drisse hissée à la main'),
    pull: est(0.12, 'm/s', 'bosse reprise, à la hauteur de l’œillet ; manœuvrée au mât par le même équipier : supposé, aucune source'),
    ease: est(0.4, 'm/s', 'bosse larguée'),
    hookRate: est(0.25, '1/s', 'crocher ou décrocher prend 4 s'),
    walk: est(0.17, '1/s', 'du rappel au mât en 6 s environ'),
    easedSheet: est(0.35, '', "écoute de grand-voile pendant la manœuvre : bôme libre jusqu'à 41°"),
    easeOut: est(1, '1/s', 'écoute et hale-bas choqués'),
    easeBack: est(0.17, '1/s', "rendus en 6 s, le temps que l'équipier regagne le rappel"),
    stopHeel: est(35, '°', "l'équipier se tient. Au-dessus de la gîte de route (32° au près par 25 nœuds) ; barre lâchée, l'équilibre sous foc seul (34 à 36°) peut l'arrêter jusqu'à ce que quelqu'un reprenne la barre"),
    resumeHeel: est(30, '°', "l'équipier reprend"),
    leanFade: est(1, '°/s', 'baisse de la gîte de pointe retenue : évite les reprises entre deux coups de roulis'),
    boomSwing: est(0.5, 'rad/s', 'bôme qui balaie'),
    mateHeight: est(1.8, 'm', "hauteur du centre de gravité de l'équipier debout sur le roof, au-dessus de l'eau"),
    mateMass: est(82, 'kg', 'un équipier sur quatre, seul au mât : supposé, aucune source'),
  },
  jib: {
    area: doc(14, 'm²', 'builder', 'solent'),
    luff: doc(9.3, 'm', 'orc', 'HLU'),
    foot: doc(2.95, 'm', 'orc', 'HLP'),
    tackHeight: est(1, 'm', "point d'amure au-dessus de l'eau"),
    shares: doc([0.555, 0.333, 0.112], '', 'orc', 'triangle coupé en trois tranches'),
    levels: doc([0.15, 0.47, 0.78], '', 'orc'),
    x: est(4.22, 'm', "étai sur le plan, depuis le centre de gravité supposé"),
    center: est(0.4, '', ''),
    parasitic: doc(0.016, '', 'vpp', 'kpj, tableau 5.4'),
    baseDrag: doc(0.032, '', 'vpp', 'Cd0 entre 15 et 20°, tableau 5.4'),
    camber: est({ low: [0.15, 0.085], mid: [0.145, 0.1], top: [0.125, 0.09] }, '', 'creux relatif'),
    sheeting: est([10, 65], '°', "angle de la bordure, foc bordé puis choqué en grand"),
    // Foc déventé par la grand-voile : rapport entre la portance du tableau 5.4 et son maximum, selon le vent apparent.
    blanket: doc([[0, 1], [50, 1], [60, 0.86], [100, 0.28], [150, 0.03], [180, 0.03]], '° ; part', 'vpp', 'tableau 5.4'),
    crossTime: est(2.4, 's', "pour passer le foc d'un bord à l'autre"),
  },
  sails: {
    normalForce: doc(1.345, '', 'vpp', 'grand-voile plein vent arrière, tableau 5.1'),
    lift: cal([0.92, 3.4], '', 'portance maximale = a + b × creux : 1,36 pour 13 % de creux, comme le tableau 5.1 (1,35 à 1,43)'),
    idealAngle: est([11.5, 60], '° ; ° par unité de creux', 'incidence de portance maximale'),
    stallWidth: est(13, '°', 'passage progressif au décrochage complet'),
    edgeWidth: est(30, '°', "derniers degrés d'incidence où la force s'efface, quand le vent longe la voile depuis la chute"),
    draftPosition: est(0.42, '', 'position idéale du creux, en part de la corde'),
    draftBlown: est(0.0011, '1/(m/s)²', 'recul du creux avec la force du vent'),
    effectiveHeight: cal(11.6, 'm', 'hauteur utile du gréement pour la traînée induite ; diagramme J/Boats au près'),
    // Traînée des voiles selon la part de leur portance maximale : l'aplatissement et l'ouverture coûtent.
    depowerDrag: doc([[0.55, 1.06], [0.6, 1.055], [0.65, 1.048], [0.7, 1.035], [0.75, 1.02], [0.8, 1.008], [0.85, 1.002], [0.9, 1], [0.95, 1.004], [1, 1.06]], '', 'vpp', 'fcdmult, § 5.4.3'),
    upwash: est(3, '°', 'la grand-voile fait adonner le vent du foc'),
    downwash: est(6, '°', 'le foc fait refuser le vent de la grand-voile'),
    gradient: est(0.11, '', 'le vent forcit avec la hauteur : (z / 10 m)^exposant'),
    flogging: est(0.1, '', 'Cx ajouté par une voile qui bat'),
  },
  // Gréement, dans le repère des plans : z vers l'arrière depuis le milieu de la coque, hauteurs depuis la flottaison sauf mention.
  // La physique en tire l'angle où la bôme touche les haubans, et le dessin les place : une cote mesurée sur un vrai bateau se corrige ici seulement.
  rig: {
    mastZ: doc(-1.035, 'm', 'plan', 'pied de mât, J = 2,90 m'),
    mastFoot: doc(1.11, 'm', 'plan', 'emplanture sur le roof'),
    mastLength: doc(10.3, 'm', 'plan'),
    mastRake: doc(0.061, 'rad', 'plan', 'quête'),
    hounds: doc(9.28, 'm', 'plan', "capelage de l'étai et des galhaubans, le long du mât"),
    spreaderHeights: doc([3.41, 6.6], 'm', 'plan', 'le long du mât'),
    spreaderLow: doc(0.73, 'm', 'plan', 'longueur du premier étage, plan de pont A2'),
    spreaderHigh: est(0.52, 'm', 'longueur du second étage'),
    spreaderSweep: doc(0.35, '', 'plan', 'recul des barres de flèche, en part de leur longueur, plan de pont A2'),
    chainplateZ: doc(-0.785, 'm', 'plan', 'cadène du galhauban'),
    chainplateHeight: doc(0.7766, 'm', 'plan', 'livet et 2 cm de ferrure'),
    chainplateHalf: est(1.03, 'm', "du galhauban à l'axe du bateau : aucun plan ne le montre, à mesurer"),
    lowerHalf: est(0.98, 'm', "du bas-hauban à l'axe du bateau : aucun plan ne le montre, à mesurer"),
    lowerBack: est(0.04, 'm', 'recul de la cadène du bas-hauban sur celle du galhauban'),
    lowerDrop: est(0.05, 'm', 'attache du bas-hauban, sous les barres de flèche'),
    boomHeight: doc(0.934, 'm', 'orc', "axe du vit-de-mulet au-dessus de l'emplanture"),
    boomLength: doc(3.86, 'm', 'plan'),
    boomDrop: doc(0.2, 'm', 'plan', "le bout de la bôme est plus bas que le vit-de-mulet"),
    boomRadius: est(0.05, 'm', 'rayon de la bôme'),
    gooseneckBack: est(0.06, 'm', "axe de rotation de la bôme, derrière l'axe du mât"),
    contactWidth: est(2.5, '°', 'derniers degrés où la bôme ralentit en appuyant sur les haubans'),
  },
  trim: {
    sheetOpen: est(82, '°', "ouverture que donnerait l'écoute filée en grand s'il n'y avait pas de haubans ; la butée vient de rig.js"),
    boomHaul: est(0.6, 'rad/s', "bôme tirée à la main pour empanner ; `north` décrit le geste à deux, pas sa vitesse"),
    travellerThrow: doc(0.5, 'm', 'north', 'chariot jusqu’à 50 cm au vent de l’axe'),
    travellerRadius: est(3.2, 'm', 'du vit-de-mulet au rail'),
    twist: est({ closed: 5, sheet: 24, backstay: 6, cunningham: 3 }, '°', 'vrillage de la grand-voile : chute fermée, puis supplément par réglage'),
    jibTwist: est({ closed: 6, car: 11, sheet: 14 }, '°', 'vrillage du foc'),
    // North décrit des gestes, pas des pourcentages : les vents viennent du guide, les parts de course sont estimées.
    north: est({
      backstay: [[6, 0], [8, 0.15], [12, 0.45], [16, 0.75], [20, 1]], // léger à 8, cintrage maximal à 20
      cunningham: [[8, 0], [12, 0.3], [16, 0.7], [20, 1]], // libre à 8, petits plis à 12, plus de pli à 16, à fond au-delà de 20
      vang: [[7, 0], [14, 0.2], [16, 0.6], [20, 1]], // à peine repris de 8 à 14, tendu de 16 à 20, à fond au-delà
    }, 'nœuds ; part de la course', 'au près, selon le vent réel ; `north` ne précise pas réel ou apparent'),
    rates: est({ mainSheet: [0.45, 0.3], traveller: [0.9, 0.9], vang: [0.25, 0.25], cunningham: [0.25, 0.25], outhaul: [0.25, 0.25], backstay: [0.25, 0.25], jibSheet: [0.45, 0.3], jibCar: [0.25, 0.25] }, '1/s', 'vitesse pour choquer, puis pour border, en part de la course ; joueur compris'),
  },
  windage: {
    front: est(2, 'm²', 'Cx × surface de face : coque, mât, gréement, équipage'),
    side: est(6, 'm²', 'Cx × surface de côté'),
    height: est(1.6, 'm', 'hauteur moyenne'),
  },
  sea: {
    // Hauteur des cinq vagues de waves.js : une part fixe, plus une part qui croît avec le vent moyen, puis un plafond. Choisi, pas mesuré.
    // Repère : loi publiée de croissance des vagues (`cem`), exposants à vérifier. La mer du jeu y correspond à 18 à 25 km d'eau libre de 12 à 20 nœuds, 11 km à 25.
    // Valable de 8 à 20 nœuds, comme ordre de grandeur. Au-delà, la mer ne grossit plus : elle est sans doute trop calme.
    growthWind: est([4, 20], 'nd', 'vent moyen où la mer commence à grossir, puis où elle plafonne'),
    growth: est([0.55, 1.05], '', 'part fixe, puis part ajoutée au plafond ; hauteur significative de 0,36 m à 8 nœuds, 0,70 m à 20'),
    addedResistance: cal(0.35, '', 'environ 80 N au près par 12 nœuds, comme la mer de référence (formule ORC 6.62)'),
    rollCoupling: est(0.5, '', 'part de la pente des vagues transmise à la gîte'),
  },
};

/**
 * Mer supposée par les vitesses publiées. Les courbes J/Boats viennent du programme IMS 2000, qui compte la résistance
 * des vagues depuis 1990 (`vpp`, § 6.8). Facteur de mer : courbe « 1999 » de la figure 6.13, lue sur le graphique.
 * `newtons` : formule 6.62 pour le J/80, en unités anglo-saxonnes (interprétation), à 25 % près.
 */
export const REFERENCE_SEA = { state: [[0, 0], [4, 0.8], [6, 1.95], [8, 4.25], [10, 7.65], [12, 11.1], [14, 13.8], [16, 16], [30, 30]], newtons: 10.5 };

/** Les seules valeurs numériques, telles que le calcul les utilise. */
export const J80 = Object.fromEntries(
  Object.entries(PARAMETERS).map(([group, items]) => [group, Object.fromEntries(Object.entries(items).map(([k, p]) => [k, p.value]))]),
);

/** Vitesses publiées au foc, sans spi (nœuds) : [vent réel, angle au vent réel, vitesse]. Lues sur les courbes vectorielles de `guide`, p. 11. */
export const JIB_POLAR = [
  [6, 52, 4.96], [6, 60, 5.23], [6, 75, 5.45],
  [8, 45, 5.36], [8, 52, 5.74], [8, 60, 6.03], [8, 75, 6.27],
  [10, 45, 5.75], [10, 52, 6.13], [10, 60, 6.44], [10, 75, 6.75],
  [12, 45, 5.98], [12, 52, 6.34], [12, 60, 6.64], [12, 75, 7.07], [12, 90, 7.14],
  [14, 45, 6.11], [14, 52, 6.46], [14, 60, 6.77], [14, 75, 7.25], [14, 90, 7.5],
  [16, 45, 6.19], [16, 52, 6.53], [16, 60, 6.84], [16, 75, 7.37], [16, 90, 7.78], [16, 100, 7.69],
  [20, 45, 6.2], [20, 52, 6.58], [20, 60, 6.93], [20, 75, 7.54], [20, 90, 8.06], [20, 100, 8.2],
];
