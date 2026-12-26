import { Router } from 'express';
import { quizComplet, themes } from '../contenus.js';
import { enregistrerQuestions, lignes, pool, transaction } from '../db.js';
import { html } from '../html.js';
import { champ, entier, entiers, normaliser, pluriel } from '../outils.js';
import * as vue from '../page.js';
import { reserveAdmin } from '../securite.js';
import { boutonsPublication, publier } from './admin.js';

export const adminQuiz = Router();
adminQuiz.use(reserveAdmin);

const RETOUR = ['/admin/quiz', 'Tous les quiz'];
const ecran = (res, { titre, texte, retour = RETOUR, scripts, erreur, info }, contenu) => res.page(
  { titre, admin: true, scripts },
  html`${vue.bandeau(titre, texte, retour)}<div class="cadre bloc">${vue.avis(erreur, 'erreur')}${vue.avis(info)}${contenu}</div>`,
);

adminQuiz.get('/', async (req, res) => {
  const tous = await lignes(`select q.id, q.titre, q.publie_le, (select count(*) from questions where quiz_id = q.id) as nombre
    from quiz q order by q.cree_le desc`);
  ecran(res, { titre: 'Quiz', retour: ['/admin', 'Espace des administrateurs'], info: req.query.fait && 'C’est fait.' }, html`
<div class="actions ligne"><a class="bouton rouge" href="/admin/quiz/nouveau">Créer un quiz</a><a class="bouton contour" href="/admin/quiz/coller">Coller un quiz</a></div>
<ul class="lignes">${tous.map((q) => html`<li><div><a href="/admin/quiz/${q.id}">${q.titre}</a><p>${pluriel(q.nombre, 'question')}</p></div>
${q.publie_le ? html`<span class="etat ${q.publie_le > new Date() ? 'programme' : 'publie'}">${q.publie_le > new Date() ? 'Prévu' : 'Publié'}</span>` : html`<span class="etat brouillon">Brouillon</span>`}</li>`)}</ul>`);
});

/**
 * Lit un quiz collé en texte. Une question par bloc, séparés par une ligne vide :
 * la question, puis « * bonne réponse » et « - mauvaise réponse », puis « Explication : » et « Source : ».
 */
export function lireQuizColle(texte) {
  return texte.replace(/\r/g, '').split(/\n\s*\n/).filter((b) => b.trim()).map((bloc) => {
    const q = { enonce: '', choix: [], explication: '', source: '' };
    for (const ligne of bloc.split('\n').map((l) => l.trim()).filter(Boolean)) {
      const choix = /^([*-])\s*(.+)$/.exec(ligne);
      const info = /^(explication|source)\s*:\s*(.*)$/i.exec(ligne);
      if (choix) q.choix.push({ texte: choix[2], juste: choix[1] === '*' });
      else if (info) q[info[1].toLowerCase()] = info[2];
      else q.enonce = `${q.enonce} ${ligne}`.trim();
    }
    q.enonce = q.enonce.replace(/^\d+\s*[.)]\s*/, '');
    return q;
  });
}

/** Met les questions au propre et renvoie le premier problème trouvé. */
function verifierQuestions(brutes) {
  const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const questions = (Array.isArray(brutes) ? brutes : []).slice(0, 100).map((q) => ({
    enonce: texte(q?.enonce, 500),
    choix: (Array.isArray(q?.choix) ? q.choix : []).slice(0, 8).map((c) => ({ texte: texte(c?.texte, 300), juste: c?.juste === true })).filter((c) => c.texte),
    explication: texte(q?.explication, 2000),
    source: texte(q?.source, 1000),
  })).filter((q) => q.enonce || q.choix.length);
  const probleme = questions.map((q, i) => {
    if (!q.enonce) return `Question ${i + 1} : écrivez la question.`;
    if (q.choix.length < 2) return `Question ${i + 1} : il faut au moins deux réponses.`;
    if (!q.choix.some((c) => c.juste)) return `Question ${i + 1} : indiquez la bonne réponse.`;
    return null;
  }).find(Boolean);
  return { questions, erreur: questions.length ? probleme : 'Ajoutez au moins une question.' };
}

adminQuiz.get('/coller', (req, res) => pageColler(res));

const pageColler = async (res, { titre, texte, erreur } = {}) => ecran(res, { titre: 'Coller un quiz', texte: 'Pratique pour reprendre vos formulaires Google.', erreur }, html`
<form method="post" class="formulaire">${vue.saisie({ nom: 'titre', texte: 'Titre du quiz', valeur: titre, maxlength: 200 })}
${vue.zone({ nom: 'texte', texte: 'Les questions', valeur: texte, lignes: 16, max: 100000, aide: 'Une ligne vide entre deux questions. Une étoile devant la bonne réponse, un tiret devant les autres.' })}
<button class="bouton rouge">Créer le brouillon</button></form>
<h2>Exemple</h2><pre>Combien de sourates y a-t-il dans le Coran ?
- 99
* 114
- 144
Explication : Le Coran compte 114 sourates.
Source : Le Coran

Quelle est la première sourate ?
* Al-Fatihah
- Al-Baqarah</pre>`);

const creerOuModifier = (id, v, questions) => transaction(async (client) => {
  const valeurs = [v.titre, v.description, v.theme_id, normaliser(`${v.titre} ${v.description} ${questions.map((q) => q.enonce).join(' ')}`)];
  const { rows: [quiz] } = id
    ? await client.query('update quiz set titre = $1, description = $2, theme_id = $3, recherche = $4 where id = $5 returning id', [...valeurs, id])
    : await client.query('insert into quiz (titre, description, theme_id, recherche) values ($1, $2, $3, $4) returning id', valeurs);
  await enregistrerQuestions(client, quiz.id, questions);
  await client.query('delete from quiz_ressources where quiz_id = $1', [quiz.id]);
  await client.query('insert into quiz_ressources select $1, id from ressources where id = any($2)', [quiz.id, v.ressources]);
  return quiz.id;
});

adminQuiz.post('/coller', async (req, res) => {
  const v = { titre: champ(req.body, 'titre', 200), texte: champ(req.body, 'texte', 100000), description: '', theme_id: null, ressources: [] };
  const { questions, erreur } = verifierQuestions(lireQuizColle(v.texte));
  if (!v.titre || erreur) return pageColler(res.status(400), { ...v, erreur: erreur ?? 'Donnez un titre.' });
  return res.redirect(303, `/admin/quiz/${await creerOuModifier(null, v, questions)}?fait=1`);
});

async function formulaire(req, res, q, erreur) {
  const [tousThemes, contenus] = await Promise.all([themes(), lignes('select id, titre from ressources order by titre limit 2000')]);
  const lies = new Set(q.lies);
  ecran(res, { titre: q.id ? q.titre || 'Quiz' : 'Créer un quiz', erreur, info: req.query.fait && 'C’est enregistré.', scripts: ['admin.js'] }, html`
${q.id && html`<p><a href="/quiz/${q.id}">Essayer le quiz</a></p>`}
<form method="post" action="/admin/quiz/${q.id ?? 'nouveau'}" class="formulaire" data-editeur-quiz>
${vue.saisie({ nom: 'titre', texte: 'Titre', valeur: q.titre, maxlength: 200 })}
${vue.saisie({ nom: 'description', texte: 'En une phrase', valeur: q.description, requis: false, maxlength: 300 })}
${vue.choix({ nom: 'theme_id', texte: 'Thème', valeur: q.theme_id, options: [['', 'Sans thème'], ...tousThemes.map((t) => [t.id, t.titre])] })}
<input type="hidden" name="questions" value="${JSON.stringify(q.questions)}">
<div data-questions></div><noscript>${vue.avis('Activez JavaScript pour modifier les questions.', 'erreur')}</noscript>
<button type="button" class="bouton contour" data-ajouter-question>Ajouter une question</button>
${contenus.length > 0 && html`<details${lies.size > 0 && html` open`}><summary>Contenus liés, proposés à la fin du quiz</summary><div class="cases">${contenus.map((r) => html`<label class="case"><input type="checkbox" name="ressources" value="${r.id}"${lies.has(r.id) && html` checked`}> ${r.titre}</label>`)}</div></details>`}
${boutonsPublication(q)}</form>
${q.id && html`<form method="post" action="/admin/quiz/${q.id}/supprimer"><p>Les scores de ce quiz seront aussi effacés.</p><button class="bouton contour" data-confirmer="Appuyez encore pour supprimer">Supprimer ce quiz</button></form>`}`);
}

adminQuiz.get('/nouveau', (req, res) => formulaire(req, res, { questions: [], lies: [] }));

adminQuiz.get('/:id', async (req, res, next) => {
  const id = entier(req.params.id);
  const q = id && await quizComplet(id, true);
  if (!q) return next();
  q.lies = (await lignes('select ressource_id from quiz_ressources where quiz_id = $1', [id])).map((l) => l.ressource_id);
  q.questions = q.questions.map(({ enonce, choix, explication, source }) => ({ enonce, choix, explication, source }));
  return formulaire(req, res, q);
});

adminQuiz.post(['/nouveau', '/:id'], async (req, res, next) => {
  const ancien = req.params.id && await quizComplet(entier(req.params.id), true);
  if (req.params.id && !ancien) return next();
  let brutes = [];
  try { brutes = JSON.parse(req.body.questions); } catch { /* traité comme une liste vide */ }
  const { questions, erreur } = verifierQuestions(brutes);
  const v = {
    titre: champ(req.body, 'titre', 200), description: champ(req.body, 'description', 300),
    theme_id: entier(req.body.theme_id), ressources: entiers(req.body.ressources),
  };
  const sansSource = req.body.action === 'publier' && questions.findIndex((q) => !q.source) + 1;
  const probleme = (!v.titre && 'Donnez un titre.') || erreur || (sansSource && `Question ${sansSource} : indiquez la source avant de publier.`);
  if (probleme) return formulaire(req, res.status(400), { ...v, id: ancien?.id, publie_le: ancien?.publie_le, questions, lies: v.ressources }, probleme);
  const id = await creerOuModifier(ancien?.id, v, questions);
  await publier('quiz', id, req.body);
  return res.redirect(303, `/admin/quiz/${id}?fait=1`);
});

adminQuiz.post('/:id/supprimer', async (req, res) => {
  await pool.query('delete from quiz where id = $1', [entier(req.params.id)]);
  res.redirect(303, '/admin/quiz?fait=1');
});
