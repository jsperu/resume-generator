const { loadI18n, formatPeriod } = require('./render');

function text(value) {
  return typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '';
}

function escapeMd(value) {
  return text(value).replace(/[\\`*_{}[\]#]/g, '\\$&');
}

function join(parts, separator) {
  return parts.map(text).filter(Boolean).join(separator);
}

function skillLine(name, skills, expert) {
  const rendered = (Array.isArray(skills) ? skills : []).map((skill) => {
    const label = escapeMd(skill);
    return Array.isArray(expert) && expert.includes(skill) ? `**${label}**` : label;
  });
  if (!rendered.length) return '';
  return `**${escapeMd(name)} :** ${rendered.join(', ')}`;
}

function bullets(items) {
  return (Array.isArray(items) ? items : [])
    .map(text)
    .filter(Boolean)
    .map((item) => `- ${escapeMd(item)}`)
    .join('\n');
}

function toMarkdown(data, lang) {
  const i18n = loadI18n(lang === 'en' ? 'en' : 'fr');
  const basics = data.basics || {};
  const location = basics.location || {};
  const parts = [];

  parts.push(`# ${escapeMd(basics.name)}`);
  if (text(basics.label)) parts.push(escapeMd(basics.label));
  if (text(basics.tagline)) parts.push(escapeMd(basics.tagline));

  const place = join([location.postalCode, location.city], ' ');
  if (place) parts.push(escapeMd(place));

  const contact = [];
  if (text(basics.phone)) contact.push(escapeMd(basics.phone));
  if (text(basics.email)) contact.push(escapeMd(basics.email));
  if (text(basics.url)) {
    const display = escapeMd(basics.url.replace(/^https?:\/\//, ''));
    contact.push(`[${display}](${text(basics.url)})`);
  }
  if (contact.length) parts.push(contact.join(' · '));

  const profiles = (basics.profiles || [])
    .filter((profile) => text(profile.network) || text(profile.url))
    .map((profile) => `- ${escapeMd(profile.network)}${text(profile.url) ? `: ${text(profile.url)}` : ''}`);
  if (profiles.length) parts.push(profiles.join('\n'));

  if (text(basics.summary)) parts.push(escapeMd(basics.summary));

  const categories = data.skills && data.skills.categories ? data.skills.categories : {};
  const skills = Object.entries(categories)
    .map(([name, items]) => skillLine(name, items, data.skills.expert))
    .filter(Boolean)
    .join('\n\n');
  if (skills) parts.push(`## ${i18n.sections.skills}\n\n${skills}`);

  const work = (data.work || []).map((job) => {
    const lines = [`### ${escapeMd(job.position)}`];
    const meta = join([
      escapeMd(job.name),
      escapeMd(job.location),
      formatPeriod(job.startDate, job.endDate, i18n),
    ], ' | ');
    if (meta) lines.push(meta);
    if (text(job.summary)) lines.push(escapeMd(job.summary));
    const highlights = bullets(job.highlights);
    if (highlights) lines.push(highlights);
    return lines.join('\n\n');
  }).join('\n\n');
  if (work) parts.push(`## ${i18n.sections.experience}\n\n${work}`);

  const education = (data.education || []).map((item) => {
    const title = join([item.studyType, item.area], ' - ');
    const lines = [`### ${escapeMd(title || item.institution)}`];
    if (text(item.institution) && title) lines.push(escapeMd(item.institution));
    if (text(item.startDate) || text(item.endDate)) lines.push(formatPeriod(item.startDate, item.endDate, i18n));
    const courses = bullets(item.courses);
    if (courses) lines.push(courses);
    return lines.join('\n\n');
  }).join('\n\n');
  if (education) parts.push(`## ${i18n.sections.education}\n\n${education}`);

  const certificates = (data.certificates || []).map((item) => (
    `- ${join([escapeMd(item.name), escapeMd(item.issuer), escapeMd(item.date)], ' | ')}`
  )).join('\n');
  if (certificates) parts.push(`## ${i18n.sections.certificates}\n\n${certificates}`);

  const languages = (data.languages || []).map((item) => (
    `- ${escapeMd(item.language)} : ${escapeMd(item.fluency)}`
  )).join('\n');
  if (languages) parts.push(`## ${i18n.sections.languages}\n\n${languages}`);

  const interests = (data.interests || []).map((item) => {
    const keywords = (item.keywords || []).map(text).filter(Boolean).map(escapeMd).join(', ');
    return `- ${escapeMd(item.name)}${keywords ? ` — ${keywords}` : ''}`;
  }).join('\n');
  if (interests) parts.push(`## ${i18n.sections.interests}\n\n${interests}`);

  return `${parts.filter(Boolean).join('\n\n')}\n`;
}

module.exports = { toMarkdown };
