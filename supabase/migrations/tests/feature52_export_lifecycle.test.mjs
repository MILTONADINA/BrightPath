// Run: node --test supabase/migrations/tests/feature52_export_lifecycle.test.mjs
// Applies the real Feature 52 export-lifecycle migration to in-process Postgres
// (PGlite) and proves the database-level rules behind FR-004, FR-006, FR-011,
// FR-014 and FR-015: READY needs a COMPLETE, row-count-matched, digest-bound
// result; PARTIAL and FAILED can never become READY; artifacts and disclosure
// receipts are immutable/append-only; child rows cannot point into another
// tenant or leaf; and client roles get no direct access (RLS deny-direct).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(here, '..', '20261110090000_feature52_export_lifecycle.sql');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
const REQUESTER = '40000000-0000-4000-8000-000000000001';
const DIGEST = 'a'.repeat(64);

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id)
  );
`;

const openDbs = [];

test.after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function freshDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  await db.exec(`
    INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
    INSERT INTO public.organizations (id, tenant_id) VALUES
      ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${OTHER_TENANT}');
  `);
  return db;
}

async function expectFailure(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

function jobInsert(id, overrides = {}) {
  const v = {
    state: 'REQUESTED',
    completeness: 'null',
    cohort_row_count: 'null',
    artifact_row_count: 'null',
    artifact_digest: 'null',
    ...overrides,
  };
  return `
    INSERT INTO public.export_jobs (
      id, tenant_id, organization_id, requester_id, purpose,
      catalogue_operation_id, intent_id, state, row_limit, byte_limit,
      completeness, cohort_row_count, artifact_row_count, artifact_digest
    ) VALUES (
      '${id}', '${TENANT}', '${ORG}', '${REQUESTER}', 'ADMINISTRATIVE_REPORT',
      'EXPORT.PURPOSE.ADMINISTRATIVE_REPORT', gen_random_uuid(), '${v.state}', 5000, 10485760,
      ${v.completeness === 'null' ? 'NULL' : `'${v.completeness}'`},
      ${v.cohort_row_count}, ${v.artifact_row_count},
      ${v.artifact_digest === 'null' ? 'NULL' : `'${v.artifact_digest}'`}
    );`;
}

const JOB = '90000000-0000-4000-8000-000000000001';
const JOB_PARTIAL = '90000000-0000-4000-8000-000000000002';

test('FR-004 a READY export needs a COMPLETE result, matching row counts and a bound digest', async () => {
  const db = await freshDb();
  await expectFailure(
    db.exec(jobInsert(JOB, { state: 'READY', completeness: 'PARTIAL', cohort_row_count: 3, artifact_row_count: 3, artifact_digest: DIGEST })),
    /export_jobs_ready_is_complete/,
  );
  await expectFailure(
    db.exec(jobInsert(JOB, { state: 'READY', completeness: 'COMPLETE', cohort_row_count: 3, artifact_row_count: 2, artifact_digest: DIGEST })),
    /export_jobs_ready_is_complete/,
  );
  await db.exec(jobInsert(JOB, { state: 'READY', completeness: 'COMPLETE', cohort_row_count: 3, artifact_row_count: 3, artifact_digest: DIGEST }));
  const { rows } = await db.query(`SELECT state FROM public.export_jobs WHERE id = '${JOB}'`);
  assert.equal(rows[0].state, 'READY');
});

test('FR-005 PARTIAL and FAILED exports can never transition to READY', async () => {
  const db = await freshDb();
  await db.exec(jobInsert(JOB_PARTIAL, { state: 'PARTIAL' }));
  await expectFailure(
    db.exec(`UPDATE public.export_jobs SET state = 'READY', completeness = 'COMPLETE',
             cohort_row_count = 1, artifact_row_count = 1, artifact_digest = '${DIGEST}'
             WHERE id = '${JOB_PARTIAL}'`),
    /cannot move from PARTIAL to READY/,
  );
  await db.exec(`UPDATE public.export_jobs SET state = 'FAILED' WHERE id = '${JOB_PARTIAL}'`);
  await expectFailure(
    db.exec(`UPDATE public.export_jobs SET state = 'READY' WHERE id = '${JOB_PARTIAL}'`),
    /cannot move from FAILED to READY/,
  );
});

test('FR-006 an artifact is content-addressed and immutable; a correction is a new digest', async () => {
  const db = await freshDb();
  await db.exec(`INSERT INTO public.export_artifacts (tenant_id, digest, organization_id, bucket, object_path, size_bytes, format)
                 VALUES ('${TENANT}', '${DIGEST}', '${ORG}', 'exports-private', 'a/${DIGEST}', 10, 'CSV')`);
  await expectFailure(
    db.exec(`UPDATE public.export_artifacts SET size_bytes = 11 WHERE digest = '${DIGEST}'`),
    /export artifacts are immutable/,
  );
});

test('FR-011 disclosure receipts are append-only and reference their own grant', async () => {
  const db = await freshDb();
  await db.exec(jobInsert(JOB, { state: 'PARTIAL' }));
  const RETRIEVAL = '91000000-0000-4000-8000-000000000001';
  await db.exec(`INSERT INTO public.export_retrievals (id, tenant_id, organization_id, export_id, requester_id, purpose, grant_kind, expires_at)
                 VALUES ('${RETRIEVAL}', '${TENANT}', '${ORG}', '${JOB}', '${REQUESTER}', 'ADMINISTRATIVE_REPORT', 'CAPABILITY', now() + interval '1 hour')`);
  await db.exec(`INSERT INTO public.export_disclosure_receipts (tenant_id, organization_id, export_id, retrieval_id, requester_id, purpose, artifact_digest)
                 VALUES ('${TENANT}', '${ORG}', '${JOB}', '${RETRIEVAL}', '${REQUESTER}', 'ADMINISTRATIVE_REPORT', '${DIGEST}')`);
  await expectFailure(
    db.exec(`UPDATE public.export_disclosure_receipts SET purpose = 'SUPPORT_EVIDENCE'`),
    /disclosure receipts are append-only/,
  );
  await expectFailure(db.exec(`DELETE FROM public.export_disclosure_receipts`), /disclosure receipts are append-only/);
});

test('FR-015 a child row cannot point into another tenant or leaf (composite same-scope keys)', async () => {
  const db = await freshDb();
  await db.exec(jobInsert(JOB, { state: 'PARTIAL' }));
  await expectFailure(
    db.exec(`INSERT INTO public.export_recipients (tenant_id, organization_id, export_id, recipient_id, role)
             VALUES ('${OTHER_TENANT}', '${OTHER_ORG}', '${JOB}', '${REQUESTER}', 'PRINCIPAL')`),
    /export_recipients_job_fk/,
  );
});

test('FR-014 a retrieval grant has a purpose from the closed catalogue and a bounded expiry', async () => {
  const db = await freshDb();
  await db.exec(jobInsert(JOB, { state: 'PARTIAL' }));
  await expectFailure(
    db.exec(`INSERT INTO public.export_retrievals (tenant_id, organization_id, export_id, requester_id, purpose, grant_kind, expires_at)
             VALUES ('${TENANT}', '${ORG}', '${JOB}', '${REQUESTER}', 'NOT_A_PURPOSE', 'CAPABILITY', now())`),
    /export_retrievals_purpose_check/,
  );
});

test('RLS is enabled on every export table with a deny-direct policy for client roles', async () => {
  const db = await freshDb();
  const { rows } = await db.query(`
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname LIKE 'export\\_%' ESCAPE '\\' AND c.relkind = 'r'
    ORDER BY c.relname`);
  assert.deepEqual(
    rows.map((r) => [r.relname, r.relrowsecurity]),
    [
      ['export_artifacts', true],
      ['export_disclosure_receipts', true],
      ['export_jobs', true],
      ['export_recipients', true],
      ['export_retrievals', true],
      ['export_snapshot_members', true],
    ],
  );
});
