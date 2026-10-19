const assert = require('node:assert/strict');
const test = require('node:test');
const { parseMarkdown, readRange, readDateToken } = require('./parse-markdown');

const frenchCv = `# Camille Martin

Développeuse full-stack — Lyon
camille.martin@example.com · +33 6 12 34 56 78
https://github.com/camille-martin

## Profil

Développeuse passionnée par les interfaces accessibles et les performances web.

## Expériences

### Développeuse front-end — ACME
Paris — Mars 2020 - Présent
- Refonte du design system (Vue 3)
- Amélioration du score Lighthouse de 68 à 96

### Développeuse full-stack — Beta Studio
Lyon — Janvier 2017 - Février 2020
- API Node.js pour 40 000 utilisateurs

## Formation

### Master Informatique — Université de Lyon
2015 - 2017

## Compétences

- Langages : TypeScript, JavaScript, SQL
- Front : Vue.js, Nuxt, Tailwind CSS

## Langues

- Français : natif
- Anglais : courant (C1)

## Certifications

- AWS Cloud Practitioner — Amazon, 2022
`;

test('analyse un CV Markdown français complet', () => {
  const { data, sections, ignored, empty } = parseMarkdown(frenchCv, { lang: 'fr' });

  assert.equal(empty, false);
  assert.deepEqual(ignored, []);
  assert.deepEqual(sections, ['Profil', 'Expériences', 'Formation', 'Compétences', 'Langues', 'Certifications']);

  assert.equal(data.basics.name, 'Camille Martin');
  assert.equal(data.basics.label, 'Développeuse full-stack');
  assert.equal(data.basics.location.city, 'Lyon');
  assert.equal(data.basics.email, 'camille.martin@example.com');
  assert.equal(data.basics.phone, '+33 6 12 34 56 78');
  assert.deepEqual(data.basics.profiles, [{ network: 'GitHub', url: 'https://github.com/camille-martin' }]);
  assert.match(data.basics.summary, /interfaces accessibles/);

  assert.equal(data.work.length, 2);
  assert.equal(data.work[0].position, 'Développeuse front-end');
  assert.equal(data.work[0].name, 'ACME');
  assert.equal(data.work[0].location, 'Paris');
  assert.equal(data.work[0].startDate, '2020-03');
  assert.equal(data.work[0].endDate, '');
  assert.deepEqual(data.work[0].highlights, [
    'Refonte du design system (Vue 3)',
    'Amélioration du score Lighthouse de 68 à 96',
  ]);
  assert.equal(data.work[1].startDate, '2017-01');
  assert.equal(data.work[1].endDate, '2020-02');

  assert.equal(data.education.length, 1);
  assert.equal(data.education[0].studyType, 'Master Informatique');
  assert.equal(data.education[0].institution, 'Université de Lyon');
  assert.equal(data.education[0].startDate, '2015');
  assert.equal(data.education[0].endDate, '2017');

  assert.deepEqual(data.skills.categories.Langages, ['TypeScript', 'JavaScript', 'SQL']);
  assert.deepEqual(data.skills.categories.Front, ['Vue.js', 'Nuxt', 'Tailwind CSS']);

  assert.deepEqual(data.languages, [
    { language: 'Français', fluency: 'natif' },
    { language: 'Anglais', fluency: 'courant (C1)' },
  ]);

  assert.deepEqual(data.certificates, [
    { name: 'AWS Cloud Practitioner', issuer: 'Amazon', date: '2022' },
  ]);
  assert.deepEqual(data.interests, []);
});

test('analyse un CV Markdown anglais avec « Present »', () => {
  const { data } = parseMarkdown(`# Alex Fictive

Example Engineer — Example City
alex@example.com

## Experience

### Example Role — Fictional GmbH
March 2022 - Present
- First bullet

## Skills

- Tools: Vue, Node
`, { lang: 'en' });

  assert.equal(data.basics.label, 'Example Engineer');
  assert.equal(data.basics.location.city, 'Example City');
  assert.equal(data.work[0].name, 'Fictional GmbH');
  assert.equal(data.work[0].startDate, '2022-03');
  assert.equal(data.work[0].endDate, '');
  assert.deepEqual(data.work[0].highlights, ['First bullet']);
  assert.deepEqual(data.skills.categories.Tools, ['Vue', 'Node']);
});

test('signale les sections non reconnues au lieu de les deviner', () => {
  const { data, ignored, sections } = parseMarkdown(`# Nom

## Projets

- Un projet non pris en charge

## Compétences

- JavaScript
`, { lang: 'fr' });

  assert.deepEqual(sections, ['Compétences']);
  assert.deepEqual(ignored, ['Projets']);
  assert.deepEqual(data.skills.categories['Compétences'], ['JavaScript']);
});

test('un texte sans contenu CV est marqué vide', () => {
  assert.equal(parseMarkdown('').empty, true);
  assert.equal(parseMarkdown('   \n\n').empty, true);
  assert.equal(parseMarkdown('# Titre seul').empty, false);
});

test('readDateToken gère les formats courants', () => {
  assert.deepEqual(readDateToken('2020-01'), { kind: 'date', value: '2020-01' });
  assert.deepEqual(readDateToken('01/2020'), { kind: 'date', value: '2020-01' });
  assert.deepEqual(readDateToken('Janvier 2020'), { kind: 'date', value: '2020-01' });
  assert.deepEqual(readDateToken('2020-1'), { kind: 'date', value: '2020-01' });
  assert.deepEqual(readDateToken('2020'), { kind: 'date', value: '2020' });
  assert.deepEqual(readDateToken('Présent'), { kind: 'present' });
  assert.equal(readDateToken('pas une date'), null);
});

test('readRange extrait la période et le texte restant', () => {
  assert.deepEqual(readRange('Mars 2020 - Présent'), { startDate: '2020-03', endDate: '', rest: '' });
  assert.deepEqual(readRange('2019-2021'), { startDate: '2019', endDate: '2021', rest: '' });
  assert.deepEqual(readRange('Paris — Mars 2020 - Présent'), { startDate: '2020-03', endDate: '', rest: 'Paris' });
  assert.deepEqual(readRange('2015 - 2017'), { startDate: '2015', endDate: '2017', rest: '' });
  assert.equal(readRange('Aucune date ici'), null);
});
