const { resolveConfig, keyHint, publicPresets } = require('./config');
const { probeOllama } = require('./probe');
const { publicSaved, readQuota, readSettings, readUsage } = require('./settings');

async function describeAi({ env = process.env, fetchImpl = global.fetch } = {}) {
  const config = resolveConfig(env);
  let ready = Boolean(config.ok);
  let code = config.ok ? null : (config.code || null);
  if (config.ok && config.provider === 'ollama') {
    const up = await probeOllama(config, fetchImpl);
    if (!up) {
      ready = false;
      code = 'ollama-offline';
    }
  }

  return {
    ready,
    provider: config.provider || '',
    model: config.model || '',
    code,
    keyConfigured: Boolean(config.apiKey),
    keyHint: keyHint(config.apiKey),
    usageToday: readUsage(env),
    quota: readQuota(),
    redactsPersonalData: Boolean(config.redactsPersonalData),
    source: config.source || 'default',
    presets: publicPresets(),
    saved: publicSaved(env === process.env ? readSettings(env) : null),
  };
}

module.exports = { describeAi };
