/**
 * Point d’entrée PDF. Par défaut : Chromium (Playwright).
 * Repli optionnel : PDF_ENGINE=weasyprint (binaire système).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { htmlToPdf } = require('./chromium-pdf');

function engineName() {
  const raw = String(process.env.PDF_ENGINE || 'chromium').trim().toLowerCase();
  return raw === 'weasyprint' ? 'weasyprint' : 'chromium';
}

/**
 * @param {string} html HTML du CV
 * @param {{ inlineCss?: boolean }} [meta] Si inlineCss n’est pas true, Chromium exige un HTML autonome.
 * @returns {Promise<Buffer>}
 */
async function renderPdf(html, meta = {}) {
  if (engineName() === 'weasyprint') {
    const { runWeasyPrint } = require('./weasyprint');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-pdf-'));
    const htmlPath = path.join(dir, 'cv.html');
    const pdfPath = path.join(dir, 'cv.pdf');
    try {
      fs.writeFileSync(htmlPath, html);
      runWeasyPrint(htmlPath, pdfPath);
      return fs.readFileSync(pdfPath);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  if (meta.inlineCss === false) {
    throw new Error('Le moteur Chromium exige un HTML avec CSS intégré (inlineCss).');
  }
  return htmlToPdf(html);
}

module.exports = { renderPdf, engineName };
