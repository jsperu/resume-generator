const fs = require('fs');
const os = require('os');
const path = require('path');
const { validate } = require('../src/validate');
const { render } = require('../src/render');
const { toMarkdown } = require('../src/markdown');
const { runWeasyPrint } = require('../src/weasyprint');
const { safeTheme } = require('../src/themes');

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asString(value) {
  return typeof value === 'string' ? value : '';
}

function asStringList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string');
}

function safeLang(lang) {
  return lang === 'en' ? 'en' : 'fr';
}

function safeAccent(accent) {
  return typeof accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : undefined;
}

/**
 * Complète un brouillon pour que render() ne jette pas, sans modifier l'objet reçu.
 * Les champs ajoutés ne sont pas enregistrés : seul l'aperçu les voit.
 */
function withDefaults(input) {
  const data = isObject(input) ? input : {};
  const basics = isObject(data.basics) ? data.basics : {};
  const location = isObject(basics.location) ? basics.location : {};
  const skills = isObject(data.skills) ? data.skills : {};
  const rawCategories = isObject(skills.categories) ? skills.categories : {};
  const categories = {};

  Object.entries(rawCategories).forEach(([name, items]) => {
    categories[name] = asStringList(items);
  });

  const profiles = Array.isArray(basics.profiles)
    ? basics.profiles.filter(isObject).map((profile) => ({
      ...profile,
      network: asString(profile.network),
      url: asString(profile.url),
    }))
    : [];

  const work = Array.isArray(data.work)
    ? data.work.filter(isObject).map((job) => ({
      ...job,
      position: asString(job.position),
      name: asString(job.name),
      location: asString(job.location),
      startDate: asString(job.startDate),
      endDate: asString(job.endDate),
      summary: asString(job.summary),
      highlights: asStringList(job.highlights),
    }))
    : [];

  const education = Array.isArray(data.education)
    ? data.education.filter(isObject).map((item) => ({
      ...item,
      institution: asString(item.institution),
      studyType: asString(item.studyType),
      area: asString(item.area),
      startDate: asString(item.startDate),
      endDate: asString(item.endDate),
      courses: asStringList(item.courses),
    }))
    : [];

  const certificates = Array.isArray(data.certificates)
    ? data.certificates.filter(isObject).map((item) => ({
      ...item,
      name: asString(item.name),
      issuer: asString(item.issuer),
      date: asString(item.date),
    }))
    : [];

  const languages = Array.isArray(data.languages)
    ? data.languages.filter(isObject).map((item) => ({
      ...item,
      language: asString(item.language),
      fluency: asString(item.fluency),
    }))
    : [];

  const interests = Array.isArray(data.interests)
    ? data.interests.filter(isObject).map((item) => ({
      ...item,
      name: asString(item.name),
      keywords: asStringList(item.keywords),
    }))
    : [];

  return {
    basics: {
      name: asString(basics.name) || ' ',
      label: asString(basics.label),
      tagline: asString(basics.tagline),
      summary: asString(basics.summary),
      email: asString(basics.email),
      phone: asString(basics.phone),
      url: asString(basics.url),
      location: {
        postalCode: asString(location.postalCode),
        city: asString(location.city),
        region: asString(location.region),
        countryCode: asString(location.countryCode),
      },
      profiles,
    },
    skills: {
      expert: asStringList(skills.expert),
      categories,
    },
    work,
    education,
    certificates,
    languages,
    interests,
  };
}

function decoratePreview(html) {
  const extra = '<style>body{padding:1.4cm 1.6cm;background:#fff}@media print{body{padding:0!important}}</style>';
  return html.replace('</head>', `${extra}</head>`);
}

function buildPreview(data, lang, accent, theme) {
  const errors = validate(data);
  const html = decoratePreview(render(withDefaults(data), safeLang(lang), {
    accent: safeAccent(accent),
    theme: safeTheme(theme),
    inlineCss: true,
  }));
  return { html, errors };
}

function requireValid(data) {
  const errors = validate(data);
  if (errors.length) {
    const error = new Error('JSON invalide');
    error.errors = errors;
    throw error;
  }
}

function buildHtml(data, lang, accent, theme) {
  requireValid(data);
  return render(data, safeLang(lang), {
    accent: safeAccent(accent),
    theme: safeTheme(theme),
    inlineCss: true,
  });
}

function buildMarkdown(data, lang) {
  requireValid(data);
  return toMarkdown(data, safeLang(lang));
}

function buildPdf(data, lang, accent, theme) {
  requireValid(data);

  const html = render(data, safeLang(lang), { accent: safeAccent(accent), theme: safeTheme(theme) });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-'));
  const htmlPath = path.join(dir, 'cv.html');
  const pdfPath = path.join(dir, 'cv.pdf');
  fs.writeFileSync(htmlPath, html);
  try {
    runWeasyPrint(htmlPath, pdfPath);
    return fs.readFileSync(pdfPath);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = {
  withDefaults,
  safeAccent,
  safeLang,
  buildPreview,
  buildHtml,
  buildMarkdown,
  buildPdf,
};
