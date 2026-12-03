// ADR-012 F18 falsifier support: jest cannot load PGlite (it needs
// --experimental-vm-modules), so the database half runs here in a child
// process. The database is the WHOLE committed migration chain replayed into
// PGlite (scripts/lib/pglite-whole-chain-replay.mjs, INV-DATA-012), and the
// code under test is the shipped NativeSessionService and WebNativeSessionService
// (ts-node transpile-only), talking to that database through a Prisma-shaped
// shim that sends their SQL unchanged.
//
// stdout: one JSON object of observations; the jest test asserts on it.
// Synthetic fixture: no application environment, no network.
require('ts-node/register/transpile-only');
const { resolve } = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { NativeSessionService } = require('./native-session.service');
const { NativeOnlineProviderRevoker } = require('./native-provider-revocation-helper');
const { WebNativeSessionService } = require('./web-native-credentials.helper');
const { sessionRevokeRef } = require('./web-credentials/session-facts.helper');
const { SecurityWriteService } = require('../security/security-write.service');
const { SecuritySessionsService } = require('../security/security-sessions.service');

const root = resolve(__dirname, '../../..');
const TENANT = '10000000-0000-4000-8000-0000000000f1';
const USER = '20000000-0000-4000-8000-0000000000f1';
const OWNER = '20000000-0000-4000-8000-0000000000f2';
const REF_KEY = Buffer.alloc(32, 7);
// JWT-shaped fixture credential: if it reaches a row or a log line, the scan sees it.
const ACCESS_TOKEN = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ sub: USER, fixture: true })).toString('base64url')}.c2lnbmF0dXJlLWZpeHR1cmU`;

// ------------------------------------------------------------ output capture
// Every line the code under test writes (console, Nest Logger, raw streams).
const logLines = [];
const realStdout = process.stdout.write.bind(process.stdout);
const capture = (chunk) => {
  logLines.push(String(chunk));
  return true;
};
process.stdout.write = capture;
process.stderr.write = capture;
for (const level of ['log', 'info', 'warn', 'error', 'debug', 'trace'])
  console[level] = (...args) => capture(args.map(String).join(' '));

// ------------------------------------------------------------- Prisma shim
// $executeRaw/$queryRaw accept a tagged template or a Prisma.Sql (.text/.values)
// exactly as Prisma does; the model methods are the few WebNativeSessionService
// calls, translated to the SQL Prisma emits for them.
let inject = null; // (sql) => boolean: throw right after this statement ran.
const injected = () => Object.assign(new Error('F18 injected failure after the state change'), { injected: true });

function toQuery(first, rest) {
  if (first && typeof first.text === 'string' && Array.isArray(first.values))
    return { text: first.text, values: first.values };
  let text = '';
  first.forEach((part, i) => {
    text += part + (i < rest.length ? `$${i + 1}` : '');
  });
  return { text, values: rest };
}

function shim(conn) {
  const run = async (first, rest) => {
    const { text, values } = toQuery(first, rest);
    const result = await conn.query(text, values);
    if (inject && inject(text)) {
      inject = null;
      throw injected();
    }
    return result;
  };
  const where = (w, values) => {
    const out = [];
    for (const [key, value] of Object.entries(w)) {
      if (key === 'NOT') {
        values.push(`${value.session_token.startsWith}%`);
        out.push(`session_token NOT LIKE $${values.length}`);
      } else if (value === null) out.push(`${key} IS NULL`);
      else {
        values.push(value);
        out.push(`${key} = $${values.length}`);
      }
    }
    return out.join(' AND ');
  };
  return {
    $executeRaw: async (first, ...rest) => (await run(first, rest)).affectedRows ?? 0,
    $queryRaw: async (first, ...rest) => (await run(first, rest)).rows,
    bff_session_principals: {
      findUnique: async ({ where: w }) =>
        (await conn.query('SELECT epoch FROM public.bff_session_principals WHERE user_id = $1', [w.user_id])).rows[0] ?? null,
    },
    bff_sessions: { findMany: async () => [] },
    user_sessions: {
      findMany: async ({ where: w, take }) => {
        const values = [];
        const sql = `SELECT id, session_token, user_agent, started_at, last_active_at, is_active, ended_at
          FROM public.user_sessions WHERE ${where(w, values)} ORDER BY started_at DESC, id DESC LIMIT ${Number(take)}`;
        return (await conn.query(sql, values)).rows;
      },
      updateMany: async ({ where: w, data }) => {
        const values = [data.is_active, data.ended_at, data.updated_at];
        const sql = `UPDATE public.user_sessions SET is_active = $1, ended_at = $2, updated_at = $3
          WHERE ${where(w, values)}`;
        const result = await conn.query(sql, values);
        if (inject && inject(sql)) {
          inject = null;
          throw injected();
        }
        return { count: result.affectedRows ?? 0 };
      },
    },
    audit_logs: {
      create: async ({ data }) =>
        (await conn.query(
          `INSERT INTO public.audit_logs (tenant_id, user_id, action, resource_type, resource_id, changes, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [data.tenant_id, data.user_id, data.action, data.resource_type, data.resource_id, data.changes, data.status],
        )).rows[0],
    },
    profiles: { findFirst: async () => null },
  };
}

const CUSTODY = /INSERT INTO public\.native_session_custody_events/;

async function main() {
  const { replayChain } = await import(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'));
  const { db: pg, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
  const out = { migrations: files.length, replayFailures: failures, scenarios: {}, refusals: {} };
  await pg.exec(`
    INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ('${TENANT}', 'F18', 'school', 'f18', 'KE');
    INSERT INTO auth.users (id, email) VALUES ('${USER}', 'f18-native@example.test'), ('${OWNER}', 'f18-owner@example.test');
    INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
      VALUES ('${OWNER}', '${TENANT}', 'f18-owner@example.test', 'F', 'Eighteen');`);
  const db = { ...shim(pg), $transaction: (fn) => pg.transaction((tx) => fn(shim(tx))) };
  // Every custody row, whichever table its tenant scope puts it in (the unscoped table has no tenant column: NULL).
  const ALL_CUSTODY = `(SELECT * FROM public.native_session_custody_events
     UNION ALL SELECT id, NULL::uuid AS tenant_id, user_id, session_id, event, outcome, actor_class, occurred_at
       FROM public.native_session_custody_unscoped_events)`;
  const rows = async (sessionId) =>
    (await pg.query(
      `SELECT row_to_json(e)::text AS json FROM ${ALL_CUSTODY} e
        WHERE session_id IS NOT DISTINCT FROM $1::uuid ORDER BY occurred_at, id`,
      [sessionId],
    )).rows.map((r) => JSON.parse(r.json));
  const count = async () =>
    Number((await pg.query(`SELECT count(*)::int AS n FROM ${ALL_CUSTODY} c`)).rows[0].n);
  const sessionState = async (id) =>
    (await pg.query(
      `SELECT s.is_active, s.ended_at IS NOT NULL AS ended, r.consumed_at IS NOT NULL AS consumed, r.provider_pending
         FROM public.user_sessions s LEFT JOIN public.native_session_revocations r ON r.session_id = s.id WHERE s.id = $1`,
      [id],
    )).rows[0] ?? null;
  const outcome = async (promise) => {
    try {
      return { value: await promise };
    } catch (error) {
      return { error: error.constructor.name, injected: error.injected === true, status: error.getStatus?.() ?? null, response: error.getResponse?.() ?? null };
    }
  };
  let providerStatus = 204;
  const transport = async () => new Response(null, { status: providerStatus });
  const native = new NativeSessionService(db, new NativeOnlineProviderRevoker('https://identity.example.test', 'fixture-public-key', transport));
  // Every provider session id is a secret too: no row has a column for it.
  const scopeOf = (tenantId = TENANT) => {
    const providerSessionId = randomUUID();
    secrets.push(providerSessionId);
    return { userId: USER, tenantId, providerSessionId };
  };
  const expires = () => new Date(Date.now() + 3600000);
  const secrets = [ACCESS_TOKEN];
  const remember = (bound) => {
    if (bound?.revocationCapability) {
      secrets.push(bound.revocationCapability, createHash('sha256').update(bound.revocationCapability).digest('hex'));
    }
    return bound;
  };

  // ------------------------------------------------------------------ BIND
  {
    const scope = scopeOf();
    const before = await count();
    const bound = remember((await outcome(native.bind(scope, expires()))).value);
    out.scenarios.bindAccepted = { sessionId: bound.sessionId, rows: await rows(bound.sessionId), added: (await count()) - before };
    // Platform actor with no tenant: the row carries no tenant.
    const global = remember(await native.bind(scopeOf(null), expires()));
    out.scenarios.bindGlobal = { rows: await rows(global.sessionId) };
    // Rejected: the session is terminal.
    await native.logout(scope, bound.sessionId, ACCESS_TOKEN);
    const mark = await count();
    const refused = await outcome(native.bind(scope, expires()));
    out.scenarios.bindRejected = { refused, added: (await count()) - mark, rows: (await rows(bound.sessionId)).filter((r) => r.event === 'BIND') };
    // Rollback: failure right after the custody row, inside the bind transaction.
    const rollbackScope = scopeOf();
    const start = await count();
    inject = (sql) => CUSTODY.test(sql);
    const failed = await outcome(native.bind(rollbackScope, expires()));
    const leaked = await pg.query('SELECT count(*)::int AS n FROM public.user_sessions WHERE session_token = $1', [rollbackScope.providerSessionId]);
    out.scenarios.bindRollback = { failed, added: (await count()) - start, sessions: leaked.rows[0].n };
  }

  // --------------------------------------------------- LOGOUT + PROVIDER
  {
    const scope = scopeOf();
    const bound = remember(await native.bind(scope, expires()));
    const mark = await count();
    const done = await outcome(native.logout(scope, bound.sessionId, ACCESS_TOKEN));
    const all = await rows(bound.sessionId);
    out.scenarios.logoutAccepted = { done, added: (await count()) - mark, rows: all, state: await sessionState(bound.sessionId) };

    // Replayed logout of the same, already ended session (two logout requests that both authenticated).
    const replayMark = await count();
    const replayed = await outcome(native.logout(scope, bound.sessionId, ACCESS_TOKEN));
    out.scenarios.logoutReplay = { replayed, added: (await count()) - replayMark, rows: await rows(bound.sessionId), state: await sessionState(bound.sessionId) };

    // Rejected logout: a session id that is not this caller's.
    const stranger = randomUUID();
    const refusedMark = await count();
    const refused = await outcome(native.logout(scope, stranger, ACCESS_TOKEN));
    out.scenarios.logoutRejected = { refused, added: (await count()) - refusedMark, rows: await rows(stranger) };

    // Logout rollback: failure right after the LOGOUT row, inside the cutoff transaction.
    const rbScope = scopeOf();
    const rb = remember(await native.bind(rbScope, expires()));
    const rbMark = await count();
    inject = (sql) => CUSTODY.test(sql);
    const rbFailed = await outcome(native.logout(rbScope, rb.sessionId, ACCESS_TOKEN));
    out.scenarios.logoutRollback = { failed: rbFailed, added: (await count()) - rbMark, state: await sessionState(rb.sessionId) };

    // Provider explicit rejection (401) and indeterminate (503): same HTTP answer, different record.
    for (const [name, status] of [['providerRejected', 401], ['providerIndeterminate', 503]]) {
      const s = scopeOf();
      const b = remember(await native.bind(s, expires()));
      providerStatus = status;
      const m = await count();
      const result = await outcome(native.logout(s, b.sessionId, ACCESS_TOKEN));
      providerStatus = 204;
      out.scenarios[name] = { result, added: (await count()) - m, rows: await rows(b.sessionId), state: await sessionState(b.sessionId) };
    }

    // Provider accepted, then failure right after its row: provider_pending stays true, no row.
    const ps = scopeOf();
    const pb = remember(await native.bind(ps, expires()));
    const pm = await count();
    let seen = 0;
    inject = (sql) => CUSTODY.test(sql) && ++seen === 2; // 1st = LOGOUT row, 2nd = provider row
    const pFailed = await outcome(native.logout(ps, pb.sessionId, ACCESS_TOKEN));
    out.scenarios.providerRollback = { failed: pFailed, added: (await count()) - pm, rows: await rows(pb.sessionId), state: await sessionState(pb.sessionId) };
  }

  // ------------------------------------------------------ CAPABILITY REVOKE
  {
    const scope = scopeOf();
    const bound = remember(await native.bind(scope, expires()));
    const m1 = await count();
    const first = await outcome(native.revoke(scope, bound.sessionId, bound.revocationCapability));
    out.scenarios.revokeAccepted = { first, added: (await count()) - m1, rows: (await rows(bound.sessionId)).filter((r) => r.event === 'CAPABILITY_REVOKE'), state: await sessionState(bound.sessionId) };
    const m2 = await count();
    const stateBefore = await sessionState(bound.sessionId);
    const replay = await outcome(native.revoke(scope, bound.sessionId, bound.revocationCapability));
    out.scenarios.revokeReplay = { replay, added: (await count()) - m2, rows: (await rows(bound.sessionId)).filter((r) => r.event === 'CAPABILITY_REVOKE'), stateBefore, stateAfter: await sessionState(bound.sessionId) };
    // Rejected: a forged capability for a live session. Its tenant/user are routing metadata only.
    const live = remember(await native.bind(scopeOf(), expires()));
    const forged = `${TENANT}.${USER}.${randomUUID()}.${'Q'.repeat(43)}`;
    secrets.push(forged, createHash('sha256').update(forged).digest('hex'));
    const m3 = await count();
    const refused = await outcome(native.revoke({ userId: USER, tenantId: TENANT, providerSessionId: forged.split('.')[2] }, live.sessionId, forged));
    out.scenarios.revokeRejected = { refused, added: (await count()) - m3, rows: (await rows(live.sessionId)).filter((r) => r.event === 'CAPABILITY_REVOKE'), state: await sessionState(live.sessionId) };
    // Rollback: failure right after the ACCEPTED row, inside the revoke transaction.
    const rs = scopeOf();
    const rb = remember(await native.bind(rs, expires()));
    const m4 = await count();
    inject = (sql) => CUSTODY.test(sql);
    const failed = await outcome(native.revoke(rs, rb.sessionId, rb.revocationCapability));
    out.scenarios.revokeRollback = { failed, added: (await count()) - m4, state: await sessionState(rb.sessionId) };
  }

  // ----------------------------------------------------- DEVICE-SESSION REVOKE
  {
    const web = new WebNativeSessionService(db, REF_KEY, 3600000);
    const caller = { userId: OWNER, tenantId: TENANT, role: 'teacher', sessionId: randomUUID(), generation: 0, handleDigest: 'x', providerSessionId: null };
    const portalDevice = async () =>
      (await pg.query(
        `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at, is_active, started_at)
         VALUES ($1, $2, $3, now() + interval '1 hour', true, now()) RETURNING id`,
        [OWNER, TENANT, randomUUID()],
      )).rows[0].id;
    // INV-SEC-088: a custody row exists only for a NATIVE-BOUND session, the
    // user_sessions row that native bind pairs with a native_session_revocations row.
    const device = async () => {
      const id = await portalDevice();
      const provider = (await pg.query('SELECT session_token FROM public.user_sessions WHERE id = $1', [id])).rows[0].session_token;
      await pg.query(
        `INSERT INTO public.native_session_revocations (session_id, tenant_id, user_id, provider_session_id, capability_hash)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, TENANT, OWNER, provider, createHash('sha256').update(id).digest('hex')],
      );
      return id;
    };
    const refOf = (id) => {
      const ref = sessionRevokeRef(REF_KEY, OWNER, 'DEVICE', id);
      secrets.push(ref);
      return ref;
    };
    const target = await device();
    const listed = await web.list(caller, 'teacher', {});
    const ref = refOf(target);
    out.scenarios.deviceListed = listed.items.some((item) => item.ref === ref);
    const m1 = await count();
    const done = await outcome(web.revokeOne(caller, ref));
    out.scenarios.deviceAccepted = { done, added: (await count()) - m1, rows: await rows(target), state: await sessionState(target) };
    const m2 = await count();
    const replay = await outcome(web.revokeOne(caller, ref));
    out.scenarios.deviceReplay = { replay, added: (await count()) - m2 };
    const m3 = await count();
    const refused = await outcome(web.revokeOne(caller, 'R'.repeat(43)));
    const rejectedRows = (await rows(null)).filter((r) => r.event === 'DEVICE_SESSION_REVOKE');
    out.scenarios.deviceRejected = { refused, added: (await count()) - m3, rows: rejectedRows };
    const other = await device();
    const otherRef = refOf(other);
    const m4 = await count();
    inject = (sql) => CUSTODY.test(sql);
    const failed = await outcome(web.revokeOne(caller, otherRef));
    out.scenarios.deviceRollback = { failed, added: (await count()) - m4, state: await sessionState(other) };
    // Row 78 part 3: a portal-only device row (no native bind) is ended with no custody row.
    const plain = await portalDevice();
    const m5 = await count();
    const plainDone = await outcome(web.revokeOne(caller, refOf(plain)));
    out.scenarios.devicePortalOnly = { done: plainDone, added: (await count()) - m5, rows: await rows(plain), state: await sessionState(plain) };
  }

  // ------------------------------- ADMIN AND SELF-SERVICE DEVICE-SESSION REVOKE
  // Independent verifier, 2026-11-28: the security console routes that end a
  // user's device session (user_sessions row, the same row native bind writes).
  // POST security/sessions/:userId/delete (SecurityWriteService.deleteSessions,
  // tenant admins) and DELETE security/sessions/:sessionId
  // (SecuritySessionsService.executeTerminateSession, self-service). The shim
  // sends the SQL these Prisma calls emit.
  {
    const ADMIN = '20000000-0000-4000-8000-0000000000f3';
    await pg.exec(`
      INSERT INTO auth.users (id, email) VALUES ('${ADMIN}', 'f18-admin@example.test');
      INSERT INTO public.profiles (id, tenant_id) VALUES ('${ADMIN}', '${TENANT}'), ('${USER}', '${TENANT}');`);
    // The same model methods on the root client and on a transaction client
    // (2026-11-28 follow-up: the routes now end the session inside
    // $transaction, so the transaction client needs them too).
    const securitySessions = (conn) => ({
      findFirst: async ({ where: w }) =>
        (await conn.query('SELECT * FROM public.user_sessions WHERE id = $1 AND user_id = $2', [w.id, w.user_id])).rows[0] ?? null,
      updateMany: async ({ where: w, data }) => {
        const values = [data.is_active, data.ended_at, w.user_id];
        let sql = 'UPDATE public.user_sessions SET is_active = $1, ended_at = $2 WHERE user_id = $3';
        if (w.tenant_id) sql += ` AND tenant_id = $${values.push(w.tenant_id)}`;
        if (w.id?.in) sql += ` AND id = ANY($${values.push(w.id.in)}::uuid[])`;
        if (w.id?.not) sql += ` AND id <> $${values.push(w.id.not)}::uuid`;
        if (typeof w.session_token === 'string') sql += ` AND session_token = $${values.push(w.session_token)}`;
        if (w.session_token?.not) sql += ` AND session_token <> $${values.push(w.session_token.not)}`;
        if (w.is_active === true) sql += ' AND is_active = true';
        const result = await conn.query(sql, values);
        if (inject && inject(sql)) {
          inject = null;
          throw injected();
        }
        return { count: result.affectedRows ?? 0 };
      },
      // revokeAllUserSessions writes its logout-all cutoff row with create.
      create: async ({ data }) =>
        (await conn.query(
          `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at, is_active, ended_at)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [data.user_id, data.tenant_id, data.session_token, data.expires_at, data.is_active, data.ended_at],
        )).rows[0],
    });
    const securityDb = {
      ...db,
      profiles: {
        findUnique: async ({ where: w }) =>
          (await pg.query('SELECT tenant_id FROM public.profiles WHERE id = $1', [w.id])).rows[0] ?? null,
        findFirst: async ({ where: w }) =>
          (await pg.query('SELECT organization_id FROM public.profiles WHERE id = $1 AND tenant_id = $2', [w.id, w.tenant_id])).rows[0] ?? null,
      },
      user_sessions: securitySessions(pg),
      $transaction: (fn) => pg.transaction((tx) => fn({ ...shim(tx), user_sessions: securitySessions(tx) })),
    };
    const routes = {
      adminDeviceRevoke: (sessionId) =>
        new SecurityWriteService(securityDb).deleteSessions(ADMIN, USER, [sessionId], { tenantWide: true, organizationIds: [] }),
      selfDeviceRevoke: (sessionId) =>
        new SecuritySessionsService(securityDb).executeTerminateSession(sessionId, USER),
    };
    {
      // An administrator ends the session first; its revocation capability is presented afterwards.
      const lateScope = scopeOf();
      const late = remember(await native.bind(lateScope, expires()));
      await routes.adminDeviceRevoke(late.sessionId);
      const lateMark = await count();
      const presented = await outcome(native.revoke(lateScope, late.sessionId, late.revocationCapability));
      out.scenarios.revokeAfterAdminEnd = { presented, added: (await count()) - lateMark, rows: await rows(late.sessionId), state: await sessionState(late.sessionId) };
    }
    for (const [name, revoke] of Object.entries(routes)) {
      const bound = remember(await native.bind(scopeOf(), expires()));
      const m = await count();
      const done = await outcome(revoke(bound.sessionId));
      out.scenarios[name] = {
        done: { error: done.error ?? null },
        added: (await count()) - m,
        rows: (await rows(bound.sessionId)).filter((r) => r.event === 'DEVICE_SESSION_REVOKE'),
        state: await sessionState(bound.sessionId),
      };
    }

    // ----------------------------- 2026-11-28 follow-up: the cases the verifier listed
    // Replay (a second end of the same session writes none), rollback (a failure
    // right after the custody row undoes the end), a portal-only row (not native
    // custody, no row), and the bulk paths. Bulk paths end every active session
    // of a user, so each uses a fresh user with its own sessions.
    for (const [name, revoke] of Object.entries(routes)) {
      const bound = remember(await native.bind(scopeOf(), expires()));
      await revoke(bound.sessionId);
      const m = await count();
      const again = await outcome(revoke(bound.sessionId));
      out.scenarios[`${name}Replay`] = { again: { error: again.error ?? null }, added: (await count()) - m, state: await sessionState(bound.sessionId) };

      const rb = remember(await native.bind(scopeOf(), expires()));
      const rm = await count();
      inject = (sql) => CUSTODY.test(sql);
      const failed = await outcome(revoke(rb.sessionId));
      inject = null;
      out.scenarios[`${name}Rollback`] = { failed, added: (await count()) - rm, state: await sessionState(rb.sessionId) };

      const portal = (await pg.query(
        `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at, is_active, started_at)
         VALUES ($1, $2, $3, now() + interval '1 hour', true, now()) RETURNING id`,
        [USER, TENANT, randomUUID()],
      )).rows[0].id;
      const pm = await count();
      const portalDone = await outcome(revoke(portal));
      out.scenarios[`${name}PortalOnly`] = { done: { error: portalDone.error ?? null }, added: (await count()) - pm, state: await sessionState(portal) };
    }

    let fresh = 0;
    const freshUser = async () => {
      fresh += 1;
      const id = `20000000-0000-4000-8000-0000000001${String(fresh).padStart(2, '0')}`;
      await pg.exec(`
        INSERT INTO auth.users (id, email) VALUES ('${id}', 'f18-bulk-${fresh}@example.test');
        INSERT INTO public.profiles (id, tenant_id) VALUES ('${id}', '${TENANT}');`);
      return id;
    };
    const bulk = {
      selfTerminateOthers: { keep: true, actor: 'SESSION_OWNER', run: (u, keep) => new SecuritySessionsService(securityDb).executeTerminateAllOtherSessions(u, keep.sessionId) },
      adminTerminateOthers: { keep: true, actor: 'TENANT_ADMINISTRATOR', run: (u, keep) => new SecuritySessionsService(securityDb).executeTerminateAllOtherSessionsForTenant(u, keep.sessionId, TENANT) },
      selfTerminateOthersByToken: { keep: true, actor: 'SESSION_OWNER', run: (u, keep) => new SecuritySessionsService(securityDb).executeTerminateAllOtherSessionsByToken(u, keep.providerSessionId) },
      selfTerminateAll: { keep: false, actor: 'SESSION_OWNER', run: (u) => new SecuritySessionsService(securityDb).terminateAllSessions(u) },
      adminSignOutAll: { keep: false, actor: 'TENANT_ADMINISTRATOR', run: (u) => new SecurityWriteService(securityDb).signOutAll(ADMIN, u, { tenantWide: true, organizationIds: [] }) },
    };
    for (const [name, path] of Object.entries(bulk)) {
      const u = await freshUser();
      const bindFor = async () => {
        const scope = { userId: u, tenantId: TENANT, providerSessionId: randomUUID() };
        secrets.push(scope.providerSessionId);
        const bound = remember(await native.bind(scope, expires()));
        return { sessionId: bound.sessionId, providerSessionId: scope.providerSessionId };
      };
      const a = await bindFor();
      const b = await bindFor();
      const portal = (await pg.query(
        `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at, is_active, started_at)
         VALUES ($1, $2, $3, now() + interval '1 hour', true, now()) RETURNING id`,
        [u, TENANT, randomUUID()],
      )).rows[0].id;
      const m = await count();
      const done = await outcome(path.run(u, a));
      const ended = (id) => rows(id).then((r) => r.filter((x) => x.event === 'DEVICE_SESSION_REVOKE'));
      out.scenarios[name] = {
        keep: path.keep,
        actor: path.actor,
        user: u,
        done: { error: done.error ?? null },
        added: (await count()) - m,
        kept: { state: await sessionState(a.sessionId), rows: await ended(a.sessionId) },
        other: { state: await sessionState(b.sessionId), rows: await ended(b.sessionId) },
        portal: { state: await sessionState(portal), rows: await ended(portal) },
      };
    }

    // The migration's closed actor set and its tightening CHECK, on the real engine.
    out.actorChecks = {};
    for (const [name, values] of [
      ['adminBind', "'BIND', 'ACCEPTED', 'TENANT_ADMINISTRATOR'"],
      ['policyRejected', "'DEVICE_SESSION_REVOKE', 'REJECTED', 'SERVER_POLICY'"],
      ['unknownActor', "'DEVICE_SESSION_REVOKE', 'ACCEPTED', 'SUPERUSER'"],
    ]) {
      const before = await count();
      let message = null;
      try {
        await pg.exec(`INSERT INTO public.native_session_custody_events (tenant_id, user_id, session_id, event, outcome, actor_class)
          VALUES ('${TENANT}', '${USER}', NULL, ${values})`);
      } catch (error) {
        message = String(error.message);
      }
      out.actorChecks[name] = { message, added: (await count()) - before };
    }
  }

  // ------------------------------------------- IDENTITY DELETE (row 78 part 1)
  // Deleting an auth user cascades to its user_sessions rows and their native
  // markers inside the deleting statement: no backend code runs, so the
  // BEFORE DELETE trigger of 20261129101000 must write the custody row.
  {
    const doomedOf = async (n) => {
      const id = `20000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
      await pg.exec(`INSERT INTO auth.users (id, email) VALUES ('${id}', 'f18-doomed-${n}@example.test');`);
      return id;
    };
    const bindFor = async (userId) => {
      const scope = { userId, tenantId: TENANT, providerSessionId: randomUUID() };
      secrets.push(scope.providerSessionId);
      return { scope, bound: remember(await native.bind(scope, expires())) };
    };
    const portalFor = async (userId) =>
      (await pg.query(
        `INSERT INTO public.user_sessions (user_id, tenant_id, session_token, expires_at, is_active, started_at)
         VALUES ($1, $2, $3, now() + interval '1 hour', true, now()) RETURNING id`,
        [userId, TENANT, randomUUID()],
      )).rows[0].id;
    const sessionsOf = async (userId) =>
      Number((await pg.query('SELECT count(*)::int AS n FROM public.user_sessions WHERE user_id = $1', [userId])).rows[0].n);

    // A live native-bound session and a portal-only one, then the identity is deleted.
    const user = await doomedOf(1);
    const { bound } = await bindFor(user);
    const portal = await portalFor(user);
    const m1 = await count();
    await pg.exec(`DELETE FROM auth.users WHERE id = '${user}'`);
    out.scenarios.identityDelete = {
      added: (await count()) - m1,
      rows: (await rows(bound.sessionId)).filter((r) => r.event === 'DEVICE_SESSION_REVOKE'),
      portalRows: await rows(portal),
      sessions: await sessionsOf(user),
    };

    // A native session that already ended by logout is not ended a second time by the delete.
    const user2 = await doomedOf(2);
    const second = await bindFor(user2);
    await native.logout(second.scope, second.bound.sessionId, ACCESS_TOKEN);
    const m2 = await count();
    await pg.exec(`DELETE FROM auth.users WHERE id = '${user2}'`);
    out.scenarios.identityDeleteEnded = { added: (await count()) - m2, sessions: await sessionsOf(user2) };

    // A failure after the delete rolls back the delete and the row (same transaction).
    const user3 = await doomedOf(3);
    const third = await bindFor(user3);
    const m3 = await count();
    const failed = await outcome(
      pg.transaction(async (tx) => {
        await tx.query('DELETE FROM auth.users WHERE id = $1', [user3]);
        throw injected();
      }),
    );
    out.scenarios.identityDeleteRollback = { failed, added: (await count()) - m3, sessions: await sessionsOf(user3), state: await sessionState(third.bound.sessionId) };
  }

  // --------------------------------------------------------- APPEND-ONLY
  for (const [name, sql] of [
    ['update', "UPDATE public.native_session_custody_events SET outcome = 'REJECTED'"],
    ['delete', 'DELETE FROM public.native_session_custody_events'],
    ['truncate', 'TRUNCATE public.native_session_custody_events'],
  ]) {
    const before = await count();
    let message = null;
    try {
      await pg.exec(sql);
    } catch (error) {
      message = String(error.message);
    }
    out.refusals[name] = { message, before, after: await count() };
  }

  // ----------------------------------------------------------------- SCAN
  out.allRows = (await pg.query(`SELECT row_to_json(e)::text AS json FROM ${ALL_CUSTODY} e`)).rows.map((r) => r.json);
  out.columns = (await pg.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'native_session_custody_events' ORDER BY ordinal_position`,
  )).rows.map((r) => r.column_name);
  out.secrets = secrets;
  out.logLines = logLines;
  await pg.close();
  realStdout(JSON.stringify(out));
}

main().catch((error) => {
  realStdout(JSON.stringify({ fatal: String(error?.stack ?? error) }));
  process.exitCode = 1;
});
