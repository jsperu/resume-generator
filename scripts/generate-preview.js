#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Récupérer la couleur depuis les arguments ou utiliser la couleur par défaut
const accentColor = process.argv[2] || '#2563eb';

console.log(`🎨 Génération de la prévisualisation avec la couleur ${accentColor}...`);

try {
    // Charger les données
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
        `<p><a href="${escapeHtml(profile.url)}">${escapeHtml(profile.network)}</a></p>`
      ).join('\n          ');
    }
    html = html.replace('PROFILES_PLACEHOLDER', profilesHtml);

    // Generer les experiences
    let workHtml = '';
    if (cvData.work && cvData.work.length > 0) {
      workHtml = cvData.work.map(job => {
        let jobHtml = `
      <article class="experience-item">
        <h3 class="job-title">${escapeHtml(job.position)}</h3>
        <div class="job-meta">
          <span class="company">${escapeHtml(job.name)}</span>
          <span class="separator">•</span>
          <span class="location">${escapeHtml(job.location)}</span>
        </div>
        <div class="job-period">${formatPeriod(job.startDate, job.endDate)}</div>`;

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

    // Generer les competences
    let skillsHtml = '';
    if (cvData.skills && cvData.skills.categories) {
      const expertSkills = cvData.skills.expert || [];

      skillsHtml = '<div class="skills-categories">';

      Object.entries(cvData.skills.categories).forEach(([categoryName, skills]) => {
        skillsHtml += `
        <div class="skill-category">
          <div class="skill-category-title">${escapeHtml(categoryName)}</div>
          <div class="skill-category-items">`;

        skills.forEach(skill => {
          const isExpert = expertSkills.includes(skill);
          skillsHtml += `
            <span class="skill-tag${isExpert ? ' expert' : ''}">${escapeHtml(skill)}</span>`;
        });

        skillsHtml += `
          </div>
        </div>`;
      });

      skillsHtml += '\n      </div>';
    }
    html = html.replace('SKILLS_PLACEHOLDER', skillsHtml);

    // Generer les certifications
    let certificatesHtml = '';
    if (cvData.certificates && cvData.certificates.length > 0) {
      const certsContent = cvData.certificates.map(cert => `
      <div class="cert-item">
        <div class="cert-name">${escapeHtml(cert.name)}</div>
        <div class="cert-issuer">${escapeHtml(cert.issuer)}</div>
        <div class="cert-date">${escapeHtml(cert.date)}</div>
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
      <div class="language-item">
        <span class="language-name">${escapeHtml(lang.language)}</span>
        <span class="language-level">${escapeHtml(lang.fluency)}</span>
      </div>`).join('\n');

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

    // Charger le CSS et remplacer la couleur
    let css = fs.readFileSync(path.join(__dirname, '../styles/cv.css'), 'utf8');
    css = css.replace(/--accent:\s*#[0-9a-fA-F]{6};/, `--accent: ${accentColor};`);

    // Créer le document HTML complet avec CSS inline
    const fullHTML = html.replace(
      '<link rel="stylesheet" href="../styles/cv.css">',
      `<style>${css}</style>`
    );

    // Écrire le fichier
    const outputPath = path.join(__dirname, '../output/cv-preview.html');
    fs.writeFileSync(outputPath, fullHTML, 'utf8');

    console.log(`✅ Prévisualisation générée : output/cv-preview.html`);
    console.log(`📂 Ouvrez color-picker.html dans votre navigateur pour tester les couleurs`);

} catch (error) {
    console.error('❌ Erreur lors de la génération :', error.message);
    process.exit(1);
}
