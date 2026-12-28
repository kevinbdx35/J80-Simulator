# Modèle 3D du J/80 : vérifié et approximatif

Le J/80 est un quillard : quille fixe en plomb, à bulbe, boulonnée à la coque. Rien n'y est mobile ni réglable.

**Versions.** Ce document décrit la 0.15.0 (28 décembre 2026). Les passages marqués « 0.15.0 » disent ce qui a changé depuis la 0.14.1.

Sources : manuel J Europe (caractéristiques, plan de pont A2, plan de voilure A3) et certificat ORC monotype 2019. Les liens sont dans `src/data/j80.js`, les cotes dans `src/render/boat/dimensions.js`.

**Échelle des plans.** Les dessins du manuel sont étirés d'environ 5 % : en hauteur sur le plan de voilure, en largeur sur le plan de pont. Chaque direction est donc mise à l'échelle avec ses propres cotes écrites (J, E et longueur ; I, P et tirant d'eau ; bau). La précision de lecture est de 2 à 3 cm.

## Vérifié

| Élément | Valeur | Source |
|---|---|---|
| Coque | 8,00 × 2,50 m, contour du pont, livet et dessous de coque | cotes et plans |
| Quille | tirant d'eau 1,50 m, silhouette, position | cotes et plan A3 |
| Safran | suspendu au tableau, 0,98 m sous la flottaison, silhouette | plan A3 |
| Mât | position (J = 2,90 m), quête, longueur, hauteur de l'étai et des barres de flèche | cotes et plan A3 |
| Bôme | hauteur du vit-de-mulet, longueur, pente | ORC et plan A3 |
| Voiles | guindants, largeurs et surfaces : 21 et 14 m² | manuel et ORC |
| Roof, capot, hublots, cockpit | position et dimensions en plan | plans A2 et A3 |
| Filières et balcons | 0,45 m au-dessus du livet | spécifications de construction, lignes 26 et 27 |
| Câbles | 4,7 mm (étai, galhaubans, bas-haubans), 4 mm (diagonales, pataras), 3 mm (patte d'oie) | spécifications, lignes 59 à 65 ; le manuel J Europe donne 5 mm au lieu de 4,7 |
| Bout-dehors rentré | 7,6 cm devant l'étrave, à tribord | règle C.8.3 (maximum), axe du plan A2 |
| Barre d'écoute, winchs, rails de foc, chandeliers | position | plan A2 |

## Approximatif

- **Sections de coque** : aucun plan de formes publié. Seuls le contour, le livet et le dessous sont mesurés ; la rondeur entre les deux est interprétée.
- **Quille** : épaisseur du voile (10 % de la corde), largeur (0,30 m) et section du bulbe.
- **Safran** : épaisseur. **Barre franche** : longueur et cintre.
- **Cockpit** : hauteur des hiloires, arrière ouvert ; le plan ne tranche pas.
- **Accastillage** : tailles et formes simplifiées, balcons et filières compris. Largeur du second étage de barres de flèche, écartement des cadènes.
- **Balcon avant** : fermé devant l'étai, sans barre à mi-hauteur, comme sur les photos de J/80 étudiées ; le plan A2 le montre en deux moitiés. Largeur et pieds arrière lus sur le plan, pieds avant mesurés sur photo (5 cm près). Diamètre de la filière estimé.
- **Câbles et chandeliers** : à leur vrai diamètre de près, jamais plus fins qu'un pixel de loin. Ils ne portent plus d'ombre : elle dessinait des pointillés sur le pont.
- **Couleurs** : choisies.
- **Absents** : écoutes de grand-voile et de foc, palans, équipage, seconds rails de foc. Dans la 0.14.1, lattes et marquages de classe sont absents aussi.
- **Grand-voile, 0.15.0** : quatre lattes, lettres FRA et numéro 2080 dessinés sur les deux faces. L'insigne de classe J/80, relevé sur la figure H.3 des règles de classe 2024, est **masqué sur les deux faces**. Son tracé (`src/render/boat/insignia.js`), sa taille (0,57 m, estimée) et sa place sont gardés ; `SHOW_INSIGNIA`, dans `src/render/boat/sail-paint.js`, le réaffiche. Le tracé reste présent dans le fichier livré, même masqué. Étude : `docs/etudes/a2-conformite-grand-voile.md`.
- **Foc choqué, 0.15.0** : la bordure sort par-dessus la filière, point d'écoute à l'extérieur ; ni le balcon ni la filière ne sont traversés, des deux bords. Dessin seulement. Mesures, écarts compris : guindant 9,30 m ; chute de 8,57 à 8,86 m ; bordure de 3,28 à 3,53 m et surface de 13,5 à 14,7 m² selon l'écoute (14 m² documentés) ; la rangée du bas avance de 6,7 cm pour 1 % d'écoute (7,5 cm à 20 nœuds) ; bordure en dents de scie, visible de près seulement, entre 80 et 65 % d'écoute.
- **Bout-dehors** : un tube simple le prolonge, à la longueur réelle donnée par la physique (`b.sprit`), de rentré à sorti.

## Spi (provisoire)

Le dessin lit `b.spi`, l'état de la physique : bord, part en place, remplissage, écoute, vent apparent. Il n'a aucun effet sur les forces. Il n'apparaît qu'une fois sorti de la trappe. La forme définitive viendra à l'étape FINITION. Elle était prévue à l'étape F bis jusqu'au 27 décembre 2026 ; F bis désigne maintenant la validation globale.

- **Documenté** (certificat ORC) : guindant 12,2 m, chute 9,9 m, bordure 7,37 m, largeur à mi-hauteur 6,98 m, hauteur de drisse, 4,80 m du mât au point d'amure. Voile pleine, le dessin les respecte à 5 cm près.
- **Déduit de ces cotes** : largeurs intermédiaires (une parabole, qui redonne les 65 m² du certificat), creux (la toile en trop entre guindant et chute), hauteur du point d'écoute (il monte quand l'écoute est choquée). La surface dessinée est de 61 à 63 m².
- **Estimé** : corde de la bordure (88 % de la toile), bombé de la chute, rond de bordure (0,40 m), sens où partent guindant et chute, angle de la voile selon l'écoute, plis et battements, renvoi de l'écoute, couleur.
- **Lumière** : une part traverse la toile, 36 % pour le spi et 30 % pour les voiles blanches. Valeurs estimées, réglées à l'œil.
- **Limite** : aucune photographie réelle n'a servi de référence. Silhouette, gonflement et translucidité restent à comparer à des photos de J/80.
- **Spi trop bordé** : l'angle dessiné ralentit sur ses 3 derniers degrés, puis s'arrête à 12 cm de la grand-voile (deux valeurs estimées). La limite est calculée sur la grand-voile dessinée, battements compris. La physique ne connaît que la longueur d'écoute.
- **Simplifié** : le foc se roule en un fin cylindre sur l'étai ; ni drisse, ni bras, ni chaussette, ni coutures.

### Hissage et affalage

Le dessin suit les états réels de la manœuvre (amure, drisse, ramassage, foc) sans horloge propre. Une interruption le fige, une annulation le fait revenir par le même chemin.

- **Documenté** : trappe de plage avant de 420 × 420 mm ; foc déroulé, amure larguée, bordure ramassée, puis drisse, et bout-dehors rentré en dernier.
- **Choix de simulation** : sac sous la trappe avant. D'après le guide du J/80, la plupart des régatiers passent par la descente.
- **Estimé** : trajet de la toile (trappe, plage avant, sous la bordure du foc, puis montée devant l'étai), largeur et plis, tas (0,8 m de large, 0,3 m de haut environ), ouverture du couvercle (100°). Dans la 0.14.1, ce trajet passe sous le balcon avant.
- **Trajet, 0.15.0** : trappe avant, plage avant, montée verticale entre l'étai et le pied avant du balcon, passage par-dessus l'arrondi du nez du balcon, puis ligne droite vers le bout-dehors. La montée se fait du côté sous le vent, à 11 cm de l'axe, en miroir d'une amure à l'autre. **Documenté** : l'amure passe par-dessus le balcon et les écoutes par-dessus les filières (guide J/Boats). **Choix de dessin** : le côté de la montée (le guide dit à bâbord de l'étai, sur un balcon à encoche que le modèle n'a pas), la colonne de plis de 45 cm, le tas qui s'amincit près des pieds du balcon, la têtière qui suit l'amure jusqu'au dessus du balcon avant que la drisse monte.
- **Point d'amure, 0.15.0** : dans l'axe du bateau. Le tube dessiné du bout-dehors finit 4 cm à bâbord, dans son rayon de 4,5 cm. Les deux amures sont en miroir exact (0,00 mm mesuré sur la toile et les écoutes, battement du foc neutralisé).
- **Distances mesurées, 0.15.0** : étai 7,2 cm ; axe du tube du balcon 1,7 cm (la toile est posée dessus) ; axe du pied avant 3,0 cm ; toile du foc 7,6 cm ; surface du tambour d'enrouleur 0,4 cm, sans jamais y entrer. Écoutes : 11,0 cm de l'étai, 3,7 cm du tambour.
- **Amure** : à l'extrémité du bout-dehors sorti tant qu'elle est attachée (`spi.tack` = 1), hissage et annulation compris ; elle ne la quitte qu'au largage.
- **Trappe** : ouverte avant que l'amure parte, fermée une fois le bout-dehors rentré ; fermée aussi foc roulé, spi établi.
- **Simplifié** : la toile et l'écoute s'écartent du foc et de l'étai, dans le dessin seulement ; aucun équipier ne tient la toile ; les contacts avec les haubans et le balcon ne sont pas contrôlés ; l'écoute disparaît une fois le spi rangé.
- **Empannage** : la toile vide se replie entre l'étai et le guindant, identique des deux bords au passage, puis se rouvre. Les deux écoutes contournent l'étai, le balcon et les haubans. Toute cette forme est **estimée**. Aucune traversée ni contact dans les essais de 8 à 20 nœuds ; 0,13 m au plus par image. Outil : `tools/spi/gybe-view.mjs`.
- **Défauts de la 0.14.1** : la voile, l'amure et les écoutes passent sous le balcon avant au hissage et à l'affalage. Le foc déroulé traverse le balcon et la filière. Ces défauts étaient comptés dans `tests/rigging.test.mjs` (`tools/spi/fence.mjs`) : 789 images sur 2 748.
- **0.15.0** : 0 image sur ces 2 748, et 0 sur 168 manœuvres rejouées (67 479 images, de 8 à 20 nœuds, de 100 à 160°, des deux bords). Le test exige désormais zéro.
- **Défauts encore présents dans la 0.15.0** : la colonne de plis est un ruban raide, stylisé de près, imperceptible à la distance de jeu. La toile frôle le tambour (4 mm). L'écoute au repos passe devant l'étai en ligne brisée, 31 cm au-dessus du tube, avec des coudes jusqu'à 105° ; elle saute encore au hissage et à l'affalage (jusqu'à 40 cm en 0,05 s, 77 cm dans la 0.14.1). La toile bouge au plus de 0,38 m en 0,1 s au hissage et de 0,46 m à l'affalage, comme dans la 0.14.1. Le tambour n'est pas un obstacle contrôlé par les tests.
- **Coque fermée** : `tests/hull.test.mjs` cherche tout jour de face, de l'arrière, des côtés et de dessus, au pas de 4 mm. L'étrave est restée ouverte sur 5,6 cm jusqu'à la 0.14.0.
- **Contrôle** : `tools/spi/cross.mjs` cherche ce que le spi traverse, sur les maillages affichés ; `tests/spi-hatch.test.mjs` l'applique tous les dixièmes de seconde.

## Prise de ris

Le dessin lit `b.reef`, l'état de la physique : aucune horloge ni animation propre. À pleine surface, les sommets sont identiques à ceux d'avant le ris.

- **Documenté** : guindant tenu par ralingue ou coulisseaux, les deux étant admis (règles de classe 2024, C.10.2 b iii) ; crochets d'amure sur la ferrure avant de bôme ; une seule bosse, à la chute, de 8 mm ; balancine en câble depuis la tête de mât ; hauteur minimale du ris, 1,20 m.
- **Estimé** : choix des coulisseaux (la voile reste au mât et s'empile sur la bôme) et leur écart ; place et taille des œillets ; chemin de la bosse, un brin de chaque côté, et sa couleur ; forme du crochet ; volume et plis de la toile ferlée ; ampleur des poches du guindant.
- **Absent** : garcettes, faute de source ; équipier au mât.
- **Montrés seulement sous ris** : balancine, drisse, bosse, œillets, crochet, pour ne pas changer l'aspect de la pleine surface.

## Haubans et bôme

Les cotes du gréement sont dans `src/data/j80.js`, groupe `rig`. La physique et le dessin lisent les mêmes, par `src/sim/boat/rig.js`.

- **Documenté** : cadènes, position avant-arrière et hauteur ; barres de flèche basses ; vit-de-mulet, longueur et pente de la bôme.
- **Estimé, à mesurer** : écartement des cadènes (1,03 et 0,98 m de l'axe), rayon de la bôme, recul de son axe de rotation, attache basse du bas-hauban.
- **Écart non expliqué** : le bas-hauban dessiné mesure 3,82 m, contre 3,52 m au manuel. Effet sur l'angle de contact : 0,2° au plus.
- La voile s'appuie sur les haubans, dans le dessin seulement. Ni elle ni la bôme ne les traversent, jusqu'à la butée.
