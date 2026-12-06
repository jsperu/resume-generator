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

const serverEnv = {
  ...process.env,
  // Vite + Tauri parlent à 127.0.0.1 ; ne pas hériter d’un HOST=0.0.0.0 (Docker).
  HOST: process.env.RESUME_DEV_HOST || '127.0.0.1',
};

const children = [
  spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    stdio: 'inherit',
    env: serverEnv,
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
