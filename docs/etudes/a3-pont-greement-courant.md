# A3 — Pont et gréement courant du J/80 : rapport d'étude

Étude du 28 décembre 2026, sur le chantier de la branche `finition`. Étude seulement : aucun développement n'est engagé.

Le modèle 3D montre aujourd'hui les supports fixes du gréement courant (winchs, rails, barre d'écoute, poulies de spi), mais presque aucun cordage : seules les écoutes de spi et, sous ris, la bosse et la drisse sont dessinées. Les sources suffisent pour documenter la nature, le nombre et le démultiplication de chaque système, mais presque aucune position n'est cotée. Rien n'a été modifié.

## 1. Contrôle préalable

- Branche `finition`, base `d2c77c9` (étiquette v0.14.1), aucune mise de côté.
- Neuf fichiers en attente, inchangés depuis l'application de la variante D ; variante D présente dans `spinnaker.js`.
- `src/sim`, `src/data`, tests et documents identiques à la base.
- `docs/bilan-projet.md` et `docs/validation-ris.md` lus en entier.
- **Divergence à signaler :** la note de passation, gardée hors du dépôt, date du 27 décembre à 21 h 06. Elle précède A1 et ne mentionne donc pas la variante D. L'état du dépôt correspond à votre description, pas à ce fichier.

## 2. Sources consultées

| Source | Ce que j'ai lu | Date | Nature |
|---|---|---|---|
| [Plan de voilure J/Boats](https://jboats.com/images/Jdrawings/J80-Sailplan.pdf) | 1 page, dessin vectoriel sans aucune cote ni texte | fichier de 2018 | Dessin constructeur |
| [Manuel J Europe](https://yachting.web.cern.ch/documentation/keelboats/files/j80/J80_Owner_Guide_Europe.pdf) | 26 pages ; § 9.4 (p. 15), annexes A2, A3, A4 vues en image | 24 mai 2005 | Constructeur européen |
| [Règles de classe](https://www.j80.org/class-rules) | C.5.2, C.9, D.4, F.2.5 | 1er juin 2024 | Réglementaire |
| [Spécifications de construction](https://j80.org/images/pdf/J80_Standard_Building_Specifications.pdf), liées depuis la même page | 3 pages, 89 lignes | 1er décembre 2020 | Réglementaire (F.2.4, D.4.1 y renvoient) |
| [Plan de pont Harken](https://www.harken.fr/fr/support/plan-de-pont-one-design/plan-de-pont-du-j80/) | Texte et schéma de l'écoute et du pataras | non daté | Fabricant d'accastillage |
| [Classe J80 France](https://www.classej80france.com/decouvrez-le-j80/plan-du-bateau/) | Texte ; deux plans de 155 et 316 pixels de large | non daté | Association |

**Limites des sources**
- **Plan J/Boats :** montre deux barres de flèche, quatre lattes, la position du winch, du hale-bas et des balcons, sans échelle.
- **Annexes A2 et A4 :** les repères (# 082, # 028…) ne sont accompagnés d'aucune légende. Je ne les ai pas traduits en pièces.
- **Harken :** les numéros du schéma sont des références de catalogue. La page annonce un déplacement de « 14 058,5 kg », erreur manifeste ; ses caractéristiques ne sont pas fiables.
- **Classe J80 France :** les deux plans sont trop petits pour y lire un équipement.
- **Édition :** la copie des spécifications utilisée jusqu'ici datait du 22 avril 2013. L'édition 2020 change deux lignes (drisse de spi, enrouleur).

## 3. Inventaire documentaire

Confiance : **A** = cote ou description écrite dans un texte réglementaire ou constructeur ; **B** = visible sur un plan sans cote ; **C** = une seule source non réglementaire.

**Grand-voile**

| Élément (nom dans la source) | Nombre et dimensions | Position et cheminement | Source | Conf. |
|---|---|---|---|---|
| Écoute (« Mainsheet ») | 5:1 à 6:1 ; cordage 8 mm min, 17 m | Violon sur estrope à la bôme, violon sur le chariot, poulie à cliquet sur bras pivotant avec taquet, **en arrière** du rail | Spéc. 20, 70 ; règle F.2.5 ; manuel p. 15 ; A4 ; Harken | A |
| Poulies d'écoute | Cliquet 54 à 78 mm ; violons 48 à 58 mm | — | Spéc. 21, 22 | A |
| Rail et chariot (« traveler track with car ») | 1 rail, 1 chariot ; palan 2:1 (3:1 max) | En travers du cockpit ; taquets et renvois sur les parois verticales, des deux bords | Spéc. 19, 77 ; règle C.9 ; A2 | A |
| Hale-bas (« Boomvang ») | 8:1 à 12:1 en cascade ; grande poulie 54 à 78 mm ; 6 mm, 10 m | Du pied de mât à la bôme ; taquet pivotant sur un bossage de chaque côté du rouf. Rigide : option | Spéc. 11 à 13, 75 ; règle C.5.2 ; A4 | A |
| Cunningham | 3:1 à 6:1 | Tourelle à taquet sur l'arrière du mât | Spéc. 74 ; Classe France | A / C |
| Bordure (« Outhaul ») | 4:1 à 6:1 | Dans la bôme | Spéc. 76 ; Classe France (6 brins) | A |
| Bosse de ris (« reef line ») | 1 ; 8 mm, 12 m | Crochets d'amure soudés sur la ferrure avant de bôme | Manuel p. 15 ; spéc. 57 | A |
| Drisse (« Main halyard ») | 8 mm, 22 m | Taquet à cornes à bâbord du mât (ou double taquet coinceur) | Manuel p. 15 ; spéc. 54 | A |

**Pataras**

| Élément | Nombre et dimensions | Position et cheminement | Source | Conf. |
|---|---|---|---|---|
| Réglage (« Backstay adjuster ») | 4:1 ; 2 taquets coinceurs, 5 poulies ; 6 mm, 18 m | Palan qui resserre les deux brins de la patte d'oie ; retour sur un taquet de chaque côté du cockpit | Spéc. 23, 78 ; A4 ; Harken ; Classe France | A |
| Patte d'oie | Pataras 4 mm, 8,7 m ; brins 3 mm, 2,56 m | Deux platines au tableau | A3 ; spéc. 41, 64, 65 | A |

**Foc**

| Élément | Nombre et dimensions | Position et cheminement | Source | Conf. |
|---|---|---|---|---|
| Rails (« jib T-tracks ») | 2 ; **1 m × 25 mm** | Sur le rouf | Spéc. 7 ; A2 | A |
| Chariots et poulies | 2 chariots à piston ou à vis ; réa 40 à 54 mm | Sur les rails, position libre | Spéc. 8, 9 | A |
| Écoutes | 2 ; 8 mm, 8 m ; 1:1 | Du point d'écoute au chariot, puis au winch | Manuel p. 15 ; spéc. 71 | A |
| Rails de génois | Option, non utilisables en classe sauf comme renvoi | Sur les passavants (visibles sur A2) | Spéc. 7 ; règle C.5.2 | A |
| Enrouleur | Harken 00 (2005) ; Harken MkIV 0 ou Profurl (2020) | Bosse par deux filoirs de pont, taquet à bâbord du rouf | Manuel p. 6 ; spéc. 25, 69 | A |
| Drisse de foc | 8 mm, 19 m | Double taquet coinceur à bâbord du mât | Manuel ; spéc. 53 | A |

**Winchs**

| Élément | Nombre et dimensions | Position | Source | Conf. |
|---|---|---|---|---|
| Winchs primaires | 2 ; Harken 32.2 au plus ; option à retenue | Passavants, de part et d'autre du cockpit ; 2 taquets sur les parois | Spéc. 14 ; règle C.5.2 ; A2 | A |
| Winchs de rouf | 0 à 2, option ; 16:1 au plus | Arrière du rouf | Spéc. 15 | A |

**Spi et bout-dehors**

| Élément | Nombre et dimensions | Position et cheminement | Source | Conf. |
|---|---|---|---|---|
| Écoutes (« Gennaker sheet ») | 1 cordage de 36 m, 8 mm (manuel) ; 4 mm min (règle) ; 1:1 | Poulie arrière au pied du balcon, puis poulie à cliquet au pied du chandelier du milieu du cockpit | Spéc. 35 à 37, 72 ; manuel p. 15 | A |
| Poulies d'écoute | 4 : 2 arrière de 48 à 58 mm, 2 à cliquet de 54 à 78 mm ; 2 taquets | Comme ci-dessus | Spéc. 35 à 37 | A |
| Barbers (« twing ») | 2 ; 6 mm, 4 m ; 1 filoir et 1 taquet par bord | Près du livet, au milieu ; option sur les bateaux américains | Manuel ; spéc. 38 | A |
| Amure (« Tack line ») | 8 mm, 13 m ; 1:1 | Filoir de pont, bloqueur ou taquet à tribord du rouf ; poulie possible au bout du tube | Spéc. 18, 58, 73 ; manuel | A |
| Bosse du bout-dehors | 8 mm, 7 m | Traverse l'arrière du rouf, taquet sur sa face arrière | Spéc. 24 ; manuel | A |
| Drisse de spi | 8 mm, 23 m | Taquet à tribord du mât, et/ou poulie de pont et taquet sur le rouf | Spéc. 52 (2020) ; manuel | A |

**Autres**

| Élément | Détail | Source | Conf. |
|---|---|---|---|
| Chandeliers, filière, balcons | 6 chandeliers, filière simple, 450 mm au-dessus du livet | Spéc. 2, 26, 27 | A |
| Barre | Bois lamellé ou composite, avec allonge | Spéc. 32, 33 | A |
| Cale-pied central moulé | Dans le cockpit | Spéc. 43 ; A2 | A |
| Capot coulissant, panneau de descente, hublots | 1 de chaque (2 hublots) | Spéc. 28 à 30 | A |
| Pontets de garde-drisses | 2, au ras du pont | Spéc. 51 | A |

## 4. Comparaison avec le modèle 3D

**1. Présents et correctement représentés**
- Filières, chandeliers et balcons à 0,45 m ; trappe avant de 420 mm ; gréement dormant.
- Winchs primaires : deux, à l'endroit du plan A2.
- Poulie d'écoute de spi au pied du chandelier du milieu, où arrive l'écoute dessinée.
- Bout-dehors, sortie à tribord, longueur donnée par la physique.
- Foc : sa bordure et son point d'écoute restent en dedans des filières (0 image défectueuse sur les 70 scénarios).
- Écoutes de spi : seules à passer en dehors des filières et des haubans.

**2. Présents mais incomplets ou approximatifs**

| Élément | Écart |
|---|---|
| Rails de foc | Dessinés longs de **0,65 m** ; la spécification donne 1 m. Sans chariot, alors que la physique simule leur réglage |
| Barre d'écoute | Simple tube noir ; ni chariot, ni palan, alors que le chariot est un réglage simulé |
| Hale-bas | Tube rigide en acier ; le standard est un palan souple, le rigide une option |
| Écoute de spi | S'arrête à la poulie du milieu : le renvoi par la poulie arrière manque |
| Poulie arrière de spi | Un cylindre, sans cordage |
| Winchs | Forme simplifiée, taille estimée ; aucun cordage n'y arrive |
| Tambour d'enrouleur | Présent, sans bosse |
| Drisse et bosse de ris | Montrées seulement sous ris ; chemin estimé |
| Patte d'oie | Dessinée, sans son palan |

**3. Absents**
- Écoute de grand-voile (palan, violons, bras pivotant) et chariot.
- Écoutes de foc et chariots.
- Palan de pataras, cunningham, bordure.
- Amure de spi en tant que cordage sur le pont, bosse du bout-dehors, bosse d'enrouleur, drisses, barbers.
- Taquets, bloqueurs, cale-pied central, allonge de barre, rails de génois.

**4. Non vérifiables avec les sources**
- Position cotée de chaque taquet, poulie et filoir.
- Longueur et position exactes de la barre d'écoute : le « 1,5 m » de Harken est une longueur de catalogue.
- Taille réelle des winchs et diamètre de leur poupée.
- Signification des repères des annexes A2 et A4.

**Cohérence avec la simulation**
- Les huit réglages simulés existent tous sur le bateau réel, avec un support documenté.
- Aucun n'a de cordage dessiné, sauf le spi.
- Les rapports de démultiplication ne sont pas utilisés par la physique, qui raisonne en course de réglage ; rien à changer.
- Les barbers et le mou d'amure restent non simulés, comme le note déjà le bilan.

## 5. Écarts prioritaires

1. Rails de foc trop courts (0,65 m pour 1 m) : seule cote contredite par une source réglementaire.
2. Hale-bas rigide au lieu du palan standard.
3. Écoute de grand-voile absente : c'est le cordage le plus visible du cockpit.
4. Écoute de spi sans son renvoi arrière.
5. Écoutes de foc absentes.

## 6. Contradictions entre sources

| Sujet | Valeurs | Remarque |
|---|---|---|
| Câbles | 5 mm (manuel 2005) / 4,7 mm (spécifications) | Déjà noté dans le modèle |
| Écoute de spi | 8 mm (manuel) / 4 mm minimum (règle) | Un minimum, pas une contradiction |
| Enrouleur | Harken 00 (2005) / MkIV 0 ou Profurl (2020) | Évolution |
| Drisse de spi | « OR » (2013) / « AND/OR » (2020) | Évolution |
| Balcon avant | Continu (France) / abaissé (États-Unis) | Différence de version |
| Winchs | « 32.2 A (ST option) » sur A2 / 32.2 maximum dans la règle | Cohérent |
| Flottaison | 6,70 m (manuel) / 7,5 m (Harken, Classe France) | Hors sujet, signalé |
| Lest | 675 kg (manuel) / 650 (Classe France) / 635 (Harken) | Hors sujet, signalé |

## 7. Proposition de lots

| Lot | Contenu | Fichiers | Priorité |
|---|---|---|---|
| P1 | Corrections fixes : rails de foc à 1 m, hale-bas en palan, cale-pied central | `model.js`, `dimensions.js` | Fidélité visuelle, risque faible |
| P2 | Écoute de grand-voile, chariot mobile et son palan | nouveau fichier de rendu, `view.js` | Fidélité et lien avec deux réglages simulés |
| P3 | Écoute de spi complétée jusqu'à la poulie arrière et au winch | `spinnaker.js`, `spi-pass.js` | Cohérence des cordages ; touche au code de A1 |
| P4 | Écoutes de foc et chariots mobiles, en dedans des filières jusqu'au rouf | nouveau fichier, `jib-rest.js` en lecture | Cohérence ; dépend de la décision sur le foc |
| P5 | Palan de pataras, cunningham, bordure, drisses au mât | `model.js` ou nouveau fichier | Détail |
| P6 | Amure, bosses de bout-dehors et d'enrouleur, taquets | idem | Détail ; positions à estimer |

Aucun lot ne touche à la physique. Les positions non cotées devraient être mesurées sur le plan A2 ou sur photo, et classées estimées.

## 8. Risques de régression

- **P1 :** faible ; le hale-bas dessiné affleurait déjà la bôme dans l'étude de grand-voile.
- **P2 :** l'écoute doit suivre la bôme jusqu'à 68,6° sans traverser le pataras, la barre ni les filières ; dépend de la bôme, donc de A2.
- **P3 :** élevé. Il prolonge un trajet que A1 vient de stabiliser ; les 70 scénarios et les plafonds de `rigging.test.mjs` s'appliquent.
- **P4 :** moyen. Les écoutes de foc ne doivent recevoir aucune des corrections de trajet du spi ; elles croisent les haubans et le mât au virement.
- **P5, P6 :** faibles, mais nombre d'appels de dessin à surveiller (30 aujourd'hui).

## 9. Tests nécessaires par lot

| Lot | Tests |
|---|---|
| Tous | 330 tests inchangés ; physique identique au bit près ; `hull.test.mjs` ; captures à 1280 et 375 px ; durée d'image |
| P1 | Mesure par script de la longueur des rails ; aucun contact hale-bas et bôme sur toute la course |
| P2 | Balayage bôme × chariot × écoute : aucune traversée ; longueur d'écoute continue ; symétrie des amures |
| P3 | Les 70 scénarios de A1, sauts et comptes, comparés à la variante D |
| P4 | Écoute en dedans de la clôture sur tous les états ; continuité au virement ; foc roulé et déroulé |
| P5, P6 | Aucun contact avec les voiles et la bôme ; contrôle sous ris |

## Recommandation

Je recommande l'ordre **P1, puis P4, puis P2, puis P3, P5 et P6**.

- **P1 d'abord :** il corrige le seul écart contredit par un texte réglementaire et ne dépend de rien.
- **P4 avant P2 :** les écoutes de foc ne dépendent pas de la bôme, alors que l'écoute de grand-voile gagnerait à attendre les mesures de A2. P4 suppose toutefois votre décision sur le chantier du foc.
- **P3 après :** il rouvre le code de A1 ; mieux vaut que la variante D soit publiée avant.
- **P5 et P6 en dernier :** détails dont les positions resteront estimées.

Les documents téléchargés, leurs textes extraits et les images de pages sont gardés hors du dépôt. Pendant l'étude : aucun commit, tag, push ni publication ; aucun fichier du dépôt modifié.
