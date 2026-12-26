import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REFERENCES_PAR_DEFAUT, lireReferences, verset, versetDuJour } from '../src/coran.js';
import { identifiantDrive } from '../src/drive.js';
import { html } from '../src/html.js';
import { duree, normaliser, slug } from '../src/outils.js';

test('html échappe les valeurs mais pas les gabarits imbriqués', () => {
  assert.equal(String(html`<p title="${'"'}">${'<b>'}${html`<i>${'&'}</i>`}${false}${null}${0}</p>`), '<p title="&quot;">&lt;b&gt;<i>&amp;</i>0</p>');
});

test('la recherche ignore les accents et les apostrophes', () => {
  assert.equal(normaliser('  L’Épreuve,  Cœur '), 'l epreuve, coeur');
  assert.equal(slug('Histoire de l’islam'), 'histoire-de-l-islam');
});

test('les durées se lisent facilement', () => {
  assert.deepEqual([45, 120, 3600, 3900].map(duree), ['45 secondes', '2 minutes', '1 h', '1 h 05']);
});

test('le verset change à minuit heure de Paris et parcourt toute la liste', () => {
  const v = (d) => versetDuJour(REFERENCES_PAR_DEFAUT, new Date(d)).reference;
  assert.equal(v('2027-01-10T23:30:00Z'), v('2027-01-11T12:00:00Z'));
  assert.notEqual(v('2027-01-10T22:30:00Z'), v('2027-01-10T23:30:00Z'));
  const vus = new Set(REFERENCES_PAR_DEFAUT.map((_, i) => v(Date.UTC(2027, 0, 1 + i, 12))));
  assert.equal(vus.size, REFERENCES_PAR_DEFAUT.length);
});

test('le verset 51:55 a le bon texte et le bon lien', () => {
  const v = verset('51:55');
  // L’ordre des voyelles combinées varie d’un clavier à l’autre : on compare la forme normalisée.
  assert.equal(v.arabe.normalize('NFC'), 'وَذَكِّرۡ فَإِنَّ ٱلذِّكۡرَىٰ تَنفَعُ ٱلۡمُؤۡمِنِينَ'.normalize('NFC'));
  assert.match(v.francais, /^Et rappelle/);
  assert.equal(v.tafsir, 'https://quranenc.com/fr/browse/french_mokhtasar/51/55');
});

test('les références impossibles sont signalées', () => {
  assert.deepEqual(lireReferences('1:1, 1:8 115:1\n1:1 abc 0:1'), { valides: ['1:1'], erreurs: ['1:8', '115:1', 'abc', '0:1'] });
});

test('les liens Google Drive sont reconnus, les autres refusés', () => {
  assert.equal(identifiantDrive('https://drive.google.com/file/d/1AbC_d-efgHIJ/view?usp=sharing'), '1AbC_d-efgHIJ');
  assert.equal(identifiantDrive('https://drive.google.com/drive/folders/1AbC_d-efgHIJ'), '1AbC_d-efgHIJ');
  assert.equal(identifiantDrive('https://drive.google.com/open?id=1AbC_d-efgHIJ'), '1AbC_d-efgHIJ');
  assert.equal(identifiantDrive('https://docs.google.com/document/d/1AbC_d-efgHIJ/edit'), '1AbC_d-efgHIJ');
  for (const lien of ['https://exemple.fr/d/1AbC_d-efgHIJ', 'drive', 'https://drive.google.com/drive/my-drive']) assert.equal(identifiantDrive(lien), null);
});
