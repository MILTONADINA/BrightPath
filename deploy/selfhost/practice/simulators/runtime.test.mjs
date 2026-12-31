import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { request } from 'node:http';
import { startProvider } from './server.mjs';
import { MARKER, localUrl } from './runtime.mjs';
import { harness } from './test-helper.mjs';

test('runtime: practice marker and loopback-only callback guards', async (t) => {
  const expectRefused = (options, pattern) => assert.rejects(async () => {
    const accidental = await startProvider('email', options);
    t.after(() => accidental.close());
  }, pattern);
  await expectRefused(undefined, /PRACTICE_ONLY/);
  await expectRefused({ marker: 'not-practice' }, /PRACTICE_ONLY/);
  await expectRefused({ marker: MARKER, port: 8080 }, /INVALID_REQUEST/);
  for (const url of ['https://example.invalid/a', 'http://localhost:9001/a', 'http://127.0.0.1:8080/a',
    'http://127.0.0.1:9001/a#fragment', 'file:///a', 'http://user@127.0.0.1:9001/a']) {
    assert.throws(() => localUrl(url), /LOCAL_CALLBACK_REQUIRED/);
  }
  assert.equal(localUrl('http://127.0.0.1:9001/a'), 'http://127.0.0.1:9001/a');
});
test('runtime: control auth, input limits, host and browser refusal', async (t) => {
  const h = await harness(t, 'email', { limit: 1 });
  const wrong = { authorization: 'Bearer test-token-1' };
  assert.equal((await h.call('/__sim/captures', undefined, wrong)).status, 401);
  assert.equal((await h.call('/__sim/events', undefined, { origin: 'http://example.invalid' })).status, 403);
  const rebound = await new Promise((resolve, reject) => {
    const req = request(`${h.sim.url}/__sim/session`, { headers: { host: 'example.invalid' } }, (res) => {
      res.resume(); res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject); req.end();
  });
  assert.equal(rebound, 403);
  for (const plan of [{ delayMs: -1 }, { duplicates: 6 }, { outcome: 'unknown' }, { retryMs: [null] },
    { unexpected: true }, { reject: 'yes' }]) {
    assert.equal((await h.call('/__sim/plan', plan)).status, 400);
  }
  assert.equal((await h.call('/__sim/advance', { ms: -1 })).status, 400);
  assert.equal((await h.dispatch(['missing'])).status, 404);
  const malformed = await fetch(`${h.sim.url}/__sim/plan`, {
    method: 'POST', headers: { authorization: `Bearer ${h.session.auth}`, 'content-type': 'application/json' }, body: '{',
  });
  assert.equal(malformed.status, 400);
  assert.equal((await h.call('/emails', null)).status, 400);
  assert.equal((await h.call('/emails', [])).status, 400);
  const large = await h.initiate({ text: 'a'.repeat(65536) });
  assert.equal(large.status, 413);
  assert.equal((await h.initiate()).status, 200);
  assert.equal((await h.initiate()).status, 429);
  assert.equal((await h.events()).length, 1);
});
test('runtime: bounded retries, redirect refusal and concurrent dispatch claim', async (t) => {
  const h = await harness(t, 'stripe');
  await h.call('/__sim/plan', { retryMs: [10] });
  await h.initiate();
  const [event] = await h.events();
  h.setResponse(302);
  const results = await Promise.all([h.dispatch([event.id]), h.dispatch([event.id])]);
  assert.equal(results.flatMap((r) => r.body.results).length, 1);
  assert.equal(h.received.length, 1);
  await h.call('/__sim/advance', { ms: 10 });
  const exhausted = await h.dispatch([event.id]);
  assert.equal(exhausted.body.results[0].delivered, false);
  assert.equal(exhausted.body.results[0].exhausted, true);
  assert.equal(exhausted.body.results[0].status, 302);
  assert.equal((await h.dispatch([event.id])).body.results.length, 0);
  assert.equal(h.received.length, 2);
  assert.ok(h.received.every((arrival) => arrival.path === '/callback'));
});
test('runtime: CLI starts selected simulator and transfers exact message over HTTP', async (t) => {
  const child = spawn(process.execPath, [new URL('./server.mjs', import.meta.url).pathname, 'email', '--practice'],
    { stdio: ['ignore', 'pipe', 'pipe'] });
  let stopped = false;
  const exited = once(child, 'exit').then(([code, signal]) => { stopped = true; return { code, signal }; });
  t.after(async () => { if (!stopped) child.kill('SIGTERM'); await exited; });
  const ready = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CLI_READY_TIMEOUT')), 5000);
    child.stdout.once('data', (chunk) => { clearTimeout(timer); resolve(chunk.toString()); });
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
  });
  assert.match(ready, /^practice-simulator email http:\/\/127\.0\.0\.1:\d+\n$/);
  const base = ready.trim().split(' ')[2];
  const session = await (await fetch(`${base}/__sim/session`)).json();
  const headers = { authorization: `Bearer ${session.auth}`, 'content-type': 'application/json' };
  const message = { from: 'sender@example.invalid', to: 'recipient@example.invalid', subject: 'CLI', text: 'code-1' };
  const response = await fetch(`${base}/emails`, { method: 'POST', headers, body: JSON.stringify(message) });
  assert.equal(response.status, 200);
  const events = await (await fetch(`${base}/__sim/events`, { headers })).json();
  await fetch(`${base}/__sim/dispatch`, { method: 'POST', headers,
    body: JSON.stringify({ ids: events.events.map((event) => event.id) }) });
  const captures = await (await fetch(`${base}/__sim/captures`, { headers })).json();
  assert.deepEqual(captures.captures[0].message, message);
  child.kill('SIGTERM');
  assert.deepEqual(await exited, { code: 0, signal: null });
});
