import { app } from './app.js';
import { preparerBase } from './db.js';
import { nettoyerEnvois } from './stockage.js';

await preparerBase();
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Site prêt sur le port ${port}`));
nettoyerEnvois().catch((erreur) => console.warn('Nettoyage des envois impossible :', erreur.message));
