// Run: node --test supabase/migrations/tests/import_audit_outcome_unique.test.mjs (also run by scripts/run-migration-regression-gate.sh)
// Applies the real migration to in-process Postgres (PGlite) and checks the
// import-outcome natural key it installs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(here, '..', '20261106130000_import_audit_outcome_unique.sql');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const JOB = '30000000-0000-4000-8000-000000000001';

// Column types copied from the audit_logs baseline (20260117000000_baseline.sql).
const schema = `
  CREATE TABLE public.audit_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    tenant_id UUID,
    user_id UUID,
    action VARCHAR(255) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id UUID,
    changes JSONB,
    ip_address INET,
    user_agent TEXT,
    status VARCHAR(50) NOT NULL,
    error_message TEXT,
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT audit_logs_pkey PRIMARY KEY (id)
  );
`;

const insertRow = (tenant, resourceType, resourceId, createdAt) => `
  INSERT INTO public.audit_logs
    (tenant_id, action, resource_type, resource_id, status, created_at)
  VALUES ('${tenant}', 'import_students', '${resourceType}',
          '${resourceId}', 'success', TIMESTAMPTZ '${createdAt}');
`;

async function countByJob(db, resourceId) {
  const r = await db.query(
    'SELECT count(*)::int AS n FROM public.audit_logs WHERE resource_id = $1',
    [resourceId],
  );
  return r.rows[0].n;
}

test('migration rejects a second post-cutoff import outcome for the same tenant and job', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  await db.exec(insertRow(TENANT, 'import', JOB, '2026-11-07 09:00:00+00'));
  await assert.rejects(
    db.exec(insertRow(TENANT, 'import', JOB, '2026-11-07 09:05:00+00')),
    { code: '23505' },
  );
  await db.close();
});

test('migration applies over legacy duplicate import rows without deleting them', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(insertRow(TENANT, 'import', JOB, '2026-11-01 09:00:00+00'));
  await db.exec(insertRow(TENANT, 'import', JOB, '2026-11-01 09:05:00+00'));
  await db.exec(await readFile(migrationPath, 'utf8'));
  assert.equal(await countByJob(db, JOB), 2);
  await db.close();
});

test('non-import audit rows with the same resource id stay unconstrained', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  await db.exec(insertRow(TENANT, 'client', JOB, '2026-11-07 09:00:00+00'));
  await db.exec(insertRow(TENANT, 'client', JOB, '2026-11-07 09:01:00+00'));
  assert.equal(await countByJob(db, JOB), 2);
  await db.close();
});

test('the key is per tenant, so another tenant may hold an import row for the same job id', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  await db.exec(insertRow(TENANT, 'import', JOB, '2026-11-07 09:00:00+00'));
  await db.exec(insertRow(OTHER_TENANT, 'import', JOB, '2026-11-07 09:00:00+00'));
  assert.equal(await countByJob(db, JOB), 2);
  await db.close();
});

test('migration fails closed when post-cutoff duplicates exist before it runs', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(insertRow(TENANT, 'import', JOB, '2026-11-07 09:00:00+00'));
  await db.exec(insertRow(TENANT, 'import', JOB, '2026-11-07 09:05:00+00'));
  await assert.rejects(
    db.exec(await readFile(migrationPath, 'utf8')),
    /duplicate key|could not create unique index/i,
  );
  await db.close();
});
