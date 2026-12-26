import { Router } from 'express';
import { ligne, lignes, pool, transaction } from '../db.js';
import { icone } from '../dessins.js';
import { html } from '../html.js';
import { champ, dateLongue, emailValide } from '../outils.js';
import * as vue from '../page.js';
import { empreinte, fermerSession, hacher, limiter, memeSecret, ouvrirSession, verifier } from '../securite.js';

export const compte = Router();

const MIN = 8;
const lireEmail = (req) => champ(req.body, 'email', 200).toLowerCase();
// Pas de nettoyage : les espaces font partie du mot de passe.
const lireMotDePasse = (req) => (typeof req.body?.mot_de_passe === 'string' ? req.body.mot_de_passe.slice(0, 200) : '');
const essais = limiter(12, 15);

const champEmail = (valeur) => vue.saisie({ nom: 'email', type: 'email', texte: 'Votre e-mail', valeur, autocomplete: 'email', maxlength: 200 });
const champMotDePasse = (nouveau) => html`${vue.saisie({
  nom: 'mot_de_passe', type: 'password', texte: nouveau ? 'Choisissez un mot de passe' : 'Votre mot de passe',
  aide: nouveau ? `Au moins ${MIN} caractères. Trois mots simples, c’est facile à retenir.` : '',
  autocomplete: nouveau ? 'new-password' : 'current-password', ...(nouveau && { minlength: MIN }), maxlength: 200,
})}<label class="case"><input type="checkbox" data-montrer="mot_de_passe"> Montrer le mot de passe</label>`;

const formulaire = (res, { titre, texte, action, erreur, bouton, apres }, champs) => res.page({ titre }, html`${vue.bandeau(titre, texte)}
<form class="cadre bloc formulaire" method="post" action="${action}">${vue.avis(erreur, 'erreur')}${champs}
<button class="bouton rouge">${icone('valider')}${bouton}</button>${apres}</form>`);

compte.use('/compte', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

compte.get('/compte', async (req, res) => {
  const { compte: moi } = res.locals;
  if (!moi) return res.redirect(303, '/compte/connexion');
  const [scores, messages] = await Promise.all([
    lignes(`select q.id, q.titre, max(s.points::float / s.total) as meilleur, count(*) as essais, max(s.fait_le) as dernier,
        (array_agg(s.points order by s.points::float / s.total desc))[1] as points,
        (array_agg(s.total order by s.points::float / s.total desc))[1] as total
      from scores s join quiz q on q.id = s.quiz_id where s.compte_id = $1 group by q.id order by dernier desc`, [moi.id]),
    lignes('select * from messages where compte_id = $1 order by cree_le desc limit 50', [moi.id]),
  ]);
  return res.page({ titre: 'Mon compte' }, html`${vue.bandeau(`Bonjour ${moi.prenom}`, moi.email)}
<div class="cadre bloc"><h2>Mes scores</h2>
${scores.length ? vue.liste(scores.map((s) => html`<li class="piste"><div><h3>${s.titre}</h3><p>Meilleur score : <strong>${s.points} sur ${s.total}</strong>. Joué ${s.essais} fois.</p></div><a class="bouton bleu" href="/quiz/${s.id}" aria-label="Rejouer : ${s.titre}">Rejouer</a></li>`)) : html`${vue.vide('Vous n’avez pas encore joué.')}<a class="bouton bleu" href="/quiz">Voir les quiz</a>`}
<h2>Mes messages</h2>
${messages.length ? html`<ul class="messages">${messages.map((m) => html`<li><p class="aide">${dateLongue(m.cree_le)}</p><p class="ecrit">${m.texte}</p>${m.reponse && html`<div class="reponse-equipe"><strong>Notre réponse</strong><p class="ecrit">${m.reponse}</p></div>`}</li>`)}</ul>` : vue.vide('Aucun message pour le moment.')}
<a class="bouton contour" href="/ecrire">${icone('ecrire')}Nous écrire</a>
<h2>Réglages</h2>
<form method="post" action="/compte/deconnexion"><button class="bouton contour">Me déconnecter</button></form>
<details><summary>Supprimer mon compte</summary><p>Votre compte, vos scores et vos messages seront effacés pour toujours.</p>
<form method="post" action="/compte/supprimer"><button class="bouton rouge">Oui, tout supprimer</button></form></details></div>`);
});

const pageCreer = (res, valeurs = {}, erreur) => formulaire(res, {
  titre: 'Créer mon compte', texte: 'Pour garder vos scores et recevoir nos réponses. Ce n’est pas obligatoire.',
  action: '/compte/creer', erreur, bouton: 'Créer mon compte',
  apres: html`<p>Déjà un compte ? <a href="/compte/connexion">Connectez-vous</a>.</p>`,
}, html`${vue.saisie({ nom: 'prenom', texte: 'Votre prénom', valeur: valeurs.prenom, autocomplete: 'given-name', maxlength: 80 })}
${champEmail(valeurs.email)}${champMotDePasse(true)}
<label class="case"><input type="checkbox" name="accord" value="oui" required> <span>J’accepte que le site garde ces informations, comme expliqué dans <a href="/a-propos">vos données</a>.</span></label>`);

compte.get('/compte/creer', (req, res) => pageCreer(res));

compte.post('/compte/creer', essais, async (req, res) => {
  const valeurs = { prenom: champ(req.body, 'prenom', 80), email: lireEmail(req) };
  const motDePasse = lireMotDePasse(req);
  const refuser = (texte) => pageCreer(res.status(400), valeurs, texte);
  if (!valeurs.prenom) return refuser('Écrivez votre prénom.');
  if (!emailValide(valeurs.email)) return refuser('Cet e-mail semble incomplet.');
  if (motDePasse.length < MIN) return refuser(`Le mot de passe doit avoir au moins ${MIN} caractères.`);
  if (champ(req.body, 'accord') !== 'oui') return refuser('Cochez la case pour donner votre accord.');
  const cree = await ligne('insert into comptes (prenom, email, mot_de_passe) values ($1, $2, $3) on conflict (email) do nothing returning id',
    [valeurs.prenom, valeurs.email, await hacher(motDePasse)]);
  if (!cree) return refuser('Un compte existe déjà avec cet e-mail. Connectez-vous.');
  await ouvrirSession(req, res, cree.id);
  return res.redirect(303, '/compte');
});

const pageConnexion = (res, { email, vers } = {}, erreur) => formulaire(res, {
  titre: 'Me connecter', action: '/compte/connexion', erreur, bouton: 'Me connecter',
  apres: html`<p>Pas encore de compte ? <a href="/compte/creer">Créez-en un</a>.</p>
<p>Mot de passe oublié ? <a href="/ecrire">Écrivez-nous</a> avec votre e-mail : nous vous enverrons un lien pour en choisir un autre.</p>`,
}, html`${champEmail(email)}${champMotDePasse(false)}${vers === 'admin' && html`<input type="hidden" name="vers" value="admin">`}`);

compte.get('/compte/connexion', (req, res) => pageConnexion(res, { vers: req.query.vers }));

compte.post('/compte/connexion', essais, async (req, res) => {
  const email = lireEmail(req);
  const trouve = await ligne('select id, mot_de_passe from comptes where email = $1', [email]);
  if (!await verifier(lireMotDePasse(req), trouve?.mot_de_passe)) {
    return pageConnexion(res.status(400), { email, vers: req.body?.vers }, 'E-mail ou mot de passe incorrect.');
  }
  await ouvrirSession(req, res, trouve.id);
  return res.redirect(303, req.body.vers === 'admin' ? '/admin' : '/compte');
});

compte.post('/compte/deconnexion', async (req, res) => {
  await fermerSession(req, res);
  res.redirect(303, '/');
});

compte.post('/compte/supprimer', async (req, res) => {
  const { compte: moi } = res.locals;
  if (!moi) return res.redirect(303, '/compte/connexion');
  if (moi.role === 'admin') return res.status(400).message('Impossible pour l’instant', 'Demandez d’abord à un autre administrateur de vous retirer de l’équipe.', ['/compte', 'Retour']);
  await fermerSession(req, res);
  await pool.query('delete from comptes where id = $1', [moi.id]);
  return res.message('Compte supprimé', 'Toutes vos informations ont été effacées. Vous pouvez continuer à utiliser le site.');
});

/** Crée le compte ou change son mot de passe, et ferme les sessions déjà ouvertes. */
async function fixerMotDePasse(client, { email, prenom, motDePasse, admin }) {
  const { rows } = await client.query(
    `insert into comptes (prenom, email, mot_de_passe, role) values ($1, $2, $3, $4)
     on conflict (email) do update set mot_de_passe = excluded.mot_de_passe,
       prenom = coalesce(nullif(excluded.prenom, ''), comptes.prenom),
       role = case when $5 then 'admin' else comptes.role end returning id`,
    [prenom, email, await hacher(motDePasse), admin ? 'admin' : 'visiteur', admin],
  );
  await client.query('delete from sessions where compte_id = $1', [rows[0].id]);
  return rows[0].id;
}

const lienValide = (jeton) => ligne('select * from liens where empreinte = $1 and expire_le > now()', [empreinte(jeton)]);
const lienPerime = (res) => res.status(410).message('Ce lien ne marche plus', 'Il a déjà servi ou il est trop ancien. Demandez-en un nouveau.');

const pageLien = (res, jeton, lien, erreur) => formulaire(res, {
  titre: lien.usage === 'admin' ? 'Rejoindre l’équipe' : 'Nouveau mot de passe',
  texte: `Pour ${lien.email}`, action: `/lien/${jeton}`, erreur, bouton: 'Valider',
}, html`${lien.usage === 'admin' && vue.saisie({ nom: 'prenom', texte: 'Votre prénom', autocomplete: 'given-name', maxlength: 80 })}${champMotDePasse(true)}`);

compte.use('/lien', (req, res, next) => { res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin' }); next(); });

compte.get('/lien/:jeton', async (req, res) => {
  const lien = await lienValide(req.params.jeton);
  return lien ? pageLien(res, req.params.jeton, lien) : lienPerime(res);
});

compte.post('/lien/:jeton', essais, async (req, res) => {
  const lien = await lienValide(req.params.jeton);
  if (!lien) return lienPerime(res);
  const admin = lien.usage === 'admin';
  const motDePasse = lireMotDePasse(req);
  const prenom = champ(req.body, 'prenom', 80);
  if (admin && !prenom) return pageLien(res.status(400), req.params.jeton, lien, 'Écrivez votre prénom.');
  if (motDePasse.length < MIN) return pageLien(res.status(400), req.params.jeton, lien, `Le mot de passe doit avoir au moins ${MIN} caractères.`);
  const id = await transaction(async (client) => {
    const { rowCount } = await client.query('delete from liens where empreinte = $1', [lien.empreinte]);
    return rowCount ? fixerMotDePasse(client, { email: lien.email, prenom, motDePasse, admin }) : null;
  });
  if (!id) return lienPerime(res);
  await ouvrirSession(req, res, id);
  return res.redirect(303, admin ? '/admin' : '/compte');
});

// Première connexion des admins inscrits dans Render (ADMIN_EMAILS), protégée par CODE_ADMIN.
const pageActivation = (res, valeurs = {}, erreur) => formulaire(res, {
  titre: 'Activer un administrateur', texte: 'Pour les e-mails inscrits dans les réglages de l’hébergement. Sert aussi si vous avez perdu votre mot de passe.',
  action: '/activation', erreur, bouton: 'Activer',
}, html`${vue.saisie({ nom: 'prenom', texte: 'Votre prénom', valeur: valeurs.prenom, autocomplete: 'given-name', maxlength: 80 })}
${champEmail(valeurs.email)}${vue.saisie({ nom: 'code', type: 'password', texte: 'Le code administrateur', aide: 'C’est la valeur CODE_ADMIN dans Render.', autocomplete: 'off', maxlength: 200 })}${champMotDePasse(true)}`);

compte.get('/activation', (req, res) => pageActivation(res));

compte.post('/activation', limiter(6, 30), async (req, res) => {
  const valeurs = { prenom: champ(req.body, 'prenom', 80), email: lireEmail(req) };
  const motDePasse = lireMotDePasse(req);
  const autorises = (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
  const attendu = process.env.CODE_ADMIN ?? '';
  const codeJuste = attendu.length >= 12 && memeSecret(champ(req.body, 'code'), attendu);
  if (!codeJuste || !autorises.includes(valeurs.email)) {
    return pageActivation(res.status(400), valeurs, 'E-mail ou code incorrect. Vérifiez ADMIN_EMAILS et CODE_ADMIN dans Render (12 caractères au moins).');
  }
  if (!valeurs.prenom) return pageActivation(res.status(400), valeurs, 'Écrivez votre prénom.');
  if (motDePasse.length < MIN) return pageActivation(res.status(400), valeurs, `Le mot de passe doit avoir au moins ${MIN} caractères.`);
  const id = await transaction((client) => fixerMotDePasse(client, { ...valeurs, motDePasse, admin: true }));
  await ouvrirSession(req, res, id);
  return res.redirect(303, '/admin');
});
