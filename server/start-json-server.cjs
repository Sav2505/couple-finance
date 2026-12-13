const fs = require('node:fs');
const path = require('node:path');
const jsonServer = require('json-server');

const seedFile = path.join(__dirname, 'db.example.json');
const databaseFile = process.env.DB_FILE
  ? path.resolve(process.env.DB_FILE)
  : path.join(__dirname, 'db.json');
const distDirectory = path.join(__dirname, '..', 'dist');
const indexFile = path.join(distDirectory, 'index.html');

fs.mkdirSync(path.dirname(databaseFile), { recursive: true });
if (!fs.existsSync(databaseFile)) {
  fs.copyFileSync(seedFile, databaseFile);
}

const port = process.env.PORT || '3030';
const app = jsonServer.create();
const router = jsonServer.router(databaseFile);
const apiPrefixes = ['/wallets', '/history', '/settings', '/db'];

app.use(jsonServer.defaults({ static: distDirectory }));
app.use((req, res, next) => {
  const isApiRequest = apiPrefixes.some((prefix) => (
    req.path === prefix || req.path.startsWith(`${prefix}/`)
  ));

  if (!isApiRequest) return next();
  return router(req, res, next);
});

app.get('*', (req, res, next) => {
  if (!fs.existsSync(indexFile)) {
    return res.status(404).send('Frontend build not found. Run npm run build.');
  }

  return res.sendFile(indexFile, (error) => {
    if (error) next(error);
  });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Finance app listening on port ${port}`);
});