# Journal des versions

Numéro `0.MINEUR.CORRECTIF`. Mineur : nouvelle fonction ou nouveau comportement. Correctif : erreur corrigée ou documentation. La 1.0.0 sera la première version complète.

Les versions 0.1.0 à 0.6.1 ont été numérotées après coup, d'après l'historique : elles n'ont pas d'étiquette Git.

## 0.15.0 (28 décembre 2026)

- **Trajet du spi au hissage et à l'affalage** : la toile sort toujours par la trappe avant, longe le pont, monte entre l'étai et le pied avant du balcon, passe par-dessus l'arrondi du nez du balcon, puis rejoint le bout-dehors. Elle monte du côté sous le vent, à 11 cm de l'axe, en miroir d'une amure à l'autre. Le guide J/Boats fait passer l'amure par-dessus le balcon, à bâbord de l'étai : le côté dessiné ici est un choix.
- **Point d'amure du spi dans l'axe** : les deux amures donnent le même dessin en miroir. Le tube du bout-dehors, lui, finit toujours 4 cm à bâbord.
- **Écoutes de spi** : elles contournent le balcon, les chandeliers, les filières et le foc, et partent du dessus du balcon tant que la toile est sur le pont.
- **Défauts autour du balcon et des filières** : 0 image en défaut sur les 2 748 des huit manœuvres comptées, contre 789 dans la 0.14.1. Sur 168 manœuvres (hissage, affalage et spi établi, de 8 à 20 nœuds, de 100 à 160°, des deux bords), 0 image en défaut pour la voile, l'amure et les écoutes. Les tests exigent désormais zéro.
- **Foc choqué** : sa bordure passe par-dessus la filière, point d'écoute à l'extérieur ; il ne traverse plus le balcon ni la filière. Écarts gardés : bordure de 3,28 à 3,53 m et surface de 13,5 à 14,7 m² selon l'écoute, et une bordure en dents de scie, visible de près, entre 80 et 65 % d'écoute.
- **Grand-voile** : lattes, lettres FRA et numéro dessinés. L'insigne de classe J/80 est **masqué sur les deux faces** ; son tracé reste dans le code (`src/render/boat/insignia.js`) et dans le fichier livré, et une seule valeur le réaffiche (`SHOW_INSIGNIA`, dans `src/render/boat/sail-paint.js`).
- **Défauts connus** : la partie verticale de la toile, à côté de l'étai, est un ruban de plis raide de 45 cm, stylisé de près. La toile passe à 4 mm du tambour d'enrouleur, sans y entrer. L'écoute au repos dessine une ligne brisée devant l'étai, 31 cm au-dessus du balcon, et saute encore au hissage et à l'affalage (jusqu'à 40 cm en 0,05 s). La toile peut bouger de 0,38 m en 0,1 s au hissage et de 0,46 m à l'affalage, comme avant. Trajet, plis et tas restent estimés, sans photo de référence. Essayé dans Chromium, pas dans Safari ni sur un vrai téléphone.
- Dessin seulement : physique, trajectoires et commandes identiques à la 0.14.1.

## 0.14.1 (27 décembre 2026)

- **Étrave fermée** : vue de face, une fente de 5,6 cm laissait voir la mer, déjà dans la 0.13.0 et avant. Deux jours au tableau arrière et de fines fissures entre la coque et le pont sont fermés aussi. Un test cherche désormais tout trou, de face, de l'arrière, des côtés et de dessus.
- **Bout-dehors rentré** : il dépasse l'étrave de 7,6 cm, le maximum de la jauge, au lieu de 32 cm. L'erreur n'était que dans le dessin.
- **Balcon et filières** : à 0,45 m au-dessus du livet, comme au devis, au lieu de 0,60 m. Le balcon avant est fermé devant l'étai, d'après des photos de J/80.
- **Haubans, étai, pataras, filières et chandeliers** : à leur vrai diamètre de près, sans pointillés de loin. Ils ne portent plus d'ombre.
- **Lignes d'ombre** sur la coque supprimées.
- **Défauts connus, comptés et plafonnés** : le spi, son amure et ses écoutes passent encore sous le balcon au hissage et à l'affalage ; le foc déroulé traverse le balcon et la filière. Sur 2 748 images de huit manœuvres, 789 ont au moins un défaut du spi, contre 880 avec l'ancien balcon. **Trois comptes montent** : voile 661 → 665, amure 625 → 639, écoute sous le vent 133 → 139. Les trajets n'ont pas changé : c'est le balcon, plus juste, qui révèle ces passages. L'écoute au vent baisse de 880 à 139. Ces comptes sont des plafonds : ils ne peuvent plus que baisser. Objectif : zéro, avec les nouveaux trajets.
- Physique, trajectoires et commandes identiques à la 0.14.0.

## 0.14.0 (27 décembre 2026)

- **Instruments** : compas, vitesse, cap, gîte, vent apparent et vent réel avec leur côté, glissement latéral, gain au vent, et état de chaque voile. Ils lisent le simulateur sans jamais le modifier.
- **Téléphone** : la mise en page suit l'orientation et la hauteur de l'écran. Le compas flotte dans un coin et s'efface s'il n'y a pas la place ; le cap reste alors écrit. À l'horizontale, les panneaux passent en deux colonnes.
- **Voiles translucides** : une part de la lumière traverse la toile. Le spi n'est plus noir à l'ombre. Valeurs estimées, réglées à l'œil.
- **Forme du spi** : guindant, chute, bordure et largeur à mi-hauteur suivent le certificat ORC, à 5 cm près. La chute n'a plus d'angles, la bordure est arrondie et le point d'écoute monte quand on choque. Les écoutes de spi passent sous la bôme et par-dessus le balcon.
- **Spi trop bordé** : la toile s'appuie peu à peu sur la grand-voile au lieu de la traverser, et l'écoute ne coupe plus le foc roulé. Dessin seulement : la vitesse et la gîte sont celles d'avant. Le panneau affiche « Spi trop bordé : choquez l'écoute ».
- **Défauts connus** : au hissage et à l'affalage, le spi, son amure et ses écoutes passent sous le balcon avant au lieu de passer par-dessus, et l'amure passe sous l'écoute. Déroulé, le foc traverse le balcon par le bas. Filières et balcons sont dessinés à 0,60 m, contre 0,45 m sur le vrai bateau. À corriger avec le gréement.
- **Limites** : spi trop bordé, l'écoute frôle parfois les haubans. Aucune photo réelle n'a servi de référence pour la forme ni pour la lumière. Essayé dans Chromium et Firefox, pas dans Safari ni sur un vrai téléphone.
- Trajectoires, vitesses et commandes identiques à la 0.13.0.

## 0.13.0 (27 décembre 2026)

- **Empannage du spi**, encore provisoire. Le barreur abat, le point d'écoute passe entre l'étai et le guindant, la grand-voile traverse, puis l'équipage reprend l'écoute et le spi se regonfle. Le spi se vide selon le chemin parcouru par le point d'écoute et ne change de bord que devant l'étai, vide.
- `V` ou « Empanner » le commande. Pendant la manœuvre, `V` interrompt ou reprend, `Maj` + `V` annule et ramène le spi à son ancien bord. Mêmes protections que `R` et `H`. Le délai d'une seconde après un changement de sens vaut désormais aussi pour `V` sans spi.
- À la barre seule, l'équipage suit le bateau. Si vous n'abattez pas assez, le spi attend devant l'étai et le panneau le dit. « Virer » reste refusé sous spi, avec la raison.
- Panneau « Spi » : cinq gestes et leur progression, et un message pour le spi qui attend, trop de gîte, un départ au lof, le bateau qui recule ou les voiles choquées.
- Conseil de hissage selon le vent moyen : 120° à 14 nœuds, 130° à 16, 140° à 18, 150° à 20. Il ne change pas à chaque risée, et « Vous y êtes » ne clignote plus près de l'angle conseillé.
- Dessin : la toile se replie devant l'étai, change de bord et se regonfle, sans traverser l'étai, le mât, la bôme ni les autres voiles dans les essais. Les deux écoutes sont visibles.
- **Limites** : vidage, vitesse des écoutes et regonflement estimés. À 20 nœuds et 120° du vent, un départ au lof sur 12 empannages, et 71 secondes pour repartir après une double annulation dans le pire cas. Le spi qui s'enroule autour de l'étai n'est pas simulé. Une écoute frôle le balcon au hissage et à l'affalage. Sur téléphone, la coque passe en partie derrière le panneau à forte gîte.
- Sans spi, et sous spi sans empannage, trajectoires et vitesses identiques à la 0.12.0.

## 0.12.0 (27 décembre 2026)

- **Hissage et affalage du spi**, encore provisoires. Le spi asymétrique, amuré sur le bout-dehors rétractable, part du sac : l'équipage sort le bout-dehors, amène l'amure, hisse, roule le foc, puis borde. À l'affalage, il déroule le foc, largue l'amure, ramasse la bordure, affale la drisse, puis rentre le bout-dehors. Vitesses des gestes estimées.
- Chaque geste se fait vraiment, à vitesse limitée : on peut interrompre, reprendre ou annuler à tout moment, depuis la position atteinte. Trois équipiers quittent le rappel pour la manœuvre, et leur poids compte.
- Panneau « Spi » : geste en cours et progression, raison de chaque arrêt (gîte, drisse ou amure trop chargée, spi à contre), conseils pour abattre dans la brise. Touche `H` et `Maj` + `H`, « Choquer tout » dans le panneau. Il remplace la case « Spi, essai provisoire » et l'établissement en 6 secondes.
- Ris et spi s'excluent toujours, désormais du début du hissage jusqu'au bout-dehors rentré.
- Dessin : l'amure reste au bout du bout-dehors tant qu'elle n'est pas larguée, puis revient vers l'avant. La toile sort de la trappe avant ; à l'affalage, elle forme un tas sur la plage avant et rentre par cette trappe, qui s'ouvre et se ferme. Mouvement continu, même interrompu ou annulé, sans traverser le foc, l'étai, la grand-voile ni le mât dans les essais.
- **Limites** : le hissage bloque souvent à 16 nœuds, à 120° du vent ou plus près, et presque toujours à 20 nœuds sans abattre vers 150°. Trajet, plis et tas de la toile sont dessinés, pas calculés. Aucun équipier n'est visible, et les contacts avec les haubans et le balcon ne sont pas contrôlés. Avec le spi, « Virer » et « Empanner » restent bloqués.
- Sans spi, trajectoires et vitesses identiques à la 0.11.0.

## 0.11.0 (27 décembre 2026)

- Bout-dehors réel : il sort en 3 secondes avant le spi et rentre après lui (durée estimée). « Sortir le bout-dehors » le commande seul ; son état, rentré, en mouvement ou sorti, est affiché.
- Rappel discret de la règle de classe C.8.3 quand il reste sorti plus de 10 secondes sans spi.
- Ris et spi s'excluent : le premier en place ou en mouvement bloque l'autre, et un message dit comment le libérer.
- Bilan : simplifications du gréement et proposition complète pour le hissage, l'affalage et l'empannage.
- Sans spi, trajectoires et vitesses identiques à la 0.10.0.

## 0.10.0 (26 décembre 2026)

- **Spi, essai provisoire** : option dans Réglages, décochée au départ. Le spi asymétrique de 65 m² s'établit et se retire en 6 secondes, foc roulé en même temps. Ni hissage, ni affalage, ni empannage pour l'instant : « Virer » et « Empanner » sont bloqués tant qu'il est là, du bon bord.
- Forces du spi : tables ORC 2019, effet de l'écoute mesuré en soufflerie, force latérale ajustée sur des mesures en mer. Modèle provisoire ; ses écarts et ses limites sont dans le bilan.
- Écoute de spi automatique ou au curseur. Le spi se vide, regonfle, et passe à contre si le bateau vire malgré lui.
- « Choquer tout » (touche `C`) : largue grand-voile, hale-bas, foc déroulé et spi aux vitesses normales ; un second appui rend les réglages.
- Après un virement subi, trois messages accompagnent le retour : choquer et abattre, redresser la barre, puis reprendre les réglages. Aucune action automatique.
- Forme 3D simple du spi, avec bout-dehors sorti. Sur téléphone, la vue recule pour le montrer, puis respecte le zoom choisi.
- Sans spi, trajectoires et vitesses identiques à la 0.9.1.

## 0.9.1 (26 décembre 2026)

- Curseurs : un trait blanc montre la position réellement atteinte par chaque réglage, et une légende la distingue de la commande. Sous ris, la bordure et le cunningham n'ont pas de trait, car ils n'agissent plus.
- État des voiles : « Voile porte », « Porte, haut ouvert » quand seul le haut est dépuissancé, « Voile faseye » quand le milieu ou le bas bat. Avant, un haut ouvert suffisait à afficher « faseye » presque en continu au près dans 20 nœuds.
- Ces messages restent stables dans les vagues : le passage entre « Voile porte » et « Porte, haut ouvert » doit durer 2 secondes pour s'afficher.
- Firefox : curseurs de la même taille et des mêmes couleurs que dans Chrome.
- Affichage seulement : trajectoires, réglages automatiques et vitesses identiques à la 0.9.0.

## 0.9.0 (26 décembre 2026)

- Équipage Régate : les aides ne sont plus parfaites. Barreur, équipage et réglages réagissent avec un délai ; l'équipage se fie à la gîte moyenne des 3 dernières secondes et accompagne les manœuvres commandées. Tous ces temps et seuils sont estimés.
- Vitesses de manœuvre revues, joueur compris (estimées) : barre et équipage un peu plus lents, border plus lent que choquer.
- Mer : la hauteur des vagues suit le vent moyen, en route et après « Repartir ». Avant, elle restait celle du vent de départ. Loi estimée, valable de 8 à 20 nœuds comme ordre de grandeur ; au-delà, la mer ne grossit plus.
- « Repartir » applique tout de suite le vent demandé ; pendant un changement, le panneau affiche « Vent moyen : 13 → 25 nœuds ».
- Grand-voile restée sur le mauvais bord après une sortie de route : l'équipage tire la bôme, qui traverse à sa vitesse normale.
- Barreur bloqué barre à fond, trop lent pour repasser le vent : il vire normalement, puis reprend son cap.
- En contrepartie, 3 à 7° de gîte de plus en virement dès 15 nœuds, et plus de roulis au portant dans la brise.
- Bilan et validation du ris : tableaux recalculés, limites et incertitudes précisées. Aucun paramètre calibré n'a changé.

## 0.8.5 (26 décembre 2026)

- Virement automatique : dans la brise, si le bateau est trop lent, il abat au plus 10 s pour prendre de la vitesse, puis vire avec une barre dosée.
- Virement manqué : constaté sur l'état du bateau, qui repart sur l'ancien bord au lieu de rester coincé face au vent.
- Messages « Prise de vitesse avant de virer » et « Virement manqué : abattez pour reprendre de la vitesse », aussi à la barre pour le second.
- « Virer » devient « Annuler » pendant la prise de vitesse.

## 0.8.4 (26 décembre 2026)

- Maintien du cap : le barreur corrige son erreur moyenne (jusqu'à 4° dans les vagues).
- Réglage automatique : pataras, cunningham et hale-bas progressifs jusqu'à 20 nœuds, selon North ; hale-bas choqué au largue si le bateau gîte trop.
- Virement : la grand-voile ne change de bord qu'une fois vide, et une voile vide ne dépend plus du côté de la bôme. Plus de saut de force.
- Ris : l'équipier attend que la bôme soit calmée avant de partir au mât, au lieu de s'arrêter aussitôt.
- Foc 3D : largeur à mi-hauteur de 1,475 m, maximum des règles de classe.
- Bilan : précision corrigée, tableaux à refaire signalés.

## 0.8.3 (26 décembre 2026)

- Bilan : sources de référence du foc et du spi, écart entre foc et spi expliqué, erreur de cap du barreur dans les vagues et tableaux à refaire. Aucun changement du simulateur.

## 0.8.2 (26 décembre 2026)

- Bilan : limites de la physique précisées (accord obtenu avec le réglage automatique, cunningham au portant, foc et spi contradictoires) et écart du ris à 120° expliqué. Aucun changement du simulateur.

## 0.8.1 (26 décembre 2026)

- Validation du ris : mesures complètes dans `docs/validation-ris.md`, bilan mis à jour. Aucun changement du simulateur.

## 0.8.0 (26 décembre 2026)

- Panneau du ris : geste en cours et progression réels, raison de chaque arrêt, conseil en cas de gîte.
- Touche `R` et `Maj` + `R` ; un bouton qui change de sens attend une seconde.
- Réglages plafonnés ou sans effet pendant le ris signalés avec leur raison.
- Clavier de nouveau actif après l'usage d'un curseur ou d'une case.
- Sur téléphone, la vue remonte pour garder la coque au-dessus des panneaux.

## 0.7.1 (26 décembre 2026)

- Bilan : effet réel du ris, coût du réglage automatique, empannage à revoir et décisions sur le spi.

## 0.7.0 (26 décembre 2026)

- Numéro de version visible en bas des réglages, et ce journal.

## 0.6.1 (26 décembre 2026)

- Force des voiles continue pendant les virements et les empannages ; la bôme passe quand le vent la pousse ou que l'équipage la tire (`22e3445`).
- L'équipier s'arrête à 35° de gîte et reprend à 30° (`3c8d3e5`).

## 0.6.0 (26 décembre 2026)

- La bôme s'arrête contre les haubans, à un angle calculé depuis le gréement (`fa025b3`).

## 0.5.0 (26 décembre 2026)

- Ris : modèle 3D (`9955ee3`).

## 0.4.0 (26 décembre 2026)

- Ris : manœuvre, interruption, reprise et annulation (`b36d0be`).

## 0.3.0 (26 décembre 2026)

- Ris : physique (`ed7a939`).

## 0.2.1 (26 décembre 2026)

- Grand-voile entière corrigée (`621a62d`).

## 0.2.0 (26 décembre 2026)

- Physique du J/80 à quille fixe (`b9eaa61`).

## 0.1.0 (26 décembre 2026)

- Vent, vagues, courant, ciel et vue 3D (`2943fb5`).
