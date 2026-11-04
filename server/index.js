const fs = require('fs');
const http = require('http');
const path = require('path');
const { buildHtml, buildMarkdown, buildPdf, buildPreview } = require('./preview');

const root = path.join(__dirname, '..');
const examplePath = path.join(root, 'examples', 'cv.example.json');
const distDir = path.join(root, 'app', 'dist');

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
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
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

async function handle(req, res) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/example') {
    sendJson(res, 200, JSON.parse(fs.readFileSync(examplePath, 'utf8')));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/ai') {
    const { resolveConfig } = require('./ai/config');
    const config = resolveConfig();
    sendJson(res, 200, {
      ready: Boolean(config.ok),
      provider: config.provider,
      code: config.ok ? null : config.code,
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/improve') {
    const body = await readBody(req);
    const { improveSection } = require('./ai/improve');
    const result = await improveSection({
      section: body.section,
      data: body.data,
      lang: body.lang === 'en' ? 'en' : 'fr',
      instruction: typeof body.instruction === 'string' ? body.instruction : undefined,
    });
    if (!result.ok) {
      const status = result.code === 'missing-key' || result.code === 'unknown-provider'
        ? 503
        : result.code === 'bad-request'
          ? 400
          : result.code === 'invalid-output'
            ? 422
            : 502;
      sendJson(res, status, { error: result.error, code: result.code });
      return;
    }
    sendJson(res, 200, { analysis: result.analysis, proposal: result.proposal });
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
      const pdf = await buildPdf(body.data, body.lang, body.accent, body.theme);
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="cv.pdf"',
        'Content-Length': pdf.length,
        'Cache-Control': 'no-store',
      });
      res.end(pdf);
    } catch (error) {
      sendJson(res, error.errors ? 422 : 500, { error: error.message, errors: error.errors });
    }
    return;
  }

  if (req.method === 'GET') {
    serveStatic(url.pathname, res);
    return;
  }

  sendJson(res, 405, { error: 'Méthode non prise en charge.' });
}

function createServer() {
  return http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      if (res.headersSent) return;
      const status = error.status || 500;
      sendJson(res, status, { error: error.message || 'Erreur interne.' });
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8787);
  createServer().listen(port, '127.0.0.1', () => {
    console.log(`resume-generator  http://127.0.0.1:${port}`);
  });
}

module.exports = { createServer };
