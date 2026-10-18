/**
 * Adapte un fichier JSON Resume au format attendu par le rendu.
 *
 * Le rendu suit JSON Resume pour basics, work, education, certificates,
 * languages et interests. Deux différences structurelles subsistent :
 * skills est un objet { expert, categories } au lieu du tableau officiel,
 * et basics.tagline est une extension locale. normalizeResume() convertit le
 * tableau skills en catégories, déduit l'accroche, complète les champs
 * optionnels et signale chaque adaptation dans `repairs`.
 *
 * Aucune donnée inventée : les valeurs absentes restent vides, les blocs non
 * rendus (projects, awards…) sont signalés puis écartés.
 */

const DEFAULT_CATEGORY = { fr: 'Compétences', en: 'Skills' };

// Blocs du schéma officiel que le rendu ne sait pas afficher.
const IGNORED_SECTIONS = ['projects', 'volunteer', 'awards', 'publications', 'references'];

const EXPERT_RE = /^(expert|experte|senior|master|maitrise|excellent|lead|principal)$/;

const MONTHS = {
  jan: 1, janv: 1, janvier: 1,
  feb: 2, fev: 2, fevr: 2, fevrier: 2,
  mar: 3, mars: 3,
  apr: 4, avr: 4, avril: 4,
  may: 5, mai: 5,
  jun: 6, juin: 6,
  jul: 7, juil: 7, juillet: 7,
  aug: 8, aout: 8,
  sep: 9, sept: 9, septembre: 9,
  oct: 10, octobre: 10,
  nov: 11, novembre: 11,
  dec: 12, decembre: 12,
};

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function text(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map(text).filter(Boolean);
}

function unique(values) {
  return [...new Set(values)];
}

function stripAccents(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function monthNumber(word) {
  const key = stripAccents(word).replace(/[^a-z]/g, '');
  for (let length = key.length; length >= 3; length -= 1) {
    const prefix = key.slice(0, length);
    if (MONTHS[prefix]) return MONTHS[prefix];
  }
  return 0;
}

/**
 * Ramène une date au format local YYYY, YYYY-MM ou YYYY-MM-DD.
 * Une valeur non reconnue est conservée telle quelle : l'export la signalera.
 */
function normalizeDate(value) {
  const raw = text(value);
  if (!raw) return { value: '', changed: false };

  let match = raw.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/);
  if (match) {
    const year = match[1];
    if (!match[2]) return { value: year, changed: raw !== year };
    const month = pad(clamp(Number(match[2]), 1, 12));
    if (!match[3]) {
      const next = `${year}-${month}`;
      return { value: next, changed: raw !== next };
    }
    const next = `${year}-${month}-${pad(clamp(Number(match[3]), 1, 31))}`;
    return { value: next, changed: raw !== next };
  }

  match = raw.match(/^(\d{1,2})[-/.](\d{4})$/);
  if (match) {
    return { value: `${match[2]}-${pad(clamp(Number(match[1]), 1, 12))}`, changed: true };
  }

  match = raw.match(/^([\p{L}.]+)\.?\s+(\d{4})$/u);
  if (match) {
    const month = monthNumber(match[1]);
    if (month) return { value: `${match[2]}-${pad(month)}`, changed: true };
  }

  match = raw.match(/^(\d{4})\s+([\p{L}.]+)\.?$/u);
  if (match) {
    const month = monthNumber(match[2]);
    if (month) return { value: `${match[1]}-${pad(month)}`, changed: true };
  }

  return { value: raw, changed: false };
}

function isExpertLevel(level) {
  if (!level) return false;
  return EXPERT_RE.test(stripAccents(level).replace(/[^a-z\s]/g, ' ').trim());
}

function blankResume() {
  return {
    basics: {
      name: '',
      label: '',
      tagline: '',
      email: '',
      phone: '',
      url: '',
      summary: '',
      location: { postalCode: '', city: '', region: '', countryCode: '' },
      profiles: [],
    },
    skills: { expert: [], categories: {} },
    work: [],
    education: [],
    certificates: [],
    languages: [],
    interests: [],
  };
}

/** Collecte les adaptations sans doublon : un code, un compteur, des libellés. */
function createRepairLog() {
  const order = [];
  const byCode = new Map();
  return {
    add(code, extra = {}) {
      const current = byCode.get(code);
      if (current) {
        current.count = (current.count || 0) + (extra.count || 0);
        if (extra.items) current.items = unique([...(current.items || []), ...extra.items]);
        return;
      }
      const entry = { code };
      if (extra.count) entry.count = extra.count;
      if (extra.items) entry.items = unique(extra.items);
      byCode.set(code, entry);
      order.push(code);
    },
    list() {
      return order.map((code) => byCode.get(code));
    },
  };
}

/**
 * Convertit le tableau skills de JSON Resume en catégories locales.
 * Les entrées avec keywords donnent une catégorie par intitulé ; les entrées
 * seules sont regroupées par niveau. Le niveau Expert alimente skills.expert.
 */
function convertSkillsArray(items, lang) {
  const categories = {};
  const expert = [];
  const levels = [];
  const fallback = DEFAULT_CATEGORY[lang];

  function add(categoryName, skills) {
    const name = text(categoryName) || fallback;
    if (!categories[name]) categories[name] = [];
    skills.forEach((skill) => {
      if (skill && !categories[name].includes(skill)) categories[name].push(skill);
    });
  }

  items.forEach((item) => {
    if (typeof item === 'string') {
      const skill = text(item);
      if (skill) add('', [skill]);
      return;
    }
    if (!isObject(item)) return;

    const name = text(item.name);
    const level = text(item.level);
    if (level && !levels.includes(level)) levels.push(level);
    const keywords = stringList(item.keywords);
    const expertLevel = isExpertLevel(level);

    if (keywords.length) {
      add(name, keywords);
      if (expertLevel) expert.push(...keywords);
    } else if (name) {
      add(level, [name]);
      if (expertLevel) expert.push(name);
    }
  });

  return { skills: { expert: unique(expert), categories }, levels };
}

function normalizeProfiles(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isObject)
    .map((profile) => {
      const next = { network: text(profile.network), url: text(profile.url) };
      const username = text(profile.username);
      if (username) next.username = username;
      return next;
    })
    .filter((profile) => profile.network || profile.url);
}

/**
 * @param {unknown} input contenu brut du fichier
 * @param {{ lang?: 'fr'|'en' }} [options] langue du CV, pour les libellés de repli
 * @returns {{ data: object, source: 'json-resume'|'local'|'unknown', repairs: Array, errors: Array }}
 */
function normalizeResume(input, options = {}) {
  const lang = options.lang === 'en' ? 'en' : 'fr';
  const repairs = createRepairLog();
  const errors = [];
  const data = blankResume();

  if (!isObject(input)) {
    errors.push({ code: 'root' });
    return { data, source: 'unknown', repairs: repairs.list(), errors };
  }

  const hasResumeSection = ['basics', 'work', 'education', 'skills', 'certificates', 'languages', 'interests']
    .some((key) => isObject(input[key]) || Array.isArray(input[key]));
  if (!hasResumeSection) {
    errors.push({ code: 'not-resume' });
    return { data, source: 'unknown', repairs: repairs.list(), errors };
  }

  const source = Array.isArray(input.skills)
    || (typeof input.$schema === 'string' && /jsonresume/i.test(input.$schema))
    ? 'json-resume'
    : 'local';
  if (source === 'json-resume') repairs.add('json-resume');

  const srcBasics = isObject(input.basics) ? input.basics : {};
  data.basics.name = text(srcBasics.name);
  if (!data.basics.name) repairs.add('name-missing');
  data.basics.label = text(srcBasics.label);
  data.basics.email = text(srcBasics.email);
  data.basics.phone = text(srcBasics.phone);
  data.basics.url = text(srcBasics.url);
  data.basics.summary = text(srcBasics.summary);

  if (typeof srcBasics.location === 'string' && srcBasics.location.trim()) {
    data.basics.location.city = srcBasics.location.trim();
    repairs.add('location-string');
  } else if (isObject(srcBasics.location)) {
    data.basics.location = {
      postalCode: text(srcBasics.location.postalCode),
      city: text(srcBasics.location.city),
      region: text(srcBasics.location.region),
      countryCode: text(srcBasics.location.countryCode),
    };
  }

  data.basics.tagline = text(srcBasics.tagline);
  if (!data.basics.tagline) {
    const derived = [data.basics.location.city, data.basics.location.region].filter(Boolean).join(' · ');
    if (derived) {
      data.basics.tagline = derived;
      repairs.add('tagline-derived');
    } else {
      repairs.add('tagline-missing');
    }
  }

  data.basics.profiles = normalizeProfiles(srcBasics.profiles);

  if (Array.isArray(input.skills)) {
    const converted = convertSkillsArray(input.skills, lang);
    data.skills = converted.skills;
    repairs.add('skills-array', { count: Object.keys(converted.skills.categories).length });
    if (converted.levels.length) {
      repairs.add('skills-levels', { items: converted.levels, count: converted.skills.expert.length });
    }
  } else if (isObject(input.skills)) {
    const categories = {};
    if (isObject(input.skills.categories)) {
      Object.entries(input.skills.categories).forEach(([name, skills]) => {
        categories[text(name) || DEFAULT_CATEGORY[lang]] = stringList(skills);
      });
    }
    data.skills = { expert: stringList(input.skills.expert), categories };
  }

  if (Array.isArray(input.work)) {
    data.work = input.work.filter(isObject).map((job) => {
      const { company, organization, role, title, start, end, ...rest } = job;
      let name = text(job.name);
      if (!name) {
        const alias = text(company) || text(organization);
        if (alias) {
          name = alias;
          repairs.add('work-company', { count: 1 });
        }
      }
      const startDate = normalizeDate(job.startDate !== undefined ? job.startDate : start);
      const endDate = normalizeDate(job.endDate !== undefined ? job.endDate : end);
      if (startDate.changed) repairs.add('date-normalized', { count: 1 });
      if (endDate.changed) repairs.add('date-normalized', { count: 1 });
      return {
        ...rest,
        position: text(job.position) || text(role) || text(title),
        name,
        location: text(job.location),
        startDate: startDate.value,
        endDate: endDate.value,
        summary: text(job.summary),
        highlights: stringList(job.highlights),
      };
    });
  }

  if (Array.isArray(input.education)) {
    data.education = input.education.filter(isObject).map((edu) => {
      const { degree, start, end, ...rest } = edu;
      const startDate = normalizeDate(edu.startDate !== undefined ? edu.startDate : start);
      const endDate = normalizeDate(edu.endDate !== undefined ? edu.endDate : end);
      if (startDate.changed) repairs.add('date-normalized', { count: 1 });
      if (endDate.changed) repairs.add('date-normalized', { count: 1 });
      return {
        ...rest,
        institution: text(edu.institution),
        studyType: text(edu.studyType) || text(degree),
        area: text(edu.area),
        startDate: startDate.value,
        endDate: endDate.value,
        courses: stringList(edu.courses),
      };
    });
  }

  if (Array.isArray(input.certificates)) {
    data.certificates = input.certificates.filter(isObject).map((cert) => ({
      name: text(cert.name),
      issuer: text(cert.issuer),
      date: text(cert.date),
    }));
  }

  if (Array.isArray(input.languages)) {
    data.languages = input.languages.filter(isObject).map((item) => ({
      language: text(item.language),
      fluency: text(item.fluency) || text(item.level),
    }));
  }

  if (Array.isArray(input.interests)) {
    data.interests = input.interests.filter(isObject).map((item) => ({
      name: text(item.name),
      keywords: stringList(item.keywords),
    }));
  }

  IGNORED_SECTIONS.forEach((key) => {
    if (Array.isArray(input[key]) && input[key].length) repairs.add('ignored-sections', { items: [key] });
  });

  return { data, source, repairs: repairs.list(), errors };
}

/** Messages français pour la CLI. L'éditeur traduit les codes de son côté. */
function describeRepairs(repairs) {
  const lines = [];
  repairs.forEach((repair) => {
    switch (repair.code) {
      case 'json-resume':
        lines.push('format JSON Resume détecté, converti au format local');
        break;
      case 'skills-array':
        lines.push(`skills : tableau JSON Resume converti en ${repair.count || 0} catégorie(s)`);
        break;
      case 'skills-levels':
        lines.push(`niveaux repris (${(repair.items || []).join(', ')}) : ${repair.count || 0} compétence(s) Expert mises en avant`);
        break;
      case 'date-normalized':
        lines.push(`${repair.count || 0} date(s) reformatée(s) en AAAA ou AAAA-MM`);
        break;
      case 'tagline-derived':
        lines.push('accroche absente : déduite de la localisation');
        break;
      case 'tagline-missing':
        lines.push('accroche absente : à compléter dans l’éditeur');
        break;
      case 'name-missing':
        lines.push('nom absent : à compléter dans l’éditeur');
        break;
      case 'location-string':
        lines.push('localisation en texte libre reprise comme ville');
        break;
      case 'work-company':
        lines.push(`${repair.count || 0} poste(s) avec « company » repris comme société`);
        break;
      case 'ignored-sections':
        lines.push(`sections non rendues ignorées (${(repair.items || []).join(', ')})`);
        break;
      default:
        lines.push(`adaptation ${repair.code}`);
    }
  });
  return lines;
}

module.exports = {
  normalizeResume,
  normalizeDate,
  convertSkillsArray,
  describeRepairs,
  IGNORED_SECTIONS,
};
