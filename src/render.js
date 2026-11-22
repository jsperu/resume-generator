const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { safeTheme } = require('./themes');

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

function hasText(value) {
  return typeof value === 'string' && value.trim() !== '';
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

  return escapeHtml(dateStr);
}

function formatPeriod(start, end, i18n) {
  return `${formatDate(start, i18n)} - ${formatDate(end, i18n)}`;
}

function replaceToken(source, token, value) {
  return source.split(token).join(value);
}

const FONT_MIME = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

function embedFontUrls(css, cssDir) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (match, _quote, raw) => {
    const url = raw.trim();
    if (/^(data:|https?:|file:|#)/.test(url)) return match;
    const file = path.resolve(cssDir, url.split('?')[0]);
    const mime = FONT_MIME[path.extname(file).toLowerCase()];
    if (!mime || !fs.existsSync(file)) return match;
    return `url("data:${mime};base64,${fs.readFileSync(file).toString('base64')}")`;
  });
}

/**
 * L'aperçu et l'export HTML n'ont pas l'URL du fichier CSS.
 * On résout les @import et on embarque les polices pour que le thème Fil
 * reste lisible hors du dépôt.
 */
function expandCss(cssPath) {
  const dir = path.dirname(cssPath);
  let css = fs.readFileSync(cssPath, 'utf8');
  css = css.replace(/@import\s+["']([^"']+)["']\s*;?/g, (_match, rel) => expandCss(path.resolve(dir, rel)));
  return embedFontUrls(css, dir);
}

const inlineCssCache = new Map();

function inlineStyles(cssPath) {
  // En dev, relire le CSS à chaque rendu pour que styles/cv.css soit pris en compte sans restart.
  if (process.env.NODE_ENV !== 'production') return expandCss(cssPath);
  if (!inlineCssCache.has(cssPath)) inlineCssCache.set(cssPath, expandCss(cssPath));
  return inlineCssCache.get(cssPath);
}

const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

function safeHref(value) {
  const raw = String(value).trim();
  if (!raw || /[\u0000-\u001F\u007F]/.test(raw)) return '';
  try {
    const parsed = new URL(raw);
    if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function contactAnchor(url, label) {
  const href = safeHref(url);
  const text = escapeHtml(label);
  if (!href) return text;
  return `<a href="${escapeHtml(href)}">${text}</a>`;
}

/**
 * Construit la ligne de contact : seuls les champs renseignés apparaissent,
 * joints par « | ». Un champ facultatif vide ne laisse ni séparateur ni espace.
 */
function contactLine(basics) {
  const location = basics.location && typeof basics.location === 'object' ? basics.location : {};
  const parts = [];

  const placeBits = [location.postalCode, location.city]
    .map((bit) => (typeof bit === 'string' ? bit.trim() : ''))
    .filter(Boolean);
  if (placeBits.length) parts.push(escapeHtml(placeBits.join(' ')));
  if (hasText(basics.phone)) parts.push(escapeHtml(basics.phone.trim()));
  if (hasText(basics.email)) parts.push(escapeHtml(basics.email.trim()));
  if (hasText(basics.url)) {
    const url = basics.url.trim();
    parts.push(contactAnchor(url, url.replace(/^https?:\/\//, '')));
  }
  (Array.isArray(basics.profiles) ? basics.profiles : []).forEach((profile) => {
    if (!profile || !hasText(profile.url)) return;
    const url = profile.url.trim();
    const naked = url.replace(/^https?:\/\//, '');
    const label = hasText(profile.network)
      ? `${profile.network.trim()} : ${naked}`
      : naked;
    parts.push(contactAnchor(url, label));
  });

  if (parts.length === 0) return '';
  return `<p class="contact-info">${parts.join(' | ')}</p>`;
}

/**
 * @param {object} data CV déjà validé
 * @param {'fr'|'en'} lang
 * @param {{ accent?: string, templatePath?: string, cssPath?: string, inlineCss?: boolean }} [options]
 * inlineCss embarque styles/cv.css pour l'aperçu navigateur.
 * Sans cette option, le HTML garde le lien file:// utilisé par WeasyPrint.
 * Principe : un champ facultatif vide ne se voit pas — ni bloc, ni séparateur, ni espace.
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
  const basics = cvData.basics || {};

  html = replaceToken(html, '{{html_lang}}', escapeHtml(i18n.lang));
  html = replaceToken(html, '{{css_href}}', pathToFileURL(cssPath).href);
  html = replaceToken(html, '{{accent_style}}', accentStyle);
  html = replaceToken(html, '{{body_class}}', `theme-${safeTheme(options.theme)}`);
  html = replaceToken(html, '{{name}}', escapeHtml(basics.name));

  // En-tête : titre et accroche masqués si vides.
  const titleLine = hasText(basics.label) ? `<p class="title">${escapeHtml(basics.label.trim())}</p>` : '';
  const taglineLine = hasText(basics.tagline) ? `<p class="tagline">${escapeHtml(basics.tagline.trim())}</p>` : '';
  const contact = contactLine(basics);

  // Résumé : masqué si vide.
  const summaryBlock = hasText(basics.summary)
    ? `<div class="summary"><p>${escapeHtml(basics.summary.trim())}</p></div>`
    : '';

  // Compétences : section masquée sans catégorie, catégorie masquée sans compétence.
  let skillsSection = '';
  const skillsObject = cvData.skills && typeof cvData.skills === 'object' ? cvData.skills : {};
  const expertSkills = Array.isArray(skillsObject.expert) ? skillsObject.expert : [];
  const categoryLines = Object.entries(skillsObject.categories || {})
    .map(([categoryName, skills]) => ({ name: categoryName, skills: Array.isArray(skills) ? skills : [] }))
    .filter(({ skills }) => skills.some((skill) => hasText(skill)))
    .map(({ name, skills }) => {
      const tags = skills
        .filter((skill) => hasText(skill))
        .map((skill) => `<span class="skill-tag${expertSkills.includes(skill) ? ' expert' : ''}">${escapeHtml(skill.trim())}</span>`)
        .join(', ');
      return `<p class="skill-category"><span class="skill-category-title">${escapeHtml(name)} :</span> ${tags}</p>`;
    });
  if (categoryLines.length > 0) {
    skillsSection = [
      '<section class="section skills-section">',
      `  <h2 class="section-title">${escapeHtml(i18n.sections.skills)}</h2>`,
      '  <div class="skills-categories">',
      categoryLines.map((line) => `    ${line}`).join('\n'),
      '  </div>',
      '</section>'
    ].join('\n');
  }

  // Expérience : section masquée si vide, séparateurs seulement entre champs présents.
  let workSection = '';
  if (Array.isArray(cvData.work) && cvData.work.length > 0) {
    const articles = cvData.work.map((job) => {
      const metaParts = [];
      if (hasText(job.name)) metaParts.push(`<span class="company">${escapeHtml(job.name.trim())}</span>`);
      if (hasText(job.location)) metaParts.push(`<span class="location">${escapeHtml(job.location.trim())}</span>`);
      metaParts.push(`<span class="job-period">${formatPeriod(job.startDate, job.endDate, i18n)}</span>`);

      let jobHtml = [
        '<article class="experience-item">',
        `  <h3 class="job-title">${escapeHtml(job.position)}</h3>`,
        `  <p class="job-meta">${metaParts.join(' | ')}</p>`
      ].join('\n');

      if (hasText(job.summary)) {
        jobHtml += `\n  <p class="job-summary">${escapeHtml(job.summary.trim())}</p>`;
      }

      const highlights = (Array.isArray(job.highlights) ? job.highlights : []).filter((highlight) => hasText(highlight));
      if (highlights.length > 0) {
        jobHtml += '\n  <ul class="highlights">';
        highlights.forEach((highlight) => {
          jobHtml += `\n    <li>${escapeHtml(highlight.trim())}</li>`;
        });
        jobHtml += '\n  </ul>';
      }

      jobHtml += '\n</article>';
      return jobHtml;
    }).join('\n');

    workSection = [
      '<section class="section">',
      `  <h2 class="section-title">${escapeHtml(i18n.sections.experience)}</h2>`,
      articles,
      '</section>'
    ].join('\n');
  }

  // Formation : section masquée si vide, entrée masquée si entièrement vide.
  let educationSection = '';
  if (Array.isArray(cvData.education) && cvData.education.length > 0) {
    const articles = cvData.education.map((edu) => {
      const titleBits = [edu.studyType, edu.area]
        .map((bit) => (hasText(bit) ? bit.trim() : ''))
        .filter(Boolean);
      const hasPeriod = hasText(edu.startDate) || hasText(edu.endDate);
      const courses = (Array.isArray(edu.courses) ? edu.courses : []).filter((course) => hasText(course));
      if (titleBits.length === 0 && !hasText(edu.institution) && !hasPeriod && courses.length === 0) return '';

      const lines = ['<article class="education-item">'];
      if (titleBits.length > 0) {
        lines.push(`  <h3 class="degree">${escapeHtml(titleBits.join(' - '))}</h3>`);
      }
      if (hasText(edu.institution)) {
        lines.push(`  <div class="school">${escapeHtml(edu.institution.trim())}</div>`);
      }
      if (hasPeriod) {
        lines.push(`  <div class="education-period">${formatPeriod(edu.startDate, edu.endDate, i18n)}</div>`);
      }
      if (courses.length > 0) {
        lines.push('  <ul class="courses">');
        courses.forEach((course) => lines.push(`    <li>${escapeHtml(course.trim())}</li>`));
        lines.push('  </ul>');
      }
      lines.push('</article>');
      return lines.join('\n');
    }).filter(Boolean).join('\n');

    if (articles.length > 0) {
      educationSection = [
        '<section class="section">',
        `  <h2 class="section-title">${escapeHtml(i18n.sections.education)}</h2>`,
        articles,
        '</section>'
      ].join('\n');
    }
  }

  // Certificats : entrée masquée si vide, séparateurs seulement entre champs présents.
  let certificatesSection = '';
  if (Array.isArray(cvData.certificates) && cvData.certificates.length > 0) {
    const items = cvData.certificates.map((cert) => {
      const parts = [];
      if (hasText(cert.name)) parts.push(escapeHtml(cert.name.trim()));
      if (hasText(cert.issuer)) parts.push(`<span class="cert-issuer">${escapeHtml(cert.issuer.trim())}</span>`);
      if (hasText(cert.date)) parts.push(`<span class="cert-date">${escapeHtml(cert.date.trim())}</span>`);
      if (parts.length === 0) return '';
      return [`<div class="cert-item">`, `  <p class="cert-name">${parts.join(' | ')}</p>`, `</div>`].join('\n');
    }).filter(Boolean).join('\n');

    if (items.length > 0) {
      certificatesSection = [
        '<section class="section">',
        `  <h2 class="section-title">${escapeHtml(i18n.sections.certificates)}</h2>`,
        items,
        '</section>'
      ].join('\n');
    }
  }

  // Langues : niveau masqué si vide, entrée masquée si entièrement vide.
  let languagesSection = '';
  if (Array.isArray(cvData.languages) && cvData.languages.length > 0) {
    const items = cvData.languages.map((language) => {
      if (!hasText(language.language) && !hasText(language.fluency)) return '';
      const nameHtml = `<span class="language-name">${escapeHtml((language.language || '').trim())}</span>`;
      const levelHtml = hasText(language.fluency)
        ? ` : <span class="language-level">${escapeHtml(language.fluency.trim())}</span>`
        : '';
      return `<p class="language-item">${nameHtml}${levelHtml}</p>`;
    }).filter(Boolean).join('\n');

    if (items.length > 0) {
      languagesSection = [
        '<section class="section">',
        `  <h2 class="section-title">${escapeHtml(i18n.sections.languages)}</h2>`,
        items,
        '</section>'
      ].join('\n');
    }
  }

  // Centres d'intérêt : inchangés (déjà conditionnels), entrée masquée si vide.
  let interestsSection = '';
  if (Array.isArray(cvData.interests) && cvData.interests.length > 0) {
    const items = cvData.interests.map((interest) => {
      const keywords = (Array.isArray(interest.keywords) ? interest.keywords : []).filter((keyword) => hasText(keyword));
      if (!hasText(interest.name) && keywords.length === 0) return '';
      const nameHtml = `<div class="interest-name">${escapeHtml((interest.name || '').trim())}</div>`;
      const keywordsHtml = keywords.length > 0
        ? `\n    <div class="interest-keywords">${escapeHtml(keywords.map((keyword) => keyword.trim()).join(' • '))}</div>`
        : '';
      return `<div class="interest-item">${nameHtml}${keywordsHtml}\n  </div>`;
    }).filter(Boolean).join('\n');

    if (items.length > 0) {
      interestsSection = [
        '<section class="section">',
        `  <h2 class="section-title">${escapeHtml(i18n.sections.interests)}</h2>`,
        items,
        '</section>'
      ].join('\n');
    }
  }

  html = replaceToken(html, 'TITLE_LINE_PLACEHOLDER', titleLine);
  html = replaceToken(html, 'TAGLINE_LINE_PLACEHOLDER', taglineLine);
  html = replaceToken(html, 'CONTACT_LINE_PLACEHOLDER', contact);
  html = replaceToken(html, 'SUMMARY_BLOCK_PLACEHOLDER', summaryBlock);
  html = replaceToken(html, 'SKILLS_SECTION_PLACEHOLDER', skillsSection);
  html = replaceToken(html, 'WORK_SECTION_PLACEHOLDER', workSection);
  html = replaceToken(html, 'EDUCATION_SECTION_PLACEHOLDER', educationSection);
  html = replaceToken(html, 'CERTIFICATES_SECTION_PLACEHOLDER', certificatesSection);
  html = replaceToken(html, 'LANGUAGES_SECTION_PLACEHOLDER', languagesSection);
  html = replaceToken(html, 'INTERESTS_SECTION_PLACEHOLDER', interestsSection);

  if (options.inlineCss) {
    const css = inlineStyles(cssPath);
    html = html.replace(/<link rel="stylesheet" href="[^"]*">/, () => `<style>${css}</style>`);
  }

  return html;
}

module.exports = { render, loadI18n, escapeHtml, formatPeriod };
