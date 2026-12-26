// Gabarits HTML : toute valeur insérée est échappée, sauf le HTML produit par html`` ou brut().
class Html {
  constructor(texte) { this.texte = texte; }
  toString() { return this.texte; }
}

const REMPLACEMENTS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const echapper = (valeur) => String(valeur).replace(/[&<>"']/g, (c) => REMPLACEMENTS[c]);
export const brut = (texte) => new Html(texte);

function rendre(valeur) {
  if (valeur === null || valeur === undefined || valeur === false || valeur === true) return '';
  if (valeur instanceof Html) return valeur.texte;
  if (Array.isArray(valeur)) return valeur.map(rendre).join('');
  return echapper(valeur);
}

export function html(morceaux, ...valeurs) {
  return new Html(morceaux.reduce((sortie, morceau, i) => sortie + rendre(valeurs[i - 1]) + morceau));
}
