const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('health endpoint reports database availability without authentication', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-health-'));
  const databaseFile = path.join(directory, 'db.json');
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const child = spawn(process.execPath, [path.join(__dirname, 'start-json-server.cjs')], {
    env: { ...process.env, APP_USERNAME: 'test', APP_PASSWORD: 'test', PORT: String(port), DB_FILE: databaseFile, TURSO_DATABASE_URL: '', TURSO_AUTH_TOKEN: '', RENDER: '', RENDER_EXTERNAL_URL: `http://127.0.0.1:${port}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Server startup timed out')), 10000);
      let output = '';
      child.stdout.on('data', (data) => {
        output += data.toString();
        if (output.includes('Finance app listening') && output.includes('[keep-alive] Health request succeeded (HTTP 200).')) {
          clearTimeout(timeout);
          resolve();
        }
      });
      child.once('exit', () => {
        clearTimeout(timeout);
        reject(new Error('Server exited during startup'));
      });
    });
    const url = `http://127.0.0.1:${port}/health`;
    const healthy = await fetch(url);
    assert.equal(healthy.status, 200);
    assert.equal(healthy.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await healthy.json(), { status: 'ok' });
    fs.unlinkSync(databaseFile);
    const unhealthy = await fetch(url);
    assert.equal(unhealthy.status, 503);
    assert.deepEqual(await unhealthy.json(), { status: 'unavailable' });
  } finally {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  }
});