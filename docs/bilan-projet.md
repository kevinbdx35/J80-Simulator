# J80 Simulator : bilan du projet au 26 décembre 2026

## Ton rôle, Claude

Tu me conseilles sur ce projet ; un autre Claude (Claude Code) écrit le code sur mon ordinateur. Aide-moi à :

- comprendre et critiquer ce qu'il me propose, surtout la physique et le réalisme nautique ;
- décider de la suite et de l'ordre des étapes ;
- rédiger des demandes claires à lui transmettre, avec les limites et les contrôles attendus.

Réponds en français, simplement. Tu n'as pas accès au code : si une information manque ici, dis-le et propose-moi la question à poser à Claude Code. N'invente aucune caractéristique du J/80.

## 1. Le projet

Un simulateur nautique expert, dans le navigateur, consacré au seul voilier J/80. Il est indépendant de mon ancien jeu, Voiles de Quiberon, dont certaines parties ont été copiées (vent, eau, ciel, outils, modèle 3D).

- **Technique** : JavaScript, Three.js, Vite. Environ 4 000 lignes.
- **Dépôt public** : https://github.com/kevinbdx35/J80-Simulator

**Objectif final**

- Navigation libre : Baie de Quiberon, Golfe du Morbihan, Baie de Saint-Malo.
- Compétition : Saint-Malo, et Spi Ouest-France à La Trinité-sur-Mer.
- Grand-voile, foc et spi réglables ; vent, vagues, courants, marées ; météo réaliste par zone.
- Tableau de bord complet, mode expert, aides débrayables, mode apprentissage, adversaires pilotés par l'ordinateur.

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

| Étape | Contenu | État |
|---|---|---|
| 1 | Socle : mer, ciel, vent, vagues, horloge | Faite, en ligne |
| 2 | Physique sans spi | Faite, en ligne |
| 2 bis | Correction de la grand-voile pleine surface | Faite, en ligne |
| **2 ter** | **Prise de ris** | **Terminée : les 5 étapes sont faites et validées** |
| 3 | J/80 jouable : finition du bateau, instruments de base, Baie de Quiberon | À faire |
| 4 | Spi : hissage, empannage, affalage, départ au lof | À faire |
| 5 | Vagues, marée, courants, météo réelle | À faire |
| 6 | Interface complète, mode expert, aides | À faire |
| 7 | Golfe du Morbihan, puis Saint-Malo | À faire |
| 8 | Régates et adversaires | À faire |
| 9 | Mode apprentissage, optimisation finale | À faire |

**Commits, tous sur `main`** : `2943fb5` (socle), `b9eaa61` (physique, quille fixe), `621a62d` (correction de la grand-voile), `ed7a939` (physique du ris), `b36d0be` (manœuvre du ris), `9955ee3` (modèle 3D du ris), `fa025b3` (butée de bôme), `3c8d3e5` (seuils de l'équipier), `22e3445` (changements de bord). Chaque version est décrite dans `CHANGELOG.md` ; version actuelle : 0.8.5.

**Tests** : 127 sur 127, ris et son interface, butée de bôme et changements de bord compris. Compilation réussie.

**Mise en ligne** : chaque push sur `main` lance les tests, la compilation, puis la publication sur GitHub Pages. La dernière version publiée est jouable sur https://kevinbdx35.github.io/J80-Simulator/.

## 4. Ce qui fonctionne

- Navigation à toutes les allures, virements et empannages, barre au clavier ou aux boutons.
- Huit réglages de voiles : écoute de grand-voile, chariot, hale-bas, cunningham, bordure, pataras, écoute de foc, chariots de foc. S'y ajoute la position de l'équipage.
- Trois aides débrayables : réglage des voiles, équipage, maintien du cap.
- Vent réel et apparent, risées, vagues qui freinent et font rouler, gîte, glissement latéral, départ au lof si le bateau est trop toilé.
- Modèle 3D d'après les plans du constructeur.

**Ce qui est provisoire ou absent** : le panneau de gauche est un banc d'essai, pas l'interface finale ; seul le panneau du ris a été dessiné et validé en maquette. Il n'y a ni terre, ni parcours, ni spi, ni son, ni équipage visible.

## 5. Physique

**Modèle** : chaque voile est coupée en trois tranches, avec leur vent, leur angle et leur creux. La vitesse et la gîte découlent de l'équilibre des forces ; elles ne sont jamais imposées.

**Dimensions** : coque 8,00 m, flottaison 6,70 m, bau 2,50 m, tirant d'eau 1,50 m, 1 450 kg lège, grand-voile 21 m², foc 14 m².

**Paramètres** : 56 documentés, 99 estimés, 5 calibrés. Sources principales : manuel J Europe, guide J/Boats 2000, certificat ORC 2019, documentation ORC VPP 2023, règles de classe 2024, guide North Sails.

**Précision** : comparé aux 33 vitesses publiées au foc (6 à 20 nœuds de vent), l'écart moyen est de 0,06 nœud et le pire de 0,17, à l'angle au vent exact (jusqu'à la 0.8.3, le bateau d'essai naviguait jusqu'à 2,8° à côté). **Cet accord est obtenu avec le réglage automatique**, qui a aussi servi au calage. Bien réglé, le bateau va trop vite : 0,09 nœud en moyenne et 0,44 au pire, à 100° et 20 nœuds (à refaire).

**Vitesses dans les vagues du simulateur, réglage automatique (nœuds). À refaire** : mesurées avant la 0.8.4.

| Vent réel | 45° | Gîte à 45° | 60° | 90° | 135° |
|---|---|---|---|---|---|
| 8 | 5,20 | 7° | 5,93 | 6,27 | 4,86 |
| 12 | 5,96 | 22° | 6,64 | 7,11 | 6,21 |
| 15 | 6,14 | 25° | 6,82 | 7,54 | 6,88 |
| 18 | 6,14 | 27° | 6,90 | 7,84 | 7,08 |
| 20 | 6,05 | 28° | 6,89 | 7,96 | 7,30 |
| 25 | 5,66 | 30° | 6,69 | 8,04 | 8,32 |

À 135°, moyenne de six départs : le bateau peut se caler sur une vague, et la vitesse dépend alors du départ.

**Butée de bôme** : la bôme s'arrête contre les haubans à 68,6°, angle calculé depuis les cotes de `j80.js` et non écrit en dur. Il est **estimé**, entre 63 et 72° environ, parce que l'écartement des cadènes, le rayon de la bôme et le recul de son axe le sont ; une mesure sur un vrai bateau peut les remplacer. La bôme ralentit sur les 2,5 derniers degrés (largeur estimée). Aucun paramètre n'a été recalé. Les 33 vitesses publiées ne changent pas et ne valident donc pas cette butée.

**Limite** : l'appui de la voile sur les haubans est dessiné, mais la physique l'ignore : la forme et la force de la voile n'en tiennent pas compte.

**Changement de bord** : la force dépend de la face de la voile que le vent frappe. Elle s'efface quand le vent longe la voile depuis la chute, sur les 30 derniers degrés (largeur estimée ; de 20 à 40°, la gîte maximale d'un empannage commandé à 25 nœuds va de 38 à 30°). La bôme ne passe que si le vent la pousse vers l'autre bord ou si l'équipage la tire. Sa vitesse reste une règle simple : ni son inertie ni sa masse ne sont calculées.

**Limite** : le foc à contre n'est pas simulé. Pris du mauvais côté pendant un virement, il bat sans pousser l'étrave.

**Points faibles connus**

- Aucune vitesse publiée à 25 nœuds, ni au foc au-delà de 100° du vent : ces résultats sont plausibles, pas vérifiés.
- L'excès du bateau bien réglé grandit quand on s'écarte du vent : 0,05 nœud à 45-52°, 0,30 à 100°. Un recalage unique, avec la courbe de résistance de Delft et des points de vérification choisis avant, a échoué : écart moyen de 0,24 nœud au lieu de 0,13, pire de 1,12. Le modèle est gardé tel quel.
- À 8,06 nœuds, le modèle demandait environ 1 470 N de résistance de vagues au foc et 900 N sous spi. L'écart vient surtout des voiles : spi d'essai trop puissant, bateau trop gîté. Spi dépuissancé, il tombe à environ 360 N. Ni la gîte ni le frein de mer ne l'expliquent. La résistance de coque reste inchangée.
- La poussée du foc paraît un peu forte à 90°.
- Le guide 2000 annonce 1 315 kg, le certificat ORC 2019 1 438 kg. L'équipage et la surface de spi du guide sont inconnus, comme l'état de mer des deux sources.
- Jusqu'à la 0.8.3, le barreur automatique naviguait jusqu'à 4° trop près du vent dans les vagues. C'est corrigé, mais les tableaux marqués « à refaire » datent d'avant. Ils seront recalculés une seule fois, avec l'équipage Régate. Premiers écarts mesurés : jusqu'à +0,25 nœud à 90° et 25 nœuds, et 0,15 nœud au plus sur l'effet du ris.
- Depuis la 0.8.5, à 25 nœuds, environ neuf virements automatiques sur dix réussissent du premier coup (210 sur 240 essais) et les autres au second. Le bateau prend de la vitesse avant de virer, dose sa barre et repart sur l'ancien bord en cas d'échec. Avant, un virement sur deux échouait et le bateau restait coincé. À 22 nœuds et moins, tous les essais réussissent.

**Défauts notés, non étudiés**
- Virement demandé en pleine prise de ris : il échoue souvent à 20 nœuds et presque toujours à 25, la grand-voile étant à moitié descendue.
- L'effet du cunningham au portant dépasse la plage plausible : +0,44 nœud à 120° et 25 nœuds, contre −0,07 à +0,29. Il vient du recul du creux par le vent, estimé. À corriger lors d'un prochain changement de physique.
- Le coût de la gîte sur la coque est mal déterminé.
- La force de la mer supposée par les vitesses publiées est connue à environ 25 % près.
- Poids de l'équipage (328 kg), inerties et décrochages sont estimés. L'avis de navigateurs de J/80 serait précieux.

## 6. Le ris

**Décidé** : un seul ris, à 1,20 m au-dessus du point d'amure (position provisoire, minimum de la jauge), drisse au mât, manœuvre progressive. Pas de second ris : aucune documentation fiable de son équipement n'a été trouvée.

**Géométrie** : guindant 7,94 m au lieu de 9,14 m, bordure 3,51 m, surface 16,6 m² (79 %). Le centre d'effort de la grand-voile descend de 5,45 à 4,94 m.

**Manœuvre** : choquer écoute et hale-bas, envoyer un équipier au mât, mollir la drisse, crocher le point d'amure, étarquer la drisse, border la bosse, regagner le rappel. Environ 34 s pour prendre le ris et 30 s pour le larguer, avec des vitesses de gestes estimées. L'équipier n'est plus au rappel pendant ce temps. On peut interrompre, reprendre ou annuler à tout moment : la suite repart toujours de l'état réel de la voile.

**Arrêts de l'équipier** : il se tient pendant un virement ou un empannage, et quand la gîte dépasse 35° ; il reprend sous 30°. Ces deux seuils sont **estimés**.

**Essais de la manœuvre** (8 à 25 nœuds, 45 à 150°, vagues et risées ; prises et largages complets, interrompus, repris ou annulés) : les 3 240 essais se terminent, sans chavirage.

| Barre | Aides de réglage et d'équipage | Prise la plus longue | Gîte max | Empannages involontaires |
|---|---|---|---|---|
| Barré | oui | 40 s | 35° | 0 sur 648 |
| Au milieu | oui | 40 s | 36° | 0 sur 648 |
| Figée | oui | 41 s | 36° | 9 sur 648 |
| Au milieu | non | 72 s | 59° | 0 sur 648 |
| Figée | non | 74 s | 53° | 37 sur 648 |

Les empannages viennent d'une barre figée pendant la manœuvre : la grand-voile choquée, le bateau n'est plus ardent, et la barre qui le compensait le fait abattre. Sans manœuvre, aucun empannage. Au-delà de 90° de gîte, le modèle n'a jamais été validé.

**Commandes** : un bouton et la touche `R`, l'étape en cours affichée, annulation possible. Pas de prise de ris automatique. Bordure et cunningham sans effet sous ris.

**Tension du guindant** : sous ris, la commande de cunningham n'agit pas. C'est la drisse étarquée qui avance le creux, à mesure que le guindant se tend. Cet effet est **estimé** à celui d'un cunningham à mi-course : milieu d'un intervalle inconnu, faute de mesure sur un J/80.

**Effet mesuré. À refaire** (version 0.8.0 ; tableaux complets dans `docs/validation-ris.md`). Vitesse avec ris moins pleine surface, en nœuds, dans les vagues : réglage automatique, puis meilleur réglage trouvé pour chacun. En gras, les écarts significatifs : plus de 0,05 nœud et plus que la dispersion.

| Vent | 45° | 60° | 90° | 120° | 135° | 150° |
|---|---|---|---|---|---|---|
| 8 | **−0,30** ; **−0,31** | **−0,29** ; **−0,28** | **−0,47** ; **−0,59** | **−0,75** ; **−0,66** | −0,05 ; −0,08 | **−0,36** ; **−0,35** |
| 12 | −0,05 ; **−0,07** | **−0,08** ; **−0,07** | **−0,27** ; **−0,30** | **−0,34** ; **−0,32** | **−0,36** ; **−0,45** | −0,06 ; −0,13 |
| 15 | −0,01 ; −0,02 | −0,02 ; −0,03 | **−0,20** ; **−0,22** | **−0,32** ; **−0,37** | **−0,37** ; **−0,40** | **−0,33** ; **−0,28** |
| 18 | −0,00 ; −0,02 | +0,00 ; −0,03 | **−0,13** ; **−0,18** | **−0,29** ; **−0,21** | −0,00 ; −0,03 | +0,00 ; −0,00 |
| 20 | −0,00 ; −0,01 | +0,02 ; −0,02 | −0,04 ; **−0,18** | −0,04 ; −0,05 | **−0,22** ; **−0,30** | +0,00 ; +0,01 |
| 25 | +0,02 ; +0,02 | **+0,11** ; +0,01 | **+0,21** ; **−0,11** | **−0,57** ; **−1,05** | **−0,45** ; **−0,53** | **−0,39** ; **−0,45** |

L'écart de −1,05 nœud à 120° et 25 nœuds vient du ris lui-même, qui enlève de la surface à une vitesse où la résistance de coque du modèle augmente peu. Ce n'est ni un calage sur une vague, ni un seuil : sans vagues mobiles, il reste de −0,86 à −0,88 selon l'hypothèse prise pour le creux des voiles. Aucune vitesse publiée au foc ne dépasse 8,2 nœuds : il n'est pas vérifié pour un vrai J/80.

Au meilleur gain au vent, l'écart va de −0,22 nœud à 8 nœuds de vent à une valeur nulle de 15 à 25 nœuds.

- **Aucun gain de vitesse n'est démontré.** Les deux gains du réglage automatique, à 25 nœuds et 60 ou 90°, disparaissent quand la pleine surface est bien réglée.
- **Utile** au près et au petit largue dès 18 nœuds : 2 à 3° de gîte maximale en moins dans les risées et 15 à 20 % de force de safran en moins à 18 et 20 nœuds, sans perte de vitesse mesurable.
- **Neutre** en vitesse au près de 15 à 25 nœuds. À gîte moyenne égale, la pleine surface dépuissancée va aussi vite.
- **Pénalisant** jusqu'à 12 nœuds, et presque partout à partir de 90°. Les écarts nuls à 135 et 150° par 18 et 20 nœuds viennent des vagues trop régulières : les deux bateaux s'y calent sur la même vague.
- **Incertitude principale** : la tension du guindant, estimée. À 45° et 25 nœuds, l'écart va de −0,34 à +0,24 nœud d'un extrême à l'autre : le signe de l'effet dans la brise est donc inconnu.

**Modèle 3D** : il lit l'état de la physique, sans animation propre. À pleine surface, les voiles sont identiques à celles d'avant. Coulisseaux, œillets, chemin de la bosse et toile ferlée sont **estimés** ; le détail est dans `docs/modele-3d.md`.

**Haubans** : ni la voile, entière ou réduite, ni la bôme ne les traversent plus.

**Vérifié, plausible, inconnu**

- **Vérifié sur source** : un ris existe sur le J/80, avec crochet d'amure, une bosse et la drisse au mât ; dimensions de la voile entière. **Vérifié par le calcul** : continuité de surface et de force, manœuvre toujours terminée, réglages rendus.
- **Plausible** : moins de gîte et de force de safran, perte par petit temps et au portant, durée d'environ 30 s.
- **Inconnu** : tension réelle du guindant et donc effet sur la vitesse dans la brise, hauteur exacte du ris, vitesse des gestes, limites de gîte d'un équipier, effort réel dans la barre, départs au lof avec un barreur ordinaire. Aucune mesure d'un J/80 sous ris n'a été trouvée.

**Améliorations futures, non codées**

- Équipage automatique trop parfait : lui donner un délai et une vitesse de réaction.
- Réglage automatique perfectible à 100° et 120°.
- À 90° et 25 nœuds, il laisse le cunningham à zéro, ce qui coûte environ 0,3 nœud.
- À 25 nœuds, l'empannage volontaire fait gîter autant que le violent. À revoir avant l'empannage sous spi : largeur de la zone d'effacement, vitesse de la bôme tirée à la main, inertie de la bôme.
- Interface complète, sur téléphone : les réglages ouverts cachent le bateau, et le haut du mât sort de l'écran pendant la manœuvre du ris.
- Interface : essai avec un vrai lecteur d'écran à faire.
- Vagues trop régulières, qui favorisent le calage du bateau sur l'une d'elles.
- Voiles immergées calculées comme si elles étaient dans l'air.

**Spi, validé dans son principe, à commencer après le ris et l'équipage moins parfait**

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

- Les points de calage du spi, de 90 à 120°, seront choisis avant tout essai. Écart accepté : 0,25 nœud jusqu'à 14 nœuds de vent, 0,40 au-delà ; 0,10 en moyenne absolue.
- Abandonnés : réduction de 20 % de la résistance de coque et seuil de 8,5 nœuds.
- Ne pas adopter la table ORC du spi tangonné ni ajouter de surface parce que le résultat s'approche. Retrouver d'abord la version ORC de 2019, celle du certificat.
- À 110° sous foc, par 25 nœuds, la vitesse monte brusquement dès 25 % de réduction : vrai passage au planing ou défaut du modèle ? Donner la courbe de résistance.
- Pas de spi avec un ris : choix de simplification, pas une interdiction du manuel.
- Empannage par l'intérieur, comme le décrit le guide J/Boats 2000. Par l'extérieur, que le guide réserve à plus de 20 nœuds : option future.

## 7. Décisions à prendre

1. Valider chaque étape du ris, l'une après l'autre.
2. Activer GitHub Pages pour rendre le jeu jouable en ligne, ou suspendre la publication automatique ?
3. Le jeu restera-t-il gratuit et non commercial ? Le service météo envisagé (Open-Meteo) n'est gratuit que dans ce cas.
4. Ordinateur d'abord, avec un mode mobile simplifié ?
5. Spi Ouest-France : des parcours inspirés de l'épreuve, sans logo ni nom de sponsor ?
6. Le dépôt est public et sans licence : en choisir une ?

Les points 3 à 5 ont été proposés dans le plan de départ ; je n'y ai pas encore répondu précisément.

**À prévoir** : les données ouvertes de courant ont une maille de 2 km, trop large pour les passages étroits du Golfe du Morbihan. Il faudra un modèle local, annoncé comme estimé.
