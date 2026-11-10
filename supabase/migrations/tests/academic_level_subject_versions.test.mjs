// Run: node --test supabase/migrations/tests/academic_level_subject_versions.test.mjs
// Applies the real feature-24 academic migration to in-process Postgres (PGlite)
// on a minimal parent schema, then proves the database guarantees behind
// BP-ACADEMIC-LEVEL-001 (US-24.1, FR-012) and BP-ACADEMIC-SUBJECT-001 (US-24.2,
// FR-013): subject school scope is backfilled or quarantined (never tenant-wide),
// codes are unique per school among active rows, level versions are append-only,
// a supersession cannot cross schools, and client roles are denied by RLS.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const SCHOOL_A = '70000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '70000000-0000-4000-8000-00000000000b';
const CLASS_A = '60000000-0000-4000-8000-00000000000a';
const CLASS_B = '60000000-0000-4000-8000-00000000000b';
const SECTION_A = '61000000-0000-4000-8000-00000000000a';
const SECTION_B = '61000000-0000-4000-8000-00000000000b';
const INTENT = '90000000-0000-4000-8000-000000000001';
const DIGEST = 'a'.repeat(64);
const USER = '40000000-0000-4000-8000-000000000001';

const BASELINE = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE TABLE public.tenants (id uuid PRIMARY KEY);
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  UNIQUE (id, tenant_id)
);
CREATE TABLE public.classes (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id)
);
CREATE TABLE public.class_sections (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  class_id uuid REFERENCES public.classes(id)
);
CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  name varchar(255) NOT NULL,
  code varchar(50) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX subjects_tenant_id_code_key ON public.subjects (tenant_id, code);
CREATE TABLE public.class_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  class_section_id uuid NOT NULL REFERENCES public.class_sections(id),
  subject_id uuid NOT NULL REFERENCES public.subjects(id)
);
CREATE TABLE public.subject_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  class_id uuid NOT NULL REFERENCES public.classes(id),
  subject_id uuid NOT NULL REFERENCES public.subjects(id)
);
`;

async function freshDb() {
  const db = new PGlite();
  await db.exec(BASELINE);
  await db.exec(`
    INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
    INSERT INTO public.organizations (id, tenant_id) VALUES
      ('${SCHOOL_A}', '${TENANT}'), ('${SCHOOL_B}', '${TENANT}');
    INSERT INTO public.classes (id, tenant_id, organization_id) VALUES
      ('${CLASS_A}', '${TENANT}', '${SCHOOL_A}'),
      ('${CLASS_B}', '${TENANT}', '${SCHOOL_B}');
    INSERT INTO public.class_sections (id, tenant_id, class_id) VALUES
      ('${SECTION_A}', '${TENANT}', '${CLASS_A}'),
      ('${SECTION_B}', '${TENANT}', '${CLASS_B}');
  `);
  return db;
}

async function seedBaselineSubjects(db) {
  // MATH1: taught in school A only -> backfilled to A.
  // SCI1 : taught in A and B        -> ambiguous, quarantined.
  // ART1 : referenced by nothing     -> quarantined.
  // MATH2 : second active MATH in A  -> duplicate normalised code, quarantined.
  await db.exec(`
    INSERT INTO public.subjects (id, tenant_id, name, code, created_at) VALUES
      ('20000000-0000-4000-8000-000000000001', '${TENANT}', 'Maths', 'MATH1', '2026-01-01'),
      ('20000000-0000-4000-8000-000000000002', '${TENANT}', 'Science', 'SCI1', '2026-01-02'),
      ('20000000-0000-4000-8000-000000000003', '${TENANT}', 'Art', 'ART1', '2026-01-03'),
      ('20000000-0000-4000-8000-000000000004', '${TENANT}', 'Maths copy', ' math1 ', '2026-01-04');
    INSERT INTO public.class_subjects (tenant_id, class_section_id, subject_id) VALUES
      ('${TENANT}', '${SECTION_A}', '20000000-0000-4000-8000-000000000001'),
      ('${TENANT}', '${SECTION_A}', '20000000-0000-4000-8000-000000000002'),
      ('${TENANT}', '${SECTION_B}', '20000000-0000-4000-8000-000000000002'),
      ('${TENANT}', '${SECTION_A}', '20000000-0000-4000-8000-000000000004');
  `);
}

async function applyMigration(db) {
  const files = (await readdir(migrationsDir))
    .filter((name) => name.startsWith('20261110120000_') && name.endsWith('.sql'));
  assert.equal(files.length, 1, 'feature-24 migration file must exist');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
}

async function expectRejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('BP-ACADEMIC-SUBJECT-AC-001: backfill assigns one school or quarantines, never tenant-wide', async () => {
  const db = await freshDb();
  await seedBaselineSubjects(db);
  await applyMigration(db);

  const { rows } = await db.query(
    `SELECT code, organization_id, needs_school_assignment FROM public.subjects ORDER BY created_at, id`,
  );
  const byCode = Object.fromEntries(rows.map((row) => [row.code, row]));
  assert.equal(byCode.MATH1.organization_id, SCHOOL_A, 'MATH1 resolves to school A');
  assert.equal(byCode.MATH1.needs_school_assignment, false);
  assert.equal(byCode.SCI1.organization_id, null, 'two schools: ambiguous, not assigned');
  assert.equal(byCode.SCI1.needs_school_assignment, true);
  assert.equal(byCode.ART1.organization_id, null, 'no reference: quarantined');
  const duplicate = rows.find((row) => row.code === ' math1 ');
  assert.equal(duplicate.organization_id, null, 'duplicate normalised code quarantined');
  assert.equal(duplicate.needs_school_assignment, true);
  await db.close();
});

test('BP-ACADEMIC-SUBJECT-AC-001: per-school code uniqueness; sibling schools independent; archive frees the code', async () => {
  const db = await freshDb();
  await seedBaselineSubjects(db);
  await applyMigration(db);

  // The old tenant-wide index is gone, so a sibling school may use the same code.
  await db.exec(`
    INSERT INTO public.subjects (tenant_id, organization_id, needs_school_assignment, name, code, code_normalized)
    VALUES ('${TENANT}', '${SCHOOL_B}', false, 'Maths B', 'MATH1', 'MATH1');
  `);
  // Within school A an active duplicate of MATH1 is refused (the app normalises
  // ' maths1 ' and 'math1' to the same code_normalized before it reaches here).
  await expectRejects(
    db.exec(`
      INSERT INTO public.subjects (tenant_id, organization_id, needs_school_assignment, name, code, code_normalized)
      VALUES ('${TENANT}', '${SCHOOL_A}', false, 'Maths again', 'math1', 'MATH1');
    `),
    /subjects_school_code_active_key/,
  );
  // Archiving the holder frees the code in that school.
  await db.exec(`UPDATE public.subjects SET status = 'archived' WHERE code = 'MATH1' AND organization_id = '${SCHOOL_A}'`);
  await db.exec(`
    INSERT INTO public.subjects (tenant_id, organization_id, needs_school_assignment, name, code, code_normalized)
    VALUES ('${TENANT}', '${SCHOOL_A}', false, 'Maths reissued', 'MATH1', 'MATH1');
  `);
  await db.close();
});

test('BP-ACADEMIC-SUBJECT-AC-001: a subject is quarantined exactly when it has no school', async () => {
  const db = await freshDb();
  await applyMigration(db);
  await expectRejects(
    db.exec(`
      INSERT INTO public.subjects (tenant_id, organization_id, needs_school_assignment, name, code, code_normalized)
      VALUES ('${TENANT}', NULL, false, 'Orphan', 'ORPH', 'ORPH');
    `),
    /subjects_school_assignment_flag_check/,
  );
  await db.close();
});

test('BP-ACADEMIC-LEVEL-AC-001: superseded level versions are immutable and supersession cannot cross schools', async () => {
  const db = await freshDb();
  await applyMigration(db);
  const STRUCTURE_A = '80000000-0000-4000-8000-00000000000a';
  const STRUCTURE_B = '80000000-0000-4000-8000-00000000000b';
  await db.exec(`
    INSERT INTO public.academic_level_structures
      (id, tenant_id, organization_id, institution_type, version, effective_from, intent_id, request_digest, created_by)
    VALUES
      ('${STRUCTURE_A}', '${TENANT}', '${SCHOOL_A}', 'PRIMARY', 1, '2027-01-15', '${INTENT}', '${DIGEST}', '${USER}'),
      ('${STRUCTURE_B}', '${TENANT}', '${SCHOOL_B}', 'PRIMARY', 1, '2027-01-15', '90000000-0000-4000-8000-000000000002', '${DIGEST}', '${USER}');
    INSERT INTO public.academic_levels (tenant_id, organization_id, structure_id, ordinal, code, code_normalized, name)
    VALUES ('${TENANT}', '${SCHOOL_A}', '${STRUCTURE_A}', 1, 'P1', 'P1', 'Primary one');
  `);

  // Level rows and versions are never updated or deleted in place.
  await expectRejects(
    db.exec(`UPDATE public.academic_level_structures SET is_legacy = true WHERE id = '${STRUCTURE_A}'`),
    /academic level versions are immutable/,
  );
  await expectRejects(
    db.exec(`DELETE FROM public.academic_levels WHERE structure_id = '${STRUCTURE_A}'`),
    /academic level versions are immutable/,
  );

  // A version of school A cannot supersede school B's version.
  await expectRejects(
    db.exec(`
      INSERT INTO public.academic_level_structures
        (tenant_id, organization_id, institution_type, version, effective_from, supersedes_id, intent_id, request_digest, created_by)
      VALUES ('${TENANT}', '${SCHOOL_A}', 'PRIMARY', 2, '2027-06-01', '${STRUCTURE_B}',
              '90000000-0000-4000-8000-000000000003', '${DIGEST}', '${USER}');
    `),
    /academic_level_structures_supersedes_fk/,
  );

  // A schema variant can never be selected while the catalogue is empty.
  await expectRejects(
    db.exec(`
      INSERT INTO public.academic_level_structures
        (tenant_id, organization_id, institution_type, schema_variant_id, version, effective_from, intent_id, request_digest, created_by)
      VALUES ('${TENANT}', '${SCHOOL_A}', 'SECONDARY', '50000000-0000-4000-8000-000000000001', 3, '2027-06-01',
              '90000000-0000-4000-8000-000000000004', '${DIGEST}', '${USER}');
    `),
    /academic_level_structures_schema_variant_null/,
  );

  // One row per logical intent and one version number per school.
  await expectRejects(
    db.exec(`
      INSERT INTO public.academic_level_structures
        (tenant_id, organization_id, institution_type, version, effective_from, intent_id, request_digest, created_by)
      VALUES ('${TENANT}', '${SCHOOL_A}', 'PRIMARY', 2, '2027-06-01', '${INTENT}', '${DIGEST}', '${USER}');
    `),
    /academic_level_structures_intent_key/,
  );
  await db.close();
});

test('BP-ACADEMIC-LEVEL-AC-001: new tables enable RLS and deny anon and authenticated', async () => {
  const db = await freshDb();
  await applyMigration(db);
  const { rows } = await db.query(
    `SELECT c.relname, c.relrowsecurity
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname IN ('academic_level_structures', 'academic_levels')`,
  );
  assert.equal(rows.length, 2);
  for (const row of rows) assert.equal(row.relrowsecurity, true, `${row.relname} has RLS`);
  const policies = await db.query(
    `SELECT tablename FROM pg_policies WHERE schemaname = 'public'
       AND tablename IN ('academic_level_structures', 'academic_levels')
       AND 'anon' = ANY (roles) AND 'authenticated' = ANY (roles)`,
  );
  assert.equal(policies.rows.length, 2, 'deny policy for anon and authenticated on both tables');
  await db.close();
});
