const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@libsql/client');

async function main() {
  const file = process.argv[2];
  if (!process.env.TURSO_DATABASE_URL || !file) {
    throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN and provide the path to the JSON backup.');
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!['wallets', 'history', 'settings'].every((key) => Array.isArray(data[key]))) {
    throw new Error('The backup must contain wallets, history, and settings arrays.');
  }
  const seed = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'db.example.json'), 'utf8')));
  const client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
  try {
    await client.execute('CREATE TABLE IF NOT EXISTS finance_data (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    const result = await client.execute({
      sql: 'INSERT INTO finance_data (id, data) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data WHERE finance_data.data = ?',
      args: [JSON.stringify(data), seed],
    });
    if (!result.rowsAffected) throw new Error('The database already contains data; import was cancelled.');
    console.log('Backup imported successfully.');
  } finally {
    client.close();
  }
}

main().catch((error) => {
  console.error('Import failed:', error.message);
  process.exitCode = 1;
});