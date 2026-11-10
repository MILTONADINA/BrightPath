// Run: node --test supabase/migrations/tests/clinic_visit_versions.test.mjs
// US-07.2 / FR-002: applies the real migration to in-process Postgres (PGlite)
// and checks that clinic_visit_versions stays append-only for every ordinary
// path while the GDPR erasure path (transaction-local `app.gdpr_erasure`) can
// still hard-delete a visit and, through the FK cascade, its version history.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110124004_clinic_visit_versions.sql',
);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const VISIT = '30000000-0000-4000-8000-000000000001';
const VISIT_OTHER = '30000000-0000-4000-8000-000000000002';
const ACTOR = '40000000-0000-4000-8000-000000000001';

// Minimal shape of the tables the migration depends on.
const baseSchema = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);
  CREATE TABLE public.clinic_visits (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id),
    student_id uuid NOT NULL,
    complaint text NOT NULL
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id) VALUES ('${SCHOOL}');
  INSERT INTO public.clinic_visits (id, tenant_id, organization_id, student_id, complaint)
  VALUES
    ('${VISIT}', '${TENANT}', '${SCHOOL}', gen_random_uuid(), 'Headache'),
    ('${VISIT_OTHER}', '${TENANT}', '${SCHOOL}', gen_random_uuid(), 'Cough');
`;

async function migrated() {
  const db = new PGlite();
  await db.exec(baseSchema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  for (const visit of [VISIT, VISIT_OTHER]) {
    for (const no of [1, 2]) {
      await db.query(
        `INSERT INTO public.clinic_visit_versions
           (tenant_id, organization_id, visit_id, version_no, actor_id, reason, content)
         VALUES ($1, $2, $3, $4, $5, 'recorded', '{"complaint":"x"}'::jsonb)`,
        [TENANT, SCHOOL, visit, no, ACTOR],
      );
    }
  }
  return db;
}

const versionCount = async (db, visit) =>
  (
    await db.query(
      `SELECT count(*)::int AS n FROM public.clinic_visit_versions WHERE visit_id = $1`,
      [visit],
    )
  ).rows[0].n;

test('ordinary UPDATE of a version row is refused', async () => {
  const db = await migrated();
  await assert.rejects(
    db.query(`UPDATE public.clinic_visit_versions SET reason = 'edited'`),
    /append-only/,
  );
  await db.close();
});

test('ordinary DELETE of a version row is refused', async () => {
  const db = await migrated();
  await assert.rejects(
    db.query(
      `DELETE FROM public.clinic_visit_versions WHERE visit_id = '${VISIT}'`,
    ),
    /append-only/,
  );
  assert.equal(await versionCount(db, VISIT), 2);
  await db.close();
});

test('the erasure setting does not allow a direct DELETE or UPDATE of a version row', async () => {
  const db = await migrated();
  await db.exec('BEGIN');
  await db.exec(`SELECT set_config('app.gdpr_erasure', 'on', true)`);
  await assert.rejects(
    db.query(`DELETE FROM public.clinic_visit_versions`),
    /append-only/,
  );
  await db.exec('ROLLBACK');
  await db.exec('BEGIN');
  await db.exec(`SELECT set_config('app.gdpr_erasure', 'on', true)`);
  await assert.rejects(
    db.query(`UPDATE public.clinic_visit_versions SET reason = 'edited'`),
    /append-only/,
  );
  await db.exec('ROLLBACK');
  assert.equal(await versionCount(db, VISIT), 2);
  await db.close();
});

test('deleting a visit with version history succeeds under the erasure setting and removes its versions', async () => {
  const db = await migrated();
  await db.exec('BEGIN');
  await db.exec(`SELECT set_config('app.gdpr_erasure', 'on', true)`);
  await db.query(`DELETE FROM public.clinic_visits WHERE id = '${VISIT}'`);
  await db.exec('COMMIT');
  assert.equal(await versionCount(db, VISIT), 0);
  assert.equal(await versionCount(db, VISIT_OTHER), 2);
  await db.close();
});

test('the erasure setting is transaction-local: it does not outlive the transaction', async () => {
  const db = await migrated();
  await db.exec('BEGIN');
  await db.exec(`SELECT set_config('app.gdpr_erasure', 'on', true)`);
  await db.exec('COMMIT');
  await assert.rejects(
    db.query(`DELETE FROM public.clinic_visits WHERE id = '${VISIT}'`),
    /append-only/,
  );
  assert.equal(await versionCount(db, VISIT), 2);
  await db.close();
});

test('deleting a visit with version history is refused without the erasure setting', async () => {
  const db = await migrated();
  await assert.rejects(
    db.query(`DELETE FROM public.clinic_visits WHERE id = '${VISIT}'`),
    /append-only/,
  );
  assert.equal(await versionCount(db, VISIT), 2);
  const visit = await db.query(
    `SELECT count(*)::int AS n FROM public.clinic_visits WHERE id = '${VISIT}'`,
  );
  assert.equal(visit.rows[0].n, 1);
  await db.close();
});

test('any other erasure setting value does not bypass the guard', async () => {
  const db = await migrated();
  await db.exec('BEGIN');
  await db.exec(`SELECT set_config('app.gdpr_erasure', 'off', true)`);
  await assert.rejects(
    db.query(`DELETE FROM public.clinic_visits WHERE id = '${VISIT}'`),
    /append-only/,
  );
  await db.exec('ROLLBACK');
  assert.equal(await versionCount(db, VISIT), 2);
  await db.close();
});
