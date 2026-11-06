/**
 * Provider-agnostic settings for an OpenAI-compatible chat endpoint.
 * A saved key lives in ~/.resume-generator/ai.json. Environment variables are the fallback.
 * The key is never returned to the browser.
 */

const { readSettings } = require('./settings');

const PRESETS = {
  openai: {
    needsKey: true,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1-mini',
    keyEnv: 'OPENAI_API_KEY',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  claude: {
    needsKey: true,
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-4-5',
    keyEnv: 'ANTHROPIC_API_KEY',
    keyUrl: 'https://platform.claude.com/settings/keys',
    // Claude refuse response_format json_object, et une temperature autre que la sienne.
    jsonMode: false,
    sendTemperature: false,
  },
  ollama: {
    needsKey: false,
    baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'llama3.2',
    keyEnv: null,
    keyUrl: 'https://ollama.com',
  },
  groq: {
    needsKey: true,
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'qwen/qwen3.8-27b',
    keyEnv: 'GROQ_API_KEY',
    keyUrl: 'https://console.groq.com/keys',
    // Le palier on_demand de ce modèle plafonne à 1000 tokens de sortie par minute.
    maxTokens: 800,
    reasoningEffort: 'none',
  },
  openrouter: {
    needsKey: true,
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    keyEnv: 'OPENROUTER_API_KEY',
    keyUrl: 'https://openrouter.ai/keys',
  },
  gemini: {
    needsKey: true,
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.0-flash',
    keyEnv: 'GEMINI_API_KEY',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  mistral: {
    needsKey: true,
    baseUrl: 'https://api.mistral.ai/v1',
    model: 'mistral-small-latest',
    keyEnv: 'MISTRAL_API_KEY',
    keyUrl: 'https://console.mistral.ai/api-keys',
  },
  opencode: {
    needsKey: true,
    baseUrl: 'https://opencode.ai/zen/v1',
    model: 'glm-5.3-flash',
    keyEnv: 'OPENCODE_API_KEY',
    keyUrl: 'https://opencode.ai/zen',
  },
};

const OPENCODE_PERSONAL_DATA = new Set(['big-pickle']);

function forbidsPersonalData(provider, model) {
  if (provider !== 'opencode') return false;
  const id = String(model || '').trim().toLowerCase();
  if (!id) return false;
  return id.endsWith('-free') || OPENCODE_PERSONAL_DATA.has(id);
}

function keyHint(apiKey) {
  const key = String(apiKey || '');
  if (key.length < 4) return '';
  return key.slice(-4);
}

function publicPresets() {
  return Object.entries(PRESETS).map(([id, preset]) => ({
    id,
    needsKey: preset.needsKey,
    model: preset.model,
    keyUrl: preset.keyUrl,
  }));
}

function resolveConfig(env = process.env) {
  const stored = env === process.env ? readSettings(env) : null;
  const provider = String(stored?.provider || env.AI_PROVIDER || 'ollama').trim().toLowerCase();
  const explicit = Boolean(stored || env.AI_PROVIDER || env.AI_API_KEY);
  const source = stored ? 'file' : explicit ? 'env' : 'default';
  const preset = PRESETS[provider];
  if (!preset) {
    return {
      ok: false,
      provider,
      code: 'unknown-provider',
      error: `Fournisseur inconnu : ${provider}.`,
      source,
    };
  }

  const specific = preset.keyEnv ? env[preset.keyEnv] : '';
  const apiKey = String((stored && stored.apiKey) || env.AI_API_KEY || specific || '').trim();
  const model = String((stored && stored.model) || env.AI_MODEL || preset.model).trim() || preset.model;
  if (preset.needsKey && !apiKey) {
    return {
      ok: false,
      provider,
      model,
      code: 'missing-key',
      error: `Aucune clé pour ${provider}.`,
      source,
    };
  }

  return {
    ok: true,
    provider,
    model,
    baseUrl: String((stored ? '' : env.AI_BASE_URL) || preset.baseUrl).replace(/\/$/, ''),
    apiKey,
    jsonMode: preset.jsonMode !== false && provider !== 'ollama',
    sendTemperature: preset.sendTemperature !== false,
    maxTokens: preset.maxTokens || 0,
    reasoningEffort: preset.reasoningEffort || '',
    source,
    redactsPersonalData: forbidsPersonalData(provider, model),
  };
}

module.exports = {
  PRESETS,
  resolveConfig,
  forbidsPersonalData,
  keyHint,
  publicPresets,
};
