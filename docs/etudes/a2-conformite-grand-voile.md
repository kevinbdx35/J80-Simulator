# A2 — Conformité géométrique de la grand-voile : rapport d'étude

Étude du 28 décembre 2026, sur le chantier de la branche `finition`. Étude seulement : aucune variante n'est intégrée.

**Conclusion : je ne peux recommander aucune géométrie.** Les trois mesures réelles n'existent pas ; je ne les ai ni inventées ni remplacées. L'étude fournit en revanche les textes vérifiés, le protocole de mesure et une grille qui dira, une fois les mesures faites, quelle variante elles désignent. Rien n'a été modifié dans le dépôt.

## Contrôle préalable

- Branche `finition`, commit `d2c77c9`, neuf fichiers en attente : conforme.
- `spinnaker.js` : identique à la variante D.
- Fichiers de grand-voile (`sails.js`, `dimensions.js`, `cloth.js`, `sail-paint.js`) : identiques à la copie V0 de l'étude précédente.
- `src/sim`, `src/data`, tests, documents, `package.json` : identiques à `d2c77c9`.
- `docs/bilan-projet.md` et `docs/validation-ris.md` lus en entier. Ils ne parlent pas de la conformité de la grand-voile : pas de contradiction, mais un sujet absent.

**Trois points à vous signaler :**
- **Mesure 1 :** la mesure réglementaire de la chute ne se fait pas sur une voile hissée (voir ci-dessous).
- **Tableau précédent :** la colonne V4 était calculée pour une chute de 9,770 m, pas 9,780. Les deux figurent ci-dessous.
- **Têtière :** le certificat ORC donne 0,160 m, la règle de classe 152 mm au plus. C'est l'origine des 160 mm du dessin.

## 1. Références réglementaires vérifiées

| Texte | Édition | En vigueur |
|---|---|---|
| [Règles de classe J/80](https://j80.org/class-rules) | « Effective Date: 01 June 2024 », statut « Approved » | Toujours l'édition publiée par la classe au 28 décembre 2026 |
| [Equipment Rules of Sailing](https://www.sailing.org/inside-world-sailing/rules-regulations/equipment-rules-of-sailing/) (ERS) | 2025-2028 | Du 1er janvier 2025 au 31 décembre 2028 |

Le texte des ERS a été lu sur [une copie du PDF](https://regattanetwork.com/clubmgmt/regatta_uploads/27815/EquipmentRulesofSailing20252028v.2.pdf) ; je n'ai pas trouvé le lien direct sur le site de World Sailing.

**Règles de classe (ce que la voile doit respecter)**

| Article | Formulation | Nature |
|---|---|---|
| G.3.3 | « Leech length … Max … 9780 mm » | Maximum |
| G.3.3 | « Top width … Max … 152 mm » ; quart 3 239, mi-hauteur 2 477, trois-quarts 1 448 | Maximums |
| G.3.3 | Point de drisse → axe du gousset du haut : min 1 970 mm ; point d'écoute → axe du gousset du bas : min 1 930 mm | Minimums |
| G.3.2 (c) | La chute ne dépasse pas la droite du point arrière de têtière au bord supérieur du gousset du haut, ni celle du point d'écoute au bord inférieur du gousset du bas | Interdiction |
| C.8.1, C.8.2 | Distance entre marques du mât 9 144 mm ; marque de bôme 3 810 mm | Maximums, sur les espars |
| C.10.2 (b) | Le point visible le plus haut de la voile ne dépasse pas le bas de la marque haute ; la chute ne coupe pas la bôme en arrière de la marque | Règle d'usage, voile montée |
| G.2.1 (b) | La voile doit être conforme aux règles en vigueur lors de sa mesure initiale | — |

La classe ne limite ni le guindant ni la bordure de la voile elle-même, seulement sa position entre les marques.

**ERS (comment on mesure)**

| Article | Contenu |
|---|---|
| G.7.2 | Longueur de chute : distance entre le point de drisse et le point d'écoute |
| G.4.2 (a) | Point de drisse : intersection du guindant prolongé et de la perpendiculaire au guindant passant par le point le plus haut |
| G.4.1 | Point d'écoute : intersection de la bordure et de la chute, prolongées |
| H.5.4 | Coin arrondi ou échancré : on prolonge les bords, au besoin avec une latte souple |
| H.3.3 | Sauf mention contraire, une mesure est la plus courte distance entre les points |
| H.5.1 | Voile sèche, **détachée des espars**, lattes retirées, tension juste suffisante pour effacer les plis sur la ligne mesurée |

- **Configuration :** toutes les cotes de G.3.3 se mesurent voile à plat. Seule C.10.2 (b) s'apprécie voile montée.
- **Tolérance :** aucune, ni dans les règles de classe ni dans les ERS (le mot n'y figure pas).
- **Marge de sécurité :** ce n'est pas une notion réglementaire. Toute marge serait un choix de dessin.

## 2. Les trois mesures et leur méthode

Écart entre variantes à départager : 11 cm au bout de bôme (1,6°) entre V0/V2 et V1/V3, 11 cm de drisse pour V4. Il faut donc viser ±1 cm sur la chute et ±2 cm sur les deux autres.

**Mesure 1 — Longueur de chute**
- **Méthode réglementaire :** voile à plat au sol, lattes retirées, ruban tendu du point de drisse au point d'écoute, chacun construit en prolongeant les bords.
- **À ne pas confondre :** le bord courbe (4 mm de moins dans le dessin) ; la distance sur voile hissée, faussée par la tension d'écoute et la courbure du mât.
- **Incertitude attendue :** ±5 à 10 mm, surtout sur la construction des deux points.
- **Autre voie :** la fiche de mesure de la voile, ou la cote du voilier.

**Mesure 2 — Hauteur des deux bouts de bôme**
- **Points :** dessus de la bôme au ras du mât, et dessus de la bôme à la marque arrière.
- **Repère :** le pont n'est pas plan (roof devant, cockpit derrière). Je propose le livet au droit de chaque point, bateau à flot, à plat, sans équipage. Le certificat ORC donne 1,300 m au vit-de-mulet avec ce repère.
- **État du gréement :** voile hissée à sa tension de course, point d'écoute à la marque, bôme dans l'axe, écoute bordée comme au près par 10 à 12 nœuds, hale-bas et pataras mous. C'est le réglage décrit par le guide North.
- **Contrôle indépendant de l'assiette :** un niveau numérique posé sur l'arrière du mât puis sur la bôme donne directement l'angle mât-bôme. ±0,3° équivaut à ±2 cm au bout de bôme.
- **Incertitude :** ±2 cm par hauteur ; davantage si le bateau bouge.

**Mesure 3 — Position de la têtière**
- **Référence :** bord inférieur de la marque haute, côté arrière du mât.
- **Méthode :** hisser jusqu'à amener le haut de la têtière à la marque (observation aux jumelles), marquer la drisse au taquet ; reprendre la tension de course, mesurer le déplacement du repère.
- **Tension de drisse :** celle du près par 10 à 12 nœuds, plis du guindant presque effacés.
- **Incertitude :** ±1 à 2 cm (allongement de la drisse, lecture à 10 m de haut).
- **Conséquence :** chaque centimètre d'écart autorise 1 cm de descente de plus au bout de bôme, à chute égale.

## 3. Données réellement disponibles

| Donnée | Valeur | Nature |
|---|---|---|
| Chute maximale | 9,780 m | Documentée, règle de classe |
| Marques de mât et de bôme | 9,144 m et 3,810 m | Documentées |
| Vit-de-mulet au-dessus du livet | 1,300 m | Documentée, certificat ORC 2019 |
| Point d'écoute à la marque dès 10-12 nœuds | « all the way out to the black band » | Documentée, guide North |
| Descente du bout de bôme | 20 cm (18 à 22) | Mesurée sur le plan du manuel, qui dessine lui-même une chute hors jauge |
| Descente du bout de bôme, trois photos | 21, 26 et 7 cm, fourchettes de ±9 à ±13 cm | Estimée |
| Têtière sous la marque, deux photos | 18 et 4 cm | Estimée |
| Quête du mât | 0,061 rad au plan ; environ 0,072 d'après l'essai des voileries | Documentée / calculée |
| **Chute d'une voile réelle** | — | **Absente** |
| **Hauteur réelle des bouts de bôme** | — | **Absente** |
| **Écart réel de têtière** | — | **Absent** |

## 4. Tableau comparatif V0 à V4

Toutes les valeurs sont **calculées** sur le gabarit du dessin, avec les définitions des ERS ; elles ont été recalculées aujourd'hui à l'identique.

| | V0 actuelle | V1 bôme relevée | V2 chute redressée | V3 = V1 + V2 | V4 (9,780) | V4 (9,770) |
|---|---|---|---|---|---|---|
| Chute (max 9,780 m) | 9,883 ✗ | 9,780 | 9,883 ✗ | 9,780 | 9,780 | 9,770 |
| Dépassement du segment bas | 5,2 mm ✗ | 5,2 mm ✗ | 0 | 0 | 0 | 0 |
| Segment haut (G.3.2 c) | conforme | conforme | conforme | conforme | conforme | conforme |
| Largeur de tête (max 152 mm) | 160 ✗ | 160 ✗ | 160 ✗ | 160 ✗ | 160 ✗ | 160 ✗ |
| Guindant (m) | 9,150 | 9,150 | 9,150 | 9,150 | 9,038 | 9,027 |
| Bordure (m) | 3,815 | 3,811 | 3,815 | 3,811 | 3,815 | 3,815 |
| Surface (m²) | 21,11 | 21,04 | 21,11 | 21,04 | 20,85 | 20,83 |
| Latte basse (min 1,930 m) | 1,965 | 1,943 | 1,967 | 1,945 | 1,945 | 1,943 |
| Drisse → latte haute (min 1,970 m) | 2,323 | 2,303 | 2,323 | 2,303 | 2,303 | 2,301 |
| Descente du bout de bôme | 20 cm | 9,1 cm | 20 cm | 9,1 cm | 20 cm | 20 cm |
| Écoute au-dessus de l'axe de bôme | 5 cm | 5 cm | 5 cm | 5 cm | 5 cm | 5 cm |
| Écart dessin / physique | aucun | 11 cm au bout de bôme | aucun | 11 cm | aucun | aucun |

**Conséquences sur le gréement** (reprises du rapport précédent, non recalculées ; celles de V1 sont déduites de V3, qui a la même bôme)

| | V0, V2 | V1, V3 | V4 |
|---|---|---|---|
| Bôme – pataras | 72 cm | 70 cm | 72 cm |
| Bôme – filières et balcon | 70 cm | 76 cm | 70 cm |
| Chute – pataras | 14 cm | 14 cm | 8 cm |
| Hale-bas | 121 cm | 123 cm | 121 cm |
| Écoute, de la bôme au rail (attache estimée) | 130 cm | 139 cm | 130 cm |

**Hypothèses propres à chaque variante**
- **V0, V2 :** aucune, mais elles gardent une chute hors jauge.
- **V1, V3 :** voile hissée jusqu'à la marque, quête de 0,061 rad, bôme plus haute que le plan. Aucune n'est démontrée.
- **V4 :** têtière 11 cm sous la marque (12 cm pour 9,770). Non démontré.

## 5. Conformités et non-conformités établies

- **Non conforme, certain :** chute de V0 et V2 (+103 mm) ; segment bas de V0 et V1 (+5,2 mm) ; largeur de tête de **toutes** les variantes (+8 mm).
- **Conforme, certain :** segment haut, largeurs au quart, à mi-hauteur et aux trois-quarts, position des deux lattes extrêmes, dans toutes les variantes.
- **Écart d'usage :** dans V0 à V3, le point de drisse dépasse de 6 mm la distance entre marques (C.10.2 b), si le point d'amure est à la marque basse.
- **Têtière :** la ramener à 152 mm ne change ni la chute ni les autres cotes (surface −0,005 m²). Cette correction ne dépend d'aucune des trois mesures.

## 6. Grille de lecture des mesures

Descente du bout de bôme (cm) que le gabarit exige, selon la chute et l'écart de têtière, quête 0,061 rad :

| Chute | Têtière à la marque | 4 cm dessous | 8 cm | 12 cm | 18 cm |
|---|---|---|---|---|---|
| 9,78 m | 9,1 | 13,0 | 16,9 | 20,8 | 26,6 |
| 9,76 m | 6,9 | 10,9 | 14,8 | 18,7 | 24,5 |
| 9,74 m | 4,8 | 8,7 | 12,6 | 16,5 | 22,4 |
| 9,70 m | 0,6 | 4,5 | 8,4 | 12,3 | 18,2 |

- **Lecture :** 1 cm de chute déplace le bout de bôme d'environ 1,1 cm ; 1 cm de têtière, d'environ 1 cm.
- **Quête :** avec 0,072 rad, toutes les cases augmentent d'environ 4 cm. La quête réelle devient donc une quatrième inconnue.
- **Incompatibilité établie :** une bôme à 20 cm, une voile à la marque et une chute dans la jauge ne peuvent pas coexister. V0 et V2 ne décrivent donc aucun J/80 jaugé, quelles que soient les mesures.
- **Photos :** la n° 1007 (têtière 18 cm, bôme 21 cm) est cohérente avec la grille ; la GBR 991 (4 cm, 26 cm) ne l'est qu'avec une quête plus forte. Elles ne tranchent pas.

## 7. Recommandation

- **Pas de choix entre V1, V3 et V4 :** chacune suppose une valeur que seules les mesures donneront. La géométrie réelle est probablement intermédiaire (têtière un peu sous la marque et bôme un peu relevée), ce qui serait une variante nouvelle, définie par les mesures.
- **V1 écartée dans tous les cas :** elle garde le dépassement du segment bas.
- **V0 et V2 :** incompatibles avec la jauge ; V2 ne vaut que comme correction partielle assumée.
- **Deux corrections sont indépendantes des mesures** et resteraient valables quelle que soit la suite : le bas de chute redressé et la têtière à 152 mm. Je ne les propose pas à l'intégration ici ; je les signale.

## 8. Mesures supplémentaires utiles

- La quête réelle du mât (l'essai des voileries : 37 pieds 4,5 pouces du bas de la marque haute au milieu du tableau arrière).
- La hauteur du point d'amure au-dessus de la marque basse.
- La bordure réelle de la voile à plat.

## Sources et calculs

Dans `docs/etudes/a2-calculs/` :
- `mesures.mjs` : gabarit de la voile et mesures selon les ERS
- `grille.mjs` et `grille.txt` : calcul reproductible de la grille (`node grille.mjs`)

Les textes officiels et les copies d'essai des variantes sont gardés hors du dépôt. Autres sources : [guide Quantum](https://www.j80na.com/wp-content/uploads/2025/02/Quantum-Tuning-Guide.pdf), [Ullman](https://www.j80na.com/wp-content/uploads/2025/02/Ullman-Sails-Tuning-Guide.pdf), [manuel J Europe](https://yachting.web.cern.ch/documentation/keelboats/files/j80/J80_Owner_Guide_Europe.pdf) ; le guide North et le certificat ORC sont gardés hors du dépôt.

Pendant l'étude : aucun commit, tag, push ni publication ; aucun fichier du dépôt ou du chantier local modifié.
