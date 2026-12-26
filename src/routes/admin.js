import { Router } from 'express';
import { PAR_PAGE, referencesVersets, themes } from '../contenus.js';
import { lireReferences, verset } from '../coran.js';
import { ligne, lignes, pool, transaction } from '../db.js';
import { NOMS_ILLUSTRATIONS, icone } from '../dessins.js';
import { identifiantDrive, importActif, listerDossier } from '../drive.js';
import { html } from '../html.js';
import { champ, dateLongue, emailValide, entier, entiers, jourISO, motifs, normaliser, pluriel, slug, taille } from '../outils.js';
import * as vue from '../page.js';
import { empreinte, jeton, reserveAdmin } from '../securite.js';
import * as stockage from '../stockage.js';

export const admin = Router();
admin.use(reserveAdmin);

const FORMATS = { audio: 'Audio', pdf: 'Texte en fichier', texte: 'Texte écrit ici' };
const optionsCategories = Object.entries(vue.CATEGORIES).map(([v, { nom }]) => [v, nom]);
const ACCUEIL = ['/admin', 'Espace des administrateurs'];
const FAITS = {
  enregistre: 'C’est enregistré.', supprime: 'C’est supprimé.', publie: 'C’est publié.',
  repondu: 'Réponse envoyée.', retire: 'Cette personne n’est plus administratrice.',
};

const ecran = (req, res, { titre, texte, retour = ACCUEIL, scripts, erreur }, contenu) => res.page(
  { titre, admin: true, scripts },
  html`${vue.bandeau(titre, texte, retour)}<div class="cadre bloc">${vue.avis(erreur, 'erreur')}${vue.avis(FAITS[req.query.fait])}${contenu}</div>`,
);

const etat = (publieLe) => {
  if (!publieLe) return html`<span class="etat brouillon">Brouillon</span>`;
  return publieLe > new Date()
    ? html`<span class="etat programme">Prévu le ${dateLongue(publieLe)}</span>`
    : html`<span class="etat publie">Publié</span>`;
};

admin.get('/', async (req, res) => {
  const [n, octets] = await Promise.all([ligne(`select
    (select count(*) from ressources where publie_le is null) + (select count(*) from quiz where publie_le is null) as brouillons,
    (select count(*) from messages where not lu) as messages`), stockage.octetsUtilises()]);
  const tuiles = [
    ['contenus/nouveau', 'plus', 'Ajouter un contenu', 'Un audio ou un texte'],
    ['importer', 'dossier', 'Importer un dossier', 'Depuis Google Drive'],
    ['contenus?etat=brouillon', 'valider', 'À valider', pluriel(n.brouillons, 'brouillon')],
    ['contenus', 'lecture', 'Tous les contenus', 'Chercher, corriger, supprimer'],
    ['quiz', 'quiz', 'Quiz', 'Créer et corriger'],
    ['themes', 'themes', 'Thèmes', 'Ranger par sujet'],
    ['messages', 'ecrire', 'Messages', n.messages ? pluriel(n.messages, 'nouveau message', 'nouveaux messages') : 'Rien de nouveau'],
    ['versets', 'explication', 'Verset du jour', 'Choisir la liste'],
    ['equipe', 'equipe', 'Équipe', 'Ajouter un administrateur'],
  ];
  ecran(req, res, { titre: 'Espace des administrateurs', retour: ['/', 'Voir le site'] }, html`
<div class="entrees">${tuiles.map(([lien, dessin, nom, aide]) => html`<a href="/admin/${lien}">${icone(dessin, 56)}<strong>${nom}</strong><span>${aide}</span></a>`)}</div>
${stockage.stockageActif ? html`<p>Espace de fichiers utilisé : <strong>${taille(octets)}</strong> sur ${taille(stockage.limiteOctets)}. Les contenus Google Drive ne comptent pas.</p>`
  : html`<p>L’envoi de fichiers n’est pas encore branché. Les liens Google Drive marchent déjà.</p>`}`);
});

// Contenus

admin.get('/contenus', async (req, res) => {
  const filtre = ['brouillon', 'programme', 'publie'].includes(req.query.etat) ? req.query.etat : '';
  const q = champ(req.query, 'q', 100);
  const page = entier(req.query.page) ?? 1;
  const condition = `($1 = '' or ($1 = 'brouillon' and publie_le is null) or ($1 = 'programme' and publie_le > now())
    or ($1 = 'publie' and publie_le <= now())) and recherche like all ($2)`;
  const [elements, { total }, tousThemes] = await Promise.all([
    lignes(`select r.id, r.titre, r.categorie, r.source, r.publie_le, t.titre as theme from ressources r
      left join themes t on t.id = r.theme_id where ${condition.replaceAll('recherche', 'r.recherche')}
      order by r.cree_le desc, r.id limit $3 offset $4`, [filtre, motifs(q), PAR_PAGE, (page - 1) * PAR_PAGE]),
    ligne(`select count(*) as total from ressources where ${condition}`, [filtre, motifs(q)]),
    themes(),
  ]);
  const lien = (e, p = 1) => `/admin/contenus?${new URLSearchParams({ ...(e && { etat: e }), ...(q && { q }), ...(p > 1 && { page: p }) })}`;
  const onglets = [['', 'Tous'], ['brouillon', 'Brouillons'], ['programme', 'Prévus'], ['publie', 'Publiés']];
  const refuses = entier(req.query.refuses);
  ecran(req, res, {
    titre: 'Contenus', texte: pluriel(total, 'contenu'), scripts: ['admin.js'],
    erreur: refuses && `${pluriel(refuses, 'contenu')} sans source : indiquez la source avant de publier.`,
  }, html`
<nav class="onglets" aria-label="Filtrer">${onglets.map(([e, nom]) => html`<a href="${lien(e)}"${e === filtre && html` aria-current="page"`}>${nom}</a>`)}</nav>
<form class="recherche" role="search"><input type="hidden" name="etat" value="${filtre}"><label for="q">Chercher un contenu</label><div><input id="q" name="q" type="search" value="${q}"><button class="bouton bleu carre">Chercher</button></div></form>
${elements.length ? html`<form method="post" action="/admin/contenus/lot" class="lot">
<label class="case"><input type="checkbox" data-tout> Tout cocher sur cette page</label>
<ul class="lignes">${elements.map((r) => html`<li><input type="checkbox" name="ids" value="${r.id}" aria-label="Choisir ${r.titre}"><div><a href="/admin/contenus/${r.id}">${r.titre}</a><p>${[vue.CATEGORIES[r.categorie].seul, r.theme ?? 'Sans thème'].join(', ')}${!r.source && html`. <strong class="manque">Source à indiquer</strong>`}</p></div>${etat(r.publie_le)}</li>`)}</ul>
${vue.pages(page, total, PAR_PAGE, (n) => lien(filtre, n))}
<fieldset class="groupe"><legend>Pour les contenus cochés</legend>
<p>Laissez vide ce qui ne doit pas changer.</p>
<div class="colonnes">${vue.saisie({ nom: 'source', texte: 'Source', requis: false, maxlength: 1000 })}
${vue.saisie({ nom: 'auteur', texte: 'Prêcheur, récitateur ou auteur', requis: false, maxlength: 200 })}
${vue.choix({ nom: 'categorie', texte: 'Type', options: [['', 'Ne pas changer'], ...optionsCategories] })}
${vue.choix({ nom: 'theme_id', texte: 'Thème', options: [['', 'Ne pas changer'], ...tousThemes.map((t) => [t.id, t.titre])] })}
${vue.saisie({ nom: 'date', type: 'date', texte: 'Date de publication', requis: false, aide: 'Pour le bouton « Publier à cette date ».', min: jourISO() })}</div>
<div class="actions ligne"><button class="bouton rouge" name="action" value="publier">Publier maintenant</button>
<button class="bouton bleu" name="action" value="programmer">Publier à cette date</button>
<button class="bouton contour" name="action" value="modifier">Enregistrer sans publier</button>
<button class="bouton contour" name="action" value="retirer">Remettre en brouillon</button>
<button class="bouton contour" name="action" value="supprimer" data-confirmer="Appuyez encore pour supprimer">Supprimer</button></div></fieldset></form>`
    : vue.vide('Rien ici.')}`);
});

const estDate = (texte) => /^\d{4}-\d{2}-\d{2}$/.test(texte) && !Number.isNaN(Date.parse(texte))
  && new Date(texte).toISOString().startsWith(texte);
/** Une date choisie dans un formulaire devient visible à 6 h, heure de Paris. */
const SQL_DATE = (n) => `(($${n}::date + time '06:00') at time zone 'Europe/Paris')`;

async function supprimerRessources(ids) {
  const cles = await lignes('delete from ressources where id = any($1) returning fichier_cle', [ids]);
  for (const { fichier_cle: cle } of cles) {
    await stockage.supprimerFichier(cle).catch((erreur) => console.error(erreur.message));
  }
}

admin.post('/contenus/lot', async (req, res) => {
  const ids = entiers(req.body.ids);
  const action = champ(req.body, 'action');
  const date = champ(req.body, 'date');
  const suite = (fait, refuses = 0) => res.redirect(303, `/admin/contenus?${new URLSearchParams({ fait, ...(refuses && { refuses }) })}`);
  if (!ids.length) return res.status(400).message('Rien de coché', 'Cochez au moins un contenu.', ['/admin/contenus', 'Retour aux contenus']);
  if (action === 'supprimer') { await supprimerRessources(ids); return suite('supprime'); }
  if (action === 'programmer' && !estDate(date)) {
    return res.status(400).message('Il manque la date', 'Choisissez une date de publication.', ['/admin/contenus', 'Retour aux contenus']);
  }
  const categorie = champ(req.body, 'categorie');
  await pool.query(`update ressources set source = coalesce(nullif($2, ''), source), auteur = coalesce(nullif($3, ''), auteur),
      categorie = coalesce(nullif($4, ''), categorie), theme_id = coalesce($5, theme_id) where id = any($1)`,
  [ids, champ(req.body, 'source', 1000), champ(req.body, 'auteur', 200), vue.CATEGORIES[categorie] ? categorie : '', entier(req.body.theme_id)]);
  await indexer(ids);
  if (action === 'retirer') await pool.query('update ressources set publie_le = null where id = any($1)', [ids]);
  if (action === 'publier' || action === 'programmer') {
    const { rowCount } = await pool.query(`update ressources set publie_le = ${action === 'publier'
      ? 'case when publie_le <= now() then publie_le else now() end' : SQL_DATE(2)} where id = any($1) and source <> ''`,
    action === 'publier' ? [ids] : [ids, date]);
    return suite(rowCount ? (action === 'publier' ? 'publie' : 'enregistre') : '', ids.length - rowCount);
  }
  return suite('enregistre');
});

/** Recalcule le texte de recherche, sans accents ni majuscules. */
async function indexer(ids) {
  for (const r of await lignes('select id, titre, description, auteur, texte from ressources where id = any($1)', [ids])) {
    await pool.query('update ressources set recherche = $2 where id = $1',
      [r.id, normaliser(`${r.titre} ${r.auteur} ${r.description} ${r.texte}`)]);
  }
}

async function formulaireContenu(req, res, r, erreur) {
  const tousThemes = await themes();
  const nouveau = !r.id;
  ecran(req, res, { titre: nouveau ? 'Ajouter un contenu' : r.titre || 'Contenu', retour: ['/admin/contenus', 'Tous les contenus'], scripts: ['admin.js'], erreur }, html`
${!nouveau && html`<p>${etat(r.publie_le)} <a href="/ressource/${r.id}">Voir la page</a></p>`}
<form method="post" action="/admin/contenus/${nouveau ? 'nouveau' : r.id}" class="formulaire" data-contenu>
${vue.saisie({ nom: 'titre', texte: 'Titre', valeur: r.titre, maxlength: 200 })}
${vue.choix({ nom: 'categorie', texte: 'Type', valeur: r.categorie, options: optionsCategories })}
${vue.choix({ nom: 'theme_id', texte: 'Thème', valeur: r.theme_id, options: [['', 'Sans thème'], ...tousThemes.map((t) => [t.id, t.titre])] })}
${vue.choix({ nom: 'format', texte: 'Format', valeur: r.format, options: Object.entries(FORMATS) })}
<fieldset class="groupe" data-format="audio pdf"><legend>Le fichier</legend>
${stockage.stockageActif ? html`<div class="champ"><label for="fichier">Envoyer un fichier depuis cet appareil</label>
<p class="aide">MP3, M4A, OGG, WAV ou PDF.${r.fichier_cle ? ` Fichier actuel : ${taille(r.fichier_octets ?? 0)}.` : ''}</p>
<input id="fichier" type="file" accept="audio/*,application/pdf"><progress max="1" value="0" hidden></progress><p role="status" data-envoi></p></div>
<input type="hidden" name="fichier_cle" value="${r.fichier_cle}"><input type="hidden" name="fichier_type" value="${r.fichier_type}"><p><strong>Ou</strong></p>` : ''}
${vue.saisie({ nom: 'drive', type: 'url', texte: 'Lien Google Drive', valeur: r.drive ?? (r.drive_id ? `https://drive.google.com/file/d/${r.drive_id}/view` : ''), requis: false, aide: 'Dans Drive : Partager, puis « Tous les utilisateurs disposant du lien ».', maxlength: 500 })}</fieldset>
<div data-format="texte">${vue.zone({ nom: 'texte', texte: 'Le texte', valeur: r.texte, lignes: 14, requis: false, max: 200000, aide: 'Laissez une ligne vide entre les paragraphes. Commencez une ligne par ## pour un titre.' })}</div>
${vue.saisie({ nom: 'auteur', texte: 'Prêcheur, récitateur ou auteur', valeur: r.auteur, requis: false, maxlength: 200 })}
${vue.saisie({ nom: 'source', texte: 'Source', valeur: r.source, requis: false, aide: 'Obligatoire pour publier. Par exemple : le livre, la mosquée, le site d’origine.', maxlength: 1000 })}
${vue.zone({ nom: 'description', texte: 'Présentation', valeur: r.description, lignes: 3, requis: false, max: 1000 })}
${vue.saisie({ nom: 'minutes', type: 'number', texte: 'Durée en minutes', valeur: r.duree ? Math.max(1, Math.round(r.duree / 60)) : '', requis: false, min: 1, max: 1440 })}
${boutonsPublication(r)}</form>
${!nouveau && html`<form method="post" action="/admin/contenus/${r.id}/supprimer"><button class="bouton contour" data-confirmer="Appuyez encore pour supprimer">Supprimer ce contenu</button></form>`}`);
}

export const boutonsPublication = (r) => html`<fieldset class="groupe"><legend>Publication</legend>
${vue.saisie({ nom: 'date', type: 'date', texte: 'Publier plus tard', requis: false, aide: 'Laissez vide pour publier tout de suite.', valeur: r.publie_le > new Date() ? jourISO(r.publie_le) : '', min: jourISO() })}
<div class="actions ligne"><button class="bouton rouge" name="action" value="publier">Publier</button><button class="bouton contour" name="action" value="brouillon">Garder en brouillon</button></div></fieldset>`;

/** Fixe la date de publication d'un contenu ou d'un quiz qui vient d'être enregistré. */
export async function publier(table, id, corps) {
  const date = champ(corps, 'date');
  if (corps.action !== 'publier') return pool.query(`update ${table} set publie_le = null where id = $1`, [id]);
  if (estDate(date)) return pool.query(`update ${table} set publie_le = ${SQL_DATE(2)} where id = $1`, [id, date]);
  return pool.query(`update ${table} set publie_le = case when publie_le <= now() then publie_le else now() end where id = $1`, [id]);
}

admin.get('/contenus/nouveau', (req, res) => formulaireContenu(req, res, { format: 'audio', categorie: 'preche' }));

admin.get('/contenus/:id', async (req, res, next) => {
  const r = entier(req.params.id) && await ligne('select * from ressources where id = $1', [entier(req.params.id)]);
  return r ? formulaireContenu(req, res, r) : next();
});

/** Vérifie le formulaire et renvoie les colonnes à écrire, ou un message d'erreur. */
async function lireContenu(corps, ancien) {
  const v = {
    titre: champ(corps, 'titre', 200), categorie: champ(corps, 'categorie'), theme_id: entier(corps.theme_id),
    format: champ(corps, 'format'), texte: champ(corps, 'texte', 200000), auteur: champ(corps, 'auteur', 200),
    source: champ(corps, 'source', 1000), description: champ(corps, 'description', 1000),
    duree: entier(corps.minutes) && entier(corps.minutes) * 60, drive: champ(corps, 'drive', 500),
    fichier_cle: champ(corps, 'fichier_cle') || null, fichier_type: champ(corps, 'fichier_type') || null,
    fichier_octets: ancien?.fichier_octets ?? 0, drive_id: null,
  };
  // Un arrondi à la minute ne doit pas effacer une durée exacte déjà connue.
  if (ancien?.duree && Math.max(1, Math.round(ancien.duree / 60)) * 60 === v.duree) v.duree = ancien.duree;
  if (!v.titre) return [v, 'Donnez un titre.'];
  if (!vue.CATEGORIES[v.categorie] || !FORMATS[v.format]) return [v, 'Choisissez un type et un format.'];
  if (v.format === 'texte') {
    Object.assign(v, { fichier_cle: null, fichier_type: null, fichier_octets: 0 });
    if (!v.texte) return [v, 'Écrivez le texte.'];
  } else {
    if (v.drive) {
      v.drive_id = identifiantDrive(v.drive);
      if (!v.drive_id || v.drive.includes('/folders/')) return [v, 'Ce lien Google Drive n’est pas celui d’un fichier.'];
      Object.assign(v, { fichier_cle: null, fichier_type: null, fichier_octets: 0 });
    } else if (!v.fichier_cle) return [v, 'Ajoutez un fichier ou un lien Google Drive.'];
    else if (v.fichier_cle !== ancien?.fichier_cle) {
      const envoi = await ligne('select cle from envois where cle = $1', [v.fichier_cle]);
      const octets = envoi && await stockage.tailleRecue(v.fichier_cle);
      if (!octets) return [v, 'Le fichier n’est pas arrivé. Envoyez-le de nouveau.'];
      if (stockage.TYPES[v.fichier_type]?.[0] !== v.format) return [v, 'Le format choisi ne correspond pas au fichier.'];
      v.fichier_octets = octets;
    } else {
      v.fichier_type = ancien.fichier_type;
      if (v.format !== ancien.format) return [v, 'Le format choisi ne correspond pas au fichier.'];
    }
  }
  if (corps.action === 'publier' && !v.source) return [v, 'Indiquez la source avant de publier.'];
  const double = v.drive_id && await ligne('select titre from ressources where drive_id = $1 and id <> $2', [v.drive_id, ancien?.id ?? 0]);
  if (double) return [v, `Ce fichier Drive est déjà sur le site : « ${double.titre} ».`];
  return [v, null];
}

const COLONNES = ['titre', 'categorie', 'theme_id', 'format', 'texte', 'auteur', 'source', 'description', 'duree', 'drive_id', 'fichier_cle', 'fichier_type', 'fichier_octets'];

admin.post(['/contenus/nouveau', '/contenus/:id'], async (req, res, next) => {
  const ancien = req.params.id && await ligne('select * from ressources where id = $1', [entier(req.params.id)]);
  if (req.params.id && !ancien) return next();
  const [v, erreur] = await lireContenu(req.body, ancien);
  if (erreur) return formulaireContenu(req, res.status(400), { ...ancien, ...v, id: ancien?.id }, erreur);
  const valeurs = COLONNES.map((c) => v[c]);
  const { id } = ancien
    ? await ligne(`update ressources set ${COLONNES.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1 returning id`, [ancien.id, ...valeurs])
    : await ligne(`insert into ressources (${COLONNES.join(', ')}) values (${COLONNES.map((c, i) => `$${i + 1}`).join(', ')}) returning id`, valeurs);
  await indexer([id]);
  await publier('ressources', id, req.body);
  if (v.fichier_cle) await pool.query('delete from envois where cle = $1', [v.fichier_cle]);
  if (ancien?.fichier_cle && ancien.fichier_cle !== v.fichier_cle) {
    await stockage.supprimerFichier(ancien.fichier_cle).catch((e) => console.error(e.message));
  }
  return res.redirect(303, `/admin/contenus/${id}?fait=enregistre`);
});

admin.post('/contenus/:id/supprimer', async (req, res) => {
  await supprimerRessources(entiers(req.params.id));
  res.redirect(303, '/admin/contenus?fait=supprime');
});

/** Le navigateur demande ici une adresse d'envoi, puis envoie le fichier directement à R2. */
admin.post('/envoi', async (req, res) => {
  if (!stockage.stockageActif) return res.status(400).json({ erreur: 'L’envoi de fichiers n’est pas branché.' });
  const type = champ(req.body, 'type');
  const octets = Number(req.body.octets);
  if (!stockage.TYPES[type]) return res.status(400).json({ erreur: 'Ce type de fichier n’est pas accepté.' });
  if (!Number.isSafeInteger(octets) || octets <= 0) return res.status(400).json({ erreur: 'Ce fichier est vide.' });
  await stockage.nettoyerEnvois();
  if (await stockage.octetsUtilises() + octets > stockage.limiteOctets) {
    return res.status(400).json({ erreur: 'L’espace gratuit est plein. Utilisez plutôt un lien Google Drive.' });
  }
  return res.json({ ...await stockage.preparerEnvoi(type, octets), format: stockage.TYPES[type][0] });
});

// Import d'un dossier Google Drive

const pageImport = (req, res, { lien = '', erreur, contenu } = {}) => ecran(req, res, {
  titre: 'Importer un dossier Google Drive', texte: 'Chaque sous-dossier devient un thème. Tout arrive en brouillon : rien n’est publié sans vous.', erreur, scripts: ['admin.js'],
}, html`${contenu}${importActif() ? html`<form method="post" class="formulaire" data-attente="Import en cours, cela peut prendre une minute…">
${vue.saisie({ nom: 'lien', type: 'url', texte: 'Lien du dossier', valeur: lien, aide: 'Le dossier doit être partagé avec « Tous les utilisateurs disposant du lien ». Vous pouvez relancer l’import plus tard : seuls les nouveaux fichiers seront ajoutés.', maxlength: 500 })}
<button class="bouton rouge">${icone('dossier')}Importer</button></form>` : html`<p>Pour lire un dossier entier, le site a besoin d’une clé Google gratuite, à ranger dans Render sous le nom GOOGLE_API_KEY. Les étapes sont dans le guide de mise en ligne. En attendant, vous pouvez <a href="/admin/contenus/nouveau">ajouter un fichier Drive par son lien</a>.</p>`}`);

admin.get('/importer', (req, res) => pageImport(req, res));

function devinerCategorie({ nom, chemin, format }) {
  const mots = normaliser(`${chemin} ${nom}`);
  if (/tarawih|taraweeh/.test(mots)) return 'tarawih';
  if (/tafsir|tafsyr|explication|exegese/.test(mots)) return 'explication';
  if (format !== 'audio') return 'lecture';
  return /recitation|sourate|surah|\bcoran\b/.test(mots) ? 'recitation' : 'preche';
}

const titrePropre = (nom) => nom.replace(/\.(mp3|m4a|aac|ogg|wav|opus|wma|flac|pdf|docx?)$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || nom;

admin.post('/importer', async (req, res) => {
  const lien = champ(req.body, 'lien', 500);
  const id = identifiantDrive(lien);
  if (!importActif() || !id || !lien.includes('/folders/')) return pageImport(req, res.status(400), { lien, erreur: 'Ce lien n’est pas celui d’un dossier Google Drive.' });
  let resultat;
  try {
    resultat = await listerDossier(id);
  } catch (erreur) {
    console.warn('Import Drive :', erreur.message);
    return pageImport(req, res.status(502), { lien, erreur: `Le dossier n’a pas pu être lu. Vérifiez qu’il est bien partagé. (${erreur.message})` });
  }
  const { trouves, ignores } = resultat;
  const ajoutes = await transaction(async (client) => {
    const idsThemes = new Map();
    let nombre = 0;
    for (const f of trouves) {
      if (f.theme && !idsThemes.has(f.theme.id)) idsThemes.set(f.theme.id, await themeImporte(client, f.theme));
      const titre = titrePropre(f.nom);
      const { rowCount } = await client.query(
        `insert into ressources (titre, categorie, theme_id, format, drive_id, recherche) values ($1, $2, $3, $4, $5, $6)
         on conflict (drive_id) do nothing`,
        [titre, devinerCategorie(f), idsThemes.get(f.theme?.id) ?? null, f.format, f.id, normaliser(titre)],
      );
      nombre += rowCount;
    }
    return nombre;
  });
  const formulaires = ignores.filter((f) => f.formulaire);
  const autres = ignores.filter((f) => !f.formulaire);
  return pageImport(req, res, { contenu: html`${vue.avis(`${pluriel(ajoutes, 'contenu ajouté', 'contenus ajoutés')} en brouillon.${trouves.length > ajoutes ? ` ${trouves.length - ajoutes} déjà sur le site.` : ''}`)}
<p><a class="bouton bleu" href="/admin/contenus?etat=brouillon">Voir les brouillons</a></p>
${formulaires.length > 0 && html`<h2>Quiz à recopier</h2><p>Ces formulaires Google sont à recopier dans <a href="/admin/quiz/coller">Coller un quiz</a>.</p><ul>${formulaires.map((f) => html`<li>${f.nom}</li>`)}</ul>`}
${autres.length > 0 && html`<details><summary>${pluriel(autres.length, 'fichier ignoré', 'fichiers ignorés')} (ni audio, ni texte)</summary><ul>${autres.map((f) => html`<li>${f.nom}</li>`)}</ul></details>`}` });
});

/** Retrouve le thème déjà lié à ce dossier, sinon celui du même nom, sinon le crée. */
async function themeImporte(client, { id, titre }) {
  const nom = titre.slice(0, 100);
  const { rows: [lie] } = await client.query('select id from themes where drive_id = $1', [id]);
  if (lie) return lie.id;
  const { rows: [theme] } = await client.query(
    `insert into themes (slug, titre, drive_id, position) values ($1, $2, $3, 100)
     on conflict (slug) do update set drive_id = coalesce(themes.drive_id, excluded.drive_id) returning id`, [slug(nom), nom, id],
  );
  return theme.id;
}

// Thèmes

const formulaireTheme = (t = {}) => html`<form method="post" action="/admin/themes${t.id ? `/${t.id}` : ''}" class="formulaire">
${vue.saisie({ nom: 'titre', texte: 'Nom du thème', valeur: t.titre, maxlength: 100 })}
${vue.saisie({ nom: 'description', texte: 'En une phrase', valeur: t.description, requis: false, maxlength: 200 })}
${vue.choix({ nom: 'illustration', texte: 'Dessin', valeur: t.illustration, options: Object.entries(NOMS_ILLUSTRATIONS) })}
${vue.saisie({ nom: 'position', type: 'number', texte: 'Place dans la liste', valeur: t.position ?? 0, min: 0, max: 999, aide: 'Le plus petit nombre est affiché en premier.' })}
<button class="bouton rouge">Enregistrer</button></form>`;

admin.get('/themes', async (req, res) => {
  const tous = await themes();
  ecran(req, res, { titre: 'Thèmes' }, html`<ul class="lignes">${tous.map((t) => html`<li><div><a href="/admin/themes/${t.id}">${t.titre}</a><p>${t.description}</p></div></li>`)}</ul>
<h2>Ajouter un thème</h2>${formulaireTheme()}`);
});

admin.get('/themes/:id', async (req, res, next) => {
  const t = await ligne('select * from themes where id = $1', [entier(req.params.id)]);
  if (!t) return next();
  return ecran(req, res, { titre: t.titre, retour: ['/admin/themes', 'Tous les thèmes'], scripts: ['admin.js'] }, html`${formulaireTheme(t)}
<form method="post" action="/admin/themes/${t.id}/supprimer"><p>Supprimer un thème ne supprime pas ses contenus : ils restent sur le site, sans thème.</p><button class="bouton contour" data-confirmer="Appuyez encore pour supprimer">Supprimer ce thème</button></form>`);
});

admin.post(['/themes', '/themes/:id'], async (req, res) => {
  const titre = champ(req.body, 'titre', 100);
  const illustration = champ(req.body, 'illustration');
  if (!titre) return res.status(400).message('Il manque le nom', 'Donnez un nom au thème.', ['/admin/themes', 'Retour']);
  const valeurs = [titre, champ(req.body, 'description', 200), NOMS_ILLUSTRATIONS[illustration] ? illustration : 'arches', entier(req.body.position) ?? 0];
  if (req.params.id) {
    // L'adresse de la page ne change pas, pour que les liens déjà partagés marchent encore.
    await pool.query('update themes set titre = $1, description = $2, illustration = $3, position = $4 where id = $5', [...valeurs, entier(req.params.id)]);
  } else {
    const cree = await ligne('insert into themes (titre, description, illustration, position, slug) values ($1, $2, $3, $4, $5) on conflict (slug) do nothing returning id', [...valeurs, slug(titre)]);
    if (!cree) return res.status(400).message('Ce thème existe déjà', 'Choisissez un autre nom.', ['/admin/themes', 'Retour']);
  }
  return res.redirect(303, '/admin/themes?fait=enregistre');
});

admin.post('/themes/:id/supprimer', async (req, res) => {
  await pool.query('delete from themes where id = $1', [entier(req.params.id)]);
  res.redirect(303, '/admin/themes?fait=supprime');
});

// Messages

admin.get('/messages', async (req, res) => {
  const messages = await lignes(`select m.*, c.prenom, c.email from messages m left join comptes c on c.id = m.compte_id
    order by m.lu, m.cree_le desc limit 100`);
  ecran(req, res, { titre: 'Messages', texte: 'Les 100 plus récents, les nouveaux d’abord.', scripts: ['admin.js'] }, messages.length ? html`<ul class="messages">${messages.map((m) => html`<li>
<p class="aide">${m.prenom || m.nom || 'Sans nom'}, ${dateLongue(m.cree_le)}${!m.lu && html` <span class="etat programme">Nouveau</span>`}</p><p class="ecrit">${m.texte}</p>
${m.reponse && html`<div class="reponse-equipe"><strong>Notre réponse</strong><p class="ecrit">${m.reponse}</p></div>`}
${m.compte_id ? html`<details><summary>${m.reponse ? 'Changer la réponse' : 'Répondre'}</summary><form method="post" action="/admin/messages/${m.id}/repondre" class="formulaire">
<div class="champ"><label for="reponse-${m.id}">Votre réponse</label><textarea id="reponse-${m.id}" name="reponse" rows="4" maxlength="5000" required>
${m.reponse}</textarea></div><button class="bouton rouge">Envoyer la réponse</button></form></details>` : ''}
${(m.contact || m.email) && html`<p>E-mail : <a href="mailto:${m.contact || m.email}">${m.contact || m.email}</a></p>`}
<div class="actions ligne">${!m.lu && html`<form method="post" action="/admin/messages/${m.id}/lu"><button class="bouton contour">Marquer comme lu</button></form>`}
<form method="post" action="/admin/messages/${m.id}/supprimer"><button class="bouton contour" data-confirmer="Appuyez encore pour supprimer">Supprimer</button></form></div></li>`)}</ul>` : vue.vide('Aucun message pour le moment.'));
});

admin.post('/messages/:id/:action', async (req, res, next) => {
  const id = entier(req.params.id);
  const reponse = champ(req.body, 'reponse', 5000);
  let fait = '';
  if (req.params.action === 'lu') await pool.query('update messages set lu = true where id = $1', [id]);
  else if (req.params.action === 'supprimer') { await pool.query('delete from messages where id = $1', [id]); fait = 'supprime'; }
  else if (req.params.action === 'repondre') {
    if (reponse) { await pool.query('update messages set reponse = $2, repondu_le = now(), lu = true where id = $1', [id, reponse]); fait = 'repondu'; }
  } else return next();
  return res.redirect(303, `/admin/messages?fait=${fait}`);
});

// Verset du jour

const pageVersets = async (req, res, { saisi, erreur } = {}) => {
  const references = await referencesVersets();
  ecran(req, res, {
    titre: 'Verset du jour', erreur,
    texte: `${pluriel(references.length, 'verset')} dans la liste. Un par jour, dans l’ordre, puis on recommence.`,
  }, html`<form method="post" class="formulaire">
${vue.zone({ nom: 'versets', texte: 'Les versets', valeur: saisi ?? references.join('\n'), lignes: 12, max: 100000, aide: 'Un par ligne : numéro de la sourate, deux-points, numéro du verset. Par exemple 51:55.' })}
<button class="bouton rouge">Enregistrer</button></form>
<details><summary>Lire tous les versets de la liste</summary><ul class="messages">${references.map(verset).map((v) => html`<li><p class="arabe" lang="ar" dir="rtl">${v.arabe}</p><p>${v.francais}</p><p class="aide">${v.nom}, ${v.reference}. <a href="${v.tafsir}">Tafsir</a></p></li>`)}</ul></details>`);
};

admin.get('/versets', (req, res) => pageVersets(req, res));

admin.post('/versets', async (req, res) => {
  const saisi = champ(req.body, 'versets', 100000);
  const { valides, erreurs } = lireReferences(saisi);
  if (erreurs.length) return pageVersets(req, res.status(400), { saisi, erreur: `Ces versets n’existent pas : ${erreurs.slice(0, 5).join(', ')}` });
  if (!valides.length) return pageVersets(req, res.status(400), { saisi, erreur: 'Gardez au moins un verset.' });
  await pool.query("insert into reglages (cle, valeur) values ('versets', $1) on conflict (cle) do update set valeur = excluded.valeur", [valides.join(' ')]);
  return res.redirect(303, '/admin/versets?fait=enregistre');
});

// Équipe

const JOURS_LIEN = 7;

const pageEquipe = async (req, res, { erreur, lien } = {}) => {
  const admins = await lignes("select id, prenom, email from comptes where role = 'admin' order by cree_le");
  ecran(req, res, { titre: 'Équipe', erreur, scripts: ['admin.js'] }, html`
${lien && html`<div class="lien-unique"><h2>Lien pour ${lien.email}</h2><p>Copiez ce lien et envoyez-le vous-même à cette adresse e-mail. Il marche une seule fois, pendant ${JOURS_LIEN} jours.</p>
<div class="champ"><label for="lien">Le lien</label><input id="lien" readonly value="${lien.adresse}"></div><button type="button" class="bouton rouge" data-copier="lien">Copier le lien</button></div>`}
<ul class="lignes">${admins.map((a) => html`<li><div><strong>${a.prenom}</strong><p>${a.email}</p></div>${a.id !== res.locals.compte.id && html`<form method="post" action="/admin/equipe/${a.id}/retirer"><button class="bouton contour" data-confirmer="Appuyez encore pour retirer">Retirer</button></form>`}</li>`)}</ul>
<h2>Ajouter un administrateur</h2>
<form method="post" action="/admin/equipe" class="formulaire">${vue.saisie({ nom: 'email', type: 'email', texte: 'Son e-mail', maxlength: 200 })}
<input type="hidden" name="usage" value="admin"><button class="bouton rouge">Créer son lien d’invitation</button></form>
<h2>Mot de passe oublié</h2><p>Une personne a perdu son mot de passe ? Créez un lien et envoyez-le uniquement à l’e-mail de son compte.</p>
<form method="post" action="/admin/equipe" class="formulaire">${vue.saisie({ nom: 'email', id: 'email-oubli', type: 'email', texte: 'E-mail du compte', maxlength: 200 })}
<input type="hidden" name="usage" value="mot_de_passe"><button class="bouton contour">Créer un lien</button></form>`);
};

admin.get('/equipe', (req, res) => pageEquipe(req, res));

admin.post('/equipe', async (req, res) => {
  const email = champ(req.body, 'email', 200).toLowerCase();
  const usage = req.body.usage === 'admin' ? 'admin' : 'mot_de_passe';
  if (!emailValide(email)) return pageEquipe(req, res.status(400), { erreur: 'Cet e-mail semble incomplet.' });
  const existant = await ligne('select role from comptes where email = $1', [email]);
  if (usage === 'mot_de_passe' && !existant) return pageEquipe(req, res.status(400), { erreur: 'Aucun compte n’utilise cet e-mail.' });
  if (usage === 'admin' && existant?.role === 'admin') return pageEquipe(req, res.status(400), { erreur: 'Cette personne est déjà administratrice.' });
  const secret = jeton();
  await pool.query('delete from liens where expire_le < now() or email = $1', [email]);
  await pool.query("insert into liens (empreinte, email, usage, expire_le) values ($1, $2, $3, now() + $4 * interval '1 day')", [empreinte(secret), email, usage, JOURS_LIEN]);
  return pageEquipe(req, res, { lien: { email, adresse: `${req.protocol}://${req.host}/lien/${secret}` } });
});

admin.post('/equipe/:id/retirer', async (req, res) => {
  const id = entier(req.params.id);
  // On ne peut pas se retirer soi-même : il reste donc toujours au moins un administrateur.
  if (id === res.locals.compte.id) return pageEquipe(req, res.status(400), { erreur: 'Demandez à un autre administrateur de vous retirer.' });
  const retire = await ligne("update comptes set role = 'visiteur' where id = $1 returning email", [id]);
  if (retire) await pool.query('delete from liens where email = $1', [retire.email]);
  return res.redirect(303, '/admin/equipe?fait=retire');
});
