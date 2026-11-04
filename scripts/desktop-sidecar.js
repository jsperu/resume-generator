#!/usr/bin/env node
/**
 * Point d’entrée du sidecar Node pour l’app desktop Tauri (release).
 * Rust lance ce script avec cwd = racine embarquée (resources) et PORT.
 */
const path = require('path');

const root = process.env.RESUME_GENERATOR_ROOT || path.join(__dirname, '..');
process.chdir(root);

const { createServer } = require(path.join(root, 'server', 'index.js'));

const port = Number(process.env.PORT || 18787);
const host = process.env.HOST || '127.0.0.1';

createServer().listen(port, host, () => {
  process.stdout.write(`resume-generator-sidecar http://${host}:${port}\n`);
});
