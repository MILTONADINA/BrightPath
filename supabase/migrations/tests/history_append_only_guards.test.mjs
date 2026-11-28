import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// INV-TENANCY-030 (feature 14 FR-015), gate [73]: the twelve HISTORY tables are
// append-only through feature 14's own guard, on a whole-chain PGlite replay.
// A row is inserted into each table with every trigger and foreign key active
// (only the parent rows are written with session_replication_role = replica),
// then UPDATE and DELETE must raise check_violation and leave the row. The
// tenant hard-delete behaviour of the pattern is pinned, the backup-table
// index is checked, and supabase/seed.sql must apply twice.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const migrations = join(root, 'supabase', 'migrations');
const FILE = '20261127010000_history_append_only_guards.sql';
const sql = readFileSync(join(migrations, FILE), 'utf8');
const GUARD = 'bp_domain_persistence_append_only_guard';
const GUARDED = [
  'activity_results', 'alumni_regulator_correction_receipts', 'asset_receipts', 'assignment_result_reads',
  'export_disclosure_receipts', 'finance_payment_dispute_events', 'grade_conflicts', 'grade_reviews',
  'university_exam_mark_entries', 'university_exam_result_approvals', 'university_exam_result_decisions',
  'webhook_mutation_intents',
];
const HEX = 'a'.repeat(64);

const run = replayChain(migrations);
after(async () => (await run).db.close());

const DUMMY = {
  uuid: () => randomUUID(),
  text: () => 'x',
  'character varying': () => 'x',
  character: (c) => 'a'.repeat(c.character_maximum_length ?? 1),
  integer: () => 1, smallint: () => 1, bigint: () => 1, numeric: () => 1,
  boolean: () => false,
  'timestamp with time zone': () => new Date().toISOString(),
  'timestamp without time zone': () => new Date().toISOString(),
  date: () => new Date().toISOString().slice(0, 10),
  jsonb: () => '{}', json: () => '{}',
  ARRAY: () => '{}',
};

/** Insert one row: every NOT NULL column without a default gets a typed placeholder unless `values` names it. */
async function fill(db, table, values = {}) {
  const { rows } = await db.query(
    `SELECT column_name, data_type, character_maximum_length FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL
        AND is_generated = 'NEVER'`, [table]);
  const row = { ...values };
  for (const c of rows) {
    if (Object.hasOwn(row, c.column_name)) continue;
    assert.ok(DUMMY[c.data_type], `${table}.${c.column_name}: no placeholder for ${c.data_type}`);
    row[c.column_name] = DUMMY[c.data_type](c);
  }
  const cols = Object.keys(row);
  const text = `INSERT INTO public.${table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`;
  return (await db.query(text, cols.map((k) => row[k]))).rows[0];
}

/** Parent rows only: written without trigger or foreign-key enforcement. */
async function asReplica(db, fn) {
  await db.exec('SET session_replication_role = replica');
  try { return await fn(); } finally { await db.exec('SET session_replication_role = origin'); }
}

async function tenantWithSchool(db) {
  const tenant = randomUUID();
  const organization = randomUUID();
  await asReplica(db, async () => {
    await fill(db, 'tenants', { id: tenant, slug: `fixture-${tenant}` });
    await fill(db, 'organizations', { id: organization, tenant_id: tenant, type: 'school' });
  });
  return { tenant_id: tenant, organization_id: organization };
}

async function refusal(db, text, params) {
  try {
    await db.query(text, params);
  } catch (error) {
    return { code: error.code, message: error.message };
  }
  return null;
}

test('the migration is static: twelve feature-14 guard triggers and one index, no DO block or dynamic SQL', () => {
  const body = sql.replace(/^--.*$/gm, '');
  assert.doesNotMatch(body, /\bDO\b|^\s*EXECUTE\b|\bEXECUTE\s+format\b/im);
  assert.doesNotMatch(body, /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION/i, 'the feature-14 guard is reused, not redefined');
  assert.match(sql, /^-- Forward recovery: \S/m);
  const triggers = [...body.matchAll(/CREATE TRIGGER (\w+)\s+BEFORE UPDATE OR DELETE ON public\.(\w+)\s+FOR EACH ROW EXECUTE FUNCTION public\.(\w+)\(\);/g)];
  assert.deepEqual(triggers.map((m) => m[2]).sort(), [...GUARDED].sort());
  for (const [, name, table, fn] of triggers) {
    assert.equal(name, `${table}_append_only`);
    assert.equal(fn, GUARD);
  }
  assert.match(body, /CREATE INDEX IF NOT EXISTS organizations_type_backup_20261117_tenant_org_idx\s+ON public\.organizations_type_backup_20261117 \(tenant_id, organization_id\);/);
});

test('whole-chain replay applies the migration, and a second application is a no-op', async () => {
  const { db, files, failures } = await run;
  assert.ok(files.length > 600, `expected the whole chain, replayed ${files.length}`);
  assert.ok(files.includes(FILE));
  assert.deepEqual(failures, []);
  const count = async () => (await db.query(
    `SELECT count(*)::int AS n FROM pg_trigger WHERE NOT tgisinternal AND tgname = ANY($1)`,
    [GUARDED.map((t) => `${t}_append_only`)],
  )).rows[0].n;
  assert.equal(await count(), GUARDED.length);
  await db.exec(sql);
  assert.equal(await count(), GUARDED.length);
});

test('each guard is a BEFORE row trigger on UPDATE and DELETE only, running the feature-14 guard', async () => {
  const { db } = await run;
  const { rows } = await db.query(
    `SELECT c.relname AS table, t.tgname, p.proname, t.tgtype, t.tgenabled
       FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE NOT t.tgisinternal AND t.tgname = ANY($1)`, [GUARDED.map((g) => `${g}_append_only`)]);
  assert.equal(rows.length, GUARDED.length);
  for (const r of rows) {
    assert.equal(r.tgname, `${r.table}_append_only`);
    assert.equal(r.proname, GUARD);
    assert.equal(r.tgenabled, 'O');
    // tgtype bits: 1 ROW, 2 BEFORE, 4 INSERT, 8 DELETE, 16 UPDATE, 32 TRUNCATE.
    assert.equal(r.tgtype, 1 | 2 | 8 | 16, `${r.table}: ROW BEFORE DELETE|UPDATE, never INSERT`);
  }
});

test('INSERT works in every guarded table; UPDATE and DELETE raise check_violation and keep the row', async () => {
  const { db } = await run;
  const scope = await tenantWithSchool(db);
  const T = scope.tenant_id;
  const p = await asReplica(db, async () => {
    const out = {};
    out.participation = await fill(db, 'activity_participation_records', { ...scope, status: 'enrolled' });
    out.submission = await fill(db, 'alumni_regulator_submissions', { ...scope, state: 'SUBMITTED' });
    out.commitment = await fill(db, 'purchase_commitments', { ...scope, currency: 'KES' });
    out.student = await fill(db, 'students', { ...scope, current_status: 'active' });
    out.export = await fill(db, 'export_jobs', { ...scope, purpose: 'ADMINISTRATIVE_REPORT', format: 'csv', state: 'REQUESTED', request_digest: HEX });
    out.dispute = await fill(db, 'finance_payment_disputes', { ...scope, status: 'open', reason: 'fixture', semantic_digest: HEX, currency: 'KES' });
    out.assessment = await fill(db, 'assessment_definitions', scope);
    out.registration = await fill(db, 'university_exam_registrations', { tenant_id: T, status: 'registered' });
    out.result = await fill(db, 'assignment_results', { ...scope, delivery_state: 'PENDING', state: 'PUBLISHED', effect_digest: HEX });
    out.gradeVersion = await fill(db, 'grade_versions', {
      ...scope, assessment_id: out.assessment.id, learner_id: out.student.id, state: 'SUBMITTED', source: 'PORTAL', version: 1,
    });
    return out;
  });
  const rows = {};
  rows.activity_results = await fill(db, 'activity_results', { ...scope, participation_id: p.participation.id });
  rows.alumni_regulator_correction_receipts = await fill(db, 'alumni_regulator_correction_receipts', { ...scope, submission_id: p.submission.id });
  rows.asset_receipts = await fill(db, 'asset_receipts', { ...scope, commitment_id: p.commitment.id });
  rows.assignment_result_reads = await fill(db, 'assignment_result_reads', { ...scope, result_id: p.result.id, student_id: p.student.id });
  rows.export_disclosure_receipts = await fill(db, 'export_disclosure_receipts', { ...scope, export_id: p.export.id, artifact_digest: HEX });
  rows.finance_payment_dispute_events = await fill(db, 'finance_payment_dispute_events', { ...scope, dispute_id: p.dispute.id, version: 1, kind: 'opened' });
  rows.grade_conflicts = await fill(db, 'grade_conflicts', { ...scope, assessment_id: p.assessment.id, learner_id: p.student.id });
  rows.grade_reviews = await fill(db, 'grade_reviews', {
    ...scope, grade_version_id: p.gradeVersion.id, result_version_id: p.gradeVersion.id,
    kind: 'MODERATION', outcome: 'CONFIRMED', conflict_declared: false, base_version: 1,
  });
  rows.university_exam_mark_entries = await fill(db, 'university_exam_mark_entries', { tenant_id: T, registration_id: p.registration.id, mark_version: 1, mark: 50 });
  rows.university_exam_result_approvals = await fill(db, 'university_exam_result_approvals', {
    tenant_id: T, mark_id: rows.university_exam_mark_entries.id, approval_kind: 'moderation', conflict_check: 'clear',
  });
  const resultVersion = await asReplica(db, () => fill(db, 'university_exam_result_versions', {
    tenant_id: T, mark_id: rows.university_exam_mark_entries.id, result_version: 1,
  }));
  rows.university_exam_result_decisions = await fill(db, 'university_exam_result_decisions', {
    tenant_id: T, registration_id: p.registration.id, result_version_id: resultVersion.id, decision_kind: 'retake',
  });
  rows.webhook_mutation_intents = await fill(db, 'webhook_mutation_intents', scope);
  assert.deepEqual(Object.keys(rows).sort(), [...GUARDED].sort());

  for (const table of GUARDED) {
    const { id } = rows[table];
    assert.ok(id, `${table}: INSERT returned the row`);
    for (const text of [`UPDATE public.${table} SET id = id WHERE id = $1`, `DELETE FROM public.${table} WHERE id = $1`]) {
      const refused = await refusal(db, text, [id]);
      assert.deepEqual(refused, { code: '23514', message: 'domain_persistence.append_only' }, `${table}: ${text.split(' ')[0]}`);
    }
    const kept = await db.query(`SELECT count(*)::int AS n FROM public.${table} WHERE id = $1`, [id]);
    assert.equal(kept.rows[0].n, 1, `${table}: the row is unchanged`);
  }
});

test('the pattern refuses a tenant or organization hard delete that would cascade into a guarded row; nothing is deleted', async () => {
  const { db } = await run;
  // A guarded table that cascades from both parents.
  const withRow = await tenantWithSchool(db);
  const intent = await fill(db, 'webhook_mutation_intents', withRow);
  assert.deepEqual(await refusal(db, 'DELETE FROM public.organizations WHERE id = $1', [withRow.organization_id]),
    { code: '23514', message: 'domain_persistence.append_only' });
  assert.deepEqual(await refusal(db, 'DELETE FROM public.tenants WHERE id = $1', [withRow.tenant_id]),
    { code: '23514', message: 'domain_persistence.append_only' });
  const left = await db.query(
    `SELECT (SELECT count(*)::int FROM public.tenants WHERE id = $1) AS tenants,
            (SELECT count(*)::int FROM public.webhook_mutation_intents WHERE id = $2) AS intents`, [withRow.tenant_id, intent.id]);
  assert.deepEqual(left.rows[0], { tenants: 1, intents: 1 });

  // Feature 14's own history table behaves the same way: this is the accepted pattern.
  const f14 = await tenantWithSchool(db);
  await asReplica(db, () => fill(db, 'tenant_config_versions', f14));
  assert.deepEqual(await refusal(db, 'DELETE FROM public.tenants WHERE id = $1', [f14.tenant_id]),
    { code: '23514', message: 'domain_persistence.append_only' });

  // A tenant with no guarded rows still deletes, in the order the event-feed integration teardown uses
  // (organizations, then tenants). Independently of this change, a tenant delete that cascades into
  // organizations fails here: the organizations finance_materialization_generation AFTER DELETE trigger
  // re-inserts a generation row for the tenant being deleted
  // (20260826090000_finance_relation_coherence_materializations.sql).
  const empty = await tenantWithSchool(db);
  assert.equal(await refusal(db, 'DELETE FROM public.organizations WHERE id = $1', [empty.organization_id]), null);
  assert.equal(await refusal(db, 'DELETE FROM public.tenants WHERE id = $1', [empty.tenant_id]), null);
  const gone = await db.query('SELECT count(*)::int AS n FROM public.tenants WHERE id = $1', [empty.tenant_id]);
  assert.equal(gone.rows[0].n, 0);
});

test('the backup table has its (tenant_id, organization_id) access-path index', async () => {
  const { db } = await run;
  const { rows } = await db.query(`
    SELECT array(SELECT a.attname::text FROM unnest(x.indkey::int2[]) WITH ORDINALITY k(attnum, ord)
                 JOIN pg_attribute a ON a.attrelid = x.indrelid AND a.attnum = k.attnum ORDER BY k.ord) AS cols,
           t.relname AS table
      FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid JOIN pg_class t ON t.oid = x.indrelid
     WHERE i.relname = 'organizations_type_backup_20261117_tenant_org_idx'`);
  assert.deepEqual(rows, [{ cols: ['tenant_id', 'organization_id'], table: 'organizations_type_backup_20261117' }]);
});

test('supabase/seed.sql applies cleanly twice on the replayed chain', async () => {
  const { db } = await run;
  const seed = readFileSync(join(root, 'supabase', 'seed.sql'), 'utf8');
  const count = async () => (await db.query(
    `SELECT (SELECT count(*)::int FROM public.tenants) AS tenants, (SELECT count(*)::int FROM public.organizations) AS orgs,
            (SELECT count(*)::int FROM public.schools) AS schools, (SELECT count(*)::int FROM public.roles) AS roles`)).rows[0];
  await db.exec(seed);
  const first = await count();
  await db.exec(seed);
  assert.deepEqual(await count(), first, 'the second application adds nothing');
  const demo = await db.query(`SELECT count(*)::int AS n FROM public.tenants WHERE id = '11111111-1111-1111-1111-111111111111'`);
  assert.equal(demo.rows[0].n, 1);
});
