// Run: node --test supabase/migrations/tests/grade_assessment_target_expand.test.mjs
// Real-Postgres (PGlite) proof of 20261120160000_grade_assessment_target_expand.sql on top of the
// REAL preceding migrations: 20261110081422_assessment_policy_definition_versions.sql (definition
// identity, append-only definition guard) and 20261110124413_01_academic_publication.sql (the five
// grade-lifecycle tables). A grade row may target a DEFINED assessment (BP-ASSESSMENT-DEFINE-001)
// or a legacy assessments row of the same tenant and school, any other id is refused, a referenced
// target cannot be deleted, and the replacement integrity keeps the FK's row-lock behaviour
// (the check takes FOR KEY SHARE on the referenced row, held to commit; the delete guard runs only
// after the deleting session has the row lock, so it sees a grade insert that committed meanwhile).
// feature-02 line 190 expand step.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const T1 = '10000000-0000-4000-8000-000000000001';
const T2 = '10000000-0000-4000-8000-000000000002';
const S1 = '70000000-0000-4000-8000-000000000001';
const S1B = '70000000-0000-4000-8000-000000000002';
const S2 = '70000000-0000-4000-8000-000000000003';
const TERM1 = '80000000-0000-4000-8000-000000000001';
const TERM2 = '80000000-0000-4000-8000-000000000002';
const SUBJ1 = '90000000-0000-4000-8000-000000000001';
const SUBJ2 = '90000000-0000-4000-8000-000000000002';
const CLASS1 = 'c0000000-0000-4000-8000-000000000001';
const CLASS1B = 'c0000000-0000-4000-8000-000000000002';
const CLASS2 = 'c0000000-0000-4000-8000-000000000003';
const STU = '60000000-0000-4000-8000-000000000001';
const DEF = 'd0000000-0000-4000-8000-000000000001';
const DEF_T2 = 'd0000000-0000-4000-8000-000000000002';
const DEF_S1B = 'd0000000-0000-4000-8000-000000000003';
const LEGACY = 'a0000000-0000-4000-8000-000000000001';
const FREE = 'a0000000-0000-4000-8000-000000000002';
const UNKNOWN = 'f0000000-0000-4000-8000-000000000009';
const ACTOR = '40000000-0000-4000-8000-000000000001';

// Parent tables carry only the columns the real preceding migrations reference; the definition and
// grade tables themselves are created by those migrations, never by this fixture.
const base = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  ALTER ROLE service_role BYPASSRLS;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    type text NOT NULL DEFAULT 'school', is_active boolean NOT NULL DEFAULT true, archived_at timestamptz,
    CONSTRAINT organizations_id_tenant_key UNIQUE (id, tenant_id));
  CREATE TABLE public.terms (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.subjects (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.classes (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL);
  CREATE TABLE public.students (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.assessments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    class_section_id uuid REFERENCES public.classes(id), max_marks integer);
  CREATE TABLE public.grading_systems (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id), grade_ranges jsonb);
  INSERT INTO public.tenants VALUES ('${T1}'), ('${T2}');
  INSERT INTO public.organizations (id, tenant_id) VALUES
    ('${S1}','${T1}'), ('${S1B}','${T1}'), ('${S2}','${T2}');
  INSERT INTO public.terms VALUES ('${TERM1}','${T1}'), ('${TERM2}','${T2}');
  INSERT INTO public.subjects VALUES ('${SUBJ1}','${T1}'), ('${SUBJ2}','${T2}');
  INSERT INTO public.classes VALUES
    ('${CLASS1}','${T1}','${S1}'), ('${CLASS1B}','${T1}','${S1B}'), ('${CLASS2}','${T2}','${S2}');
  INSERT INTO public.students VALUES ('${STU}','${T1}');
  INSERT INTO public.assessments (id, tenant_id, class_section_id, max_marks) VALUES
    ('${LEGACY}','${T1}','${CLASS1}',20);
`;

const definitionRows = `
  INSERT INTO public.assessment_definitions
    (id, tenant_id, organization_id, period_id, subject_id, cohort_id, component_key, created_by) VALUES
    ('${DEF}','${T1}','${S1}','${TERM1}','${SUBJ1}','${CLASS1}','test','${ACTOR}'),
    ('${DEF_T2}','${T2}','${S2}','${TERM2}','${SUBJ2}','${CLASS2}','test','${ACTOR}'),
    ('${DEF_S1B}','${T1}','${S1B}','${TERM1}','${SUBJ1}','${CLASS1B}','test','${ACTOR}');
`;

const read = (name) => readFile(join(dir, name), 'utf8');

const opened = [];
after(async () => {
  for (const db of opened) await db.close();
});

/** The real schema: definition identity (with its append-only guard), the grade lifecycle, expand. */
async function freshDb({ applyExpand = true } = {}) {
  const db = new PGlite();
  opened.push(db);
  await db.exec(base);
  await db.exec(await read('20261110081422_assessment_policy_definition_versions.sql'));
  await db.exec(definitionRows);
  await db.exec(await read('20261110124413_01_academic_publication.sql'));
  if (applyExpand) {
    await db.exec(await read('20261120160000_grade_assessment_target_expand.sql'));
  }
  return db;
}

const draft = (db, assessment, tenant = T1, org = S1, version = 1) =>
  db.query(
    `INSERT INTO public.grade_versions (tenant_id, organization_id, assessment_id, learner_id, version, state, source,
       value, max_value, acted_by, intent_id) VALUES ($1,$2,$3,$4,$5,'DRAFT','PORTAL',10,20,$6,gen_random_uuid())`,
    [tenant, org, assessment, STU, version, ACTOR],
  );

test('BP-ASSESSMENT-DEFINE-001 grade target: a defined assessment id is accepted by grade_versions', async () => {
  const db = await freshDb();
  await draft(db, DEF);
  const { rows } = await db.query(`SELECT count(*)::int AS n FROM public.grade_versions WHERE assessment_id = $1`, [DEF]);
  assert.equal(rows[0].n, 1);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: a legacy assessments id is still accepted, scoped by the real leaf backfill', async () => {
  const db = await freshDb();
  await draft(db, LEGACY);
  const { rows } = await db.query(
    `SELECT organization_id FROM public.assessments WHERE id = $1`,
    [LEGACY],
  );
  assert.equal(rows[0].organization_id, S1); // 20261110081422 backfilled the leaf from class_section_id
});

test('BP-ASSESSMENT-DEFINE-001 grade target: an unknown id is refused', async () => {
  const db = await freshDb();
  await assert.rejects(draft(db, UNKNOWN), /not a gradable target/);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: a foreign-tenant or sibling-school definition id is refused', async () => {
  const db = await freshDb();
  await assert.rejects(draft(db, DEF_T2), /not a gradable target/);
  await assert.rejects(draft(db, DEF_S1B), /not a gradable target/);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: all five grade-lifecycle tables enforce the target', async () => {
  const db = await freshDb();
  const { rows } = await db.query(
    `SELECT c.relname, t.tgtype & 2 AS is_before, t.tgdeferrable
       FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      WHERE t.tgname = 'grade_target_exists' ORDER BY 1`,
  );
  assert.deepEqual(
    rows.map((r) => r.relname),
    ['grade_appeals', 'grade_conflicts', 'grade_current_projections', 'grade_publications', 'grade_versions'],
  );
  // A constraint trigger: AFTER (is_before = 0) and DEFERRABLE INITIALLY IMMEDIATE.
  for (const row of rows) {
    assert.equal(row.is_before, 0);
    assert.equal(row.tgdeferrable, true);
  }
  await assert.rejects(
    db.query(
      `INSERT INTO public.grade_current_projections (tenant_id, organization_id, assessment_id, learner_id, current_version_id)
       VALUES ($1,$2,$3,$4,gen_random_uuid())`,
      [T1, S1, UNKNOWN, STU],
    ),
    /not a gradable target|violates|null value/,
  );
});

test('BP-ASSESSMENT-DEFINE-001 grade target: the real append-only guard refuses every definition delete, referenced or not', async () => {
  const db = await freshDb();
  await draft(db, DEF);
  // 20261110081422's assessment_definitions_no_update (BEFORE UPDATE OR DELETE) fires first, so the
  // grade-target delete guard on this table is unreachable today and stays as defence-in-depth.
  await assert.rejects(
    db.query(`DELETE FROM public.assessment_definitions WHERE id = $1`, [DEF]),
    /append-only/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.assessment_definitions WHERE id = $1`, [DEF_S1B]),
    /append-only/,
  );
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM public.assessment_definitions`,
  );
  assert.equal(rows[0].n, 3);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: a referenced legacy assessment delete is refused and nothing is removed', async () => {
  const db = await freshDb();
  await draft(db, LEGACY);
  await assert.rejects(
    db.query(`DELETE FROM public.assessments WHERE id = $1`, [LEGACY]),
    /referenced by grade history/,
  );
  const { rows } = await db.query(`SELECT count(*)::int AS n FROM public.assessments WHERE id = $1`, [LEGACY]);
  assert.equal(rows[0].n, 1);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: an unreferenced legacy assessment still deletes', async () => {
  const db = await freshDb();
  await draft(db, LEGACY);
  await db.query(
    `INSERT INTO public.assessments (id, tenant_id, class_section_id, max_marks)
     VALUES ('${FREE}', $1, $2, 20)`,
    [T1, CLASS1],
  );
  await db.query(`DELETE FROM public.assessments WHERE id = $1`, [FREE]);
  const { rows } = await db.query(`SELECT count(*)::int AS n FROM public.assessments WHERE id = $1`, [FREE]);
  assert.equal(rows[0].n, 0);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: the FK row-lock shape is kept (FOR KEY SHARE check, BEFORE DELETE guard)', async () => {
  const db = await freshDb();
  const fn = await db.query(
    `SELECT prosrc, prosecdef FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'bpa_grade_target_exists'`,
  );
  // One lock per store it admits: a concurrent DELETE of the referenced row blocks on it, like a FK.
  assert.equal((fn.rows[0].prosrc.match(/FOR KEY SHARE/g) ?? []).length, 2);
  // The locking clause needs UPDATE; the writing role holds only SELECT + INSERT, so the owner locks.
  assert.equal(fn.rows[0].prosecdef, true);
  const triggers = await db.query(
    `SELECT c.relname, pg_get_triggerdef(t.oid) AS def
       FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      WHERE t.tgname = 'grade_target_delete_guard' ORDER BY c.relname`,
  );
  assert.deepEqual(triggers.rows.map((r) => r.relname), ['assessment_definitions', 'assessments']);
  // BEFORE DELETE is correctly ordered: PostgreSQL takes the row's exclusive tuple lock before it
  // invokes a BEFORE ROW DELETE trigger, so the guard runs only after any wait on the FOR KEY SHARE
  // lock and its fresh statement sees the grade row that committed in the meantime.
  for (const row of triggers.rows) {
    assert.match(row.def, /BEFORE DELETE ON public\./);
  }
});

test('BP-ASSESSMENT-DEFINE-001 grade target: the backend role (SELECT + INSERT only) can insert through the locked check', async () => {
  const db = await freshDb();
  await db.exec(`
    GRANT SELECT, INSERT ON public.grade_versions TO service_role;
    GRANT SELECT ON public.assessment_definitions, public.assessments TO service_role;
    SET ROLE service_role;`);
  await draft(db, DEF);
  await db.exec('RESET ROLE');
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM public.grade_versions WHERE assessment_id = $1`,
    [DEF],
  );
  assert.equal(rows[0].n, 1);
});

test('BP-ASSESSMENT-DEFINE-001 grade target: without the expand the definition id is still refused', async () => {
  const db = await freshDb({ applyExpand: false });
  await assert.rejects(draft(db, DEF), /foreign key|violates/);
});
