// Follow-ups of the recovery revocation verification
// (docs/evidence/recovery-revocation-20261128.md, "Follow-ups"), on a real
// PostgreSQL engine (PGlite in a child process; jest cannot load it). Driven
// by fr-016-recovery-followups.pglite.spec.ts. GoTrue is faked only at its
// HTTP edge, by its own session tables (cascade as introspected in
// backend/prisma/migrations/0_baseline) and by its clock. Everything else is
// production code on the real migrations.
require('ts-node/register/transpile-only');
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { Logger } = require('@nestjs/common');
const { assertBearerSessionLiveBeforeScope } = require('../web-credentials/bearer-pre-scope-revocation.helper');
const { recordUserSession, revokeAllUserSessions } = require('../session-tracking.helper');

const root = resolve(__dirname, '../../../..');
const USER = '10000000-0000-4000-8000-000000000128';
const TENANT_A = '40000000-0000-4000-8000-00000000002a';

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
      tenant_id uuid, user_id uuid NOT NULL, revoked_at timestamptz);`);
  await pg.exec(readFileSync(resolve(root, 'supabase/migrations/20260906020000_durable_bff_sessions.sql'), 'utf8'));
  const db = { ...wrap(pg), $transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))) };

  // ---- GoTrue fake: its session tables and its clock ----
  const logger = new Logger('fr-016-followups');
  logger.warn = () => {};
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
    await pg.exec(`TRUNCATE public.user_sessions, public.bff_session_principals CASCADE;
      DELETE FROM auth.sessions; DELETE FROM auth.users; DELETE FROM public.profiles;`);
    await pg.query('INSERT INTO auth.users VALUES ($1, $2)', [USER, 'h:old']);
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

  await pg.close();
  process.stdout.write(JSON.stringify(results));
}

main().catch((error) => { process.stderr.write(String(error && error.stack)); process.exit(1); });
