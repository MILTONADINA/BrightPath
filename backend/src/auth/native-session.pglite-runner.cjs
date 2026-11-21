// Real PostgreSQL semantics and real auth services; only provider HTTP is synthetic.
require('ts-node/register/transpile-only');
require('./native-session-mutations.cjs');
const { PGlite } = require('@electric-sql/pglite');
const { Prisma } = require('@prisma/client');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { ValidationPipe } = require('@nestjs/common');
const { Reflector } = require('@nestjs/core');
const { APP_GUARD } = require('@nestjs/core');
const { Test } = require('@nestjs/testing');
const { ThrottlerModule, ThrottlerGuard } = require('@nestjs/throttler');
const request = require('supertest');
const { NativeSessionController } = require('./native-session.controller');
const { NativeSessionChannelGuard } = require('./native-session-channel-guard');
const { BrightPathValidationPipe } = require('../common/validation/brightpath-validation.pipe');
const { NativeSessionService } = require('./native-session.service');
const { NativeOnlineProviderRevoker, DisabledNativeProviderSessionRevoker } = require('./native-provider-revocation-helper');
const { assertNativeChannel } = require('./native-session-channel-guard');
const { BffIntakeGate } = require('./bff-intake.gate');
const { NativeRevocationDto, NativeBindDto } = require('./dto/native-session.dto');
const { nativeCapabilityScope } = require('./native-capability-helper');
const { isSessionRevoked, sessionIdFromPayload } = require('./session-tracking.helper');
const tenantId = '10000000-0000-4000-8000-000000000001';
const userId = '20000000-0000-4000-8000-000000000001';
const providerSessionId = '30000000-0000-4000-8000-000000000001';
const scope = { tenantId, userId, providerSessionId };
async function main() {
  const pg = new PGlite();
  await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE tenants(id uuid PRIMARY KEY);
    CREATE TABLE user_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
      tenant_id uuid, session_token text NOT NULL, expires_at timestamptz NOT NULL,
      is_active boolean DEFAULT true, ended_at timestamptz, updated_at timestamptz DEFAULT now(),
      UNIQUE(user_id, session_token));`);
  await pg.exec(readFileSync(resolve(__dirname, '../../../supabase/migrations/20261120234000_native_revocation_capability.sql'), 'utf8'));
  await pg.query('INSERT INTO tenants VALUES ($1)', [tenantId]);
  const query = (conn, args) => {
    const sql = Array.isArray(args[0]) ? Prisma.sql(args[0], ...args.slice(1)) : args[0];
    return conn.query(sql.text, sql.values);
  };
  const wrap = conn => ({
    $queryRaw: async (...args) => (await query(conn, args)).rows,
    $executeRaw: async (...args) => (await query(conn, args)).affectedRows,
  });
  const db = { ...wrap(pg), $transaction: fn => pg.transaction(tx => fn(wrap(tx))),
    user_sessions: { findMany: async ({ where }) => {
      const exact = where.OR.find(row => typeof row.session_token === 'string')?.session_token ?? null;
      const cutoffs = where.OR.find(row => row.session_token?.in)?.session_token.in ?? [];
      return (await pg.query(`SELECT session_token, is_active, ended_at FROM user_sessions
        WHERE user_id=$1 AND (session_token=$2 OR session_token=ANY($3::text[]))`,
      [where.user_id, exact, cutoffs])).rows;
    } },
  };
  let calls = []; let failure = false;
  const transport = async (url, init) => {
    calls.push({ url, init });
    if (failure) return new Response(null, { status: 503 });
    return new Response(null, { status: 204 });
  };
  const service = new NativeSessionService(db, new NativeOnlineProviderRevoker('https://identity.example.test', 'fixture-public-key', transport));
  const results = [];
  const bind = (s = scope) => service.bind(s, new Date(Date.now() + 3600000));
  const revoked = (iat = Date.now() / 1000 + 3600) => isSessionRevoked(db, userId, providerSessionId, iat, tenantId);
  const row = async () => (await pg.query('SELECT * FROM user_sessions')).rows;
  async function test(name, fn) {
    await pg.exec('TRUNCATE user_sessions CASCADE'); calls = []; failure = false;
    try { await fn(); results.push({ name, ok: true }); }
    catch (error) { results.push({ name, ok: false, error: String(error.stack) }); }
  }
  await test('online logout cutoff and request-token provider revoke', async () => {
    const bound = await bind();
    assert.deepEqual(await service.logout(scope, bound.sessionId, 'request-access-token'), { status: 'REVOKED', providerRevocation: 'REVOKED' });
    assert.equal(await revoked(), true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://identity.example.test/auth/v1/logout?scope=local');
    assert.equal(calls[0].init.headers.Authorization, 'Bearer request-access-token');
    assert.equal(calls[0].init.credentials, 'omit');
    assert.equal(calls[0].init.redirect, 'error');
    assert.equal(calls[0].init.cache, 'no-store');
    const before = JSON.stringify(await row());
    assert.deepEqual(await service.revoke(nativeCapabilityScope(bound.revocationCapability), bound.sessionId, bound.revocationCapability), { status: 'REVOKED', providerRevocation: 'REVOKED' });
    assert.equal(JSON.stringify(await row()), before);
    assert.equal(calls.length, 1);
  });
  await test('refresh minted after cutoff and effect-time intent replay denied', async () => {
    const bound = await bind();
    const intent = { sessionId: providerSessionId };
    assert.equal(await isSessionRevoked(db, userId, intent.sessionId, 1, tenantId), false);
    await service.logout(scope, bound.sessionId, 'request-access-token');
    // A later provider-issued iat must not outrun the exact provider-session fence.
    assert.equal(await isSessionRevoked(db, userId, intent.sessionId, Date.now() / 1000 + 86400, tenantId), true);
    await assert.rejects(bind());
    assert.equal(sessionIdFromPayload({ sid: providerSessionId }), providerSessionId);
  });
  await test('hash-only capability issuance and rotation', async () => {
    const first = await bind(); const second = await bind();
    const stored = (await pg.query('SELECT * FROM native_session_revocations')).rows[0];
    assert.equal(stored.capability_hash, createHash('sha256').update(second.revocationCapability).digest('hex'));
    assert.equal(JSON.stringify(stored).includes(second.revocationCapability), false);
    await assert.rejects(service.revoke(scope, first.sessionId, first.revocationCapability));
    assert.equal(await revoked(), false);
    assert.equal(first.sessionId, second.sessionId);
  });
  await test('unknown forged mismatched session principal tenant and provider rejected', async () => {
    const bound = await bind();
    for (const [s, id, cap] of [
      [scope, randomUUID(), bound.revocationCapability], [scope, bound.sessionId, 'x'.repeat(43)],
      [{ ...scope, userId: randomUUID() }, bound.sessionId, bound.revocationCapability],
      [{ ...scope, tenantId: randomUUID() }, bound.sessionId, bound.revocationCapability],
      [{ ...scope, providerSessionId: randomUUID() }, bound.sessionId, bound.revocationCapability],
    ]) await assert.rejects(service.revoke(s, id, cap));
    await assert.rejects(service.logout({ ...scope, tenantId: randomUUID() }, bound.sessionId, 'token'));
    assert.equal(await revoked(), false); assert.equal(calls.length, 0);
  });
  await test('valid replay acknowledges without effects on any session', async () => {
    const bound = await bind();
    const other = await bind({ ...scope, providerSessionId: randomUUID() });
    const first = await service.revoke(scope, bound.sessionId, bound.revocationCapability);
    const before = JSON.stringify(await row());
    const capabilities = JSON.stringify((await pg.query('SELECT * FROM native_session_revocations')).rows);
    assert.deepEqual(await service.revoke(scope, bound.sessionId, bound.revocationCapability), first);
    assert.deepEqual(first, { status: 'REVOKED', providerRevocation: 'PENDING' });
    assert.equal(JSON.stringify(await row()), before);
    assert.equal(JSON.stringify((await pg.query('SELECT * FROM native_session_revocations')).rows), capabilities);
    assert.equal((await row()).find(r => r.id === other.sessionId).is_active, true);
    assert.equal(calls.length, 0);
  });
  await test('SUPABASE_URL with a trailing slash still revokes online', async () => {
    // supabaseTokenSettings tolerates "https://host/" but BffProviderExchange
    // demanded the exact canonical origin, so an unnormalised value left every
    // online logout INDETERMINATE.
    const slashed = new NativeSessionService(db, new NativeOnlineProviderRevoker('https://identity.example.test/', 'fixture-public-key', transport));
    const bound = await slashed.bind(scope, new Date(Date.now() + 3600000));
    assert.deepEqual(await slashed.logout(scope, bound.sessionId, 'request-access-token'), { status: 'REVOKED', providerRevocation: 'REVOKED' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://identity.example.test/auth/v1/logout?scope=local');
    assert.equal(await revoked(), true);
  });
  await test('session token tracked under another tenant is refused without leaking', async () => {
    // user_sessions_user_token_uniq is (user_id, session_token): the insert for a
    // different tenant must be a typed refusal, not a 500 that names the row.
    const otherTenant = randomUUID();
    await pg.query(`INSERT INTO user_sessions(user_id, tenant_id, session_token, expires_at)
      VALUES ($1, $2, $3, now() + interval '1 hour')`, [userId, otherTenant, providerSessionId]);
    await assert.rejects(bind(), error => error.getStatus() === 401 && error.message === 'Native session denied');
    const rows = (await pg.query('SELECT tenant_id, is_active FROM user_sessions')).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].tenant_id, otherTenant);
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM native_session_revocations')).rows[0].n, 0);
    assert.equal(calls.length, 0);
  });
  await test('provider failure remains indeterminate while cutoff commits', async () => {
    const bound = await bind(); failure = true;
    await assert.rejects(service.logout(scope, bound.sessionId, 'token'), error => error.getStatus() === 503 && error.getResponse().status === 'INDETERMINATE');
    assert.equal(await revoked(), true);
    assert.deepEqual(await service.revoke(scope, bound.sessionId, bound.revocationCapability), { status: 'REVOKED', providerRevocation: 'PENDING' });
  });
  await test('cookie plus Bearer and capability under principal B rejected', async () => {
    assert.throws(() => assertNativeChannel({ authorization: 'Bearer B', cookie: '__Host-bp_session=fixture' }, false));
    assert.throws(() => assertNativeChannel({ authorization: 'Bearer B' }, true));
    assert.throws(() => assertNativeChannel({ cookie: 'other=value' }, true));
    assert.equal(assertNativeChannel({}, true), null);
    const req = { headers: { authorization: 'Bearer B', cookie: '__Host-bp_session=fixture' } };
    const context = { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => main, getClass: () => NativeSessionService };
    await assert.rejects(new BffIntakeGate(new Reflector(), null).canActivate(context));
  });
  await test('validated DTO rejects bare session id and extra authority fields', async () => {
    const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
    const meta = { type: 'body', metatype: NativeRevocationDto };
    const bound = await bind();
    const valid = await pipe.transform({ sessionId: bound.sessionId, capability: bound.revocationCapability }, meta);
    assert.deepEqual(nativeCapabilityScope(valid.capability), scope);
    await assert.rejects(pipe.transform({ sessionId: randomUUID() }, meta));
    await assert.rejects(pipe.transform({ ...scope, sessionId: randomUUID(), capability: 'x'.repeat(43), role: 'admin' }, meta));
    assert.equal((await pipe.transform({}, { type: 'body', metatype: NativeBindDto })).protocolVersion, undefined);
  });
  await test('RLS blocks direct client capability access', async () => {
    const bound = await bind();
    await pg.exec('SET ROLE authenticated');
    await assert.rejects(pg.query('SELECT * FROM native_session_revocations WHERE session_id=$1', [bound.sessionId]), /permission denied/);
    await pg.exec('RESET ROLE');
  });
  await test('public HTTP revocation validates channel DTO acknowledgement and throttle', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ name: 'long', ttl: 60000, limit: 100 }])],
      controllers: [NativeSessionController],
      providers: [NativeSessionChannelGuard, { provide: NativeSessionService, useValue: service },
        { provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    try {
      const bound = await bind();
      const body = { sessionId: bound.sessionId, capability: bound.revocationCapability };
      const path = '/auth/native/session/revoke';
      await request(app.getHttpServer()).post(path).send({ sessionId: bound.sessionId }).expect(400);
      await request(app.getHttpServer()).post(path).send({ sessionId: bound.sessionId, capability: 'malformed' }).expect(400);
      await request(app.getHttpServer()).post(path).set('Authorization', 'Bearer principal-B').send(body).expect(401);
      await request(app.getHttpServer()).post(path).set('Cookie', 'principal=B').send(body).expect(401);
      const first = await request(app.getHttpServer()).post(path).send(body).expect(200);
      assert.deepEqual(first.body, { status: 'REVOKED', providerRevocation: 'PENDING' });
      assert.match(first.headers['cache-control'], /no-store/);
      const replay = await request(app.getHttpServer()).post(path).send(body).expect(200);
      assert.deepEqual(replay.body, first.body);
      let status;
      for (let i = 0; i < 10; i++) status = (await request(app.getHttpServer()).post(path).send(body)).status;
      assert.equal(status, 429);
    } finally { await app.close(); }
  });
  await test('NOT_PROVEN (deferred provider revocation mechanism undecided: ADR-012 7.1)', async () => {
    assert.equal(await new DisabledNativeProviderSessionRevoker().revoke(scope), 'PROVIDER_REVOCATION_UNAVAILABLE');
    const bound = await bind();
    assert.equal((await service.revoke(scope, bound.sessionId, bound.revocationCapability)).providerRevocation, 'PENDING');
    assert.equal(calls.length, 0);
  });
  await pg.close();
  process.stdout.write(JSON.stringify(results));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
