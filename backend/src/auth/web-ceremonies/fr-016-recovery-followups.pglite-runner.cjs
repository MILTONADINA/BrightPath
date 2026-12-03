// Follow-ups of the recovery revocation verification
// (docs/evidence/recovery-revocation-20261128.md, "Follow-ups"), on a real
// PostgreSQL engine (PGlite in a child process; jest cannot load it). Driven
// by fr-016-recovery-followups.pglite.repo-contract.test.ts. GoTrue is faked only at its
// HTTP edge, by its own session tables (cascade as introspected in
// backend/prisma/migrations/0_baseline) and by its clock. Everything else is
// production code on the real migrations.
process.env.NODE_ENV = 'test'; // the job gate admits every catalogued queue outside a release runtime
require('ts-node/register/transpile-only');
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Logger } = require('@nestjs/common');
const { assertBearerSessionLiveBeforeScope } = require('../web-credentials/bearer-pre-scope-revocation.helper');
const { recordUserSession, revokeAllUserSessions, ALL_SESSIONS_REVOKED_TOKEN } = require('../session-tracking.helper');
const { createWebCeremoniesRuntime } = require('./web-ceremonies.runtime');
const { GoTrueCeremonyProvider } = require('./gotrue-ceremony-provider.helper');
const { JobDrainService } = require('../../queues/job-drain.service');
const { JobReaperService } = require('../../queues/job-reaper.service');
const { QueuedIntentAuthorityGate } = require('../../queues/queued-intent-authority.helper');
const { changePasswordBehindFence } = require('../../security/factor-removal-revocation.helper');

const root = resolve(__dirname, '../../../..');
const USER = '10000000-0000-4000-8000-000000000128';
const TENANT_A = '40000000-0000-4000-8000-00000000002a';
const ORIGIN = 'https://portal.example.test';
const IDP = 'https://identity.example.test';
const OLD = 'Old-Horse-Battery-1!';
const NEW = 'New-Horse-Battery-2!';
const env = {
  BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true', BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'v1', BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: Buffer.alloc(32, 3).toString('base64url'),
  BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 4).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '1800', BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  BFF_RECOVERY_LINK_SECONDS: '1800', BFF_INVITATION_EXPIRY_SECONDS: '259200', BFF_SETUP_LINK_SECONDS: '259200',
  BFF_CEREMONY_ISSUE_LIMIT: '50', BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600', BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '5', BFF_VERIFICATION_WINDOW_SECONDS: '900',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nowSec = () => Math.floor(Date.now() / 1000);

// ---- Prisma-shaped adapter over PGlite (the calls the production code makes) ----
const OPS = { not: '<>', lt: '<', lte: '<=', gt: '>', gte: '>=' };
function whereSql(where, values) {
  const parts = [];
  for (const [key, value] of Object.entries(where || {})) {
    if (key === 'OR') { parts.push('(' + value.map((c) => whereSql(c, values)).join(' OR ') + ')'); continue; }
    if (value === null) { parts.push(`${key} IS NULL`); continue; }
    if (typeof value === 'object' && !(value instanceof Date)) {
      for (const [op, operand] of Object.entries(value)) {
        if (op === 'in') { values.push(operand); parts.push(`${key}::text = ANY($${values.length}::text[])`); }
        else if (op === 'notIn') { values.push(operand); parts.push(`NOT (${key}::text = ANY($${values.length}::text[]))`); }
        else if (op === 'startsWith') { values.push(operand + '%'); parts.push(`${key} LIKE $${values.length}`); }
        else if (OPS[op]) { values.push(operand); parts.push(`${key} ${OPS[op]} $${values.length}`); }
        else throw new Error('unsupported operator ' + op);
      }
      continue;
    }
    values.push(value); parts.push(`${key} = $${values.length}`);
  }
  return parts.length ? parts.join(' AND ') : 'true';
}
function model(conn, table) {
  return {
    async findMany({ where, select, take }) {
      const values = []; const cols = select ? Object.keys(select).join(', ') : '*';
      const limit = typeof take === 'number' ? ` LIMIT ${take}` : '';
      return (await conn.query(`SELECT ${cols} FROM ${table} WHERE ${whereSql(where, values)}${limit}`, values)).rows;
    },
    async findFirst(args) { return (await this.findMany({ ...args, take: 1 }))[0] ?? null; },
    async findUnique({ where }) { return (await this.findMany({ where }))[0] ?? null; },
    async update({ where, data }) {
      const done = await this.updateMany({ where, data });
      if (done.count !== 1) throw new Error('record to update not found');
      return (await this.findMany({ where }))[0];
    },
    async count({ where }) {
      const values = [];
      return (await conn.query(`SELECT count(*)::int n FROM ${table} WHERE ${whereSql(where, values)}`, values)).rows[0].n;
    },
    async updateMany({ where, data }) {
      const values = []; const sets = [];
      for (const [key, value] of Object.entries(data)) {
        if (value && typeof value === 'object' && 'increment' in value) { values.push(value.increment); sets.push(`${key} = ${key} + $${values.length}`); }
        else { values.push(value && typeof value === 'object' && !(value instanceof Date) ? JSON.stringify(value) : value); sets.push(`${key} = $${values.length}`); }
      }
      const res = await conn.query(`UPDATE ${table} SET ${sets.join(', ')} WHERE ${whereSql(where, values)}`, values);
      return { count: res.affectedRows ?? 0 };
    },
    async deleteMany({ where }) {
      const values = [];
      const res = await conn.query(`DELETE FROM ${table} WHERE ${whereSql(where, values)}`, values);
      return { count: res.affectedRows ?? 0 };
    },
    async create({ data }) {
      const keys = Object.keys(data);
      const values = keys.map((k) => (data[k] && typeof data[k] === 'object' && !(data[k] instanceof Date) ? JSON.stringify(data[k]) : data[k]));
      return (await conn.query(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => '$' + (i + 1)).join(', ')}) RETURNING *`, values)).rows[0];
    },
  };
}
/** Prisma.sql objects and tagged-template calls. */
function raw(first, rest) {
  if (Array.isArray(first)) {
    return { text: first.reduce((acc, part, i) => acc + '$' + i + part), values: rest };
  }
  return { text: first.text, values: first.values };
}
function wrap(conn) {
  return {
    $queryRaw: async (first, ...rest) => { const q = raw(first, rest); return (await conn.query(q.text, q.values)).rows; },
    $executeRaw: async (first, ...rest) => { const q = raw(first, rest); return (await conn.query(q.text, q.values)).affectedRows ?? 0; },
    user_sessions: model(conn, 'public.user_sessions'),
    bff_ceremony_links: model(conn, 'public.bff_ceremony_links'),
    trusted_devices: model(conn, 'public.trusted_devices'),
    session_elevations: model(conn, 'public.session_elevations'),
    profiles: model(conn, 'public.profiles'),
    job_queue: model(conn, 'public.job_queue'),
    job_schedule_policies: model(conn, 'public.job_schedule_policies'),
    job_gate_decisions: model(conn, 'public.job_gate_decisions'),
  };
}

async function main() {
  const pg = new PGlite();
  await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, encrypted_password text NOT NULL);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, created_at timestamptz NOT NULL);
    CREATE TABLE auth.refresh_tokens(token text PRIMARY KEY,
      session_id uuid REFERENCES auth.sessions(id) ON DELETE CASCADE);
    CREATE TABLE public.tenants(id uuid PRIMARY KEY);
    INSERT INTO public.tenants VALUES ('${TENANT_A}');
    CREATE TABLE public.profiles(id uuid, tenant_id uuid, organization_id uuid);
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
    CREATE TABLE public.session_elevations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid, user_id uuid NOT NULL, revoked_at timestamptz);
    CREATE TABLE public.native_session_revocations(session_id uuid PRIMARY KEY);
    CREATE TABLE public.native_session_custody_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid, user_id uuid, session_id uuid, event text, outcome text, actor_class text);
    CREATE TABLE public.native_session_custody_unscoped_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid, session_id uuid, event text, outcome text, actor_class text);`);
  const migration = (name) => readFileSync(resolve(root, 'supabase/migrations', name), 'utf8');
  await pg.exec(migration('20260906020000_durable_bff_sessions.sql'));
  const links = migration('20261110124522_42_web_ceremonies.sql');
  await pg.exec(links.slice(links.indexOf('CREATE TABLE public.bff_ceremony_links'), links.indexOf('CREATE INDEX bff_ceremony_links_issue_window')));
  // The outbox on its real migrations, then this change's queue catalogue.
  for (const name of ['20260529000000_job_queue.sql', '20261110124412_95_job_leases_and_schedules.sql',
    '20261118151000_scale_job_queue_dead_letter.sql', '20261129120200_job_queue_provider_session_revoke.sql']) {
    await pg.exec(migration(name));
  }
  const db = { ...wrap(pg), $transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))) };

  // ---- Captured logs: the drain's terminal report must carry no identifier ----
  const logs = [];
  const capture = (level) => (...args) => logs.push(level + ' ' + args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  Logger.overrideLogger({ log: capture('log'), error: capture('error'), warn: capture('warn'), debug: () => {}, verbose: () => {} });
  const logger = new Logger('fr-016-followups');
  const sentryEvents = [];
  const sentry = { captureException: (error, context) => sentryEvents.push(JSON.stringify([String(error && error.message), context])) };

  // ---- GoTrue fake: its HTTP edge, its own session tables and its clock ----
  let setPasswordCalls = 0;
  const transport = async (url, init) => {
    assert.equal(init.redirect, 'error');
    if (url === `${IDP}/auth/v1/admin/users/${USER}` && init.method === 'PUT') {
      setPasswordCalls += 1;
      await pg.query('UPDATE auth.users SET encrypted_password = $1 WHERE id = $2', ['h:' + JSON.parse(init.body).password, USER]);
      return Response.json({ id: USER });
    }
    throw new Error('unexpected provider request ' + url);
  };
  const gotrue = {
    async signIn(password, ageSeconds = 0) {
      const row = (await pg.query('SELECT encrypted_password FROM auth.users WHERE id = $1', [USER])).rows[0];
      if (row.encrypted_password !== 'h:' + password) throw new Error('invalid_grant');
      const id = randomUUID(); const refresh = randomUUID(); const at = nowSec() - ageSeconds;
      await pg.query('INSERT INTO auth.sessions VALUES ($1, $2, to_timestamp($3))', [id, USER, at]);
      await pg.query('INSERT INTO auth.refresh_tokens VALUES ($1, $2)', [refresh, id]);
      return { payload: tokenAt(at, id), refresh };
    },
    async refresh(token) {
      const rows = (await pg.query(`SELECT s.id, extract(epoch FROM s.created_at)::int AS at FROM auth.refresh_tokens r
        JOIN auth.sessions s ON s.id = r.session_id WHERE r.token = $1`, [token])).rows;
      if (rows.length !== 1) throw new Error('invalid_grant: refresh token not found');
      return { ...tokenAt(rows[0].at, rows[0].id), iat: nowSec() };
    },
  };
  const provider = new GoTrueCeremonyProvider(IDP, 'fixture-anon-key', {}, {},
    { serviceRoleKey: 'fixture-service-role', mail: { sendLink: async () => {} } }, transport);
  const runtime = createWebCeremoniesRuntime(env, { policy: {} }, db, provider);
  const signals = [];
  runtime.recovery.deps.signals = { emit: (s) => signals.push(s) };
  async function issue() {
    return (await runtime.recovery.deps.links.issue(USER, 'PASSWORD_RECOVERY', ORIGIN, Date.now())).token;
  }
  const complete = (token, password, intent) =>
    runtime.recovery.complete('PASSWORD_RECOVERY', token, password, intent, ORIGIN).then(() => 'COMPLETED', (e) => e);
  const unused = { process: async () => { throw new Error('unexpected processor'); } };
  const drain = new JobDrainService(db, new JobReaperService(db, sentry), unused, unused, unused, unused, sentry,
    new QueuedIntentAuthorityGate(db, null));
  const owedJobs = async () => (await pg.query(
    `SELECT status, attempts, last_error, dead_letter_reason, tenant_id, payload FROM public.job_queue
      WHERE queue = 'provider-session-revoke' ORDER BY created_at, id`)).rows;
  const providerSessions = async () => (await pg.query('SELECT id FROM auth.sessions WHERE user_id = $1', [USER])).rows.map((r) => r.id);
  async function providerOutage(on) {
    if (on) {
      await pg.exec(`CREATE OR REPLACE FUNCTION fail_provider() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'fixture provider outage'; END $$;
        CREATE TRIGGER fail_provider BEFORE DELETE ON auth.sessions FOR EACH ROW EXECUTE FUNCTION fail_provider();`);
    } else await pg.exec('DROP TRIGGER IF EXISTS fail_provider ON auth.sessions');
  }
  /** Time passes: the drain's backoff is over. */
  const dueNow = () => pg.exec(`UPDATE public.job_queue SET run_after = now() - interval '1 second' WHERE status = 'pending'`);
  /** A provider token whose authentication time is `stampSeconds` on the provider clock. */
  const tokenAt = (stampSeconds, sessionId = randomUUID()) => ({
    sub: USER, role: 'authenticated', session_id: sessionId, iat: stampSeconds, exp: stampSeconds + 3600,
    amr: [{ method: 'password', timestamp: stampSeconds }],
  });
  async function bearerRequest(payload) {
    await assertBearerSessionLiveBeforeScope(db, payload);
    await recordUserSession(db, logger, { userId: USER, tenantId: TENANT_A, payload, ip: null, userAgent: null });
    return 'ALLOWED';
  }
  const refused = async (promise) => { try { await promise; return false; } catch { return true; } };

  async function reset() {
    await providerOutage(false);
    logs.length = 0; sentryEvents.length = 0; signals.length = 0; setPasswordCalls = 0;
    await pg.exec(`TRUNCATE public.user_sessions, public.bff_session_principals, public.bff_ceremony_links,
      public.job_queue, public.job_gate_decisions CASCADE;
      DELETE FROM auth.sessions; DELETE FROM auth.users; DELETE FROM public.profiles;`);
    await pg.query('INSERT INTO auth.users VALUES ($1, $2)', [USER, 'h:' + OLD]);
    await pg.query('INSERT INTO public.profiles VALUES ($1, $2, NULL)', [USER, TENANT_A]);
  }
  const results = {};
  async function test(name, fn) {
    await reset();
    try { await fn(); results[name] = 'pass'; } catch (error) { results[name] = 'fail: ' + (error && error.message); }
  }

  // ---- R1: the cutoff boundary under provider clock skew (tolerance 0 configured) ----
  // The cutoff instant C is a whole second of the backend clock. A session's
  // provider stamp is the backend instant of its sign-in plus the skew.
  const C = Math.floor(Date.now() / 1000) * 1000 - 60_000;
  const cutAt = () => db.$transaction((tx) => revokeAllUserSessions(tx, USER, { now: new Date(C), transactionClient: true }));
  for (const skew of [3, -3]) {
    const direction = skew > 0 ? 'ahead' : 'behind';
    await test(`R1 provider ${direction} by 3 s: a session stamped exactly at the cutoff is refused`, async () => {
      // Ahead: an old-password sign-in 3 s BEFORE the fence; behind: a sign-in 3 s AFTER it.
      const signedInAtBackendMs = C - skew * 1000;
      const token = tokenAt((signedInAtBackendMs + skew * 1000) / 1000);
      await cutAt();
      assert.equal(await refused(bearerRequest(token)), true, 'stamp == cutoff + tolerance is refused');
    });
    await test(`R1 provider ${direction} by 3 s: a session stamped one second after the cutoff is admitted`, async () => {
      const signedInAtBackendMs = C - skew * 1000 + 1000;
      const token = tokenAt((signedInAtBackendMs + skew * 1000) / 1000);
      await cutAt();
      assert.equal(await bearerRequest(token), 'ALLOWED', 'stamp == cutoff + tolerance + 1 s is admitted');
    });
  }
  await test('R1 a session refused inside the tolerance signs in again and is admitted', async () => {
    await cutAt();
    assert.equal(await refused(bearerRequest(tokenAt(C / 1000))), true, 'refused once');
    assert.equal(await bearerRequest(tokenAt(C / 1000 + 1)), 'ALLOWED', 'the next sign-in is admitted');
  });

  // ---- F2: a failed or lost provider revoke is reconciled (FR-015) ----
  await test('F2 a failed provider revoke is owed by the fence and the drain retries it once the provider recovers', async () => {
    const old = await gotrue.signIn(OLD, 600);
    await providerOutage(true);
    assert.equal(await complete(await issue(), NEW, randomUUID()), 'COMPLETED', 'a provider fault never blocks the recovery');
    const owed = await owedJobs();
    assert.equal(owed.length, 2, 'each fence records the owed revoke');
    assert.ok(owed.every((j) => j.status === 'pending' && j.tenant_id === null), 'pending global system jobs');
    assert.ok(signals.some((s) => s.signal === 'ceremony provider revocation pending'), 'the failure is signalled');
    assert.deepEqual(await providerSessions(), [old.payload.session_id], 'the provider session survived the outage');
    assert.equal(await refused(bearerRequest(await gotrue.refresh(old.refresh))), true, 'the cutoff refuses it meanwhile');
    await providerOutage(false);
    const run = await drain.drain(10);
    assert.equal(run.processed, 2, 'the drain ran both owed revokes');
    assert.deepEqual(await providerSessions(), [], 'the provider session is ended');
    assert.equal(await refused(gotrue.refresh(old.refresh)), true, 'its refresh is dead at the provider');
    assert.ok((await owedJobs()).every((j) => j.status === 'completed'));
  });

  await test('F2 the drain dead-letters an owed revoke after its bounded attempts and logs no identifier', async () => {
    const old = await gotrue.signIn(OLD, 600);
    await providerOutage(true);
    assert.equal(await complete(await issue(), NEW, randomUUID()), 'COMPLETED');
    for (let attempt = 1; attempt <= 5; attempt += 1) { await dueNow(); await drain.drain(10); }
    const owed = await owedJobs();
    assert.equal(owed.length, 2);
    for (const job of owed) {
      assert.equal(job.status, 'failed', 'terminal');
      assert.equal(job.attempts, 3, 'bounded by the operation policy');
      assert.equal(job.dead_letter_reason, 'MAX_ATTEMPTS_EXHAUSTED', 'an explicit dead letter');
      assert.equal(job.last_error, 'PROVIDER_SESSION_REVOKE_FAILED', 'error class only');
    }
    const terminal = logs.filter((l) => l.includes('Job permanently failed: queue=provider-session-revoke'));
    assert.equal(terminal.length, 2, 'visible to operations');
    const leaked = [...logs, ...sentryEvents].filter((l) => l.includes(USER) || l.includes(old.payload.session_id) || l.includes(old.refresh));
    assert.deepEqual(leaked, [], 'no identity, session or token in any log or report');
    assert.equal(sentryEvents.length, 2, 'reported once per dead letter');
    assert.equal(await refused(bearerRequest(old.payload)), true, 'the cutoff still refuses the old session');
  });

  await test('F2 a replay of the completed recovery retries the owed revoke and ends no session opened after it', async () => {
    const old = await gotrue.signIn(OLD, 600);
    await providerOutage(true);
    const token = await issue();
    const intent = randomUUID();
    assert.equal(await complete(token, NEW, intent), 'COMPLETED');
    await providerOutage(false);
    await sleep(1100);
    const fresh = await gotrue.signIn(NEW);
    assert.equal(await bearerRequest(fresh.payload), 'ALLOWED');
    // The outage is over and the lost response is replayed.
    assert.equal(await complete(token, NEW, intent), 'COMPLETED');
    assert.deepEqual(await providerSessions(), [fresh.payload.session_id], 'the old provider session ended, the new one kept');
    assert.equal(await refused(gotrue.refresh(old.refresh)), true, 'the old refresh is dead');
    assert.equal(await bearerRequest(fresh.payload), 'ALLOWED', 'the new session survives');
    assert.equal(await bearerRequest(await gotrue.refresh(fresh.refresh)), 'ALLOWED', 'and refreshes');
    assert.equal(setPasswordCalls, 1, 'the replay writes no password');
    assert.ok((await owedJobs()).every((j) => j.status === 'completed'), 'the owed revokes are settled');
  });

  await test('F2 the drain retry is bounded by the fence: a session opened after the recovery survives it', async () => {
    await gotrue.signIn(OLD, 600);
    await providerOutage(true);
    assert.equal(await complete(await issue(), NEW, randomUUID()), 'COMPLETED');
    await providerOutage(false);
    await sleep(1100);
    const fresh = await gotrue.signIn(NEW);
    await drain.drain(10);
    assert.deepEqual(await providerSessions(), [fresh.payload.session_id]);
    assert.equal(await bearerRequest(await gotrue.refresh(fresh.refresh)), 'ALLOWED');
  });

  await test('F2 a successful provider revoke settles the owed record at once', async () => {
    const old = await gotrue.signIn(OLD, 600);
    assert.equal(await complete(await issue(), NEW, randomUUID()), 'COMPLETED');
    assert.deepEqual(await providerSessions(), []);
    assert.equal(await refused(gotrue.refresh(old.refresh)), true);
    const owed = await owedJobs();
    assert.equal(owed.length, 2);
    assert.ok(owed.every((j) => j.status === 'completed'), 'nothing is left for the drain');
  });

  await test('F2 without the queue migration the fence still commits and the cutoff holds', async () => {
    const old = await gotrue.signIn(OLD, 600);
    await pg.exec(`ALTER TABLE public.job_queue DROP CONSTRAINT job_queue_queue_check;
      ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_queue_check CHECK (queue IN ('email', 'report', 'sms', 'import'));`);
    try {
      await providerOutage(true);
      assert.equal(await complete(await issue(), NEW, randomUUID()), 'COMPLETED');
      assert.equal((await owedJobs()).length, 0, 'nothing recorded');
      assert.ok(logs.some((l) => l.includes('provider revoke owed not recorded')), 'signalled');
      const cut = (await pg.query('SELECT 1 FROM public.user_sessions WHERE user_id = $1 AND session_token = $2', [USER, ALL_SESSIONS_REVOKED_TOKEN])).rows;
      assert.equal(cut.length, 1, 'the cutoff committed');
      assert.equal(await refused(bearerRequest(old.payload)), true);
    } finally {
      await providerOutage(false);
      await pg.exec(migration('20261129120200_job_queue_provider_session_revoke.sql'));
    }
  });

  // Independent verification (docs/evidence/recovery-revocation-followups-verification-20261128.md):
  // the owed revoke is a global job, so its delete must stay scoped to its own identity.
  await test('F2 the drain and a replay end only the recovered identity\'s provider sessions', async () => {
    const OTHER = '20000000-0000-4000-8000-000000000999';
    await pg.query('INSERT INTO auth.users VALUES ($1, $2)', [OTHER, 'h:other']);
    const otherSession = randomUUID();
    await pg.query(`INSERT INTO auth.sessions VALUES ($1, $2, now() - interval '10 minutes')`, [otherSession, OTHER]);
    await gotrue.signIn(OLD, 600);
    await providerOutage(true);
    const token = await issue();
    const intent = randomUUID();
    assert.equal(await complete(token, NEW, intent), 'COMPLETED');
    await providerOutage(false);
    const others = async () => (await pg.query('SELECT id FROM auth.sessions WHERE user_id = $1', [OTHER])).rows.map((r) => r.id);
    // The first owed job goes to the drain, the second is held back for the replay.
    const ids = (await pg.query(`SELECT id FROM public.job_queue WHERE queue = 'provider-session-revoke' ORDER BY created_at, id`)).rows.map((r) => r.id);
    assert.equal(ids.length, 2);
    await pg.query(`UPDATE public.job_queue SET status = 'cancelled' WHERE id = $1`, [ids[1]]);
    assert.equal((await drain.drain(10)).processed, 1, 'the drain ran one owed revoke');
    assert.deepEqual(await providerSessions(), [], 'the recovered identity has no provider session left');
    assert.deepEqual(await others(), [otherSession], 'the drain spares another identity');
    await pg.query(`UPDATE public.job_queue SET status = 'pending' WHERE id = $1`, [ids[1]]);
    assert.equal(await complete(token, NEW, intent), 'COMPLETED');
    assert.ok((await owedJobs()).every((j) => j.status === 'completed'), 'the replay settled the other');
    assert.deepEqual(await others(), [otherSession], 'the replay spares another identity');
  });

  // ---- Password change by the signed-in user keeps the caller's own session ----
  const bff = runtime.context.store;
  async function bffSession(password, ageSeconds = 600) {
    const { payload, refresh } = await gotrue.signIn(password, ageSeconds);
    const attempt = await bff.beginLogin(USER, new Date(Date.now() + 60_000));
    const { handle } = await bff.create(attempt, { userId: USER, scope: 'tenant', tenantId: TENANT_A },
      { accessToken: 'fixture-access-' + payload.session_id, refreshToken: refresh },
      new Date(Date.now() + 1_800_000), new Date(Date.now() + 43_200_000));
    const material = await bff.load(handle);
    return { handle, payload, refresh, bffSessionId: material.binding.sessionId };
  }
  /** The users controller path: the forced change written through the provider edge. */
  const changePassword = (keep) => changePasswordBehindFence(db, USER, async () => {
    await provider.setPassword(USER, NEW);
  }, keep);

  await test('P a password change by a bearer caller ends every other session and keeps the caller', async () => {
    const caller = await gotrue.signIn(OLD, 600);
    const other = await gotrue.signIn(OLD, 600);
    const untracked = await gotrue.signIn(OLD, 600);
    assert.equal(await bearerRequest(caller.payload), 'ALLOWED');
    assert.equal(await bearerRequest(other.payload), 'ALLOWED');
    const otherBff = await bffSession(OLD);
    await changePassword({ sessionToken: caller.payload.session_id, bffSessionId: null });
    assert.equal(setPasswordCalls, 1);
    assert.equal(await bearerRequest(caller.payload), 'ALLOWED', 'the caller keeps its session');
    await sleep(1100);
    assert.equal(await bearerRequest(await gotrue.refresh(caller.refresh)), 'ALLOWED', 'and its refresh');
    assert.equal(await refused(bearerRequest(other.payload)), true, 'another tracked session ends');
    assert.equal(await refused(bearerRequest(untracked.payload)), true, 'an untracked native session ends');
    assert.equal(await refused(gotrue.refresh(other.refresh)), true, 'its provider session is gone');
    assert.equal(await refused(bff.load(otherBff.handle)), true, 'every BFF session ends');
    assert.deepEqual(await providerSessions(), [caller.payload.session_id], 'only the caller keeps a provider session');
  });

  await test('P a password change by a BFF caller keeps that BFF session and ends the others', async () => {
    const caller = await bffSession(OLD);
    const other = await bffSession(OLD);
    const bearer = await gotrue.signIn(OLD, 600);
    await changePassword({ sessionToken: caller.payload.session_id, bffSessionId: caller.bffSessionId });
    await bff.load(caller.handle);
    assert.equal(await bearerRequest(caller.payload), 'ALLOWED', 'its provider token is still admitted');
    assert.equal(await refused(bff.load(other.handle)), true, 'the other BFF session ends');
    assert.equal(await refused(bearerRequest(other.payload)), true);
    assert.equal(await refused(bearerRequest(bearer.payload)), true, 'a bearer session ends');
    assert.deepEqual(await providerSessions(), [caller.payload.session_id]);
  });

  await test('P without a proven caller session every session ends, the caller included', async () => {
    const caller = await gotrue.signIn(OLD, 600);
    await changePassword(null);
    assert.equal(await refused(bearerRequest(caller.payload)), true);
    await changePassword({ sessionToken: 'not-a-session-id', bffSessionId: null });
    assert.deepEqual(await providerSessions(), []);
  });

  await test('P a later recovery ends the session a password change kept', async () => {
    const caller = await bffSession(OLD);
    await changePassword({ sessionToken: caller.payload.session_id, bffSessionId: caller.bffSessionId });
    assert.equal(await bearerRequest(caller.payload), 'ALLOWED');
    await sleep(1100);
    assert.equal(await complete(await issue(), 'Third-Horse-Battery-4!', randomUUID()), 'COMPLETED');
    assert.equal(await refused(bearerRequest(caller.payload)), true, 'the kept bearer token is refused');
    assert.equal(await refused(bff.load(caller.handle)), true, 'the kept BFF session ends');
  });

  await test('P an owed revoke from a password change never ends the kept session', async () => {
    const caller = await gotrue.signIn(OLD, 600);
    const other = await gotrue.signIn(OLD, 600);
    await providerOutage(true);
    await changePassword({ sessionToken: caller.payload.session_id, bffSessionId: null });
    const owed = await owedJobs();
    assert.equal(owed.length, 2);
    assert.ok(owed.every((j) => j.payload.keepSessionId === caller.payload.session_id), 'the owed job carries the kept session');
    await providerOutage(false);
    await drain.drain(10);
    assert.deepEqual(await providerSessions(), [caller.payload.session_id], 'the drain spares the kept session');
    assert.equal(await refused(gotrue.refresh(other.refresh)), true);
    assert.equal(await bearerRequest(caller.payload), 'ALLOWED');
  });

  await pg.close();
  process.stdout.write(JSON.stringify(results));
}

main().catch((error) => { process.stderr.write(String(error && error.stack)); process.exit(1); });
