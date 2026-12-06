const fs = require('fs');
const http = require('http');
const path = require('path');
const { buildHtml, buildMarkdown, buildPdf, buildPreview } = require('./preview');

const root = path.join(__dirname, '..');
const examplePath = path.join(root, 'examples', 'cv.example.json');
const distDir = path.join(root, 'app', 'dist');
const { version: packageVersion } = require('../package.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-DNS-Prefetch-Control': 'off',
};

let pdfActive = 0;

function applySecurityHeaders(res) {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(key, value);
  }
}

function pdfConcurrencyLimit(env = process.env) {
  const raw = Number(env.PDF_MAX_CONCURRENT ?? 2);
  if (!Number.isFinite(raw) || raw < 1) return 2;
  return Math.min(Math.floor(raw), 32);
}

function resolveListenHost(env = process.env) {
  const configured = env.HOST != null ? String(env.HOST).trim() : '';
  if (configured) return configured;
  // Défaut loopback : Tauri sidecar, npm run app, usage local.
  // Docker / reverse-proxy : fixer HOST=0.0.0.0 explicitement (voir Dockerfile).
  // Ne pas déduire 0.0.0.0 de NODE_ENV=production : ça casse le desktop macOS
  // (pare-feu / permissions réseau sur un bind toutes interfaces).
  return '127.0.0.1';
}

function resolveListenPort(env = process.env) {
  const port = Number(env.PORT || 8787);
  return Number.isFinite(port) && port > 0 ? port : 8787;
}

function healthPayload() {
  return {
    ok: true,
    service: 'resume-generator',
    version: packageVersion,
    uptime: Math.floor(process.uptime()),
    node: process.version,
    pdf: {
      active: pdfActive,
      limit: pdfConcurrencyLimit(),
    },
  };
}

async function withPdfSlot(fn) {
  const limit = pdfConcurrencyLimit();
  if (pdfActive >= limit) {
    throw Object.assign(new Error('Trop de générations PDF en cours. Réessayez plus tard.'), {
      status: 503,
      code: 'pdf-busy',
      retryAfter: 5,
    });
  }
  pdfActive += 1;
  try {
    return await fn();
  } finally {
    pdfActive -= 1;
  }
}

function sendFile(res, body, type, filename) {
  const payload = Buffer.from(body);
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': payload.length,
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  };
  if (status === 503 && Number.isFinite(body.retryAfter)) {
    headers['Retry-After'] = String(body.retryAfter);
  }
  res.writeHead(status, headers);
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;

    function fail(error) {
      if (settled) return;
      settled = true;
      reject(error);
    }

    function succeed(value) {
      if (settled) return;
      settled = true;
      resolve(value);
    }

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1_500_000) {
        fail(Object.assign(new Error('Corps trop volumineux.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        succeed({});
        return;
      }
      try {
        succeed(JSON.parse(raw));
      } catch {
        fail(Object.assign(new Error('JSON invalide.'), { status: 400 }));
      }
    });

    req.on('error', (error) => fail(error));
  });
}

function resolveStatic(requestPath) {
  let decoded = requestPath;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  const relative = decoded.replace(/^\/+/, '');
  const file = path.resolve(distDir, relative || 'index.html');
  const rootResolved = path.resolve(distDir);
  if (file !== rootResolved && !file.startsWith(`${rootResolved}${path.sep}`)) return null;
  return file;
}

function serveStatic(requestPath, res) {
  if (!fs.existsSync(distDir)) {
    sendJson(res, 404, { error: 'Interface non construite. Utilisez npm run app, ou npm run app:build.' });
    return;
  }

  const direct = resolveStatic(requestPath);
  const candidates = [];
  if (direct) candidates.push(direct);
  const fallback = path.join(distDir, 'index.html');
  if (!requestPath.includes('.') && fs.existsSync(fallback)) candidates.push(fallback);

  for (const file of candidates) {
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
    const body = fs.readFileSync(file);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
    });
    res.end(body);
    return;
  }

  sendJson(res, 404, { error: 'Introuvable.' });
}

async function handle(req, res, options = {}) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, healthPayload());
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/example') {
    sendJson(res, 200, JSON.parse(fs.readFileSync(examplePath, 'utf8')));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/ai') {
    const { describeAi } = require('./ai/status');
    sendJson(res, 200, await describeAi());
    return;
  }

  if (req.method === 'PUT' && url.pathname === '/api/ai') {
    const { isAiEnabled, resolveAiMode } = require('./ai/mode');
    const mode = resolveAiMode();
    if (!isAiEnabled(mode)) {
      sendJson(res, 404, { error: 'IA désactivée.', code: 'ai-disabled', mode });
      return;
    }
    const body = await readBody(req);
    const { saveUserSettings } = require('./ai/settings');
    const saved = saveUserSettings(body);
    if (!saved.ok) {
      const status = saved.code === 'persist-disabled' ? 403 : 400;
      sendJson(res, status, { error: saved.error, code: saved.code, mode });
      return;
    }
    const { describeAi } = require('./ai/status');
    sendJson(res, 200, await describeAi());
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/ai/test') {
    const { isAiEnabled, resolveAiMode } = require('./ai/mode');
    const mode = resolveAiMode();
    if (!isAiEnabled(mode)) {
      sendJson(res, 404, { error: 'IA désactivée.', code: 'ai-disabled', mode });
      return;
    }
    const body = await readBody(req);
    const headerKey = typeof req.headers['x-ai-api-key'] === 'string' ? req.headers['x-ai-api-key'] : '';
    const { testConnection } = require('./ai/probe');
    const result = await testConnection({
      provider: body.provider,
      apiKey: body.apiKey || headerKey,
      model: body.model,
    });
    sendJson(res, 200, {
      ok: Boolean(result.ok),
      code: result.ok ? null : (result.code || 'upstream'),
      message: result.ok ? (result.message || 'OK') : (result.error || ''),
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/improve') {
    const { isAiEnabled, resolveAiMode } = require('./ai/mode');
    const mode = resolveAiMode();
    if (!isAiEnabled(mode)) {
      sendJson(res, 404, { error: 'IA désactivée.', code: 'ai-disabled', mode });
      return;
    }
    const { checkImproveRateLimit } = require('./ai/rate-limit');
    const limited = checkImproveRateLimit(req);
    if (!limited.ok) {
      sendJson(res, 429, {
        error: limited.error,
        code: limited.code,
        retryAfter: limited.retryAfter,
      });
      return;
    }
    const body = await readBody(req);
    const headerKey = typeof req.headers['x-ai-api-key'] === 'string' ? req.headers['x-ai-api-key'] : '';
    const { improveSection } = require('./ai/improve');
    const result = await improveSection({
      section: body.section,
      data: body.data,
      lang: body.lang === 'en' ? 'en' : 'fr',
      instruction: typeof body.instruction === 'string' ? body.instruction : undefined,
      identity: body.identity && typeof body.identity === 'object' ? body.identity : undefined,
      provider: typeof body.provider === 'string' ? body.provider : undefined,
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : headerKey || undefined,
      model: typeof body.model === 'string' ? body.model : undefined,
    });
    if (!result.ok) {
      const status = result.code === 'ai-disabled'
        ? 404
        : result.code === 'missing-key' || result.code === 'unknown-provider' || result.code === 'ollama-offline'
        ? 503
        : result.code === 'bad-request'
          ? 400
          : result.code === 'invalid-output'
            ? 422
            : result.code === 'quota' || result.code === 'rate-minute' || result.code === 'rate-limit'
              ? 429
              : result.code === 'funds'
                ? 402
              : result.code === 'rejected-key'
                ? 401
                : 502;
      sendJson(res, status, {
        error: result.error,
        code: result.code,
        ...(Number.isFinite(result.retryAfter) ? { retryAfter: result.retryAfter } : {}),
      });
      return;
    }
    sendJson(res, 200, { analysis: result.analysis, proposal: result.proposal, redacted: result.redacted === true });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/import') {
    const body = await readBody(req);
    const { normalizeResume } = require('../src/normalize');
    const lang = body.lang === 'en' ? 'en' : 'fr';
    if (typeof body.text === 'string') {
      const { parseMarkdown } = require('../src/parse-markdown');
      const parsed = parseMarkdown(body.text, { lang });
      if (parsed.empty) {
        sendJson(res, 200, { data: {}, source: 'markdown', repairs: [], errors: [{ code: 'not-resume' }] });
        return;
      }
      const normalized = normalizeResume(parsed.data, { lang });
      sendJson(res, 200, {
        ...normalized,
        source: 'markdown',
        repairs: [
          { code: 'markdown-parsed' },
          ...(parsed.sections.length ? [{ code: 'sections-detected', items: parsed.sections }] : []),
          ...(parsed.ignored.length ? [{ code: 'ignored-sections', items: parsed.ignored }] : []),
          ...normalized.repairs,
        ],
      });
      return;
    }
    sendJson(res, 200, normalizeResume(body.data, { lang }));
    return;
  }

  if (req.method === 'POST' && (url.pathname === '/api/validate' || url.pathname === '/api/preview' || url.pathname === '/api/pdf' || url.pathname === '/api/html' || url.pathname === '/api/markdown')) {
    const body = await readBody(req);
    if (url.pathname === '/api/validate') {
      const { validate } = require('../src/validate');
      sendJson(res, 200, { errors: validate(body.data) });
      return;
    }
    if (url.pathname === '/api/preview') {
      sendJson(res, 200, buildPreview(body.data, body.lang, body.accent, body.theme));
      return;
    }
    try {
      if (url.pathname === '/api/html') {
        sendFile(res, buildHtml(body.data, body.lang, body.accent, body.theme), 'text/html; charset=utf-8', 'cv.html');
        return;
      }
      if (url.pathname === '/api/markdown') {
        sendFile(res, buildMarkdown(body.data, body.lang), 'text/markdown; charset=utf-8', 'cv.md');
        return;
      }
      const runPdf = typeof options.buildPdf === 'function' ? options.buildPdf : buildPdf;
      const pdf = await withPdfSlot(() => runPdf(body.data, body.lang, body.accent, body.theme));
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="cv.pdf"',
        'Content-Length': pdf.length,
        'Cache-Control': 'no-store',
      });
      res.end(pdf);
    } catch (error) {
      sendJson(res, error.status || (error.errors ? 422 : 500), {
        error: error.message,
        errors: error.errors,
        ...(error.code ? { code: error.code } : {}),
        ...(Number.isFinite(error.retryAfter) ? { retryAfter: error.retryAfter } : {}),
      });
    }
    return;
  }

  if (req.method === 'GET') {
    serveStatic(url.pathname, res);
    return;
  }

  sendJson(res, 405, { error: 'Méthode non prise en charge.' });
}

function createServer(options = {}) {
  return http.createServer((req, res) => {
    applySecurityHeaders(res);
    handle(req, res, options).catch((error) => {
      if (res.headersSent) return;
      const status = error.status || 500;
      sendJson(res, status, {
        error: error.message || 'Erreur interne.',
        ...(error.code ? { code: error.code } : {}),
        ...(Number.isFinite(error.retryAfter) ? { retryAfter: error.retryAfter } : {}),
      });
    });
  });
}

function loadEnvFile() {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

if (require.main === module) {
  loadEnvFile();
  const port = resolveListenPort();
  const host = resolveListenHost();
  createServer().listen(port, host, () => {
    const displayHost = host === '0.0.0.0' ? '127.0.0.1' : host;
    console.log(`resume-generator  http://${displayHost}:${port} (listen ${host})`);
  });
}

module.exports = {
  createServer,
  resolveListenHost,
  resolveListenPort,
  pdfConcurrencyLimit,
  SECURITY_HEADERS,
};
