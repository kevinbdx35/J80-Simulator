# J80 Simulator

Simulateur nautique du voilier J/80, en 3D dans le navigateur. JavaScript, Three.js et Vite.

**État : étape 1 sur 9, le socle.** La mer, le ciel et le vent sont affichés ; il n'y a pas encore de bateau. Ne pas utiliser pour naviguer.

```bash
npm install
npm run dev      # http://localhost:5180
npm test
npm run build
```

Glisser pour tourner la vue, molette ou pincement pour s'approcher. `?quality=low`, `medium` ou `high` choisit la qualité d'image.

## Architecture

- `src/sim/` : le calcul, à pas fixe de 1/120 s, sans Three.js ni navigateur. `env/` contient le vent, les vagues, les grains, le soleil et les feux.
- `src/data/` : les valeurs et leurs sources.
- `src/render/` : l'affichage. Il lit le simulateur et ne le modifie jamais.
- `src/app/` : relie le tout.

Une partie du vent, de l'eau, du ciel et des outils vient de [Voiles de Quiberon](https://github.com/kevinbdx35/-Voiles-de-Quiberon-), par copie. Les deux projets sont indépendants.
