const fs = require('node:fs');
const { createClient } = require('@libsql/client');

function createTursoStore(url, authToken, seedFile) {
  const client = createClient({ url, authToken });

  async function initialize() {
    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    await client.execute('CREATE TABLE IF NOT EXISTS finance_data (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    await client.execute({ sql: 'INSERT OR IGNORE INTO finance_data (id, data) VALUES (1, ?)', args: [JSON.stringify(seed)] });
  }

  async function checkHealth() {
    const result = await client.execute('SELECT id FROM finance_data WHERE id = 1');
    if (!result.rows.length) throw new Error('Finance data is missing from Turso.');
  }

  async function handleRequest(req, res, next) {
    const parts = req.path.split('/').filter(Boolean);
    const [collection, rawId] = parts;
    const isCollection = ['wallets', 'history', 'settings'].includes(collection);
    if (parts.length > 2 || (!isCollection && !(collection === 'db' && parts.length === 1))) return next();
    if (collection === 'db' && req.method !== 'GET') return next();
    if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return next();
    if ((req.method === 'POST' && rawId) || (['PATCH', 'DELETE'].includes(req.method) && !rawId)) return next();

    let transaction;
    try {
      const modifying = req.method !== 'GET';
      if (modifying) transaction = await client.transaction('write');
      const result = await (transaction || client).execute('SELECT data FROM finance_data WHERE id = 1');
      if (!result.rows.length) throw new Error('Finance data is missing from Turso.');
      const data = JSON.parse(result.rows[0].data);

      if (!modifying) {
        if (collection === 'db') return res.json(data);
        if (!rawId) return res.json(data[collection]);
        const item = data[collection].find((entry) => String(entry.id) === rawId);
        return item ? res.json(item) : res.status(404).json({});
      }

      const items = data[collection];
      const index = rawId ? items.findIndex((entry) => String(entry.id) === rawId) : -1;
      if (rawId && index === -1) {
        await transaction.rollback();
        return res.status(404).json({});
      }

      let response;
      if (req.method === 'POST') {
        const id = items.reduce((largest, entry) => Math.max(largest, Number(entry.id) || 0), 0) + 1;
        response = { ...req.body, id };
        items.push(response);
      } else if (req.method === 'PATCH') {
        response = { ...items[index], ...req.body, id: items[index].id };
        items[index] = response;
      } else {
        items.splice(index, 1);
        response = {};
      }

      await transaction.execute({ sql: 'UPDATE finance_data SET data = ? WHERE id = 1', args: [JSON.stringify(data)] });
      await transaction.commit();
      return res.status(req.method === 'POST' ? 201 : 200).json(response);
    } catch (error) {
      if (transaction) await transaction.rollback().catch(() => {});
      console.error('Turso request failed:', error.message);
      return res.status(500).json({ message: 'שמירת הנתונים נכשלה. יש לנסות שוב.' });
    }
  }

  return { initialize, checkHealth, handleRequest, close: () => client.close() };
}

module.exports = { createTursoStore };