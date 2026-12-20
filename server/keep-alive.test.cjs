const assert = require('node:assert/strict');
const test = require('node:test');
const { startKeepAlive } = require('./keep-alive.cjs');

test('pings immediately and every five minutes with a timeout', async (context) => {
  const requests = [];
  const logs = [];
  let scheduledPing;
  let unrefCalled = false;
  context.mock.method(global, 'fetch', async (url, options) => {
    requests.push({ url: url.href, signal: options.signal, redirect: options.redirect });
    return { ok: true, status: 200, body: null };
  });
  context.mock.method(global, 'setInterval', (callback, delay) => {
    assert.equal(delay, 300000);
    scheduledPing = callback;
    return { unref: () => { unrefCalled = true; } };
  });
  const timeout = AbortSignal.timeout;
  const timeoutValues = [];
  context.mock.method(AbortSignal, 'timeout', (delay) => {
    timeoutValues.push(delay);
    return timeout(delay);
  });
  context.mock.method(console, 'log', (message) => logs.push(message));

  startKeepAlive('https://example.onrender.com/base');
  await new Promise(setImmediate);
  await scheduledPing();

  assert.deepEqual(requests.map((request) => request.url), [
    'https://example.onrender.com/health',
    'https://example.onrender.com/health',
  ]);
  assert.ok(requests.every((request) => request.signal instanceof AbortSignal && request.redirect === 'manual'));
  assert.deepEqual(timeoutValues, [10000, 10000]);
  assert.equal(unrefCalled, true);
  assert.deepEqual(logs, [
    '[keep-alive] Health request succeeded (HTTP 200).',
    '[keep-alive] Health request succeeded (HTTP 200).',
  ]);
});

test('logs HTTP errors and continues scheduling', async (context) => {
  const errors = [];
  let scheduledPing;
  context.mock.method(global, 'fetch', async () => ({ ok: false, status: 503, body: null }));
  context.mock.method(global, 'setInterval', (callback) => {
    scheduledPing = callback;
    return { unref() {} };
  });
  context.mock.method(console, 'error', (message) => errors.push(message));

  startKeepAlive('https://example.onrender.com');
  await new Promise(setImmediate);
  await scheduledPing();

  assert.deepEqual(errors, [
    '[keep-alive] Health request failed (HTTP 503).',
    '[keep-alive] Health request failed (HTTP 503).',
  ]);
});

test('aborts and logs a timed-out request', async (context) => {
  const timeout = AbortSignal.timeout;
  context.mock.method(AbortSignal, 'timeout', (delay) => {
    assert.equal(delay, 10000);
    return timeout(20);
  });
  context.mock.method(global, 'setInterval', () => ({ unref() {} }));
  context.mock.method(global, 'fetch', (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  let resolveError;
  const loggedError = new Promise((resolve) => { resolveError = resolve; });
  context.mock.method(console, 'error', resolveError);

  startKeepAlive('https://example.onrender.com');
  const guard = setTimeout(() => resolveError('Timed-out request was not logged'), 1000);
  try {
    assert.match(await loggedError, /^\[keep-alive\] Health request failed:.*timeout/i);
  } finally {
    clearTimeout(guard);
  }
});

test('disables itself for missing or invalid URLs', (context) => {
  const logs = [];
  const errors = [];
  context.mock.method(global, 'fetch', () => assert.fail('Unexpected request'));
  context.mock.method(global, 'setInterval', () => assert.fail('Unexpected timer'));
  context.mock.method(console, 'log', (message) => logs.push(message));
  context.mock.method(console, 'error', (message) => errors.push(message));

  startKeepAlive('');
  startKeepAlive('invalid-url');
  startKeepAlive('ftp://example.com');

  assert.deepEqual(logs, ['[keep-alive] Disabled: RENDER_EXTERNAL_URL is not set.']);
  assert.deepEqual(errors, [
    '[keep-alive] Disabled: RENDER_EXTERNAL_URL is invalid.',
    '[keep-alive] Disabled: RENDER_EXTERNAL_URL is invalid.',
  ]);
});