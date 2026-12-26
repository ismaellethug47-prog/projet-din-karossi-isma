import { fileURLToPath } from 'node:url';
import express from 'express';
import { html } from './html.js';
import { bandeau, page } from './page.js';
import { chargerCompte, entetes, memeOrigine } from './securite.js';
import { admin } from './routes/admin.js';
import { adminQuiz } from './routes/admin-quiz.js';
import { compte } from './routes/compte.js';
import { publiques } from './routes/publiques.js';
import { quiz } from './routes/quiz.js';

const dossier = (chemin) => fileURLToPath(new URL(`../${chemin}`, import.meta.url));

export const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.page = (options, contenu) => res.type('html').send(
    String(page({ compte: res.locals.compte, chemin: req.originalUrl.split('?')[0], ...options }, contenu)),
  );
  res.message = (titre, texte, lien = ['/', 'Retour à l’accueil']) => res.page({ titre },
    html`${bandeau(titre, texte)}<div class="cadre bloc"><a class="bouton bleu" href="${lien[0]}">${lien[1]}</a></div>`);
  next();
});
app.use(entetes);

// Render interroge cette adresse sans arrêt : elle ne touche pas à la base, pour laisser Neon dormir.
app.get('/sante', (req, res) => res.type('text').send('ok'));
app.use(express.static(dossier('public'), { maxAge: '1h' }));
for (const police of ['atkinson-hyperlegible', 'amiri']) {
  app.use(`/polices/${police}`, express.static(dossier(`node_modules/@fontsource/${police}`), { maxAge: '30d' }));
}

app.use(memeOrigine);
app.use(express.urlencoded({ extended: false, limit: '3mb', parameterLimit: 5000 }));
app.use(chargerCompte);

app.use(publiques);
app.use('/quiz', quiz);
app.use(compte);
app.use('/admin/quiz', adminQuiz);
app.use('/admin', admin);

app.use((req, res) => res.status(404).message('Page introuvable', 'Cette page n’existe pas ou n’existe plus.'));
// Express reconnaît un gestionnaire d'erreurs à ses quatre paramètres.
app.use((erreur, req, res, next) => {
  if (res.headersSent) return next(erreur);
  if (erreur.status >= 400 && erreur.status < 500) {
    return res.status(erreur.status).message('Demande incomprise', 'Revenez en arrière et réessayez.');
  }
  console.error(req.method, req.path, erreur);
  return res.status(500).message('Un souci de notre côté', 'La page n’a pas pu s’afficher. Réessayez dans une minute.');
});
