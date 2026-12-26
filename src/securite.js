import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ligne, pool } from './db.js';
import { origineStockage } from './stockage.js';

const deriver = promisify(scrypt);
const JOURS_SESSION = 90;

export const jeton = () => randomBytes(32).toString('base64url');
export const empreinte = (texte) => createHash('sha256').update(texte).digest('hex');
export const memeSecret = (a, b) => timingSafeEqual(Buffer.from(empreinte(a)), Buffer.from(empreinte(b)));

export async function hacher(motDePasse) {
  const sel = randomBytes(16);
  return `${sel.toString('hex')}:${(await deriver(motDePasse, sel, 64)).toString('hex')}`;
}

export async function verifier(motDePasse, hache) {
  // Même travail quand le compte n'existe pas, pour ne pas révéler quels e-mails sont inscrits.
  const [sel, attendu] = (hache ?? `${'00'.repeat(16)}:${'00'.repeat(64)}`).split(':').map((h) => Buffer.from(h, 'hex'));
  return timingSafeEqual(await deriver(motDePasse, sel, 64), attendu) && Boolean(hache);
}

const optionsCookie = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

export async function ouvrirSession(req, res, compteId) {
  const secret = jeton();
  await pool.query('delete from sessions where expire_le < now()');
  await pool.query(`insert into sessions (empreinte, compte_id, expire_le) values ($1, $2, now() + $3 * interval '1 day')`,
    [empreinte(secret), compteId, JOURS_SESSION]);
  res.cookie('session', secret, { ...optionsCookie(req), maxAge: JOURS_SESSION * 86400000 });
}

const secretSession = (req) => /(?:^|;\s*)session=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];

export async function fermerSession(req, res) {
  const secret = secretSession(req);
  if (secret) await pool.query('delete from sessions where empreinte = $1', [empreinte(secret)]);
  res.clearCookie('session', optionsCookie(req));
}

export async function chargerCompte(req, res, next) {
  const secret = secretSession(req);
  res.locals.compte = secret ? await ligne(
    `select c.id, c.prenom, c.email, c.role from sessions s join comptes c on c.id = s.compte_id
     where s.empreinte = $1 and s.expire_le > now()`, [empreinte(secret)],
  ) : undefined;
  next();
}

export function reserveAdmin(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (res.locals.compte?.role === 'admin') return next();
  if (!res.locals.compte) return res.redirect(303, '/compte/connexion?vers=admin');
  return res.status(403).message('Page réservée', 'Cette page est réservée aux administrateurs du site.');
}

export function entetes(req, res, next) {
  const r2 = origineStockage ? ` ${origineStockage}` : '';
  res.set({
    'Content-Security-Policy': [
      "default-src 'self'", "img-src 'self' data:", `media-src 'self' blob:${r2}`, `connect-src 'self'${r2}`,
      'frame-src https://drive.google.com https://docs.google.com https://accounts.google.com',
      "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
}

/** Refuse les formulaires envoyés depuis un autre site. */
export function memeOrigine(req, res, next) {
  if (['GET', 'HEAD'].includes(req.method)) return next();
  const { origin } = req.headers;
  if (!origin || (URL.canParse(origin) && new URL(origin).host === req.host)) return next();
  return res.status(403).message('Envoi refusé', 'Ce formulaire ne vient pas de notre site. Revenez à l’accueil et réessayez.');
}

/** Limite par adresse IP, en mémoire : suffisant pour un seul serveur. */
export function limiter(maximum, minutes) {
  const essais = new Map();
  return (req, res, next) => {
    const maintenant = Date.now();
    if (essais.size > 5000) for (const [ip, e] of essais) if (e.fin < maintenant) essais.delete(ip);
    let essai = essais.get(req.ip);
    if (!essai || essai.fin < maintenant) essais.set(req.ip, essai = { nombre: 0, fin: maintenant + minutes * 60000 });
    if (++essai.nombre <= maximum) return next();
    return res.status(429).message('Un peu de patience', `Il y a eu trop d’essais. Réessayez dans ${minutes} minutes.`);
  };
}
