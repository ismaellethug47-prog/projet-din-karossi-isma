export const FUSEAU = 'Europe/Paris';

/** Minuscules sans accents, pour que « priere » trouve « Prière ». */
export const normaliser = (texte) => texte
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/[œŒ]/g, 'oe').replace(/[’'`]/g, ' ')
  .toLowerCase().replace(/\s+/g, ' ').trim();

export const slug = (texte) => normaliser(texte).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'theme';

/** Un motif LIKE par mot cherché. */
export const motifs = (recherche) => normaliser(recherche).split(' ').filter(Boolean).slice(0, 8)
  .map((mot) => `%${mot.replace(/[\\%_]/g, '\\$&')}%`);

/** Lit un champ de formulaire : toujours une chaîne, nettoyée et bornée. */
export const champ = (corps, nom, max = 300) => {
  const valeur = corps?.[nom];
  return typeof valeur === 'string' ? valeur.replace(/\0/g, '').trim().slice(0, max) : '';
};

/** Identifiant entier positif, ou null. */
export const entier = (valeur) => {
  const n = Number(valeur);
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
};

/** Cases à cocher : une ou plusieurs valeurs, rendues en entiers. */
export const entiers = (valeur) => [valeur ?? []].flat().map(entier).filter(Boolean);

export const emailValide = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200;

export const pluriel = (n, mot, mots = `${mot}s`) => `${n} ${n > 1 ? mots : mot}`;

export function duree(secondes) {
  if (!secondes) return '';
  if (secondes < 60) return pluriel(secondes, 'seconde');
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return pluriel(minutes, 'minute');
  const reste = minutes % 60;
  return `${Math.floor(minutes / 60)} h${reste ? ` ${String(reste).padStart(2, '0')}` : ''}`;
}

export const taille = (octets) => (octets >= 1e9
  ? `${(octets / 1e9).toFixed(1).replace('.', ',')} Go`
  : `${Math.max(1, Math.round(octets / 1e6))} Mo`);

export const dateLongue = (date) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: FUSEAU }).format(date);

/** Date du jour à Paris, au format AAAA-MM-JJ. */
export const jourISO = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(date);
