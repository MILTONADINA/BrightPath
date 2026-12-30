// INV-SEC-146: exercise the existing production default against isolated O10.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { createProviderStack } from './provider-session-stack.mjs';

const require = createRequire(resolve('backend/package.json'));
require('ts-node').register({ project: resolve('backend/tsconfig.json'), transpileOnly: true });
const { Controller, Get, Module, UseGuards } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { assertBearerSessionLiveBeforeScope } = require(
  resolve('backend/src/auth/web-credentials/bearer-pre-scope-revocation.helper.ts'));
const { buildRequestAuthorizationSnapshot } = require(
  resolve('backend/src/auth/request-authorization-snapshot.helper.ts'));

let stack;
let app;
let origin;
let providerReads = 0;
const priorMode = process.env.NODE_ENV;
const prisma = {
  user_sessions: { findMany: async () => [] },
  $queryRaw: async (sql) => { providerReads++; return stack.query(sql); },
  profiles: { findUnique: async () => assert.fail('revoked session reached business scope') },
};

before(async () => {
  process.env.NODE_ENV = 'production';
  stack = createProviderStack();
  await stack.start();
  class ProbeGuard {
    async canActivate(context) {
      const request = context.switchToHttp().getRequest();
      const value = request.headers.authorization?.replace(/^Bearer /, '');
      const payload = stack.verifyAccessToken(value);
      // No injected adapter: exactly the default helper used by SupabaseStrategy.
      await assertBearerSessionLiveBeforeScope(prisma, payload);
      return true;
    }
  }
  class ProbeController { read() { return { admitted: true }; } }
  Controller('probe')(ProbeController);
  Get()(ProbeController.prototype, 'read', Object.getOwnPropertyDescriptor(ProbeController.prototype, 'read'));
  UseGuards(new ProbeGuard())(ProbeController);
  class ProbeModule {}
  Module({ controllers: [ProbeController] })(ProbeModule);
  app = await NestFactory.create(ProbeModule, { logger: false });
  await app.listen(0, '127.0.0.1');
  origin = await app.getUrl();
});
after(async () => {
  await app?.close();
  await stack?.cleanup();
  if (priorMode === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = priorMode;
});
const password = 'Test-password-1!';
async function signIn(label) {
  const email = `${label}@example.test`;
  const created = await stack.request('/admin/users', { email, password, email_confirm: true });
  assert.equal(created.status, 200);
  const readback = await stack.request(`/admin/users/${created.data.id}`, undefined, undefined, 'GET');
  assert.equal(readback.status, 200);
  assert.equal(readback.data.id, created.data.id);
  const login = await stack.request('/token?grant_type=password', { email, password });
  assert.equal(login.status, 200);
  return login.data;
}

test('SEC-059 provider-only logout refuses the unchanged unexpired bearer on the next NestJS request', async () => {
  const session = await signIn('logout-policy');
  const payload = stack.verifyAccessToken(session.access_token);
  const request = () => fetch(`${origin}/probe`, {
    headers: { Authorization: `Bearer ${session.access_token}` }, signal: AbortSignal.timeout(5000),
  });
  assert.equal((await request()).status, 200, 'live session positive control');
  const logout = await stack.request('/logout?scope=local', {}, session.access_token);
  assert.equal(logout.status, 204, 'provider-only logout, no BrightPath cutoff written');
  assert.ok(stack.verifyAccessToken(session.access_token).exp > Date.now() / 1000,
    'refusal must not be explained by JWT expiry');
  const start = performance.now();
  const refused = await request();
  const elapsed = performance.now() - start;
  assert.equal(refused.status, 401, 'logged-out provider session must not reach NestJS authority');
  assert.ok(providerReads > 0, 'production default must read the provider, not UNKNOWN');
  assert.ok(elapsed < 5000, 'next-request refusal within the live harness five-second bound');
  await assert.rejects(buildRequestAuthorizationSnapshot(prisma, {
    subjectId: payload.sub, sessionId: payload.session_id, iat: payload.iat,
  }), { status: 401 }, 'global-guard snapshot path must independently refuse before scope');
  console.log(`SEC-059 provider_logout=204 unchanged_unexpired_bearer=401 next_request_ms=${Math.floor(elapsed)} global_snapshot=401 local_revocations=0`);
});

test('SEC-065 NOT REPRODUCED: provider refuses eleven characters and accepts twelve on the base settings', async () => {
  const session = await signIn('password-policy');
  const short = await stack.request('/user', { password: 'Test-pass1!' }, session.access_token, 'PUT');
  assert.equal(short.status, 422, 'authenticated update, not closed signup');
  assert.equal(short.data.error_code, 'weak_password');
  const accepted = await stack.request('/user', { password: 'Test-pass12!' }, session.access_token, 'PUT');
  assert.equal(accepted.status, 200);
  const readback = await stack.request(`/admin/users/${accepted.data.id}`, undefined, undefined, 'GET');
  assert.equal(readback.status, 200);
  assert.equal(readback.data.id, accepted.data.id);
  console.log('SEC-065 NOT REPRODUCED short_password_11=422 exact_minimum_12=200 readback=200');
});
