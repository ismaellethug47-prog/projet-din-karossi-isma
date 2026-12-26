// Affiche une question à la fois. Sans JavaScript, toutes les questions restent sur la page.
const quiz = document.querySelector('[data-quiz]');
const questions = [...quiz.querySelectorAll('fieldset')];
const fin = quiz.querySelector('[data-fin]');

if (questions.length) {
  const barre = document.createElement('progress');
  barre.max = questions.length;
  barre.setAttribute('aria-label', 'Avancement du quiz');
  quiz.prepend(barre);

  const navigation = document.createElement('div');
  navigation.className = 'actions ligne';
  navigation.innerHTML = '<button type="button" class="bouton contour">Question précédente</button><button type="button" class="bouton rouge">Question suivante</button>';
  const [precedent, suivant] = navigation.children;
  fin.before(navigation);
  navigation.append(fin);

  let courante = 0;
  const aRepondu = () => questions[courante].querySelector('input:checked') !== null;
  const actualiser = () => { suivant.disabled = !aRepondu(); fin.disabled = !aRepondu(); };
  const montrer = (n, deplacer = true) => {
    courante = n;
    questions.forEach((q, i) => { q.hidden = i !== n; });
    precedent.hidden = n === 0;
    suivant.hidden = n === questions.length - 1;
    fin.hidden = n !== questions.length - 1;
    barre.value = n + 1;
    actualiser();
    if (!deplacer) return;
    const legende = questions[n].querySelector('legend');
    legende.tabIndex = -1;
    legende.focus();
  };
  precedent.addEventListener('click', () => montrer(courante - 1));
  suivant.addEventListener('click', () => montrer(courante + 1));
  quiz.addEventListener('change', actualiser);
  // La touche Entrée passe à la question suivante au lieu d'envoyer un quiz incomplet.
  quiz.addEventListener('submit', (e) => {
    if (courante < questions.length - 1) { e.preventDefault(); if (aRepondu()) montrer(courante + 1); }
  });
  montrer(0, false);
}
