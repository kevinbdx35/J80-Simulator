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
