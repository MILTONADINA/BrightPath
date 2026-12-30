// Local synthetic PostgreSQL only. No environment, provider, or shared stack.
process.env.TS_NODE_PROJECT = require('node:path').resolve('backend/tsconfig.json');
require('../backend/node_modules/ts-node/register/transpile-only');
const { PGlite } = require('@electric-sql/pglite');
const { Prisma } = require('../backend/node_modules/@prisma/client');
const { ImpersonationService } = require('../backend/src/auth/impersonation.service');
const {
  BrowserSupportElevationService,
} = require('../backend/src/auth/browser-support-elevation.service');
const {
  BrowserSupportElevationController,
} = require('../backend/src/auth/browser-support-elevation.controller');
const { BffSessionAuthenticator } = require('../backend/src/auth/bff-session-authenticator');
const {
  BffRequestIntakeGuard,
  hasValidatedBffPrincipal,
} = require('../backend/src/auth/bff-request-intake.guard');
const { BffSessionCrypto } = require('../backend/src/auth/bff-session-crypto.helper');
const { BffHttpPolicy } = require('../backend/src/auth/bff-http-policy.helper');
const {
  applyBrowserSupportElevation,
} = require('../backend/src/auth/browser-support-elevation-context.helper');
const {
  resolveEffectiveImpersonation,
} = require('../backend/src/auth/impersonation-context.helper');
const { carriedSnapshotOf } = require('../backend/src/auth/request-authorization-snapshot.helper');
const { SupabaseGuard } = require('../backend/src/auth/supabase.guard');
const { RolesGuard } = require('../backend/src/auth/roles.guard');
const { Test } = require('../backend/node_modules/@nestjs/testing');
const {
  ForbiddenException,
  ValidationPipe,
  UnauthorizedException,
} = require('../backend/node_modules/@nestjs/common');
const request = require('../backend/node_modules/supertest');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const migration = 'supabase/migrations/20261208091534_bind_support_elevation_to_bff.sql';
const actor = '10000000-0000-4000-8000-000000000001';
const target = '10000000-0000-4000-8000-000000000002';
const session = '20000000-0000-4000-8000-000000000001';
const other = '20000000-0000-4000-8000-000000000002';
const elevation = '30000000-0000-4000-8000-000000000001';
const tenant = '40000000-0000-4000-8000-000000000001';
function refusalContract(ErrorType, status, code, secrets = []) {
  return (error) => {
    assert.ok(error instanceof ErrorType);
    assert.equal(error.getStatus(), status);
    const response = error.getResponse();
    assert.equal(response.statusCode, status);
    assert.equal(response.error, code);
    assert.deepEqual(Object.keys(response).sort(), ['error', 'message', 'statusCode']);
    const serialized = JSON.stringify(response);
    assert.doesNotMatch(serialized, /token|secret|CANARY|impersonation_/i);
    for (const secret of secrets) assert.ok(!serialized.includes(secret));
    return true;
  };
}
async function main() {
  const pg = new PGlite();
  try {
    await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE bff_session_principals(user_id uuid PRIMARY KEY, epoch int NOT NULL);
      CREATE TABLE bff_sessions(id uuid PRIMARY KEY, user_id uuid, principal_epoch int, generation int,
        state text, terminal_at timestamptz, idle_expires_at timestamptz, absolute_expires_at timestamptz);
      CREATE TABLE impersonation_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), admin_id uuid, target_user_id uuid,
        tenant_id uuid NOT NULL, reason text, started_at timestamptz, expires_at timestamptz, ended_at timestamptz,
        created_at timestamptz DEFAULT clock_timestamp());
      CREATE TABLE user_roles(user_id uuid, role text, tenant_id uuid, organization_id uuid);
      CREATE TABLE profiles(id uuid PRIMARY KEY,tenant_id uuid,organization_id uuid,school_id uuid,status text,email text);
      CREATE SCHEMA auth;
      CREATE TABLE auth.mfa_factors(user_id uuid,status text);
      ALTER TABLE impersonation_logs ENABLE ROW LEVEL SECURITY;
      CREATE TABLE audit_logs(user_id uuid, action text, resource_type text, resource_id uuid,
        changes jsonb, status text, tenant_id uuid, created_at timestamptz);`);
    let migrationSource = readFileSync(migration, 'utf8');
    if (process.env.SEC039_MUTATE_BINDING === '1') {
      const start = migrationSource.indexOf('CREATE FUNCTION public.bff_read_support_elevation');
      const readSource = migrationSource.slice(start);
      assert.ok(readSource.includes('il.web_session_id = p_session'));
      migrationSource =
        migrationSource.slice(0, start) +
        readSource.replace('il.web_session_id = p_session', 'true');
      console.log('SEC039_SQL_MUTANT session-binding predicate removed from the real migration');
    }
    await pg.exec(migrationSource);
    const reset = async () => {
      await pg.exec(
        'TRUNCATE impersonation_logs, audit_logs, bff_sessions, bff_session_principals CASCADE'
      );
      await pg.query('INSERT INTO bff_session_principals VALUES ($1,0)', [actor]);
      for (const id of [session, other])
        await pg.query(
          `INSERT INTO bff_sessions VALUES
        ($1,$2,0,0,'ACTIVE',NULL,clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours')`,
          [id, actor]
        );
      await pg.query(
        `INSERT INTO impersonation_logs(id,admin_id,target_user_id,tenant_id,reason,started_at,expires_at,web_only,web_session_id)
        VALUES($1,$2,$3,$4,'Ticket 39',clock_timestamp(),clock_timestamp()+interval '30 minutes',true,$5)`,
        [elevation, actor, target, tenant, session]
      );
    };
    const read = async (id = session, user = actor) =>
      (await pg.query('SELECT * FROM bff_read_support_elevation($1,$2)', [id, user])).rows;
    await reset();
    assert.equal((await read()).length, 1);
    assert.equal(
      (await read(other)).length,
      0,
      'copied response/id cannot elevate another session of the SAME actor'
    );
    assert.equal(
      (await read(session, target)).length,
      0,
      'binding cannot be reassigned to another actor'
    );
    assert.equal(
      (
        await pg.query('SELECT id FROM impersonation_logs WHERE id=$1 AND NOT web_only', [
          elevation,
        ])
      ).rows.length,
      0
    );
    console.log('SEC039_SQL copied-response-and-native-replay denied');
    for (const [name, sql] of [
      ['stop', 'UPDATE impersonation_logs SET ended_at=clock_timestamp()'],
      ['expiry', "UPDATE impersonation_logs SET expires_at=clock_timestamp()-interval '1 second'"],
      [
        'sign-out',
        "UPDATE bff_sessions SET state='REVOKED',terminal_at=clock_timestamp() WHERE id='" +
          session +
          "'",
      ],
      ['revocation', 'UPDATE bff_session_principals SET epoch=1'],
      [
        'session-expiry',
        "UPDATE bff_sessions SET idle_expires_at=clock_timestamp()-interval '1 second' WHERE id='" +
          session +
          "'",
      ],
    ]) {
      await reset();
      await pg.exec(sql);
      assert.equal((await read()).length, 0, name);
      if (name !== 'stop') {
        assert.ok(
          (await pg.query('SELECT ended_at FROM impersonation_logs')).rows[0].ended_at,
          name + ' closes durable elevation'
        );
        assert.equal(
          (
            await pg.query(
              "SELECT count(*)::int n FROM audit_logs WHERE action='impersonation.ended'"
            )
          ).rows[0].n,
          1
        );
        await read();
        assert.equal(
          (await pg.query('SELECT count(*)::int n FROM audit_logs')).rows[0].n,
          1,
          'no duplicate audit on retry'
        );
      }
      console.log('SEC039_SQL ' + name + ' ends elevation');
    }
    await reset();
    await pg.exec("UPDATE bff_sessions SET state='REFRESHING' WHERE id='" + session + "'");
    assert.equal((await read()).length, 0);
    await pg.exec("UPDATE bff_sessions SET state='ACTIVE',generation=1 WHERE id='" + session + "'");
    assert.equal(
      (await read()).length,
      1,
      'handle rotation retains the same server session binding'
    );
    await pg.exec('SET ROLE authenticated');
    await assert.rejects(
      pg.query('SELECT * FROM bff_read_support_elevation($1,$2)', [session, actor]),
      /permission denied/
    );
    console.log('SEC039_SQL browser database role cannot resolve elevation');
    await pg.exec('RESET ROLE');
    await reset();
    await pg.exec('TRUNCATE impersonation_logs');
    await pg.query(
      "INSERT INTO user_roles VALUES($1,'platform_admin',NULL,NULL),($2,'teacher',$3,$3)",
      [actor, target, tenant]
    );
    await pg.query("INSERT INTO profiles VALUES($1,$2,$2,$2,'active','target@example.test')", [
      target,
      tenant,
    ]);
    const wrap = (conn) => ({
      $queryRaw: async (first, ...args) => {
        const q = Array.isArray(first) ? Prisma.sql(first, ...args) : first;
        return (await conn.query(q.text, q.values)).rows;
      },
      $executeRaw: async (first, ...args) => {
        const q = Array.isArray(first) ? Prisma.sql(first, ...args) : first;
        return (await conn.query(q.text, q.values)).affectedRows;
      },
      profiles: {
        findUnique: async ({ where }) =>
          (await conn.query('SELECT * FROM profiles WHERE id=$1', [where.id])).rows[0] ?? null,
        findFirst: async ({ where }) =>
          where.id === target
            ? { tenant_id: tenant, organization_id: tenant, school_id: tenant, status: 'active' }
            : null,
      },
      organizations: {
        findFirst: async ({ where }) =>
          where.id === tenant && where.tenant_id === tenant ? { id: tenant } : null,
      },
      user_roles: {
        findMany: async ({ where }) =>
          (
            await conn.query('SELECT * FROM user_roles WHERE user_id=$1 AND tenant_id=$2', [
              where.user_id,
              where.tenant_id,
            ])
          ).rows,
      },
      tenants: {
        findUnique: async ({ where }) =>
          where.id === tenant
            ? { status: 'active', is_active: true, subscription_status: 'active' }
            : null,
      },
      tenant_security_settings: { findUnique: async () => null },
      public_users: {
        findFirst: async ({ where }) =>
          where.id === target ? { status: 'active', deleted_at: null, tenant_id: tenant } : null,
      },
      access_grants: { findMany: async () => [] },
      access_grant_revocations: { findMany: async () => [] },
      platform_grant_revocations: { findMany: async () => [] },
    });
    const db = { ...wrap(pg), $transaction: (work) => pg.transaction((tx) => work(wrap(tx))) };
    const service = new BrowserSupportElevationService(db);
    const data = {
      targetUserId: target,
      reason: 'Ticket 39',
      intent_id: '50000000-0000-4000-8000-000000000001',
    };
    await assert.rejects(
      service.start(session, 1, actor, data),
      refusalContract(UnauthorizedException, 401, 'Unauthorized')
    );
    const display = await service.start(session, 0, actor, data);
    assert.deepEqual(Object.keys(display).sort(), ['elevated', 'reason', 'session']);
    assert.equal(display.elevated, true);
    assert.ok(!JSON.stringify(display).includes('token'));
    assert.deepEqual(
      await service.start(session, 0, actor, data),
      display,
      'start retry preserves one audit record'
    );
    assert.equal((await pg.query('SELECT count(*)::int n FROM impersonation_logs')).rows[0].n, 1);
    assert.equal((await service.status(other, actor)).elevated, false);
    const principal = {
      sub: actor,
      userId: actor,
      tenant_id: null,
      email: 'actor@example.test',
      role: 'authenticated',
    };
    const businessRequest = {
      headers: {},
      method: 'GET',
      originalUrl: '/students',
      url: '/students',
    };
    const effective = await applyBrowserSupportElevation(db, principal, session, businessRequest);
    assert.equal(effective.userId, target);
    assert.equal(effective.actorSub, actor);
    assert.equal(effective.tenant_id, tenant);
    assert.equal(carriedSnapshotOf(effective).subjectId, target);
    assert.deepEqual(carriedSnapshotOf(effective).roleRows, [
      { role: 'teacher', organization_id: tenant },
    ]);
    assert.equal(
      (await applyBrowserSupportElevation(db, principal, other, businessRequest)).userId,
      actor
    );
    await assert.rejects(
      resolveEffectiveImpersonation(
        db,
        actor,
        'impersonation_' + display.session.id,
        businessRequest
      ),
      refusalContract(UnauthorizedException, 401, 'Unauthorized', [display.session.id])
    );
    console.log(
      'SEC039_CONTEXT BFF binding selects target; fresh target roles; copied/native credential denied'
    );
    await assert.rejects(
      service.start(other, 0, target, data),
      refusalContract(UnauthorizedException, 401, 'Unauthorized')
    );
    // Keep rank strictly below the demoted actor: the platform-only guard, not
    // the later equal/higher-rank guard, must account for this refusal.
    await pg.query("UPDATE user_roles SET role='student' WHERE user_id=$1", [target]);
    await pg.query("UPDATE user_roles SET role='teacher' WHERE user_id=$1", [actor]);
    await assert.rejects(
      service.start(other, 0, actor, data),
      refusalContract(ForbiddenException, 403, 'Forbidden', [display.session.id])
    );
    assert.equal((await service.status(other, actor)).elevated, false);
    assert.equal((await pg.query('SELECT count(*)::int n FROM impersonation_logs')).rows[0].n, 1);

    await assert.rejects(
      service.stop(other, 0, actor, display.session.id),
      refusalContract(ForbiddenException, 403, 'Forbidden', [display.session.id])
    );
    await service.stop(session, 0, actor, display.session.id);
    assert.equal((await service.status(session, actor)).elevated, false);
    await service.stop(session, 0, actor, display.session.id);
    assert.equal(
      (await pg.query("SELECT count(*)::int n FROM audit_logs WHERE action='impersonation.ended'"))
        .rows[0].n,
      1
    );
    console.log(
      'SEC039_SERVICE start response has no token; replay denied; non-platform refused; start/stop audits preserved'
    );
    await pg.query("UPDATE user_roles SET role='platform_admin' WHERE user_id=$1", [actor]);
    const positive = await service.start(other, 0, actor, data);
    assert.equal(positive.elevated, true, 'same request succeeds with live platform authority');
    await service.stop(other, 0, actor, positive.session.id);
    await pg.query("UPDATE user_roles SET role='teacher' WHERE user_id=$1", [target]);
    console.log(
      'SEC039_REFUSAL cause=wording-drift code=Forbidden status=403 no_secret=true platform_positive=true'
    );
    await reset();
    await pg.exec('TRUNCATE impersonation_logs');
    await pg.query("UPDATE user_roles SET role='platform_admin' WHERE user_id=$1", [actor]);
    const crypto = new BffSessionCrypto('v1', [
      { id: 'v1', handleKey: Buffer.alloc(32, 1), encryptionKey: Buffer.alloc(32, 2) },
    ]);
    const handles = new Map([
      [crypto.createHandle().handle, session],
      [crypto.createHandle().handle, other],
    ]);
    const policy = new BffHttpPolicy('https://portal.example.test', 3600, crypto);
    const validator = {
      validateProviderAccessToken: async () => ({
        sub: actor,
        userId: actor,
        email: 'actor@example.test',
        role: 'authenticated',
        tenant_id: null,
        tenant_lifecycle: undefined,
        mustChangePassword: false,
        sessionId: 'provider-fixture',
        iat: 1,
        exp: 2147483647,
        amr: [],
        appMetadata: {},
        userMetadata: {},
        actorSub: undefined,
        impersonationSessionId: undefined,
      }),
    };
    const store = {
      load: async (handle) => {
        const id = handles.get(handle);
        const rows = await pg.query(
          `SELECT s.* FROM bff_sessions s JOIN bff_session_principals p ON p.user_id=s.user_id
        WHERE s.id=$1 AND s.state='ACTIVE' AND s.principal_epoch=p.epoch AND s.idle_expires_at>clock_timestamp()
          AND s.absolute_expires_at>clock_timestamp()`,
          [id ?? null]
        );
        if (!rows.rows[0]) throw new UnauthorizedException();
        return {
          binding: {
            sessionId: id,
            userId: actor,
            tenantId: null,
            scope: 'identity',
            generation: rows.rows[0].generation,
          },
          credentials: {
            accessToken: 'SERVER-ONLY-PROVIDER-CANARY',
            refreshToken: 'SERVER-ONLY-REFRESH-CANARY',
          },
        };
      },
    };
    const authenticator = new BffSessionAuthenticator(store, validator, (principal, id, req) =>
      applyBrowserSupportElevation(db, principal, id, req)
    );
    const module = await Test.createTestingModule({
      controllers: [BrowserSupportElevationController],
      providers: [{ provide: BrowserSupportElevationService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: (ctx) => hasValidatedBffPrincipal(ctx.switchToHttp().getRequest()) })
      // This fixture isolates HTTP custody. The REAL service still rechecks live platform authority.
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = module.createNestApplication();
    app.useGlobalGuards(new BffRequestIntakeGuard(policy, authenticator));
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })
    );
    await app.init();
    try {
      const [handle, secondHandle] = handles.keys();
      const client = request(app.getHttpServer());
      const send = (method, path, h = handle) =>
        client[method]('/auth/web-session/support-elevation/' + path)
          .set('Cookie', '__Host-bp_session=' + h)
          .set('Origin', 'https://portal.example.test')
          .set('Sec-Fetch-Site', 'same-origin')
          .set('Sec-Fetch-Mode', 'cors')
          .set('Sec-Fetch-Dest', 'empty')
          .set('X-BP-CSRF', policy.csrfToken(h));
      const start = await send('post', 'start')
        .set('Idempotency-Key', data.intent_id)
        .send(data)
        .expect(201);
      assert.deepEqual(Object.keys(start.body).sort(), ['elevated', 'reason', 'session']);
      assert.equal(
        start.headers['set-cookie'],
        undefined,
        'support start issues no script-readable elevation cookie'
      );
      assert.ok(!JSON.stringify(start.body).includes('CANARY'));
      assert.equal(start.body.token, undefined);
      const copied = await send('get', 'status', secondHandle).expect(200);
      assert.equal(copied.body.elevated, false);
      await send('get', 'status', secondHandle)
        .set('X-Impersonation-Token', 'impersonation_' + start.body.session.id)
        .expect(403);
      await send('post', 'start', secondHandle)
        .unset('X-BP-CSRF')
        .set('Idempotency-Key', data.intent_id)
        .send(data)
        .expect(403);
      await pg.query("UPDATE user_roles SET role='teacher' WHERE user_id=$1", [actor]);
      await send('post', 'start', secondHandle)
        .set('Idempotency-Key', data.intent_id)
        .send(data)
        .expect(403);
      const stop = { intent_id: data.intent_id, elevationId: start.body.session.id };
      await send('post', 'stop').set('Idempotency-Key', data.intent_id).send(stop).expect(201);
      assert.equal((await send('get', 'status').expect(200)).body.elevated, false);
      console.log(
        'SEC039_HTTP response/cookie custody; copied-session and page-header replay denied; CSRF and non-platform denial; stop PASS'
      );
    } finally {
      await app.close();
    }
    await pg.query("UPDATE user_roles SET role='platform_admin' WHERE user_id=$1", [actor]);
    const native = await new ImpersonationService(db).startImpersonation(
      actor,
      undefined,
      data,
      true
    );
    assert.equal(native.token, 'impersonation_' + native.session.id);
    const published = JSON.parse(readFileSync('backend/openapi.json', 'utf8'));
    assert.equal(
      Object.keys(published.paths).some((path) =>
        /\/auth\/(?:web-session\/support-elevation|impersonation)(?:\/|$)/.test(path)
      ),
      false
    );
    console.log(
      'SEC039_CONTRACT native_token_variant_preserved=true browser_variant=/auth/web-session/support-elevation release1_support_routes=absent'
    );
    console.log('SEC039_SQL PASS exit=0');
  } finally {
    await pg.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
