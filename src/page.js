import { html } from './html.js';
import { ARCHES, icone, illustration } from './dessins.js';
import { duree, pluriel } from './outils.js';

export const SITE = 'Et rappelle';
// Change à chaque mise en ligne, pour que les navigateurs ne gardent pas l'ancien style.
const VERSION = process.env.RENDER_GIT_COMMIT?.slice(0, 8) ?? Date.now();

export const CATEGORIES = {
  preche: { chemin: 'preches', nom: 'Prêches', seul: 'Prêche', aide: 'Écouter un rappel' },
  recitation: { chemin: 'recitations', nom: 'Récitations', seul: 'Récitation', aide: 'Écouter le Coran' },
  tarawih: { chemin: 'tarawih', nom: 'Tarawih', seul: 'Tarawih', aide: 'Les prières du Ramadan' },
  explication: { chemin: 'explications', nom: 'Explications de sourates', seul: 'Explication', aide: 'Comprendre le Coran' },
  lecture: { chemin: 'lectures', nom: 'Textes à lire', seul: 'Texte', aide: 'Lire à son rythme' },
};

const MENU = [['/', 'accueil', 'Accueil'], ['/themes', 'themes', 'Thèmes'], ['/quiz', 'quiz', 'Quiz'], ['/ecrire', 'ecrire', 'Écrire']];

export function page({ titre, description, compte, chemin = '', scripts = [], admin = false }, contenu) {
  return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre ? `${titre} · ${SITE}` : `${SITE} : audios, textes et quiz sur l’islam`}</title>
<meta name="description" content="${description || 'Prêches, récitations, tarawih, explications de sourates et quiz. Gratuit et ouvert à tous.'}">
<meta name="theme-color" content="#123f5a">
${admin && html`<meta name="robots" content="noindex">`}
<link rel="icon" href="/icone.svg?v=${VERSION}" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icone-180.png?v=${VERSION}">
<link rel="stylesheet" href="/polices/atkinson-hyperlegible/latin-400.css">
<link rel="stylesheet" href="/polices/atkinson-hyperlegible/latin-700.css">
<link rel="stylesheet" href="/polices/amiri/arabic-400.css">
<link rel="stylesheet" href="/site.css?v=${VERSION}">
<script src="/site.js?v=${VERSION}"></script>
${scripts.map((s) => html`<script src="/${s}?v=${VERSION}" defer></script>`)}
</head>
<body>
<a class="evitement" href="#contenu">Aller au contenu</a>
<header class="entete cadre">
<a class="marque" href="/"><img src="/logo.svg?v=${VERSION}" alt="" width="1079" height="922">${SITE}</a>
<button type="button" class="taille" data-taille hidden>Agrandir le texte</button>
<nav class="menu" aria-label="Menu principal">${MENU.map(([lien, dessin, nom]) => html`<a href="${lien}"${(lien === '/' ? chemin === '/' : chemin.startsWith(lien)) && html` aria-current="page"`}>${icone(dessin)}<span>${nom}</span></a>`)}</nav>
</header>
${compte?.role === 'admin' && html`<p class="barre-admin cadre"><a href="/admin">${icone('compte', 24)} Espace des administrateurs</a></p>`}
<main id="contenu">${contenu}</main>
<footer class="pied"><div class="cadre">
<strong>${SITE}</strong>
<nav aria-label="Bas de page"><a href="/compte">${compte ? 'Mon compte' : 'Se connecter'}</a><a href="/ecrire">Nous écrire</a><a href="/a-propos">À propos et vos données</a></nav>
</div></footer>
</body>
</html>`;
}

export const bandeau = (titre, texte, retour) => html`<div class="bandeau cadre">
${retour && html`<a class="retour" href="${retour[0]}">${icone('retour', 26)}${retour[1]}</a>`}
<h1>${titre}</h1>${texte && html`<p>${texte}</p>`}</div>`;

export const avis = (texte, genre = 'info') => texte && html`<p class="avis ${genre}" role="${genre === 'erreur' ? 'alert' : 'status'}">${texte}</p>`;

export const vide = (texte) => html`<p class="vide">${texte}</p>`;

export function carteRessource(r) {
  const audio = r.format === 'audio';
  const details = [CATEGORIES[r.categorie].seul, r.auteur, duree(r.duree)].filter(Boolean).join(', ');
  return html`<li class="piste"><div><h3><a href="/ressource/${r.id}">${r.titre}</a></h3><p>${details}</p></div>
<a class="bouton ${audio ? 'rouge' : 'bleu'}" href="/ressource/${r.id}" aria-label="${audio ? 'Écouter' : 'Lire'} : ${r.titre}">${icone(audio ? 'ecouter' : 'lire', 28)}${audio ? 'Écouter' : 'Lire'}</a></li>`;
}

export const carteQuiz = (q) => html`<li class="piste"><div><h3><a href="/quiz/${q.id}">${q.titre}</a></h3>
<p>${[pluriel(q.nombre, 'question'), q.description].filter(Boolean).join('. ')}</p></div>
<a class="bouton bleu" href="/quiz/${q.id}" aria-label="Jouer : ${q.titre}">${icone('quiz', 28)}Jouer</a></li>`;

export const carteTheme = (t) => html`<a class="theme" href="/themes/${t.slug}">${illustration(t.illustration)}<span><strong>${t.titre}</strong><span>${t.description}</span></span></a>`;

export const liste = (elements) => html`<ul class="pistes">${elements}</ul>`;

export const recherche = (valeur = '') => html`<form class="recherche" action="/chercher" role="search">
<label for="recherche">${valeur ? 'Chercher autre chose' : 'Ou cherchez un mot'}</label>
<div><input id="recherche" name="q" type="search" value="${valeur}" placeholder="Par exemple : patience" required maxlength="100">
<button class="bouton bleu carre">${icone('chercher', 28)}Chercher</button></div></form>`;

export function pages(numero, total, parPage, lien) {
  const derniere = Math.ceil(total / parPage);
  if (derniere <= 1) return '';
  return html`<nav class="pages" aria-label="Pages">
${numero > 1 && html`<a class="bouton contour" href="${lien(numero - 1)}">${icone('retour', 26)}Page précédente</a>`}
<span>Page ${numero} sur ${derniere}</span>
${numero < derniere && html`<a class="bouton contour" href="${lien(numero + 1)}">Page suivante${icone('suivant', 26)}</a>`}</nav>`;
}

export const versetDuJour = (v) => html`<section class="verset" aria-label="Verset du jour">
<div class="verset-texte"><h1>Le verset du jour</h1>
<p class="arabe" lang="ar" dir="rtl">${v.arabe}</p>
<p class="traduction">${v.francais}</p>
<p class="reference">Sourate ${v.sourate}, ${v.nom}, verset ${v.numero}. Traduction de Muhammad Hamidullah.</p>
<a class="bouton orange" href="${v.tafsir}">Trouvez le tafsir de ce verset ici</a></div>
<div class="verset-image">${ARCHES}</div></section>`;

export const saisie = ({ nom, id = nom, texte, valeur = '', type = 'text', aide, requis = true, ...autres }) => html`<div class="champ">
<label for="${id}">${texte}${!requis && html` <small>(facultatif)</small>`}</label>
${aide && html`<p id="aide-${id}" class="aide">${aide}</p>`}
<input id="${id}" name="${nom}" type="${type}" value="${valeur}"${requis && html` required`}${aide && html` aria-describedby="aide-${id}"`}${Object.entries(autres).map(([k, v]) => html` ${k}="${v}"`)}></div>`;

export const zone = ({ nom, texte, valeur = '', lignes = 5, aide, requis = true, max = 5000 }) => html`<div class="champ">
<label for="${nom}">${texte}${!requis && html` <small>(facultatif)</small>`}</label>
${aide && html`<p id="aide-${nom}" class="aide">${aide}</p>`}
<textarea id="${nom}" name="${nom}" rows="${lignes}" maxlength="${max}"${requis && html` required`}${aide && html` aria-describedby="aide-${nom}"`}>
${valeur}</textarea></div>`;

export const choix = ({ nom, texte, valeur, options, aide }) => html`<div class="champ"><label for="${nom}">${texte}</label>
${aide && html`<p class="aide">${aide}</p>`}
<select id="${nom}" name="${nom}">${options.map(([v, t]) => html`<option value="${v}"${String(v) === String(valeur ?? '') && html` selected`}>${t}</option>`)}</select></div>`;

/** Texte saisi par un admin : paragraphes séparés par une ligne vide, titres précédés de « ## ». */
export const texteRiche = (texte) => texte.split(/\r?\n\s*\r?\n/).filter((p) => p.trim()).map((p) => (p.startsWith('## ')
  ? html`<h2 dir="auto">${p.slice(3)}</h2>`
  : html`<p dir="auto">${p}</p>`));
