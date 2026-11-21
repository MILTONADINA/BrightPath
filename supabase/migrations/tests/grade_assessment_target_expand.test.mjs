// Run: node --test supabase/migrations/tests/grade_assessment_target_expand.test.mjs
// Real-Postgres (PGlite) proof of 20261120160000_grade_assessment_target_expand.sql on top of the
// REAL 20261110124413_01_academic_publication.sql: a grade row may target a DEFINED assessment
// (BP-ASSESSMENT-DEFINE-001) or a legacy assessments row of the same tenant and school, any other
// id is refused, and a referenced target cannot be deleted (feature-02 line 190 expand step).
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
const STU = '60000000-0000-4000-8000-000000000001';
const DEF = 'd0000000-0000-4000-8000-000000000001';
const DEF_T2 = 'd0000000-0000-4000-8000-000000000002';
const DEF_S1B = 'd0000000-0000-4000-8000-000000000003';
const LEGACY = 'a0000000-0000-4000-8000-000000000001';
const UNKNOWN = 'f0000000-0000-4000-8000-000000000009';
const ACTOR = '40000000-0000-4000-8000-000000000001';

const base = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT organizations_id_tenant_key UNIQUE (id, tenant_id));
  CREATE TABLE public.students (id uuid PRIMARY KEY);
  CREATE TABLE public.assessments (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid);
  CREATE TABLE public.assessment_definitions (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
  INSERT INTO public.tenants VALUES ('${T1}'), ('${T2}');
  INSERT INTO public.organizations VALUES ('${S1}','${T1}'), ('${S1B}','${T1}'), ('${S2}','${T2}');
  INSERT INTO public.students VALUES ('${STU}');
  INSERT INTO public.assessment_definitions VALUES
    ('${DEF}','${T1}','${S1}'), ('${DEF_T2}','${T2}','${S2}'), ('${DEF_S1B}','${T1}','${S1B}');
  INSERT INTO public.assessments VALUES ('${LEGACY}','${T1}','${S1}');
`;

const opened = [];
after(async () => {
  for (const db of opened) await db.close();
});

async function freshDb({ applyExpand = true } = {}) {
  const db = new PGlite();
  opened.push(db);
  await db.exec(base);
  await db.exec(await readFile(join(dir, '20261110124413_01_academic_publication.sql'), 'utf8'));
  if (applyExpand) {
    await db.exec(await readFile(join(dir, '20261120160000_grade_assessment_target_expand.sql'), 'utf8'));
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

test('BP-ASSESSMENT-DEFINE-001 grade target: a legacy assessments id is still accepted', async () => {
  const db = await freshDb();
  await draft(db, LEGACY);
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
    `SELECT c.relname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      WHERE t.tgname = 'grade_target_exists' ORDER BY 1`,
  );
  assert.deepEqual(
    rows.map((r) => r.relname),
    ['grade_appeals', 'grade_conflicts', 'grade_current_projections', 'grade_publications', 'grade_versions'],
  );
  await assert.rejects(
    db.query(
      `INSERT INTO public.grade_current_projections (tenant_id, organization_id, assessment_id, learner_id, current_version_id)
       VALUES ($1,$2,$3,$4,gen_random_uuid())`,
      [T1, S1, UNKNOWN, STU],
    ),
    /not a gradable target|violates|null value/,
  );
});

test('BP-ASSESSMENT-DEFINE-001 grade target: deleting a referenced definition or legacy assessment is refused', async () => {
  const db = await freshDb();
  await draft(db, DEF);
  await draft(db, LEGACY);
  await assert.rejects(db.query(`DELETE FROM public.assessment_definitions WHERE id = $1`, [DEF]), /referenced by grade history/);
  await assert.rejects(db.query(`DELETE FROM public.assessments WHERE id = $1`, [LEGACY]), /referenced by grade history/);
  await db.query(`DELETE FROM public.assessment_definitions WHERE id = $1`, [DEF_S1B]); // unreferenced: allowed
});
