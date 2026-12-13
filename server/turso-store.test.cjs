const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const jsonServer = require('json-server');
const { createTursoStore } = require('./turso-store.cjs');

test('Turso storage retains changes after restart', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-test-'));
  const url = pathToFileURL(path.join(directory, 'database.db')).href;
  const seed = path.join(__dirname, 'db.example.json');
  let store = createTursoStore(url, undefined, seed);
  let server;

  async function start() {
    await store.initialize();
    const app = jsonServer.create();
    app.use(jsonServer.bodyParser);
    app.use(store.handleRequest);
    server = await new Promise((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    return `http://127.0.0.1:${server.address().port}`;
  }

  async function stop() {
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    store.close();
  }

  try {
    let base = await start();
    await store.checkHealth();
    const created = await fetch(`${base}/wallets`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Test', balance: 100 }),
    });
    assert.equal(created.status, 201);
    assert.deepEqual(await created.json(), { name: 'Test', balance: 100, id: 1 });
    const planning = { monthlyIncome: 10000, monthlyExpenses: 6000, checkingWalletId: 1, forecastPeriod: { value: 18, unit: 'months' }, wallets: { 1: { annualReturn: 12, monthlyContribution: 1000, externalContribution: 400 } }, plannedExpenses: [{ id: 'wedding', reason: 'Wedding', amount: 5000, date: '2027-06-01', walletId: 1, notes: 'Venue' }], plannedIncomes: [{ id: 'bonus', source: 'Bonus', amount: 2000, date: '2027-05-01', walletId: 1, notes: 'Work' }] };
    const updatedSettings = await fetch(`${base}/settings/1`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planning }),
    });
    assert.equal(updatedSettings.status, 200);
    await stop();

    store = createTursoStore(url, undefined, seed);
    base = await start();
    assert.deepEqual(await (await fetch(`${base}/wallets`)).json(), [{ name: 'Test', balance: 100, id: 1 }]);
    const settings = await (await fetch(`${base}/settings/1`)).json();
    assert.deepEqual(settings.planning, planning);
    assert.equal(settings.currency, 'ILS');
    const updated = await fetch(`${base}/wallets/1`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ balance: 200 }),
    });
    assert.equal((await updated.json()).balance, 200);
    assert.equal((await fetch(`${base}/wallets/99`, { method: 'DELETE' })).status, 404);
    assert.equal((await fetch(`${base}/wallets/1`, { method: 'DELETE' })).status, 200);
    assert.deepEqual(await (await fetch(`${base}/wallets`)).json(), []);
    store.close();
    await assert.rejects(store.checkHealth());
  } finally {
    await stop();
    try {
      fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
    } catch (error) {
      if (process.platform !== 'win32' || error.code !== 'EPERM') throw error;
    }
  }
});

test('import refuses to overwrite an existing backup', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-import-'));
  const backupPath = path.join(directory, 'backup.json');
  const url = pathToFileURL(path.join(directory, 'database.db')).href;
  const backup = { wallets: [{ id: 1, name: 'Test' }], history: [], settings: [{ id: 1 }] };
  fs.writeFileSync(backupPath, JSON.stringify(backup));
  const script = path.join(__dirname, '..', 'scripts', 'import-database.cjs');
  const options = { encoding: 'utf8', env: { ...process.env, TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: '' } };

  try {
    const first = spawnSync(process.execPath, [script, backupPath], options);
    assert.equal(first.status, 0, first.stderr);
    const second = spawnSync(process.execPath, [script, backupPath], options);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /already contains data/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  }
});