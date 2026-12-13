const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const jsonServer = require('json-server');

const seedFile = path.join(__dirname, 'db.example.json');
const databaseFile = process.env.DB_FILE
  ? path.resolve(process.env.DB_FILE)
  : path.join(__dirname, 'db.json');
const distDirectory = path.join(__dirname, '..', 'dist');
const indexFile = path.join(distDirectory, 'index.html');
const username = process.env.APP_USERNAME;
const password = process.env.APP_PASSWORD;
const sessionKey = username && password
  ? crypto.createHmac('sha256', `${username}:${password}`).update('couple-finance-session').digest()
  : null;
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const loginWindowMs = 15 * 60 * 1000;
const maxLoginAttempts = 10;
const loginAttempts = new Map();

if (!username || !password) {
  throw new Error('APP_USERNAME and APP_PASSWORD must be configured before starting the server.');
}

function safeEqual(value, expected) {
  if (typeof value !== 'string') return false;
  const providedBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

function createSessionToken() {
  const payload = Buffer.from(JSON.stringify({ username, expiresAt: Date.now() + sessionLifetimeMs }))
    .toString('base64url');
  const signature = crypto.createHmac('sha256', sessionKey).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function getValidSession(req) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token || token.length > 2048) return false;

  const [payload, providedSignature, ...extraParts] = token.split('.');
  if (!payload || !providedSignature || extraParts.length > 0) return false;

  const expectedSignature = crypto.createHmac('sha256', sessionKey).update(payload).digest();
  const providedBuffer = Buffer.from(providedSignature, 'base64url');
  if (providedBuffer.length !== expectedSignature.length
    || !crypto.timingSafeEqual(providedBuffer, expectedSignature)) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return session.username === username
      && Number.isFinite(session.expiresAt)
      && session.expiresAt > Date.now();
  } catch {
    return false;
  }
}

function limitLoginAttempts(req, res, next) {
  const address = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recentAttempts = (loginAttempts.get(address) || [])
    .filter((timestamp) => now - timestamp < loginWindowMs);

  if (recentAttempts.length >= maxLoginAttempts) {
    return res.status(429).json({ message: 'בוצעו יותר מדי ניסיונות התחברות. כדאי לנסות שוב מאוחר יותר.' });
  }

  loginAttempts.set(address, [...recentAttempts, now]);
  return next();
}

fs.mkdirSync(path.dirname(databaseFile), { recursive: true });
if (!fs.existsSync(databaseFile)) {
  fs.copyFileSync(seedFile, databaseFile);
}

const port = process.env.PORT || '3030';
const app = jsonServer.create();
const router = jsonServer.router(databaseFile);
const apiPrefixes = ['/wallets', '/history', '/settings', '/db'];

app.set('trust proxy', 1);
app.use(jsonServer.defaults({ static: distDirectory }));
app.use(jsonServer.bodyParser);
app.post('/auth/login', limitLoginAttempts, (req, res) => {
  res.set('Cache-Control', 'no-store');
  const validUsername = safeEqual(req.body?.username, username);
  const validPassword = safeEqual(req.body?.password, password);

  if (!validUsername || !validPassword) {
    return res.status(401).json({ message: 'שם המשתמש או הסיסמה שגויים.' });
  }

  return res.json({ token: createSessionToken() });
});

app.get('/auth/session', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!getValidSession(req)) {
    return res.status(401).json({ message: 'נדרשת התחברות מחדש.' });
  }

  return res.json({ authenticated: true });
});

app.use('/auth', (_req, res) => res.status(404).json({ message: 'הנתיב לא נמצא.' }));
app.use((req, res, next) => {
  const isApiRequest = apiPrefixes.some((prefix) => (
    req.path === prefix || req.path.startsWith(`${prefix}/`)
  ));

  if (!isApiRequest) return next();
  if (!getValidSession(req)) {
    return res.status(401).json({ message: 'נדרשת התחברות מחדש.' });
  }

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