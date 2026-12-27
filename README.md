# J80 Simulator

Simulateur nautique du voilier J/80, en 3D dans le navigateur. JavaScript, Three.js et Vite.

**État : physique du J/80, prise de ris comprise, et un spi provisoire, au sac au départ, que l'équipage hisse, empanne et affale.** Le bateau navigue à toutes les allures dans le vent et des vagues dont la hauteur suit le vent moyen. Il n'y a pas encore de courant en jeu. Le panneau affiché est un banc d'essai provisoire. Ne pas utiliser pour naviguer.

```bash
npm install
npm run dev      # http://localhost:5180
npm test
npm run polar    # vitesses simulées et publiées
npm run build
```

Glisser pour tourner la vue, molette ou pincement pour s'approcher. `?quality=low`, `medium` ou `high` choisit la qualité d'image.

## Commandes

- `←` `→` ou `A` `D` (`Q` `D` en AZERTY) : barre, tenue tant que la touche est enfoncée. Ensuite le bateau garde son cap.
- `V` : virer ou empanner. Sous spi, empanner seulement : pendant la manœuvre, `V` interrompt ou reprend, `Maj` + `V` annule. Mêmes protections que `R`.
- `R` : l'action du bouton jaune du panneau « Ris » (prendre, interrompre, reprendre, larguer). `Maj` + `R` : annuler, donc renvoyer la voile ou reprendre le ris. Après un changement de sens, un bouton attend une seconde.
- Un curseur atteint avec `Tab` se règle aux flèches. Après la souris ou le doigt, `←` `→` reviennent à la barre et `↑` `↓` règlent encore le curseur.
- `H` : l'action du bouton jaune du panneau « Spi », encore provisoire (hisser, interrompre, reprendre, affaler). `Maj` + `H` : annuler. Mêmes protections que `R`. « Sortir le bout-dehors » (Réglages) le commande seul. Le ris et le spi s'excluent. `C` ou le bouton « Choquer tout » : largue grand-voile, hale-bas, foc déroulé et spi ; un second appui reprend les réglages. Le bateau reste à barrer.
- Toucher un réglage le reprend à l'aide automatique. Décocher « Maintien du cap » pour barrer sans aide.

## Versions

`CHANGELOG.md` décrit chaque version ; le numéro s'affiche en bas des réglages. Résultats montrés d'abord ; après accord, et seulement alors :

1. `npm version minor --no-git-tag-version` pour une nouveauté, `patch` pour une correction ;
2. ajouter l'entrée en tête de `CHANGELOG.md` (un test vérifie que les numéros concordent) ;
3. `npm test`, puis ensemble : commit, étiquette `v0.0.0` au bon numéro et push. Jamais de push d'un travail non validé.

## Physique

Le J/80 est un **quillard** : sa quille est fixe, lestée de 675 kg, et n'a aucune commande. Le mot « dérive » désigne ici seulement le glissement latéral du bateau.

- **Voiles** : grand-voile et foc coupés en trois tranches, chacune avec son vent apparent, son angle et son creux. Les réglages ne changent que la forme et l'angle des voiles ; la vitesse et la gîte en découlent.
- **Quille** : surface et allongement mesurés sur le plan du chantier. Le bateau dérive jusqu'à ce que la quille équilibre la force latérale des voiles ; elle décroche au-delà de 13°.
- **Gîte** : équilibre entre les voiles, la force de la quille et du safran, les formes de coque, le lest, le poids du reste du bateau et l'équipage.
- **Puissance** : au près, la vitesse plafonne vers 15 nœuds de vent. Au-delà, il faut aplatir et ouvrir les voiles ; l'aide automatique le fait.
- **Aides** : elles jouent un bon équipage, pas un équipage parfait. Délais et vitesses de réaction sont estimés.
- **Calage** : les vitesses publiées supposent une mer formée par le vent. Le bassin d'essai applique donc cette mer (`REFERENCE_SEA`).
- **Safran** : seul organe de direction ; il décroche et prend l'air à forte gîte.

`src/data/j80.js`, et `src/data/spinnaker.js` pour le spi, rangent chaque paramètre en documenté, estimé ou calibré, avec sa source ou sa raison. `docs/modele-3d.md` fait de même pour le dessin.

## Architecture

- `src/sim/` : le calcul, à pas fixe de 1/120 s, sans Three.js ni navigateur. `env/` contient le vent, les vagues, le courant, les grains, le soleil et les feux (ces quatre derniers ne sont pas encore accessibles en jeu) ; `boat/`, le J/80.
- `src/data/` : les valeurs et leurs sources.
- `src/render/` : l'affichage. Il lit le simulateur et ne le modifie jamais.
- `src/app/` : relie le tout, avec le panneau d'essai.
- `tools/` : bassin d'essai et comparaison aux vitesses publiées.

Une partie du vent, de l'eau, du ciel, des outils et du modèle 3D vient de [Voiles de Quiberon](https://github.com/kevinbdx35/-Voiles-de-Quiberon-), par copie. Les deux projets sont indépendants.
