/**
 * AI deployment modes.
 *
 * Default when unset: `off` — feature disabled until explicitly enabled
 * (`local`, `operator`, or `byok`). Docker image also defaults to `off`.
 *
 * - off (default / unset): AI routes blocked; UI should hide AI.
 * - local: mono-user desktop or local server; keys may live on disk.
 * - operator: server env key only; strict rate limits; no client key persistence.
 * - byok: public multi-tenant; client keys only, never written to shared server disk.
 */

const MODES = new Set(['off', 'operator', 'byok', 'local']);

function resolveAiMode(env = process.env) {
  const raw = String(env.AI_MODE || 'off').trim().toLowerCase();
  if (MODES.has(raw)) return raw;
  return 'off';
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
