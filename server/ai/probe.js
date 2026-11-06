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
  const stored = env === process.env ? readSettings(env) : null;
  const providerId = String(provider || stored?.provider || env.AI_PROVIDER || 'ollama').trim().toLowerCase();
  const typed = String(apiKey || '').trim();
  const entry = readKeyMap(stored)[providerId];
  const storedKey = entry ? entry.apiKey : '';
  const merged = {
    ...env,
    AI_PROVIDER: providerId,
    AI_MODEL: String(model || entry?.model || '').trim(),
  };
  if (typed || storedKey) merged.AI_API_KEY = typed || storedKey;
  return resolveConfig(merged);
}

async function testConnection({
  provider,
  apiKey,
  model,
  env = process.env,
  fetchImpl = global.fetch,
}) {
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
