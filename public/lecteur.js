// Lecteur audio à gros boutons. Sans JavaScript, le lecteur du navigateur reste affiché.
const horloge = (s) => {
  const secondes = Math.floor(s) || 0;
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(secondes % 60).padStart(2, '0')}`;
};

for (const bloc of document.querySelectorAll('[data-lecteur]')) {
  const audio = bloc.querySelector('audio');
  const cle = `audio-${bloc.dataset.lecteur}`;
  audio.controls = false;
  bloc.classList.add('pret');
  bloc.insertAdjacentHTML('beforeend', `
    <button type="button" class="jouer" data-jouer><svg aria-hidden="true" viewBox="0 0 26 26" width="44" height="44" fill="currentColor"><path></path></svg><span></span></button>
    <div class="avance"><input type="range" min="0" max="1" step="1" value="0" aria-label="Position dans l’audio"><p><span data-temps>0:00</span><span data-total></span></p></div>
    <div class="sauts"><button type="button" class="bouton contour" data-saut="-15">Reculer de 15 secondes</button><button type="button" class="bouton contour" data-saut="15">Avancer de 15 secondes</button></div>
    <p class="etat-audio" role="status"></p>`);
  const jouer = bloc.querySelector('[data-jouer]');
  const barre = bloc.querySelector('input');
  const etat = bloc.querySelector('.etat-audio');

  const afficher = () => {
    jouer.querySelector('path').setAttribute('d', audio.paused ? 'M6 2l17 11L6 24z' : 'M5 3h6v20H5zM15 3h6v20h-6z');
    jouer.querySelector('span').textContent = audio.paused ? 'Écouter' : 'Pause';
  };
  const avancer = () => {
    barre.value = audio.currentTime;
    barre.setAttribute('aria-valuetext', horloge(audio.currentTime));
    bloc.querySelector('[data-temps]').textContent = horloge(audio.currentTime);
  };
  const garder = () => {
    const finie = audio.duration && audio.currentTime > audio.duration - 10;
    memoire.ecrire(cle, finie ? 0 : Math.floor(audio.currentTime));
  };

  const preparer = () => {
    if (!Number.isFinite(audio.duration)) return;
    barre.max = Math.floor(audio.duration);
    bloc.querySelector('[data-total]').textContent = horloge(audio.duration);
    const reprise = Number(memoire.lire(cle));
    if (reprise > 5 && reprise < audio.duration) {
      audio.currentTime = reprise;
      etat.textContent = `On reprend là où vous étiez, à ${horloge(reprise)}.`;
    }
  };
  audio.addEventListener('loadedmetadata', preparer);
  if (audio.readyState >= 1) preparer();

  let garde = 0;
  audio.addEventListener('timeupdate', () => {
    avancer();
    if (Math.abs(audio.currentTime - garde) > 5) { garde = audio.currentTime; garder(); }
  });
  audio.addEventListener('play', () => { afficher(); etat.textContent = ''; });
  audio.addEventListener('pause', () => { afficher(); garder(); });
  audio.addEventListener('error', () => { etat.textContent = 'L’audio ne répond pas. Vérifiez votre connexion et rechargez la page.'; });
  jouer.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => { etat.textContent = 'L’audio ne démarre pas. Réessayez dans un instant.'; });
    else audio.pause();
  });
  barre.addEventListener('input', () => { audio.currentTime = Number(barre.value); avancer(); });
  for (const bouton of bloc.querySelectorAll('[data-saut]')) {
    bouton.addEventListener('click', () => { audio.currentTime = Math.max(0, audio.currentTime + Number(bouton.dataset.saut)); });
  }
  afficher();
}
