// Démarre le site sur la base DATABASE_URL (vidée !) avec de faux services R2 et Google Drive.
import { createServer } from 'node:http';
import pg from 'pg';

const url = process.env.DATABASE_URL ?? 'postgres://din:din@localhost:5432/din_test';
if (!/_test(\?|$)/.test(url)) throw new Error('Les tests effacent la base : son nom doit finir par _test.');

const ecouter = (serveur) => new Promise((resolve) => {
  serveur.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${serveur.address().port}`));
});

export const fichiersR2 = new Map();
const r2 = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.end();
  if (req.method === 'PUT') {
    const morceaux = [];
    for await (const m of req) morceaux.push(m);
    fichiersR2.set(pathname, Buffer.concat(morceaux));
    return res.end();
  }
  if (req.method === 'DELETE') { fichiersR2.delete(pathname); return res.writeHead(204).end(); }
  const contenu = fichiersR2.get(pathname);
  if (!contenu) return res.writeHead(404).end();
  res.setHeader('Content-Type', pathname.endsWith('.pdf') ? 'application/pdf' : 'audio/wav');
  res.setHeader('Accept-Ranges', 'bytes');
  const [, debut, fin] = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '') ?? [];
  if (debut === undefined) return res.writeHead(200, { 'Content-Length': contenu.length }).end(req.method === 'HEAD' ? undefined : contenu);
  const dernier = fin ? Number(fin) : contenu.length - 1;
  return res.writeHead(206, { 'Content-Range': `bytes ${debut}-${dernier}/${contenu.length}`, 'Content-Length': dernier - debut + 1 })
    .end(contenu.subarray(Number(debut), dernier + 1));
});

const DOSSIER = 'application/vnd.google-apps.folder';
export const drive = {
  racine00000: [
    { id: 'histoire000', name: 'Histoire d’islam', mimeType: DOSSIER },
    { id: 'coran000000', name: 'Le Coran', mimeType: DOSSIER },
    { id: 'preche00001', name: 'La_patience.mp3', mimeType: 'audio/mpeg' },
    { id: 'form0000001', name: 'Quiz prophètes', mimeType: 'application/vnd.google-apps.form' },
  ],
  histoire000: [
    { id: 'pdf00000001', name: 'Les Omeyyades.pdf', mimeType: 'application/pdf' },
    { id: 'image000001', name: 'carte.jpg', mimeType: 'image/jpeg' },
  ],
  coran000000: [{ id: 'tarawih0000', name: 'Tarawih 2025', mimeType: DOSSIER }],
  tarawih0000: [{ id: 'nuit0000001', name: 'Nuit 1.mp3', mimeType: 'audio/mpeg' }],
};
const google = createServer((req, res) => {
  const id = /^'([\w-]+)'/.exec(new URL(req.url, 'http://x').searchParams.get('q'))[1];
  res.setHeader('Content-Type', 'application/json');
  if (!drive[id]) return res.writeHead(404).end(JSON.stringify({ error: { message: 'File not found' } }));
  return res.end(JSON.stringify({ files: drive[id] }));
});

export async function demarrer() {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('drop schema public cascade; create schema public');
  await client.end();
  Object.assign(process.env, {
    DATABASE_URL: url, ADMIN_EMAILS: 'admin@exemple.fr', CODE_ADMIN: 'un-code-de-test', GOOGLE_API_KEY: 'cle',
    R2_ENDPOINT: await ecouter(r2), R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'secret', R2_BUCKET: 'fichiers', R2_LIMITE_GO: '0.001',
    GOOGLE_API_URL: await ecouter(google),
  });
  const { app } = await import('../src/app.js');
  const { pool, preparerBase } = await import('../src/db.js');
  await preparerBase();
  const site = createServer(app);
  const base = await ecouter(site);
  const arreter = async () => {
    for (const s of [site, r2, google]) { s.closeAllConnections(); s.close(); }
    await pool.end();
  };
  return { base, pool, arreter };
}

/** Petit navigateur : garde le cookie de session et ne suit pas les redirections. */
export function visiteur(base) {
  let cookie = '';
  const demander = async (chemin, options = {}) => {
    const reponse = await fetch(base + chemin, { redirect: 'manual', ...options, headers: { cookie, origin: base, ...options.headers } });
    for (const c of reponse.headers.getSetCookie()) cookie = c.split(';')[0];
    return { statut: reponse.status, vers: reponse.headers.get('location'), entetes: reponse.headers, texte: await reponse.text() };
  };
  return {
    lire: demander,
    envoyer: (chemin, champs = {}, options = {}) => demander(chemin, { method: 'POST', body: new URLSearchParams(champs), ...options }),
  };
}
