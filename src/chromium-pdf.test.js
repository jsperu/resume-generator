const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const test = require('node:test');
const { render } = require('./render');
const { htmlToPdf } = require('./chromium-pdf');
const { engineName } = require('./pdf');

const example = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'examples', 'cv.example.json'), 'utf8'),
);

test('le moteur PDF par défaut est Chromium', () => {
  assert.equal(engineName(), 'chromium');
});

test('htmlToPdf produit un PDF lisible ATS', async (t) => {
  let pdf;
  try {
    const html = render(example, 'fr', { inlineCss: true, theme: 'classique' });
    pdf = await htmlToPdf(html);
  } catch (error) {
    if (String(error.message).includes('introuvable')) {
      t.skip('Chromium Playwright absent');
      return;
    }
    throw error;
  }

  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');

  const tmp = path.join(require('os').tmpdir(), `rg-chrome-${process.pid}.pdf`);
  fs.writeFileSync(tmp, pdf);
  try {
    const check = spawnSync(
      process.execPath,
      [
        path.join(__dirname, '..', 'scripts', 'check-reading-order.js'),
        '--data', path.join(__dirname, '..', 'examples', 'cv.example.json'),
        '--pdf', tmp,
        '--expect', 'Présent',
        '--expect', 'COMPÉTENCES',
      ],
      { encoding: 'utf8' },
    );
    assert.equal(check.status, 0, check.stderr || check.stdout);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
});
