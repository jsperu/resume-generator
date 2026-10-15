#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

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

  const date = new Date(dateStr);
  if (!isNaN(date.getTime())) {
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  }

  return dateStr;
}

// Fonction pour formater la periode
function formatPeriod(start, end) {
  return `${formatDate(start)} - ${formatDate(end)}`;
}

// Generer le frontmatter YAML pour Nuxt Content
const frontmatter = {
  title: 'CV - ' + cvData.basics.name,
  description: cvData.basics.summary,
  lastModified: cvData.meta?.lastModified || new Date().toISOString().split('T')[0]
};

// Construire le contenu Markdown
let markdown = `---
title: "${frontmatter.title}"
description: "${frontmatter.description}"
lastModified: "${frontmatter.lastModified}"
---

# ${cvData.basics.name}

## ${cvData.basics.label}

${cvData.basics.summary}

:::contact-info
- **Localisation** : ${cvData.basics.location.city}, ${cvData.basics.location.region}, ${cvData.basics.location.countryCode}
- **Email** : [${cvData.basics.email}](mailto:${cvData.basics.email})
- **Téléphone** : ${cvData.basics.phone}
- **Site web** : [${cvData.basics.url}](${cvData.basics.url})
`;

// Ajouter les profils sociaux
if (cvData.basics.profiles && cvData.basics.profiles.length > 0) {
  cvData.basics.profiles.forEach(profile => {
    markdown += `- **${profile.network}** : [${profile.username}](${profile.url})\n`;
  });
}

markdown += `:::\n\n`;

// Compétences - Nouveau format par catégorie
if (cvData.skills && cvData.skills.categories) {
  markdown += `## Compétences\n\n`;

  const expertSkills = cvData.skills.expert || [];

  // Afficher les competences expert en premier
  if (expertSkills.length > 0) {
    markdown += `### Expertises\n\n`;
    markdown += expertSkills.join(' • ') + '\n\n';
  }

  // Afficher par catégorie
  Object.entries(cvData.skills.categories).forEach(([categoryName, skills]) => {
    markdown += `### ${categoryName}\n\n`;
    markdown += skills.join(' • ') + '\n\n';
  });
} else if (cvData.skills && Array.isArray(cvData.skills)) {
  // Fallback pour l'ancien format
  markdown += `## Compétences\n\n`;

  const byLevel = {};
  cvData.skills.forEach(skill => {
    if (!byLevel[skill.level]) byLevel[skill.level] = [];
    byLevel[skill.level].push(skill.name);
  });

  Object.entries(byLevel).forEach(([level, skills]) => {
    markdown += `### ${level}\n\n`;
    markdown += skills.join(' • ') + '\n\n';
  });
}

// Expérience professionnelle
if (cvData.work && cvData.work.length > 0) {
  markdown += `## Expérience professionnelle\n\n`;
  cvData.work.forEach(job => {
    markdown += `### ${job.position}\n`;
    markdown += `**${job.name}** • ${job.location}\n\n`;
    markdown += `*${formatPeriod(job.startDate, job.endDate)}*\n\n`;
    if (job.summary) {
      markdown += `${job.summary}\n\n`;
    }
    if (job.highlights && job.highlights.length > 0) {
      job.highlights.forEach(highlight => {
        markdown += `- ${highlight}\n`;
      });
      markdown += `\n`;
    }
  });
}

// Formation
if (cvData.education && cvData.education.length > 0) {
  markdown += `## Formation\n\n`;
  cvData.education.forEach(edu => {
    markdown += `### ${edu.studyType}`;
    if (edu.area) {
      markdown += ` - ${edu.area}`;
    }
    markdown += `\n`;
    markdown += `**${edu.institution}**\n\n`;
    if (edu.startDate || edu.endDate) {
      markdown += `*${formatPeriod(edu.startDate, edu.endDate)}*\n\n`;
    }
    if (edu.courses && edu.courses.length > 0) {
      edu.courses.forEach(course => {
        markdown += `- ${course}\n`;
      });
      markdown += `\n`;
    }
  });
}

// Certifications
if (cvData.certificates && cvData.certificates.length > 0) {
  markdown += `## Certifications\n\n`;
  cvData.certificates.forEach(cert => {
    markdown += `- **${cert.name}** - ${cert.issuer} (${cert.date})\n`;
  });
  markdown += `\n`;
}

// Langues
if (cvData.languages && cvData.languages.length > 0) {
  markdown += `## Langues\n\n`;
  cvData.languages.forEach(lang => {
    markdown += `- **${lang.language}** : ${lang.fluency}\n`;
  });
  markdown += `\n`;
}

// Centres d'intérêt
if (cvData.interests && cvData.interests.length > 0) {
  markdown += `## Centres d'intérêt\n\n`;
  cvData.interests.forEach(interest => {
    markdown += `### ${interest.name}\n`;
    if (interest.keywords && interest.keywords.length > 0) {
      markdown += interest.keywords.join(' • ') + '\n';
    }
    markdown += `\n`;
  });
}

// Creer le dossier output s'il n'existe pas
const outputDir = path.join(__dirname, '../output');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Determiner le nom du fichier Markdown
const isSimple = process.argv.includes('--simple');
let mdFilename;

if (isSimple) {
  mdFilename = 'cv.md';
} else {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const nameParts = cvData.basics.name.split(' ');
  const lastName = nameParts[nameParts.length - 1].toLowerCase();
  const firstNameInitials = nameParts.slice(0, -1).map(p => p.charAt(0).toLowerCase()).join('');
  mdFilename = `cv_${firstNameInitials}${lastName}_${dd}_${mm}_${yyyy}.md`;
}

// Ecrire le fichier Markdown
const outputPath = path.join(__dirname, '../output', mdFilename);
fs.writeFileSync(outputPath, markdown, 'utf8');

console.log(`✅ Markdown généré avec succès : output/${mdFilename}`);
console.log(`📄 ${markdown.split('\n').length} lignes générées`);
