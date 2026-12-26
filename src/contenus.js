// Requêtes partagées par les pages publiques. « Publié » veut dire : date de publication passée.
import { REFERENCES_PAR_DEFAUT } from './coran.js';
import { ligne, lignes } from './db.js';
import { motifs } from './outils.js';

export const PAR_PAGE = 30;
const PUBLIE = 'publie_le <= now()';
const COLONNES = 'id, titre, description, categorie, theme_id, format, auteur, duree, publie_le';

export const themes = () => lignes('select * from themes order by position, titre');
export const theme = (slug) => ligne('select * from themes where slug = $1', [slug]);

/** Ressources publiées selon des filtres facultatifs, avec le total pour la pagination. */
export async function ressources({ categorie, themeId, recherche, page = 1, parPage = PAR_PAGE }) {
  const filtre = `${PUBLIE} and ($1::text is null or categorie = $1) and ($2::int is null or theme_id = $2)
    and ($3::text[] is null or recherche like all ($3))`;
  const valeurs = [categorie ?? null, themeId ?? null, recherche ? motifs(recherche) : null];
  const [elements, { total }] = await Promise.all([
    lignes(`select ${COLONNES} from ressources where ${filtre}
      order by publie_le desc, id limit $4 offset $5`, [...valeurs, parPage, (page - 1) * parPage]),
    ligne(`select count(*) as total from ressources where ${filtre}`, valeurs),
  ]);
  return { elements, total };
}

export const ressource = (id, admin = false) => ligne(
  `select r.*, t.titre as theme, t.slug as theme_slug from ressources r left join themes t on t.id = r.theme_id
   where r.id = $1 and ($2 or r.${PUBLIE})`, [id, admin],
);

export const listeQuiz = ({ themeId, recherche, ressourceId } = {}) => lignes(
  `select q.id, q.titre, q.description, q.theme_id, (select count(*) from questions where quiz_id = q.id) as nombre
   from quiz q where q.${PUBLIE} and ($1::int is null or q.theme_id = $1)
     and ($2::text[] is null or q.recherche like all ($2))
     and ($3::int is null or exists (select 1 from quiz_ressources l where l.quiz_id = q.id and l.ressource_id = $3))
   order by q.publie_le desc, q.id`, [themeId ?? null, recherche ? motifs(recherche) : null, ressourceId ?? null],
);

export async function quizComplet(id, admin = false) {
  const q = await ligne(`select q.*, t.titre as theme, t.slug as theme_slug from quiz q left join themes t on t.id = q.theme_id
    where q.id = $1 and ($2 or q.${PUBLIE})`, [id, admin]);
  if (!q) return null;
  q.questions = await lignes('select * from questions where quiz_id = $1 order by position', [id]);
  q.ressources = await lignes(`select ${COLONNES} from ressources join quiz_ressources on ressource_id = id
    where quiz_id = $1 and ${PUBLIE} order by titre`, [id]);
  return q;
}

export async function referencesVersets() {
  const reglage = await ligne("select valeur from reglages where cle = 'versets'");
  return reglage ? reglage.valeur.split(' ') : REFERENCES_PAR_DEFAUT;
}
