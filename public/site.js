// Chargé avant l'affichage pour appliquer la taille du texte sans sursaut.
const memoire = {
  lire(cle) { try { return localStorage.getItem(cle); } catch { return null; } },
  ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch { /* navigation privée */ } },
};

const appliquerTaille = (grand) => document.documentElement.classList.toggle('grand', grand);
appliquerTaille(memoire.lire('taille') === 'grand');

document.addEventListener('DOMContentLoaded', () => {
  const bouton = document.querySelector('[data-taille]');
  const nommer = () => {
    bouton.textContent = document.documentElement.classList.contains('grand') ? 'Texte normal' : 'Agrandir le texte';
  };
  nommer();
  bouton.hidden = false;
  bouton.addEventListener('click', () => {
    const grand = !document.documentElement.classList.contains('grand');
    appliquerTaille(grand);
    memoire.ecrire('taille', grand ? 'grand' : 'normal');
    nommer();
  });

  for (const caseMontrer of document.querySelectorAll('[data-montrer]')) {
    const champ = document.getElementById(caseMontrer.dataset.montrer);
    caseMontrer.addEventListener('change', () => { champ.type = caseMontrer.checked ? 'text' : 'password'; });
  }
});
