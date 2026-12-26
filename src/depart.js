// Contenu créé au tout premier démarrage. Le quiz reste en brouillon : un admin doit le relire.
export const THEMES_DE_DEPART = [
  { titre: 'Histoire de l’islam', description: 'Audios, textes et quiz sur le monde islamique', illustration: 'ville' },
  { titre: 'Les prophètes', description: 'Leurs récits, à lire et à écouter', illustration: 'desert' },
  { titre: 'Le Coran', description: 'Récitations, explications et quiz', illustration: 'livre' },
];

const question = (enonce, juste, faux, explication, source) => ({
  enonce,
  choix: [faux[0], juste, ...faux.slice(1)].map((texte) => ({ texte, juste: texte === juste })),
  explication,
  source,
});

export const QUIZ_DE_DEPART = {
  titre: 'Le Coran, premiers repères',
  description: 'Cinq questions pour commencer',
  theme: 'Le Coran',
  questions: [
    question('Combien de sourates y a-t-il dans le Coran ?', '114', ['99', '144'],
      'Le Coran compte 114 sourates.', 'Le Coran, de la sourate 1 (Al-Fatihah) à la sourate 114 (An-Nas)'),
    question('Quelle est la première sourate du Coran ?', 'Al-Fatihah', ['Al-Baqarah', 'Al-Ikhlas'],
      'Al-Fatihah, « L’ouverture », ouvre le Coran. Elle compte 7 versets.', 'Le Coran, sourate 1'),
    question('Quelle est la plus longue sourate du Coran ?', 'Al-Baqarah', ['Yasin', 'Al-Kahf'],
      'Al-Baqarah, « La vache », compte 286 versets.', 'Le Coran, sourate 2'),
    question('Selon le Coran, la nuit d’Al-Qadr est meilleure que…', 'mille mois', ['cent nuits', 'dix ans'],
      '« La nuit d’Al-Qadr est meilleure que mille mois. »', 'Le Coran, sourate 97, verset 3, traduction de Muhammad Hamidullah'),
    question('Dans quelle sourate est raconté le récit du prophète Joseph (Yusuf) ?', 'La sourate 12, Yusuf',
      ['La sourate 19, Maryam', 'La sourate 71, Nuh'],
      'La sourate 12 porte son nom et raconte son histoire du début à la fin.', 'Le Coran, sourate 12'),
  ],
};
