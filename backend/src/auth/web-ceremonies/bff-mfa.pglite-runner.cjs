// Synthetic PostgreSQL/GoTrue integration fixture. No application environment or network.
require('ts-node/register/transpile-only');
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { BffSessionCrypto } = require('../bff-session-crypto.helper');
const { BffMfaCustody } = require('./bff-mfa-custody.helper');
const { GoTrueMfaProvider } = require('./gotrue-mfa-provider.helper');
const { ElevationProofCeremony } = require('./elevation-proof.helper');
const { MfaBindingStore } = require('./mfa-binding.store');
const { MfaCeremony } = require('./mfa-ceremony.helper');
const { loadSessionElevation } = require('../mfa-session-proof.helper');
const { decideMfaPolicy } = require('../mfa-policy.guard');
const { Test } = require('@nestjs/testing');
const { PrismaService } = require('../../prisma/prisma.service');
const { UnauthorizedException, ValidationPipe } = require('@nestjs/common');
const request = require('supertest');
const { BffMfaChallengeController } = require('./bff-mfa-challenge.controller');
const {
  WebSessionMfaCeremonyController,
} = require('./mfa-ceremony.controller');
const { BffRequestIntakeGuard } = require('../bff-request-intake.guard');
const { BffSessionAuthenticator } = require('../bff-session-authenticator');
const { BffHttpPolicy, BFF_COOKIE } = require('../bff-http-policy.helper');
const {
  WEB_CEREMONIES_RUNTIME,
  createWebCeremoniesRuntime,
} = require('./web-ceremonies.runtime');
const {
  ElevationCeremonyController,
} = require('./elevation-ceremony.controller');
const {
  MfaCeremonyController,
} = require('../../auth-ceremonies/mfa-ceremony.controller');
const {
  MfaCeremonyService,
} = require('../../auth-ceremonies/mfa-ceremony.service');
const root = resolve(__dirname, '../../../..');
const user = '10000000-0000-4000-8000-000000000001';
const session = '20000000-0000-4000-8000-000000000001';
const factorId = '30000000-0000-4000-8000-000000000001';
const keys = [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
];
const crypto = new BffSessionCrypto('v1', keys);
const binding = {
  sessionId: session,
  userId: user,
  tenantId: null,
  scope: 'identity',
  generation: 0,
};
const credentials = {
  accessToken: 'fixture-aal1',
  refreshToken: 'fixture-refresh',
};
const envelope = crypto.encrypt(credentials, binding);
const ctx = {
  userId: user,
  tenantId: null,
  role: 'platform_admin',
  sessionId: session,
  generation: 0,
  handleDigest: 'v1.' + 'a'.repeat(64),
};
const jwt = (aal) =>
  'fixture.' +
  Buffer.from(JSON.stringify({ aal })).toString('base64url') +
  '.fixture';

async function main() {
  const pg = new PGlite();
  await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE bff_session_principals(user_id uuid PRIMARY KEY, epoch integer NOT NULL);
    CREATE TABLE bff_sessions(id uuid PRIMARY KEY, user_id uuid, principal_epoch integer,
      tenant_id uuid, handle_hash text, generation integer, state text, terminal_at timestamptz,
      idle_expires_at timestamptz, absolute_expires_at timestamptz, credential_envelope text);
    CREATE TABLE mfa_factor_bindings(id text PRIMARY KEY, user_id uuid, status text, last_verified_step bigint);
    CREATE TABLE auth_ceremony_events(ceremony_id uuid, subject_user_id uuid, kind text);`);
  await pg.exec(`CREATE TABLE session_elevations(
    tenant_id uuid, user_id uuid, session_id uuid, session_generation integer,
    purpose text, factor_id text, factor_version integer, method text,
    granted_at timestamptz, expires_at timestamptz, revoked_at timestamptz,
    bound_idempotency_key text, bound_evidence_digest text);
    CREATE TABLE control_plane_audit_facts(
      id integer GENERATED ALWAYS AS IDENTITY, action text, resource_type text,
      resource_id text, outcome_code text, actor_id uuid, details jsonb)`);
  await pg.exec(
    `CREATE TABLE bff_session_handle_history(handle_hash text PRIMARY KEY, session_id uuid REFERENCES bff_sessions(id) ON DELETE CASCADE)`,
  );
  await pg.exec(
    readFileSync(
      resolve(
        root,
        'supabase/migrations/20261110124604_05_mfa_session_elevation.sql',
      ),
      'utf8',
    ),
  );
  await pg.exec(
    readFileSync(
      resolve(
        root,
        'supabase/migrations/20261119210000_bff_mfa_session_binding.sql',
      ),
      'utf8',
    ),
  );
  const wrap = (conn) => ({
    $queryRaw: async (sql) => (await conn.query(sql.text, sql.values)).rows,
    session_elevations: {
      updateMany: async ({ where, data }) => {
        const result = await conn.query(
          `UPDATE session_elevations SET revoked_at=$1
          WHERE tenant_id IS NOT DISTINCT FROM $2::uuid AND user_id=$3 AND session_id=$4
            AND purpose=$5 AND revoked_at IS NULL RETURNING session_id`,
          [
            data.revoked_at,
            where.tenant_id,
            where.user_id,
            where.session_id,
            where.purpose,
          ],
        );
        return { count: result.rows.length };
      },
      create: async ({ data }) => {
        const columns = Object.keys(data);
        await conn.query(
          `INSERT INTO session_elevations (${columns.join(',')})
          VALUES (${columns.map((_, i) => `$${i + 1}`).join(',')})`,
          Object.values(data),
        );
      },
    },
    control_plane_audit_facts: {
      create: async ({ data }) =>
        conn.query(
          `INSERT INTO control_plane_audit_facts
        (action, resource_type, resource_id, outcome_code, actor_id, details)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [
            data.action,
            data.resource_type,
            data.resource_id,
            data.outcome_code,
            data.actor_id,
            JSON.stringify(data.details),
          ],
        ),
    },
    mfa_factor_bindings: {
      updateMany: async ({ where, data }) => {
        const rows = await conn.query(
          `UPDATE mfa_factor_bindings SET last_verified_step=$1
        WHERE id=$2 AND user_id=$3 AND status=$4 AND
          (last_verified_step IS NULL OR last_verified_step < $5) RETURNING id`,
          [
            data.last_verified_step.toString(),
            where.id,
            where.user_id,
            where.status,
            where.OR[1].last_verified_step.lt.toString(),
          ],
        );
        return { count: rows.rows.length };
      },
    },
  });
  const db = {
    ...wrap(pg),
    tenant_lifecycle_transitions: {
      findFirst: async ({ where }) => {
        assert.equal(where.tenant_id, activeTenant);
        return null;
      },
    },
    $transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))),
  };
  let failure = null;
  let activeTenant = null;
  let afterVerify = async () => {};
  let calls = [];
  const validator = {
    validateProviderAccessToken: async (token) => ({
      userId: user,
      tenant_id: activeTenant,
      sessionId:
        failure === 'wrong-session' && token !== credentials.accessToken
          ? 'other'
          : 'provider-session',
    }),
  };
  const transport = async (url, init) => {
    calls.push({ url, init });
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.cache, 'no-store');
    if (url.includes('/token?'))
      return failure === 'password'
        ? Response.json({}, { status: 400 })
        : Response.json({
            access_token: 'fixture-password',
            refresh_token: 'fixture-password-refresh',
            token_type: 'bearer',
          });
    if (url.endsWith('/logout?scope=local')) {
      assert.equal(init.headers.Authorization, 'Bearer fixture-password');
      return new Response(null, { status: 204 });
    }
    assert.equal(init.headers.Authorization, 'Bearer fixture-aal1');
    if (url.endsWith('/user'))
      return Response.json({ id: user, email: 'fixture@example.test' });
    if (failure === 'outage')
      throw new Error('provider-detail-must-not-escape');
    if (url.endsWith('/factors'))
      return Response.json({
        id: factorId,
        totp: { uri: 'otpauth://totp/fixture?secret=FIXTURE' },
      });
    if (url.endsWith('/challenge')) return Response.json({ id: 'challenge' });
    if (url.endsWith('/verify')) {
      const body = JSON.parse(init.body);
      assert.equal(body.challenge_id, 'challenge');
      if (!['123456', '654321'].includes(body.code))
        return Response.json({ error: 'fixture' }, { status: 422 });
      await afterVerify();
      return Response.json({
        access_token: jwt(failure === 'aal1' ? 'aal1' : 'aal2'),
        refresh_token: 'new-fixture-refresh',
        token_type: 'bearer',
      });
    }
    throw new Error('unexpected provider request');
  };
  const custody = new BffMfaCustody(db, crypto, keys);
  const provider = new GoTrueMfaProvider(
    'https://identity.example.test',
    'fixture-key',
    custody,
    validator,
    transport,
  );
  async function reset() {
    activeTenant = null;
    failure = null;
    afterVerify = async () => {};
    calls = [];
    await pg.exec(
      'TRUNCATE mfa_factor_bindings; TRUNCATE auth_mfa_elevations, bff_sessions, bff_session_principals CASCADE; TRUNCATE auth_ceremony_events, session_elevations, control_plane_audit_facts',
    );
    await pg.query('INSERT INTO bff_session_principals VALUES ($1, 0)', [user]);
    await pg.query(
      "INSERT INTO mfa_factor_bindings VALUES ('ref',$1,'ACTIVE',NULL)",
      [user],
    );
    await pg.query(
      `INSERT INTO bff_sessions VALUES ($1,$2,0,NULL,$3,0,'ACTIVE',NULL,
      clock_timestamp()+interval '1 hour',clock_timestamp()+interval '2 hours',$4)`,
      [session, user, ctx.handleDigest, envelope],
    );
  }
  const verdict = async (sid = 'provider-session') => {
    const proof = await loadSessionElevation(db, user, sid);
    return decideMfaPolicy({
      subjectId: user,
      principalTenantId: null,
      roleRows: [{ role: 'platform_admin', organization_id: null }],
      mfa: {
        requireMfa: false,
        grantRequiresMfa: true,
        sessionProven: !!proof,
        factor: proof ? { verifiedAtMs: proof.elevatedAtMs } : null,
      },
    });
  };
  const results = [];
  const failures = [];
  async function test(name, fn) {
    await reset();
    try {
      await fn();
      results.push(name);
    } catch (error) {
      failures.push(name);
      console.error(`FAIL ${name}: ${error.message}`);
    }
  }
  for (const mode of [
    'challenge',
    'verify',
    'elevate',
    'platform-audit-failure',
    'purpose-store-failure',
    'tenant-purpose-store-failure',
  ])
    await test(`SEC-048 HTTP MFA ${mode} rotates the cookie and denies the captured old handle`, async () => {
      const storageFailure = mode.endsWith('-failure');
      const tenantPurpose = mode === 'tenant-purpose-store-failure';
      const isElevation = mode === 'elevate' || storageFailure;
      if (tenantPurpose) {
        activeTenant = '40000000-0000-4000-8000-000000000001';
        await pg.query(
          'UPDATE bff_sessions SET tenant_id=$1, credential_envelope=$2',
          [
            activeTenant,
            crypto.encrypt(credentials, {
              ...binding,
              tenantId: activeTenant,
              scope: 'tenant',
            }),
          ],
        );
      }
      const purpose = tenantPurpose ? 'ROLE_GRANT' : 'PLATFORM_ROLE_GRANT';
      const originalEnvelope = (
        await pg.query('SELECT credential_envelope FROM bff_sessions')
      ).rows[0].credential_envelope;
      const old = crypto.createHandle().handle;
      await pg.query('UPDATE bff_sessions SET handle_hash=$1', [
        crypto.digestHandle(old),
      ]);
      const policy = new BffHttpPolicy(
        'https://portal.example.test',
        7200,
        crypto,
      );
      const store = {
        load: async (handle) => {
          const row = (
            await pg.query(
              `SELECT s.* FROM bff_sessions s
        JOIN bff_session_principals p ON p.user_id=s.user_id AND p.epoch=s.principal_epoch
        WHERE handle_hash=$1 AND state='ACTIVE' AND terminal_at IS NULL
          AND idle_expires_at > clock_timestamp() AND absolute_expires_at > clock_timestamp()`,
              [crypto.digestHandle(handle)],
            )
          ).rows[0];
          if (!row) throw new UnauthorizedException();
          const b = {
            ...binding,
            tenantId: activeTenant,
            scope: activeTenant ? 'tenant' : 'identity',
            generation: row.generation,
          };
          return {
            binding: b,
            credentials: crypto.decrypt(row.credential_envelope, b),
          };
        },
      };
      const active = {
        id: factorId,
        userId: user,
        providerFactorId: factorId,
        factorVersion: 1,
        status: 'PENDING',
        enrolmentSessionId: session,
        enrolmentGeneration: 0,
        enrolmentHandleDigest: crypto.digestHandle(old),
        enrolmentTenantId: null,
        replacesBindingId: null,
      };
      const bindings = {
        active: async () => [active],
        find: async () => active,
        activate: (f, step, _now, tx) =>
          new MfaBindingStore(db).recordStep(f, step, tx),
        recordStep: (f, step, tx) =>
          new MfaBindingStore(db).recordStep(f, step, tx),
      };
      const budget = {
        reserve: async () => 'r',
        release: async () => {},
        fail: async () => {},
      };
      const mfa = new MfaCeremony({
        bindings,
        budget,
        provider,
        signals: { emit() {} },
      });
      await pg.query('UPDATE mfa_factor_bindings SET id=$1', [factorId]);
      const wired = createWebCeremoniesRuntime(
        {
          BFF_WEB_SESSION_ENABLED: 'true',
          BFF_CEREMONIES_ENABLED: 'true',
          BFF_PORTAL_ORIGIN: 'https://portal.example.test',
          BFF_SESSION_ACTIVE_KEY_ID: 'v1',
          BFF_SESSION_KEYS: 'v1',
          BFF_HANDLE_KEY_V1: keys[0].handleKey.toString('base64url'),
          BFF_ENCRYPTION_KEY_V1: keys[0].encryptionKey.toString('base64url'),
          BFF_IDLE_TIMEOUT_SECONDS: '1800',
          BFF_ABSOLUTE_TIMEOUT_SECONDS: '7200',
        },
        { policy },
        db,
        provider,
      );
      assert.ok(wired);
      // Preserve the production purpose-store and audit wiring; only identity,
      // factor discovery, budget and logging are synthetic ceremony ports.
      const elevation = new ElevationProofCeremony({
        ...wired.elevation.deps,
        bindings,
        budget,
        provider,
        platformOperator: async () => true,
        signals: { emit() {} },
        elevations: {
          grant: async (scope, ...args) => {
            assert.equal(scope.sessionGeneration, 1);
            return wired.elevation.deps.elevations.grant(scope, ...args);
          },
        },
      });
      const runtime = {
        policy,
        context: { policy, store, crypto },
        mfa,
        elevation,
      };
      let legacyCalls = 0;
      const module = await Test.createTestingModule({
        controllers: [
          BffMfaChallengeController,
          WebSessionMfaCeremonyController,
          ElevationCeremonyController,
          MfaCeremonyController,
        ],
        providers: [
          { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
          { provide: PrismaService, useValue: db },
          {
            provide: MfaCeremonyService,
            useValue: {
              challenge: async () => {
                legacyCalls++;
                return { status: 'verified' };
              },
            },
          },
        ],
      }).compile();
      const app = module.createNestApplication({ logger: false });
      const principal = {
        validateProviderAccessToken: async () => ({
          userId: user,
          sub: user,
          tenant_id: activeTenant,
          role: 'platform_admin',
          sessionId: 'provider-session',
        }),
      };
      app.useGlobalGuards(
        new BffRequestIntakeGuard(
          policy,
          new BffSessionAuthenticator(store, principal),
        ),
      );
      app.useGlobalPipes(
        new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
      );
      await app.init();
      const headers = (handle) => ({
        Cookie: `${BFF_COOKIE}=${handle}`,
        Origin: 'https://portal.example.test',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
        'X-BP-CSRF': policy.csrfToken(handle),
      });
      try {
        const rejectedTable =
          mode === 'platform-audit-failure'
            ? 'control_plane_audit_facts'
            : 'session_elevations';
        if (storageFailure) {
          await pg.exec(`CREATE FUNCTION reject_purpose_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
            RAISE EXCEPTION 'fixture purpose transaction failure'; END $$;
            CREATE TRIGGER reject_purpose_write BEFORE INSERT ON ${rejectedTable}
            FOR EACH ROW EXECUTE FUNCTION reject_purpose_write()`);
        }
        process.env.BFF_WEB_SESSION_ENABLED = 'true';
        process.env.BFF_CEREMONIES_ENABLED = 'true';
        await request(app.getHttpServer())
          .post('/auth/mfa/challenge')
          .set(headers(old))
          .send({
            factor_id: factorId,
            code: '123456',
            intent_id: 'fixture-intent',
          })
          .expect(403);
        assert.equal(legacyCalls, 0);
        const path = isElevation
          ? '/auth/web-session/elevate'
          : `/auth/web-session/mfa/${mode}`;
        const body = {
          factor_ref: factorId,
          code: '123456',
          ...(isElevation ? { purpose, password: 'fixture-password' } : {}),
        };
        if (storageFailure) {
          const failed = await request(app.getHttpServer())
            .post(path)
            .set(headers(old))
            .send(body);
          const oldCookie = await request(app.getHttpServer())
            .get('/auth/web-session/mfa/factors')
            .set(headers(old));
          const state = (
            await pg.query(`SELECT
            (SELECT generation FROM bff_sessions) generation,
            (SELECT count(*)::int FROM auth_mfa_elevations) assurance,
            (SELECT count(*)::int FROM bff_session_handle_history) history,
            (SELECT count(*)::int FROM session_elevations) purposes,
            (SELECT count(*)::int FROM control_plane_audit_facts) audits`)
          ).rows[0];
          console.error(
            `B1_${mode} status=${failed.status} generation=${state.generation} assuranceRows=${state.assurance} historyRows=${state.history} purposeRows=${state.purposes} auditRows=${state.audits} oldCookieStatus=${oldCookie.status} cookiePublished=${!!failed.headers['set-cookie']}`,
          );
          assert.ok(failed.status >= 400);
          assert.equal(failed.headers['set-cookie'], undefined);
          assert.deepEqual(state, {
            generation: 0,
            assurance: 0,
            history: 0,
            purposes: 0,
            audits: 0,
          });
          assert.equal(oldCookie.status, 200);
          assert.equal(
            (await pg.query('SELECT credential_envelope FROM bff_sessions'))
              .rows[0].credential_envelope,
            originalEnvelope,
          );
          assert.equal(
            (
              await pg.query(
                'SELECT last_verified_step FROM mfa_factor_bindings',
              )
            ).rows[0].last_verified_step,
            null,
          );
          assert.equal(
            (
              await pg.query(
                'SELECT count(*)::int n FROM auth_mfa_code_receipts',
              )
            ).rows[0].n,
            0,
          );
          assert.equal(
            (await pg.query('SELECT count(*)::int n FROM auth_ceremony_events'))
              .rows[0].n,
            0,
          );
          await pg.exec(
            `DROP TRIGGER reject_purpose_write ON ${rejectedTable}; DROP FUNCTION reject_purpose_write()`,
          );
        }
        const response = await request(app.getHttpServer())
          .post(path)
          .set(headers(old))
          .send(body)
          .expect(200);
        if (isElevation) {
          assert.equal(response.body.purpose, purpose);
          if (!tenantPurpose)
            assert.equal(response.body.purpose, 'PLATFORM_ROLE_GRANT');
          const grants = (await pg.query('SELECT * FROM session_elevations'))
            .rows;
          assert.equal(grants.length, 1);
          assert.equal(grants[0].session_generation, 1);
          assert.equal(grants[0].tenant_id, activeTenant);
          assert.equal(grants[0].purpose, purpose);
          assert.equal(
            (
              await pg.query(
                'SELECT count(*)::int n FROM control_plane_audit_facts',
              )
            ).rows[0].n,
            tenantPurpose ? 0 : 1,
          );
        } else
          assert.equal(
            response.body.status,
            mode === 'verify' ? 'ACTIVATED' : 'VERIFIED',
          );
        await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(headers(old))
          .expect(401);
        const cookie = response.headers['set-cookie'][0];
        assert.match(cookie, /; Secure; HttpOnly; SameSite=Lax/);
        const fresh = cookie.split(';')[0].slice(BFF_COOKIE.length + 1);
        assert.notEqual(fresh, old);
        assert.equal(
          (await pg.query('SELECT generation FROM bff_sessions')).rows[0]
            .generation,
          1,
        );
        const history = await pg.query(
          'SELECT handle_hash FROM bff_session_handle_history WHERE session_id=$1',
          [session],
        );
        assert.equal(
          history.rows.some(
            (r) => r.handle_hash === crypto.digestHandle(fresh),
          ),
          true,
        );
        await request(app.getHttpServer())
          .get('/auth/web-session/mfa/factors')
          .set(headers(fresh))
          .expect(200);
        await request(app.getHttpServer())
          .post('/auth/web-session/mfa/challenge')
          .set({ ...headers(fresh), 'X-BP-CSRF': policy.csrfToken(old) })
          .send({ factor_ref: factorId, code: '654321' })
          .expect(403);
        assert.equal(await verdict(), 'allow');
        assert.equal(JSON.stringify(response.body).includes(fresh), false);
        assert.equal(response.headers['cache-control'], 'private, no-store');
      } finally {
        if (storageFailure) {
          const table =
            mode === 'platform-audit-failure'
              ? 'control_plane_audit_facts'
              : 'session_elevations';
          await pg.exec(
            `DROP TRIGGER IF EXISTS reject_purpose_write ON ${table}; DROP FUNCTION IF EXISTS reject_purpose_write()`,
          );
        }
        await app.close();
      }
    });
  await test('password-only admin denied; enrol + verify grants current-session assurance', async () => {
    assert.equal(await verdict(), 'deny');
    let pending;
    const bindings = {
      active: async () => [],
      createPending: async (input) => {
        pending = input;
        return 'ref';
      },
      find: async () => ({
        id: 'ref',
        userId: user,
        providerFactorId: factorId,
        status: 'PENDING',
        enrolmentSessionId: session,
        enrolmentGeneration: 0,
        enrolmentHandleDigest: ctx.handleDigest,
        enrolmentTenantId: null,
        replacesBindingId: null,
      }),
      activate: async () => true,
    };
    const budget = {
      reserve: async () => 'r',
      release: async () => {},
      fail: async () => {},
    };
    const mfa = new MfaCeremony({
      bindings,
      budget,
      provider,
      elevations: {},
      sessions: {},
      signals: { emit() {} },
    });
    assert.equal((await mfa.enroll(ctx, 'intent')).factorRef, 'ref');
    assert.equal(pending.providerFactorId, factorId);
    assert.equal((await mfa.verify(ctx, 'ref', '123456')).status, 'ACTIVATED');
    assert.equal(await verdict(), 'allow');
    assert.equal(await verdict('another-provider-session'), 'deny');
    const stored = (
      await pg.query('SELECT credential_envelope FROM bff_sessions')
    ).rows[0];
    assert.equal(
      crypto.decrypt(stored.credential_envelope, { ...binding, generation: 1 })
        .refreshToken,
      'new-fixture-refresh',
    );
    assert.equal(
      (await pg.query('SELECT count(*)::int n FROM auth_ceremony_events'))
        .rows[0].n,
      1,
    );
  });
  await test('later TOTP challenge grants assurance without a purpose or tenant', async () => {
    const mfa = new MfaCeremony({
      bindings: {
        active: async () => [
          { id: 'ref', userId: user, providerFactorId: factorId },
        ],
        recordStep: (factor, step, tx) =>
          new MfaBindingStore(db).recordStep(factor, step, tx),
      },
      budget: {
        reserve: async () => 'r',
        release: async () => {},
        fail: async () => {},
      },
      provider,
    });
    await mfa.challenge(ctx, 'ref', '123456');
    assert.equal(await verdict(), 'allow');
  });
  for (const [name, sql] of [
    [
      'logout',
      "UPDATE bff_sessions SET state='REVOKED', terminal_at=clock_timestamp()",
    ],
    ['rotation', 'UPDATE bff_sessions SET generation=generation+1'],
    ['epoch change', 'UPDATE bff_session_principals SET epoch=1'],
    [
      'expiry',
      "UPDATE auth_mfa_elevations SET elevated_at=clock_timestamp()-interval '15 minutes'",
    ],
    [
      'future proof',
      "UPDATE auth_mfa_elevations SET elevated_at=clock_timestamp()+interval '1 minute'",
    ],
  ])
    await test(name + ' removes guard-accepted assurance', async () => {
      assert.equal(await provider.assure(ctx, factorId, '123456'), true);
      await pg.exec(sql);
      assert.equal(await verdict(), 'deny');
    });
  for (const [name, sql] of [
    ['epoch change', 'UPDATE bff_session_principals SET epoch=1'],
    [
      'logout',
      "UPDATE bff_sessions SET state='REVOKED',terminal_at=clock_timestamp()",
    ],
    ['rotation', 'UPDATE bff_sessions SET generation=1'],
  ])
    await test(
      name + ' DURING provider verification cannot be adopted',
      async () => {
        afterVerify = () => pg.exec(sql);
        assert.equal(await provider.assure(ctx, factorId, '123456'), false);
        assert.equal(
          (await pg.query('SELECT count(*)::int n FROM auth_mfa_elevations'))
            .rows[0].n,
          0,
        );
        assert.equal(await verdict(), 'deny');
      },
    );
  for (const kind of ['outage', 'aal1', 'wrong-session'])
    await test(kind + ' fails closed', async () => {
      failure = kind;
      assert.equal(await provider.assure(ctx, factorId, '123456'), false);
      assert.equal(await verdict(), 'deny');
    });
  await test('fresh provider challenge IDs cannot replay the same TOTP step', async () => {
    const mfa = new MfaCeremony({
      bindings: {
        active: async () => [
          { id: 'ref', userId: user, providerFactorId: factorId },
        ],
        recordStep: (factor, step, tx) =>
          new MfaBindingStore(db).recordStep(factor, step, tx),
      },
      budget: {
        reserve: async () => 'r',
        release: async () => {},
        fail: async () => {},
      },
      provider,
    });
    await mfa.challenge(ctx, 'ref', '123456');
    await pg.query('UPDATE bff_sessions SET credential_envelope=$1', [
      crypto.encrypt(credentials, { ...binding, generation: 1 }),
    ]);
    const current = {
      ...ctx,
      generation: 1,
      handleDigest: (await pg.query('SELECT handle_hash FROM bff_sessions'))
        .rows[0].handle_hash,
    };
    await assert.rejects(mfa.challenge(current, 'ref', '123456'));
    await assert.rejects(mfa.challenge(current, 'ref', '654321'));
    await pg.exec(
      'UPDATE mfa_factor_bindings SET last_verified_step=last_verified_step-1',
    );
    await assert.rejects(mfa.challenge(current, 'ref', '123456'));
    assert.equal(
      (await pg.query('SELECT count(*)::int n FROM auth_mfa_elevations'))
        .rows[0].n,
      1,
    );
  });
  await test('purpose step-up requires current password and TOTP and preserves the purpose check', async () => {
    activeTenant = '40000000-0000-4000-8000-000000000001';
    const tctx = { ...ctx, tenantId: activeTenant };
    await pg.query(
      'UPDATE bff_sessions SET tenant_id=$1, credential_envelope=$2',
      [
        activeTenant,
        crypto.encrypt(credentials, {
          ...binding,
          tenantId: activeTenant,
          scope: 'tenant',
        }),
      ],
    );
    let purposeGranted = false;
    const elevation = new ElevationProofCeremony({
      bindings: {
        active: async () => [
          { id: 'ref', providerFactorId: factorId, factorVersion: 1 },
        ],
        recordStep: async () => true,
      },
      budget: {
        reserve: async () => 'r',
        release: async () => {},
        fail: async () => {},
      },
      provider,
      elevations: {
        grant: async (scope, purpose) => {
          assert.equal(scope.sessionId, session);
          assert.equal(purpose, 'ROLE_GRANT');
          purposeGranted = true;
          return { expiresAt: new Date(Date.now() + 900000) };
        },
      },
      signals: { emit() {} },
    });
    failure = 'password';
    await assert.rejects(
      elevation.elevate(tctx, 'ROLE_GRANT', {
        password: 'fixture-password',
        factorRef: 'ref',
        code: '123456',
      }),
    );
    assert.equal(purposeGranted, false);
    assert.equal(await verdict(), 'deny');
    assert.equal(
      calls.some((c) => c.url.endsWith('/verify')),
      true,
    );
    failure = null;
    await elevation.elevate(tctx, 'ROLE_GRANT', {
      password: 'fixture-password',
      factorRef: 'ref',
      code: '123456',
    });
    assert.equal(purposeGranted, true);
    assert.equal(await verdict(), 'allow');
  });
  await test('SCHOOL_DUTY step-up gives assurance to the current session only, under its own purpose', async () => {
    activeTenant = '40000000-0000-4000-8000-000000000001';
    const tctx = { ...ctx, tenantId: activeTenant };
    await pg.query(
      'UPDATE bff_sessions SET tenant_id=$1, credential_envelope=$2',
      [
        activeTenant,
        crypto.encrypt(credentials, {
          ...binding,
          tenantId: activeTenant,
          scope: 'tenant',
        }),
      ],
    );
    const granted = [];
    const elevation = new ElevationProofCeremony({
      bindings: {
        active: async () => [
          { id: 'ref', providerFactorId: factorId, factorVersion: 1 },
        ],
        recordStep: async () => true,
      },
      budget: {
        reserve: async () => 'r',
        release: async () => {},
        fail: async () => {},
      },
      provider,
      elevations: {
        grant: async (scope, purpose) => {
          granted.push([scope.sessionId, scope.tenantId, purpose]);
          return { expiresAt: new Date(Date.now() + 900000) };
        },
      },
      signals: { emit() {} },
    });
    assert.equal(await verdict(), 'deny');
    await elevation.elevate(tctx, 'SCHOOL_DUTY', {
      password: 'fixture-password',
      factorRef: 'ref',
      code: '123456',
    });
    assert.deepEqual(granted, [[session, activeTenant, 'SCHOOL_DUTY']]);
    assert.equal(await verdict(), 'allow');
    assert.equal(await verdict('another-provider-session'), 'deny');
  });
  await test('expired or consumed enrolment proof cannot grant assurance', async () => {
    assert.equal(
      await provider.assure(
        ctx,
        factorId,
        '123456',
        undefined,
        async () => false,
      ),
      false,
    );
    assert.equal(await verdict(), 'deny');
  });
  await test('audit failure rolls back assurance and credential custody together', async () => {
    await pg.exec(`CREATE FUNCTION reject_mfa_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      RAISE EXCEPTION 'fixture audit failure'; END $$;
      CREATE TRIGGER reject_mfa_audit BEFORE INSERT ON auth_ceremony_events FOR EACH ROW EXECUTE FUNCTION reject_mfa_audit()`);
    assert.equal(
      await provider.assure(ctx, factorId, '123456', undefined, async (tx) => {
        await tx.$queryRaw(
          require('@prisma/client').Prisma
            .sql`UPDATE mfa_factor_bindings SET last_verified_step=100`,
        );
        return true;
      }),
      false,
    );
    assert.equal(await verdict(), 'deny');
    assert.equal(
      (await pg.query('SELECT last_verified_step FROM mfa_factor_bindings'))
        .rows[0].last_verified_step,
      null,
    );
    assert.equal(
      (await pg.query('SELECT credential_envelope FROM bff_sessions')).rows[0]
        .credential_envelope,
      envelope,
    );
    assert.equal(
      (await pg.query('SELECT handle_hash FROM bff_sessions')).rows[0]
        .handle_hash,
      ctx.handleDigest,
    );
    assert.equal(
      (await pg.query('SELECT count(*)::int n FROM bff_session_handle_history'))
        .rows[0].n,
      0,
    );
    await pg.exec(
      'DROP TRIGGER reject_mfa_audit ON auth_ceremony_events; DROP FUNCTION reject_mfa_audit()',
    );
  });
  await pg.close();
  assert.equal(failures.length, 0, `Failed scenarios: ${failures.join('; ')}`);
  process.stdout.write(JSON.stringify(results));
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
