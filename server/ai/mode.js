/**
 * AI deployment modes.
 *
 * Default when unset: `local` — AI stays **enabled** (prior on baseline for desktop/Tauri).
 * Docker image sets `AI_MODE=operator` so public/self-host also ships with AI enabled.
 * `off` and `byok` are explicit opts (never the implicit default).
 *
 * - local (default / unset): mono-user desktop or local server; keys may live on disk.
 * - operator: server env key only; strict rate limits; no client key persistence (Docker default).
 * - byok: public multi-tenant; client keys only, never written to shared server disk.
 * - off: AI routes blocked; UI should hide AI.
 */

const MODES = new Set(['off', 'operator', 'byok', 'local']);

function resolveAiMode(env = process.env) {
  const raw = String(env.AI_MODE || 'local').trim().toLowerCase();
  if (MODES.has(raw)) return raw;
  return 'local';
}

function isAiEnabled(mode = resolveAiMode()) {
  return mode !== 'off';
}

function allowsDiskSettings(mode = resolveAiMode()) {
  return mode === 'local';
}

function acceptsClientKey(mode = resolveAiMode()) {
  return mode === 'byok' || mode === 'local';
}

function usesOperatorKeyOnly(mode = resolveAiMode()) {
  return mode === 'operator';
}

module.exports = {
  MODES,
  resolveAiMode,
  isAiEnabled,
  allowsDiskSettings,
  acceptsClientKey,
  usesOperatorKeyOnly,
};
