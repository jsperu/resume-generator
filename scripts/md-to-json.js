#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Lire le fichier Markdown
const mdPath = path.join(__dirname, '../output/cv.md');
const content = fs.readFileSync(mdPath, 'utf8');

// Parser le frontmatter YAML (simple parser)
const frontmatterMatch = content.match(/^---\n([\s\S]+?)\n---\n/);
let frontmatter = {};
if (frontmatterMatch) {
  const yamlContent = frontmatterMatch[1];
  yamlContent.split('\n').forEach(line => {
    const match = line.match(/^(\w+):\s*"?([^"]+)"?$/);
    if (match) {
      frontmatter[match[1]] = match[2].replace(/^"/, '').replace(/"$/, '');
    }
  });
}

// Charger le JSON existant comme base
const jsonPath = path.join(__dirname, '../data/cv.json');
const cvData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

// Extraire le contenu sans frontmatter
const mainContent = content.replace(/^---\n[\s\S]+?\n---\n/, '');

// Parser les sections principales
const sections = mainContent.split(/\n## /);

// Parser le nom et le titre
const headerMatch = sections[0].match(/# (.+)\n+## (.+)\n/);
if (headerMatch) {
  cvData.basics.name = headerMatch[1].trim();
  cvData.basics.label = headerMatch[2].trim();
}

// Parser le summary
const summaryMatch = sections[0].match(/## .+\n\n(.+?)\n\n:::/s);
if (summaryMatch) {
  cvData.basics.summary = summaryMatch[1].trim();
}

// Fonction utilitaire pour parser les dates
function parseDate(dateStr) {
  if (!dateStr || dateStr === 'Présent') return '';
  
  const months = {
    'Jan': '01', 'Fév': '02', 'Mar': '03', 'Avr': '04',
    'Mai': '05', 'Juin': '06', 'Juil': '07', 'Aoû': '08',
    'Sep': '09', 'Oct': '10', 'Nov': '11', 'Déc': '12'
  };
  
  const match = dateStr.match(/(\w+)\s+(\d{4})/);
  if (match) {
    const month = months[match[1]];
    const year = match[2];
    return `${year}-${month}`;
  }
  return dateStr;
}

// Parser chaque section
sections.forEach((section, index) => {
  if (index === 0) return; // Skip header
  
  const lines = section.split('\n');
  const sectionTitle = lines[0].trim();
  
  if (sectionTitle === 'Compétences') {
    cvData.skills = [];
    let currentSkill = null;
    
    lines.slice(1).forEach(line => {
      line = line.trim();
      if (line.startsWith('### ')) {
        if (currentSkill) cvData.skills.push(currentSkill);
        currentSkill = { name: line.substring(4).trim(), keywords: [] };
      } else if (line.startsWith('**Niveau**')) {
        const level = line.match(/:\s*(.+)$/);
        if (level && currentSkill) {
          currentSkill.level = level[1].trim();
        }
      } else if (line && !line.startsWith('**') && currentSkill) {
        currentSkill.keywords = line.split(' • ').map(k => k.trim());
      }
    });
    if (currentSkill) cvData.skills.push(currentSkill);
  }
  
  if (sectionTitle === 'Expérience professionnelle') {
    cvData.work = [];
    let currentJob = null;
    
    lines.slice(1).forEach(line => {
      line = line.trim();
      if (line.startsWith('### ')) {
        if (currentJob) cvData.work.push(currentJob);
        currentJob = {
          position: line.substring(4).trim(),
          highlights: []
        };
      } else if (line.startsWith('**') && line.includes('**') && currentJob) {
        const nameLocation = line.match(/\*\*(.+?)\*\*\s*•\s*(.+)$/);
        if (nameLocation) {
          currentJob.name = nameLocation[1].trim();
          currentJob.location = nameLocation[2].trim();
        }
      } else if (line.startsWith('*') && line.endsWith('*') && currentJob) {
        const period = line.slice(1, -1);
        const dates = period.split(' - ');
        if (dates.length === 2) {
          currentJob.startDate = parseDate(dates[0].trim());
          currentJob.endDate = parseDate(dates[1].trim());
        }
      } else if (line.startsWith('- ') && currentJob) {
        currentJob.highlights.push(line.substring(2).trim());
      } else if (line && !line.startsWith('**') && !line.startsWith('*') && !line.startsWith('-') && currentJob && !currentJob.summary) {
        currentJob.summary = line;
      }
    });
    if (currentJob) cvData.work.push(currentJob);
  }
  
  if (sectionTitle === 'Formation') {
    cvData.education = [];
    let currentEdu = null;
    
    lines.slice(1).forEach(line => {
      line = line.trim();
      if (line.startsWith('### ')) {
        if (currentEdu) cvData.education.push(currentEdu);
        const title = line.substring(4).trim();
        const parts = title.split(' - ');
        currentEdu = {
          studyType: parts[0].trim(),
          area: parts[1] ? parts[1].trim() : '',
          courses: []
        };
      } else if (line.startsWith('**') && line.endsWith('**') && currentEdu) {
        currentEdu.institution = line.slice(2, -2).trim();
      } else if (line.startsWith('*') && line.endsWith('*') && currentEdu) {
        const period = line.slice(1, -1);
        const dates = period.split(' - ');
        if (dates.length === 2) {
          currentEdu.startDate = parseDate(dates[0].trim());
          currentEdu.endDate = parseDate(dates[1].trim());
        }
      } else if (line.startsWith('- ') && currentEdu) {
        currentEdu.courses.push(line.substring(2).trim());
      }
    });
    if (currentEdu) cvData.education.push(currentEdu);
  }
});

// Mettre à jour la date de dernière modification
cvData.meta = cvData.meta || {};
cvData.meta.lastModified = new Date().toISOString().split('T')[0];

// Sauvegarder le JSON mis à jour
fs.writeFileSync(jsonPath, JSON.stringify(cvData, null, 2), 'utf8');

console.log('✅ JSON mis à jour avec succès : data/cv.json');
console.log(`📅 Dernière modification : ${cvData.meta.lastModified}`);
