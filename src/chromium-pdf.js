/**
 * PDF via Chromium (Playwright page.pdf).
 * Même chemin que Electron printToPDF — validé ATS (1 page et multipage).
 */
const { chromium } = require('playwright');

/**
 * @param {string} html HTML autonome (CSS inliné)
 * @returns {Promise<Buffer>}
 */
async function htmlToPdf(html) {
  if (typeof html !== 'string' || !html.trim()) {
    throw new Error('HTML vide : impossible de générer le PDF.');
  }

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    return Buffer.from(pdf);
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    if (/Executable doesn't exist|browserType\.launch/i.test(message)) {
      throw new Error(
        'Chromium Playwright est introuvable. Lancez : npx playwright install chromium',
      );
    }
    throw error;
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

module.exports = { htmlToPdf };
