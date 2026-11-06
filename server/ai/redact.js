/**
 * Masks direct identifiers before a model that refuses personal data.
 * Tokens are restored on the way back, then the existing guard checks the original facts.
 * This is not full anonymity: a very specific bullet can still identify someone.
 */


const IDENTITY_FIELDS = [
  ['name', 'NOM'],
  ['email', 'EMAIL'],
  ['phone', 'TEL'],
  ['url', 'URL'],
  ['city', 'VILLE'],
  ['region', 'REGION'],
  ['postalCode', 'CODE'],
  ['urls', 'URL'],
  ['usernames', 'USER'],
  ['employers', 'EMPLOYER'],
  ['locations', 'LIEU'],
  ['schools', 'ECOLE'],
  ['issuers', 'ORG'],
];

function letter(index) {
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function asValues(value) {
  const list = Array.isArray(value) ? value : [value];
  return list.filter((item) => typeof item === 'string');
}

function addPair(pairs, seen, value, prefix) {
  const text = value.trim();
  const key = text.toLowerCase();
  if (text.length < 3 || seen.has(key)) return null;
  seen.add(key);
  const index = pairs.filter((pair) => pair.prefix === prefix).length;
  const pair = { value: text, token: `⟦${prefix}_${letter(index)}⟧`, prefix };
  pairs.push(pair);
  return pair;
}

function addGroup(pairs, seen, values, prefix) {
  const created = [];
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const pair = addPair(pairs, seen, value, prefix);
    if (pair) created.push(pair);
  }
  return created;
}

function collectIdentity(identity, pairs, seen) {
  const source = identity && typeof identity === 'object' ? identity : {};
  for (const [field, prefix] of IDENTITY_FIELDS) {
    addGroup(pairs, seen, asValues(source[field]), prefix);
  }
}

function collectStructured(data, pairs, seen) {
  if (!data || typeof data !== 'object') return;
  if (Array.isArray(data)) {
    data.forEach((item) => collectStructured(item, pairs, seen));
    return;
  }

  if (typeof data.email === 'string' || Array.isArray(data.profiles)) {
    addGroup(pairs, seen, asValues(data.name), 'NOM');
    addGroup(pairs, seen, asValues(data.email), 'EMAIL');
    addGroup(pairs, seen, asValues(data.phone), 'TEL');
    addGroup(pairs, seen, asValues(data.url), 'URL');
    const location = data.location && typeof data.location === 'object' ? data.location : {};
    addGroup(pairs, seen, asValues(location.city), 'VILLE');
    addGroup(pairs, seen, asValues(location.region), 'REGION');
    addGroup(pairs, seen, asValues(location.postalCode), 'CODE');
    if (Array.isArray(data.profiles)) {
      addGroup(pairs, seen, data.profiles.map((item) => item && item.url), 'URL');
      addGroup(pairs, seen, data.profiles.map((item) => item && item.username), 'USER');
    }
  }

  if (typeof data.position === 'string' && Array.isArray(data.highlights)) {
    addGroup(pairs, seen, asValues(data.name), 'EMPLOYER');
    addGroup(pairs, seen, asValues(data.location), 'LIEU');
  }

  if (typeof data.institution === 'string') addGroup(pairs, seen, asValues(data.institution), 'ECOLE');
  if (typeof data.issuer === 'string') addGroup(pairs, seen, asValues(data.issuer), 'ORG');

  Object.values(data).forEach((value) => {
    if (value && typeof value === 'object') collectStructured(value, pairs, seen);
  });
}

function mapStrings(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((item) => mapStrings(item, fn));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, child] of Object.entries(value)) out[key] = mapStrings(child, fn);
    return out;
  }
  return value;
}

function applyPairs(text, pairs) {
  let out = text;
  const ordered = pairs.slice().sort((a, b) => b.value.length - a.value.length);
  for (const pair of ordered) {
    const escaped = pair.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), pair.token);
  }
  return out;
}

function maskPatterns(text, pairs, seen) {
  const withEmails = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, (match) => {
    const created = addGroup(pairs, seen, [match], 'EMAIL');
    return created[0] ? created[0].token : match;
  });
  return withEmails.replace(/https?:\/\/[^\s<>"']+/gi, (match) => {
    const created = addGroup(pairs, seen, [match], 'URL');
    return created[0] ? created[0].token : match;
  });
}

function restoreText(text, pairs) {
  let out = text;
  const ordered = pairs.slice().sort((a, b) => b.token.length - a.token.length);
  for (const pair of ordered) out = out.split(pair.token).join(pair.value);
  return out;
}

function redactForModel(data, identity) {
  const pairs = [];
  const seen = new Set();
  collectIdentity(identity, pairs, seen);
  collectStructured(data, pairs, seen);
  const redacted = mapStrings(structuredClone(data), (text) => maskPatterns(applyPairs(text, pairs), pairs, seen));
  return {
    data: redacted,
    restore(output) {
      return mapStrings(output, (text) => restoreText(text, pairs));
    },
  };
}

module.exports = { redactForModel };
