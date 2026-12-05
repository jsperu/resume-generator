const {
  acceptsClientKey,
  allowsDiskSettings,
  isAiEnabled,
  resolveAiMode,
  usesOperatorKeyOnly,
} = require('./mode');
const { resolveConfig, keyHint, publicPresets } = require('./config');
const { probeOllama } = require('./probe');
const { publicSaved, readQuota, readSettings, readUsage } = require('./settings');
const { limitConfig } = require('./rate-limit');

async function describeAi({ env = process.env, fetchImpl = global.fetch } = {}) {
  const mode = resolveAiMode(env);
  const enabled = isAiEnabled(mode);
  if (!enabled) {
    return {
      enabled: false,
      mode,
      ready: false,
      provider: '',
      model: '',
      code: 'ai-disabled',
      keyConfigured: false,
      keyHint: '',
      usageToday: 0,
      quota: null,
      redactsPersonalData: false,
      source: 'off',
      presets: [],
      saved: {},
      canPersist: false,
      acceptsClientKey: false,
      rateLimit: limitConfig(env),
    };
  }

  const config = resolveConfig(env);
  let ready = Boolean(config.ok);
  let code = config.ok ? null : (config.code || null);
  if (mode === 'byok') {
    // Le serveur ne voit pas la clé navigateur ; le client calcule ready localement.
    ready = false;
    code = code === 'missing-key' ? 'client-key-required' : code;
  }
  if (config.ok && config.provider === 'ollama' && mode !== 'byok') {
    const up = await probeOllama(config, fetchImpl);
    if (!up) {
      ready = false;
      code = 'ollama-offline';
    }
  }

  const diskOk = allowsDiskSettings(mode);
  return {
    enabled: true,
    mode,
    ready,
    provider: config.provider || '',
    model: config.model || '',
    code,
    keyConfigured: Boolean(config.apiKey),
    keyHint: keyHint(config.apiKey),
    usageToday: diskOk ? readUsage(env) : 0,
    quota: readQuota(),
    redactsPersonalData: Boolean(config.redactsPersonalData),
    source: config.source || 'default',
    presets: publicPresets(),
    saved: diskOk ? publicSaved(env === process.env ? readSettings(env) : null) : {},
    canPersist: diskOk,
    acceptsClientKey: acceptsClientKey(mode) && !usesOperatorKeyOnly(mode),
    rateLimit: limitConfig(env),
  };
}

module.exports = { describeAi };
