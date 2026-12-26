# Modèle 3D du J/80 : vérifié et approximatif

Le J/80 est un quillard : quille fixe en plomb, à bulbe, boulonnée à la coque. Rien n'y est mobile ni réglable.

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
| Barre d'écoute, winchs, rails de foc, chandeliers | position | plan A2 |

## Approximatif

- **Sections de coque** : aucun plan de formes publié. Seuls le contour, le livet et le dessous sont mesurés ; la rondeur entre les deux est interprétée.
- **Quille** : épaisseur du voile (10 % de la corde), largeur (0,30 m) et section du bulbe.
- **Safran** : épaisseur. **Barre franche** : longueur et cintre.
- **Cockpit** : hauteur des hiloires, arrière ouvert ; le plan ne tranche pas.
- **Accastillage** : tailles et formes simplifiées, balcons et filières compris. Largeur du second étage de barres de flèche.
- **Couleurs** : choisies.
- **Absents** : lattes, écoutes, palans, équipage, seconds rails de foc, marquages de classe.
- **Bout-dehors** : montré rentré ; il servira au spi, à l'étape 4.

## Prise de ris

Le dessin lit `b.reef`, l'état de la physique : aucune horloge ni animation propre. À pleine surface, les sommets sont identiques à ceux d'avant le ris.

- **Documenté** : guindant tenu par ralingue ou coulisseaux, les deux étant admis (règles de classe 2024, C.10.2 b iii) ; crochets d'amure sur la ferrure avant de bôme ; une seule bosse, à la chute, de 8 mm ; balancine en câble depuis la tête de mât ; hauteur minimale du ris, 1,20 m.
- **Estimé** : choix des coulisseaux (la voile reste au mât et s'empile sur la bôme) et leur écart ; place et taille des œillets ; chemin de la bosse, un brin de chaque côté, et sa couleur ; forme du crochet ; volume et plis de la toile ferlée ; ampleur des poches du guindant.
- **Absent** : garcettes, faute de source ; équipier au mât.
- **Montrés seulement sous ris** : balancine, drisse, bosse, œillets, crochet, pour ne pas changer l'aspect de la pleine surface.

### Défauts connus, antérieurs au ris

- La grand-voile entière traverse haubans et barres de flèche à partir de 52° de bôme.
- La bôme elle-même traverse le bas-hauban vers 69°, alors que la physique la laisse aller à 82° (valeur estimée).
- Sous ris, la toile s'appuie sur les haubans : rien ne les traverse jusqu'à 70° de bôme. Au-delà, il reste le bas de la voile, là où la bôme les traverse déjà.
