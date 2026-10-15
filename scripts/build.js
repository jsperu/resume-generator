#!/usr/bin/env node

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { validate } = require('../src/validate');
const { render } = require('../src/render');

function parseArgs(argv) {
  const args = { data: null, lang: null, out: null, accent: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--data') {
      args.data = argv[++i];
    } else if (token === '--lang') {
      args.lang = argv[++i];
    } else if (token === '--out') {
      args.out = argv[++i];
    } else if (token === '--accent') {
      args.accent = argv[++i];
    } else {
      throw new Error(`Argument inconnu : ${token}`);
    }
  }
  return args;
}

function printHelp() {
  console.log(`Usage :
  node scripts/build.js --data <fichier.json> --lang fr|en --out <fichier.pdf> [--accent #RRGGBB]

Exemple :
  npm run build -- --data examples/cv.example.json --lang fr --out output/cv-fr.pdf`);
}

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

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const missing = ['data', 'lang', 'out'].filter((key) => !args[key]);
  if (missing.length) {
    printHelp();
    throw new Error(`Arguments manquants : ${missing.map((key) => `--${key}`).join(', ')}.`);
  }
  if (args.lang !== 'fr' && args.lang !== 'en') {
    throw new Error('--lang doit être fr ou en.');
  }
  if (args.accent && !/^#[0-9a-fA-F]{6}$/.test(args.accent)) {
    throw new Error('--accent doit être un hexadécimal #RRGGBB.');
  }

  const data = JSON.parse(fs.readFileSync(args.data, 'utf8'));
  const errors = validate(data);
  if (errors.length) {
    throw new Error(`JSON invalide :\n- ${errors.join('\n- ')}`);
  }

  const html = render(data, args.lang, { accent: args.accent || undefined });
  const htmlPath = path.join(os.tmpdir(), `cv-${process.pid}-${Date.now()}.html`);
  fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
  fs.writeFileSync(htmlPath, html, 'utf8');

  try {
    runWeasyPrint(htmlPath, path.resolve(args.out));
  } finally {
    fs.rmSync(htmlPath, { force: true });
  }

  console.log(`PDF écrit : ${path.resolve(args.out)}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
