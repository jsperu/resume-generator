const { resolveConfig } = require('./config');
const { checkProposal } = require('./guard');
const { buildMessages } = require('./prompt');

const SECTIONS = new Set([
  'profile',
  'tagline',
  'skills',
  'work',
  'workItem',
  'education',
  'certificates',
  'languages',
  'interests',
]);

function parseModelJson(text) {
  const trimmed = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(trimmed);
}

async function complete(config, messages, fetchImpl) {
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  const body = {
    model: config.model,
    temperature: 0.2,
    messages,
  };
  if (config.jsonMode) body.response_format = { type: 'json_object' };

  const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  });

  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(detail.replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 300) || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Réponse vide.');
  }
  return content;
}

/**
 * Reviews one CV section.
 * `instruction` is optional and unused by the v1 UI; the prompt builder already has a slot for it.
 */
async function improveSection({
  section,
  data,
  lang,
  instruction,
  env = process.env,
  fetchImpl = global.fetch,
}) {
  if (!SECTIONS.has(section)) {
    return { ok: false, code: 'bad-request', error: 'Section inconnue.' };
  }
  if (data === undefined || data === null) {
    return { ok: false, code: 'bad-request', error: 'Section vide.' };
  }

  const config = resolveConfig(env);
  if (!config.ok) return config;

  const messages = buildMessages({ lang, section, data, instruction });
  let lastError = 'Réponse invalide.';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const attemptMessages = messages.slice();
    if (attempt === 1) {
      const retry = lang === 'en'
        ? `The previous output was rejected (${lastError}). Return only the JSON object, without new facts, numbers, dates or a new order.`
        : `La réponse précédente a été refusée (${lastError}). Renvoie uniquement l'objet JSON, sans fait, chiffre, date ou ordre nouveau.`;
      attemptMessages.push({ role: 'user', content: retry });
    }

    try {
      const raw = await complete(config, attemptMessages, fetchImpl);
      const parsed = parseModelJson(raw);
      const checked = checkProposal(section, data, parsed);
      if (checked.ok) {
        return { ok: true, analysis: checked.analysis, proposal: checked.proposal };
      }
      lastError = checked.error;
    } catch (error) {
      lastError = error.message || 'Appel du modèle impossible.';
    }
  }

  return { ok: false, code: 'invalid-output', error: lastError };
}

module.exports = { improveSection, parseModelJson };
