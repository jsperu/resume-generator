const assert = require('node:assert/strict');
const test = require('node:test');
const { normalizeResume, normalizeDate, convertSkillsArray } = require('./normalize');
const { validate } = require('./validate');

const jsonResume = {
  $schema: 'https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json',
  basics: {
    name: 'Jean Peru',
    label: 'Lead Front-End',
    email: 'jean@example.com',
    phone: '06 00 00 00 00',
    url: 'https://example.com',
    summary: 'Profil.',
    location: { city: 'Lille', region: 'Hauts-de-France', countryCode: 'FR' },
    profiles: [{ network: 'GitHub', username: 'jean', url: 'https://github.com/jean' }],
  },
  skills: [
    { name: 'Front-End', level: 'Expert', keywords: ['Vue.js 3', 'TypeScript'] },
    { name: 'Back-End', level: 'Intermédiaire', keywords: ['Java'] },
    { name: 'Gestion', level: '' },
  ],
  work: [
    {
      name: 'Decathlon',
      position: 'Développeur',
      location: 'Lille',
      startDate: '01/2017',
      endDate: '2020-4',
      summary: 'Mission.',
      highlights: ['A', 'B'],
    },
  ],
  education: [
    { institution: 'Université', studyType: 'Master', area: 'Info', startDate: '2014', endDate: '' },
  ],
  certificates: [{ name: 'Opquast', issuer: 'Opquast', date: 2020 }],
  languages: [{ language: 'Français', fluency: 'Maternelle' }],
  interests: [{ name: 'Musique', keywords: ['Batterie'] }],
  projects: [{ name: 'Side project' }],
  awards: [{ title: 'Prix' }],
};

test('un JSON Resume complet est accepté sans erreur bloquante', () => {
  const result = normalizeResume(jsonResume, { lang: 'fr' });
  assert.deepEqual(result.errors, []);
  assert.equal(result.source, 'json-resume');
  assert.equal(validate(result.data).length, 0);
});

test('le tableau skills devient des catégories et marque les compétences Expert', () => {
  const result = normalizeResume(jsonResume, { lang: 'fr' });
  assert.deepEqual(Object.keys(result.data.skills.categories), ['Front-End', 'Back-End', 'Compétences']);
  assert.deepEqual(result.data.skills.categories['Front-End'], ['Vue.js 3', 'TypeScript']);
  assert.deepEqual(result.data.skills.expert, ['Vue.js 3', 'TypeScript']);
  assert.deepEqual(result.data.skills.categories['Back-End'], ['Java']);
  assert.deepEqual(result.data.skills.categories['Compétences'], ['Gestion']);
  assert.ok(result.repairs.some((repair) => repair.code === 'skills-array' && repair.count === 3));
});

test('sans keywords, les compétences sont regroupées par niveau', () => {
  const converted = convertSkillsArray([
    { name: 'JavaScript', level: 'Expert' },
    { name: 'Python', level: 'Intermédiaire' },
    { name: 'Design' },
  ], 'fr');
  assert.deepEqual(Object.keys(converted.skills.categories), ['Expert', 'Intermédiaire', 'Compétences']);
  assert.deepEqual(converted.skills.expert, ['JavaScript']);
});

test('les catégories vides basculent sur le libellé de la langue du CV', () => {
  assert.ok(convertSkillsArray([{ name: 'Docker', level: '' }], 'en').skills.categories.Skills);
});

test('l’accroche absente est déduite de la localisation, sinon signalée', () => {
  const derived = normalizeResume({ basics: { name: 'A', location: { city: 'Lille', region: 'HdF' } } });
  assert.equal(derived.data.basics.tagline, 'Lille · HdF');
  assert.ok(derived.repairs.some((repair) => repair.code === 'tagline-derived'));

  const missing = normalizeResume({ basics: { name: 'A' } });
  assert.equal(missing.data.basics.tagline, '');
  assert.ok(missing.repairs.some((repair) => repair.code === 'tagline-missing'));
});

test('les dates JSON Resume sont ramenées au format local', () => {
  assert.equal(normalizeDate('01/2017').value, '2017-01');
  assert.equal(normalizeDate('2020-4').value, '2020-04');
  assert.equal(normalizeDate('janvier 2020').value, '2020-01');
  assert.equal(normalizeDate('Jan 2020').value, '2020-01');
  assert.equal(normalizeDate('2020').value, '2020');
  assert.equal(normalizeDate('vers 2020').value, 'vers 2020');

  const result = normalizeResume(jsonResume);
  assert.equal(result.data.work[0].startDate, '2017-01');
  assert.equal(result.data.work[0].endDate, '2020-04');
  assert.ok(result.repairs.some((repair) => repair.code === 'date-normalized' && repair.count === 2));
});

test('les alias JSON Resume et les chaînes sont tolérés', () => {
  const result = normalizeResume({
    basics: { name: 'A', location: 'Lille' },
    work: [{ company: 'ACME', role: 'Dev', start: '2020-01', highlights: 'pas un tableau' }],
    languages: [{ language: 'Anglais', level: 'B2' }],
    certificates: [{ name: 'Cert', issuer: 'X', date: 2019 }],
  });
  assert.equal(result.data.basics.location.city, 'Lille');
  assert.equal(result.data.work[0].name, 'ACME');
  assert.equal(result.data.work[0].position, 'Dev');
  assert.deepEqual(result.data.work[0].highlights, []);
  assert.equal(result.data.languages[0].fluency, 'B2');
  assert.equal(result.data.certificates[0].date, '2019');
  assert.ok(result.repairs.some((repair) => repair.code === 'work-company'));
  assert.ok(result.repairs.some((repair) => repair.code === 'location-string'));
});

test('les blocs non rendus sont signalés puis écartés', () => {
  const result = normalizeResume(jsonResume);
  const ignored = result.repairs.find((repair) => repair.code === 'ignored-sections');
  assert.deepEqual(ignored.items, ['projects', 'awards']);
  assert.equal('projects' in result.data, false);
});

test('un fichier local n’est pas signalé comme JSON Resume', () => {
  const result = normalizeResume({
    basics: { name: 'A', tagline: 'T' },
    skills: { expert: [], categories: { Outils: ['Git'] } },
    work: [{ position: 'Dev', name: 'ACME', location: 'Paris', startDate: '2020-01', endDate: '' }],
  });
  assert.equal(result.source, 'local');
  assert.equal(result.repairs.length, 0);
  assert.equal(validate(result.data).length, 0);
});

test('un fichier inexploitable est refusé avec un code', () => {
  assert.deepEqual(normalizeResume(null).errors, [{ code: 'root' }]);
  assert.deepEqual(normalizeResume({ foo: 1 }).errors, [{ code: 'not-resume' }]);
});

test('un nom absent est signalé sans bloquer l’import', () => {
  const result = normalizeResume({ basics: { label: 'Dev' }, work: [] });
  assert.deepEqual(result.errors, []);
  assert.ok(result.repairs.some((repair) => repair.code === 'name-missing'));
});
