import './styles.css';
import { App } from './app/app.js';
import { QUALITIES } from './render/world.js';

const boot = document.getElementById('boot');

function fail(title, detail) {
  const h = document.createElement('p');
  h.className = 'boot-title';
  h.textContent = title;
  const p = document.createElement('p');
  p.className = 'boot-text';
  p.textContent = detail;
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Recharger';
  b.addEventListener('click', () => location.reload());
  boot.classList.remove('done');
  boot.setAttribute('role', 'alert');
  boot.replaceChildren(h, p, b);
}

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

function launch() {
  if (!hasWebGL2()) {
    fail('WebGL 2 est indisponible', "Activez l'accélération matérielle ou utilisez une version récente de Chrome, Firefox ou Edge.");
    return;
  }
  const canvas = document.getElementById('view');
  const asked = new URLSearchParams(location.search).get('quality'); // ?quality=low, medium ou high
  const app = new App(canvas, QUALITIES.includes(asked) ? asked : 'medium');
  if (import.meta.env.DEV) window.__app = app;

  let last = performance.now();
  let errors = 0;
  let stopped = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stopped = true;
    fail('Affichage 3D interrompu', 'Le pilote graphique a libéré le contexte. Rechargez pour reprendre.');
  });

  const frame = (now) => {
    if (stopped) return;
    requestAnimationFrame(frame);
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    try {
      app.update(dt);
      errors = 0;
      boot.classList.add('done');
    } catch (err) {
      console.error(err);
      // Une erreur isolée ne coupe pas la navigation ; une série, si.
      if (++errors > 5) {
        stopped = true;
        fail('Le simulateur a rencontré une erreur', err?.message || 'Erreur inconnue');
      }
    }
  };
  requestAnimationFrame(frame);
}

try {
  launch();
} catch (err) {
  console.error(err);
  fail("Le simulateur n'a pas pu démarrer", err?.message || 'Erreur inconnue');
}
