# Et rappelle

« Et rappelle ; car le rappel profite aux croyants. » (Coran, 51:55)

Un site gratuit de prêches, récitations, tarawih, explications de sourates, textes et quiz, pensé pour être utilisé de 7 à 90 ans.

**Mettre le site en ligne : suivez le [guide pas à pas](GUIDE.md).**

## Ce que fait le site

- Verset du jour en arabe et en français, avec un lien vers son tafsir.
- Contenus rangés par type et par thème, recherche sans accents, texte agrandissable.
- Audios qui reprennent là où on s'est arrêté.
- Quiz avec score, bonnes réponses, explications et sources.
- Compte facultatif pour garder ses scores et recevoir les réponses à ses messages.
- Espace des administrateurs : ajout, import d'un dossier Google Drive, brouillons, publication programmée, invitations.

## Travailler sur le code

Il faut Node 22 et PostgreSQL.

```sh
npm ci
cp .env.example .env   # puis remplir DATABASE_URL, ADMIN_EMAILS et CODE_ADMIN (12 caractères au moins)
npm run dev            # http://localhost:3000, puis /activation pour créer l'admin
npm test               # utilise et vide la base postgres://din:din@localhost:5432/din_test
```

Le serveur (`src/`) produit les pages HTML avec Express, sans étape de compilation. Les tables sont dans `src/schema.sql` et sont créées au démarrage. Les petits scripts du navigateur sont dans `public/`.

## Crédits

- Texte arabe et traduction de Muhammad Hamidullah : [quran-json](https://github.com/risan/quran-json) 3.1.2, d'après [QuranEnc.com](https://quranenc.com) et [Tanzil.net](https://tanzil.net). `data/coran.json` en est une version compacte, sous [CC BY-SA 4.0](data/LICENCE-coran.txt).
- Tafsir : liens vers QuranEnc.com.
- Polices [Amiri](https://www.amirifont.org) et [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/), sous licence OFL.
