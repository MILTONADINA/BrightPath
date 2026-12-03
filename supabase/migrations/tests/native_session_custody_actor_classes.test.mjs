import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// ADR-012 F18 follow-up: 20261128172000 widens the closed actor set of
// native_session_custody_events by TENANT_ADMINISTRATOR and SERVER_POLICY and
// limits both to an accepted DEVICE_SESSION_REVOKE, without loosening any
// guard of 20261128171000. Run on a whole-chain PGlite replay.
//
// 20261202120000 then splits the table by tenant scope: tenant-bound rows stay in
// native_session_custody_events (tenant_id NOT NULL), tenant-less rows live in
// native_session_custody_unscoped_events. Every guarantee below is asserted on the table
// its scope names, and the two added classes and the closed set on BOTH tables.
const here = dirname(fileURLToPath(import.meta.url));
const migrations = join(here, '..');
const FILE = '20261128172000_native_session_custody_actor_classes.sql';
const TENANT_TABLE = 'native_session_custody_events';
const UNSCOPED_TABLE = 'native_session_custody_unscoped_events';
const TABLES = [TENANT_TABLE, UNSCOPED_TABLE];
const TENANT_ID = '00000000-0000-4000-8000-0000000c0517';
const USER_ID = '00000000-0000-4000-8000-0000000c0518';

const run = replayChain(migrations);
after(async () => (await run).db.close());

let fixture;
async function ready() {
  const { db } = await run;
  fixture ??= db.query(
    `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1::uuid, 'Custody fixture', 'school', $2, 'KE')`,
    [TENANT_ID, `custody-actor-${TENANT_ID.slice(-4)}`],
  );
  await fixture;
  return db;
}

// One row into the named table. The tenant table takes a tenant and no user (as before the split);
// the unscoped table has no tenant column and names a verified user unless it is a refused presenter.
async function insert(db, table, event, outcome, actor) {
  try {
    if (table === TENANT_TABLE) {
      await db.query(
        `INSERT INTO public.${table} (tenant_id, user_id, session_id, event, outcome, actor_class)
         VALUES ($1::uuid, NULL, gen_random_uuid(), $2, $3, $4)`,
        [TENANT_ID, event, outcome, actor],
      );
    } else {
      const user = actor === 'CAPABILITY_PRESENTER' && outcome === 'REJECTED' ? null : USER_ID;
      await db.query(
        `INSERT INTO public.${table} (user_id, session_id, event, outcome, actor_class)
         VALUES ($1::uuid, gen_random_uuid(), $2, $3, $4)`,
        [user, event, outcome, actor],
      );
    }
    return null;
  } catch (error) {
    return String(error.message);
  }
}

test('the migration is in the chain, sorted after the table it alters, and replays cleanly', async () => {
  const files = readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(files.includes(FILE));
  assert.ok(files.indexOf(FILE) > files.indexOf('20261128171000_native_session_custody_events.sql'));
  const { failures } = await run;
  assert.deepEqual(failures, []);
});

test('every actor class admitted before is still admitted, in the table its scope names', async () => {
  const db = await ready();
  for (const [event, outcome, actor] of [
    ['BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER'],
    ['DEVICE_SESSION_REVOKE', 'REJECTED', 'SESSION_OWNER'],
    ['PROVIDER_REVOCATION', 'INDETERMINATE', 'IDENTITY_PROVIDER'],
  ]) {
    // A tenant-bound event and a platform actor's (tenant-less) event are both admitted, each in its own table.
    for (const table of TABLES) assert.equal(await insert(db, table, event, outcome, actor), null, `${table} ${actor}`);
  }
  // A refused capability presenter has no tenant and no principal: the unscoped table admits it,
  // and the tenant table refuses it (its presenter CHECK no longer allows it).
  assert.equal(await insert(db, UNSCOPED_TABLE, 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER'), null);
  assert.match(
    (await insert(db, TENANT_TABLE, 'CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER')) ?? '',
    /native_session_custody_events_presenter_check/,
  );
});

test('the two new classes record only an accepted device-session revoke, in both tables', async () => {
  const db = await ready();
  for (const table of TABLES) {
    for (const actor of ['TENANT_ADMINISTRATOR', 'SERVER_POLICY']) {
      assert.equal(await insert(db, table, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', actor), null, `${table} ${actor}`);
      for (const [event, outcome] of [
        ['DEVICE_SESSION_REVOKE', 'REJECTED'],
        ['BIND', 'ACCEPTED'],
        ['LOGOUT', 'ACCEPTED'],
        ['CAPABILITY_REVOKE', 'ACCEPTED'],
        ['PROVIDER_REVOCATION', 'ACCEPTED'],
      ]) {
        const refused = await insert(db, table, event, outcome, actor);
        assert.match(refused ?? '', new RegExp(`${table}_admin_actor_check`), `${table} ${actor} ${event} ${outcome}`);
      }
    }
  }
});

test('the actor set stays closed, in both tables', async () => {
  const db = await ready();
  for (const table of TABLES) {
    for (const actor of ['ADMIN', 'SUPERUSER', 'tenant_administrator', '']) {
      const refused = await insert(db, table, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', actor);
      assert.match(refused ?? '', new RegExp(`${table}_actor_check`), `${table} ${actor}`);
    }
  }
});

test('the split itself: the tenant table requires a tenant, the unscoped table has none', async () => {
  const db = await ready();
  const refused = await db
    .query(
      `INSERT INTO public.${TENANT_TABLE} (tenant_id, user_id, session_id, event, outcome, actor_class)
       VALUES (NULL, $1::uuid, gen_random_uuid(), 'BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER')`,
      [USER_ID],
    )
    .then(() => '', (error) => String(error.message));
  assert.match(refused, /tenant_id/);
  const { rows } = await db.query(
    `SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = '${UNSCOPED_TABLE}' AND column_name = 'tenant_id'`,
  );
  assert.deepEqual(rows, []);
});

test('append-only, RLS, policy and grants hold on both tables', async () => {
  const db = await ready();
  for (const table of TABLES) {
    const qualified = `public.${table}`;
    const { rows: [count] } = await db.query(`SELECT count(*)::int AS n FROM ${qualified}`);
    assert.ok(count.n > 0, `${table} has rows, so the row guard is exercised`);
    for (const sql of [`UPDATE ${qualified} SET outcome = 'REJECTED'`, `DELETE FROM ${qualified}`, `TRUNCATE ${qualified}`]) {
      await assert.rejects(db.exec(sql), new RegExp(`${table}\\.append_only`), sql);
    }
    const { rows: [rel] } = await db.query(
      `SELECT relrowsecurity FROM pg_class WHERE oid = '${qualified}'::regclass`,
    );
    assert.equal(rel.relrowsecurity, true, table);
    const { rows: policies } = await db.query(
      `SELECT policyname, qual, with_check FROM pg_policies
        WHERE schemaname = 'public' AND tablename = '${table}'`,
    );
    assert.deepEqual(policies, [{ policyname: `${table}_deny_direct`, qual: 'false', with_check: 'false' }], table);
    const { rows: grants } = await db.query(
      `SELECT grantee, privilege_type FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND table_name = '${table}'
          AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
        ORDER BY grantee, privilege_type`,
    );
    assert.deepEqual(grants, [
      { grantee: 'service_role', privilege_type: 'INSERT' },
      { grantee: 'service_role', privilege_type: 'SELECT' },
    ], table);
    const { rows: triggers } = await db.query(
      `SELECT tgname FROM pg_trigger WHERE tgrelid = '${qualified}'::regclass AND NOT tgisinternal
        AND tgenabled <> 'D' ORDER BY tgname`,
    );
    assert.deepEqual(triggers.map((t) => t.tgname), [`${table}_append_only`, `${table}_no_truncate`], table);
  }
});
