// Fichiers sur Cloudflare R2. Le navigateur envoie et lit directement chez R2 avec des adresses signées.
import { randomUUID } from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import { ligne, lignes, pool } from './db.js';
import { normaliser } from './outils.js';

const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_ENDPOINT, R2_LIMITE_GO } = process.env;

export const stockageActif = Boolean((R2_ACCOUNT_ID || R2_ENDPOINT) && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET);
export const origineStockage = stockageActif ? new URL(R2_ENDPOINT || `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`).origin : '';
/** Sous les 10 Go gratuits par défaut : le site refuse les envois au-delà, donc pas de facture surprise. */
export const limiteOctets = (Number(R2_LIMITE_GO) || 9.5) * 1e9;

export const TYPES = {
  'audio/mpeg': ['audio', 'mp3'],
  'audio/mp3': ['audio', 'mp3'],
  'audio/mp4': ['audio', 'm4a'],
  'audio/x-m4a': ['audio', 'm4a'],
  'audio/aac': ['audio', 'aac'],
  'audio/ogg': ['audio', 'ogg'],
  'audio/wav': ['audio', 'wav'],
  'audio/x-wav': ['audio', 'wav'],
  'application/pdf': ['pdf', 'pdf'],
};

const client = stockageActif && new AwsClient({
  accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: 's3', region: 'auto',
});

const adresse = (cle) => new URL(`${origineStockage}/${R2_BUCKET}/${cle}`);

async function signer(cle, methode, secondes, parametres = {}) {
  const url = adresse(cle);
  url.searchParams.set('X-Amz-Expires', secondes);
  for (const [nom, valeur] of Object.entries(parametres)) url.searchParams.set(nom, valeur);
  return (await client.sign(url, { method: methode, aws: { signQuery: true } })).url;
}

export async function octetsUtilises() {
  const { total } = await ligne(`select (select coalesce(sum(fichier_octets), 0) from ressources)
    + (select coalesce(sum(octets), 0) from envois) as total`);
  return Number(total);
}

export async function preparerEnvoi(type, octets) {
  const extension = TYPES[type][1];
  const cle = `${TYPES[type][0]}/${randomUUID()}.${extension}`;
  await pool.query('insert into envois (cle, octets) values ($1, $2)', [cle, octets]);
  return { cle, url: await signer(cle, 'PUT', 6 * 3600) };
}

/** Taille réelle du fichier reçu, ou null s'il n'est pas arrivé. */
export async function tailleRecue(cle) {
  const reponse = await client.fetch(adresse(cle), { method: 'HEAD' });
  return reponse.ok ? Number(reponse.headers.get('content-length')) : null;
}

export const lienLecture = (ressource) => signer(ressource.fichier_cle, 'GET', 12 * 3600, {
  'response-content-type': ressource.fichier_type,
  'response-content-disposition': `inline; filename="${normaliser(ressource.titre).replace(/[^a-z0-9]+/g, '-')}.${ressource.fichier_cle.split('.').pop()}"`,
});

export async function supprimerFichier(cle) {
  if (!cle || !stockageActif) return;
  const reponse = await client.fetch(adresse(cle), { method: 'DELETE' });
  if (!reponse.ok && reponse.status !== 404) throw new Error(`R2 a refusé la suppression de ${cle} (${reponse.status})`);
}

/** Efface les fichiers envoyés depuis plus d'un jour sans avoir été rattachés à un contenu. */
export async function nettoyerEnvois() {
  if (!stockageActif) return;
  for (const { cle } of await lignes("select cle from envois where cree_le < now() - interval '1 day'")) {
    await supprimerFichier(cle);
    await pool.query('delete from envois where cle = $1', [cle]);
  }
}
