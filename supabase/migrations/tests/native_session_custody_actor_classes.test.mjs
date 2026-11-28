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
const here = dirname(fileURLToPath(import.meta.url));
const migrations = join(here, '..');
const FILE = '20261128172000_native_session_custody_actor_classes.sql';
const TABLE = 'public.native_session_custody_events';

const run = replayChain(migrations);
after(async () => (await run).db.close());

async function insert(db, event, outcome, actor) {
  try {
    await db.query(
      `INSERT INTO ${TABLE} (tenant_id, user_id, session_id, event, outcome, actor_class)
       VALUES (NULL, NULL, gen_random_uuid(), $1, $2, $3)`,
      [event, outcome, actor],
    );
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

test('every actor class admitted before is still admitted', async () => {
  const { db } = await run;
  for (const [event, outcome, actor] of [
    ['BIND', 'ACCEPTED', 'NATIVE_SESSION_HOLDER'],
    ['CAPABILITY_REVOKE', 'REJECTED', 'CAPABILITY_PRESENTER'],
    ['DEVICE_SESSION_REVOKE', 'REJECTED', 'SESSION_OWNER'],
    ['PROVIDER_REVOCATION', 'INDETERMINATE', 'IDENTITY_PROVIDER'],
  ]) assert.equal(await insert(db, event, outcome, actor), null, actor);
});

test('the two new classes record only an accepted device-session revoke', async () => {
  const { db } = await run;
  for (const actor of ['TENANT_ADMINISTRATOR', 'SERVER_POLICY']) {
    assert.equal(await insert(db, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', actor), null, actor);
    for (const [event, outcome] of [
      ['DEVICE_SESSION_REVOKE', 'REJECTED'],
      ['BIND', 'ACCEPTED'],
      ['LOGOUT', 'ACCEPTED'],
      ['CAPABILITY_REVOKE', 'ACCEPTED'],
      ['PROVIDER_REVOCATION', 'ACCEPTED'],
    ]) {
      const refused = await insert(db, event, outcome, actor);
      assert.match(refused ?? '', /native_session_custody_events_admin_actor_check/, `${actor} ${event} ${outcome}`);
    }
  }
});

test('the actor set stays closed', async () => {
  const { db } = await run;
  for (const actor of ['ADMIN', 'SUPERUSER', 'tenant_administrator', '']) {
    const refused = await insert(db, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', actor);
    assert.match(refused ?? '', /native_session_custody_events_actor_check/, actor);
  }
});

test('append-only, RLS, policy and grants are unchanged', async () => {
  const { db } = await run;
  for (const sql of [`UPDATE ${TABLE} SET outcome = 'REJECTED'`, `DELETE FROM ${TABLE}`, `TRUNCATE ${TABLE}`]) {
    await assert.rejects(db.exec(sql), /native_session_custody_events\.append_only/, sql);
  }
  const { rows: [rel] } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = '${TABLE}'::regclass`,
  );
  assert.equal(rel.relrowsecurity, true);
  const { rows: policies } = await db.query(
    `SELECT policyname, qual, with_check FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'native_session_custody_events'`,
  );
  assert.deepEqual(policies, [
    { policyname: 'native_session_custody_events_deny_direct', qual: 'false', with_check: 'false' },
  ]);
  const { rows: grants } = await db.query(
    `SELECT grantee, privilege_type FROM information_schema.role_table_grants
      WHERE table_schema = 'public' AND table_name = 'native_session_custody_events'
        AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
      ORDER BY grantee, privilege_type`,
  );
  assert.deepEqual(grants, [
    { grantee: 'service_role', privilege_type: 'INSERT' },
    { grantee: 'service_role', privilege_type: 'SELECT' },
  ]);
  const { rows: triggers } = await db.query(
    `SELECT tgname FROM pg_trigger WHERE tgrelid = '${TABLE}'::regclass AND NOT tgisinternal
      AND tgenabled <> 'D' ORDER BY tgname`,
  );
  assert.deepEqual(triggers.map((t) => t.tgname), [
    'native_session_custody_events_append_only',
    'native_session_custody_events_no_truncate',
  ]);
});
