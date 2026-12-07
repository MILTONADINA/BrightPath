import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// C19 (AUTH-028, AUTH-030): attack tests against the durable BFF session store
// (20260906020000_durable_bff_sessions.sql). Later migrations only add deny
// policies to these tables; no later file redefines the eight routines.
// MIGRATIONS_DIR lets a mutation run point at a copy with a guard removed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'));
const MIGRATION = '20260906020000_durable_bff_sessions.sql';

const USER = '20000000-0000-0000-0000-00000000c019';
const SESSION = '30000000-0000-0000-0000-00000000c019';
const SIBLING = '31000000-0000-0000-0000-00000000c019';
const hash = (digit) => `k1.${String(digit).repeat(64)}`;

async function setupDatabase() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    INSERT INTO auth.users (id, email) VALUES ('${USER}', 'c19-user@example.test');
  `);
  await db.exec(await readFile(join(migrationsDirectory, MIGRATION), 'utf8'));
  return db;
}

// Every PGlite instance is closed so the node --test child exits cleanly.
function withDatabase(body) {
  return async () => {
    const db = await setupDatabase();
    try {
      await body(db);
    } finally {
      await db.close();
    }
  };
}

const future = (minutes) => `clock_timestamp() + interval '${minutes} minutes'`;

async function attempt(db) {
  const id = crypto.randomUUID();
  await db.query(`SELECT public.bff_begin_login($1::uuid, $2::uuid, ${future(5)})`, [USER, id]);
  return id;
}

async function createSession(db, sessionId, handleHash) {
  const attemptId = await attempt(db);
  const { rows } = await db.query(
    `SELECT public.bff_create_session($1::uuid, $2::uuid, $3::uuid, 'identity', NULL,
       $4, 'envelope', ${future(30)}, ${future(600)}) AS ok`,
    [attemptId, USER, sessionId, handleHash]
  );
  assert.equal(rows[0].ok, true, 'session creation must succeed');
}

async function rotate(db, fromHash, toHash) {
  const refreshAttempt = crypto.randomUUID();
  const claimed = await db.query(
    `SELECT id, generation FROM public.bff_claim_refresh($1, $2::uuid, ${future(1)})`,
    [fromHash, refreshAttempt]
  );
  assert.equal(claimed.rows.length, 1, 'the current handle must claim refresh');
  const { id, generation } = claimed.rows[0];
  const finished = await db.query(
    `SELECT public.bff_finish_refresh($1::uuid, $2::uuid, $3::uuid, $4, $5, 'envelope-2',
       ${future(30)}) AS ok`,
    [id, USER, refreshAttempt, generation, toHash]
  );
  assert.equal(finished.rows[0].ok, true, 'the claimed refresh must finish');
}

const read = async (db, handleHash) =>
  (await db.query('SELECT id FROM public.bff_read_session($1)', [handleHash])).rows;
const state = async (db, sessionId) =>
  (await db.query('SELECT state FROM public.bff_sessions WHERE id = $1', [sessionId])).rows[0]
    .state;
const count = async (db, sql, params = []) =>
  Number((await db.query(`SELECT count(*)::int AS n FROM ${sql}`, params)).rows[0].n);

test(
  'AUTH-028: a rotated (stale) handle never authenticates the live session',
  withDatabase(async (db) => {
    await createSession(db, SESSION, hash(1));
    await rotate(db, hash(1), hash(2));
    assert.deepEqual(await read(db, hash(1)), [], 'stale handle must not read the session');
    assert.deepEqual(await read(db, hash(2)), [{ id: SESSION }], 'current handle still reads');
  })
);

test(
  'AUTH-028: a rotated (stale) handle can never claim a refresh',
  withDatabase(async (db) => {
    await createSession(db, SESSION, hash(1));
    await rotate(db, hash(1), hash(2));
    const claimed = await db.query(
      `SELECT id FROM public.bff_claim_refresh($1, $2::uuid, ${future(1)})`,
      [hash(1), crypto.randomUUID()]
    );
    assert.equal(claimed.rows.length, 0, 'stale handle must not claim');
    assert.equal(await state(db, SESSION), 'ACTIVE', 'a refused claim leaves the live row');
    assert.equal(
      await count(db, `public.bff_session_events WHERE kind = 'REFRESH_CLAIMED'`),
      1,
      'only the legitimate rotation recorded a claim'
    );
  })
);

test(
  'AUTH-028: a stale handle is a revocation-only locator for its own session (BFF_SESSION_STORAGE_SPEC)',
  withDatabase(async (db) => {
    // Pinned deliberate behaviour: BFF_SESSION_STORAGE_SPEC "Successful rotation
    // retains the prior keyed handle digest solely as a revocation locator: it may
    // revoke that one session after a refresh/logout race, but can never
    // authenticate or refresh." The HTTP boundary still requires that handle's CSRF.
    await createSession(db, SESSION, hash(1));
    await createSession(db, SIBLING, hash(9));
    await rotate(db, hash(1), hash(2));
    await rotate(db, hash(2), hash(3));
    const revoked = await db.query('SELECT public.bff_revoke_session($1) AS ok', [hash(1)]);
    assert.equal(revoked.rows[0].ok, true, 'every retained prior digest locates its session');
    assert.equal(await state(db, SESSION), 'REVOKED');
    assert.deepEqual(await read(db, hash(3)), [], 'the revoked session no longer authenticates');
    assert.equal(await state(db, SIBLING), 'ACTIVE', 'a stale handle never reaches a sibling');
    assert.equal(
      await count(db, `public.bff_session_events WHERE kind = 'REVOKED' AND session_id = $1`, [
        SESSION,
      ]),
      1,
      'the stale-handle revocation leaves a typed audit event'
    );
    const again = await db.query('SELECT public.bff_revoke_session($1) AS ok', [hash(2)]);
    assert.equal(again.rows[0].ok, false, 'revocation is terminal, not repeatable');
  })
);

test(
  'AUTH-030: measured growth - each wrong-password attempt leaves one unconsumed login-attempt row',
  withDatabase(async (db) => {
    // bff_begin_login runs before provider password verification
    // (bff-session-lifecycle.helper.ts completePasswordLogin). No routine deletes
    // attempts; cleanup/retention is an open operational decision in
    // BFF_SESSION_STORAGE_SPEC, so this pins the measured growth (1 row/attempt).
    const WRONG = 25;
    for (let index = 0; index < WRONG; index += 1) await attempt(db);
    assert.equal(await count(db, 'public.bff_login_attempts WHERE consumed_at IS NULL'), WRONG);
    assert.equal(await count(db, 'public.bff_session_principals'), 1, 'one principal row only');
    assert.equal(await count(db, 'public.bff_sessions'), 0, 'no wrong attempt creates a session');
  })
);

test(
  'AUTH-030: measured growth - bff_create_session applies no per-user live-session cap',
  withDatabase(async (db) => {
    const SESSIONS = 12;
    for (let index = 0; index < SESSIONS; index += 1) {
      const digest = `k1.${index.toString(16).padStart(64, '0')}`;
      await createSession(db, crypto.randomUUID(), digest);
    }
    assert.equal(
      await count(db, `public.bff_sessions WHERE user_id = $1 AND state = 'ACTIVE'`, [USER]),
      SESSIONS
    );
    assert.equal(await count(db, 'public.bff_session_handle_history'), SESSIONS);
  })
);
