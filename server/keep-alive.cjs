const intervalMs = 5 * 60 * 1000;
const timeoutMs = 10 * 1000;

function startKeepAlive(externalUrl) {
  if (!externalUrl) {
    console.log('[keep-alive] Disabled: RENDER_EXTERNAL_URL is not set.');
    return;
  }

  let healthUrl;
  try {
    healthUrl = new URL('/health', externalUrl);
    if (!['http:', 'https:'].includes(healthUrl.protocol)) throw new Error('Unsupported protocol');
  } catch {
    console.error('[keep-alive] Disabled: RENDER_EXTERNAL_URL is invalid.');
    return;
  }

  async function ping() {
    try {
      const response = await fetch(healthUrl, {
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'manual',
      });
      if (response.body) await response.body.cancel();
      if (response.ok) {
        console.log(`[keep-alive] Health request succeeded (HTTP ${response.status}).`);
      } else {
        console.error(`[keep-alive] Health request failed (HTTP ${response.status}).`);
      }
    } catch (error) {
      console.error(`[keep-alive] Health request failed: ${error.message}`);
    }
  }

  void ping();
  const timer = setInterval(ping, intervalMs);
  timer.unref();
}

module.exports = { startKeepAlive };