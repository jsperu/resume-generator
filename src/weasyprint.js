/**
 * Ancien moteur PDF. Conservé pour le repli `PDF_ENGINE=weasyprint`.
 * Le chemin par défaut est Chromium (`src/chromium-pdf.js`).
 */
const { spawnSync } = require('child_process');

function runWeasyPrint(htmlPath, pdfPath) {
  const attempts = [
    { cmd: 'weasyprint', args: [htmlPath, pdfPath] },
    { cmd: 'python3', args: ['-m', 'weasyprint', htmlPath, pdfPath] },
  ];

  for (const attempt of attempts) {
    const result = spawnSync(attempt.cmd, attempt.args, { encoding: 'utf8' });
    if (result.error && result.error.code === 'ENOENT') continue;
    if (result.status === 0) return;
    const detail = [result.stdout, result.stderr].filter(Boolean).join('\n');
    throw new Error(detail || `${attempt.cmd} a échoué (code ${result.status}).`);
  }

  throw new Error('weasyprint est introuvable. Installez WeasyPrint puis relancez la commande.');
}

module.exports = { runWeasyPrint };
