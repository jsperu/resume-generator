#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const appDir = path.join(root, 'app');

if (!fs.existsSync(path.join(appDir, 'node_modules'))) {
  console.error('Dépendances manquantes. Lancez : npm install --prefix app');
  process.exit(1);
}

const children = [
  spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    stdio: 'inherit',
    env: process.env,
  }),
  spawn('npm', ['run', 'dev', '--prefix', appDir], {
    stdio: 'inherit',
    env: process.env,
  }),
];

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const child of children) {
  child.on('exit', (code, signal) => {
    if (signal) return;
    if (code) shutdown(code);
  });
}
