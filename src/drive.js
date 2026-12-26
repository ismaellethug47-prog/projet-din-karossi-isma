// Google Drive : lecture des liens de partage et liste d'un dossier public.
const API = process.env.GOOGLE_API_URL || 'https://www.googleapis.com/drive/v3/files';
const DOSSIER = 'application/vnd.google-apps.folder';
const MAX_DOSSIERS = 1000;

/** Identifiant contenu dans un lien Drive (fichier, dossier ou document), ou null. */
export function identifiantDrive(lien) {
  let url;
  try { url = new URL(lien); } catch { return null; }
  if (!['drive.google.com', 'docs.google.com'].includes(url.hostname)) return null;
  const id = /\/(?:d|folders)\/([\w-]{10,})/.exec(url.pathname)?.[1] ?? url.searchParams.get('id');
  return /^[\w-]{10,}$/.test(id ?? '') ? id : null;
}

export const lecteurDrive = (id) => `https://drive.google.com/file/d/${id}/preview`;
export const pageDrive = (id) => `https://drive.google.com/file/d/${id}/view`;
export const importActif = () => Boolean(process.env.GOOGLE_API_KEY);

function format(mime) {
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf' || mime === 'application/vnd.google-apps.document'
    || mime === 'application/msword' || mime.includes('wordprocessingml')) return 'pdf';
  return null;
}

async function contenuDossier(id) {
  const fichiers = [];
  let page = '';
  do {
    const url = new URL(API);
    url.search = new URLSearchParams({
      q: `'${id}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType)',
      pageSize: '1000',
      orderBy: 'name_natural',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      key: process.env.GOOGLE_API_KEY,
      ...(page && { pageToken: page }),
    });
    const reponse = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!reponse.ok) {
      const detail = await reponse.json().catch(() => ({}));
      throw new Error(`Google Drive a répondu : ${detail.error?.message ?? reponse.status}`);
    }
    const donnees = await reponse.json();
    fichiers.push(...donnees.files);
    page = donnees.nextPageToken;
  } while (page);
  return fichiers;
}

/**
 * Parcourt un dossier partagé. Chaque sous-dossier direct devient un thème,
 * les niveaux plus profonds restent rattachés à ce thème.
 */
export async function listerDossier(racine) {
  const trouves = [];
  const ignores = [];
  const vus = new Set([racine]);
  const file = [{ id: racine, theme: null, chemin: '' }];
  while (file.length) {
    const dossier = file.shift();
    for (const f of await contenuDossier(dossier.id)) {
      if (f.mimeType === DOSSIER) {
        if (vus.has(f.id) || vus.size >= MAX_DOSSIERS) continue;
        vus.add(f.id);
        file.push({ id: f.id, theme: dossier.theme ?? { id: f.id, titre: f.name.trim() }, chemin: `${dossier.chemin} ${f.name}` });
      } else if (format(f.mimeType)) {
        trouves.push({ id: f.id, nom: f.name, format: format(f.mimeType), theme: dossier.theme, chemin: dossier.chemin });
      } else {
        ignores.push({ nom: f.name, formulaire: f.mimeType === 'application/vnd.google-apps.form' });
      }
    }
  }
  return { trouves, ignores };
}
