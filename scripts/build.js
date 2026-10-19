#!/usr/bin/env node

const fs = require('fs');
const os = require('os');
const path = require('path');
const { validate } = require('../src/validate');
const { normalizeResume, describeRepairs } = require('../src/normalize');
const { render } = require('../src/render');
const { runWeasyPrint } = require('../src/weasyprint');
const { THEMES } = require('../src/themes');
const { version } = require('../package.json');

function parseArgs(argv) {
  const args = { data: null, lang: null, out: null, accent: null, theme: null, help: false, version: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
    } else if (token === '--version' || token === '-V') {
      args.version = true;
    } else if (token === '--data') {
      args.data = argv[++i];
    } else if (token === '--lang') {
      args.lang = argv[++i];
    } else if (token === '--out') {
      args.out = argv[++i];
    } else if (token === '--accent') {
      args.accent = argv[++i];
    } else if (token === '--theme') {
      args.theme = argv[++i];
    } else {
      throw new Error(`Argument inconnu : ${token}`);
    }
  }
  return args;
}

function printHelp() {
  console.log(`Usage :
  resume-generator --data <fichier.json> --lang fr|en --out <fichier.pdf> [--accent #RRGGBB] [--theme ${THEMES.join('|')}]

Exemple :
  resume-generator --data examples/cv.example.json --lang fr --out output/cv-fr.pdf`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.version) {
    console.log(version);
    return;
  }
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
  if (args.theme && !THEMES.includes(args.theme)) {
    throw new Error(`--theme doit être : ${THEMES.join(', ')}.`);
  }

  const raw = JSON.parse(fs.readFileSync(args.data, 'utf8'));
  const { data, repairs, errors: fatal } = normalizeResume(raw, { lang: args.lang });
  if (fatal.length) {
    const messages = fatal.map((error) => (error.code === 'root'
      ? 'La racine doit être un objet JSON.'
      : 'Aucune section de CV reconnue (basics, work, education, skills…).'));
    throw new Error(`JSON invalide :\n- ${messages.join('\n- ')}`);
  }
  if (repairs.length) {
    console.error(`Adaptations :\n- ${describeRepairs(repairs).join('\n- ')}`);
  }

  const errors = validate(data);
  if (errors.length) {
    throw new Error(`JSON invalide :\n- ${errors.join('\n- ')}`);
  }

  const html = render(data, args.lang, { accent: args.accent || undefined, theme: args.theme || undefined });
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
