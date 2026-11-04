#!/usr/bin/env node
/**
 * Spike : compare WeasyPrint et Chromium printToPDF (proxy Electron).
 * Usage : node scripts/spike-pdf-chromium.js [--out dir]
 * Ne committe pas les PDF ; écrit un résumé JSON + Markdown dans --out.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { chromium } = require(path.join(__dirname, '..', 'app', 'node_modules', '@playwright', 'test'));
const { render } = require('../src/render');
const { runWeasyPrint } = require('../src/weasyprint');
const { THEMES } = require('../src/themes');

const root = path.join(__dirname, '..');
const examplePath = path.join(root, 'examples', 'cv.example.json');

function parseArgs(argv) {
  const args = { out: path.join(root, 'output', 'spike-pdf-chromium') };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') args.out = path.resolve(argv[++i]);
  }
  return args;
}

function pdfInfo(pdfPath) {
  const result = spawnSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
  if (result.status !== 0) return { pages: null, raw: result.stderr || '' };
  const pagesMatch = result.stdout.match(/^Pages:\s+(\d+)/m);
  const sizeMatch = result.stdout.match(/^Page size:\s+(.+)$/m);
  return {
    pages: pagesMatch ? Number(pagesMatch[1]) : null,
    pageSize: sizeMatch ? sizeMatch[1].trim() : null,
  };
}

function compact(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

/**
 * Même logique que scripts/check-reading-order.js, sans imposer
 * « COMPÉTENCES » en capitales ni la puce « • » (thème Fil utilise « – »).
 */
function checkReadingOrder(pdfPath, data) {
  const text = extractText(pdfPath);
  const failures = [];
  let searchFrom = 0;

  for (const job of data.work || []) {
    const positionAt = text.indexOf(job.position, searchFrom);
    const meta = `${job.name} | ${job.location}`;
    const metaAt = positionAt === -1 ? -1 : text.indexOf(meta, positionAt);
    if (positionAt === -1 || metaAt === -1) {
      failures.push(`Poste introuvable ou séparé de sa ligne société : ${job.position} / ${job.name}`);
      continue;
    }

    let nextAt = text.length;
    for (const other of data.work || []) {
      const found = text.indexOf(other.position, metaAt + meta.length);
      if (found !== -1) nextAt = Math.min(nextAt, found);
    }
    const region = compact(text.slice(metaAt, nextAt));
    if (job.summary && !region.includes(compact(job.summary))) {
      failures.push(`Résumé séparé du poste ${job.name}`);
    }
    for (const highlight of job.highlights || []) {
      if (!region.includes(compact(highlight))) {
        failures.push(`Puce séparée du poste ${job.name} : ${highlight}`);
      }
    }
    searchFrom = metaAt;
  }

  if (!/compétences/i.test(text)) failures.push('Section Compétences absente.');
  if (!text.includes('Présent')) failures.push('Texte attendu absent : Présent');
  if (!/[•–-]/.test(text)) failures.push('Aucune puce (•, – ou -) dans le texte extrait.');

  return {
    ok: failures.length === 0,
    output: failures.length ? failures.join('\n') : `Ordre de lecture OK : ${pdfPath}`,
  };
}

function extractText(pdfPath) {
  // Sans -layout : même mode que scripts/check-reading-order.js (ordre ATS).
  const result = spawnSync('pdftotext', ['-enc', 'UTF-8', pdfPath, '-'], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || 'pdftotext a échoué');
  return result.stdout;
}

function textStats(text) {
  const compact = text.replace(/\s+/g, ' ').trim();
  return {
    chars: compact.length,
    lines: text.split('\n').filter((line) => line.trim()).length,
    hasBullet: text.includes('•'),
  };
}

async function chromiumPdf(html, pdfPath) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.emulateMedia({ media: 'print' });
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
  } finally {
    await browser.close();
  }
}

function weasyPdf(html, pdfPath) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-spike-'));
  const htmlPath = path.join(dir, 'cv.html');
  try {
    fs.writeFileSync(htmlPath, html);
    runWeasyPrint(htmlPath, pdfPath);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  fs.mkdirSync(args.out, { recursive: true });
  const data = JSON.parse(fs.readFileSync(examplePath, 'utf8'));
  const results = [];

  for (const theme of THEMES) {
    const base = path.join(args.out, theme);
    fs.mkdirSync(base, { recursive: true });

    const weasyHtml = render(data, 'fr', { theme, accent: '#1C1B22' });
    const chromeHtml = render(data, 'fr', { theme, accent: '#1C1B22', inlineCss: true });

    const weasyPath = path.join(base, 'weasyprint.pdf');
    const chromePath = path.join(base, 'chromium.pdf');
    fs.writeFileSync(path.join(base, 'chromium.html'), chromeHtml);

    weasyPdf(weasyHtml, weasyPath);
    await chromiumPdf(chromeHtml, chromePath);

    const weasyText = extractText(weasyPath);
    const chromeText = extractText(chromePath);
    const weasyCheck = checkReadingOrder(weasyPath, data);
    const chromeCheck = checkReadingOrder(chromePath, data);
    const textIdentical = weasyText === chromeText;

    const row = {
      theme,
      textIdentical,
      weasyprint: {
        ...pdfInfo(weasyPath),
        bytes: fs.statSync(weasyPath).size,
        ats: weasyCheck,
        text: textStats(weasyText),
      },
      chromium: {
        ...pdfInfo(chromePath),
        bytes: fs.statSync(chromePath).size,
        ats: chromeCheck,
        text: textStats(chromeText),
      },
    };
    results.push(row);
    console.log(
      `${theme}: weasy ATS=${row.weasyprint.ats.ok} pages=${row.weasyprint.pages} | chromium ATS=${row.chromium.ats.ok} pages=${row.chromium.pages}`,
    );
    if (!row.chromium.ats.ok) console.log(`  chromium: ${row.chromium.ats.output}`);
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    example: 'examples/cv.example.json',
    lang: 'fr',
    accent: '#1C1B22',
    engines: {
      weasyprint: String(spawnSync('weasyprint', ['--version'], { encoding: 'utf8' }).stdout || '').trim(),
      chromium: 'Playwright chromium page.pdf (proxy Electron printToPDF)',
    },
    results,
  };

  fs.writeFileSync(path.join(args.out, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);

  const allChromeOk = results.every((row) => row.chromium.ats.ok);
  const allWeasyOk = results.every((row) => row.weasyprint.ats.ok);
  const pageDiffs = results.filter((row) => row.weasyprint.pages !== row.chromium.pages);
  const textDiffs = results.filter((row) => !row.textIdentical);

  let verdict;
  if (allChromeOk && pageDiffs.length === 0 && textDiffs.length === 0) {
    verdict = 'go-chromium';
  } else if (allChromeOk) {
    verdict = 'go-chromium-with-layout-diff';
  } else {
    verdict = 'keep-weasyprint';
  }

  const md = [
    '# Spike PDF — WeasyPrint vs Chromium',
    '',
    `Généré le ${summary.generatedAt} (UTC).`,
    '',
    'Proxy Electron : Playwright `page.pdf` (Chromium headless).',
    'Référence : WeasyPrint sur le même HTML (sans `inlineCss` pour WeasyPrint, avec `inlineCss` pour Chromium).',
    '',
    `**Verdict automatique :** \`${verdict}\``,
    '',
    '- `go-chromium` : ATS OK, mêmes pages, même texte extrait',
    '- `go-chromium-with-layout-diff` : ATS OK, mais pagination ou wrapping différent → OK si le pixel-perfect WeasyPrint n’est pas exigé',
    '- `keep-weasyprint` : échec ATS Chromium → garder WeasyPrint (sidecar ou serveur)',
    '',
    '| Thème | Weasy pages | Chromium pages | ATS Weasy | ATS Chromium | Texte `pdftotext` |',
    '|---|---:|---:|---|---|---|',
    ...results.map((row) => (
      `| ${row.theme} | ${row.weasyprint.pages} | ${row.chromium.pages} | ${row.weasyprint.ats.ok ? 'OK' : 'KO'} | ${row.chromium.ats.ok ? 'OK' : 'KO'} | ${row.textIdentical ? 'identique' : 'différence mineure'} |`
    )),
    '',
    '## Détails ATS Chromium',
    '',
  ];

  for (const row of results) {
    md.push(`### ${row.theme}`);
    md.push('');
    md.push(row.chromium.ats.ok ? 'Ordre de lecture OK.' : row.chromium.ats.output || 'échec');
    md.push('');
  }

  md.push('## Lecture');
  md.push('');
  md.push(`- WeasyPrint ATS global : ${allWeasyOk ? 'OK' : 'KO'}`);
  md.push(`- Chromium ATS global : ${allChromeOk ? 'OK' : 'KO'}`);
  md.push(`- Thèmes avec pages différentes : ${pageDiffs.length ? pageDiffs.map((row) => row.theme).join(', ') : 'aucun'}`);
  md.push(`- Thèmes avec texte extrait différent : ${textDiffs.length ? textDiffs.map((row) => row.theme).join(', ') : 'aucun'}`);
  md.push('');
  md.push('Les PDF générés restent hors git (`output/` ou artefacts CI). Relancer :');
  md.push('');
  md.push('```bash');
  md.push('node scripts/spike-pdf-chromium.js --out output/spike-pdf-chromium');
  md.push('```');
  md.push('');

  fs.writeFileSync(path.join(args.out, 'REPORT.md'), `${md.join('\n')}\n`);
  console.log(`\nVerdict: ${verdict}`);
  console.log(`Rapport: ${path.join(args.out, 'REPORT.md')}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
