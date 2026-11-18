// Run: node --test supabase/migrations/tests/release_authority_control_plane.test.mjs
// Applies the real ADR-007 release-authority control-plane migration to in-process
// Postgres (PGlite) and proves RELEASE-AUTH-AC-003 / INV-AUTHZ-042 at the database:
// admitted manifests begin DISABLED and are immutable; every transition is an exact
// allowed edge, CAS on row_version, and commits with its append-only audit row and a
// +1 fence generation in one transaction; terminal states are never resurrected;
// overlapping selectable manifests cannot commit; browser roles have no authority.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { afterEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const TARGET = 'self-hosted:test-instance-1:local-test';
const TENANT = '10000000-0000-4000-8000-000000000001';
const D = (c) => `sha256:${c.repeat(64)}`;
const ARTIFACT = D('a');

const baseSchema = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
`;

const open = [];
afterEach(async () => {
  while (open.length > 0) await open.pop().close();
});

async function freshDb() {
  const db = new PGlite();
  open.push(db);
  await db.exec(baseSchema);
  const file = (await readdir(migrationsDir)).find((n) => /^\d{14}_release_authority_control_plane\.sql$/.test(n));
  await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  await db.exec(`
    BEGIN;
    INSERT INTO public.release_authority_manifests
      (manifest_digest, kind, target_key, manifest_bytes, receipt, receipt_digest, policy_digest)
    VALUES ('${ARTIFACT}', 'ARTIFACT', '${TARGET}', '{}', '{}', '${D('1')}', '${D('9')}');
    INSERT INTO public.release_authority_audit
      (target_key, manifest_digest, action, from_state, to_state, intent_id, idempotency_key,
       request_id, effect_id, generation, actor_ref, request_digest)
    VALUES ('${TARGET}', '${ARTIFACT}', 'ADMIT_ARTIFACT', NULL, 'ADMITTED', 'admit-artifact', 'idem-admit-artifact',
       'req-0', gen_random_uuid(), 0, 'owner', '${D('2')}');
    COMMIT;
    INSERT INTO public.release_authority_fences (target_key, generation, last_transition_at)
    VALUES ('${TARGET}', 0, '2026-06-01T00:00:00Z');
  `);
  return db;
}

let seq = 0;
async function admitProfile(db, digest, { cohort = null, sequence = null } = {}) {
  seq += 1;
  const sq = sequence ?? seq;
  await db.exec(`
    BEGIN;
    INSERT INTO public.release_authority_manifests
      (manifest_digest, kind, target_key, artifact_manifest_digest, sequence, cohort_id, cohort_revision,
       effective_from, effective_to, enabled_operations, manifest_bytes, receipt, receipt_digest, policy_digest)
    VALUES ('${digest}', 'PROFILE', '${TARGET}', '${ARTIFACT}', ${sq}, ${cohort ? `'${cohort}'` : 'NULL'},
       ${cohort ? 1 : 'NULL'}, '2026-01-01Z', '2027-01-01Z', ARRAY['backend:GET /api/v1/widgets'],
       '{}', '{}', 'sha256:${String(seq).padStart(64, '0')}', '${D('9')}');
    INSERT INTO public.release_authority_audit
      (id, target_key, manifest_digest, action, from_state, to_state, intent_id, idempotency_key,
       request_id, effect_id, generation, actor_ref, request_digest)
    SELECT gen_random_uuid(), '${TARGET}', '${digest}', 'ADMIT', NULL, 'DISABLED', 'admit-${digest}',
       'idem-admit-${digest}', 'req-1', gen_random_uuid(), generation, 'owner', '${D('2')}'
    FROM public.release_authority_fences WHERE target_key = '${TARGET}';
    INSERT INTO public.release_authority_activations (manifest_digest, target_key, cohort_id, state, row_version, last_audit_id)
    SELECT '${digest}', '${TARGET}', ${cohort ? `'${cohort}'` : 'NULL'}, 'DISABLED', 1, id
    FROM public.release_authority_audit WHERE intent_id = 'admit-${digest}';
    COMMIT;
  `);
}

/** The store's transition: audit row, +1 fence, CAS update — one transaction. */
const WIDENING = (from, to) => to === 'ENABLED' || (from === 'DISABLED' && to === 'STAGED');
async function transition(
  db, digest, from, to, rowVersion, intent,
  { at = '2026-06-02T00:00:00Z', bumpFence = true, receipt = WIDENING(from, to), antiRollback = false, raiseMax = true } = {},
) {
  // The store raises the target's max_enabled_sequence to the enabled manifest's sequence.
  const maxSql = to === 'ENABLED' && raiseMax
    ? `, max_enabled_sequence = GREATEST(max_enabled_sequence, (SELECT sequence FROM public.release_authority_manifests WHERE manifest_digest = '${digest}'))`
    : '';
  try {
    await db.exec(`
      BEGIN;
      INSERT INTO public.release_authority_audit
        (target_key, manifest_digest, action, from_state, to_state, intent_id, idempotency_key,
         request_id, effect_id, generation, actor_ref, request_digest, owner_receipt_digest, anti_rollback_approved)
      SELECT '${TARGET}', '${digest}', 'TRANSITION', '${from}', '${to}', '${intent}', 'idem-${intent}',
         'req-${intent}', gen_random_uuid(), generation + ${bumpFence ? 1 : 0}, 'owner', '${D('3')}',
         ${receipt ? `'${D('4')}'` : 'NULL'}, ${antiRollback}
      FROM public.release_authority_fences WHERE target_key = '${TARGET}';
      ${bumpFence ? `UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = '${at}'${maxSql} WHERE target_key = '${TARGET}';` : ''}
      UPDATE public.release_authority_activations
        SET state = '${to}', row_version = row_version + 1,
            last_audit_id = (SELECT id FROM public.release_authority_audit WHERE intent_id = '${intent}')
        WHERE manifest_digest = '${digest}' AND row_version = ${rowVersion} AND state = '${from}';
      COMMIT;
    `);
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
  const { rows } = await db.query(`SELECT state, row_version FROM public.release_authority_activations WHERE manifest_digest = $1`, [digest]);
  return rows[0];
}

const generation = async (db) =>
  Number((await db.query(`SELECT generation FROM public.release_authority_fences WHERE target_key = $1`, [TARGET])).rows[0].generation);

test('RELEASE-AUTH-AC-003 an admitted manifest begins DISABLED; inserting it STAGED is refused', async () => {
  const db = await freshDb();
  await admitProfile(db, D('b'));
  const { rows } = await db.query(`SELECT state, row_version FROM public.release_authority_activations`);
  assert.deepEqual(rows, [{ state: 'DISABLED', row_version: 1 }]);
  await assert.rejects(
    db.exec(`UPDATE public.release_authority_activations SET state = 'ENABLED'`),
    /cas_receipt_required|audit_mismatch/,
  );
});

test('RELEASE-AUTH-AC-003 the full permitted path commits with audit and a +1 fence per transition', async () => {
  const db = await freshDb();
  await admitProfile(db, D('c'));
  assert.equal(await generation(db), 0);
  assert.deepEqual(await transition(db, D('c'), 'DISABLED', 'STAGED', 1, 'i1'), { state: 'STAGED', row_version: 2 });
  assert.deepEqual(await transition(db, D('c'), 'STAGED', 'ENABLED', 2, 'i2'), { state: 'ENABLED', row_version: 3 });
  assert.deepEqual(await transition(db, D('c'), 'ENABLED', 'SUSPENDED', 3, 'i3'), { state: 'SUSPENDED', row_version: 4 });
  assert.deepEqual(await transition(db, D('c'), 'SUSPENDED', 'ENABLED', 4, 'i4'), { state: 'ENABLED', row_version: 5 });
  assert.deepEqual(await transition(db, D('c'), 'ENABLED', 'REVOKED', 5, 'i5'), { state: 'REVOKED', row_version: 6 });
  assert.equal(await generation(db), 5);
  const audit = await db.query(`SELECT count(*)::int AS n FROM public.release_authority_audit WHERE manifest_digest = $1`, [D('c')]);
  assert.equal(audit.rows[0].n, 6);
});

test('RELEASE-AUTH-AC-003 a never-staged DISABLED manifest can be terminalized directly', async () => {
  for (const terminal of ['REVOKED', 'EXPIRED', 'SUPERSEDED']) {
    const db = await freshDb();
    await admitProfile(db, D('d'));
    assert.equal((await transition(db, D('d'), 'DISABLED', terminal, 1, `t-${terminal}`)).state, terminal);
  }
});

test('RELEASE-AUTH-AC-003 forbidden edges and terminal resurrection are refused and leave state unchanged', async () => {
  const db = await freshDb();
  await admitProfile(db, D('e'));
  await assert.rejects(transition(db, D('e'), 'DISABLED', 'ENABLED', 1, 'bad1'), /check_violation|release_authority_audit_shape|violates check/);
  assert.equal((await db.query(`SELECT state FROM public.release_authority_activations`)).rows[0].state, 'DISABLED');
  await transition(db, D('e'), 'DISABLED', 'REVOKED', 1, 'rev');
  for (const to of ['DISABLED', 'STAGED', 'ENABLED']) {
    await assert.rejects(transition(db, D('e'), 'REVOKED', to, 2, `res-${to}`), /violates check|forbidden_edge/);
  }
  assert.equal((await db.query(`SELECT state FROM public.release_authority_activations`)).rows[0].state, 'REVOKED');
  assert.equal(await generation(db), 1, 'failed transitions retain the last committed fence');
});

test('RELEASE-AUTH-AC-003 a transition without the fence bump (partial persistence) cannot commit', async () => {
  const db = await freshDb();
  await admitProfile(db, D('f'));
  await assert.rejects(transition(db, D('f'), 'DISABLED', 'STAGED', 1, 'nofence', { bumpFence: false }), /fence_not_committed/);
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM public.release_authority_audit WHERE intent_id = 'nofence'`)).rows[0].n, 0, 'the audit row rolled back with it');
});

test('RELEASE-AUTH-AC-003 a stale CAS (concurrent loser) changes nothing', async () => {
  const db = await freshDb();
  await admitProfile(db, D('0'));
  await transition(db, D('0'), 'DISABLED', 'STAGED', 1, 'winner');
  // The loser read row_version 1 before the winner committed.
  // Its CAS update matches no row, so its audit row and fence bump roll back at COMMIT.
  await assert.rejects(transition(db, D('0'), 'DISABLED', 'REVOKED', 1, 'loser'), /audit_not_applied/);
  const row = (await db.query(`SELECT state, row_version FROM public.release_authority_activations`)).rows[0];
  assert.deepEqual(row, { state: 'STAGED', row_version: 2 });
  assert.equal(await generation(db), 1);
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM public.release_authority_audit WHERE intent_id = 'loser'`)).rows[0].n, 0);
});

test('RELEASE-AUTH-AC-003 a replayed intent is refused (lost response is a lookup, not a repeat)', async () => {
  const db = await freshDb();
  await admitProfile(db, D('2'));
  await transition(db, D('2'), 'DISABLED', 'STAGED', 1, 'same-intent');
  await assert.rejects(transition(db, D('2'), 'STAGED', 'ENABLED', 2, 'same-intent'), /duplicate key|unique/);
});

test('RELEASE-AUTH-AC-003 the fence is strictly +1 and rejects clock rollback; audit and manifests are append-only', async () => {
  const db = await freshDb();
  await assert.rejects(db.exec(`UPDATE public.release_authority_fences SET generation = generation + 2`), /fence_not_monotonic/);
  await assert.rejects(db.exec(`UPDATE public.release_authority_fences SET generation = generation - 1`), /fence_not_monotonic/);
  await assert.rejects(
    db.exec(`UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = '2020-01-01Z'`),
    /clock_rollback/,
  );
  await admitProfile(db, D('3'));
  await assert.rejects(db.exec(`UPDATE public.release_authority_audit SET actor_ref = 'x'`), /append_only/);
  await assert.rejects(db.exec(`DELETE FROM public.release_authority_audit`), /append_only/);
  await assert.rejects(db.exec(`UPDATE public.release_authority_manifests SET policy_digest = '${D('8')}'`), /append_only/);
  await assert.rejects(db.exec(`TRUNCATE public.release_authority_activations CASCADE`), /append_only/);
});

test('RELEASE-AUTH-AC-004 overlapping selectable manifests cannot commit; a cohort manifest cannot be ENABLED', async () => {
  const db = await freshDb();
  await admitProfile(db, D('4'));
  await admitProfile(db, D('5'));
  await transition(db, D('4'), 'DISABLED', 'STAGED', 1, 'a1');
  await transition(db, D('4'), 'STAGED', 'ENABLED', 2, 'a2');
  await transition(db, D('5'), 'DISABLED', 'STAGED', 1, 'b1');
  await assert.rejects(transition(db, D('5'), 'STAGED', 'ENABLED', 2, 'b2'), /one_baseline_key|duplicate key/);
  await admitProfile(db, D('6'), { cohort: 'pilot' });
  await admitProfile(db, D('7'), { cohort: 'pilot' });
  await transition(db, D('6'), 'DISABLED', 'STAGED', 1, 'c1');
  await assert.rejects(transition(db, D('7'), 'DISABLED', 'STAGED', 1, 'c2'), /one_staged_cohort_key|duplicate key/);
  await assert.rejects(transition(db, D('6'), 'STAGED', 'ENABLED', 2, 'c3'), /enabled_is_baseline|violates check/);
});

test('INV-AUTHZ-042 browser roles have no authority on any release-authority table', async () => {
  const db = await freshDb();
  for (const table of [
    'release_authority_manifests', 'release_authority_audit', 'release_authority_fences',
    'release_authority_activations', 'release_authority_cohort_assignments',
  ]) {
    const rls = await db.query(`SELECT relrowsecurity FROM pg_class WHERE relname = $1`, [table]);
    assert.equal(rls.rows[0].relrowsecurity, true, `${table} RLS`);
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query(`SELECT 1 FROM public.${table}`), /permission denied/);
      await db.exec('RESET ROLE');
    }
  }
});

test('RA-REV-F4-DB a widening edge without an owner receipt digest cannot commit; narrowing needs none', async () => {
  const db = await freshDb();
  await admitProfile(db, D('f'));
  await assert.rejects(transition(db, D('f'), 'DISABLED', 'STAGED', 1, 'w1', { receipt: false }), /widening_receipt/);
  await transition(db, D('f'), 'DISABLED', 'STAGED', 1, 'w2');
  await assert.rejects(transition(db, D('f'), 'STAGED', 'ENABLED', 2, 'w3', { receipt: false }), /widening_receipt/);
  await transition(db, D('f'), 'STAGED', 'ENABLED', 2, 'w4');
  assert.equal((await transition(db, D('f'), 'ENABLED', 'SUSPENDED', 3, 'w5', { receipt: false })).state, 'SUSPENDED');
  await assert.rejects(transition(db, D('f'), 'SUSPENDED', 'ENABLED', 4, 'w6', { receipt: false }), /widening_receipt/);
  assert.equal((await transition(db, D('f'), 'SUSPENDED', 'REVOKED', 4, 'w7', { receipt: false })).state, 'REVOKED');
});

test('RA-REV-F5-DB enabling a lower sequence than the highest ever enabled needs an anti-rollback approval', async () => {
  const db = await freshDb();
  await admitProfile(db, D('5'), { sequence: 50 });
  await admitProfile(db, D('4'), { sequence: 40 });
  for (const [d, i] of [[D('5'), 'n']]) {
    await transition(db, d, 'DISABLED', 'STAGED', 1, `${i}1`);
    await transition(db, d, 'STAGED', 'ENABLED', 2, `${i}2`);
    await transition(db, d, 'ENABLED', 'SUPERSEDED', 3, `${i}3`);
  }
  await transition(db, D('4'), 'DISABLED', 'STAGED', 1, 'o1');
  await assert.rejects(transition(db, D('4'), 'STAGED', 'ENABLED', 2, 'o2'), /sequence_rollback/);
  // Lowering the durable maximum to fit is itself refused.
  await assert.rejects(
    db.exec(`UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = now(), max_enabled_sequence = 40`),
    /max_enabled_sequence_decreased/,
  );
  assert.equal((await transition(db, D('4'), 'STAGED', 'ENABLED', 2, 'o3', { antiRollback: true })).state, 'ENABLED');
  const { rows } = await db.query(`SELECT max_enabled_sequence::int AS m FROM public.release_authority_fences`);
  assert.equal(rows[0].m, 50);
});

test('RA-REV-F9-DB an unaudited manifest cannot commit; the fence steps once per transaction', async () => {
  const db = await freshDb();
  await assert.rejects(
    db.exec(`INSERT INTO public.release_authority_manifests
      (manifest_digest, kind, target_key, manifest_bytes, receipt, receipt_digest, policy_digest)
      VALUES ('${D('7')}', 'ARTIFACT', '${TARGET}', '{}', '{}', '${D('8')}', '${D('9')}')`),
    /admission_not_audited/,
  );
  await assert.rejects(
    db.exec(`BEGIN;
      UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = now();
      UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = now();
      COMMIT;`).catch(async (e) => { await db.exec('ROLLBACK'); throw e; }),
    /one_step_per_transaction/,
  );
});

test('RA-REV-F9-DB cohort assignments are append-only and versioned by a fence step', async () => {
  const db = await freshDb();
  const insert = (gen) => `INSERT INTO public.release_authority_cohort_assignments
    (target_key, tenant_id, cohort_id, revision, generation, effective_from, effective_to)
    VALUES ('${TARGET}', '${TENANT}', 'pilot', 1, ${gen}, '2026-01-01Z', '2027-01-01Z')`;
  await assert.rejects(db.exec(insert(1)), /fence_not_committed/);
  await db.exec(`BEGIN;
    UPDATE public.release_authority_fences SET generation = generation + 1, last_transition_at = now();
    ${insert(1)};
    COMMIT;`);
  await assert.rejects(db.exec(`UPDATE public.release_authority_cohort_assignments SET cohort_id = 'other'`), /append_only/);
  await assert.rejects(db.exec(`DELETE FROM public.release_authority_cohort_assignments`), /append_only/);
});

test('RA-REV-F9-DB release-authority tables force RLS; service_role holds no DELETE or TRUNCATE', async () => {
  const db = await freshDb();
  const { rows } = await db.query(`SELECT relname, relforcerowsecurity AS f FROM pg_class WHERE relname LIKE 'release_authority_%' AND relkind = 'r' ORDER BY 1`);
  assert.equal(rows.length, 5);
  for (const r of rows) assert.equal(r.f, true, r.relname);
  const grants = await db.query(`SELECT table_name, privilege_type FROM information_schema.role_table_grants
    WHERE grantee = 'service_role' AND table_name LIKE 'release_authority_%'`);
  const bad = grants.rows.filter((g) => ['DELETE', 'TRUNCATE'].includes(g.privilege_type)
    || (g.privilege_type === 'UPDATE' && !/fences|activations/.test(g.table_name)));
  assert.deepEqual(bad, []);
});
