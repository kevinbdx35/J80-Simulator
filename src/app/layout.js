// Quand passer à la mise en page téléphone. Mêmes conditions que dans styles.css : un test vérifie qu'elles ne divergent pas.
// La largeur ne suffit pas : un téléphone à l'horizontale dépasse 700 px, mais il lui manque la hauteur.
export const PHONE = '(max-width: 700px), (max-height: 500px)';
/** À l'horizontale : deux colonnes. Sinon les panneaux s'empilent. */
export const PHONE_WIDE = '(orientation: landscape) and (max-height: 500px)';
