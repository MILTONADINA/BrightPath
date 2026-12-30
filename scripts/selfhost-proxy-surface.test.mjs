// SEC-088/058/060/063: hostile HTTP against both shipped public route tables.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { performance } from 'node:perf_hooks';
import { createSurfaceStack, portalOrigin } from '../deploy/selfhost/tests/proxy-surface-stack.mjs';
let stack;
before(async () => { stack = await createSurfaceStack(); });
after(() => stack?.cleanup());
async function request(origin, path, method = 'GET', body, headers = {}) {
  return fetch(`${origin}${path}`, {
    method, redirect: 'manual',
    headers: { 'CF-Connecting-IP': '192.0.2.10', 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test('SEC-088 only signed byte transfers reach Storage; management, signing, TUS and S3 refuse', async () => {
  for (const [label, origin] of stack.origins) {
    for (const [method, path] of [
      ['GET', '/storage/v1/bucket'], ['POST', '/storage/v1/bucket'],
      ['GET', '/storage/v1/bucket/private'], ['GET', '/storage/v1/object/private/item'],
      ['POST', '/storage/v1/object/private/item'], ['PUT', '/storage/v1/object/private/item'],
      ['POST', '/storage/v1/object/list/private'], ['POST', '/storage/v1/object/sign/private/item'],
      ['POST', '/storage/v1/object/upload/sign/private/item'], ['DELETE', '/storage/v1/object/private'],
      ['POST', '/storage/v1/upload/resumable'], ['PATCH', '/storage/v1/upload/resumable/id'],
      ['GET', '/storage/v1/s3/private'], ['PUT', '/storage/v1/s3/private/item'],
      ['GET', '/storage/v1/render/image/sign/private/item?token=test-token-1'],
      ['GET', '/storage/v1/object/sign/private/item'],
      ['PUT', '/storage/v1/object/upload/sign/private/item'],
      ['GET', '/storage/v1/object/sign/private/item?token='],
      ['GET', '/storage/v1/object/sign/private/item?token=test-token-1&token=test-token-2'],
      ['GET', '/storage/v1/object/sign/private/item?token=test-token-1&%74oken=test-token-2'],
      ['GET', '/storage/v1/object/sign/private/item?%74oken=test-token-1'],
      ['PUT', '/storage/v1/object/upload/sign/private/item?token=test-token-1&upsert=true'],
    ]) {
      const response = await request(origin, path, method);
      assert.equal(response.status, 404, `${label} ${method} ${path} exposed`);
      assert.equal(await response.text(), 'Not found');
    }
    for (const [method, path] of [
      ['GET', '/storage/v1/object/sign/private/CaseSensitive?token=test-token-1'],
      ['GET', '/storage/v1/object/sign/private/CaseSensitive?token=test-token-1&download=report.pdf'],
      ['HEAD', '/storage/v1/object/sign/private/CaseSensitive?token=test-token-1'],
      ['PUT', '/storage/v1/object/upload/sign/private/CaseSensitive?token=test-token-1'],
    ]) {
      assert.equal((await request(origin, path, method)).status, 200, `${label} signed bytes preserved`);
    }
    console.log(`SEC088 ${label} forbidden_storage=404 signed_GET_HEAD_PUT=200`);
  }
});

test('SEC-058 thirty wrong passwords hit a same-identity budget before thirty provider answers', async () => {
  for (const [label, origin] of stack.origins) {
    const email = `budget-${label}@example.test`;
    await stack.seed(email);
    const statuses = [];
    for (let i = 0; i < 30; i++) {
      const response = await request(origin, '/auth/v1/token?grant_type=password', 'POST',
        { email: i % 2 ? email.toUpperCase() : email, password: 'wrong-password-1' },
        { 'CF-Connecting-IP': `198.51.100.${i + 1}`, 'X-BP-Client-IP': `spoof-${i}` });
      statuses.push(response.status);
      await response.arrayBuffer();
    }
    const first429 = statuses.indexOf(429) + 1;
    assert.ok(first429 > 0 && first429 <= 6, `${label} 30 wrong passwords were answered without the five-attempt budget: first429=${first429}`);
    assert.deepEqual(statuses.slice(0, 5), [400, 400, 400, 400, 400], 'real GoTrue wrong-password answers');
    assert.ok(statuses.slice(5).every((s) => s === 429));
    // The budget persists across an edge restart; a process restart is not an unlock.
    stack.run('restart', 'provider-edge');
    stack.run('up', '-d', '--wait', '--wait-timeout', '30', 'provider-edge');
    const blocked = await request(origin, '/auth/v1/token?grant_type=password', 'POST', { email, password: stack.password });
    assert.equal(blocked.status, 429);
    const healthy = `healthy-${label}@example.test`;
    await stack.seed(healthy);
    const signedIn = await request(origin, '/auth/v1/token?grant_type=password', 'POST', { email: healthy, password: stack.password });
    assert.equal(signedIn.status, 200);
    const session = await signedIn.json();
    const user = await request(origin, '/auth/v1/user', 'GET', undefined, { Authorization: `Bearer ${session.access_token}` });
    assert.equal(user.status, 404, 'unused user lookup must remain private; SDK token responses include the user');
    await user.arrayBuffer();
    const refreshed = await request(origin, '/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token: session.refresh_token });
    assert.equal(refreshed.status, 200);
    await refreshed.arrayBuffer();
    const logout = await request(origin, '/auth/v1/logout?scope=local', 'POST', undefined, { Authorization: `Bearer ${session.access_token}` });
    assert.equal(logout.status, 204);
    console.log(`SEC058 ${label} wrong_passwords=30 first_429=${first429} restart=429 healthy_signin=200 refresh=200 logout=204`);
  }
});

test('SEC-060 unused enumeration ceremonies refuse; Flutter recovery is uniform for existing and absent accounts', async () => {
  for (const [label, origin] of [...stack.origins].reverse()) {
    for (const route of ['otp', 'magiclink', 'resend', 'signup', 'invite', 'admin/users', 'factors/id/verify', 'verify', 'callback', 'authorize', 'user', 'settings']) {
      for (const method of ['GET', 'POST', 'OPTIONS', 'PUT']) {
        const response = await request(origin, `/auth/v1/${route}`, method);
        assert.equal(response.status, 404, `${label} ${method} ${route} unused ceremony exposed`);
        assert.equal(await response.text(), 'Not found');
      }
    }
    const email = `recover-${label}@example.test`;
    await stack.seed(email);
    const results = [];
    for (const target of [email, `absent-${label}@example.test`, email, `absent-${label}@example.test`]) {
      const start = performance.now();
      const response = await request(origin, '/auth/v1/recover', 'POST', {
        email: target, code_challenge: 'a'.repeat(43), code_challenge_method: 's256',
      });
      const body = await response.text();
      results.push({ status: response.status, body, bytes: Buffer.byteLength(body), duration: performance.now() - start });
    }
    for (const result of results) {
      assert.equal(result.status, 200, `${label} Flutter recovery must remain reachable`);
      assert.equal(result.body, '{"message":"If the account exists, recovery instructions will be sent."}');
      assert.equal(result.bytes, results[0].bytes);
      assert.ok(result.duration >= 200 && result.duration < 1500, `${label} recovery timing outside fixed acknowledgement envelope`);
    }
    assert.ok(Math.max(...results.map((r) => r.duration)) - Math.min(...results.map((r) => r.duration)) < 500);
    for (const target of [email, `absent-${label}@example.test`]) {
      const response = await request(origin, '/auth/v1/recover', 'POST', { email: target });
      assert.equal(response.status, 200);
      assert.equal(await response.text(), results[0].body, 'budget refusal must not disclose identity');
    }
    console.log(`SEC060 ${label} unused_ceremonies=404 recovery_existing_absent=status_body_size_timing_uniform`);
  }
});

test('SEC-063 provider Origin and preflight policy never grants wildcard, null or foreign origins', async () => {
  for (const [label, origin] of stack.origins) {
    for (const path of ['/auth/v1/.well-known/jwks.json', '/auth/v1/recover', '/storage/v1/object/sign/private/item?token=test-token-1']) {
      for (const foreign of ['https://evil.example.test', 'null', `${portalOrigin}.evil`, '*']) {
        for (const method of ['GET', 'POST', 'OPTIONS']) {
          const response = await request(origin, path, method, undefined, { Origin: foreign });
          assert.equal(response.status, 404, `${label} hostile Origin admitted`);
          assert.equal(response.headers.get('access-control-allow-origin'), null);
          assert.equal(response.headers.get('access-control-allow-credentials'), null);
        }
      }
    }
    for (const allowed of [undefined, portalOrigin]) {
      const response = await request(origin, '/auth/v1/.well-known/jwks.json', 'GET', undefined, allowed ? { Origin: allowed } : {});
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('access-control-allow-origin'), null);
      assert.equal(response.headers.get('access-control-allow-credentials'), null);
    }
    console.log(`SEC063 ${label} foreign_null_wildcard=404 exact_origin_native=200 cors_grants=none`);
  }
  for (const [label, origin] of stack.invalidOrigins) {
    for (const supplied of ['https://evil.example.test', 'null', '*', portalOrigin]) {
      const response = await request(origin, '/auth/v1/.well-known/jwks.json', 'GET', undefined, { Origin: supplied });
      assert.equal(response.status, 404, `${label} must fail closed`);
      assert.equal(response.headers.get('access-control-allow-origin'), null);
    }
    assert.equal((await request(origin, '/auth/v1/.well-known/jwks.json')).status, 200);
  }
  console.log('SEC063 invalid_configuration=wildcard_null_unconfigured_refused native_jwks=200');
});