/** Crée un élément, ses propriétés et ses enfants. */
export const el = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

/** Écrit un texte seulement s'il change : un lecteur d'écran ne relit pas la même phrase. */
export const say = (e, text) => { if (e.textContent !== text) e.textContent = text; };
