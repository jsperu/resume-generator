const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const { buildHtml, buildMarkdown, buildPdf, buildPreview, safeAccent } = require('./preview');
const { render } = require('../src/render');
const { validate } = require('../src/validate');
const { createServer, resolveListenHost, resolveListenPort, pdfConcurrencyLimit } = require('./index');

const example = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'examples', 'cv.example.json'), 'utf8'));

test('le rendu PDF garde le lien CSS file://', () => {
  const html = render(example, 'fr', { accent: '#112233' });
  assert.match(html, /<link rel="stylesheet" href="file:/);
  assert.equal(html.includes('font-family: Arial'), false);
  assert.match(html, /--accent:\s*#112233/);
});

test('l’aperçu inline le même CSS et ignore un accent dangereux', () => {
  const preview = buildPreview(example, 'fr', '#112233');
  assert.match(preview.html, /<style>/);
  assert.equal(preview.html.includes('<link rel="stylesheet"'), false);
  assert.match(preview.html, /font-family: Arial/);
  assert.match(preview.html, /Alex Fictive/);
  assert.equal(preview.errors.length, 0);

  const hostile = buildPreview(example, 'fr', '#112233; } body { background: red');
  assert.equal(safeAccent('#112233; } body { background: red'), undefined);
  assert.equal(hostile.html.includes('background: red'), false);
});

test('un brouillon vide produit quand même un HTML', () => {
  const preview = buildPreview(null, 'fr');
  assert.match(preview.html, /<style>/);
  assert.ok(preview.errors.length > 0);
});

test('le PDF exemple commence par %PDF (Chromium)', async (t) => {
  try {
    const pdf = await buildPdf(example, 'en', '#059669');
    assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  } catch (error) {
    if (String(error.message).includes('introuvable')) {
      t.skip('Chromium Playwright absent');
      return;
    }
    throw error;
  }
});

test('buildPdf refuse un JSON invalide', async () => {
  await assert.rejects(() => buildPdf({ basics: {} }, 'fr'), (error) => {
    assert.ok(error.errors.length > 0);
    return true;
  });
});

test('le HTML exporté embarque le CSS et l’accent', () => {
  const html = buildHtml(example, 'fr', '#112233');
  assert.match(html, /<style>/);
  assert.match(html, /--accent:\s*#112233/);
  assert.equal(html.includes('file:'), false);
  assert.match(html, /Alex Fictive/);
});

test('les champs facultatifs vides ne laissent ni séparateur ni bloc vide', () => {
  const partial = JSON.parse(JSON.stringify(example));
  partial.basics.phone = '';
  partial.basics.email = '';
  partial.basics.url = '';
  partial.basics.location.postalCode = '';
  partial.work[0].location = '';
  partial.certificates[0].issuer = '';
  partial.languages[0].fluency = '';

  assert.deepEqual(validate(partial), []);

  const html = buildHtml(partial, 'fr');
  // Contact : ville puis lien LinkedIn, sans séparateur fantôme.
  assert.ok(html.includes('<p class="contact-info">Example City | <a href="https://www.linkedin.com/in/example">LinkedIn : www.linkedin.com/in/example</a></p>'));
  assert.ok(!html.includes('|  |'));
  // Expérience : société puis période, sans trou pour le lieu vide.
  assert.ok(html.includes('<p class="job-meta"><span class="company">Fictional GmbH</span> | <span class="job-period">'));
  // Certificat : nom puis date, sans séparateur pour l’émetteur vide.
  assert.ok(html.includes('<p class="cert-name">Fictional certificate | <span class="cert-date">2019</span></p>'));
  // Langue : nom seul, sans « : » pour le niveau vide.
  assert.ok(html.includes('<p class="language-item"><span class="language-name">Example language</span></p>'));
});

test('une section entièrement vide disparaît du rendu', () => {
  const draft = JSON.parse(JSON.stringify(example));
  draft.skills.categories = {};
  draft.work = [];
  const preview = buildPreview(draft, 'fr');
  // Le CSS inliné contient des commentaires français : on vérifie les balises rendues.
  assert.ok(!preview.html.includes('<section class="section skills-section">'));
  assert.ok(!preview.html.includes('<h2 class="section-title">Compétences</h2>'));
  assert.ok(!preview.html.includes('<h2 class="section-title">Expérience professionnelle</h2>'));
});

test('un lien hors http, https ou mailto reste du texte, et une date brute est échappée', () => {
  const preview = buildPreview({
    basics: {
      name: 'Alex',
      url: 'mailto:alex@example.com',
      profiles: [
        { network: 'Piège', url: 'javascript:alert(1)' },
        { network: 'Donnée', url: 'data:text/html,bonjour' },
      ],
    },
    work: [{ position: 'Rôle', name: 'Société', startDate: '<img src=x onerror=alert(1)>', endDate: '' }],
  }, 'fr');

  assert.match(preview.html, /href="mailto:alex@example.com"/);
  assert.equal(preview.html.includes('href="javascript:'), false);
  assert.equal(preview.html.includes('href="data:'), false);
  assert.match(preview.html, /Piège : javascript:alert\(1\)/);
  assert.match(preview.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.equal(preview.html.includes('<img'), false);
});

test('un CV réduit au nom ne montre aucun bloc fantôme', () => {
  const preview = buildPreview({ basics: { name: 'Seul Nom' }, skills: { categories: {} }, work: [] }, 'fr');
  assert.ok(preview.html.includes('Seul Nom'));
  assert.ok(!preview.html.includes('class="contact-info"'));
  assert.ok(!preview.html.includes('class="title"'));
  assert.ok(!preview.html.includes('class="tagline"'));
  assert.ok(!preview.html.includes('class="summary"'));
});

test('validate accepte les coordonnées absentes', () => {
  const partial = JSON.parse(JSON.stringify(example));
  delete partial.basics.phone;
  delete partial.basics.email;
  delete partial.basics.url;
  delete partial.basics.location;
  delete partial.work[0].location;
  assert.deepEqual(validate(partial), []);
});

test('le thème du CV est validé et appliqué au rendu', () => {
  const html = render(example, 'fr', { theme: 'serif' });
  assert.match(html, /<body class="theme-serif">/);
  const fallback = render(example, 'fr', { theme: 'inconnu' });
  assert.match(fallback, /<body class="theme-classique">/);
  const preview = buildPreview(example, 'fr', '#112233', 'compact');
  assert.match(preview.html, /<body class="theme-compact">/);
  const fil = buildPreview(example, 'fr', '#112233', 'fil');
  assert.match(fil.html, /<body class="theme-fil">/);
  assert.match(fil.html, /font-family:\s*"Fraunces"/);
  assert.equal(fil.html.includes('@import'), false);
});

test('le Markdown reprend les titres et les dates du CV', () => {
  const markdown = buildMarkdown(example, 'fr');
  assert.match(markdown, /^# Alex Fictive\n/);
  assert.match(markdown, /## Compétences/);
  assert.match(markdown, /\*\*Sample Skill\*\*/);
  assert.match(markdown, /## Expérience professionnelle/);
  assert.match(markdown, /Mar 2022 - Présent/);
  assert.equal(markdown.includes('<html'), false);
  assert.match(buildMarkdown(example, 'en'), /Mar 2022 - Present/);
});

test('HTML et Markdown refusent un JSON invalide', () => {
  for (const build of [buildHtml, buildMarkdown]) {
    assert.throws(() => build({ basics: {} }, 'fr'), (error) => {
      assert.ok(error.errors.length > 0);
      return true;
    });
  }
});

test('HOST et PORT se résolvent pour prod, sidecar et override', () => {
  assert.equal(resolveListenHost({}), '127.0.0.1');
  // production seule ne change pas le bind — HOST explicite requis (Docker/Coolify)
  assert.equal(resolveListenHost({ NODE_ENV: 'production' }), '127.0.0.1');
  assert.equal(resolveListenHost({ HOST: '127.0.0.1', NODE_ENV: 'production' }), '127.0.0.1');
  assert.equal(resolveListenHost({ HOST: '0.0.0.0' }), '0.0.0.0');
  assert.equal(resolveListenHost({ HOST: '0.0.0.0', NODE_ENV: 'production' }), '0.0.0.0');
  assert.equal(resolveListenPort({}), 8787);
  assert.equal(resolveListenPort({ PORT: '3000' }), 3000);
  assert.equal(pdfConcurrencyLimit({}), 2);
  assert.equal(pdfConcurrencyLimit({ PDF_MAX_CONCURRENT: '1' }), 1);
  assert.equal(pdfConcurrencyLimit({ PDF_MAX_CONCURRENT: '0' }), 2);
});

test('le serveur expose l’exemple, la validation et l’aperçu', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    const healthBody = await health.json();
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.service, 'resume-generator');
    assert.equal(typeof healthBody.version, 'string');
    assert.equal(typeof healthBody.uptime, 'number');
    assert.match(healthBody.node, /^v/);
    assert.equal(typeof healthBody.pdf.active, 'number');
    assert.equal(typeof healthBody.pdf.limit, 'number');

    const exampleResponse = await fetch(`${base}/api/example`);
    const exampleBody = await exampleResponse.json();
    assert.equal(exampleBody.basics.name, 'Alex Fictive');

    const invalid = await fetch(`${base}/api/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { skills: [] } }),
    });
    const invalidBody = await invalid.json();
    assert.ok(invalidBody.errors.some((error) => error.includes('skills')));

    const adapted = await fetch(`${base}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lang: 'fr',
        data: {
          basics: { name: 'Jean', location: { city: 'Lille' } },
          skills: [{ name: 'Front-End', level: 'Expert', keywords: ['Vue.js'] }],
          work: [{ name: 'Decathlon', position: 'Dev', location: 'Lille', startDate: '01/2017' }],
        },
      }),
    });
    const adaptedBody = await adapted.json();
    assert.equal(adapted.status, 200);
    assert.deepEqual(adaptedBody.errors, []);
    assert.equal(adaptedBody.source, 'json-resume');
    assert.deepEqual(adaptedBody.data.skills.categories, { 'Front-End': ['Vue.js'] });
    assert.equal(adaptedBody.data.work[0].startDate, '2017-01');
    assert.deepEqual(adaptedBody.data.basics.tagline, 'Lille');
    assert.ok(adaptedBody.repairs.some((repair) => repair.code === 'skills-array'));

    const refusedImport = await fetch(`${base}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { foo: 'bar' } }),
    });
    const refusedImportBody = await refusedImport.json();
    assert.equal(refusedImport.status, 200);
    assert.deepEqual(refusedImportBody.errors, [{ code: 'not-resume' }]);

    const markdownImport = await fetch(`${base}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lang: 'fr',
        text: '# Camille Martin\n\n## Expériences\n\n### Dev — ACME\nMars 2020 - Présent\n- Un résultat\n',
      }),
    });
    const markdownImportBody = await markdownImport.json();
    assert.equal(markdownImport.status, 200);
    assert.equal(markdownImportBody.source, 'markdown');
    assert.equal(markdownImportBody.data.basics.name, 'Camille Martin');
    assert.equal(markdownImportBody.data.work[0].name, 'ACME');
    assert.equal(markdownImportBody.data.work[0].startDate, '2020-03');
    assert.ok(markdownImportBody.repairs.some((repair) => repair.code === 'markdown-parsed'));

    const emptyMarkdown = await fetch(`${base}/api/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '   ' }),
    });
    const emptyMarkdownBody = await emptyMarkdown.json();
    assert.deepEqual(emptyMarkdownBody.errors, [{ code: 'not-resume' }]);

    const preview = await fetch(`${base}/api/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: {}, lang: 'fr' }),
    });
    const previewBody = await preview.json();
    assert.equal(preview.status, 200);
    assert.match(previewBody.html, /<style>/);

    const broken = await fetch(`${base}/api/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });
    assert.equal(broken.status, 400);

    const html = await fetch(`${base}/api/html`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: example, lang: 'fr', accent: '#112233' }),
    });
    assert.equal(html.status, 200);
    assert.match(html.headers.get('content-disposition'), /filename="cv\.html"/);
    assert.match(await html.text(), /<style>/);

    const markdown = await fetch(`${base}/api/markdown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: example, lang: 'fr' }),
    });
    assert.equal(markdown.status, 200);
    assert.match(markdown.headers.get('content-disposition'), /filename="cv\.md"/);
    assert.match(await markdown.text(), /^# Alex Fictive/);

    const refused = await fetch(`${base}/api/markdown`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { basics: {} }, lang: 'fr' }),
    });
    const refusedBody = await refused.json();
    assert.equal(refused.status, 422);
    assert.ok(refusedBody.errors.length > 0);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test('la concurrence PDF renvoie 503 quand le slot est saturé', async () => {
  const previous = process.env.PDF_MAX_CONCURRENT;
  process.env.PDF_MAX_CONCURRENT = '1';

  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  const server = createServer({
    buildPdf: async () => {
      await hold;
      return Buffer.from('%PDF-test');
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const body = JSON.stringify({ data: example, lang: 'fr' });

  try {
    const first = fetch(`${base}/api/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    for (let i = 0; i < 50; i += 1) {
      const snap = await (await fetch(`${base}/api/health`)).json();
      if (snap.pdf.active >= 1) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const busy = await fetch(`${base}/api/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(busy.status, 503);
    assert.equal(busy.headers.get('retry-after'), '5');
    const busyBody = await busy.json();
    assert.equal(busyBody.code, 'pdf-busy');

    release();
    const firstResponse = await first;
    assert.equal(firstResponse.status, 200);
    assert.equal((await firstResponse.arrayBuffer()).byteLength > 0, true);
  } finally {
    if (previous === undefined) delete process.env.PDF_MAX_CONCURRENT;
    else process.env.PDF_MAX_CONCURRENT = previous;
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
