// Clavier. Un curseur choisi au clavier garde ses flèches ; choisi à la souris ou au doigt, il rend gauche et droite à la barre.
const HELM = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

/** Commande d'une touche, ou null. `slider` : 'keys' si un curseur a été atteint au clavier, 'pointer' à la souris, sinon null. */
export function command(e, slider = null) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.getModifierState?.('AltGraph')) return null;
  const side = HELM[e.code];
  if (side) return e.code.startsWith('Arrow') && slider === 'keys' ? null : { type: 'helm', side };
  if (e.repeat) return null;
  if (e.code === 'KeyV') return { type: 'turn' };
  if (e.code === 'KeyC') return { type: 'loose' };
  if (e.code === 'KeyR') return { type: e.shiftKey ? 'reef-cancel' : 'reef-main' };
  if (e.code === 'KeyH') return { type: e.shiftKey ? 'spi-cancel' : 'spi-main' };
  return null;
}

/** @param on {helm(code, side), release(code), releaseAll(), turn(), loose(), reef(slot), spi(slot)} */
export function listenKeys(on) {
  let grabbed = null; // dernier élément touché à la souris ou au doigt
  window.addEventListener('pointerdown', (e) => { grabbed = e.target.closest?.('label')?.querySelector('input') ?? e.target; }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') grabbed = null;
    const range = e.target.type === 'range';
    const c = command(e, range ? (grabbed === e.target ? 'pointer' : 'keys') : null);
    if (!c) return;
    if (c.type === 'helm') { e.preventDefault(); on.helm(e.code, c.side); }
    else if (c.type === 'turn') on.turn();
    else if (c.type === 'loose') on.loose();
    else {
      const [panel, slot] = c.type.split('-');
      on[panel](slot);
    }
  });
  window.addEventListener('keyup', (e) => on.release(e.code));
  window.addEventListener('blur', () => on.releaseAll());
}
