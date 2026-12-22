// Runs against the repository that holds this file. In-process PGlite only. For each database guard of
// the delivery policy table: show the refusal, remove the guard inside a rolled-back
// transaction (the committed migration is never edited), show the statement now
// succeeds, and show the refusal again.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const TABLE = 'public.report_card_delivery_policy_versions';
const T = '10000000-0000-4000-8000-000000000001';
const O = '20000000-0000-4000-8000-000000000001';
const A = '30000000-0000-4000-8000-000000000001';
const S = '30000000-0000-4000-8000-000000000002';

const ROOT = resolve(import.meta.dirname, '../..');
const { db, files, failures } = await replayChain(resolve(ROOT, 'supabase/migrations'));
try {
  console.log(`PGLITE_REPLAY: ${files.length} migrations, ${failures.length} recorded substrate failures`);
  await db.query(`INSERT INTO tenants (id,name,type,slug,country_code) VALUES ($1,'Synthetic school','school','guard-proof','KE')`, [T]);
  await db.exec('BEGIN');
  await db.query(`INSERT INTO organizations (id,tenant_id,name,type) VALUES ($1,$2,'Synthetic leaf','school')`, [O, T]);
  await db.query(`INSERT INTO schools (tenant_id,organization_id,name) VALUES ($1,$2,'Synthetic leaf')`, [T, O]);
  await db.exec('COMMIT');
  const insert = (version, publisher, to) => `INSERT INTO ${TABLE}
    (tenant_id,organization_id,version_no,intent_id,intent_digest,channels,recipient_relationships,effective_from,effective_to,prepared_by,published_by,reason,evidence,provenance)
    VALUES ('${T}','${O}',${version},gen_random_uuid(),repeat('a',64),ARRAY['email'],ARRAY['guardian'],'2027-01-01',${to},'${S}','${publisher}','r','e','p')`;
  await db.exec(insert(1, A, 'NULL'));

  const guards = [
    ['update refused', `UPDATE ${TABLE} SET reason='x'`, /append_only/, `DROP TRIGGER report_card_delivery_policy_append_only ON ${TABLE}`],
    ['delete refused', `DELETE FROM ${TABLE}`, /append_only/, `DROP TRIGGER report_card_delivery_policy_append_only ON ${TABLE}`],
    ['truncate refused', `TRUNCATE ${TABLE}`, /append_only/, `DROP TRIGGER report_card_delivery_policy_no_truncate ON ${TABLE}`],
    ['preparer differs from publisher', insert(2, S, 'NULL'), /independent_ck/, `ALTER TABLE ${TABLE} DROP CONSTRAINT report_card_delivery_policy_independent_ck`],
    ['window ends after it starts', insert(3, A, "'2026-01-01'"), /window_ck/, `ALTER TABLE ${TABLE} DROP CONSTRAINT report_card_delivery_policy_window_ck`],
    // The replay substrate gives client roles no schema USAGE, which would refuse every table
    // for the wrong reason: grant it first, so only the table privilege is under test.
    ['direct client read refused', `SELECT * FROM ${TABLE}`, /permission denied for table/, `GRANT SELECT ON ${TABLE} TO authenticated`, 'authenticated'],
  ];
  for (const [name, statement, refusal, removal, role] of guards) {
    const attempt = async (before) => {
      await db.exec('BEGIN');
      try {
        if (role) await db.exec(`GRANT USAGE ON SCHEMA public TO ${role}`);
        if (before) await db.exec(before);
        if (role) await db.exec(`SET LOCAL ROLE ${role}`);
        await db.exec(statement);
        return 'statement succeeded';
      } catch (error) {
        return error.message;
      } finally {
        await db.exec('ROLLBACK');
      }
    };
    const first = await attempt();
    assert.match(first, refusal);
    const removed = await attempt(removal);
    assert.equal(removed, 'statement succeeded', `${name}: removing the guard must change the outcome`);
    const restored = await attempt();
    assert.match(restored, refusal);
    console.log(JSON.stringify({ guard: name, red: `without the guard: ${removed}`, green: `with the guard: ${restored}` }));
  }
  console.log(`PGLITE_GUARD_MUTATIONS_PASS: ${guards.length} guards`);
} finally {
  await db.close();
}
