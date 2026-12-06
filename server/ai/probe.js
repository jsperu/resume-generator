const { resolveConfig } = require('./config');
const { complete } = require('./improve');
const { readKeyMap, readSettings } = require('./settings');

const TEST_PROMPT = 'Réponds uniquement par OK.';

async function probeOllama(config, fetchImpl = global.fetch) {
  try {
    const response = await fetchImpl(`${config.baseUrl}/models`, {
      signal: AbortSignal.timeout(800),
    });
    return Boolean(response && response.ok);
  } catch {
    return false;
  }
}

function draftConfig({ provider, apiKey, model, env = process.env }) {
  const { allowsDiskSettings, resolveAiMode, usesOperatorKeyOnly } = require('./mode');
  const mode = resolveAiMode(env);
  if (usesOperatorKeyOnly(mode)) {
    return resolveConfig(env);
  }
  if (mode === 'byok') {
    return resolveConfig(env, { provider, apiKey, model });
  }
  const stored = allowsDiskSettings(mode) && env === process.env ? readSettings(env) : null;
  const providerId = String(provider || stored?.provider || env.AI_PROVIDER || 'ollama').trim().toLowerCase();
  const typed = String(apiKey || '').trim();
  const entry = readKeyMap(stored)[providerId];
  const storedKey = entry ? entry.apiKey : '';
  return resolveConfig(env, {
    provider: providerId,
    apiKey: typed || storedKey,
    model: String(model || entry?.model || '').trim(),
  });
}

async function testConnection({
  provider,
  apiKey,
  model,
  env = process.env,
  fetchImpl = global.fetch,
}) {
  const { isAiEnabled, resolveAiMode } = require('./mode');
  if (!isAiEnabled(resolveAiMode(env))) {
    return { ok: false, code: 'ai-disabled', error: 'IA désactivée.' };
  }
  const config = draftConfig({ provider, apiKey, model, env });
  if (!config.ok) return config;

  if (config.provider === 'ollama') {
    const up = await probeOllama(config, fetchImpl);
    if (!up) return { ok: false, code: 'ollama-offline', error: 'Ollama ne répond pas.' };
  }

  try {
    const reply = await complete(config, [
      { role: 'user', content: TEST_PROMPT },
    ], fetchImpl, {
      json: false,
      maxTokens: 16,
      temperature: 0,
      timeout: 20_000,
    });
    return { ok: true, message: reply.trim().slice(0, 80) };
  } catch (error) {
    return {
      ok: false,
      code: error.code || 'upstream',
      error: error.message || 'Appel du modèle impossible.',
    };
  }
}

module.exports = { probeOllama, testConnection, TEST_PROMPT };
