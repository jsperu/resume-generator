#!/usr/bin/env node
/**
 * Point d’entrée du sidecar Node pour l’app desktop Tauri (release).
 * Rust lance ce script avec cwd = racine (RG_PROJECT_ROOT), PORT et HOST=127.0.0.1.
 */
const path = require('path');

const root = process.env.RESUME_GENERATOR_ROOT || path.join(__dirname, '..');
process.chdir(root);

const {
  createServer,
  resolveListenHost,
  resolveListenPort,
} = require(path.join(root, 'server', 'index.js'));

// Desktop : toujours le loopback sauf override explicite (Rust pose HOST=127.0.0.1).
if (!process.env.HOST || !String(process.env.HOST).trim()) {
  process.env.HOST = '127.0.0.1';
}
if (!process.env.PORT || !String(process.env.PORT).trim()) {
  process.env.PORT = '18787';
}

const port = resolveListenPort();
const host = resolveListenHost();

createServer().listen(port, host, () => {
  process.stdout.write(`resume-generator-sidecar http://${host}:${port}\n`);
});
