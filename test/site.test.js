import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { demarrer, fichiersR2, visiteur } from './aide.js';

let site;
let admin;
const MDP = 'trois mots simples';
const idDe = (reponse) => Number(/\/(\d+)\?fait/.exec(reponse.vers)[1]);

before(async () => {
  site = await demarrer();
  admin = visiteur(site.base);
  const r = await admin.envoyer('/activation', { prenom: 'Admin', email: 'Admin@exemple.fr', code: 'un-code-de-test', mot_de_passe: MDP });
  assert.equal(r.vers, '/admin');
});
after(() => site.arreter());

test('les pages publiques répondent, même vides', async () => {
  const v = visiteur(site.base);
  for (const p of ['/', '/themes', '/themes/le-coran', '/preches', '/recitations', '/tarawih', '/explications', '/lectures', '/quiz', '/ecrire', '/a-propos', '/chercher?q=x', '/compte/creer', '/compte/connexion', '/sante']) {
    assert.equal((await v.lire(p)).statut, 200, p);
  }
  for (const p of ['/rien', '/ressource/1', '/ressource/abc', '/quiz/1', '/quiz/99999999999', '/themes/rien']) assert.equal((await v.lire(p)).statut, 404, p);
});

test('toutes les pages admin sont fermées aux visiteurs', async () => {
  const v = visiteur(site.base);
  await v.envoyer('/compte/creer', { prenom: 'Lina', email: 'lina@exemple.fr', mot_de_passe: MDP, accord: 'oui' });
  for (const p of ['', '/contenus', '/quiz', '/quiz/1', '/equipe', '/messages', '/importer', '/versets', '/themes']) {
    assert.equal((await v.lire(`/admin${p}`)).statut, 403, p);
    assert.equal((await visiteur(site.base).lire(`/admin${p}`)).statut, 303, p);
    assert.equal((await admin.lire(`/admin${p}`)).statut, 200, p);
  }
  for (const p of ['/equipe', '/contenus/nouveau', '/quiz/nouveau', '/envoi', '/contenus/lot']) assert.equal((await v.envoyer(`/admin${p}`)).statut, 403, p);
});

test('l’activation exige le bon code et un e-mail inscrit', async () => {
  const v = visiteur(site.base);
  const base = { prenom: 'X', email: 'admin@exemple.fr', code: 'un-code-de-test', mot_de_passe: MDP };
  assert.equal((await v.envoyer('/activation', { ...base, code: 'faux' })).statut, 400);
  assert.equal((await v.envoyer('/activation', { ...base, email: 'autre@exemple.fr' })).statut, 400);
});

test('un formulaire venu d’un autre site est refusé', async () => {
  const r = await admin.envoyer('/admin/themes', { titre: 'Piège' }, { headers: { origin: 'https://pirate.example' } });
  assert.equal(r.statut, 403);
  assert.equal((await admin.envoyer('/admin/themes', { titre: 'Piège' }, { headers: { origin: 'null' } })).statut, 403);
});

test('un texte reste caché en brouillon, exige une source, puis se trouve par la recherche', async () => {
  const v = visiteur(site.base);
  const texte = { titre: 'La prière <b>', categorie: 'lecture', format: 'texte', texte: 'Premier paragraphe.\n\n## Un titre\n\nفَإِنَّ', theme_id: '' };
  assert.equal((await admin.envoyer('/admin/contenus/nouveau', { ...texte, action: 'publier' })).statut, 400);
  const id = idDe(await admin.envoyer('/admin/contenus/nouveau', { ...texte, action: 'brouillon' }));
  assert.equal((await v.lire(`/ressource/${id}`)).statut, 404);
  assert.equal((await admin.lire(`/ressource/${id}`)).statut, 200);
  await admin.envoyer(`/admin/contenus/${id}`, { ...texte, source: 'Un livre', action: 'publier' });
  const page = await v.lire(`/ressource/${id}`);
  assert.match(page.texte, /La prière &lt;b&gt;/);
  assert.match(page.texte, /<h2 dir="auto">Un titre<\/h2>/);
  assert.match((await v.lire('/chercher?q=PRIERE')).texte, new RegExp(`/ressource/${id}"`));
  assert.doesNotMatch((await v.lire('/chercher?q=100%25')).texte, new RegExp(`/ressource/${id}"`));
  await admin.envoyer(`/admin/contenus/${id}`, { ...texte, source: 'Un livre', action: 'publier', date: '2099-01-01' });
  assert.equal((await v.lire(`/ressource/${id}`)).statut, 404);
});

test('un audio envoyé vers R2 se lit, se remplace et s’efface', async () => {
  const envoyer = async (octets) => {
    const envoi = JSON.parse((await admin.envoyer('/admin/envoi', { type: 'audio/wav', octets: octets.length })).texte);
    assert.equal((await fetch(envoi.url, { method: 'PUT', body: octets })).status, 200);
    return envoi.cle;
  };
  const fiche = { titre: 'Audio', categorie: 'preche', format: 'audio', source: 'Mosquée', fichier_type: 'audio/wav', action: 'publier' };
  assert.equal((await admin.envoyer('/admin/contenus/nouveau', { ...fiche, fichier_cle: 'audio/invente.wav' })).statut, 400);
  const premier = await envoyer(Buffer.from('premier'));
  const id = idDe(await admin.envoyer('/admin/contenus/nouveau', { ...fiche, fichier_cle: premier }));
  const lien = (await visiteur(site.base).lire(`/fichier/${id}`)).vers;
  assert.match(lien, /X-Amz-Signature=/);
  assert.equal(await (await fetch(lien)).text(), 'premier');
  const second = await envoyer(Buffer.from('second'));
  await admin.envoyer(`/admin/contenus/${id}`, { ...fiche, fichier_cle: second });
  assert.deepEqual([...fichiersR2.keys()], [`/fichiers/${second}`]);
  await admin.envoyer(`/admin/contenus/${id}/supprimer`);
  assert.equal(fichiersR2.size, 0);
});

test('les envois sont refusés au-delà de la limite gratuite', async () => {
  const r = await admin.envoyer('/admin/envoi', { type: 'audio/mpeg', octets: 2e6 });
  assert.equal(r.statut, 400);
  assert.match(r.texte, /plein/);
  assert.equal((await admin.envoyer('/admin/envoi', { type: 'video/mp4', octets: 10 })).statut, 400);
});

test('un dossier Drive s’importe en brouillon, rangé par thème, sans doublon', async () => {
  const importer = () => admin.envoyer('/admin/importer', { lien: 'https://drive.google.com/drive/folders/racine00000' });
  const premier = await importer();
  assert.match(premier.texte, /3 contenus ajoutés/);
  assert.match(premier.texte, /Quiz prophètes/);
  assert.match(premier.texte, /carte\.jpg/);
  assert.match((await importer()).texte, /0 contenu ajouté.*3 déjà/s);
  const { rows } = await site.pool.query(`select r.titre, r.categorie, r.format, r.publie_le, t.titre as theme from ressources r
    left join themes t on t.id = r.theme_id where r.drive_id is not null order by r.titre`);
  assert.deepEqual(rows, [
    { titre: 'La patience', categorie: 'preche', format: 'audio', publie_le: null, theme: null },
    { titre: 'Les Omeyyades', categorie: 'lecture', format: 'pdf', publie_le: null, theme: 'Histoire d’islam' },
    { titre: 'Nuit 1', categorie: 'tarawih', format: 'audio', publie_le: null, theme: 'Le Coran' },
  ]);
  assert.equal((await admin.envoyer('/admin/importer', { lien: 'https://drive.google.com/drive/folders/inconnu0000' })).statut, 502);
});

test('la publication en lot demande une source', async () => {
  const { rows } = await site.pool.query('select id from ressources where drive_id is not null');
  const lot = (champs) => admin.envoyer('/admin/contenus/lot', [...rows.map((r) => ['ids', r.id]), ...Object.entries(champs)]);
  assert.match((await lot({ action: 'publier' })).vers, /refuses=3/);
  assert.equal((await lot({ action: 'programmer', date: '2099-99-99' })).statut, 400);
  assert.match((await lot({ action: 'publier', source: 'Drive de l’équipe' })).vers, /fait=publie$/);
  assert.match((await visiteur(site.base).lire('/tarawih')).texte, /Nuit 1/);
});

test('un quiz collé se publie, se corrige et garde le meilleur score', async () => {
  const texte = '1. Combien ?\n- 99\n* 114\nExplication : Il y en a 114.\nSource : Le Coran\n\nLesquels ?\n* A\n* B\n- C\nSource: Livre';
  const r = await admin.envoyer('/admin/quiz/coller', { titre: 'Mon quiz', texte });
  const id = idDe(r);
  const { rows } = await site.pool.query('select id, enonce, choix, explication, source from questions where quiz_id = $1 order by position', [id]);
  assert.deepEqual([rows[0].enonce, rows[0].explication, rows[1].source], ['Combien ?', 'Il y en a 114.', 'Livre']);
  assert.equal((await visiteur(site.base).lire(`/quiz/${id}`)).statut, 404);
  const publier = (questions) => admin.envoyer(`/admin/quiz/${id}`, { titre: 'Mon quiz', action: 'publier', questions: JSON.stringify(questions) });
  assert.equal((await publier(rows.map((q) => ({ ...q, source: '' })))).statut, 400);
  assert.equal((await publier(rows)).statut, 303);
  assert.match((await visiteur(site.base).lire('/')).texte, /Combien \?/);

  const { rows: [q1, q2] } = await site.pool.query('select id from questions where quiz_id = $1 order by position', [id]);
  const joueur = visiteur(site.base);
  await joueur.envoyer('/compte/creer', { prenom: 'Noé', email: 'noe@exemple.fr', mot_de_passe: MDP, accord: 'oui' });
  assert.match((await joueur.envoyer(`/quiz/${id}`, [[`q${q1.id}`, 1], [`q${q2.id}`, 0], [`q${q2.id}`, 1]])).texte, /2 sur 2/);
  assert.match((await joueur.envoyer(`/quiz/${id}`, [[`q${q1.id}`, 1], [`q${q2.id}`, 0]])).texte, /1 sur 2/);
  assert.match((await joueur.envoyer(`/quiz/${id}`)).texte, /0 sur 2/);
  const compte = (await joueur.lire('/compte')).texte;
  assert.match(compte, /2 sur 2/);
  assert.match(compte, /Joué 3 fois/);
});

test('un message reçoit une réponse visible dans le compte', async () => {
  const v = visiteur(site.base);
  await v.envoyer('/compte/creer', { prenom: 'Sam', email: 'sam@exemple.fr', mot_de_passe: MDP, accord: 'oui' });
  await v.envoyer('/ecrire', { texte: 'Une idée <script>' });
  await visiteur(site.base).envoyer('/ecrire', { texte: 'robot', site: 'spam' });
  const { rows } = await site.pool.query('select id, texte from messages');
  assert.deepEqual(rows.map((m) => m.texte), ['Une idée <script>']);
  assert.match((await admin.lire('/admin/messages')).texte, /Une idée &lt;script&gt;/);
  await admin.envoyer(`/admin/messages/${rows[0].id}/repondre`, { reponse: 'Merci Sam' });
  assert.match((await v.lire('/compte')).texte, /Merci Sam/);
});

test('une invitation crée un admin une seule fois, et un squatteur perd l’accès', async () => {
  const squatteur = visiteur(site.base);
  await squatteur.envoyer('/compte/creer', { prenom: 'Faux', email: 'nouvel@exemple.fr', mot_de_passe: MDP, accord: 'oui' });
  const page = await admin.envoyer('/admin/equipe', { email: 'nouvel@exemple.fr', usage: 'admin' });
  const lien = /\/lien\/[\w-]{43}/.exec(page.texte)[0];
  const nouvel = visiteur(site.base);
  assert.equal((await nouvel.envoyer(lien, { prenom: 'Karim', mot_de_passe: 'un autre secret' })).vers, '/admin');
  assert.equal((await nouvel.lire('/admin')).statut, 200);
  assert.equal((await squatteur.lire('/compte')).statut, 303);
  assert.equal((await visiteur(site.base).lire(lien)).statut, 410);
  const { rows: [{ id }] } = await site.pool.query("select id from comptes where email = 'nouvel@exemple.fr'");
  await admin.envoyer(`/admin/equipe/${id}/retirer`);
  assert.equal((await nouvel.lire('/admin')).statut, 403);
});

test('un admin ne peut pas se retirer lui-même', async () => {
  const { rows: [{ id }] } = await site.pool.query("select id from comptes where email = 'admin@exemple.fr'");
  assert.equal((await admin.envoyer(`/admin/equipe/${id}/retirer`)).statut, 400);
});

test('supprimer son compte efface tout', async () => {
  const v = visiteur(site.base);
  await v.envoyer('/compte/creer', { prenom: 'Zoé', email: 'zoe@exemple.fr', mot_de_passe: MDP, accord: 'oui' });
  await v.envoyer('/ecrire', { texte: 'à effacer' });
  assert.equal((await v.envoyer('/compte/supprimer')).statut, 200);
  const { rows } = await site.pool.query("select (select count(*) from comptes where email = 'zoe@exemple.fr') + (select count(*) from messages where texte = 'à effacer') as n");
  assert.equal(rows[0].n, 0);
});

test('la liste des versets se modifie et refuse une référence fausse', async () => {
  assert.equal((await admin.envoyer('/admin/versets', { versets: '1:99' })).statut, 400);
  await admin.envoyer('/admin/versets', { versets: '2:255' });
  assert.match((await visiteur(site.base).lire('/')).texte, /verset 255/);
});

test('les essais de connexion sont limités', async () => {
  const v = visiteur(site.base);
  const statuts = [];
  for (let i = 0; i < 13; i += 1) statuts.push((await v.envoyer('/compte/connexion', { email: 'admin@exemple.fr', mot_de_passe: 'faux' })).statut);
  assert.equal(statuts.at(-1), 429);
});
