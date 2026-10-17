/**
 * Provider-agnostic settings for an OpenAI-compatible chat endpoint.
 * Ollama is the default because it needs no API key.
 * A key stays in the environment of this process; it is never sent to the browser.
 */

const PRESETS = {
  ollama: {
    needsKey: false,
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.2',
    keyEnv: null,
  },
  groq: {
    needsKey: true,
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    keyEnv: 'GROQ_API_KEY',
  },
  openrouter: {
    needsKey: true,
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    keyEnv: 'OPENROUTER_API_KEY',
  },
  gemini: {
    needsKey: true,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.0-flash',
    keyEnv: 'GEMINI_API_KEY',
  },
};

function resolveConfig(env = process.env) {
  const provider = String(env.AI_PROVIDER || 'ollama').trim().toLowerCase();
  const preset = PRESETS[provider];
  if (!preset) {
    return {
      ok: false,
      provider,
      code: 'unknown-provider',
      error: `Fournisseur inconnu : ${provider}.`,
    };
  }

  const specific = preset.keyEnv ? env[preset.keyEnv] : '';
  const apiKey = String(env.AI_API_KEY || specific || '').trim();
  if (preset.needsKey && !apiKey) {
    return {
      ok: false,
      provider,
      code: 'missing-key',
      error: `Aucune clé pour ${provider}. Définissez AI_API_KEY ou ${preset.keyEnv}.`,
    };
  }

  return {
    ok: true,
    provider,
    model: String(env.AI_MODEL || preset.model).trim(),
    baseUrl: String(env.AI_BASE_URL || preset.baseUrl).replace(/\/$/, ''),
    apiKey,
    jsonMode: provider !== 'ollama',
  };
}

module.exports = { PRESETS, resolveConfig };
