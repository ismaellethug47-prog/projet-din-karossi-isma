import { readFileSync } from 'node:fs';
import { jourISO } from './outils.js';

const lire = (nom) => readFileSync(new URL(`../data/${nom}`, import.meta.url), 'utf8');

const { sourates } = JSON.parse(lire('coran.json'));

/** Extrait les références valides (« 51:55 ») d'un texte, dans l'ordre et sans doublon. */
export function lireReferences(texte) {
  const valides = [];
  const erreurs = [];
  for (const ligne of texte.split(/[\s,;]+/).filter(Boolean)) {
    const [, s, a] = /^(\d{1,3}):(\d{1,3})$/.exec(ligne) ?? [];
    if (sourates[s - 1]?.versets[a - 1]) valides.push(`${Number(s)}:${Number(a)}`);
    else erreurs.push(ligne);
  }
  return { valides: [...new Set(valides)], erreurs };
}

export const REFERENCES_PAR_DEFAUT = lireReferences(lire('versets-du-jour.txt')).valides;

export function verset(reference) {
  const [s, a] = reference.split(':').map(Number);
  const sourate = sourates[s - 1];
  const [arabe, francais] = sourate.versets[a - 1];
  return {
    reference,
    arabe,
    francais,
    sourate: s,
    numero: a,
    nom: sourate.nom,
    tafsir: `https://quranenc.com/fr/browse/french_mokhtasar/${s}/${a}`,
  };
}

/** Le même verset pour tout le monde, de minuit à minuit heure de Paris. */
export function versetDuJour(references, date = new Date()) {
  const jour = Math.floor(Date.parse(`${jourISO(date)}T00:00:00Z`) / 86400000);
  return verset(references[jour % references.length]);
}
