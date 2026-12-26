import { brut, html } from './html.js';

// Dessins repris de la maquette validée. Tracés dans un carré de 48.
const TRACES = {
  accueil: '<path d="M6 23 24 8l18 15M11 20v20h26V20M20 40V29h8v11"></path>',
  themes: '<path d="M5 12h14l4 5h20v22H5z"></path><path d="M5 23h38"></path>',
  quiz: '<path d="M6 8h36v26H24l-9 8v-8H6z"></path><path d="M19 17a5 5 0 1 1 7 4.5c-1.5.7-2 1.5-2 2.5M24 28.5v.1"></path>',
  ecrire: '<rect x="5" y="10" width="38" height="28" rx="4"></rect><path d="m7 13 17 14 17-14"></path>',
  preche: '<rect x="17" y="5" width="14" height="24" rx="7"></rect><path d="M10 23a14 14 0 0 0 28 0M24 37v7M16 44h16"></path>',
  recitation: '<path d="M7 30v-5a17 17 0 0 1 34 0v5"></path><rect x="5" y="28" width="9" height="14" rx="4"></rect><rect x="34" y="28" width="9" height="14" rx="4"></rect>',
  tarawih: '<path d="M39 29A17 17 0 1 1 20 8a14 14 0 0 0 19 21z"></path><path d="M35 7v9M30.5 11.5h9"></path>',
  explication: '<path d="M24 13c-5-4-11-5-19-5v29c8 0 14 1 19 5 5-4 11-5 19-5V8c-8 0-14 1-19 5zM24 13v29"></path>',
  chercher: '<circle cx="21" cy="21" r="13"></circle><path d="m31 31 11 11"></path>',
  compte: '<circle cx="24" cy="16" r="8"></circle><path d="M8 42c1-9 7-14 16-14s15 5 16 14"></path>',
  lecture: '<path d="M11 5h18l9 9v29H11z"></path><path d="M28 5v11h10M18 25h13M18 33h13"></path>',
  ecouter: '<path d="M14 8l24 16-24 16z" fill="currentColor"></path>',
  lire: '<path d="M24 13c-5-4-11-5-19-5v29c8 0 14 1 19 5 5-4 11-5 19-5V8c-8 0-14 1-19 5zM24 13v29"></path>',
  retour: '<path d="M28 10 14 24l14 14"></path>',
  suivant: '<path d="m20 10 14 14-14 14"></path>',
  plus: '<path d="M24 9v30M9 24h30"></path>',
  dossier: '<path d="M5 12h14l4 5h20v22H5z"></path><path d="M24 23v10M19 28h10"></path>',
  valider: '<path d="m9 25 10 10 20-22"></path>',
  equipe: '<circle cx="17" cy="16" r="7"></circle><path d="M4 40c1-8 5-12 13-12s12 4 13 12M31 10a7 7 0 0 1 0 13M35 29c5 1 8 5 9 11"></path>',
};

export const icone = (nom, taille = 30) => html`<svg class="icone" aria-hidden="true" width="${taille}" height="${taille}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${brut(TRACES[nom])}</svg>`;

export const ARCHES = brut(`<svg role="img" aria-label="Trois arches ouvertes sur un lever de soleil" viewBox="0 0 640 460" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b8ba1"></stop><stop offset="0.75" stop-color="#fbd3a4"></stop></linearGradient></defs><rect width="640" height="460" fill="url(#ciel)"></rect><circle cx="345" cy="262" r="46" fill="#fff1d6"></circle><path d="M0 300c80-50 150-40 220-10s150-30 230-20 130 0 190-30v220H0z" fill="#8bb4b5"></path><path d="M0 345c100-50 190-10 290 0s210-60 350-20v135H0z" fill="#ee9a5b"></path><path d="M290 345c100 10 210-60 350-20v135H380c40-50-20-90-90-115z" fill="#cf6538"></path><path d="M0 410c140-40 260 0 380 0s180-20 260-10v60H0z" fill="#a83f26"></path><path fill-rule="evenodd" fill="#123f5a" d="M0 0H640V460H0ZM35 470V215C35 135 90 100 120 62 150 100 205 135 205 215V470ZM235 470V215C235 135 290 100 320 62 350 100 405 135 405 215V470ZM435 470V215C435 135 490 100 520 62 550 100 605 135 605 215V470Z"></path><path fill="none" stroke="#f7b267" stroke-width="7" d="M35 470V215C35 135 90 100 120 62 150 100 205 135 205 215V470ZM235 470V215C235 135 290 100 320 62 350 100 405 135 405 215V470ZM435 470V215C435 135 490 100 520 62 550 100 605 135 605 215V470Z"></path><g><path d="M320 66V150" stroke="#f7b267" stroke-width="3"></path><path d="M306 164l14-16 14 16z" fill="#f7b267"></path><path d="M302 164h36l-6 42h-24z" fill="#ffe3b0"></path><path d="M322 164h16l-6 42h-10z" fill="#f7b267"></path><path d="M306 206h28l-6 8h-16z" fill="#f7b267"></path></g></svg>`);

const ILLUSTRATIONS = {
  ville: ['#8cc3cf', '<path d="M0 190V96h34V60l22-26 22 26v36h40V74h70v22h30V44l16-20 16 20v52h50v94z" fill="#f7b267"></path><path d="M78 96h40V74h12v116H78zM250 96h50v94h-50z" fill="#d97b45"></path><path d="M20 190v-42a12 14 0 0 1 24 0v42zM140 190v-50a14 16 0 0 1 28 0v50zM205 190v-42a11 13 0 0 1 22 0v42z" fill="#123f5a"></path>'],
  desert: ['#5fa3b3', '<circle cx="222" cy="58" r="30" fill="#ffe3b0"></circle><path d="M0 130C60 60 110 80 160 120s90 20 140-20v90H0z" fill="#e58a4e"></path><path d="M0 160c70-40 130-10 180 0s80-10 120-20v50H0z" fill="#b5472b"></path><path d="M120 190c20-20 60-26 50-44s-34-10-26-30" fill="none" stroke="#ffe3b0" stroke-width="7" stroke-linecap="round"></path>'],
  livre: ['#2f7f95', '<path d="M150 70c-30-24-70-28-110-26v96c40-2 80 4 110 26 30-22 70-28 110-26V44c-40-2-80 2-110 26z" fill="#fff"></path><path d="M150 70c30-24 70-28 110-26v96c-40-2-80 4-110 26z" fill="#dcecef"></path><path d="M62 70c24 0 46 4 66 14M62 92c24 0 46 4 66 14M172 84c20-10 42-14 66-14M172 106c20-10 42-14 66-14" fill="none" stroke="#2f7f95" stroke-width="6" stroke-linecap="round"></path><path d="M150 166 60 190h180z" fill="#f7b267"></path>'],
  arches: ['#fbd3a4', '<circle cx="150" cy="92" r="26" fill="#fff1d6"/><path d="M0 150c60-30 100-10 150-6s100-20 150-4v50H0z" fill="#cf6538"/><path fill-rule="evenodd" fill="#123f5a" d="M0 0h300v190H0zM22 190V96c0-34 26-46 34-64 8 18 34 30 34 64v94zM116 190V96c0-34 26-46 34-64 8 18 34 30 34 64v94zM210 190V96c0-34 26-46 34-64 8 18 34 30 34 64v94z"/>'],
  nuit: ['#123f5a', '<path d="M176 92a44 44 0 1 1-46-62 36 36 0 0 0 46 62z" fill="#ffe3b0"/><path d="M206 34v18M197 43h18M242 78v14M235 85h14M62 52v14M55 59h14" stroke="#f7b267" stroke-width="5" stroke-linecap="round"/><path d="M0 150c60-26 110-10 160-2s90-16 140-6v48H0z" fill="#2f7f95"/><path d="M0 170c80-20 200-10 300-6v26H0z" fill="#d97b45"/>'],
  jardin: ['#c3e2e8', '<circle cx="236" cy="48" r="26" fill="#f7b267"/><path d="M0 140c70-24 200-24 300 0v50H0z" fill="#2f7f95"/><path d="M96 160V84M200 164v-62" stroke="#7a3a22" stroke-width="10" stroke-linecap="round"/><circle cx="96" cy="70" r="36" fill="#1c6b82"/><circle cx="200" cy="92" r="27" fill="#1c6b82"/><path d="M0 172c50-10 90 10 150 2s100-8 150 2v14H0z" fill="#e58a4e"/>'],
};

export const NOMS_ILLUSTRATIONS = {
  ville: 'Une ville', desert: 'Le désert', livre: 'Un livre', arches: 'Des arches', nuit: 'La nuit', jardin: 'Un jardin',
};

export function illustration(nom) {
  const [fond, dessin] = ILLUSTRATIONS[nom] ?? ILLUSTRATIONS.arches;
  return html`<svg class="illustration" aria-hidden="true" viewBox="0 0 300 190" preserveAspectRatio="xMidYMax slice"><rect width="300" height="190" fill="${fond}"></rect>${brut(dessin)}</svg>`;
}
