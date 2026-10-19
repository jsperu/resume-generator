/**
 * Analyse heuristique d'un CV en Markdown.
 * Les titres deviennent des sections, les listes des puces, les lignes de contact
 * sont détectées (e-mail, téléphone, liens). Le résultat est une structure proche
 * de JSON Resume, ensuite normalisée comme n'importe quel import : les champs
 * restent à vérifier par l'utilisateur, ce que le dialogue d'adaptation signale.
 *
 * Aucune dépendance. Ce qui n'est pas reconnu est signalé (sections ignorées)
 * plutôt que deviné.
 */

const MONTHS = new Map([
  // français
  ['janvier', 1], ['janv', 1], ['fevrier', 2], ['fevr', 2], ['fev', 2], ['mars', 3],
  ['avril', 4], ['avr', 4], ['mai', 5], ['juin', 6], ['juillet', 7], ['juil', 7],
  ['aout', 8], ['septembre', 9], ['sept', 9], ['octobre', 10], ['oct', 10],
  ['novembre', 11], ['nov', 11], ['decembre', 12], ['dec', 12],
  // anglais
  ['january', 1], ['jan', 1], ['february', 2], ['feb', 2], ['march', 3], ['mar', 3],
  ['april', 4], ['apr', 4], ['may', 5], ['june', 6], ['jun', 6], ['july', 7], ['jul', 7],
  ['august', 8], ['aug', 8], ['september', 9], ['sep', 9], ['october', 10],
  ['november', 11], ['december', 12],
]);

const PRESENT_WORDS = new Set([
  'present', 'presente', 'now', 'aujourdhui', 'actuel', 'actuelle', 'actuellement', 'en cours',
]);

const PRESENT_PATTERN = String.raw`(?:pr[ée]sent|now|aujourd'?hui|actuel(?:le)?(?:ment)?|en cours)`;

const DEFAULT_CATEGORY = { fr: 'Compétences', en: 'Skills' };

const SECTION_MATCHERS = [
  ['summary', /profil|profil professionnel|about|resume|summary|presentation|a propos/],
  ['work', /experience|experiences|parcours|emploi|carriere|career|work/],
  ['education', /formation|formations|education|etudes|diplome|diplomes|academic/],
  ['skills', /competence|competences|skill|skills|technolog|expertise/],
  ['languages', /langue|langues|language|languages/],
  ['certificates', /certificat|certificats|certification|certifications|certificate|certificates/],
  ['interests', /interet|interets|interest|interests|loisir|loisirs|hobby|hobbies/],
];

function stripAccents(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function cleanInline(value) {
  return String(value).replace(/\*\*|__|`/g, '').trim();
}

function pad(number) {
  return String(number).padStart(2, '0');
}

function heading(line) {
  const match = line.match(/^(#{1,6})\s+(.*\S)\s*$/);
  if (!match) return null;
  return { level: match[1].length, text: cleanInline(match[2]) };
}

function bullet(line) {
  const match = line.match(/^\s*[-*+•]\s+(.*\S)\s*$/);
  return match ? cleanInline(match[1]) : null;
}

function matchSection(title) {
  const key = stripAccents(cleanInline(title).toLowerCase()).replace(/[.:#*_`]/g, '').replace(/\s+/g, ' ').trim();
  for (const [type, pattern] of SECTION_MATCHERS) {
    if (pattern.test(key)) return type;
  }
  return null;
}

/** Lit un jeton de date : { kind: 'date', value: 'AAAA[-MM]' } ou { kind: 'present' }. */
function readDateToken(raw) {
  const clean = stripAccents(String(raw).trim().toLowerCase()).replace(/['’]/g, '').replace(/\./g, '');
  if (!clean) return null;
  if (PRESENT_WORDS.has(clean)) return { kind: 'present' };

  let match = clean.match(/^(\d{4})-(\d{1,2})$/);
  if (match) return { kind: 'date', value: `${match[1]}-${pad(Number(match[2]))}` };
  match = clean.match(/^(\d{1,2})\/(\d{4})$/);
  if (match) return { kind: 'date', value: `${match[2]}-${pad(Number(match[1]))}` };
  match = clean.match(/^([a-z]+)\s+(\d{4})$/);
  if (match) {
    const month = MONTHS.get(match[1]);
    if (month) return { kind: 'date', value: `${match[2]}-${pad(month)}` };
  }
  match = clean.match(/^(\d{4})$/);
  if (match) return { kind: 'date', value: match[1] };
  return null;
}

const DATE_TOKEN = String.raw`(?:\d{4}-\d{1,2}|\d{1,2}\/\d{4}|[A-Za-zÀ-ÿ]+\.?\s+\d{4}|\d{4})`;
const RANGE_RE = new RegExp(`(${DATE_TOKEN})\\s*(?:-|to|au|à)\\s*(${DATE_TOKEN}|${PRESENT_PATTERN})`, 'i');
const SINGLE_RE = new RegExp(`(?:^|\\s)(${DATE_TOKEN})\\s*$`);

/**
 * Cherche une période dans une ligne : renvoie { startDate, endDate, rest }
 * où `rest` est le texte restant (lieu, société…), ou null.
 */
function readRange(rawLine) {
  const line = String(rawLine).replace(/[–—]/g, '-').trim();
  if (!line) return null;

  const range = line.match(RANGE_RE);
  if (range) {
    const start = readDateToken(range[1]);
    const endToken = stripAccents(range[2].toLowerCase()).replace(/['’]/g, '').replace(/\./g, '');
    if (start && start.kind === 'date') {
      const end = PRESENT_WORDS.has(endToken)
        ? { kind: 'present' }
        : readDateToken(range[2]);
      if (end && (end.kind === 'present' || end.kind === 'date')) {
        const rest = cleanInline(line.slice(0, range.index).concat(' ', line.slice(range.index + range[0].length)));
        return {
          startDate: start.value,
          endDate: end.kind === 'date' ? end.value : '',
          rest: rest.replace(/^[\s·,|—–-]+|[\s·,|—–-]+$/g, ''),
        };
      }
    }
    return null;
  }

  const single = line.match(SINGLE_RE);
  if (single) {
    const date = readDateToken(single[1]);
    if (date && date.kind === 'date') {
      return { startDate: date.value, endDate: date.value, rest: cleanInline(line.slice(0, single.index || 0)) };
    }
  }
  return null;
}

/** « Nom — Ville », « Nom | Ville », « Nom - Ville » → { head, tail }. */
function splitMeta(text) {
  const parts = cleanInline(text)
    .split(/\s+[—–·|]\s+|\s+-\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) return { head: cleanInline(text), tail: '' };
  return { head: parts[0], tail: parts.slice(1).join(' · ') };
}

function splitList(text) {
  return cleanInline(text)
    .split(/[,;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const URL_RE = /https?:\/\/[^\s)>\]"']+/g;
const PHONE_RE = /(\+?\(?\d[\d\s().-]{7,}\d)/;

function networkOf(url) {
  const lower = url.toLowerCase();
  if (lower.includes('linkedin.com')) return 'LinkedIn';
  if (lower.includes('github.com')) return 'GitHub';
  if (lower.includes('gitlab.com')) return 'GitLab';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'X';
  return '';
}

/**
 * @param {string} text contenu Markdown du CV
 * @param {{ lang?: 'fr'|'en' }} [options]
 * @returns {{ data: object, sections: string[], ignored: string[], empty: boolean }}
 */
function parseMarkdown(text, options = {}) {
  const lang = options.lang === 'en' ? 'en' : 'fr';
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');

  const basics = {
    name: '',
    label: '',
    tagline: '',
    email: '',
    phone: '',
    url: '',
    summary: '',
    location: { postalCode: '', city: '', region: '', countryCode: '' },
    profiles: [],
  };
  const skills = { categories: {} };
  const work = [];
  const education = [];
  const certificates = [];
  const languages = [];
  const interests = [];

  const sections = [];
  const ignored = [];
  const introLines = [];
  const summaryLines = [];

  let section = null;
  let introDone = false;
  let job = null;
  let study = null;

  const defaultCategory = DEFAULT_CATEGORY[lang];

  function pushHighlight(target, value) {
    if (target && value) target.highlights.push(value);
  }

  function handleContact(line) {
    let matched = false;
    const email = line.match(EMAIL_RE);
    if (email && !basics.email) {
      basics.email = email[0];
      matched = true;
    }
    const urls = line.match(URL_RE) || [];
    urls.forEach((url) => {
      matched = true;
      const network = networkOf(url);
      if (network) {
        if (!basics.profiles.some((profile) => profile.url === url)) {
          basics.profiles.push({ network, url });
        }
      } else if (!basics.url) {
        basics.url = url;
      }
    });
    const withoutLinks = line.replace(URL_RE, '').replace(EMAIL_RE, '');
    const phone = withoutLinks.match(PHONE_RE);
    if (phone && !basics.phone && (phone[1].replace(/\D/g, '').length >= 8)) {
      basics.phone = phone[1].trim();
      matched = true;
    }
    return matched;
  }

  function openWork(headingText) {
    const { head, tail } = splitMeta(headingText);
    job = { position: head, name: tail, location: '', startDate: '', endDate: '', summary: '', highlights: [] };
    work.push(job);
  }

  function openStudy(headingText) {
    const { head, tail } = splitMeta(headingText);
    study = { institution: tail, studyType: head, area: '', startDate: '', endDate: '', courses: [] };
    education.push(study);
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const title = heading(line);
    if (title) {
      if (title.level === 1) {
        if (!basics.name) basics.name = title.text;
        continue;
      }
      if (title.level === 2) {
        introDone = true;
        const type = matchSection(title.text);
        if (type) {
          section = type;
          sections.push(title.text);
        } else {
          section = null;
          ignored.push(title.text);
        }
        continue;
      }
      // H3+ : entrée de la section courante
      if (section === 'work') openWork(title.text);
      else if (section === 'education') openStudy(title.text);
      continue;
    }

    const item = bullet(line);

    if (!section) {
      if (!introDone && !item) {
        if (handleContact(line)) continue;
        introLines.push(line);
      }
      continue;
    }

    if (section === 'summary') {
      if (!item) summaryLines.push(cleanInline(line));
      continue;
    }

    if (section === 'work') {
      if (item) {
        pushHighlight(job, item);
        continue;
      }
      const range = readRange(line);
      if (range && job && !job.startDate) {
        job.startDate = range.startDate;
        job.endDate = range.endDate;
        if (range.rest && !job.location && !basics.location.city && range.rest !== job.name) {
          job.location = range.rest;
        }
        continue;
      }
      if (!job) {
        openWork(line);
        continue;
      }
      if (!job.name) {
        const meta = splitMeta(line);
        job.name = meta.head;
        if (meta.tail && !job.location) job.location = meta.tail;
        continue;
      }
      job.summary = job.summary ? `${job.summary} ${cleanInline(line)}` : cleanInline(line);
      continue;
    }

    if (section === 'education') {
      if (item) {
        study?.courses.push(item);
        continue;
      }
      const range = readRange(line);
      if (range && study && !study.startDate) {
        study.startDate = range.startDate;
        study.endDate = range.endDate;
        if (range.rest && !study.institution) study.institution = range.rest;
        continue;
      }
      if (!study) {
        openStudy(line);
        continue;
      }
      if (!study.institution) {
        study.institution = splitMeta(line).head;
        continue;
      }
      if (!study.area) {
        study.area = cleanInline(line);
        continue;
      }
      continue;
    }

    if (section === 'skills') {
      const content = item ?? cleanInline(line);
      const colon = content.match(/^([^:]{1,40}):\s*(.+)$/);
      if (colon) {
        const name = colon[1].trim();
        skills.categories[name] = splitList(colon[2]);
      } else {
        skills.categories[defaultCategory] = [
          ...(skills.categories[defaultCategory] || []),
          ...splitList(content),
        ];
      }
      continue;
    }

    if (section === 'languages') {
      const content = item ?? cleanInline(line);
      const parts = content.split(/\s*[—–:]\s*/).map((part) => part.trim()).filter(Boolean);
      if (parts.length >= 2) languages.push({ language: parts[0], fluency: parts.slice(1).join(' ') });
      else if (parts.length === 1) languages.push({ language: parts[0], fluency: '' });
      continue;
    }

    if (section === 'certificates') {
      const content = item ?? cleanInline(line);
      const year = content.match(/\b(19|20)\d{2}\b(?![\s\S]*\b(19|20)\d{2}\b)/);
      const date = year ? year[0] : '';
      const withoutDate = date ? content.replace(date, '').replace(/[\s,·—–-]+$/, '') : content;
      const meta = splitMeta(withoutDate);
      certificates.push({ name: meta.head, issuer: meta.tail.replace(/^\s*[,·—–-]\s*/, ''), date });
      continue;
    }

    if (section === 'interests') {
      const content = item ?? cleanInline(line);
      const colon = content.match(/^([^:]{1,60}):\s*(.+)$/);
      if (colon) interests.push({ name: colon[1].trim(), keywords: splitList(colon[2]) });
      else interests.push({ name: content, keywords: [] });
    }
  }

  // Titre / accroche : première ligne d'introduction courte, « Intitulé — Ville ».
  if (introLines.length > 0) {
    const first = introLines[0];
    const meta = splitMeta(first);
    if (first.length <= 120) {
      basics.label = meta.head;
      if (meta.tail && !basics.location.city) basics.location.city = meta.tail;
      introLines.shift();
    }
  }

  const summaryParts = summaryLines.length > 0 ? summaryLines : introLines;
  basics.summary = summaryParts.join('\n').trim();

  const empty = !basics.name
    && !basics.summary
    && work.length === 0
    && education.length === 0
    && Object.keys(skills.categories).length === 0
    && languages.length === 0
    && certificates.length === 0
    && interests.length === 0;

  return {
    data: {
      basics,
      skills,
      work,
      education,
      certificates,
      languages,
      interests,
    },
    sections,
    ignored,
    empty,
  };
}

module.exports = { parseMarkdown, readRange, readDateToken };
