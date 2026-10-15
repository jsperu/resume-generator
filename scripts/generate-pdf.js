#!/usr/bin/env node
/**
 * JSON Resume (data/cv.json) -> HTML (templates/cv.html) -> PDF (WeasyPrint).
 * Le HTML est une seule colonne : l'ordre du DOM est l'ordre de lecture des ATS.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const cvData = JSON.parse(fs.readFileSync(path.join(root, 'data', 'cv.json'), 'utf8'));
let html = fs.readFileSync(path.join(root, 'templates', 'cv.html'), 'utf8');

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMonth(date) {
  if (!date) return '';
  const [year, month] = String(date).split('-');
  if (!month) return year;
  const index = Number.parseInt(month, 10) - 1;
  const label = MONTHS[index] || month;
  return `${label} ${year}`;
}

function formatPeriod(startDate, endDate) {
  const start = formatMonth(startDate);
  const ongoing = !endDate || /^(present|présent)$/i.test(String(endDate));
  const end = ongoing ? 'Présent' : formatMonth(endDate);
  return `${start} - ${end}`;
}

function formatLocation(location) {
  if (!location) return '';
  if (typeof location === 'string') return location;
  return [location.postalCode, location.city].filter(Boolean).join(' ');
}

function displayUrl(url) {
  return String(url ?? '').replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function replaceToken(source, token, value) {
  return source.split(token).join(value);
}

const basics = cvData.basics || {};
const phone = basics.phone || '';
if (!phone.trim()) {
  console.error('Le numéro de téléphone est absent de data/cv.json.');
  process.exit(1);
}

html = replaceToken(html, '{{name}}', escapeHtml(basics.name));
html = replaceToken(html, '{{label}}', escapeHtml(basics.label));
html = replaceToken(html, '{{tagline}}', escapeHtml(basics.tagline));
html = replaceToken(html, '{{summary}}', escapeHtml(basics.summary));
html = replaceToken(html, '{{location}}', escapeHtml(formatLocation(basics.location)));
html = replaceToken(html, '{{phone}}', escapeHtml(phone));
html = replaceToken(html, '{{email}}', escapeHtml(basics.email));
html = replaceToken(html, '{{url}}', escapeHtml(basics.url));
html = replaceToken(html, '{{url_display}}', escapeHtml(displayUrl(basics.url)));

let profilesHtml = '';
if (basics.profiles && basics.profiles.length > 0) {
  profilesHtml = basics.profiles.map(profile =>
    ` | <a href="${escapeHtml(profile.url)}">${escapeHtml(profile.network)} : ${escapeHtml(String(profile.url).replace(/^https?:\/\//, ''))}</a>`
  ).join('');
}
html = replaceToken(html, 'PROFILES_PLACEHOLDER', profilesHtml);

const expertSkills = (cvData.skills && cvData.skills.expert) || [];

let skillsHtml = '';
if (cvData.skills && cvData.skills.categories) {
  skillsHtml = `
    <section class="section">
      <h2 class="section-title">COMPÉTENCES</h2>
      <div class="skills-categories">`;

  Object.entries(cvData.skills.categories).forEach(([categoryName, skills]) => {
    skillsHtml += `
        <p class="skill-category"><span class="skill-category-title">${escapeHtml(categoryName)} :</span> ${skills.map(skill => {
      const isExpert = expertSkills.includes(skill);
      return `<span class="skill-tag${isExpert ? ' expert' : ''}">${escapeHtml(skill)}</span>`;
    }).join(', ')}</p>`;
  });

  skillsHtml += `
      </div>
    </section>`;
}
html = replaceToken(html, 'SKILLS_PLACEHOLDER', skillsHtml);

let experienceHtml = '';
if (cvData.work && cvData.work.length > 0) {
  const jobs = cvData.work.map(job => {
    let jobHtml = `
      <article class="experience-item">
        <h3 class="job-title">${escapeHtml(job.position)}</h3>
        <p class="job-meta"><span class="company">${escapeHtml(job.name)}</span> | <span class="location">${escapeHtml(job.location)}</span> | <span class="job-period">${formatPeriod(job.startDate, job.endDate)}</span></p>`;

    if (job.summary) {
      jobHtml += `\n        <p class="job-summary">${escapeHtml(job.summary)}</p>`;
    }

    if (job.highlights && job.highlights.length > 0) {
      jobHtml += `\n        <ul class="highlights">`;
      job.highlights.forEach(item => {
        jobHtml += `\n          <li>${escapeHtml(item)}</li>`;
      });
      jobHtml += `\n        </ul>`;
    }

    jobHtml += `\n      </article>`;
    return jobHtml;
  }).join('\n');

  experienceHtml = `
    <section class="section">
      <h2 class="section-title">EXPÉRIENCE PROFESSIONNELLE</h2>
      ${jobs}
    </section>`;
}
html = replaceToken(html, 'EXPERIENCE_PLACEHOLDER', experienceHtml);

let educationHtml = '';
if (cvData.education && cvData.education.length > 0) {
  const items = cvData.education.map(edu => {
    const degree = [edu.studyType, edu.area].filter(Boolean).join(' - ');
    let block = `
      <article class="education-item">
        <h3 class="degree">${escapeHtml(degree)}</h3>
        <p class="institution">${escapeHtml(edu.institution)}</p>
        <p class="edu-period">${formatPeriod(edu.startDate, edu.endDate)}</p>`;

    if (edu.courses && edu.courses.length > 0) {
      block += `\n        <ul class="courses">`;
      edu.courses.forEach(course => {
        block += `\n          <li>${escapeHtml(course)}</li>`;
      });
      block += `\n        </ul>`;
    }

    block += `\n      </article>`;
    return block;
  }).join('\n');

  educationHtml = `
    <section class="section">
      <h2 class="section-title">FORMATION</h2>
      ${items}
    </section>`;
}
html = replaceToken(html, 'EDUCATION_PLACEHOLDER', educationHtml);

let certificatesHtml = '';
if (cvData.certificates && cvData.certificates.length > 0) {
  const certsContent = cvData.certificates.map(cert => `
      <div class="cert-item">
        <p class="cert-name">${escapeHtml(cert.name)} | <span class="cert-issuer">${escapeHtml(cert.issuer)}</span> | <span class="cert-date">${escapeHtml(cert.date)}</span></p>
      </div>`).join('\n');

  certificatesHtml = `
    <section class="section">
      <h2 class="section-title">CERTIFICATIONS</h2>
      ${certsContent}
    </section>`;
}
html = replaceToken(html, 'CERTIFICATES_PLACEHOLDER', certificatesHtml);

let languagesHtml = '';
if (cvData.languages && cvData.languages.length > 0) {
  const langsContent = cvData.languages.map(lang => `
      <p class="language-item"><span class="language-name">${escapeHtml(lang.language)}</span> : <span class="language-level">${escapeHtml(lang.fluency)}</span></p>`).join('\n');

  languagesHtml = `
    <section class="section">
      <h2 class="section-title">LANGUES</h2>
      ${langsContent}
    </section>`;
}
html = replaceToken(html, 'LANGUAGES_PLACEHOLDER', languagesHtml);

let interestsHtml = '';
if (cvData.interests && cvData.interests.length > 0) {
  const items = cvData.interests.map(interest => `
      <div class="interest-item">
        <h3 class="interest-name">${escapeHtml(interest.name)}</h3>
        <p class="interest-keywords">${(interest.keywords || []).map(keyword => escapeHtml(keyword)).join(' • ')}</p>
      </div>`).join('\n');

  interestsHtml = `
    <section class="section">
      <h2 class="section-title">CENTRES D'INTÉRÊT</h2>
      ${items}
    </section>`;
}
html = replaceToken(html, 'INTERESTS_PLACEHOLDER', interestsHtml);

const outputDir = path.join(root, 'output');
fs.mkdirSync(outputDir, { recursive: true });
const htmlPath = path.join(outputDir, 'cv.html');
const pdfPath = path.join(outputDir, 'cv.pdf');
fs.writeFileSync(htmlPath, html);

function runWeasyPrint() {
  const attempts = [
    { cmd: 'weasyprint', args: [htmlPath, pdfPath] },
    { cmd: 'python3', args: ['-m', 'weasyprint', htmlPath, pdfPath] },
  ];

  for (const attempt of attempts) {
    const result = spawnSync(attempt.cmd, attempt.args, { encoding: 'utf8' });
    if (result.error && result.error.code === 'ENOENT') continue;
    if (result.status === 0) return;
    const detail = [result.stdout, result.stderr].filter(Boolean).join('\n');
    console.error(detail || `${attempt.cmd} a échoué (code ${result.status}).`);
    process.exit(result.status || 1);
  }

  console.error('weasyprint est introuvable. Installez WeasyPrint puis relancez npm run build:simple.');
  process.exit(1);
}

runWeasyPrint();
console.log(`PDF écrit : ${pdfPath}`);
