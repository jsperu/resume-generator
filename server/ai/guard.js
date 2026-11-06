/**
 * Keeps a model proposal inside the source facts.
 * Identity fields (employer, school, issuer, dates, contact, URLs) are copied
 * back from the source. A different order, a new entry, or a new number is rejected.
 */

const ASIDE = /je vais|je ne peux pas|sans inventer|données fournies|l'instruction|i will|i can't|i cannot|without inventing|provided data|the instruction/i;

function asList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === 'string' && item.trim() && !ASIDE.test(item))
    .map((item) => item.trim())
    .slice(0, 8);
}

function normalizeAnalysis(value) {
  const analysis = value && typeof value === 'object' ? value.analysis : null;
  const source = analysis && typeof analysis === 'object' ? analysis : {};
  return {
    strengths: asList(source.strengths),
    issues: asList(source.issues),
    atsGaps: asList(source.atsGaps),
    missingMetrics: asList(source.missingMetrics),
  };
}

function text(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function numbersIn(value, found = []) {
  if (typeof value === 'string') {
    const matches = value.match(/\d+(?:[.,]\d+)?/g);
    if (matches) found.push(...matches);
    return found;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => numbersIn(item, found));
    return found;
  }
  if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => numbersIn(item, found));
  }
  return found;
}

function numbersStayKnown(source, proposal) {
  const available = numbersIn(source);
  for (const token of numbersIn(proposal)) {
    const index = available.indexOf(token);
    if (index === -1) return false;
    available.splice(index, 1);
  }
  return true;
}

function sameLength(source, proposal, label) {
  if (!Array.isArray(proposal) || proposal.length !== source.length) {
    return `${label} : le nombre d'entrées doit rester identique.`;
  }
  return null;
}

function alignStrings(source, proposal, label) {
  const error = sameLength(source, proposal, label);
  if (error) return { error };
  return { value: source.map((item, index) => text(proposal[index], item)) };
}

function alignWorkItem(source, proposal) {
  if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal)) {
    return { error: 'Expérience invalide.' };
  }
  if (text(proposal.name) !== text(source.name) || text(proposal.startDate) !== text(source.startDate)) {
    return { error: 'Une expérience ne peut pas changer d’employeur, de date de début, ni de place.' };
  }
  const highlights = alignStrings(source.highlights || [], proposal.highlights, 'Puces');
  if (highlights.error) return highlights;
  return {
    value: {
      position: text(proposal.position, source.position),
      name: source.name,
      location: text(proposal.location, source.location || ''),
      startDate: source.startDate,
      endDate: source.endDate,
      summary: text(proposal.summary, source.summary || ''),
      highlights: highlights.value,
    },
  };
}

function alignWork(source, proposal) {
  const items = Array.isArray(source) ? source : [];
  const error = sameLength(items, proposal, 'Expériences');
  if (error) return { error };
  const value = [];
  for (let index = 0; index < items.length; index += 1) {
    const aligned = alignWorkItem(items[index], proposal[index]);
    if (aligned.error) return aligned;
    value.push(aligned.value);
  }
  return { value };
}

function alignEducationItem(source, proposal) {
  if (!proposal || typeof proposal !== 'object') return { error: 'Formation invalide.' };
  if (text(proposal.institution) !== text(source.institution) || text(proposal.startDate) !== text(source.startDate)) {
    return { error: 'Une formation ne peut pas changer d’établissement, de date de début, ni de place.' };
  }
  const courses = alignStrings(source.courses || [], proposal.courses, 'Cours');
  if (courses.error) return courses;
  return {
    value: {
      institution: source.institution,
      studyType: text(proposal.studyType, source.studyType || ''),
      area: text(proposal.area, source.area || ''),
      startDate: source.startDate,
      endDate: source.endDate,
      courses: courses.value,
    },
  };
}

function alignEducation(source, proposal) {
  const items = Array.isArray(source) ? source : [];
  const error = sameLength(items, proposal, 'Formations');
  if (error) return { error };
  const value = [];
  for (let index = 0; index < items.length; index += 1) {
    const aligned = alignEducationItem(items[index], proposal[index]);
    if (aligned.error) return aligned;
    value.push(aligned.value);
  }
  return { value };
}

function alignProfile(source, proposal) {
  if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal)) return { error: 'Profil invalide.' };
  const profiles = Array.isArray(source.profiles) ? source.profiles : [];
  const echoed = Array.isArray(proposal.profiles) && proposal.profiles.length === profiles.length;
  return {
    value: {
      name: text(proposal.name, source.name),
      label: text(proposal.label, source.label),
      email: source.email,
      phone: source.phone,
      url: source.url,
      summary: text(proposal.summary, source.summary),
      location: {
        postalCode: source.location?.postalCode || '',
        city: text(proposal.location?.city, source.location?.city || ''),
        region: text(proposal.location?.region, source.location?.region || ''),
        countryCode: source.location?.countryCode || '',
      },
      profiles: profiles.map((item, index) => ({
        network: echoed ? text(proposal.profiles[index]?.network, item.network) : (item.network || ''),
        url: item.url || '',
        ...(item.username !== undefined ? { username: item.username } : {}),
      })),
    },
  };
}

function alignSkills(source, proposal) {
  if (!proposal || typeof proposal !== 'object' || !proposal.categories || typeof proposal.categories !== 'object' || Array.isArray(proposal.categories)) {
    return { error: 'Compétences invalides.' };
  }
  const sourceCategories = source.categories && typeof source.categories === 'object' ? source.categories : {};
  const sourceKeys = Object.keys(sourceCategories);
  const proposalKeys = Object.keys(proposal.categories);
  if (sourceKeys.length !== proposalKeys.length || sourceKeys.some((key, index) => key !== proposalKeys[index])) {
    return { error: 'Les catégories de compétences ne peuvent pas être ajoutées, retirées ou réordonnées.' };
  }
  const expert = alignStrings(source.expert || [], proposal.expert, 'Expert');
  if (expert.error) return expert;
  const categories = {};
  for (const key of sourceKeys) {
    const skills = alignStrings(sourceCategories[key] || [], proposal.categories[key], key);
    if (skills.error) return skills;
    categories[key] = skills.value;
  }
  return { value: { expert: expert.value, categories } };
}

function alignCertificates(source, proposal) {
  const items = Array.isArray(source) ? source : [];
  const error = sameLength(items, proposal, 'Certifications');
  if (error) return { error };
  const value = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = proposal[index];
    if (!item || text(item.issuer) !== text(items[index].issuer) || text(item.date) !== text(items[index].date)) {
      return { error: 'Une certification ne peut pas changer d’organisme, de date, ni de place.' };
    }
    value.push({
      name: text(item.name, items[index].name),
      issuer: items[index].issuer,
      date: items[index].date,
    });
  }
  return { value };
}

function alignLanguages(source, proposal) {
  const items = Array.isArray(source) ? source : [];
  const error = sameLength(items, proposal, 'Langues');
  if (error) return { error };
  return {
    value: items.map((item, index) => ({
      language: text(proposal[index]?.language, item.language),
      fluency: text(proposal[index]?.fluency, item.fluency),
    })),
  };
}

function alignInterests(source, proposal) {
  const items = Array.isArray(source) ? source : [];
  const error = sameLength(items, proposal, 'Centres d’intérêt');
  if (error) return { error };
  const value = [];
  for (let index = 0; index < items.length; index += 1) {
    const keywords = alignStrings(items[index].keywords || [], proposal[index]?.keywords, 'Mots-clés');
    if (keywords.error) return keywords;
    value.push({
      name: text(proposal[index]?.name, items[index].name),
      keywords: keywords.value,
    });
  }
  return { value };
}

function align(section, source, proposal) {
  if (section === 'profile') return alignProfile(source, proposal);
  if (section === 'tagline') {
    if (!proposal || typeof proposal !== 'object') return { error: 'Accroche invalide.' };
    return { value: { tagline: text(proposal.tagline, source.tagline || '') } };
  }
  if (section === 'skills') return alignSkills(source, proposal);
  if (section === 'work') return alignWork(source, proposal);
  if (section === 'workItem') return alignWorkItem(source, proposal);
  if (section === 'education') return alignEducation(source, proposal);
  if (section === 'certificates') return alignCertificates(source, proposal);
  if (section === 'languages') return alignLanguages(source, proposal);
  if (section === 'interests') return alignInterests(source, proposal);
  return { error: 'Section inconnue.' };
}

function checkProposal(section, source, modelOutput) {
  if (!modelOutput || typeof modelOutput !== 'object' || !('proposal' in modelOutput)) {
    return { ok: false, error: 'JSON sans proposal.' };
  }
  const aligned = align(section, source, modelOutput.proposal);
  if (aligned.error) return { ok: false, error: aligned.error };
  if (!numbersStayKnown(source, aligned.value)) {
    return { ok: false, error: 'La proposition ajoute un chiffre qui n’est pas dans le texte d’origine.' };
  }
  return {
    ok: true,
    analysis: normalizeAnalysis(modelOutput),
    proposal: aligned.value,
  };
}

module.exports = { checkProposal, numbersIn };
