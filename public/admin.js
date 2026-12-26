// Confirmation en deux appuis pour ce qui ne peut pas être annulé.
for (const bouton of document.querySelectorAll('[data-confirmer]')) {
  const texte = bouton.textContent;
  bouton.addEventListener('click', (e) => {
    if (bouton.dataset.pret) return;
    e.preventDefault();
    bouton.dataset.pret = 'oui';
    bouton.textContent = bouton.dataset.confirmer;
    setTimeout(() => { delete bouton.dataset.pret; bouton.textContent = texte; }, 5000);
  });
}

document.querySelector('[data-tout]')?.addEventListener('change', (e) => {
  for (const c of document.querySelectorAll('[name="ids"]')) c.checked = e.target.checked;
});

for (const bouton of document.querySelectorAll('[data-copier]')) {
  bouton.addEventListener('click', async () => {
    const champ = document.getElementById(bouton.dataset.copier);
    champ.select();
    await navigator.clipboard.writeText(champ.value);
    bouton.textContent = 'Lien copié';
  });
}

document.querySelector('[data-attente]')?.addEventListener('submit', (e) => {
  const bouton = e.target.querySelector('button');
  bouton.disabled = true;
  bouton.textContent = e.target.dataset.attente;
});

// Formulaire d'un contenu : champs selon le format, et envoi direct du fichier.
const contenu = document.querySelector('[data-contenu]');
if (contenu) {
  const format = contenu.elements.format;
  const adapter = () => {
    for (const zone of contenu.querySelectorAll('[data-format]')) zone.hidden = !zone.dataset.format.split(' ').includes(format.value);
  };
  format.addEventListener('change', adapter);
  adapter();

  const fichier = document.getElementById('fichier');
  const etat = contenu.querySelector('[data-envoi]');
  const barre = contenu.querySelector('progress');
  const boutons = contenu.querySelectorAll('button[name="action"]');

  const dureeAudio = (f) => new Promise((resolve) => {
    const audio = new Audio();
    audio.onloadedmetadata = () => resolve(audio.duration);
    audio.onerror = () => resolve(0);
    audio.src = URL.createObjectURL(f);
  });

  const envoyer = (url, f) => new Promise((resolve, reject) => {
    const requete = new XMLHttpRequest();
    requete.open('PUT', url);
    requete.upload.onprogress = (e) => { barre.value = e.loaded / e.total; };
    requete.onload = () => (requete.status < 300 ? resolve() : reject(new Error('L’envoi a été refusé. Vérifiez les réglages de Cloudflare R2.')));
    requete.onerror = () => reject(new Error('L’envoi a été coupé. Vérifiez votre connexion et recommencez.'));
    requete.send(f);
  });

  fichier?.addEventListener('change', async () => {
    const f = fichier.files[0];
    if (!f) return;
    for (const b of boutons) b.disabled = true;
    fichier.disabled = true;
    barre.hidden = false;
    barre.value = 0;
    etat.textContent = 'Envoi en cours, gardez cette page ouverte…';
    try {
      const reponse = await fetch('/admin/envoi', { method: 'POST', body: new URLSearchParams({ type: f.type, octets: f.size }) });
      const envoi = await reponse.json();
      if (!reponse.ok) throw new Error(envoi.erreur);
      await envoyer(envoi.url, f);
      contenu.elements.fichier_cle.value = envoi.cle;
      contenu.elements.fichier_type.value = f.type;
      contenu.elements.drive.value = '';
      format.value = envoi.format;
      adapter();
      const secondes = envoi.format === 'audio' ? await dureeAudio(f) : 0;
      if (Number.isFinite(secondes) && secondes > 0) contenu.elements.minutes.value = Math.max(1, Math.round(secondes / 60));
      if (!contenu.elements.titre.value) contenu.elements.titre.value = f.name.replace(/\.\w+$/, '').replace(/_+/g, ' ');
      etat.textContent = 'Fichier reçu. Complétez la fiche puis enregistrez.';
    } catch (erreur) {
      barre.hidden = true;
      etat.textContent = erreur.message;
    } finally {
      fichier.disabled = false;
      for (const b of boutons) b.disabled = false;
    }
  });
}

// Éditeur de quiz : les questions sont gardées en JSON dans un champ caché.
const editeur = document.querySelector('[data-editeur-quiz]');
if (editeur) {
  const zone = editeur.querySelector('[data-questions]');
  let numero = 0;

  const creer = (nom, proprietes = {}, ...enfants) => {
    const element = Object.assign(document.createElement(nom), proprietes);
    element.append(...enfants);
    return element;
  };
  const champ = (texte, classe, valeur, max) => {
    const id = `champ-${++numero}`;
    return creer('div', { className: 'champ' }, creer('label', { htmlFor: id, textContent: texte }),
      creer('input', { id, className: classe, value: valeur, maxLength: max }));
  };
  const renumeroter = () => zone.querySelectorAll('legend').forEach((l, i) => { l.textContent = `Question ${i + 1}`; });

  const ajouterChoix = (liste, { texte = '', juste = false } = {}) => {
    const enlever = creer('button', { type: 'button', className: 'bouton contour carre', textContent: 'Enlever', onclick: () => ligne.remove() });
    const ligne = creer('div', { className: 'choix' },
      creer('label', { className: 'case' }, creer('input', { type: 'checkbox', checked: juste }), ' Juste'),
      creer('input', { className: 'choix-texte', value: texte, maxLength: 300, ariaLabel: 'Texte de la réponse' }), enlever);
    liste.append(ligne);
  };

  const ajouterQuestion = (q = { enonce: '', choix: [{}, {}, {}], explication: '', source: '' }) => {
    const liste = creer('div', { className: 'liste-choix' });
    q.choix.forEach((c) => ajouterChoix(liste, c));
    const bloc = creer('fieldset', { className: 'groupe' }, creer('legend'), champ('La question', 'enonce', q.enonce, 500),
      creer('p', { className: 'aide', textContent: 'Cochez « Juste » devant la bonne réponse. Vous pouvez en cocher plusieurs.' }), liste,
      creer('button', { type: 'button', className: 'bouton contour', textContent: 'Ajouter une réponse', onclick: () => ajouterChoix(liste) }),
      champ('Explication', 'explication', q.explication, 2000), champ('Source', 'source', q.source, 1000),
      creer('button', { type: 'button', className: 'bouton contour', textContent: 'Enlever cette question', onclick: () => { bloc.remove(); renumeroter(); } }));
    zone.append(bloc);
    renumeroter();
    return bloc;
  };

  const initiales = JSON.parse(editeur.elements.questions.value);
  if (initiales.length) initiales.forEach((q) => ajouterQuestion(q));
  else ajouterQuestion();
  editeur.querySelector('[data-ajouter-question]').addEventListener('click', () => ajouterQuestion().querySelector('.enonce').focus());
  editeur.addEventListener('submit', () => {
    editeur.elements.questions.value = JSON.stringify([...zone.children].map((bloc) => ({
      enonce: bloc.querySelector('.enonce').value,
      choix: [...bloc.querySelectorAll('.choix')].map((c) => ({ texte: c.querySelector('.choix-texte').value, juste: c.querySelector('[type=checkbox]').checked })),
      explication: bloc.querySelector('.explication').value,
      source: bloc.querySelector('.source').value,
    })));
  });
}
