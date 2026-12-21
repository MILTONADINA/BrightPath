import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { chromium } from '@playwright/test';
import { bffPostJson, sessionOf } from './list-p3-bff.ts';

// Local transport fixture only: never contacts the staging stack or Auth.
test('a throttled CSRF read waits the full window on the same session before one write; a 401 never writes', async () => {
  let statusReads = 0;
  let writes = 0;
  let refused = false;
  let throttledAt = 0;
  let rereadAt = 0;
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><title>CSRF read pacing fixture</title>');
    } else if (req.url === '/api/v1/auth/web-session/status') {
      statusReads += 1;
      if (refused) {
        res.statusCode = 401;
        res.end(JSON.stringify({ success: false, data: null, error: { code: 'AUTH.SESSION.REQUIRED' } }));
      } else if (statusReads === 1) {
        throttledAt = Date.now();
        res.statusCode = 429;
        res.setHeader('Retry-After', '2');
        res.end(JSON.stringify({ success: false, data: null, error: { code: 'TOO_MANY_REQUESTS' } }));
      } else {
        rereadAt = Date.now();
        res.end(JSON.stringify({ success: true, data: { csrfToken: 'test-token-1', principal: { userId: 'test-user-1' } } }));
      }
    } else if (req.url === '/api/v1/pacing-fixture' && req.method === 'POST') {
      writes += 1;
      assert.equal(req.headers['x-bp-csrf'], 'test-token-1');
      res.end(JSON.stringify({ success: true, data: { committed: true } }));
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true });
  try {
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${address.port}`);
    const answer = await bffPostJson(page, '/pacing-fixture', 'test-token-old', { intent_id: 'idem-0001' });
    assert.equal(answer.status, 200);
    assert.equal(statusReads, 2);
    assert.equal(writes, 1);
    assert.ok(rereadAt - throttledAt >= 2_000, 'the full Retry-After window elapsed');
    refused = true;
    await assert.rejects(() => bffPostJson(page, '/pacing-fixture', 'test-token-old', { intent_id: 'idem-0002' }), /401 without a CSRF proof/);
    assert.equal(statusReads, 3);
    assert.equal(writes, 1, 'an unauthorized status cannot send a business mutation');
    refused = false;
    statusReads = 0;
    const session = await sessionOf(page);
    assert.equal(session.userId, 'test-user-1');
    assert.equal(statusReads, 2, 'sessionOf uses the same throttled-read path as writes');
    assert.ok(rereadAt - throttledAt >= 2_000);
    assert.equal(writes, 1, 'session observation never sends a write');
  } finally {
    await browser.close();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
