const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const root = path.join(__dirname, '..');

function loadI18n(lang) {
  const file = path.join(root, 'i18n', `${lang}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Langue inconnue : ${lang}. Utilisez fr ou en.`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, (m) => map[m]);
}

function formatDate(dateStr, i18n) {
  if (!dateStr || dateStr === '') return i18n.present;

  const match = String(dateStr).match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const year = match[1];
    const monthNum = parseInt(match[2], 10) - 1;
    return `${i18n.months[monthNum]} ${year}`;
  }

  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    return `${i18n.months[date.getMonth()]} ${date.getFullYear()}`;
  }

  return dateStr;
}

function formatPeriod(start, end, i18n) {
  return `${formatDate(start, i18n)} - ${formatDate(end, i18n)}`;
}

function replaceToken(source, token, value) {
  return source.split(token).join(value);
}

/**
 * @param {object} data CV déjà validé
 * @param {'fr'|'en'} lang
 * @param {{ accent?: string, templatePath?: string, cssPath?: string, inlineCss?: boolean }} [options]
 * inlineCss embarque styles/cv.css pour l'aperçu navigateur.
 * Sans cette option, le HTML garde le lien file:// utilisé par WeasyPrint.
 * @returns {string} HTML
 */
function render(data, lang, options = {}) {
  const i18n = loadI18n(lang);
  const templatePath = options.templatePath || path.join(root, 'templates', 'cv.html');
  const cssPath = options.cssPath || path.join(root, 'styles', 'cv.css');
  let html = fs.readFileSync(templatePath, 'utf8');

  const accentStyle = options.accent
    ? `<style>:root { --accent: ${options.accent}; }</style>`
    : '';

  const cvData = data;
  html = replaceToken(html, '{{html_lang}}', escapeHtml(i18n.lang));
  html = replaceToken(html, '{{css_href}}', pathToFileURL(cssPath).href);
  html = replaceToken(html, '{{accent_style}}', accentStyle);
  html = replaceToken(html, '{{section_skills}}', escapeHtml(i18n.sections.skills));
  html = replaceToken(html, '{{section_experience}}', escapeHtml(i18n.sections.experience));
  html = replaceToken(html, '{{section_education}}', escapeHtml(i18n.sections.education));

  html = replaceToken(html, '{{name}}', escapeHtml(cvData.basics.name));
  html = replaceToken(html, '{{label}}', escapeHtml(cvData.basics.label));
  html = replaceToken(html, '{{tagline}}', escapeHtml(cvData.basics.tagline));
  html = replaceToken(html, '{{summary}}', escapeHtml(cvData.basics.summary));
  html = replaceToken(html, '{{location}}', escapeHtml(`${cvData.basics.location.postalCode} ${cvData.basics.location.city}`));
  html = replaceToken(html, '{{phone}}', escapeHtml(cvData.basics.phone));
  html = replaceToken(html, '{{email}}', escapeHtml(cvData.basics.email));
  html = replaceToken(html, '{{url}}', escapeHtml(cvData.basics.url));
  html = replaceToken(html, '{{url_display}}', escapeHtml(cvData.basics.url.replace('https://', '')));

  let profilesHtml = '';
  if (cvData.basics.profiles && cvData.basics.profiles.length > 0) {
    profilesHtml = cvData.basics.profiles.map(profile =>
      ` | <a href="${escapeHtml(profile.url)}">${escapeHtml(profile.network)} : ${escapeHtml(profile.url.replace(/^https?:\/\//, ''))}</a>`
    ).join('');
  }
  html = replaceToken(html, 'PROFILES_PLACEHOLDER', profilesHtml);

  let workHtml = '';
  if (cvData.work && cvData.work.length > 0) {
    workHtml = cvData.work.map(job => {
      let jobHtml = `
      <article class="experience-item">
        <h3 class="job-title">${escapeHtml(job.position)}</h3>
        <p class="job-meta"><span class="company">${escapeHtml(job.name)}</span> | <span class="location">${escapeHtml(job.location)}</span> | <span class="job-period">${formatPeriod(job.startDate, job.endDate, i18n)}</span></p>`;

      if (job.summary) {
        jobHtml += `\n        <p class="job-summary">${escapeHtml(job.summary)}</p>`;
      }

      if (job.highlights && job.highlights.length > 0) {
        jobHtml += '\n        <ul class="highlights">';
        job.highlights.forEach(highlight => {
          jobHtml += `\n          <li>${escapeHtml(highlight)}</li>`;
        });
        jobHtml += '\n        </ul>';
      }

      jobHtml += '\n      </article>';
      return jobHtml;
    }).join('\n');
  }
  html = replaceToken(html, 'WORK_PLACEHOLDER', workHtml);

  let educationHtml = '';
  if (cvData.education && cvData.education.length > 0) {
    educationHtml = cvData.education.map(edu => {
      let eduHtml = `
      <article class="education-item">
        <h3 class="degree">${escapeHtml(edu.studyType)}${edu.area ? ' - ' + escapeHtml(edu.area) : ''}</h3>
        <div class="school">${escapeHtml(edu.institution)}</div>`;

      if (edu.startDate || edu.endDate) {
        eduHtml += `\n        <div class="education-period">${formatPeriod(edu.startDate, edu.endDate, i18n)}</div>`;
      }

      if (edu.courses && edu.courses.length > 0) {
        eduHtml += '\n        <ul class="courses">';
        edu.courses.forEach(course => {
          eduHtml += `\n          <li>${escapeHtml(course)}</li>`;
        });
        eduHtml += '\n        </ul>';
      }

      eduHtml += '\n      </article>';
      return eduHtml;
    }).join('\n');
  }
  html = replaceToken(html, 'EDUCATION_PLACEHOLDER', educationHtml);

  let skillsHtml = '';
  if (cvData.skills && cvData.skills.categories) {
    const expertSkills = cvData.skills.expert || [];

    skillsHtml = '<div class="skills-categories">';

    Object.entries(cvData.skills.categories).forEach(([categoryName, skills]) => {
      skillsHtml += `
        <p class="skill-category"><span class="skill-category-title">${escapeHtml(categoryName)} :</span> ${skills.map(skill => {
        const isExpert = expertSkills.includes(skill);
        return `<span class="skill-tag${isExpert ? ' expert' : ''}">${escapeHtml(skill)}</span>`;
      }).join(', ')}</p>`;
    });

    skillsHtml += '\n      </div>';
  }
  html = replaceToken(html, 'SKILLS_PLACEHOLDER', skillsHtml);

  let certificatesHtml = '';
  if (cvData.certificates && cvData.certificates.length > 0) {
    const certsContent = cvData.certificates.map(cert => `
      <div class="cert-item">
        <p class="cert-name">${escapeHtml(cert.name)} | <span class="cert-issuer">${escapeHtml(cert.issuer)}</span> | <span class="cert-date">${escapeHtml(cert.date)}</span></p>
      </div>`).join('\n');

    certificatesHtml = `
    <section class="section">
      <h2 class="section-title">${escapeHtml(i18n.sections.certificates)}</h2>
      ${certsContent}
    </section>`;
  }
  html = replaceToken(html, 'CERTIFICATES_SECTION_PLACEHOLDER', certificatesHtml);

  let languagesHtml = '';
  if (cvData.languages && cvData.languages.length > 0) {
    const langsContent = cvData.languages.map(language => `
      <p class="language-item"><span class="language-name">${escapeHtml(language.language)}</span> : <span class="language-level">${escapeHtml(language.fluency)}</span></p>`).join('\n');

    languagesHtml = `
    <section class="section">
      <h2 class="section-title">${escapeHtml(i18n.sections.languages)}</h2>
      ${langsContent}
    </section>`;
  }
  html = replaceToken(html, 'LANGUAGES_SECTION_PLACEHOLDER', languagesHtml);

  let interestsHtml = '';
  if (cvData.interests && cvData.interests.length > 0) {
    const interestsContent = cvData.interests.map(interest => {
      const keywords = interest.keywords ? interest.keywords.join(' • ') : '';
      return `
      <div class="interest-item">
        <div class="interest-name">${escapeHtml(interest.name)}</div>
        ${keywords ? `<div class="interest-keywords">${escapeHtml(keywords)}</div>` : ''}
      </div>`;
    }).join('\n');

    interestsHtml = `
    <section class="section">
      <h2 class="section-title">${escapeHtml(i18n.sections.interests)}</h2>
      ${interestsContent}
    </section>`;
  }
  html = replaceToken(html, 'INTERESTS_SECTION_PLACEHOLDER', interestsHtml);

  if (options.inlineCss) {
    const css = fs.readFileSync(cssPath, 'utf8');
    html = html.replace(/<link rel="stylesheet" href="[^"]*">/, () => `<style>${css}</style>`);
  }

  return html;
}

module.exports = { render, loadI18n, escapeHtml, formatPeriod };
