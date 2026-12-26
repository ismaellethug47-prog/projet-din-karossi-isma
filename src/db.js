import { readFileSync } from 'node:fs';
import pg from 'pg';
import { QUIZ_DE_DEPART, THEMES_DE_DEPART } from './depart.js';
import { normaliser, slug } from './outils.js';

pg.types.setTypeParser(pg.types.builtins.INT8, Number);

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL est vide : indiquez l’adresse de la base Neon.');

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
// Neon coupe les connexions inactives : le pool en rouvre une à la demande suivante.
pool.on('error', (erreur) => console.warn('Connexion à la base perdue :', erreur.message));

export const lignes = async (sql, valeurs) => (await pool.query(sql, valeurs)).rows;
export const ligne = async (sql, valeurs) => (await pool.query(sql, valeurs)).rows[0];

export async function transaction(travail) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const resultat = await travail(client);
    await client.query('commit');
    return resultat;
  } catch (erreur) {
    await client.query('rollback').catch(() => {});
    throw erreur;
  } finally {
    client.release();
  }
}

export async function enregistrerQuestions(client, quizId, questions) {
  await client.query('delete from questions where quiz_id = $1', [quizId]);
  for (const [i, q] of questions.entries()) {
    await client.query(
      'insert into questions (quiz_id, position, enonce, choix, explication, source) values ($1, $2, $3, $4, $5, $6)',
      [quizId, i, q.enonce, JSON.stringify(q.choix), q.explication, q.source],
    );
  }
}

export async function preparerBase() {
  const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  await transaction(async (client) => {
    // Pendant un déploiement, deux serveurs peuvent démarrer en même temps.
    await client.query('select pg_advisory_xact_lock(515500)');
    await client.query(schema);
    const { rowCount } = await client.query(
      "insert into reglages (cle, valeur) values ('initialise', 'oui') on conflict do nothing",
    );
    if (!rowCount) return;
    const themes = {};
    for (const [i, t] of THEMES_DE_DEPART.entries()) {
      const { rows } = await client.query(
        'insert into themes (slug, titre, description, illustration, position) values ($1, $2, $3, $4, $5) returning id',
        [slug(t.titre), t.titre, t.description, t.illustration, i],
      );
      themes[t.titre] = rows[0].id;
    }
    const q = QUIZ_DE_DEPART;
    const { rows } = await client.query(
      'insert into quiz (titre, description, theme_id, recherche) values ($1, $2, $3, $4) returning id',
      [q.titre, q.description, themes[q.theme], normaliser(`${q.titre} ${q.description}`)],
    );
    await enregistrerQuestions(client, rows[0].id, q.questions);
  });
}
