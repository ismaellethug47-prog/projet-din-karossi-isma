# Mettre le site en ligne gratuitement

Les étapes 1 à 3 suffisent pour ouvrir le site. Les étapes 4 et 5 sont utiles plus tard.

Ne mettez jamais une clé, un mot de passe ou une adresse de base dans ce dépôt, ni dans une conversation : ce dépôt est public. Tout se range dans Render.

## 1. La base de données (Neon)

1. Créez un compte sur [neon.com](https://neon.com), sans carte bancaire.
2. Créez un projet, dans une région européenne (Francfort).
3. Cliquez sur **Connect** et copiez l'adresse qui commence par `postgresql://`.

## 2. Le site (Render)

1. Créez un compte sur [render.com](https://render.com) avec GitHub.
2. Ouvrez [ce lien de création](https://render.com/deploy?repo=https://github.com/ismaellethug47-prog/projet-din-karossi-isma).
3. Render demande deux valeurs :
   - `DATABASE_URL` : l'adresse copiée chez Neon ;
   - `ADMIN_EMAILS` : votre e-mail et celui de Karossi, séparés par une virgule.
4. Validez et attendez quelques minutes. L'adresse du site, en `.onrender.com`, s'affiche en haut.

## 3. Votre accès administrateur

1. Dans Render, ouvrez le site puis **Environment**, et copiez la valeur de `CODE_ADMIN`.
2. Allez sur `https://votre-site.onrender.com/activation` et remplissez la page.
3. Dans **Équipe**, créez une invitation pour Karossi et envoyez-lui le lien. Il marche une seule fois, pendant 7 jours. Karossi n'a donc pas besoin du code.

Mot de passe admin perdu ? Repassez par `/activation`. Pour écarter pour de bon un admin inscrit dans `ADMIN_EMAILS`, retirez-le dans **Équipe**, enlevez son e-mail de cette liste et changez `CODE_ADMIN`.

## 4. Reprendre tout le Google Drive d'un coup

Le site affiche les fichiers directement depuis votre Drive : les 25 à 30 Go ne coûtent rien et ne sont pas recopiés.

1. Dans Drive, partagez le dossier principal avec **Tous les utilisateurs disposant du lien**, en lecture. Vérifiez avant qu'il ne contient rien de privé.
2. Sur [console.cloud.google.com](https://console.cloud.google.com), créez un projet, activez **Google Drive API**, puis créez une **clé API** limitée à cette API.
3. Dans Render, **Environment**, ajoutez `GOOGLE_API_KEY` avec cette clé.
4. Sur le site, ouvrez **Importer un dossier** et collez le lien du dossier.

Chaque sous-dossier devient un thème. Tout arrive en brouillon : cochez, indiquez la source, publiez. Vous pouvez relancer l'import quand vous ajoutez des fichiers dans Drive. Les formulaires Google sont listés à part, à recopier avec **Quiz**, puis **Coller un quiz**.

Limite à connaître : Google peut bloquer pour quelques heures un fichier très écouté. Pour les audios les plus populaires, préférez l'étape 5.

## 5. Envoyer des fichiers sur le site (Cloudflare R2)

R2 offre 10 Go. Le site refuse les envois au-delà de 9,5 Go, pour éviter toute facture. Cloudflare peut demander une carte pour activer R2.

1. Sur [dash.cloudflare.com](https://dash.cloudflare.com), ouvrez **R2** et créez un bucket privé.
2. Dans les réglages du bucket, ajoutez cette règle **CORS** avec l'adresse de votre site :

   ```json
   [{
     "AllowedOrigins": ["https://votre-site.onrender.com"],
     "AllowedMethods": ["GET", "PUT"],
     "AllowedHeaders": ["content-type"],
     "MaxAgeSeconds": 3600
   }]
   ```

3. Créez un jeton d'API R2 **Object Read & Write**, limité à ce bucket.
4. Dans Render, **Environment**, ajoutez `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` et `R2_BUCKET`.

Pour dépasser 10 Go plus tard, ajoutez `R2_LIMITE_GO`, par exemple `40`. Au tarif de janvier 2027 (0,0185 $ par Go et par mois), 30 Go coûtent environ 0,37 $ par mois.

## Les limites de l'offre gratuite

| Service | Limite | Ce que ça change |
| --- | --- | --- |
| Render | Le site s'endort après 15 minutes sans visite | La première page peut mettre une minute à s'ouvrir |
| Render | Pas d'envoi d'e-mails | Les invitations et nouveaux mots de passe passent par un lien que vous envoyez vous-même |
| Neon | 1 Go de base | Large pour les textes, quiz et comptes : les fichiers n'y sont pas |
| Cloudflare R2 | 10 Go de fichiers | Les liens Google Drive ne comptent pas |

Limites relevées le 26 décembre 2026 chez [Render](https://render.com/docs/free), [Neon](https://neon.com/pricing) et [Cloudflare](https://developers.cloudflare.com/r2/platform/pricing/).

## Avant d'ouvrir au public

- Relisez le quiz de départ, en brouillon dans **Quiz**, et la liste des **Versets du jour**.
- Vérifiez que vous avez le droit de diffuser chaque audio et chaque texte.
