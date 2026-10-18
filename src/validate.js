/**
 * Contrôle le JSON consommé par le rendu.
 * Les champs standards suivent JSON Resume (basics, work, education,
 * certificates, languages, interests). Deux extensions locales sont exigées :
 * basics.tagline et skills.categories. Le tableau skills du schéma officiel
 * est refusé ici ; l'éditeur et la CLI le convertissent via src/normalize.js.
 * Les coordonnées (téléphone, e-mail, site, adresse) sont facultatives :
 * absentes ou vides, elles ne laissent aucune trace dans le rendu.
 */

const DATE_RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isString(value) {
  return typeof value === 'string';
}

function checkDate(value, label, errors, { allowEmpty = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (!allowEmpty) errors.push(`${label} est requis (YYYY, YYYY-MM ou YYYY-MM-DD).`);
    return;
  }
  const match = isString(value) ? value.match(DATE_RE) : null;
  if (!match) {
    errors.push(`${label} doit être une date YYYY, YYYY-MM ou YYYY-MM-DD.`);
    return;
  }
  if (match[2] && (Number(match[2]) < 1 || Number(match[2]) > 12)) {
    errors.push(`${label} a un mois invalide.`);
  }
  if (match[3] && (Number(match[3]) < 1 || Number(match[3]) > 31)) {
    errors.push(`${label} a un jour invalide.`);
  }
}

function checkStringArray(value, label, errors) {
  if (!Array.isArray(value)) {
    errors.push(`${label} doit être un tableau de chaînes.`);
    return;
  }
  value.forEach((item, index) => {
    if (!isString(item)) errors.push(`${label}[${index}] doit être une chaîne.`);
  });
}

function validate(data) {
  const errors = [];

  if (!isObject(data)) {
    return ['La racine doit être un objet JSON.'];
  }

  const basics = data.basics;
  if (!isObject(basics)) {
    errors.push('basics doit être un objet.');
  } else {
    if (!isString(basics.name) || !basics.name.trim()) errors.push('basics.name est requis.');
    if (!isString(basics.label)) errors.push('basics.label doit être une chaîne.');
    if (!isString(basics.tagline)) {
      errors.push('basics.tagline est requis (extension locale : une ligne sous le titre).');
    }
    if (!isString(basics.summary)) errors.push('basics.summary est requis.');
    if (basics.email !== undefined && !isString(basics.email)) errors.push('basics.email doit être une chaîne (facultatif).');
    if (basics.phone !== undefined && !isString(basics.phone)) errors.push('basics.phone doit être une chaîne (facultatif).');
    if (basics.url !== undefined && !isString(basics.url)) errors.push('basics.url doit être une chaîne (facultatif).');

    if (basics.location !== undefined) {
      if (!isObject(basics.location)) {
        errors.push('basics.location doit être un objet.');
      } else {
        if (basics.location.postalCode !== undefined && !isString(basics.location.postalCode)) errors.push('basics.location.postalCode doit être une chaîne (facultatif).');
        if (basics.location.city !== undefined && !isString(basics.location.city)) errors.push('basics.location.city doit être une chaîne (facultatif).');
        if (basics.location.region !== undefined && !isString(basics.location.region)) {
          errors.push('basics.location.region doit être une chaîne.');
        }
        if (basics.location.countryCode !== undefined && !isString(basics.location.countryCode)) {
          errors.push('basics.location.countryCode doit être une chaîne.');
        }
      }
    }

    if (basics.profiles !== undefined) {
      if (!Array.isArray(basics.profiles)) {
        errors.push('basics.profiles doit être un tableau.');
      } else {
        basics.profiles.forEach((profile, index) => {
          if (!isObject(profile)) {
            errors.push(`basics.profiles[${index}] doit être un objet.`);
            return;
          }
          if (!isString(profile.network)) errors.push(`basics.profiles[${index}].network est requis.`);
          if (!isString(profile.url)) errors.push(`basics.profiles[${index}].url est requis.`);
        });
      }
    }
  }

  if (!isObject(data.skills)) {
    errors.push('skills doit être un objet { categories, expert? } (extension locale, pas le tableau JSON Resume).');
  } else {
    if (Array.isArray(data.skills)) {
      errors.push('skills ne peut pas être le tableau JSON Resume : utilisez skills.categories.');
    }
    const categories = data.skills.categories;
    if (!isObject(categories)) {
      errors.push('skills.categories doit être un objet nom → liste de compétences.');
    } else if (Object.keys(categories).length === 0) {
      errors.push('skills.categories ne doit pas être vide.');
    } else {
      Object.entries(categories).forEach(([name, skills]) => {
        checkStringArray(skills, `skills.categories["${name}"]`, errors);
      });
    }
    if (data.skills.expert !== undefined) {
      checkStringArray(data.skills.expert, 'skills.expert', errors);
    }
  }

  if (!Array.isArray(data.work) || data.work.length === 0) {
    errors.push('work doit être un tableau non vide.');
  } else {
    data.work.forEach((job, index) => {
      const label = `work[${index}]`;
      if (!isObject(job)) {
        errors.push(`${label} doit être un objet.`);
        return;
      }
      if (!isString(job.position) || !job.position.trim()) errors.push(`${label}.position est requis.`);
      if (!isString(job.name) || !job.name.trim()) errors.push(`${label}.name (société) est requis.`);
      if (job.location !== undefined && !isString(job.location)) errors.push(`${label}.location doit être une chaîne (facultatif).`);
      checkDate(job.startDate, `${label}.startDate`, errors);
      checkDate(job.endDate, `${label}.endDate`, errors, { allowEmpty: true });
      if (job.summary !== undefined && !isString(job.summary)) errors.push(`${label}.summary doit être une chaîne.`);
      if (job.highlights !== undefined) checkStringArray(job.highlights, `${label}.highlights`, errors);
    });
  }

  if (data.education !== undefined) {
    if (!Array.isArray(data.education)) {
      errors.push('education doit être un tableau.');
    } else {
      data.education.forEach((edu, index) => {
        const label = `education[${index}]`;
        if (!isObject(edu)) {
          errors.push(`${label} doit être un objet.`);
          return;
        }
        if (!isString(edu.institution)) errors.push(`${label}.institution est requis.`);
        if (edu.studyType !== undefined && !isString(edu.studyType)) errors.push(`${label}.studyType doit être une chaîne.`);
        if (edu.area !== undefined && !isString(edu.area)) errors.push(`${label}.area doit être une chaîne.`);
        if (edu.startDate !== undefined) checkDate(edu.startDate, `${label}.startDate`, errors, { allowEmpty: true });
        if (edu.endDate !== undefined) checkDate(edu.endDate, `${label}.endDate`, errors, { allowEmpty: true });
        if (edu.courses !== undefined) checkStringArray(edu.courses, `${label}.courses`, errors);
      });
    }
  }

  if (data.certificates !== undefined) {
    if (!Array.isArray(data.certificates)) {
      errors.push('certificates doit être un tableau.');
    } else {
      data.certificates.forEach((cert, index) => {
        if (!isObject(cert) || !isString(cert.name) || !isString(cert.issuer) || !isString(cert.date)) {
          errors.push(`certificates[${index}] doit avoir name, issuer et date (chaînes).`);
        }
      });
    }
  }

  if (data.languages !== undefined) {
    if (!Array.isArray(data.languages)) {
      errors.push('languages doit être un tableau.');
    } else {
      data.languages.forEach((lang, index) => {
        if (!isObject(lang) || !isString(lang.language) || !isString(lang.fluency)) {
          errors.push(`languages[${index}] doit avoir language et fluency (chaînes).`);
        }
      });
    }
  }

  if (data.interests !== undefined) {
    if (!Array.isArray(data.interests)) {
      errors.push('interests doit être un tableau.');
    } else {
      data.interests.forEach((interest, index) => {
        if (!isObject(interest) || !isString(interest.name)) {
          errors.push(`interests[${index}].name est requis.`);
          return;
        }
        if (interest.keywords !== undefined) checkStringArray(interest.keywords, `interests[${index}].keywords`, errors);
      });
    }
  }

  return errors;
}

module.exports = { validate };
