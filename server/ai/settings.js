const fs = require('fs');
const os = require('os');
const path = require('path');

let quota = null;

function settingsFile(env = process.env) {
  if (env.AI_SETTINGS_PATH) return env.AI_SETTINGS_PATH;
  return path.join(os.homedir(), '.resume-generator', 'ai.json');
}

function usageFile(env = process.env) {
  return path.join(path.dirname(settingsFile(env)), 'ai-usage.json');
}

function readSettings(env = process.env) {
  try {
    const parsed = JSON.parse(fs.readFileSync(settingsFile(env), 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSettings(settings, env = process.env) {
  const file = settingsFile(env);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, `${JSON.stringify(settings)}\n`, { mode: 0o600 });
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    // Windows n'a pas les modes Unix. Le fichier reste hors du dépôt.
  }
}

function clearSettings(env = process.env) {
  try {
    fs.unlinkSync(settingsFile(env));
  } catch {
    // Déjà absent.
  }
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function readUsage(env = process.env) {
  try {
    const parsed = JSON.parse(fs.readFileSync(usageFile(env), 'utf8'));
    if (!parsed || parsed.date !== today()) return 0;
    return Number(parsed.count) || 0;
  } catch {
    return 0;
  }
}

function incrementUsage(env = process.env) {
  if (process.execArgv.includes('--test')) return readUsage(env);
  const count = readUsage(env) + 1;
  const file = usageFile(env);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, `${JSON.stringify({ date: today(), count })}\n`, { mode: 0o600 });
  return count;
}

function rememberQuota(headers) {
  if (!headers || typeof headers.get !== 'function') return;
  const remaining = headers.get('x-ratelimit-remaining-requests');
  const limit = headers.get('x-ratelimit-limit-requests');
  if (remaining == null && limit == null) return;
  quota = {
    remaining: remaining == null || remaining === '' ? null : Number(remaining),
    limit: limit == null || limit === '' ? null : Number(limit),
  };
}

function readQuota() {
  return quota;
}

function readKeyMap(stored) {
  const keys = {};
  if (stored && stored.keys && typeof stored.keys === 'object' && !Array.isArray(stored.keys)) {
    for (const [id, entry] of Object.entries(stored.keys)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const apiKey = String(entry.apiKey || '').trim();
      const model = String(entry.model || '').trim();
      if (!apiKey) continue;
      keys[String(id).trim().toLowerCase()] = { apiKey, model };
    }
  }
  if (stored && stored.provider && stored.apiKey) {
    const id = String(stored.provider).trim().toLowerCase();
    if (id && !keys[id]) {
      keys[id] = { apiKey: String(stored.apiKey).trim(), model: String(stored.model || '').trim() };
    }
  }
  return keys;
}

function publicSaved(stored) {
  const { keyHint } = require('./config');
  return Object.fromEntries(Object.entries(readKeyMap(stored)).map(([id, entry]) => [id, {
    model: entry.model,
    keyConfigured: true,
    keyHint: keyHint(entry.apiKey),
  }]));
}

function saveUserSettings(input, env = process.env) {
  const { allowsDiskSettings, resolveAiMode } = require('./mode');
  const mode = resolveAiMode(env);
  if (!allowsDiskSettings(mode)) {
    return {
      ok: false,
      code: 'persist-disabled',
      error: mode === 'byok'
        ? 'En mode BYOK, la clé reste dans le navigateur et n’est pas écrite sur le serveur.'
        : 'La persistance des clés IA est désactivée dans ce mode.',
    };
  }

  const { PRESETS } = require('./config');
  const body = input && typeof input === 'object' ? input : {};
  if (body.forget === true) {
    clearSettings(env);
    return { ok: true };
  }

  const stored = readSettings(env);
  const keys = readKeyMap(stored);

  if (body.clearKey === true) {
    if (!stored) return { ok: true };
    const provider = String(body.provider || stored.provider || '').trim().toLowerCase();
    delete keys[provider];
    const next = {
      provider: stored.provider,
      model: stored.model,
      keys,
    };
    if (stored.provider !== provider && stored.apiKey) next.apiKey = stored.apiKey;
    writeSettings(next, env);
    return { ok: true };
  }

  const provider = String(body.provider || '').trim().toLowerCase();
  const preset = PRESETS[provider];
  if (!preset) {
    return { ok: false, code: 'unknown-provider', error: 'Fournisseur inconnu.' };
  }

  const model = String(body.model || keys[provider]?.model || preset.model).trim() || preset.model;
  let apiKey = String(body.apiKey || '').trim();
  if (!apiKey && keys[provider]) apiKey = keys[provider].apiKey;
  if (preset.needsKey && !apiKey) {
    return { ok: false, code: 'missing-key', error: 'La clé est requise pour ce fournisseur.' };
  }

  if (preset.needsKey) keys[provider] = { apiKey, model };
  const next = { provider, model, keys };
  if (preset.needsKey) next.apiKey = apiKey;
  writeSettings(next, env);
  return { ok: true };
}

module.exports = {
  readSettings,
  readKeyMap,
  publicSaved,
  clearSettings,
  readUsage,
  incrementUsage,
  rememberQuota,
  readQuota,
  saveUserSettings,
};
