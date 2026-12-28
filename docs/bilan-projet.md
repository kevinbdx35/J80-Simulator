# J80 Simulator : bilan du projet au 27 décembre 2026

## Ton rôle, Claude

Tu me conseilles sur ce projet ; un autre Claude (Claude Code) écrit le code sur mon ordinateur. Aide-moi à :

- comprendre et critiquer ce qu'il me propose, surtout la physique et le réalisme nautique ;
- décider de la suite et de l'ordre des étapes ;
- rédiger des demandes claires à lui transmettre, avec les limites et les contrôles attendus.

Réponds en français, simplement. Tu n'as pas accès au code : si une information manque ici, dis-le et propose-moi la question à poser à Claude Code. N'invente aucune caractéristique du J/80.

## 1. Le projet

Un simulateur nautique expert, dans le navigateur, consacré au seul voilier J/80. Il est indépendant de mon ancien jeu, Voiles de Quiberon, dont certaines parties ont été copiées (vent, eau, ciel, outils, modèle 3D).

- **Technique** : JavaScript, Three.js, Vite. Environ 6 700 lignes de JavaScript dans `src`, comptées le 27 décembre 2026.
- **Dépôt public** : https://github.com/kevinbdx35/J80-Simulator

**Objectif final**

Pour la 1.0.0, le J/80 seul :

- Grand-voile, foc et spi réglables ; vent et vagues.
- Tableau de bord complet, aides débrayables.

Après la 1.0.0 :

- Navigation libre : Baie de Quiberon, Golfe du Morbihan, Baie de Saint-Malo.
- Compétition : Saint-Malo, et Spi Ouest-France à La Trinité-sur-Mer ; adversaires pilotés par l'ordinateur.
- Courants, marées, météo réaliste par zone.
- Mode apprentissage.

En attente de décision :

- **Mode expert** : demandé au départ du projet, mais son contenu n'a jamais été défini. Il n'a aucune place dans la feuille de route tant que je n'ai pas tranché.

## 2. Règles à respecter

1. Ne jamais modifier le dépôt Voiles de Quiberon.
2. Ne rien inventer : chaque valeur est classée documentée, estimée ou calibrée, avec sa source ou sa raison.
3. **Le J/80 est un quillard** : quille fixe lestée de 675 kg, jamais de dérive mobile ni de commande de quille. On dit « glissement latéral », pas « dérive ».
4. Le modèle 3D suit des sources propres au J/80 et distingue le vérifié de l'approximatif.
5. Chaque réglage a un effet physique mesurable. Aucun avantage artificiel.
6. Le calcul reste séparé de l'affichage, à pas fixe de 1/120 s.
7. Une étape à la fois, avec mon accord avant la suivante. Tu me montres les résultats, j'autorise, puis commit et push ensemble. Jamais de push d'un travail non validé.
8. Avant un changement d'interface important : audit et validation. Après : contrôle visuel sur ordinateur et en mobile (375 px).

## 3. Avancement

### Feuille de route en vigueur (27 décembre 2026)

**La 1.0.0 contient uniquement le J/80.** Une étape à la fois ; la suivante attend mon accord.

| Étape | Contenu | État |
|---|---|---|
| Faites | Socle, physique sans spi, ris, spi de A à D2 (détails au § 7) | Publiées, 0.13.0 |
| Finition, première partie | Instruments, adaptation au téléphone, voiles translucides, forme du spi, spi trop bordé | Publiée, 0.14.0 |
| Gréement, première partie | Étrave fermée, bout-dehors rentré, balcon et filières à 0,45 m, câbles continus, défauts autour des filières comptés | Publiée, 0.14.1 |
| Trajets du spi et du foc autour du balcon | Spi par-dessus le balcon, foc par-dessus la filière, zéro défaut compté ; lattes et numéro de grand-voile | Version 0.15.0, préparée le 28 décembre 2026 |
| **E. Équipage sous spi** | E1 à E4, ci-dessous | **E1 suspendue, non validée** |
| **FINITION** | **Fait** : instruments, ergonomie sur téléphone, voiles et forme du spi, spi trop bordé (dessin seulement). **À faire, dans l'ordre** : trajets du spi (objectif : zéro défaut autour du balcon et des filières, 789 images sur 2 748 dans la 0.14.1 ; **0 dans la 0.15.0**, voir plus bas), sillage, ambiance, équipage visible. Valeurs réelles des réglages : trait blanc depuis la 0.9.1. Restent les points notés au § 7 | En cours |
| **F. Calibration** | Seulement si de nouvelles mesures réelles sont disponibles. Ne jamais modifier la physique pour obtenir un résultat souhaité | En attente de mesures |
| **F bis. Validation globale** | Manœuvres, voiles, interruptions et récupérations, non-régression, ergonomie et affichage | À faire |
| **G. Finalisation 1.0.0** | Audit technique et physique, notice, guides de réglage et de manœuvre, licence et dépendances (§ 8), compatibilité, performances, préparation de la distribution | À faire |
| Après la 1.0.0 | Baie de Quiberon, marée, courant, météo, parcours, régate, adversaires, mode apprentissage ; Golfe du Morbihan et Saint-Malo, repris de l'ancienne feuille de route | Plus tard |

| Sous-étape de E | Contenu | État |
|---|---|---|
| **E1** | Récupération après un incident sous spi : virement subi, empannage subi, départ au lof prolongé sans changement de bord | Suspendue ; code sur une copie d'essai |
| **E2** | Annonce imparfaite des risées : retard, force mal estimée, risées manquées ou fausses | Pas commencée ; attend la validation d'E1 |
| **E3** | Abattée progressive sur l'annonce, réduite avant 130° du vent ; jugée avec les résultats d'E2 | Une première abattée, fixe, de 10°, a été essayée sur une copie ; la version progressive n'est pas commencée |
| **E4** | Écoute de spi choquée plus tôt | À décider après E3 |

### Version 0.15.0 (28 décembre 2026)

Préparée le 28 décembre 2026 pour remplacer la 0.14.1 sur le site. Ailleurs dans ce bilan, les chiffres décrivent la 0.14.1 ou des versions plus anciennes, sauf mention « 0.15.0 ». Dessin seulement : `src/sim` et `src/data` sont identiques à la 0.14.1.

| Sujet | État dans la 0.15.0 | Validation |
|---|---|---|
| Finition des voiles : lattes, lettres et numéro de la grand-voile | Fait | Études A2 et A3 dans `docs/etudes` ; A2 close |
| Foc choqué par-dessus la filière, point d'écoute à l'extérieur | Fait | Validé tel quel, avec les écarts ci-dessous |
| Trajet du spi par-dessus le balcon, point d'amure dans l'axe | Fait | Validé sur une copie d'essai, puis repris tel quel |
| Insigne de classe J/80 | **Masqué sur les deux faces** ; code gardé, une valeur le réaffiche | Décision du porteur du projet |

**Mesures**

- 344 tests sur 344 ; compilation réussie.
- Défauts autour du balcon et des filières : 0 image sur les 2 748 des huit manœuvres comptées (789 dans la 0.14.1) ; 0 sur 168 manœuvres rejouées, des deux bords. Les tests exigent désormais zéro.
- Foc : dessiné point pour point comme avant l'intégration du trajet du spi.
- Aucun message dans la console du navigateur sur un hissage, 15 s sous spi et un affalage, en 1280 et 375 px.

**Défauts et limites encore présents**

- Foc : bordure de 3,28 à 3,53 m et surface de 13,5 à 14,7 m² selon l'écoute ; rangée du bas qui avance de 6,7 cm pour 1 % d'écoute ; bordure en dents de scie, visible de près, entre 80 et 65 % d'écoute. Trois des critères fixés pour le foc ne sont donc pas tenus ; l'état est accepté tel quel.
- Spi : colonne de plis de 45 cm, raide et stylisée de près ; toile à 4 mm du tambour d'enrouleur ; côté de la montée choisi (sous le vent), alors que le guide dit à bâbord de l'étai.
- Écoute de spi au repos : ligne brisée devant l'étai et sauts au hissage et à l'affalage (jusqu'à 40 cm en 0,05 s).
- Insigne masqué, mais son tracé reste dans le fichier livré.
- Toujours à faire dans FINITION : sillage, ambiance, équipage visible, et les points du § 7. Contrôlé dans Chromium seulement.

### État des fonctions

| Statut | Fonctions |
|---|---|
| **Publiées (0.13.0)** | Navigation, réglages, virements et empannages ; ris avec interruption et annulation ; équipage Régate ; « Choquer tout » et conseils au joueur |
| **Publiées (0.14.0)** | Instruments (compas, mesures, état des voiles), mise en page téléphone, voiles translucides, forme du spi d'après le certificat |
| **Publiées, mais provisoires** | Spi : hissage, réglage, empannage, affalage ; panneau de gauche (banc d'essai) |
| **Expérimentales, non validées** | E1, sur une copie seulement, absente du dépôt et du site |
| **Essayées sur une copie, ni validées ni intégrées** | Abattée sur risée annoncée (E3), écoute choquée plus tôt (E4) |
| **Essayées et écartées** | Séquence du foc roulé après l'écoute ; hale-bas choqué à la gîte, sans effet utile mesuré à l'étape E ; foc libre à l'affalage : sans effet utile avec une risée de +40 %, moins de gîte dans une seule série sans risée, à 20 nœuds, résultat non validé (détails en D1, § 7) |
| **Étudié, non modélisé** | Abri du foc (A2), faute de mesures |
| **Seulement annoncées** | Reste de FINITION, F, F bis, G et la suite |

### Informations attendues de l'extérieur

Aucune de ces informations ne figure encore dans les documents du projet. Ne pas les inventer, ni présenter une estimation comme une mesure.

- Retour du club sur le comportement réel du J/80, dont 110° à 20 nœuds sous spi : aucune aide ne sera ajoutée pour ce cas avant son avis.
- Vidéos d'empannage à chronométrer, pour le vidage et le regonflement du spi.
- Écartement réel des cadènes.
- Angle de la bôme contre le hauban : 68,6° aujourd'hui, estimé entre 63 et 72°.
- Nouvelles mesures de performances sous spi : celles dont on dispose sont surtout autour de 10 nœuds de vent.

### Ancienne feuille de route (remplacée le 27 décembre 2026)

**Gardée pour l'historique : elle ne s'applique plus.** La Baie de Quiberon et les étapes 5, 7, 8 et 9 passent après la 1.0.0 ; l'interface de l'étape 6 est reprise dans FINITION, sans que le mode expert ait encore de place décidée.

| Étape | Contenu | État |
|---|---|---|
| 1 | Socle : mer, ciel, vent, vagues, horloge | Faite, en ligne |
| 2 | Physique sans spi | Faite, en ligne |
| 2 bis | Correction de la grand-voile pleine surface | Faite, en ligne |
| **2 ter** | **Prise de ris** | **Terminée : les 5 étapes sont faites et validées** |
| 3 | J/80 jouable : finition du bateau, instruments de base, Baie de Quiberon | À faire |
| **4** | **Spi** : modèle de force, spi d'essai, puis gréement, hissage, affalage, empannage, équipage | **En cours** : modèle provisoire retenu (B), spi d'essai (B bis), bout-dehors et règle entre ris et spi (C), hissage, affalage et leur panneau (D1, 0.12.0), empannage et son panneau (D2, 0.13.0). Reste l'étape E ; détails au § 7 |
| 5 | Vagues, marée, courants, météo réelle | À faire |
| 6 | Interface complète, mode expert, aides | À faire |
| 7 | Golfe du Morbihan, puis Saint-Malo | À faire |
| 8 | Régates et adversaires | À faire |
| 9 | Mode apprentissage, optimisation finale | À faire |

### Versions, tests et mise en ligne

**Commits, tous sur `main`** : `2943fb5` (socle), `b9eaa61` (physique, quille fixe), `621a62d` (correction de la grand-voile), `ed7a939` (physique du ris), `b36d0be` (manœuvre du ris), `9955ee3` (modèle 3D du ris), `fa025b3` (butée de bôme), `3c8d3e5` (seuils de l'équipier), `22e3445` (changements de bord), puis les suivants, jusqu'à `48d1852` (virement automatique) et la 0.9.0 (équipage Régate, mer liée au vent, retour après une sortie de route). Chaque version est décrite dans `CHANGELOG.md` ; version : 0.15.0, préparée le 28 décembre 2026 (précédente : 0.14.1) ; spi depuis la 0.13.0 (hissage, empannage et affalage du spi, au sac au départ ; ris et spi exclusifs ; sans spi, même physique que la 0.9.0). Les chiffres de ce bilan sont mesurés sur ce code. Les tableaux du ris et des vitesses datent d'avant la dernière correction, le retour après une sortie de route : des essais de contrôle n'ont montré aucun changement hors des cas bloqués.

**Tests** : 278 sur 278 (254 dans la 0.12.0), relancés avec succès le 27 décembre 2026. Compilation réussie. **0.14.0 : 312 sur 312**, compilation réussie, physique identique au bit près à la 0.13.0 sur 280 800 pas de calcul (18 parcours, à 10, 16 et 20 nœuds). **0.14.1 : 330 sur 330**, même contrôle, physique identique à la 0.14.0. **0.15.0 : 344 sur 344**, compilation réussie ; `src/sim` et `src/data` identiques à la 0.14.1.

**Contrôle des instruments (0.14.0)**, avec le nouveau spi : virement, empannage, ris, hissage, empannage sous spi, affalage, interruptions, annulations et « Choquer tout ». Au clavier et au clic sur ordinateur, au toucher en 375 px et à l'horizontale (812 × 375). Réglages automatiques et manuels, chaque curseur glissé à la souris et au doigt. Mêmes états partout, et les mêmes qu'avec la 0.13.0 au clavier. Le toucher est simulé dans Chromium : ni vrai téléphone, ni Safari.

**Mise en ligne** : chaque push sur `main` lance les tests, la compilation, puis la publication sur GitHub Pages. La dernière version publiée est jouable sur https://kevinbdx35.github.io/J80-Simulator/.

## 4. Ce qui fonctionne

- Navigation à toutes les allures, virements et empannages, barre au clavier ou aux boutons.
- Huit réglages de voiles : écoute de grand-voile, chariot, hale-bas, cunningham, bordure, pataras, écoute de foc, chariots de foc. S'y ajoute la position de l'équipage.
- Trois aides débrayables : réglage des voiles, équipage, maintien du cap.
- Vent réel et apparent, risées, vagues qui freinent et font rouler et dont la hauteur suit le vent moyen, gîte, glissement latéral, départ au lof si le bateau est trop toilé.
- Modèle 3D d'après les plans du constructeur.
- Instruments (0.14.0) : compas, vitesse, cap, gîte, vent apparent et réel avec leur côté, glissement latéral, gain au vent, état de chaque voile. Ils lisent le simulateur sans le modifier.
- Spi provisoire, hissé, empanné et affalé par l'équipage (touche `H`), et « Choquer tout » (touche `C`).

**Ce qui est provisoire ou absent** : les réglages du panneau de gauche sont un banc d'essai, pas l'interface finale ; les instruments et les panneaux du ris et du spi ont été dessinés et validés en maquette. Il n'y a ni terre, ni parcours, ni son, ni sillage, ni équipage visible. Courant, grains, soleil, feux et brume existent dans le code mais ne sont pas accessibles en jeu ; le courant y reste nul. Les curseurs montrent les commandes, et un trait blanc la position réelle. En réglage automatique, l'écart reste sous 5 % de la course, même en manœuvre ; il compte quand le joueur bouge vite un curseur (2 à 3 s pour toute la course d'une écoute) ou pendant un ris.

## 5. Physique

**Modèle** : chaque voile est coupée en trois tranches, avec leur vent, leur angle et leur creux. La vitesse et la gîte découlent de l'équilibre des forces ; elles ne sont jamais imposées.

**Dimensions** : coque 8,00 m, flottaison 6,70 m, bau 2,50 m, tirant d'eau 1,50 m, 1 450 kg lège, grand-voile 21 m², foc 14 m².

**Paramètres** : 56 documentés, 118 estimés, 5 calibrés. Sources principales : manuel J Europe, guide J/Boats 2000, certificat ORC 2019, documentation ORC VPP 2023, règles de classe 2024, guide North Sails.

**Précision** : comparé aux 33 vitesses publiées au foc (6 à 20 nœuds de vent), l'écart moyen est de 0,06 nœud et le pire de 0,15, avec l'équipage Régate et à l'angle au vent exact. **Cet accord est obtenu avec le réglage automatique**, qui a aussi servi au calage. Bien réglé, le bateau va trop vite : 0,12 nœud en moyenne et 0,48 au pire, à 100° et 20 nœuds.

**Vitesses dans les vagues du simulateur, équipage Régate (nœuds)**, vent régulier, moyenne de huit départs. Résultats du simulateur, pas des vitesses publiées.

| Vent réel | 45° | Gîte à 45° | 60° | 90° | 135° |
|---|---|---|---|---|---|
| 8 | 5,15 | 11° | 5,90 | 6,27 | 4,86 |
| 12 | 6,00 | 22° | 6,67 | 7,09 | 6,20 |
| 15 | 6,19 | 25° | 6,87 | 7,51 | 6,94 |
| 18 | 6,22 | 27° | 6,98 | 7,89 | 7,07 |
| 20 | 6,15 | 28° | 6,99 | 8,06 | 7,30 |
| 25 | 5,64 | 30° | 6,76 | 8,26 | 8,24 |

À 135°, le bateau peut se caler sur une vague, et la vitesse dépend alors du départ.

**Équipage Régate** : les aides ne sont plus parfaites. Elles réagissent avec un délai, bougent à une vitesse limitée et se placent d'après la gîte moyenne des 3 dernières secondes. Dans une manœuvre commandée, l'équipage est prêt : les écoutes partent sans délai. Tous ces temps sont **estimés**. Une moyenne de 5 secondes a été essayée puis écartée : elle fait gîter davantage en virement.

| Virement automatique, gîte maximale | 15 nœuds | 20 | 22 | 25 | 25, fortes risées |
|---|---|---|---|---|---|
| Équipage parfait (0.8.5) | 30° | 35° | 36° | 40° | 47° |
| Régate, 3 secondes | 33° | 38° | 42° | 47° | 52° |

- Vitesses : Régate coûte 0,05 nœud au plus, à mer et vent égaux (36 cas).
- Roulis : l'équipage en ajoute un peu à 120° et 25 nœuds (8,7° contre 7,6° avec un équipage immobile, 4,2° avec l'équipage parfait).
- Sorties de route : voir ci-dessous.

**Sorties de route à 25 nœuds** (plus de 20° d'écart de cap, 48 départs de 90 s par cas)

| Risées | 120° | 45° |
|---|---|---|
| Celles du jeu (irrégularité 0,8) | 0 sur 48 | 0 sur 48 |
| Très fortes (irrégularité 1,5, hors du jeu), 33 à 37 nœuds en pointe | 17 sur 48 | 12 sur 48 |

- À 120°, le bateau **part au lof**. C'est plausible : un fort roulis, 34 à 46° de gîte, puis la barre en butée. L'équipage, qui suit la gîte avec retard, entretient ce roulis : sans ce retard, il reste 1 cas sur 48. Le bateau revient seul en 1 à 9 s.
- À 45°, il **abat** de 20 à 31° en gîtant à plus de 50° (un bilan précédent parlait à tort de départs au lof). La grand-voile choquée est presque vide, et le foc encore plein pousse l'étrave. L'équipage parfait fait pareil (14 sur 48). Retour en 1 à 9 s. Le mécanisme est plausible, mais son ampleur n'est pas vérifiée : à cette gîte, un vrai bateau pourrait au contraire partir au lof.
- **Anormal, corrigé** : passé sur l'autre bord et trop lent pour repasser le vent, le barreur gardait la barre à fond sans fin. Après 5 s (estimé), il vire maintenant normalement, en prenant de la vitesse, puis reprend son cap. Sur 432 essais de 12 à 25 nœuds, tous reviennent : 20 à 35 s en médiane, 76 s au pire.
- **Anormal, corrigé** : la grand-voile restait sur le mauvais bord. Le bateau finissait son tour vent de l'autre côté, bôme ouverte à 68°, presque pointée vers le vent : la force était presque nulle et rien ne poussait la bôme. L'équipage la tire maintenant si le vent a passé l'arrière de plus de 25° pendant 2 s (estimés). Elle traverse à sa vitesse normale, en 7 s au plus au lieu de plus d'une minute.
- **Limites** : ces gestes appartiennent aux aides. Sans aide de réglage, le joueur borde l'écoute pour faire passer la voile ; sans maintien du cap, il barre lui-même. Pendant un ris, l'équipier au mât ne peut pas tirer la bôme.

**Mer** : cinq vagues fixes, dont la hauteur suit le vent moyen, y compris quand il change en route et après « Repartir ». Hauteur significative : 0,36 m à 8 nœuds, 0,47 à 12, 0,56 à 15, 0,64 à 18, 0,70 à 20. Cette loi est **choisie, sans source**. Dans la 0.8.5, la mer restait celle du vent de départ : après être passé de 12 à 25 nœuds au curseur, le bateau allait 0,4 nœud trop vite à 45° ; après être descendu à 8, 0,4 trop lentement.

**Plage de validité : 8 à 20 nœuds**, comme ordre de grandeur. Au-delà, la mer ne grossit plus et elle est sans doute trop calme. Comparée à la loi de croissance publiée par l'USACE (vent établi, eau profonde ; calcul, pas mesure). Les coefficients ont été lus dans la source, mais les exposants 1/2 et 1/3 y étaient mal lisibles : ils sont repris de mémoire, à vérifier.

| Vent | Mer du jeu | Loi, 10 km d'eau libre | 20 km | Distance équivalente à la mer du jeu |
|---|---|---|---|---|
| 8 | 0,36 m | 0,19 | 0,27 | 34 km |
| 12 | 0,47 m | 0,30 | 0,42 | 25 km |
| 20 | 0,70 m | 0,52 | 0,73 | 18 km |
| 25 | 0,70 m | 0,67 | 0,94 | 11 km |

Aucune mesure de vagues exploitable n'a été trouvée pour la Baie de Quiberon, et le jeu n'a pas encore de lieu : la distance d'eau libre est inconnue. Le plafond est donc gardé. Prolonger la même droite donnerait 0,84 m à 25 nœuds, et le bateau perdrait 0,4 nœud à 45°, 0,2 au plus ailleurs. Autre limite : les longueurs d'onde ne changent pas avec le vent.

**Butée de bôme** : la bôme s'arrête contre les haubans à 68,6°, angle calculé depuis les cotes de `j80.js` et non écrit en dur. Il est **estimé**, entre 63 et 72° environ, parce que l'écartement des cadènes, le rayon de la bôme et le recul de son axe le sont ; une mesure sur un vrai bateau peut les remplacer. La bôme ralentit sur les 2,5 derniers degrés (largeur estimée). Aucun paramètre n'a été recalé. Les 33 vitesses publiées ne changent pas et ne valident donc pas cette butée.

**Limite** : l'appui de la voile sur les haubans est dessiné, mais la physique l'ignore : la forme et la force de la voile n'en tiennent pas compte.

**Changement de bord** : la force dépend de la face de la voile que le vent frappe. Elle s'efface quand le vent longe la voile depuis la chute, sur les 30 derniers degrés (largeur estimée ; de 20 à 40°, la gîte maximale d'un empannage commandé à 25 nœuds va de 38 à 30°, mesuré avec l'équipage parfait). La bôme ne passe que si le vent la pousse vers l'autre bord ou si l'équipage la tire. Sa vitesse reste une règle simple : ni son inertie ni sa masse ne sont calculées.

**Limite** : le foc à contre n'est pas simulé. Pris du mauvais côté pendant un virement, il bat sans pousser l'étrave.

**Points faibles connus**

- Aucune vitesse publiée à 25 nœuds, ni au foc au-delà de 100° du vent : ces résultats sont plausibles, pas vérifiés.
- L'excès du bateau bien réglé grandit quand on s'écarte du vent : 0,03 nœud à 45°, 0,30 à 100°, en moyenne. Un recalage unique, avec la courbe de résistance de Delft et des points de vérification choisis avant, a échoué : écart moyen de 0,24 nœud au lieu de 0,13, pire de 1,12. Le modèle est gardé tel quel.
- À 8,06 nœuds, le modèle demandait environ 1 470 N de résistance de vagues au foc et 900 N sous spi. L'écart vient surtout des voiles : spi d'essai trop puissant, bateau trop gîté. Spi dépuissancé, il tombe à environ 360 N. Ni la gîte ni le frein de mer ne l'expliquent. La résistance de coque reste inchangée.
- À 100° et 20 nœuds, l'écart de +0,48 nœud du bateau bien réglé se décompose ainsi : +0,14 déjà présent en automatique, +0,10 avec une bôme refermée de 4 à 8°, +0,15 à 0,19 avec le cunningham à fond, le reste avec le foc. L'automatique laisse donc de la vitesse, et le modèle a 15 à 20 % de poussée en trop environ à ce point. L'effet du cunningham vient d'une valeur estimée (recul du creux par le vent). Rien n'a été recalé : la donnée publiée ne dit pas laquelle de ces valeurs est fausse.
- La poussée du foc paraît un peu forte à 90°.
- Le guide 2000 annonce 1 315 kg, le certificat ORC 2019 1 438 kg. L'équipage et la surface de spi du guide sont inconnus, comme l'état de mer des deux sources.
- À 25 nœuds, 44 virements automatiques sur 48 réussissent du premier coup, avec ou sans fortes risées. Le bateau prend de la vitesse avant de virer, dose sa barre et repart sur l'ancien bord en cas d'échec. Avant, un virement sur deux échouait et le bateau restait coincé. À 22 nœuds et moins, tous les essais réussissent.

**Défauts notés, non étudiés**
- Chavirage non géré : à 40 nœuds, hors du curseur limité à 25, le bateau se retourne et ne se redresse pas.
- Virement demandé en pleine prise de ris : il échoue souvent à 20 nœuds et presque toujours à 25, la grand-voile étant à moitié descendue.
- L'effet du cunningham au portant dépasse la plage plausible : +0,43 nœud à 120° et 25 nœuds, contre −0,07 à +0,29. Il vient du recul du creux par le vent, estimé. À corriger lors d'un prochain changement de physique.
- Le coût de la gîte sur la coque est mal déterminé.
- La force de la mer supposée par les vitesses publiées est connue à environ 25 % près.
- Poids de l'équipage (328 kg), inerties et décrochages sont estimés. L'avis de navigateurs de J/80 serait précieux.

## 6. Le ris

**Décidé** : un seul ris, à 1,20 m au-dessus du point d'amure (position provisoire, minimum de la jauge), drisse au mât, manœuvre progressive. Pas de second ris : aucune documentation fiable de son équipement n'a été trouvée.

**Géométrie** : guindant 7,94 m au lieu de 9,14 m, bordure 3,51 m, surface 16,6 m² (79 %). Le centre d'effort de la grand-voile descend de 5,45 à 4,94 m.

**Manœuvre** : choquer écoute et hale-bas, envoyer un équipier au mât, mollir la drisse, crocher le point d'amure, étarquer la drisse, border la bosse, regagner le rappel. Environ 35 s pour prendre le ris et 31 s pour le larguer, avec des vitesses de gestes estimées. L'équipier n'est plus au rappel pendant ce temps. On peut interrompre, reprendre ou annuler à tout moment : la suite repart toujours de l'état réel de la voile.

**Arrêts de l'équipier** : il se tient pendant un virement ou un empannage, et quand la gîte dépasse 35° ; il reprend sous 30°. Ces deux seuils sont **estimés**.

**Essais de la manœuvre** (8 à 25 nœuds, 45 à 150°, vagues et risées ; prises et largages complets, interrompus, repris ou annulés) : les 3 240 essais se terminent, sans chavirage.

| Barre | Aides de réglage et d'équipage | Prise la plus longue | Gîte max | Empannages involontaires |
|---|---|---|---|---|
| Barré | oui | 45 s | 40° | 0 sur 648 |
| Au milieu | oui | 50 s | 41° | 0 sur 648 |
| Figée | oui | 44 s | 43° | 21 sur 648 |
| Au milieu | non | 88 s | 62° | 0 sur 648 |
| Figée | non | 70 s | 61° | 49 sur 648 |

Les empannages viennent d'une barre figée pendant la manœuvre : la grand-voile choquée, le bateau n'est plus ardent, et la barre qui le compensait le fait abattre. Barre figée, il en arrive aussi sans manœuvre, mais rarement (7 sur 432). Le tableau écarte un départ dont la mise en route était ratée (voir les défauts notés). L'équipier s'arrête plus souvent qu'avec l'équipage parfait, 0,4 s par essai en moyenne. Au-delà de 90° de gîte, le modèle n'a jamais été validé.

**Commandes** : un bouton et la touche `R`, l'étape en cours affichée, annulation possible. Pas de prise de ris automatique. Bordure et cunningham sans effet sous ris.

**Tension du guindant** : sous ris, la commande de cunningham n'agit pas. C'est la drisse étarquée qui avance le creux, à mesure que le guindant se tend. Cet effet est **estimé** à celui d'un cunningham à mi-course : milieu d'un intervalle inconnu, faute de mesure sur un J/80.

**Effet mesuré** avec l'équipage Régate (tableaux complets dans `docs/validation-ris.md`). Vitesse avec ris moins pleine surface, en nœuds, dans les vagues : réglage automatique, puis meilleur réglage trouvé pour chacun. En gras, les écarts significatifs : plus de 0,05 nœud et plus que la dispersion.

| Vent | 45° | 60° | 90° | 120° | 135° | 150° |
|---|---|---|---|---|---|---|
| 8 | **−0,31** ; **−0,30** | **−0,28** ; **−0,29** | **−0,44** ; **−0,56** | **−0,70** ; **−0,64** | −0,06 ; −0,06 | **−0,37** ; **−0,36** |
| 12 | **−0,08** ; **−0,11** | **−0,10** ; **−0,09** | **−0,26** ; **−0,28** | **−0,32** ; **−0,31** | **−0,37** ; **−0,44** | −0,00 ; −0,12 |
| 15 | −0,02 ; **−0,05** | −0,03 ; **−0,05** | **−0,20** ; **−0,27** | **−0,32** ; **−0,35** | **−0,38** ; **−0,44** | **−0,30** ; **−0,36** |
| 18 | −0,02 ; −0,04 | −0,01 ; −0,04 | **−0,22** ; **−0,25** | **−0,24** ; **−0,16** | −0,00 ; −0,02 | +0,00 ; +0,00 |
| 20 | −0,04 ; −0,04 | +0,00 ; −0,03 | **−0,14** ; **−0,27** | −0,02 ; −0,02 | **−0,23** ; **−0,28** | −0,01 ; −0,01 |
| 25 | −0,02 ; −0,01 | **+0,12** ; −0,01 | **+0,15** ; **−0,27** | **−0,49** ; **−0,91** | **−0,40** ; **−0,48** | **−0,38** ; **−0,42** |

L'écart de −0,91 nœud à 120° et 25 nœuds vient du ris lui-même, qui enlève de la surface à une vitesse où la résistance de coque du modèle augmente peu. Ce n'est ni un calage sur une vague, ni un seuil : sans vagues mobiles, il reste à −0,84. Aucune vitesse publiée au foc ne dépasse 8,2 nœuds : il n'est pas vérifié pour un vrai J/80.

Au meilleur gain au vent, l'écart va de −0,22 nœud à 8 nœuds de vent à 0,05 au plus de 15 à 25 nœuds.

- **Aucun gain de vitesse n'est démontré.** Les deux gains du réglage automatique, à 25 nœuds et 60 ou 90°, disparaissent quand la pleine surface est bien réglée.
- **Utile** de 45 à 60° dès 18 nœuds : 1 à 4° de gîte maximale en moins dans les risées, et 16 à 21 % de force de safran en moins à 18 et 20 nœuds, pour 0,04 nœud de perte au plus.
- **Départs au lof** dans les risées, à 25 nœuds : 9 essais sur 120 à pleine surface, aucun sur 80 sous ris. C'est un indice, pas une preuve : il y a peu d'essais.
- **Neutre** en vitesse au près de 15 à 25 nœuds. À gîte moyenne égale, la pleine surface dépuissancée va aussi vite.
- **Pénalisant** jusqu'à 12 nœuds, et presque partout à partir de 90°. Les écarts nuls entre 120 et 150°, par 12, 18 et 20 nœuds, viennent des vagues trop régulières : les deux bateaux s'y calent sur la même vague.
- **Incertitude principale** : la tension du guindant, estimée. À 45° et 25 nœuds, l'écart va de −0,45 à +0,25 nœud d'un extrême à l'autre : le signe de l'effet dans la brise est donc inconnu.

**Modèle 3D** : il lit l'état de la physique, sans animation propre. À pleine surface, les voiles sont identiques à celles d'avant. Coulisseaux, œillets, chemin de la bosse et toile ferlée sont **estimés** ; le détail est dans `docs/modele-3d.md`.

**Haubans** : ni la voile, entière ou réduite, ni la bôme ne les traversent plus.

**Vérifié, plausible, inconnu**

- **Vérifié sur source** : un ris existe sur le J/80, avec crochet d'amure, une bosse et la drisse au mât ; dimensions de la voile entière. **Vérifié par le calcul** : continuité de surface et de force, manœuvre toujours terminée, réglages rendus.
- **Plausible** : moins de gîte et de force de safran, perte par petit temps et au portant, durée d'environ 30 s.
- **Inconnu** : tension réelle du guindant et donc effet sur la vitesse dans la brise, hauteur exacte du ris, vitesse des gestes, limites de gîte d'un équipier, effort réel dans la barre, départs au lof avec un barreur ordinaire. Aucune mesure d'un J/80 sous ris n'a été trouvée.

**Améliorations futures, non codées**

- Réglage automatique perfectible à 100° et 120°.
- À 90° et 25 nœuds, il laisse le cunningham à zéro, ce qui coûte environ 0,4 nœud.
- À 25 nœuds, l'empannage volontaire fait gîter jusqu'à 50° et finit en départ au lof dans 5 essais sur 47 (67° et 16 sur 43 avec la 0.8.5). À revoir avant l'empannage sous spi : largeur de la zone d'effacement, vitesse de la bôme tirée à la main, inertie de la bôme.
- Interface complète, sur téléphone : les réglages ouverts cachent le bateau, et le haut du mât sort de l'écran pendant la manœuvre du ris.
- Interface : essai avec un vrai lecteur d'écran à faire.
- Vagues trop régulières, qui favorisent le calage du bateau sur l'une d'elles.
- Voiles immergées calculées comme si elles étaient dans l'air.

**Spi : règles décidées avant le calage**

- Références. Foc : guide 2000. Spi de 90 à 120° : guide 2000 pour le calage, certificat pour comparer. Spi à 135 et 150° : fourchette entre les deux sources, sans calage. Une sortie de fourchette est signalée, pas corrigée d'office. Des mesures réelles en J/80 la remplaceront.
- Fourchettes de vitesse, en nœuds, de 6 à 20 nœuds de vent (lecture du guide à ± 0,03 nœud) :

  | Vent | 135° | 150° |
  |---|---|---|
  | 6 | 4,98 à 5,03 | 3,52 à 4,23 |
  | 8 | 5,95 à 6,08 | 4,59 à 5,30 |
  | 10 | 6,58 à 6,67 | 5,34 à 6,11 |
  | 12 | 7,08 à 7,27 | 5,97 à 6,59 |
  | 14 | 7,57 à 7,96 | 6,46 à 7,00 |
  | 16 | 8,02 à 8,81 | 6,88 à 7,61 |
  | 20 | 8,81 à 10,82 | 7,68 à 9,68 |

- Les points de calage du spi, de 90 à 120°, ont été choisis avant tout essai. Écart accepté : 0,25 nœud jusqu'à 14 nœuds de vent, 0,40 au-delà ; 0,10 en moyenne absolue.
- Abandonnés : réduction de 20 % de la résistance de coque et seuil de 8,5 nœuds.
- Ne pas adopter la table ORC du spi tangonné ni ajouter de surface parce que le résultat s'approche. La version ORC de 2019, celle du certificat, a été retrouvée et sert de base.
- À 110° sous foc, par 25 nœuds, la vitesse monte brusquement dès 25 % de réduction : vrai passage au planing ou défaut du modèle ? Donner la courbe de résistance.
- Pas de spi avec un ris : choix de simplification, pas une interdiction du manuel. Appliqué depuis la 0.11.0.
- Empannage par l'intérieur, comme le décrit le guide J/Boats 2000. Par l'extérieur, que le guide réserve à plus de 20 nœuds : option future.

## 7. Le spi (modèle provisoire, 0.13.0)

Le J/80 porte un spi **asymétrique** de 65 m², amuré sur un bout-dehors rétractable : ni tangon, ni bras.

**Sources**

| Donnée | Source | Nature |
|---|---|---|
| Cotes : guindant 12,20 m, chute 9,90, bordure 7,37, mi-largeur 6,98, mât–amure 4,80 | Certificat ORC monotype J/80, 2019 ; règles de classe 2024 | Documenté |
| Portance et traînée selon l'angle | ORC VPP Documentation 2019, table du spi asymétrique amuré dans l'axe | Documenté |
| Effet de l'écoute | Aubin et al., *Ocean Engineering*, 2018 : maquette de J/80 en soufflerie, de 80 à 120° | Mesuré ; force latérale à 100° seulement |
| Forces, gîte et vitesses en mer | J. Deparday, thèse, 2016 : un J/80, une voile | Mesuré, conditions limitées |
| Vitesses | Guide J/Boats 2000 et certificat ORC | Calculées par leurs auteurs, pas mesurées |
| Trajets de l'écoute et de l'amure, ordre des gestes | [Mini-guide J80, Club nautique de la Marine à Brest](https://brest.clubnautiquemarine.fr/la-voile-la-flotte/la-voile-sportive/mini-guide-j80?showall=1) | Pratique d'un club, sans valeur chiffrée utilisable ; le guide dit lui-même ne pas définir une référence |
| Amure par-dessus le balcon et l'écoute, écoutes par-dessus les filières | [J80 User Guide, J/Boats](https://yachting.web.cern.ch/documentation/keelboats/files/j80/J80_User_Guide.pdf) | Documenté par le constructeur |
| Filière, balcons : 450 mm au-dessus du livet ; poulies d'écoute de spi au pied du balcon arrière et des chandeliers du milieu | [J/80 Standard Building Specifications](https://www.rzvnaarden.nl/bestanden/j80standardbuildingspecifications.pdf) | Documenté ; le dessin met la filière à 0,60 m : à corriger |
| « Manœuvres de spinnaker en J80 », J-Venture | PDF à fournir par le porteur du projet | **Pas encore lu** |

**Convention** : tout est rapporté au vent non perturbé par le spi, soit le vent mesuré en tête de mât × 0,85 et 10° plus avant (correction proposée dans la thèse).

**Facteurs appliqués à la table ORC**

- Poussée : **1**. Les mesures donnent 1,26 à 57° et 1,38 à 89°, mais sans grand-voile, alors que la table contient son ombre. La table n'est donc jamais augmentée.
- Force latérale : **0,50** jusqu'à 70° (calibré sur les mesures), **0,85** dès 100° (**estimé**).

**Écarts de force** : en mer, poussée de 22 à 28 % sous les mesures, force latérale de −14 à +3 %. En soufflerie, −12 % à 80°, −7 % à 100° et **−24 % à 120°, hors de la tolérance de 15 %**.

**Écarts de vitesse, vent dans les risées du jeu**

- 11 vitesses déduites de la figure 3.19 de la thèse, vers 10 à 13 nœuds : 8 dans leur marge, les 3 autres à 0,2 nœud au plus.
- Guide, de 90 à 120° : 15 points sur 19 dans la tolérance. Manqués : 90° à 14 nœuds (+0,26), 110° à 14 (+0,30), 16 (+0,50) et 20 nœuds (−2,74).
- À 135°, le bateau dépasse le guide de 0,2 à 1,0 nœud ; à 150°, de 0,6 à 1,2 nœud.

**Départ au lof et virement subi, à 20 nœuds**

- Le bateau part au lof, peut virer malgré lui et prendre son spi à contre. Rien ne l'en empêche artificiellement.
- Un joueur simulé qui choque, abat et reborde repart toujours : 35 s au plus sur 511 départs au lof, 53 s depuis des positions forcées.
- Avec « Choquer tout », en ne suivant que les messages affichés, il repart dans les 288 cas essayés à 12 et 20 nœuds, en 55 s au plus.
- **L'équipage automatique seul peut rester bloqué** après un virement subi : c'est ce qui explique les −2,74 nœuds à 110° et 20 nœuds. C'est le sujet de l'étape E1, ci-dessous.

**Continuité** : avec le pas de calcul divisé par deux, la variation de force par pas diminue d'environ moitié, à 12 et 20 nœuds : pas de saut de force à l'établissement, au retrait, au dégonflement, au regonflement ni au passage à contre.

**Bout-dehors et gréement (étape C, 0.11.0)**

- Le bout-dehors a un état réel, de rentré (0,076 m au plus) à sorti (1,905 m), cotes documentées. Il sort ou rentre en 3 secondes, durée **estimée**.
- Le spi n'apparaît qu'une fois le bout-dehors sorti ; il s'en va avant que celui-ci rentre. Le bout-dehors seul ne change aucune force.
- Règle de classe C.8.3 : sans spi hissé, en train de monter ou de descendre, il doit être rentré. Un rappel discret s'affiche après 10 secondes (choix d'affichage), sans pénalité.
- **Ris et spi s'excluent** : le premier en place ou en mouvement bloque l'autre, quelle que soit la commande, et le libère quand il est terminé, annulé ou retiré. Simplification du jeu, pas une règle de classe.

**Simplifications**

- Sous spi, le bout-dehors ne peut pas être rentré. En vrai, on peut le lâcher sous charge.
- **Barbers et mou d'amure existent sur le vrai bateau, mais ne sont pas simulés**, faute de données sur leur effet. Le manuel cite deux barbers de 4 m ; North conseille de donner 30 à 46 cm de mou à l'amure presque vent arrière, sans chiffrer le gain.
- Amure et drisse n'ont pas de réglage : aucune donnée sur leur effet fin.

**Limites**

- **À 120° sous spi, équipage automatique, le bateau va moins vite par 20 nœuds (7,59) que par 16 (8,63)**, sur un essai par vent. Cause probable, d'après le diagnostic de l'étape E : départs au lof, virements subis et équipage bloqué, absents à 16 nœuds. Ce chiffre lui-même n'a pas été refait.
- Forces mesurées sans grand-voile et vers 10 nœuds : au-delà, c'est une extrapolation. La vitesse à 110° et 20 nœuds n'est pas validée.
- La correction du vent de tête de mât est un premier ordre, calculé vers 65°.
- Sont **estimés** : le facteur 0,85, les angles où le spi se vide, le spi à contre, le temps de gonflage, la vitesse d'écoute, la position du centre de poussée.
- L'établissement en 6 secondes, commodité d'essai de la 0.10.0 et de la 0.11.0, est remplacé par le hissage de D1.
- Trajet, plis et creux de la toile sont dessinés, pas calculés (`docs/modele-3d.md`).

**Abri du foc (A2) : étude close.** Effet réel, mais aucune mesure foc-spi trouvée. Aucune modélisation n'est retenue, faute de mesures suffisantes. Ni A2, ni une éventuelle suite (A3, A4, sans trace écrite) ne sont des étapes à faire. Le blocage à 16 nœuds et 120° reste ouvert.

**Ordre du foc : sujet clos, l'ordre de la 0.13.0 est gardé.** Le foc est roulé dès la drisse en haut, puis l'écoute est bordée. À rouvrir seulement avec un avis de navigateurs ou une mesure de l'abri du foc.

- Le manuel du J/80, le guide d'équipage J/80 et Yachting World roulent le foc après le spi ; North le roule vite, pour dégager le vent du spi.
- Séquence essayée dans une copie : foc roulé une fois l'écoute bordée, sans seuil de gonflement, délai maximal de 5, 10, 15 ou 20 s (estimé). Border prend 8 à 14 s ; à 15 s et plus, le délai ne joue jamais.
- Sans risée ajoutée : même durée, aucun départ au lof de plus, 3 à 18 % de poussée en plus pendant 30 s.
- **Critère non rempli** avec une risée de +40 % pendant l'enroulement, à 16 nœuds et 120° : 1 départ au lof au lieu de 0, sur 5 hissages allés en haut. Même risée au même instant, 48 tirages : 9 au lieu de 3 à 16 nœuds et 120°, 10 au lieu de 3 à 130°, mais 3 au lieu de 5 à 20 nœuds et 140°.
- Cause probable, non isolée : la risée trouve le spi plein, le foc encore déroulé et un équipier hors du rappel.
- **Réserve** : l'abri que le foc fait au spi n'est pas modélisé. Le gain de poussée est peut-être surestimé, et l'effet sur les départs au lof reste incertain. L'essai ne contredit pas les manuels.

**Conseil de hissage** : les 12 hissages essayés aboutissent en 90 s dès 120° du vent réel à 14 nœuds, 130° à 16, 140° à 18 et 150° à 20. Le panneau conseille ces angles depuis la 0.13.0. Ils dépendent de la traction de 350 N, **estimée**. Le conseil suit le vent moyen de 10 s, attend 3 s et garde 1,5 nœud de marge : 4 changements d'angle au plus en 30 minutes, à cap tenu à 125°. « Vous y êtes » compare le cap à la direction moyenne du vent sur 2 minutes, avec 6° de marge : 2 changements au plus en 30 minutes à conseil égal, contre 11 à 35 avant.

**Regonflement du spi** : sa durée suit la règle « 3 × √surface ÷ vent apparent ». Le facteur 3 est **estimé**, sans source : durée à vérifier sur des vidéos chronométrées. Il doit rester facile à changer : une seule valeur, `fillTime`, dans `src/data/spinnaker.js`.

**Forme 3D du spi : faite (0.14.0).** Guindant 12,2 m, chute 9,9 m, bordure 7,37 m, mi-hauteur 6,98 m, d'après le certificat ORC. Creux, tenue de la toile et part de lumière transmise restent **estimés**, sans photo réelle. Détails dans `docs/modele-3d.md`.

**Défauts connus du dessin, à reprendre dans l'étape FINITION :**

- **Balcon et filières : corrigé dans la 0.15.0** (trajet du spi par-dessus le balcon, foc par-dessus la filière). Le relevé qui suit décrit les versions précédentes.
- **Balcon et filières** : au hissage et à l'affalage, la voile et l'amure passent sous le balcon avant sur 30 % et 29 % des images, l'écoute sous le vent sur 9 %, celle au vent sur 44 % (dessous ou au contact). L'amure passe sous l'écoute à chaque croisement. Déroulé, le foc traverse le balcon par le bas. Relevé sur 13 645 images. À corriger avec le gréement ; filières et balcons à ramener de 0,60 à 0,45 m.
- **Spi trop bordé : corrigé dans le dessin (0.14.0).** La toile s'appuie sur la grand-voile, la physique ne change pas. Curseur balayé par pas de 1 %, dans les deux sens, de 80 à 160°, des deux bords, à 8, 12, 16 et 20 nœuds, soit 14 544 images :

| Contact | Avant | Après |
|---|---|---|
| Toile et grand-voile | 1 815 | 0 |
| Toile et bôme | 1 509 | 0 |
| Écoute et foc roulé | 502 | 0 |
| Écoute et haubans (frôlement) | 75 | 33 |
| Toile et balcon, étai, foc ou haubans, bateau parti au lof | 34 | 34 |

- **Écarts de physique avec la pratique, notés seulement** : ordre de l'affalage et amure qui s'envole si on la largue trop tôt. À étudier avec l'étape E.
- Sur téléphone, le haut du mât sort du cadre sans spi, et la coque passe en partie derrière le panneau à forte gîte. Réglages ouverts, le bateau est presque caché.
- Le contour d'un curseur choisi au clavier est coupé à droite.
- L'ombre du spi sur l'eau reste opaque : à voir avec l'ambiance.
- Fluidité à mesurer sur un vrai téléphone. Sur ordinateur, la durée médiane d'une image passe de 17,9 à 18,1 ms en qualité haute.

### Étape E : équipage sous spi

Tout ce qui suit vient d'essais sur une copie, le 27 décembre 2026, avec l'équipage Régate, la mer et les risées du jeu. **Rien n'est intégré ni publié.**

**Diagnostic**

- Départs au lof à 20 nœuds, sur 60 essais de 6 minutes : 64 à 110°, 29 à 120°, 5 à 130°, 1 à 140°, aucun à 150°. Aucun à 12 et 16 nœuds.
- Déclencheur : une risée de 5 à 6 nœuds, avec un vent plus serré que demandé (108°, médiane). Rappel, grand-voile, hale-bas et écoute sont déjà à leur limite ; le barreur, lui, n'abat jamais.
- Après un virement subi, l'équipage reborde grand-voile et hale-bas : le bateau reste vers 30 à 45° du vent, arrêté ou en marche arrière, et le barreur tente un virement qui n'aboutit pas.
- Après un empannage subi, le point d'écoute attend devant l'étai pendant que le barreur a déjà repris sa route.

**Gestes essayés seuls** (départs au lof ; tous les seuils sont estimés)

| Geste | 20 nœuds | 20 nœuds, risée +40 % | 16 nœuds, risée +40 % |
|---|---|---|---|
| Aucun (0.13.0) | 99 | 93 | 30 |
| Abattre de 10°, risée annoncée 2 s avant | 44 | 59 | 15 |
| Récupération, première version | 122 | 121 | 35 |
| Écoute choquée plus tôt | 90 | 94 | 19 |
| Annonce seule | 92 | 87 | 25 |
| Hale-bas choqué à la gîte | 90 | 92 | 33 |

- L'annonce essayée est trop parfaite : l'équipage connaît la vraie risée à venir. Le gain de l'abattée est donc un maximum probable, à revoir avec E2.
- **Critères non remplis** par l'ensemble abattée et récupération, gardés tels quels : gîte (+1,2° à 110° avec +40 %, pour 1° permis), route utile à 20 nœuds (−2,1 % à 140° et −1,3 % à 150°, pour 1 %), glissement sous le vent (5,1 % à 130° et 5,6 % à 140° avec +40 %, pour 5 %).

#### E1. Récupération après un incident : suspendue, non validée

**Trois incidents** : virement subi, empannage subi, départ au lof prolongé sans changement de bord. Le troisième vient d'être ajouté. Orientation proposée pour « prolongé » : barre en butée et cap qui ne revient plus. Le délai n'est pas fixé ; il reste à décider avant les essais, si possible avec l'avis du club. La version actuelle ne le traite que si le spi est resté entre deux bords.

**« Reparti »**, fixé avant les essais et gardé ensuite : cap à moins de 10° de la route, au moins 80 % de la vitesse normale, spi du bord du bateau et plein à 80 %, le tout tenu 10 s. Critère : 60 s au plus. En navigation normale, la 0.13.0 remplit presque toujours ces conditions, sauf à 20 nœuds : 34 % du temps à 110° et 73 % à 120°, départs au lof compris.

**Résultats de la version à l'essai**

| Positions de départ forcées | Reparties en 60 s | Pire cas | Critère |
|---|---|---|---|
| Virements subis, 12 et 20 nœuds | **272 sur 288** | 79 s | **Non rempli** |
| Empannages subis, 12 et 20 nœuds | **188 sur 192** | 125 s | **Non rempli** |
| Autres positions, 16 nœuds | 106 sur 108 | 68 s | Non exigé, 2 échecs |
| Départ au lof prolongé sans changement de bord | Non essayé | | À faire |

**Deux sortes d'échec, à compter séparément**

| Cause | Virements | Empannages | Autres positions | Relève de |
|---|---|---|---|---|
| Récupération trop lente, sans nouveau départ au lof | 3 sur 16 | 3 sur 4 | 2 sur 2 | E1 |
| Nouveau départ au lof pendant ou juste après le retour | 13 sur 16 | 1 sur 4 | 0 | E1 et E3 |

Ce partage aide à comprendre ; il n'efface aucun échec et ne change pas le critère. Les 22 échecs ont été rejoués, avec les mêmes temps : 8 sans nouveau départ au lof, 14 avec, sans chevauchement.

**Les 8 sans nouveau départ au lof**

| Cas | Ce qui retarde |
|---|---|
| 3 virements, 12 nœuds | 39 à 45 s pour remettre le spi du bon bord |
| 2 empannages à 20 nœuds et 1 autre position à 16 nœuds | Le spi se retrouve de nouveau du mauvais bord : deuxième récupération |
| 1 empannage, 12 nœuds | L'empannage que l'équipage lance pour revenir à sa route |
| 1 autre position, 16 nœuds | Route retrouvée en 28 s, mais conditions réunies à 68 s ; cause non isolée |

**Les 14 avec nouveau départ au lof** (13 virements et 1 empannage, tous à 20 nœuds)

- Tous remplissaient les conditions de « reparti » entre 27 et 47 s ; le départ au lof a coupé les 10 s à tenir.
- 11 finissent en virement subi, 4 à 8 s après avoir dépassé 25° d'écart ; 3 reviennent sans changer de bord.
- Les 13 virements viennent de 3 tirages de vent seulement, dont un en donne 8 : ce ne sont pas 13 preuves indépendantes.
- 13 autres essais ont eu un nouveau départ au lof et sont repartis à temps.

- **L'ancien résultat de 288 sur 288 pour l'équipage automatique ne prouve rien** : la définition de « reparti » était moins stricte et le geste était différent. À ne pas confondre avec les 288 récupérations faites par un joueur simulé, plus haut, qui restent valables pour la 0.13.0 avec leur propre définition.
- 22 empannages relevés dans les essais avec abattée : tous voulus par la récupération. Mais 7 ont été suivis d'un écart de plus de 25° dans les 30 s ; le geste a été revu depuis, et ce compte reste à refaire.
- Revenir par l'avant quand le bateau cule face au vent, plutôt que par l'arrière : essayé, sans gain net (274 sur 288, 188 sur 192, 104 sur 108).

**Reste à faire pour valider E1**

- Départ au lof prolongé sans changement de bord.
- Comparaison avec la 0.13.0, même définition de « reparti » ; médiane et cinq pires cas.
- Valeurs estimées à −30 % et +30 % : échecs donnés, 60 s non exigées.
- Départs au lof par minute sous contrôle, avant et après, et à part ceux des 30 s qui suivent une récupération.
- Plusieurs vents et angles, l'angle apparent noté à côté du réel.
- Le joueur règle et le barreur est automatique, puis l'inverse ; reprise en main pendant une récupération, sans saut.
- Incident pendant un hissage, un affalage ou un empannage ; `H`, `V`, `C` et annulation pendant une récupération : aucun état bloqué.
- Ce que fait l'équipage quand le bateau n'arrive ni à abattre ni à accélérer, cas comptés à part.
- Aide éteinte, ou sans spi : identique au bit près à la 0.13.0. Aucune régression des manœuvres validées ni des 288 récupérations du joueur.

Aucune valeur ne sera choisie pour atteindre 60 s.

### Étape D : proposition retenue (hissage, affalage, empannage)

**Ordre du travail** : D1 (hissage et affalage), physique seule d'abord, avec une commande d'essai simple ; puis maquette du panneau à valider ; puis panneau. D2 (empannage) seulement après validation de D1. Les deux sont faites.

**Principe** : comme pour le ris, chaque geste fait avancer un état réel à vitesse limitée. La force du spi dépend de la surface hissée et de son gonflement. L'établissement en 6 secondes disparaît. Interrompre garde chaque élément à sa place ; annuler repart en sens inverse depuis cette position.

#### D1. Hissage et affalage

| Hissage | Qui |
|---|---|
| 1. Sortir le bout-dehors | Équipier du milieu |
| 2. Amener l'amure au bout | Équipier arrière, fin par le barreur |
| 3. Hisser la drisse, écoute choquée | Équipier avant ; celui du milieu sort la voile |
| 4. Rouler le foc | Équipier arrière |
| 5. Border jusqu'au gonflement | Équipier arrière |

| Affalage (sous le vent, amure larguée) | Qui |
|---|---|
| 1. Dérouler le foc | Équipier arrière |
| 2. Prendre l'écoute, puis larguer l'amure : le spi se vide | Équipier du milieu |
| 3. Ramasser la bordure, puis affaler la drisse | Milieu et avant |
| 4. Rentrer le bout-dehors | Équipier arrière |

Un seul affalage est simulé. L'affalage au vent et le « mexicain » (North) sont réels, mais non simulés, comme le spi mouillé ou passé sous l'étrave.

**Rappel** : personne au plus fort de la manœuvre. Le barreur reste au vent, les trois autres travaillent près de l'axe. Chacun compte pour 82 kg à sa place réelle, 328 kg en tout. Estimation, spi plein, vent constant, barreur parfait :

| Vent, angle | Rappel complet | Moitié | Un quart |
|---|---|---|---|
| 12 nœuds, 110° | 13,5° | 16,6° | 18,7° |
| 16 nœuds, 110° | 19,5° | 22,4° | 24,3° |
| 16 nœuds, 140° | 4,1° | 6,1° | 9,8° |
| 20 nœuds, 110° | 26,1° | 30,3° | 21,6° (vitesse en baisse) |

Abattre avant de hisser ou d'affaler sera un conseil, pas une action automatique.

| Situation | Comportement |
|---|---|
| Spi gonflé trop tôt | La tension monte, la drisse ralentit puis s'arrête. Choquer ou abattre la libère |
| Drisse à mi-course | Surface partielle, voile qui bat, centre de poussée plus bas. On peut reprendre ou annuler |
| Affalage dans la brise | Tant que l'amure tient, le spi tire. Une fois larguée, il se vide et la drisse descend |
| Forte gîte | Les équipiers se tiennent à 35° et reprennent à 30°, comme pour le ris |
| « Virer » ou « Empanner » demandé | Refusé : « Finissez ou annulez d'abord la manœuvre du spi » |
| Le joueur vire à la barre | Rien ne l'empêche : le spi partiel passe à contre. « Choquer tout » et l'affalage restent possibles |

| Valeur | Statut |
|---|---|
| Ordre des gestes, rôles, foc roulé après et déroulé avant | Documentée (North, manuel J Europe) |
| Hauteur de drisse 10,07 m | Documentée (certificat) |
| Tensions du spi établi : drisse 897 N, amure 730, écoute 407, à 64° et 7 m/s de vent | Mesurée (thèse) |
| Équipier de 82 kg ; seuils de 35° et 30° | Estimée, déjà en place |
| Drisse : environ 1,2 m/s pour hisser, 2 m/s pour affaler | Estimée |
| Amure : environ 3 s ; ramassage : environ 4 s | Estimée |
| Traction possible à la main : environ 350 N | Estimée |
| Places exactes des équipiers | Estimée |
| Force d'un spi à moitié hissé | Manquante : prise proportionnelle à la surface exposée |

**Précisions décidées pour D1**

1. Annuler après avoir largué l'amure : la ramener dépend de la traction et des 350 N disponibles. Si c'est impossible, le dire et proposer de finir l'affalage. Jamais de retour instantané.
2. Essais de hissage à 20 nœuds, à 110, 120 et 140° : il peut échouer, mais le joueur doit toujours pouvoir affaler ou annuler.
3. Touche `H`, avec le panneau : mêmes protections que `R`. `Ctrl + H` et `Cmd + H` restent au navigateur.
4. Force du spi partiellement hissé : tester 30 % de moins et de plus. Dire si la durée, la gîte ou la réussite en dépendent.
5. Même sensibilité pour la vitesse de drisse et la traction à la main.
6. Interruption à chaque geste : le bateau reste manœuvrable et les équipiers libres retournent au rappel.
7. Risée pendant le hissage et l'affalage : gîte maximale et départs au lof, 9 tirages au moins, à 12, 16 et 20 nœuds.

**Résultats de la physique de D1 (validée, 0.12.0)**, valeurs de base, 12 tirages par cas, équipage automatique :

| Vent | Hissage à 110° | à 120° | à 140° |
|---|---|---|---|
| 8 nœuds | 12/12, 43 s | 12/12, 41 s | 12/12, 38 s |
| 12 nœuds | 12/12, 47 s | 12/12, 42 s | 12/12, 38 s |
| 16 nœuds | 0/12 | **4/12, 68 s : critère non rempli** | 12/12, 41 s |
| 20 nœuds | 0/12 | 0/12 | 2/12 |

- Quand la drisse bloque, choquer aide peu, car l'écoute est déjà filée. **Abattre à 150° a débloqué les 45 hissages essayés**, à 16 et 20 nœuds.
- La réussite dépend surtout de la traction à la main (350 N, estimée) : à 16 nœuds et 120°, 0/9 avec 245 N, 4/9 avec 350 N, 9/9 avec 455 N. La force du spi à mi-drisse compte moins (4/9 à −30 %, 1/9 à +30 %), la vitesse de drisse aussi (2/9 et 4/9).
- **Tension de drisse, calcul gardé** : à 16 nœuds et 120°, le blocage se joue à 362 N en moyenne contre 350 N de traction à la main. Environ trois quarts de cette tension viennent du gonflement minimal, estimé à 0,3, qui reste au spi écoute filée ; aucune mesure ne le confirme. Face aux quatre essais publiés, la tension est juste à 64° (+1 %), mais **sous-estimée de 31 à 41 % aux angles ouverts** (96, 124 et 141°) : la corriger rendrait le hissage plus dur. Une correction qui vide le spi plus loin a été refusée : elle remplit le critère (12/12), mais ne réussit plus que 237 récupérations sur 288. Le critère à 16 nœuds et 120° reste donc **non rempli**.
- **Risée de +40 % à l'affalage** : le cas normal du joueur est le spi établi. Sur 36 affalages : 17 départs au lof et 56° de gîte au plus à 16 nœuds, 28 départs et 65° à 20 nœuds. Les 4 et 2 départs relevés d'abord venaient de hissages suivis d'un affalage : 20 et 33 hissages sur 36 n'y étaient pas finis, et la risée, liée au déroulage du foc, n'y soufflait presque jamais.
- **Foc déroulé sans être bordé (foc libre), essayé puis écarté** : la durée ne monte pas. Sans risée ajoutée, la gîte la plus forte à 20 nœuds passe de 53 à 40°, dans une seule série de 36 affalages : c'est un indice, pas un résultat validé. Avec une risée de +40 %, elle ne change pas (56° à 16 nœuds, 65° à 20). De plus, un essai de D1 échoue (annuler l'affalage à 22 nœuds, amure larguée), et l'arrêt sur l'amure est un peu moins souvent annoncé après une annulation, à 20 et 22 nœuds (42 fois sur 48, contre 44). L'ordre actuel est gardé.
- L'affalage aboutit toujours. À 20 nœuds, spi établi, à 110 ou 120°, il faut souvent choquer et abattre d'abord.
- Outil : `tools/spi/hoist.mjs`.

**Panneau du spi (0.12.0)** : `H`, `Maj + H` et `C`, geste en cours, raison de chaque arrêt, ris grisé. Le conseil d'affalage apparaît à partir de 16 nœuds de vent moyen, à moins de 145° du vent (**estimé**) ; celui de hissage a changé dans la 0.13.0. Vent et angle sont moyennés, et le conseil ne cesse que 1,5 nœud plus bas ou 5° plus loin : une risée ne le fait pas clignoter. Le spi reste indiqué comme provisoire.

**Dessin de D1 (validé, 0.12.0)** : la toile sort de la trappe avant et y rentre. À l'affalage, l'amure revient vers la trappe, la têtière descend, un tas se forme sur la plage avant puis rentre. Le dessin n'a aucun effet sur la physique : trajet, plis et tas sont estimés, et les contacts avec les haubans et le balcon ne sont pas contrôlés. Détails dans `docs/modele-3d.md`.

**Panneau de D2 (validé, 0.13.0)** : `V` lance l'empannage, puis l'interrompt ou le reprend ; `Maj + V` l'annule. `H` attend la fin. À la barre seule, rien n'est commandé : `H` et `C` restent disponibles. 648 suites de trois commandes (`V`, `Maj + V`, `H`, `Maj + H`, `R`, `C`) à trois moments : aucun état bloqué.

#### D2. Empannage par l'intérieur

L'état réel est la position du point d'écoute, d'un bord à l'autre.

1. Abattre lentement vers le vent arrière, en choquant l'ancienne écoute.
2. Le point d'écoute arrive à l'étai et le spi se vide.
3. La nouvelle écoute le tire entre l'étai et le guindant.
4. La grand-voile traverse une fois le spi passé, tirée à la main comme aujourd'hui.
5. Lofer, choquer jusqu'à 1,80 m, regonfler.

Le bord du spi change quand sa force est presque nulle, donc sans saut.

| Situation | Comportement |
|---|---|
| Bateau pas assez abattu | Le point d'écoute reste devant l'étai, avec un message pour abattre |
| Lofé trop tôt | Spi à contre, comme aujourd'hui |
| Nouvelle écoute bordée trop tard | Le spi bat plus longtemps, le bateau ralentit |
| Joueur qui choque et abat | Le passage reprend, ou le spi revient sur l'ancien bord. Jamais de blocage |

Le spi enroulé autour de l'étai est réel, mais non simulé.

| Valeur | Statut |
|---|---|
| Passage entre étai et guindant, ordre des gestes | Documentée (guide J/Boats, North) |
| Route de 135° du vent réel, 90° entre les deux bords | Documentée (North) |
| Choquer jusqu'à 1,80 m après le passage | Documentée (North) |
| Bôme tirée à la main : 0,6 rad/s | Estimée, déjà en place |
| Reprise de la nouvelle écoute : environ 1,5 m/s, voile vide | Estimée |
| Angle qui laisse passer le point d'écoute : environ 160° | Estimée |
| Forces pendant le passage | Manquante |

**Convention des 160°** : ils sont comptés par rapport au **vent apparent**, le seul que sente la voile. Équivalences du modèle actuel, spi établi, vent constant :

| Vent | 160° apparent, soit en vent réel | 160° réel, soit en vent apparent |
|---|---|---|
| 8 nœuds | 170° | 135° |
| 12 nœuds | environ 169° | 142° |
| 16 nœuds | environ 168° | 146° |
| 20 nœuds | environ 167° | 148° |

Compté en vent réel, le passage s'ouvrirait donc 12 à 25° d'apparent plus tôt, spi encore bien gonflé : empannage plus facile, mais peu crédible. Retenu pour D2 : 160° **apparent**.

**Résultats de la physique de D2 (validée, 0.13.0)**, 12 tirages par cas, équipage automatique :

| Vent, angle | Réussis | Avant le passage | Spi regonflé, en tout | Gîte la plus forte |
|---|---|---|---|---|
| 8 nœuds, 120° | 12/12 | 6,3 s | 23 s | 15° |
| 8 nœuds, 140° | 12/12 | 5,5 s | 23 s | 15° |
| 12 nœuds, 120° | 12/12 | 5,8 s | 18 s | 17° |
| 12 nœuds, 140° | 12/12 | 5,3 s | 19 s | 17° |
| 16 nœuds, 120° | 12/12 | 5,5 s | 17 s | 22° |
| 16 nœuds, 140° | 12/12 | 5,0 s | 17 s | 23° |
| 20 nœuds, 120° | 12/12, **1 départ au lof** | 5,8 s | 22 s | 38° |
| 20 nœuds, 140° | 12/12 | 4,9 s | 18 s | 23° |

- Le spi se vide selon le chemin du point d'écoute, donc selon l'écoute filée, pas selon le temps.
- Pause, annulation, double annulation et « Choquer tout » à chaque geste, de 8 à 20 nœuds : 1 440 cas sur 1 440 repartent. Les 288 récupérations restent identiques.
- **Reprise après une pause** : le point d'écoute avançait d'un coup de 0,7 à 1,2 m. Le mou est maintenant repris à la vitesse normale de l'écoute : 0,032 m au plus par pas de calcul au changement d'ordre.
- Outils : `tools/spi/gybe*.mjs`.

**Limites de D2**

- **Vidage, vitesse des écoutes et regonflement sont estimés** : aucune mesure trouvée pendant le passage.
- À 20 nœuds et 120°, une double annulation peut mettre **71 s** à repartir (pire cas des essais).
- À 20 nœuds en partant de 120°, **un départ au lof sur 12 empannages**.
- Sur téléphone, à forte gîte, la coque est en partie cachée par le panneau : à reprendre dans FINITION.
- L'enroulement autour de l'étai n'est pas simulé.

#### Commandes prévues

| Action | Ordinateur | 375 px |
|---|---|---|
| Hisser, interrompre, reprendre, affaler | `H` ou bouton | Un grand bouton, qui change selon l'état |
| Annuler | `Maj + H` ou bouton | Second bouton |
| Empanner | `V`, déjà en place | « Empanner » |
| Choquer tout | `C`, déjà en place | Bouton |

Le geste en cours et sa progression s'affichent comme pour le ris.

#### Tests et critères

| Test | Critère |
|---|---|
| Sans spi | Identique au bit près |
| Spi entièrement hissé | Identique au bit près au modèle de B |
| Interruption, reprise, annulation à chaque geste | Aucun saut de position ni de force |
| Continuité à 12 et 20 nœuds | Variation divisée par deux environ avec le pas |
| Poids de l'équipage | 328 kg à tout instant |
| Commandes au hasard, ris compris | Aucun état bloqué, ris et spi jamais ensemble |
| D1 : manœuvre complète à 8, 12 et 16 nœuds, à 120 et 140° | Terminée en moins de 60 s |
| D1 : affalage à 20 nœuds | Toujours possible après avoir choqué et abattu |
| D2 : empannage à 8, 12 et 16 nœuds | Réussi dans tous les tirages |
| D2 : empannage raté exprès, à 12 et 20 nœuds | Reparti en moins de 60 s en choquant et en abattant |
| Affichage | 1280 et 375 px, avec captures |

Tout écart est montré, sans changer le critère.

## 8. Décisions à prendre

1. Le jeu restera-t-il gratuit et non commercial ? Le service météo envisagé (Open-Meteo) n'est gratuit que dans ce cas.
2. Ordinateur d'abord, avec un mode mobile simplifié ?
3. Spi Ouest-France : des parcours inspirés de l'épreuve, sans logo ni nom de sponsor ?
4. Licences : voir ci-dessous. À résoudre avant la 1.0.0.

Les points 1 à 3 ont été proposés dans le plan de départ ; je n'y ai pas encore répondu précisément.

**État des licences** (27 décembre 2026). Aucune licence n'est choisie.

| Élément | État |
|---|---|
| Code source | Dépôt public, aucune licence |
| Three.js 0.188, seule bibliothèque livrée | MIT. Sa mention de licence est absente du site publié, alors que la licence demande de la conserver |
| Outils de construction et de développement | MIT, ISC, BSD-3-Clause, Apache-2.0 et MPL-2.0 ; non livrés avec le jeu |
| Modèles 3D | Générés par le code, en partie repris de Voiles de Quiberon, sans fichier de licence non plus |
| Textures | Générées par le code ; ni image, ni son, ni police intégrés |
| Icône du site | Fichier du projet, origine non notée |

À résoudre avant la 1.0.0 :

- Code ouvert, ou tous droits réservés ?
- Jeu gratuit et non commercial ? (point 1)
- Suis-je le seul auteur des parties reprises de Voiles de Quiberon ?
- Où afficher la mention de Three.js dans le jeu publié ?
- Usage du nom J/80 et des données tirées des guides, de l'ORC et de la thèse : avis juridique à demander.

**À prévoir** : les données ouvertes de courant ont une maille de 2 km, trop large pour les passages étroits du Golfe du Morbihan. Il faudra un modèle local, annoncé comme estimé.
