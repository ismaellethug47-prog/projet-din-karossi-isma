import { Router } from 'express';
import { PAR_PAGE, listeQuiz, quizComplet, referencesVersets, ressource, ressources, theme, themes } from '../contenus.js';
import { versetDuJour } from '../coran.js';
import { pool } from '../db.js';
import { icone } from '../dessins.js';
import { lecteurDrive, pageDrive } from '../drive.js';
import { html } from '../html.js';
import { champ, dateLongue, duree, emailValide, entier, normaliser } from '../outils.js';
import * as vue from '../page.js';
import { limiter } from '../securite.js';
import { lienLecture, stockageActif } from '../stockage.js';

export const publiques = Router();

const SEMAINE = 7 * 86400000;

publiques.get('/', async (req, res) => {
  const [references, recents, tousThemes, quizPublies] = await Promise.all([
    referencesVersets(), ressources({ parPage: 3 }), themes(), listeQuiz(),
  ]);
  const { elements } = recents;
  const cetteSemaine = elements.length > 0 && elements.every((r) => Date.now() - r.publie_le < SEMAINE);
  const quiz = quizPublies.length ? await quizComplet(quizPublies[0].id) : null;
  const question = quiz?.questions[0];
  const entrees = [
    ...['preche', 'recitation', 'tarawih', 'explication'].map((c) => [vue.CATEGORIES[c].chemin, c, vue.CATEGORIES[c].nom, vue.CATEGORIES[c].aide]),
    ['quiz', 'quiz', 'Quiz', 'Tester ses connaissances'], ['themes', 'themes', 'Thèmes', 'Tout, rangé par sujet'],
  ];
  res.page({}, html`${vue.versetDuJour(versetDuJour(references))}
<section class="cadre bloc"><h2>Que voulez-vous faire ?</h2>
<div class="entrees">${entrees.map(([lien, dessin, nom, aide]) => html`<a href="/${lien}">${icone(dessin, 56)}<strong>${nom}</strong><span>${aide}</span></a>`)}</div>
${vue.recherche()}</section>
<section class="fond-sable"><div class="cadre bloc"><h2>${cetteSemaine ? 'Nouveau cette semaine' : 'Derniers ajouts'}</h2>
${elements.length ? vue.liste(elements.map(vue.carteRessource)) : vue.vide('Les premiers audios et textes arrivent bientôt, si Dieu le veut.')}</div></section>
${tousThemes.length > 0 && html`<section class="fond-ciel"><div class="cadre bloc"><h2>Explorer par thème</h2>
<div class="themes">${tousThemes.slice(0, 6).map(vue.carteTheme)}</div>
${tousThemes.length > 6 && html`<a class="bouton bleu" href="/themes">Voir tous les thèmes</a>`}</div></section>`}
${question && html`<section class="cadre bloc deux"><div><h2>Le quiz du moment</h2>
<p>Choisissez une réponse. À la fin de chaque quiz, vous voyez votre score, les bonnes réponses et leurs sources.</p></div>
<div><h3>${question.enonce}</h3><div class="reponses">${question.choix.map((c, i) => html`<a class="reponse" href="/quiz/${quiz.id}?r=${i}">${c.texte}</a>`)}</div></div></section>`}
<section class="fond-nuit"><div class="cadre bloc deux"><div>${res.locals.compte
  ? html`<h2>Bonjour ${res.locals.compte.prenom}</h2><p>Retrouvez vos scores de quiz et nos réponses à vos messages.</p>`
  : html`<h2>Un compte, si vous le souhaitez</h2><p>Tout le site est gratuit et ouvert à tous, sans compte. Un compte sert à garder vos scores de quiz et à recevoir nos réponses.</p>`}</div>
<div class="actions">${res.locals.compte
  ? html`<a class="bouton orange" href="/compte">${icone('compte')}Mon compte</a>`
  : html`<a class="bouton orange" href="/compte/creer">${icone('compte')}Créer mon compte</a>`}
<a class="bouton blanc" href="/ecrire">${icone('ecrire')}Nous écrire</a></div></div></section>`);
});

publiques.get('/themes', async (req, res) => {
  const tous = await themes();
  res.page({ titre: 'Thèmes' }, html`${vue.bandeau('Les thèmes', 'Choisissez un sujet pour voir ses audios, ses textes et ses quiz.')}
<div class="cadre bloc">${tous.length ? html`<div class="themes">${tous.map(vue.carteTheme)}</div>` : vue.vide('Les thèmes arrivent bientôt.')}
<h2>Ou par type</h2><div class="actions ligne">${Object.entries(vue.CATEGORIES).map(([c, { chemin, nom }]) => html`<a class="bouton contour" href="/${chemin}">${icone(c)}${nom}</a>`)}</div></div>`);
});

publiques.get('/themes/:slug', async (req, res, next) => {
  const t = await theme(req.params.slug);
  if (!t) return next();
  const page = entier(req.query.page) ?? 1;
  const [{ elements, total }, quiz] = await Promise.all([ressources({ themeId: t.id, page }), listeQuiz({ themeId: t.id })]);
  return res.page({ titre: t.titre, description: t.description }, html`${vue.bandeau(t.titre, t.description, ['/themes', 'Tous les thèmes'])}
<div class="cadre bloc">${elements.length ? vue.liste(elements.map(vue.carteRessource)) : vue.vide('Ce thème n’a pas encore de contenu.')}
${vue.pages(page, total, PAR_PAGE, (n) => `/themes/${t.slug}?page=${n}`)}
${quiz.length > 0 && html`<h2>Quiz sur ce thème</h2>${vue.liste(quiz.map(vue.carteQuiz))}`}</div>`);
});

for (const [categorie, { chemin, nom, aide }] of Object.entries(vue.CATEGORIES)) {
  publiques.get(`/${chemin}`, async (req, res) => {
    const page = entier(req.query.page) ?? 1;
    const { elements, total } = await ressources({ categorie, page });
    res.page({ titre: nom }, html`${vue.bandeau(nom, aide, ['/', 'Accueil'])}
<div class="cadre bloc">${elements.length ? vue.liste(elements.map(vue.carteRessource)) : vue.vide('Rien ici pour le moment. Revenez bientôt.')}
${vue.pages(page, total, PAR_PAGE, (n) => `/${chemin}?page=${n}`)}</div>`);
  });
}

function lecteur(r) {
  if (r.format === 'texte') return html`<article class="texte">${vue.texteRiche(r.texte)}</article>`;
  if (r.drive_id) {
    return html`<iframe class="drive ${r.format}" src="${lecteurDrive(r.drive_id)}" title="${r.titre}" allow="autoplay; fullscreen" loading="lazy"></iframe>
<p><a class="bouton contour" href="${pageDrive(r.drive_id)}">${r.format === 'audio' ? 'L’audio ne démarre pas ? Ouvrez-le ici' : 'Ouvrir en grand'}</a></p>`;
  }
  if (!stockageActif) return vue.avis('Ce fichier est momentanément indisponible.');
  if (r.format === 'pdf') return html`<p><a class="bouton rouge" href="/fichier/${r.id}">${icone('lire')}Ouvrir le texte (PDF)</a></p>`;
  return html`<div class="lecteur" data-lecteur="${r.id}"><audio controls preload="metadata" src="/fichier/${r.id}"></audio></div>`;
}

publiques.get('/ressource/:id', async (req, res, next) => {
  const id = entier(req.params.id);
  const r = id && await ressource(id, res.locals.compte?.role === 'admin');
  if (!r) return next();
  const quiz = await listeQuiz({ ressourceId: r.id });
  const visible = r.publie_le && r.publie_le <= new Date();
  const categorie = vue.CATEGORIES[r.categorie];
  const retour = r.theme ? [`/themes/${r.theme_slug}`, r.theme] : [`/${categorie.chemin}`, categorie.nom];
  return res.page({ titre: r.titre, description: r.description, scripts: ['lecteur.js'] }, html`
${vue.bandeau(r.titre, [categorie.seul, r.auteur, duree(r.duree)].filter(Boolean).join(', '), retour)}
<div class="cadre bloc">${!visible && vue.avis('Pas encore visible par les visiteurs.')}
${lecteur(r)}
${r.description && html`<p class="description">${r.description}</p>`}
${r.source && html`<div class="source"><h2>Source</h2><p>${r.source}</p></div>`}
${quiz.length > 0 && html`<h2>Testez-vous sur ce sujet</h2>${vue.liste(quiz.map(vue.carteQuiz))}`}
${visible && html`<p class="aide">Mis en ligne le ${dateLongue(r.publie_le)}.</p>`}</div>`);
});

publiques.get('/fichier/:id', async (req, res, next) => {
  const id = entier(req.params.id);
  const r = id && await ressource(id, res.locals.compte?.role === 'admin');
  if (!r?.fichier_cle || !stockageActif) return next();
  res.set('Cache-Control', 'no-store');
  return res.redirect(302, await lienLecture(r));
});

publiques.get('/chercher', async (req, res) => {
  const q = champ(req.query, 'q', 100);
  if (!normaliser(q)) return res.page({ titre: 'Chercher' }, html`${vue.bandeau('Chercher')}<div class="cadre bloc">${vue.recherche()}</div>`);
  const page = entier(req.query.page) ?? 1;
  const [{ elements, total }, quiz, tous] = await Promise.all([
    ressources({ recherche: q, page }), listeQuiz({ recherche: q }), themes(),
  ]);
  const mots = normaliser(q).split(' ');
  const trouves = tous.filter((t) => mots.every((m) => normaliser(`${t.titre} ${t.description}`).includes(m)));
  const rien = !total && !quiz.length && !trouves.length;
  return res.page({ titre: `Recherche : ${q}` }, html`${vue.bandeau(`Résultats pour « ${q} »`)}
<div class="cadre bloc">${rien && vue.vide('Rien trouvé. Essayez un mot plus simple ou vérifiez l’orthographe.')}
${trouves.length > 0 && html`<h2>Thèmes</h2><div class="themes">${trouves.map(vue.carteTheme)}</div>`}
${elements.length > 0 && html`<h2>Audios et textes</h2>${vue.liste(elements.map(vue.carteRessource))}`}
${vue.pages(page, total, PAR_PAGE, (n) => `/chercher?q=${encodeURIComponent(q)}&page=${n}`)}
${quiz.length > 0 && html`<h2>Quiz</h2>${vue.liste(quiz.map(vue.carteQuiz))}`}
${vue.recherche(q)}</div>`);
});

const pageEcrire = (res, valeurs = {}, erreur) => {
  const { compte } = res.locals;
  res.page({ titre: 'Nous écrire' }, html`${vue.bandeau('Nous écrire', 'Une idée, une question, une erreur à corriger ? Dites-nous tout.')}
<form class="cadre bloc formulaire" method="post" action="/ecrire">${vue.avis(erreur, 'erreur')}
${vue.zone({ nom: 'texte', texte: 'Votre message', valeur: valeurs.texte, lignes: 7 })}
${compte ? html`<p>Notre réponse apparaîtra dans <a href="/compte">votre compte</a>.</p>` : html`
${vue.saisie({ nom: 'nom', texte: 'Votre prénom', valeur: valeurs.nom, requis: false, autocomplete: 'given-name', maxlength: 80 })}
${vue.saisie({ nom: 'contact', type: 'email', texte: 'Votre e-mail', valeur: valeurs.contact, requis: false, autocomplete: 'email', aide: 'Seulement si vous voulez une réponse.', maxlength: 200 })}`}
<div class="piege" aria-hidden="true"><label for="site">Ne pas remplir</label><input id="site" name="site" tabindex="-1" autocomplete="off"></div>
<button class="bouton rouge">${icone('ecrire')}Envoyer</button></form>`);
};

publiques.get('/ecrire', (req, res) => pageEcrire(res));

publiques.post('/ecrire', limiter(8, 60), async (req, res) => {
  const { compte } = res.locals;
  const valeurs = { texte: champ(req.body, 'texte', 5000), nom: champ(req.body, 'nom', 80), contact: champ(req.body, 'contact', 200) };
  if (!valeurs.texte) return pageEcrire(res.status(400), valeurs, 'Écrivez votre message avant de l’envoyer.');
  if (!compte && valeurs.contact && !emailValide(valeurs.contact)) return pageEcrire(res.status(400), valeurs, 'Cet e-mail semble incomplet.');
  // Le champ caché n'est rempli que par les robots : on fait semblant d'accepter.
  if (!champ(req.body, 'site')) {
    await pool.query('insert into messages (compte_id, nom, contact, texte) values ($1, $2, $3, $4)',
      compte ? [compte.id, compte.prenom, '', valeurs.texte] : [null, valeurs.nom, valeurs.contact, valeurs.texte]);
  }
  return res.message('Message envoyé', compte
    ? 'Merci ! Notre réponse apparaîtra dans votre compte.' : 'Merci ! Nous lisons tous les messages.');
});

publiques.get('/a-propos', (req, res) => res.page({ titre: 'À propos et vos données' }, html`
${vue.bandeau('À propos et vos données')}<div class="cadre bloc texte">
<h2>Le site</h2>
<p>Ce site regroupe des prêches, des récitations, des explications et des quiz, gratuitement et sans publicité. Il est tenu par des bénévoles. Son nom vient de la sourate 51, verset 55.</p>
<h2>Les sources</h2>
<p>Chaque contenu indique sa source. Une erreur, ou un contenu qui vous appartient ? <a href="/ecrire">Écrivez-nous</a> et nous le corrigerons ou le retirerons.</p>
<p>Le texte arabe du Coran vient de <a href="https://quranenc.com/fr/home">QuranEnc.com</a> et la traduction de Muhammad Hamidullah de <a href="https://tanzil.net/trans/">Tanzil.net</a>. Ils sont repris de <a href="https://github.com/risan/quran-json">quran-json</a>, sous licence <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">CC BY-SA 4.0</a>.</p>
<h2>Vos données</h2>
<p>Vous pouvez tout consulter sans compte. Si vous en créez un, nous gardons votre prénom, votre e-mail, vos scores de quiz et vos messages. Seuls les administrateurs du site voient ces informations, jamais votre mot de passe. Rien n’est vendu ni partagé.</p>
<p>Avoir un compte ici peut laisser deviner vos convictions. Il n’est donc créé qu’avec votre accord, et vous pouvez <a href="/compte">le supprimer</a> à tout moment, avec tout ce qu’il contient.</p>
<p>Le site n’utilise qu’un seul cookie, pour rester connecté à votre compte. La taille du texte et l’endroit où vous arrêtez un audio restent sur votre appareil. Certains audios et textes sont affichés depuis Google Drive, qui applique ses propres règles.</p>
<h2>Hébergement</h2>
<p>Le site est hébergé par <a href="https://render.com">Render</a> et sa base de données par <a href="https://neon.com">Neon</a>. Pour joindre l’équipe : <a href="/ecrire">nous écrire</a>.</p>
</div>`));
