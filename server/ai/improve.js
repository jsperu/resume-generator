const { resolveConfig, forbidsPersonalData } = require('./config');
const { checkProposal } = require('./guard');
const { buildMessages } = require('./prompt');
const { redactForModel } = require('./redact');
const { incrementUsage, rememberQuota } = require('./settings');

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

function classifyUpstream(status, detail) {
  const text = String(detail || '');
  if (status === 401 || status === 403) return 'rejected-key';
  if (status === 402 || /insufficient account funds|insufficient_quota|payment required/i.test(text)) return 'funds';
  if (status === 429) {
    return /per minute|\bOTPM\b|\bITPM\b|\bTPM\b/i.test(text) ? 'rate-minute' : 'quota';
  }
  if (status === 404 || (status === 400 && /model|endpoint|unsupported|not supported|invalid/i.test(text))) {
    return 'bad-model';
  }
  return 'upstream';
}

function providerMessage(detail) {
  const text = String(detail || '').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]');
  try {
    const parsed = JSON.parse(text);
    const message = parsed?.error?.message || parsed?.message;
    if (typeof message === 'string' && message.trim()) return message.trim().slice(0, 180);
  } catch {
    // Corps non JSON.
  }
  return '';
}

function publicError(code, detail) {
  const extra = providerMessage(detail);
  if (code === 'rejected-key') return 'Clé refusée.';
  if (code === 'funds') return extra ? `Solde insuffisant chez le fournisseur. ${extra}` : 'Solde insuffisant chez le fournisseur.';
  if (code === 'rate-minute') return 'Limite de tokens par minute atteinte.';
  if (code === 'quota') return extra ? `Quota du fournisseur atteint. ${extra}` : 'Quota du fournisseur atteint.';
  if (code === 'bad-model') return extra ? `Modèle incompatible ou inconnu. ${extra}` : 'Modèle incompatible ou inconnu.';
  if (code === 'timeout') return 'Délai dépassé.';
  if (code === 'unreachable') {
    const cause = String(detail || '').match(/ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ETIMEDOUT|EHOSTUNREACH|CERT[A-Z_]*/);
    return cause ? `Le fournisseur est injoignable (${cause[0]}).` : 'Le fournisseur est injoignable.';
  }
  return String(detail || 'Appel du modèle impossible.').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').slice(0, 300);
}

async function complete(config, messages, fetchImpl, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  const body = {
    model: config.model,
    messages,
  };
  if (config.sendTemperature !== false) body.temperature = options.temperature ?? 0.2;
  const maxTokens = options.maxTokens || config.maxTokens;
  if (maxTokens) body.max_tokens = maxTokens;
  if (config.reasoningEffort) body.reasoning_effort = config.reasoningEffort;
  if (options.json !== false && config.jsonMode) body.response_format = { type: 'json_object' };

  let response;
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeout ?? 45_000),
    });
  } catch (error) {
    const timedOut = error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    const cause = error && error.cause;
    const causeText = cause && (cause.code || cause.message) ? String(cause.code || cause.message) : '';
    const message = [error && error.message, causeText].filter(Boolean).join(' — ');
    const unreachable = !timedOut && (/fetch failed|ENOTFOUND|ECONNREFUSED|EAI_AGAIN|network/i.test(message));
    const code = timedOut ? 'timeout' : unreachable ? 'unreachable' : 'upstream';
    const wrapped = new Error(publicError(code, message));
    wrapped.code = code;
    throw wrapped;
  }

  if (!response.ok) {
    const detail = await response.text();
    const code = classifyUpstream(response.status, detail);
    const error = new Error(publicError(code, detail));
    error.status = response.status;
    error.code = code;
    throw error;
  }

  rememberQuota(response.headers);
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
 * `identity` is used only to mask direct identifiers for models that refuse personal data.
 */
async function improveSection({
  section,
  data,
  lang,
  instruction,
  identity,
  provider,
  apiKey,
  model,
  env = process.env,
  fetchImpl = global.fetch,
}) {
  if (!SECTIONS.has(section)) {
    return { ok: false, code: 'bad-request', error: 'Section inconnue.' };
  }
  if (data === undefined || data === null) {
    return { ok: false, code: 'bad-request', error: 'Section vide.' };
  }

  const { isAiEnabled, resolveAiMode } = require('./mode');
  const mode = resolveAiMode(env);
  if (!isAiEnabled(mode)) {
    return { ok: false, code: 'ai-disabled', error: 'IA désactivée.' };
  }

  const config = resolveConfig(env, { provider, apiKey, model });
  if (!config.ok) return config;

  const masked = forbidsPersonalData(config.provider, config.model);
  const redacted = masked ? redactForModel(data, identity) : null;
  const outbound = redacted ? redacted.data : data;
  const messages = buildMessages({ lang, section, data: outbound, instruction, redacted: masked });
  let lastError = 'Réponse invalide.';
  let lastCode = 'invalid-output';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const attemptMessages = messages.slice();
    if (attempt === 1) {
      const retry = lang === 'en'
        ? `The previous output was rejected (${lastError}). Return only the JSON object, without new facts, numbers, dates or a new order.`
        : `La réponse précédente a été refusée (${lastError}). Renvoie uniquement l'objet JSON, sans fait, chiffre, date ou ordre nouveau.`;
      attemptMessages.push({ role: 'user', content: retry });
    }

    const started = Date.now();
    try {
      const raw = await complete(config, attemptMessages, fetchImpl);
      const parsed = parseModelJson(raw);
      const restored = redacted ? redacted.restore(parsed) : parsed;
      const checked = checkProposal(section, data, restored);
      if (checked.ok) {
        const { allowsDiskSettings } = require('./mode');
        if (env === process.env && allowsDiskSettings(mode)) incrementUsage(env);
        return { ok: true, analysis: checked.analysis, proposal: checked.proposal, redacted: masked };
      }
      lastError = checked.error;
      lastCode = 'invalid-output';
    } catch (error) {
      lastError = error.message || 'Appel du modèle impossible.';
      lastCode = error.code || 'upstream';
      if (lastCode === 'rate-minute') {
        return {
          ok: false,
          code: lastCode,
          error: lastError,
          retryAfter: Math.max(0, 60_000 - (Date.now() - started)),
        };
      }
      if (lastCode === 'quota' || lastCode === 'funds' || lastCode === 'rejected-key' || lastCode === 'bad-model' || lastCode === 'timeout' || lastCode === 'unreachable') {
        return { ok: false, code: lastCode, error: lastError };
      }
    }
  }

  return { ok: false, code: lastCode, error: lastError };
}

module.exports = { improveSection, parseModelJson, complete, classifyUpstream };
