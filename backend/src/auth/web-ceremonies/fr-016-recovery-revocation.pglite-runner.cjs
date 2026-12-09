// Feature 42 FR-016 / feature 05 FR-003 on a real PostgreSQL engine (PGlite in a
// child process; jest cannot load PGlite in-process). Driven by
// fr-016-recovery-revocation.pglite.repo-contract.test.ts. No application environment, no
// network: the provider (GoTrue) is faked only at its HTTP edge (the
// GoTrueCeremonyProvider transport) and by its own session tables
// (auth.sessions / auth.refresh_tokens, GoTrue's shape, ON DELETE CASCADE).
// Everything else is the production code: the recovery ceremony and its
// runtime wiring, the link store, the BFF session store on the real durable
// BFF migration, the bearer cutoff and the pre-scope revocation gate.
require('ts-node/register/transpile-only');
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Logger } = require('@nestjs/common');
const { createWebCeremoniesRuntime } = require('./web-ceremonies.runtime');
const { GoTrueCeremonyProvider } = require('./gotrue-ceremony-provider.helper');
const {
  assertBearerSessionLiveBeforeScope,
} = require('../web-credentials/bearer-pre-scope-revocation.helper');
const {
  recordUserSession,
  ALL_SESSIONS_REVOKED_TOKEN,
} = require('../session-tracking.helper');

const root = resolve(__dirname, '../../../..');
const USER = '10000000-0000-4000-8000-000000000016';
const TENANT = '40000000-0000-4000-8000-000000000016';
const ORIGIN = 'https://portal.example.test';
const IDP = 'https://identity.example.test';
const OLD = 'Old-Horse-Battery-1!';
const NEW = 'New-Horse-Battery-2!';
const env = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
  BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '1800',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '50',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '5',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowSec = () => Math.floor(Date.now() / 1000);

// ---- Prisma-shaped adapter over PGlite (the calls the production code makes) ----
const OPS = { not: '<>', lt: '<', lte: '<=', gt: '>', gte: '>=' };
function whereSql(where, values) {
  const parts = [];
  for (const [key, value] of Object.entries(where || {})) {
    if (key === 'OR') {
      parts.push(
        '(' + value.map((c) => whereSql(c, values)).join(' OR ') + ')',
      );
      continue;
    }
    if (value === null) {
      parts.push(`${key} IS NULL`);
      continue;
    }
    if (typeof value === 'object' && !(value instanceof Date)) {
      for (const [op, operand] of Object.entries(value)) {
        if (op === 'in') {
          values.push(operand);
          parts.push(`${key}::text = ANY($${values.length}::text[])`);
        } else if (OPS[op]) {
          values.push(operand);
          parts.push(`${key} ${OPS[op]} $${values.length}`);
        } else throw new Error('unsupported operator ' + op);
      }
      continue;
    }
    values.push(value);
    parts.push(`${key} = $${values.length}`);
  }
  return parts.length ? parts.join(' AND ') : 'true';
}
function model(conn, table) {
  return {
    async findMany({ where, select, take }) {
      const values = [];
      const cols = select ? Object.keys(select).join(', ') : '*';
      const limit = typeof take === 'number' ? ` LIMIT ${take}` : '';
      return (
        await conn.query(
          `SELECT ${cols} FROM ${table} WHERE ${whereSql(where, values)}${limit}`,
          values,
        )
      ).rows;
    },
    async findUnique({ where }) {
      return (await this.findMany({ where }))[0] ?? null;
    },
    async count({ where }) {
      const values = [];
      return (
        await conn.query(
          `SELECT count(*)::int n FROM ${table} WHERE ${whereSql(where, values)}`,
          values,
        )
      ).rows[0].n;
    },
    async updateMany({ where, data }) {
      const values = [];
      const sets = [];
      for (const [key, value] of Object.entries(data)) {
        if (value && typeof value === 'object' && 'increment' in value) {
          values.push(value.increment);
          sets.push(`${key} = ${key} + $${values.length}`);
        } else {
          values.push(value);
          sets.push(`${key} = $${values.length}`);
        }
      }
      const res = await conn.query(
        `UPDATE ${table} SET ${sets.join(', ')} WHERE ${whereSql(where, values)}`,
        values,
      );
      return { count: res.affectedRows ?? 0 };
    },
    async deleteMany({ where }) {
      const values = [];
      const res = await conn.query(
        `DELETE FROM ${table} WHERE ${whereSql(where, values)}`,
        values,
      );
      return { count: res.affectedRows ?? 0 };
    },
    async create({ data }) {
      const keys = Object.keys(data);
      const values = keys.map((k) => data[k]);
      return (
        await conn.query(
          `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => '$' + (i + 1)).join(', ')}) RETURNING *`,
          values,
        )
      ).rows[0];
    },
  };
}
function wrap(conn) {
  return {
    $queryRaw: async (sql) => (await conn.query(sql.text, sql.values)).rows,
    $executeRaw: async (sql) =>
      (await conn.query(sql.text, sql.values)).affectedRows ?? 0,
    user_sessions: model(conn, 'public.user_sessions'),
    bff_ceremony_links: model(conn, 'public.bff_ceremony_links'),
    trusted_devices: model(conn, 'public.trusted_devices'),
  };
}

async function main() {
  // stdout carries the JSON verdict only; the backend's warn logs go nowhere.
  Logger.overrideLogger(['error']);
  const pg = new PGlite();
  await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, encrypted_password text NOT NULL);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, created_at timestamptz NOT NULL);
    CREATE TABLE auth.refresh_tokens(token text PRIMARY KEY,
      session_id uuid NOT NULL REFERENCES auth.sessions(id) ON DELETE CASCADE);
    CREATE TABLE public.tenants(id uuid PRIMARY KEY);
    CREATE TABLE public.mfa_factor_bindings(id text PRIMARY KEY);
    CREATE TABLE public.user_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL, tenant_id uuid, session_token text NOT NULL, ip_address inet,
      user_agent text, device_info jsonb, started_at timestamptz DEFAULT CURRENT_TIMESTAMP,
      last_active_at timestamptz DEFAULT CURRENT_TIMESTAMP, expires_at timestamptz NOT NULL,
      ended_at timestamptz, is_active boolean DEFAULT true, updated_at timestamptz DEFAULT now(),
      CONSTRAINT user_sessions_user_token_uniq UNIQUE (user_id, session_token));
    CREATE TABLE public.trusted_devices(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, device_fingerprint text NOT NULL,
      device_name text, created_at timestamptz DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (user_id, device_fingerprint));
    CREATE TABLE public.native_session_revocations(session_id uuid PRIMARY KEY);
    CREATE TABLE public.native_session_custody_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid, user_id uuid, session_id uuid, event text, outcome text, actor_class text);
    CREATE TABLE public.native_session_custody_unscoped_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid, session_id uuid, event text, outcome text, actor_class text);`);
  await pg.exec(
    readFileSync(
      resolve(
        root,
        'supabase/migrations/20260906020000_durable_bff_sessions.sql',
      ),
      'utf8',
    ),
  );
  const links = readFileSync(
    resolve(root, 'supabase/migrations/20261110124522_42_web_ceremonies.sql'),
    'utf8',
  );
  await pg.exec(
    links.slice(
      links.indexOf('CREATE TABLE public.bff_ceremony_links'),
      links.indexOf('-- Provider start/callback attempts'),
    ),
  );
  // Keep the actual issuance indexes: omitting them hid the second-link
  // regression. Apply the reviewed replacement before racing sibling completions.
  await pg.exec(
    readFileSync(
      resolve(
        root,
        'supabase/migrations/20261209073000_ceremony_links_live_issue_bound.sql',
      ),
      'utf8',
    ),
  );
  const db = {
    ...wrap(pg),
    $transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))),
  };

  // ---- GoTrue fake: its HTTP edge and its own session tables ----
  const hooks = { onSetPassword: async () => {} };
  let setPasswordCalls = 0;
  const transport = async (url, init) => {
    assert.equal(init.redirect, 'error');
    if (url === `${IDP}/auth/v1/admin/users/${USER}` && init.method === 'PUT') {
      setPasswordCalls += 1;
      await hooks.onSetPassword();
      await pg.query(
        'UPDATE auth.users SET encrypted_password = $1 WHERE id = $2',
        ['h:' + JSON.parse(init.body).password, USER],
      );
      return Response.json({ id: USER });
    }
    throw new Error('unexpected provider request ' + url);
  };
  const tokenFor = (sessionId, authenticatedAt) => ({
    sub: USER,
    role: 'authenticated',
    session_id: sessionId,
    iat: nowSec(),
    exp: nowSec() + 3600,
    amr: [{ method: 'password', timestamp: authenticatedAt }],
  });
  const gotrue = {
    /** Password grant: a new provider session; `ageSeconds` back-dates it. */
    async signIn(password, ageSeconds = 0) {
      const row = (
        await pg.query(
          'SELECT encrypted_password FROM auth.users WHERE id = $1',
          [USER],
        )
      ).rows[0];
      if (row.encrypted_password !== 'h:' + password)
        throw new Error('invalid_grant');
      const id = randomUUID();
      const refresh = randomUUID();
      const at = nowSec() - ageSeconds;
      await pg.query(
        'INSERT INTO auth.sessions VALUES ($1, $2, to_timestamp($3))',
        [id, USER, at],
      );
      await pg.query('INSERT INTO auth.refresh_tokens VALUES ($1, $2)', [
        refresh,
        id,
      ]);
      const payload = tokenFor(id, at);
      payload.iat = at;
      return { payload, refresh };
    },
    /** Refresh grant: a fresh iat, the session's original amr timestamp. */
    async refresh(token) {
      const rows = (
        await pg.query(
          `SELECT s.id, extract(epoch FROM s.created_at)::int AS at FROM auth.refresh_tokens r
        JOIN auth.sessions s ON s.id = r.session_id WHERE r.token = $1`,
          [token],
        )
      ).rows;
      if (rows.length !== 1)
        throw new Error('invalid_grant: refresh token not found');
      return tokenFor(rows[0].id, rows[0].at);
    },
  };
  const provider = new GoTrueCeremonyProvider(
    IDP,
    'fixture-anon-key',
    {},
    {},
    {
      serviceRoleKey: 'fixture-service-role',
      mail: { sendLink: async () => {} },
    },
    transport,
  );
  const runtime = createWebCeremoniesRuntime(env, { policy: {} }, db, provider);
  const signals = [];
  runtime.recovery.deps.signals = { emit: (s) => signals.push(s) };
  const bff = runtime.context.store;
  const logger = new Logger('fr-016-pglite');
  logger.warn = () => {};

  /** SupabaseStrategy.validate order: pre-scope revocation gate, then the session record. */
  async function bearerRequest(payload) {
    await assertBearerSessionLiveBeforeScope(db, payload);
    await recordUserSession(db, logger, {
      userId: USER,
      tenantId: TENANT,
      payload,
      ip: null,
      userAgent: null,
    });
    return 'ALLOWED';
  }
  const refused = async (promise) => {
    try {
      await promise;
      return false;
    } catch {
      return true;
    }
  };
  async function bffSession(password, ageSeconds = 0) {
    const { payload, refresh } = await gotrue.signIn(password, ageSeconds);
    const attempt = await bff.beginLogin(USER, new Date(Date.now() + 60_000));
    const { handle } = await bff.create(
      attempt,
      { userId: USER, scope: 'identity', tenantId: null },
      {
        accessToken: 'fixture-access-' + payload.session_id,
        refreshToken: refresh,
      },
      new Date(Date.now() + 1_800_000),
      new Date(Date.now() + 43_200_000),
    );
    return handle;
  }
  async function recover(intent = randomUUID()) {
    const issued = await runtime.recovery.deps.links.issue(
      USER,
      'PASSWORD_RECOVERY',
      ORIGIN,
      Date.now(),
    );
    const complete = () =>
      runtime.recovery.complete(
        'PASSWORD_RECOVERY',
        issued.token,
        NEW,
        intent,
        ORIGIN,
      );
    return {
      complete,
      outcome: await complete().then(
        () => 'COMPLETED',
        (e) => e,
      ),
    };
  }
  async function cutoffMs() {
    const row = (
      await pg.query(
        'SELECT ended_at FROM public.user_sessions WHERE user_id = $1 AND session_token = $2',
        [USER, ALL_SESSIONS_REVOKED_TOKEN],
      )
    ).rows[0];
    return row ? new Date(row.ended_at).getTime() : null;
  }
  /** Two recorded sessions (BFF and bearer) and one native session never recorded. */
  async function seedSessions() {
    const bearer = await gotrue.signIn(OLD, 600);
    assert.equal(await bearerRequest(bearer.payload), 'ALLOWED');
    const native = await gotrue.signIn(OLD, 600);
    const handle = await bffSession(OLD, 600);
    await bff.load(handle);
    const recorded = (
      await pg.query(
        'SELECT session_token FROM public.user_sessions WHERE user_id = $1',
        [USER],
      )
    ).rows;
    assert.deepEqual(
      recorded.map((r) => r.session_token),
      [bearer.payload.session_id],
    );
    return { bearer, native, handle };
  }

  async function reset() {
    hooks.onSetPassword = async () => {};
    setPasswordCalls = 0;
    signals.length = 0;
    await pg.exec(`DROP TRIGGER IF EXISTS fail_provider ON auth.sessions;
      DROP TRIGGER IF EXISTS fail_fence ON public.user_sessions;
      TRUNCATE public.user_sessions, public.bff_ceremony_links, public.bff_session_principals CASCADE;
      DELETE FROM auth.sessions; DELETE FROM auth.users;`);
    await pg.query('INSERT INTO auth.users VALUES ($1, $2)', [
      USER,
      'h:' + OLD,
    ]);
    await pg.query(
      "INSERT INTO public.trusted_devices(user_id, device_fingerprint) VALUES ($1, 'fp-phone')",
      [USER],
    );
  }
  const trustedDevices = async () =>
    (
      await pg.query(
        'SELECT count(*)::int n FROM public.trusted_devices WHERE user_id = $1',
        [USER],
      )
    ).rows[0].n;
  const results = {};
  async function test(name, fn) {
    await reset();
    try {
      await fn();
      results[name] = 'pass';
    } catch (error) {
      results[name] = 'fail: ' + (error && error.message);
    }
  }

  await test('every pre-recovery session is refused on its next protected request and a native refresh is refused', async () => {
    const s = await seedSessions();
    const { outcome } = await recover();
    assert.equal(outcome, 'COMPLETED');
    assert.equal(
      await refused(bearerRequest(s.bearer.payload)),
      true,
      'recorded bearer session refused',
    );
    assert.equal(
      await refused(bearerRequest(s.native.payload)),
      true,
      'unrecorded native access token refused',
    );
    assert.equal(
      await refused(bff.load(s.handle)),
      true,
      'BFF session refused',
    );
    assert.equal(
      await refused(gotrue.refresh(s.native.refresh)),
      true,
      'native refresh refused at the provider',
    );
    assert.equal(
      (await pg.query('SELECT count(*)::int n FROM auth.sessions')).rows[0].n,
      0,
    );
    assert.equal(
      await refused(gotrue.signIn(OLD)),
      true,
      'old password refused',
    );
    assert.equal(
      await trustedDevices(),
      0,
      'no device keeps skipping the second factor',
    );
  });

  await test('a provider revoke that fails still leaves the fence holding', async () => {
    const s = await seedSessions();
    await pg.exec(`CREATE OR REPLACE FUNCTION fail_provider() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'fixture provider outage'; END $$;
      CREATE TRIGGER fail_provider BEFORE DELETE ON auth.sessions FOR EACH ROW EXECUTE FUNCTION fail_provider();`);
    const { outcome } = await recover();
    assert.equal(outcome, 'COMPLETED');
    assert.equal(
      signals.some((x) => x.reason === 'PROVIDER_REVOCATION_FAILED'),
      true,
      'pending signal',
    );
    await sleep(1100); // the refresh lands in a later second than the cutoff
    const refreshed = await gotrue.refresh(s.native.refresh);
    assert.ok(
      refreshed.iat * 1000 > (await cutoffMs()),
      'the refreshed iat is after the cutoff',
    );
    assert.equal(
      await refused(bearerRequest(refreshed)),
      true,
      'refreshed token of the older session refused',
    );
    assert.equal(await refused(bearerRequest(s.native.payload)), true);
    assert.equal(await refused(bff.load(s.handle)), true);
  });

  await test('a refresh in flight during recovery ends refused', async () => {
    const s = await seedSessions();
    const claim = await bff.claimRefresh(
      s.handle,
      new Date(Date.now() + 30_000),
    );
    let minted = null;
    hooks.onSetPassword = async () => {
      minted = await gotrue.refresh(s.native.refresh);
    };
    const { outcome } = await recover();
    assert.equal(outcome, 'COMPLETED');
    assert.ok(minted, 'the native refresh was minted mid-recovery');
    assert.equal(
      await refused(bearerRequest(minted)),
      true,
      'mid-recovery native token refused',
    );
    assert.equal(
      await refused(
        bff.finishRefresh(
          claim,
          { accessToken: 'a', refreshToken: 'b' },
          new Date(Date.now() + 1_800_000),
        ),
      ),
      true,
      'in-flight BFF refresh refused',
    );
  });

  await test('the new session after recovery works', async () => {
    await seedSessions();
    const { outcome } = await recover();
    assert.equal(outcome, 'COMPLETED');
    await sleep(1100); // a sign-in after the cutoff second
    const fresh = await gotrue.signIn(NEW);
    assert.equal(await bearerRequest(fresh.payload), 'ALLOWED');
    assert.equal(
      await bearerRequest(await gotrue.refresh(fresh.refresh)),
      'ALLOWED',
    );
    const handle = await bffSession(NEW);
    await bff.load(handle);
  });

  await test('a revocation failure before the password change leaves the old password unchanged', async () => {
    const s = await seedSessions();
    await pg.exec(`CREATE OR REPLACE FUNCTION fail_fence() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'fixture storage outage'; END $$;
      CREATE TRIGGER fail_fence BEFORE INSERT OR UPDATE ON public.user_sessions
        FOR EACH ROW EXECUTE FUNCTION fail_fence();`);
    const intent = randomUUID();
    const first = await recover(intent);
    assert.equal(first.outcome.status, 503, 'the fence failure is an outage');
    assert.equal(setPasswordCalls, 0, 'the provider password write never ran');
    const row = (
      await pg.query(
        'SELECT encrypted_password FROM auth.users WHERE id = $1',
        [USER],
      )
    ).rows[0];
    assert.equal(row.encrypted_password, 'h:' + OLD, 'old password unchanged');
    assert.equal(
      await cutoffMs(),
      null,
      'the failed fence rolled back as one transaction',
    );
    assert.equal(
      await trustedDevices(),
      1,
      'the trusted device is cleared only with the fence',
    );
    await pg.exec('DROP TRIGGER fail_fence ON public.user_sessions');
    // Not a lock-out: the same intent retries to completion.
    await first.complete();
    assert.equal(setPasswordCalls, 1);
    assert.equal(await refused(bearerRequest(s.bearer.payload)), true);
    assert.equal(await refused(bff.load(s.handle)), true);
  });

  await test('a password change failure after the fence leaves no session and the user retries', async () => {
    const s = await seedSessions();
    hooks.onSetPassword = async () => {
      throw new Error('fixture provider outage');
    };
    const intent = randomUUID();
    const first = await recover(intent);
    assert.equal(first.outcome.status, 503);
    assert.equal(
      await refused(bearerRequest(s.bearer.payload)),
      true,
      'the fence committed first',
    );
    assert.equal(await refused(bff.load(s.handle)), true);
    assert.equal(
      (await gotrue.signIn(OLD)).payload.sub,
      USER,
      'the old password still signs in',
    );
    hooks.onSetPassword = async () => {};
    await first.complete();
    assert.equal((await gotrue.signIn(NEW)).payload.sub, USER);
  });

  await test('a session signed in with the old password during the change ends too', async () => {
    await seedSessions();
    let raced = null;
    hooks.onSetPassword = async () => {
      await sleep(1100);
      raced = await gotrue.signIn(OLD);
    };
    const { outcome } = await recover();
    assert.equal(outcome, 'COMPLETED');
    assert.ok(
      raced,
      'the old password signed in between the fence and the change',
    );
    assert.equal(
      await refused(bearerRequest(raced.payload)),
      true,
      'its token is refused',
    );
  });

  await test('the session the recovered user opens survives a replay of the completed recovery', async () => {
    await seedSessions();
    const first = await recover();
    assert.equal(first.outcome, 'COMPLETED');
    await sleep(1100);
    const fresh = await gotrue.signIn(NEW);
    assert.equal(await bearerRequest(fresh.payload), 'ALLOWED');
    const handle = await bffSession(NEW);
    // The completion response was lost: the same intent replays.
    await first.complete();
    assert.equal(
      await bearerRequest(fresh.payload),
      'ALLOWED',
      'new bearer session survives',
    );
    assert.equal(
      await bearerRequest(await gotrue.refresh(fresh.refresh)),
      'ALLOWED',
      'its refresh survives',
    );
    await bff.load(handle);
    assert.equal(setPasswordCalls, 1, 'the replay wrote nothing');
  });

  await test('recovery clears every trusted device of the identity', async () => {
    await pg.query(
      "INSERT INTO public.trusted_devices(user_id, device_fingerprint) VALUES ($1, 'fp-laptop')",
      [USER],
    );
    assert.equal(await trustedDevices(), 2);
    const { outcome } = await recover();
    assert.equal(outcome, 'COMPLETED');
    assert.equal(await trustedDevices(), 0);
  });

  await test('INV-SEC-165 concurrent sibling completions call setPassword exactly once', async () => {
    const firstLink = await runtime.recovery.deps.links.issue(
      USER,
      'PASSWORD_RECOVERY',
      ORIGIN,
      Date.now(),
    );
    const secondLink = await runtime.recovery.deps.links.issue(
      USER,
      'PASSWORD_RECOVERY',
      ORIGIN,
      Date.now(),
    );
    let entered;
    const atProvider = new Promise((resolve) => {
      entered = resolve;
    });
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    hooks.onSetPassword = async () => {
      entered();
      if (setPasswordCalls === 1) await held;
    };
    const first = runtime.recovery
      .complete('PASSWORD_RECOVERY', firstLink.token, NEW, randomUUID(), ORIGIN)
      .then(
        () => 'COMPLETED',
        (error) => error,
      );
    await atProvider;
    const second = await runtime.recovery
      .complete(
        'PASSWORD_RECOVERY',
        secondLink.token,
        OLD,
        randomUUID(),
        ORIGIN,
      )
      .then(
        () => 'COMPLETED',
        (error) => error,
      );
    release();
    const firstOutcome = await first;
    assert.equal(
      setPasswordCalls,
      1,
      'the sibling must be refused BEFORE provider.setPassword',
    );
    assert.equal(firstOutcome, 'COMPLETED', 'the reserved completion succeeds');
    assert.equal(second.status, 400, 'the competing completion is refused');
    assert.equal(
      (
        await pg.query(
          'SELECT encrypted_password FROM auth.users WHERE id = $1',
          [USER],
        )
      ).rows[0].encrypted_password,
      'h:' + NEW,
    );
    assert.equal(
      (
        await pg.query(
          'SELECT invalidated_at IS NOT NULL AS dead FROM public.bff_ceremony_links WHERE id = $1',
          [secondLink.linkId],
        )
      ).rows[0].dead,
      true,
    );
    await assert.rejects(
      runtime.recovery.complete(
        'PASSWORD_RECOVERY',
        secondLink.token,
        OLD,
        randomUUID(),
        ORIGIN,
      ),
    );
    assert.equal(
      setPasswordCalls,
      1,
      'a completed recovery permanently retires its sibling',
    );
  });

  await test('INV-SEC-165 sibling lease expiry and consumed-sibling gap are enforced in PostgreSQL', async () => {
    const store = runtime.recovery.deps.links;
    const now = Date.now();
    for (const ceremony of ['PASSWORD_RECOVERY', 'ACCOUNT_SETUP']) {
      const first = await store.issue(USER, ceremony, ORIGIN, now);
      const second = await store.issue(USER, ceremony, ORIGIN, now);
      const claim = (token, _intent, at) =>
        store.claim(ceremony, token, ORIGIN, randomUUID(), at);
      assert.equal((await claim(first.token, 'first', now)).outcome, 'CLAIMED');
      assert.equal(
        (await claim(second.token, 'second', now + 29_999)).reason,
        'CONCURRENT_CLAIM',
      );
      assert.equal(
        (await claim(second.token, 'second', now + 30_000)).outcome,
        'CLAIMED',
      );
      // Emulate completion committed before retireSiblings (or its write failing).
      await pg.query(
        'UPDATE public.bff_ceremony_links SET consumed_at = $1, completed_intent_id = claim_intent_id, claim_lease_until = NULL WHERE id = $2',
        [new Date(now + 30_001), second.linkId],
      );
      assert.equal(
        (await claim(first.token, 'later', now + 31_000)).reason,
        'CONCURRENT_CLAIM',
      );
      assert.equal(
        (await claim(first.token, 'much-later', now + 60_000)).reason,
        'CONCURRENT_CLAIM',
      );
      const row = (
        await pg.query(
          'SELECT claim_attempts FROM public.bff_ceremony_links WHERE id = $1',
          [first.linkId],
        )
      ).rows[0];
      assert.equal(
        row.claim_attempts,
        1,
        'refused sibling claims spend no attempt',
      );
    }
  });

  await pg.close();
  process.stdout.write(JSON.stringify(results));
}

main().catch((error) => {
  process.stderr.write(String(error && error.stack));
  process.exit(1);
});
