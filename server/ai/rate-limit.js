/**
 * In-memory IP rate limits for POST /api/improve.
 * Tuned via AI_RATE_LIMIT_PER_MINUTE and AI_RATE_LIMIT_PER_DAY.
 * Operator mode uses stricter defaults than byok/local.
 */

const { resolveAiMode } = require('./mode');

/** @type {Map<string, { minute: number[], day: number[], dayKey: string }>} */
const buckets = new Map();

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function defaultsForMode(mode) {
  if (mode === 'operator') {
    return { perMinute: 5, perDay: 40 };
  }
  if (mode === 'byok') {
    return { perMinute: 20, perDay: 200 };
  }
  return { perMinute: 60, perDay: 1000 };
}

function limitConfig(env = process.env) {
  const mode = resolveAiMode(env);
  const fallback = defaultsForMode(mode);
  const perMinute = Number(env.AI_RATE_LIMIT_PER_MINUTE);
  const perDay = Number(env.AI_RATE_LIMIT_PER_DAY);
  return {
    mode,
    perMinute: Number.isFinite(perMinute) && perMinute > 0 ? perMinute : fallback.perMinute,
    perDay: Number.isFinite(perDay) && perDay > 0 ? perDay : fallback.perDay,
  };
}

function clientIp(req) {
  const forwarded = req && req.headers && req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  const remote = req && req.socket && req.socket.remoteAddress;
  return remote ? String(remote) : 'unknown';
}

function prune(timestamps, since) {
  let i = 0;
  while (i < timestamps.length && timestamps[i] < since) i += 1;
  if (i > 0) timestamps.splice(0, i);
}

/**
 * @returns {{ ok: true } | { ok: false, code: string, error: string, retryAfter: number }}
 */
function checkImproveRateLimit(req, env = process.env) {
  const { perMinute, perDay } = limitConfig(env);
  const ip = clientIp(req);
  const now = Date.now();
  const day = todayKey();
  let entry = buckets.get(ip);
  if (!entry || entry.dayKey !== day) {
    entry = { minute: [], day: [], dayKey: day };
    buckets.set(ip, entry);
  }

  prune(entry.minute, now - 60_000);
  if (entry.minute.length >= perMinute) {
    const oldest = entry.minute[0] || now;
    return {
      ok: false,
      code: 'rate-limit',
      error: 'Trop de requêtes IA. Réessayez dans une minute.',
      retryAfter: Math.max(1_000, 60_000 - (now - oldest)),
    };
  }
  if (entry.day.length >= perDay) {
    return {
      ok: false,
      code: 'rate-limit',
      error: 'Quota journalier IA atteint pour cette adresse.',
      retryAfter: 3_600_000,
    };
  }

  entry.minute.push(now);
  entry.day.push(now);
  return { ok: true };
}

/** Test helper: clear buckets between cases. */
function resetRateLimits() {
  buckets.clear();
}

module.exports = {
  checkImproveRateLimit,
  clientIp,
  limitConfig,
  resetRateLimits,
};
