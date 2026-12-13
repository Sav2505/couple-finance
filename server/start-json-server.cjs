const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const seedFile = path.join(__dirname, 'db.json');
const databaseFile = process.env.DB_FILE
  ? path.resolve(process.env.DB_FILE)
  : seedFile;

fs.mkdirSync(path.dirname(databaseFile), { recursive: true });
if (!fs.existsSync(databaseFile)) {
  fs.copyFileSync(seedFile, databaseFile);
}

const port = process.env.PORT || '3030';
const jsonServerCli = require.resolve('json-server/lib/cli/bin.js');
const server = spawn(process.execPath, [
  jsonServerCli,
  databaseFile,
  '--host',
  '0.0.0.0',
  '--port',
  port,
], { stdio: 'inherit' });

server.on('exit', (code) => process.exit(code ?? 0));
process.on('SIGINT', () => server.kill('SIGINT'));
process.on('SIGTERM', () => server.kill('SIGTERM'));