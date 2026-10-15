#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Charger le JSON Resume
const cvData = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../data/cv.json'), 'utf8')
);

// Fonction pour formater les dates
function formatDate(dateStr) {
  if (!dateStr || dateStr === '') return 'Présent';

  // Parser YYYY-MM format
  const match = dateStr.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const year = match[1];
    const monthNum = parseInt(match[2], 10) - 1;
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    return `${months[monthNum]} ${year}`;
  }

  // Fallback pour dates complètes
  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  return dateStr;
}

function formatPeriod(start, end) {
  return `${formatDate(start)} - ${formatDate(end)}`;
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
  return String(text).replace(/[&<>"']/g, m => map[m]);
}

// Lire le template HTML
const templatePath = path.join(__dirname, '../templates/cv.html');
let html = fs.readFileSync(templatePath, 'utf8');

// Remplacer les variables simples
html = html.replace(/{{name}}/g, escapeHtml(cvData.basics.name));
html = html.replace(/{{label}}/g, escapeHtml(cvData.basics.label));
html = html.replace(/{{tagline}}/g, escapeHtml(cvData.basics.tagline));
html = html.replace(/{{summary}}/g, escapeHtml(cvData.basics.summary));
html = html.replace(/{{location}}/g, escapeHtml(`${cvData.basics.location.postalCode} ${cvData.basics.location.city}`));
html = html.replace(/{{phone}}/g, escapeHtml(cvData.basics.phone));
html = html.replace(/{{email}}/g, escapeHtml(cvData.basics.email));
html = html.replace(/{{url}}/g, escapeHtml(cvData.basics.url));
html = html.replace(/{{url_display}}/g, escapeHtml(cvData.basics.url.replace('https://', '')));

// Generer les profils
let profilesHtml = '';
if (cvData.basics.profiles && cvData.basics.profiles.length > 0) {
  profilesHtml = cvData.basics.profiles.map(profile =>
    ` | <a href="${escapeHtml(profile.url)}">${escapeHtml(profile.network)} : ${escapeHtml(profile.url.replace(/^https?:\/\//, ''))}</a>`
  ).join('');
}
html = html.replace('PROFILES_PLACEHOLDER', profilesHtml);

// Generer les experiences
let workHtml = '';
if (cvData.work && cvData.work.length > 0) {
  workHtml = cvData.work.map(job => {
    let jobHtml = `
      <article class="experience-item">
        <h3 class="job-title">${escapeHtml(job.position)}</h3>
        <p class="job-meta"><span class="company">${escapeHtml(job.name)}</span> | <span class="location">${escapeHtml(job.location)}</span> | <span class="job-period">${formatPeriod(job.startDate, job.endDate)}</span></p>`;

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
html = html.replace('WORK_PLACEHOLDER', workHtml);

// Generer la formation
let educationHtml = '';
if (cvData.education && cvData.education.length > 0) {
  educationHtml = cvData.education.map(edu => {
    let eduHtml = `
      <article class="education-item">
        <h3 class="degree">${escapeHtml(edu.studyType)}${edu.area ? ' - ' + escapeHtml(edu.area) : ''}</h3>
        <div class="school">${escapeHtml(edu.institution)}</div>`;

    if (edu.startDate || edu.endDate) {
      eduHtml += `\n        <div class="education-period">${formatPeriod(edu.startDate, edu.endDate)}</div>`;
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
html = html.replace('EDUCATION_PLACEHOLDER', educationHtml);

// Generer les competences - Nouveau layout par categorie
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
} else if (cvData.skills && Array.isArray(cvData.skills)) {
  // Fallback pour l'ancien format (array)
  skillsHtml = cvData.skills.map(skill => {
    return `
        <div class="skill-group">
          <span class="skill-name">${escapeHtml(skill.name)}</span>
          <span class="skill-level">${escapeHtml(skill.level)}</span>
        </div>`;
  }).join('\n');
}
html = html.replace('SKILLS_PLACEHOLDER', skillsHtml);

// Generer les certifications
let certificatesHtml = '';
if (cvData.certificates && cvData.certificates.length > 0) {
  const certsContent = cvData.certificates.map(cert => `
      <div class="cert-item">
        <p class="cert-name">${escapeHtml(cert.name)} | <span class="cert-issuer">${escapeHtml(cert.issuer)}</span> | <span class="cert-date">${escapeHtml(cert.date)}</span></p>
      </div>`).join('\n');

  certificatesHtml = `
    <section class="section">
      <h2 class="section-title">Certifications</h2>
      ${certsContent}
    </section>`;
}
html = html.replace('CERTIFICATES_SECTION_PLACEHOLDER', certificatesHtml);

// Generer les langues
let languagesHtml = '';
if (cvData.languages && cvData.languages.length > 0) {
  const langsContent = cvData.languages.map(lang => `
      <p class="language-item"><span class="language-name">${escapeHtml(lang.language)}</span> : <span class="language-level">${escapeHtml(lang.fluency)}</span></p>`).join('\n');

  languagesHtml = `
    <section class="section">
      <h2 class="section-title">Langues</h2>
      ${langsContent}
    </section>`;
}
html = html.replace('LANGUAGES_SECTION_PLACEHOLDER', languagesHtml);

// Generer les centres d'interet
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
      <h2 class="section-title">Centres d'intérêt</h2>
      ${interestsContent}
    </section>`;
}
html = html.replace('INTERESTS_SECTION_PLACEHOLDER', interestsHtml);

// Creer le dossier output s'il n'existe pas
const outputDir = path.join(__dirname, '../output');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Creer un fichier HTML temporaire
const tempHtmlPath = path.join(__dirname, '../output/cv-temp.html');
fs.writeFileSync(tempHtmlPath, html, 'utf8');

console.log('📝 HTML généré : output/cv-temp.html');

// Verifier si Weasyprint est installe
try {
  execSync('weasyprint --version', { stdio: 'ignore' });
} catch (error) {
  console.error('❌ Weasyprint n\'est pas installe.');
  console.log('\nPour installer Weasyprint :');
  console.log('  macOS: brew install weasyprint');
  console.log('  Ubuntu/Debian: sudo apt install weasyprint');
  console.log('  Pip: pip install weasyprint');
  process.exit(1);
}

// Determiner le nom du fichier PDF
const isSimple = process.argv.includes('--simple');
let pdfFilename;

if (isSimple) {
  pdfFilename = 'cv.pdf';
} else {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  // Construire le shortname depuis prenom + nom (ex: "Jean-Sébastien PERU" -> "jsperu")
  const nameParts = cvData.basics.name.split(' ');
  const lastName = nameParts[nameParts.length - 1].toLowerCase();
  const firstNameInitials = nameParts.slice(0, -1).map(p => p.charAt(0).toLowerCase()).join('');
  pdfFilename = `cv_${firstNameInitials}${lastName}_${dd}_${mm}_${yyyy}.pdf`;
}

// Generer le PDF avec Weasyprint
const pdfPath = path.join(__dirname, '../output', pdfFilename);
try {
  execSync(`weasyprint "${tempHtmlPath}" "${pdfPath}"`, { stdio: 'inherit' });
  console.log(`✅ PDF généré avec succès : output/${pdfFilename}`);

  // Nettoyer le fichier HTML temporaire
  fs.unlinkSync(tempHtmlPath);
} catch (error) {
  console.error('❌ Erreur lors de la génération du PDF');
  console.error(error.message);
  process.exit(1);
}
