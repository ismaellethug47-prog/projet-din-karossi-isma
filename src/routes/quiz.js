import { Router } from 'express';
import { listeQuiz, quizComplet } from '../contenus.js';
import { pool } from '../db.js';
import { icone } from '../dessins.js';
import { html } from '../html.js';
import { entier, pluriel } from '../outils.js';
import * as vue from '../page.js';

export const quiz = Router();

quiz.get('/', async (req, res) => {
  const tous = await listeQuiz();
  res.page({ titre: 'Quiz' }, html`${vue.bandeau('Les quiz', 'À la fin, vous voyez votre score, les bonnes réponses et leurs sources.')}
<div class="cadre bloc">${tous.length ? vue.liste(tous.map(vue.carteQuiz)) : vue.vide('Les premiers quiz arrivent bientôt.')}</div>`);
});

const charger = async (req, res, next) => {
  const id = entier(req.params.id);
  res.locals.quiz = id && await quizComplet(id, res.locals.compte?.role === 'admin');
  next(res.locals.quiz ? undefined : 'route');
};
const retour = (q) => (q.theme ? [`/themes/${q.theme_slug}`, q.theme] : ['/quiz', 'Tous les quiz']);

quiz.get('/:id', charger, (req, res) => {
  const { quiz: q } = res.locals;
  const premier = /^\d$/.test(req.query.r) ? Number(req.query.r) : -1;
  res.page({ titre: q.titre, description: q.description, scripts: ['quiz.js'] }, html`${vue.bandeau(q.titre, q.description, retour(q))}
<form class="cadre bloc quiz" method="post" action="/quiz/${q.id}" data-quiz>
${q.questions.map((question, n) => {
  const plusieurs = question.choix.filter((c) => c.juste).length > 1;
  return html`<fieldset><legend><span class="etape">Question ${n + 1} sur ${q.questions.length}</span>${question.enonce}</legend>
${plusieurs && html`<p>Plusieurs réponses sont possibles.</p>`}
<div class="reponses">${question.choix.map((c, i) => html`<label class="reponse"><input type="${plusieurs ? 'checkbox' : 'radio'}" name="q${question.id}" value="${i}"${n === 0 && i === premier && html` checked`}><span>${c.texte}</span></label>`)}</div></fieldset>`;
})}
<button class="bouton rouge" data-fin>${icone('valider')}Voir mon score</button></form>`);
});

/** Une question est réussie quand toutes les bonnes réponses, et seulement elles, sont cochées. */
export function corriger(questions, corps) {
  return questions.map((question) => {
    const choisis = [corps?.[`q${question.id}`] ?? []].flat().map(Number);
    return { ...question, choisis, reussie: question.choix.every((c, i) => c.juste === choisis.includes(i)) };
  });
}

const encouragement = (part) => {
  if (part === 1) return 'Tout est juste, bravo !';
  if (part >= 0.7) return 'Très beau score !';
  if (part >= 0.4) return 'Bien joué. Les explications vous aideront à compléter.';
  return 'Chaque question est une occasion d’apprendre. Lisez les réponses et retentez !';
};

quiz.post('/:id', charger, async (req, res) => {
  const { quiz: q, compte } = res.locals;
  const corrections = corriger(q.questions, req.body);
  const points = corrections.filter((c) => c.reussie).length;
  const total = corrections.length;
  if (compte && total) {
    await pool.query('insert into scores (compte_id, quiz_id, points, total) values ($1, $2, $3, $4)', [compte.id, q.id, points, total]);
  }
  res.page({ titre: `Score : ${q.titre}` }, html`${vue.bandeau(q.titre, '', retour(q))}
<div class="cadre bloc"><div class="score"><strong>${points} sur ${total}</strong><span>${encouragement(total ? points / total : 0)}</span></div>
<p>${compte ? html`Votre score est gardé dans <a href="/compte">votre compte</a>.` : html`Pour garder vos prochains scores, vous pouvez <a href="/compte/creer">créer un compte</a>.`}</p>
<h2>Les réponses</h2>
<ol class="corrections">${corrections.map((c) => html`<li class="${c.reussie ? 'juste' : 'faux'}"><h3>${c.enonce}</h3>
<p class="verdict">${c.reussie ? '✓ Bonne réponse' : c.choisis.length ? '✕ Pas tout à fait' : '✕ Pas de réponse'}</p>
${!c.reussie && c.choisis.length > 0 && html`<p>Votre réponse : ${c.choisis.map((i) => c.choix[i]?.texte).filter(Boolean).join(', ')}</p>`}
<p><strong>${pluriel(c.choix.filter((x) => x.juste).length, 'Bonne réponse', 'Bonnes réponses').replace(/^\d+ /, '')} : ${c.choix.filter((x) => x.juste).map((x) => x.texte).join(', ')}</strong></p>
${c.explication && html`<p>${c.explication}</p>`}${c.source && html`<p class="aide">Source : ${c.source}</p>`}</li>`)}</ol>
${q.ressources.length > 0 && html`<h2>Pour aller plus loin</h2>${vue.liste(q.ressources.map(vue.carteRessource))}`}
<div class="actions ligne"><a class="bouton rouge" href="/quiz/${q.id}">Recommencer</a><a class="bouton contour" href="/quiz">Un autre quiz</a></div></div>`);
});
