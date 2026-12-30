// ADR-012 F18 / FR-014: 20261202120000 moves the tenant-less custody rows out of native_session_custody_events
// instead of refusing to apply. This test replays the chain up to the predecessor, seeds the pre-move state (tenant-
// bound rows, a platform actor's event, a refused capability presenter), applies the migration and asserts that the
// ids and occurred_at values are preserved in the right table, that both tables stay append-only, and that the
// tenant table's guard is enabled again afterwards. A row that is neither kind must fail the migration loudly.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const MIGRATIONS = fileURLToPath(new URL('..', import.meta.url));
const FILE = '20261202120000_native_session_custody_tenant_scope.sql';
const SCOPED = 'public.native_session_custody_events';
const UNSCOPED = 'public.native_session_custody_unscoped_events';
const GUARD = 'native_session_custody_events_append_only';
const PLATFORM_AT = '2026-11-30T10:00:00.123Z';
const PRESENTER_AT = '2026-11-30T10:05:00.456Z';
const TENANT_AT = '2026-11-30T09:00:00.789Z';

async function refusal(db, sql) {
  try {
    await db.exec(sql);
  } catch (error) {
    return String(error.message);
  }
  return null;
}

/** Replays the chain up to the predecessor of FILE and returns the open database. */
async function beforeMove() {
  const { db, failures } = await replayChain(MIGRATIONS, {
    upTo: FILE.replace(/^\d{14}/, (t) => String(Number(t) - 1)),
  });
  assert.deepEqual(failures, [], 'replay up to the predecessor');
  return db;
}

async function seed(db, { tenant, user, session, ids }) {
  await db.query(
    `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1::uuid, 'Custody move fixture', 'school', $2, 'KE')`,
    [tenant, tenant]
  );
  await db.query(
    `INSERT INTO ${SCOPED} (id, tenant_id, user_id, session_id, event, outcome, actor_class, occurred_at)
     VALUES ($1, $2, $3, $4, 'BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER', $5)`,
    [ids.tenantBound, tenant, user, session, TENANT_AT]
  );
  await db.query(
    `INSERT INTO ${SCOPED} (id, tenant_id, user_id, session_id, event, outcome, actor_class, occurred_at)
     VALUES ($1, $2, $3, $4, 'PROVIDER_REVOCATION', 'INDETERMINATE', 'IDENTITY_PROVIDER', $5)`,
    [ids.tenantBoundIndeterminate, tenant, user, session, TENANT_AT]
  );
  await db.query(
    `INSERT INTO ${SCOPED} (id, tenant_id, user_id, session_id, event, outcome, actor_class, occurred_at)
     VALUES ($1, NULL, $2, $3, 'BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER', $4)`,
    [ids.platform, user, session, PLATFORM_AT]
  );
  await db.query(
    `INSERT INTO ${SCOPED} (id, tenant_id, user_id, session_id, event, outcome, actor_class, occurred_at)
     VALUES ($1, NULL, NULL, $2, 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER', $3)`,
    [ids.presenter, session, PRESENTER_AT]
  );
}

function applyMigration(db) {
  return db.exec(readFileSync(new URL(FILE, new URL('../', import.meta.url)), 'utf8'));
}

test('tenant-less custody rows move to the unscoped table, ids and occurred_at preserved', async (t) => {
  const db = await beforeMove();
  try {
    const tenant = randomUUID();
    const user = randomUUID();
    const session = randomUUID();
    const ids = {
      tenantBound: randomUUID(),
      tenantBoundIndeterminate: randomUUID(),
      platform: randomUUID(),
      presenter: randomUUID(),
    };
    await seed(db, { tenant, user, session, ids });

    await t.test(
      'the migration applies, moving the tenant-less rows instead of refusing',
      async () => {
        await applyMigration(db);
      }
    );

    await t.test('the tenant table keeps only tenant-bound rows, with their ids', async () => {
      const { rows } = await db.query(`SELECT id FROM ${SCOPED} ORDER BY id`);
      assert.deepEqual(
        rows.map((r) => r.id).sort(),
        [ids.tenantBound, ids.tenantBoundIndeterminate].sort()
      );
      const { rows: nulls } = await db.query(
        `SELECT count(*)::int AS n FROM ${SCOPED} WHERE tenant_id IS NULL`
      );
      assert.equal(nulls[0].n, 0);
    });

    await t.test(
      'the platform actor event and the refused presenter land in the unscoped table with id and occurred_at',
      async () => {
        const { rows } = await db.query(
          `SELECT id, user_id, session_id, event, outcome, actor_class, occurred_at FROM ${UNSCOPED} ORDER BY id`
        );
        assert.equal(rows.length, 2);
        const byId = new Map(rows.map((r) => [r.id, r]));
        const platform = byId.get(ids.platform);
        assert.ok(platform, 'platform actor row id preserved');
        assert.equal(platform.user_id, user);
        assert.equal(platform.actor_class, 'NATIVE_SESSION_HOLDER');
        assert.equal(new Date(platform.occurred_at).toISOString(), PLATFORM_AT);
        const presenter = byId.get(ids.presenter);
        assert.ok(presenter, 'refused presenter row id preserved');
        assert.equal(presenter.user_id, null);
        assert.equal(presenter.actor_class, 'CAPABILITY_PRESENTER');
        assert.equal(presenter.outcome, 'REJECTED');
        assert.equal(new Date(presenter.occurred_at).toISOString(), PRESENTER_AT);
      }
    );

    await t.test('tenant_id is NOT NULL on the tenant table', async () => {
      const { rows } = await db.query(
        `SELECT is_nullable FROM information_schema.columns WHERE table_schema = 'public'
          AND table_name = 'native_session_custody_events' AND column_name = 'tenant_id'`
      );
      assert.equal(rows[0]?.is_nullable, 'NO');
    });

    await t.test('the tenant table guard is enabled again after the move', async () => {
      const { rows } = await db.query(
        `SELECT tgenabled FROM pg_trigger WHERE tgrelid = '${SCOPED}'::regclass AND tgname = $1`,
        [GUARD]
      );
      assert.equal(rows[0]?.tgenabled, 'O', 'tgenabled O means enabled for the origin session');
    });

    await t.test('both tables refuse UPDATE, DELETE and TRUNCATE after the move', async () => {
      for (const table of [SCOPED, UNSCOPED]) {
        for (const sql of [
          `UPDATE ${table} SET outcome = outcome`,
          `DELETE FROM ${table}`,
          `TRUNCATE ${table}`,
        ]) {
          const message = await refusal(db, sql);
          assert.match(message ?? '', /append_only/, sql);
        }
      }
    });
  } finally {
    await db.close();
  }
});

test('a tenant-less row that is neither a platform actor event nor a refused presenter fails the migration with its id', async () => {
  const db = await beforeMove();
  try {
    const stranded = randomUUID();
    await db.query(
      `INSERT INTO ${SCOPED} (id, tenant_id, user_id, session_id, event, outcome, actor_class, occurred_at)
       VALUES ($1, NULL, NULL, $2, 'LOGOUT', 'ACCEPTED', 'NATIVE_SESSION_HOLDER', $3)`,
      [stranded, randomUUID(), PLATFORM_AT]
    );
    const message = await refusal(
      db,
      readFileSync(new URL(FILE, new URL('../', import.meta.url)), 'utf8')
    );
    await db.exec('ROLLBACK').catch(() => {});
    assert.match(message ?? '', /^1 tenant-less custody row\(s\)/, 'the count is named');
    assert.ok(message?.includes(stranded), 'the id is named');
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM ${SCOPED} WHERE id = $1`, [
      stranded,
    ]);
    assert.equal(rows[0].n, 1, 'nothing was dropped: the row is still in the tenant table');
  } finally {
    await db.close();
  }
});

/** Splits a migration into top-level statements, ignoring `--` comment lines, `$$` bodies and quoted text. */
function statementsOf(sql) {
  const text = sql
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n');
  const out = [];
  let current = '';
  let inDollar = false;
  let inQuote = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (!inQuote && text.startsWith('$$', i)) {
      inDollar = !inDollar;
      current += '$$';
      i += 1;
      continue;
    }
    if (!inDollar && ch === "'") inQuote = !inQuote;
    current += ch;
    if (ch === ';' && !inDollar && !inQuote) {
      out.push(current.trim());
      current = '';
    }
  }
  if (current.trim() !== '') out.push(current.trim());
  return out;
}

async function heldLocks(db) {
  const { rows } = await db.query(
    `SELECT l.mode, l.granted, l.pid = pg_backend_pid() AS mine
       FROM pg_locks l
      WHERE l.locktype = 'relation' AND l.relation = '${SCOPED}'::regclass`
  );
  return rows;
}

test('the source table is locked against writers from the start of the transaction until the move is done', async () => {
  const db = await beforeMove();
  try {
    const statements = statementsOf(readFileSync(new URL(FILE, new URL('../', import.meta.url)), 'utf8'));
    assert.match(statements[0], /^BEGIN;$/, 'the file opens its transaction first');
    assert.match(
      statements[1],
      /^LOCK TABLE public\.native_session_custody_events IN ACCESS EXCLUSIVE MODE;$/,
      'the lock is the second top-level statement, static, before anything reads the table'
    );
    const firstRead = statements.findIndex((s) => /FROM public\.native_session_custody_events/.test(s));
    const del = statements.findIndex((s) => /^DELETE FROM public\.native_session_custody_events/.test(s));
    assert.ok(firstRead > 1 && del > firstRead, 'pre-check precedes the delete');

    const holdsLock = async (where) => {
      const rows = await heldLocks(db);
      assert.ok(
        rows.some((r) => r.mode === 'AccessExclusiveLock' && r.granted && r.mine),
        `ACCESS EXCLUSIVE on ${SCOPED} is granted to this backend ${where}`
      );
    };
    for (let i = 0; i < statements.length; i += 1) {
      if (i === firstRead) await holdsLock('before the first statement that reads the table');
      if (i === del) await holdsLock('immediately before the DELETE');
      await db.exec(statements[i]);
    }
    assert.deepEqual(await heldLocks(db), [], 'COMMIT released the lock');
  } finally {
    await db.close();
  }
});
