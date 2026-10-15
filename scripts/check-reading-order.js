#!/usr/bin/env node

const fs = require('fs');
const { spawnSync } = require('child_process');

function parseArgs(argv) {
  const args = { data: null, pdf: null, expect: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--data') args.data = argv[++i];
    else if (token === '--pdf') args.pdf = argv[++i];
    else if (token === '--expect') args.expect.push(argv[++i]);
    else throw new Error(`Argument inconnu : ${token}`);
  }
  return args;
}

function compact(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

function pdftotext(pdfPath) {
  const result = spawnSync('pdftotext', ['-enc', 'UTF-8', pdfPath, '-'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr || `pdftotext a échoué (code ${result.status}).`);
  }
  return result.stdout;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.data || !args.pdf) {
    throw new Error('Usage : node scripts/check-reading-order.js --data <json> --pdf <pdf> [--expect texte]');
  }

  const data = JSON.parse(fs.readFileSync(args.data, 'utf8'));
  const text = pdftotext(args.pdf);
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

  for (const expected of args.expect) {
    if (!text.includes(expected)) failures.push(`Texte attendu absent : ${expected}`);
  }

  if (!text.includes('•')) failures.push('Aucune puce « • » dans le texte extrait.');

  if (failures.length) {
    throw new Error(failures.join('\n'));
  }
  console.log(`Ordre de lecture OK : ${args.pdf}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
