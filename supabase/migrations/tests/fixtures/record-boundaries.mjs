// Shared in-process fixture for the record-boundary migration proofs
// (BP-ATTENDANCE-*, BP-ACADEMIC-* rows). Parent tables carry only the columns and
// pre-existing keys that the migrations reference. Migration-created keys are NOT
// pre-seeded here, so each test proves the migration itself creates them.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
export const migrationsDir = join(here, '..', '..');

export const IDS = {
  TENANT: '10000000-0000-4000-8000-000000000001',
  OTHER_TENANT: '10000000-0000-4000-8000-000000000002',
  SCHOOL: '70000000-0000-4000-8000-000000000001',
  SIBLING: '70000000-0000-4000-8000-000000000002',
  OTHER_SCHOOL: '70000000-0000-4000-8000-000000000003',
  YEAR: '20000000-0000-4000-8000-000000000001',
  COHORT: '80000000-0000-4000-8000-000000000001',
  SIBLING_COHORT: '80000000-0000-4000-8000-000000000002',
  LEARNER: '90000000-0000-4000-8000-000000000001',
  LEARNER_2: '90000000-0000-4000-8000-000000000002',
  LEARNER_3: '90000000-0000-4000-8000-000000000004',
  SIBLING_LEARNER: '90000000-0000-4000-8000-000000000003',
  STAFF: 'a0000000-0000-4000-8000-000000000001',
  SIBLING_STAFF: 'a0000000-0000-4000-8000-000000000002',
  ACTOR: 'b0000000-0000-4000-8000-000000000001',
};

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT organizations_id_tenant_key UNIQUE (id, tenant_id),
    CONSTRAINT idx_organizations_tenant_org_identity UNIQUE (tenant_id, id));
  CREATE TABLE public.academic_years (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    CONSTRAINT academic_years_id_tenant_key UNIQUE (id, tenant_id));
  CREATE TABLE public.classes (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL);
  CREATE TABLE public.students (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL);
  -- Pre-existing production key (supabase/migrations/20260902090000_boarding_organization_ownership.sql).
  CREATE UNIQUE INDEX idx_students_tenant_org_identity ON public.students (tenant_id, organization_id, id);
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL);
  INSERT INTO public.tenants (id) VALUES ('${IDS.TENANT}'), ('${IDS.OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES
    ('${IDS.SCHOOL}', '${IDS.TENANT}'),
    ('${IDS.SIBLING}', '${IDS.TENANT}'),
    ('${IDS.OTHER_SCHOOL}', '${IDS.OTHER_TENANT}');
  INSERT INTO public.academic_years (id, tenant_id) VALUES ('${IDS.YEAR}', '${IDS.TENANT}');
  INSERT INTO public.classes (id, tenant_id, organization_id) VALUES
    ('${IDS.COHORT}', '${IDS.TENANT}', '${IDS.SCHOOL}'),
    ('${IDS.SIBLING_COHORT}', '${IDS.TENANT}', '${IDS.SIBLING}');
  INSERT INTO public.students (id, tenant_id, organization_id) VALUES
    ('${IDS.LEARNER}', '${IDS.TENANT}', '${IDS.SCHOOL}'),
    ('${IDS.LEARNER_2}', '${IDS.TENANT}', '${IDS.SCHOOL}'),
    ('${IDS.LEARNER_3}', '${IDS.TENANT}', '${IDS.SCHOOL}'),
    ('${IDS.SIBLING_LEARNER}', '${IDS.TENANT}', '${IDS.SIBLING}');
  INSERT INTO public.staff (id, tenant_id, organization_id) VALUES
    ('${IDS.STAFF}', '${IDS.TENANT}', '${IDS.SCHOOL}'),
    ('${IDS.SIBLING_STAFF}', '${IDS.TENANT}', '${IDS.SIBLING}');
`;

const openInstances = new Set();

// Opens an in-process Postgres with the parent fixture and the named migrations
// applied in the given order. Every instance is closed by closeAllDbs (call it
// from an `after` hook): an unclosed PGlite instance fails the whole test file.
export async function openDb(migrationNames) {
  const db = new PGlite();
  openInstances.add(db);
  await db.exec(baseSchema);
  for (const name of migrationNames) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  return db;
}

export async function closeAllDbs() {
  for (const db of openInstances) {
    await db.close();
  }
  openInstances.clear();
}

// Resolves to the message of the error the promise rejects with. Fails the caller
// if it resolves or rejects with an unrelated message.
export async function rejectionOf(promise) {
  try {
    await promise;
  } catch (error) {
    return String(error.message);
  }
  return null;
}

export async function migrationFile(pattern) {
  const names = (await readdir(migrationsDir)).filter((name) => pattern.test(name));
  if (names.length !== 1) {
    throw new Error(`expected exactly one migration matching ${pattern}, found ${names.length}`);
  }
  return names[0];
}
