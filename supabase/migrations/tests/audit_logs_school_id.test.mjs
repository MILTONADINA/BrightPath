// Run: node --test supabase/migrations/tests/audit_logs_school_id.test.mjs
// Applies the real migration to in-process Postgres (PGlite) over the audit_logs
// shape it alters, and checks the school_id column, its index and that existing
// rows are left untouched with NULL school.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(here, '..', '20261107120100_audit_logs_school_id.sql');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';

// Column types copied from the audit_logs baseline (20260117000000_baseline.sql).
const schema = `
  CREATE TABLE public.audit_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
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
    updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT audit_logs_pkey PRIMARY KEY (id)
  );
  INSERT INTO public.audit_logs (tenant_id, action, resource_type, status)
  VALUES ('${TENANT}', 'UPDATE', 'Grade', 'success');
`;

test('adds a nullable uuid school_id and leaves historic rows NULL', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  const col = await db.query(
    `SELECT data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'school_id'`,
  );
  assert.deepEqual(col.rows, [{ data_type: 'uuid', is_nullable: 'YES' }]);
  const historic = await db.query(
    'SELECT count(*)::int AS n FROM public.audit_logs WHERE school_id IS NULL',
  );
  assert.equal(historic.rows[0].n, 1);
  await db.close();
});

test('creates the (tenant_id, school_id, created_at) index', async () => {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  const idx = await db.query(
    `SELECT indexdef FROM pg_indexes
      WHERE schemaname = 'public' AND indexname = 'idx_audit_logs_tenant_school_created'`,
  );
  assert.equal(idx.rows.length, 1);
  assert.match(idx.rows[0].indexdef, /\(tenant_id, school_id, created_at DESC\)/);
  await db.close();
});

test('the migration is re-runnable (IF NOT EXISTS) and accepts a school-attributed row', async () => {
  const db = new PGlite();
  await db.exec(schema);
  const sql = await readFile(migrationPath, 'utf8');
  await db.exec(sql);
  await db.exec(sql);
  await db.exec(`
    INSERT INTO public.audit_logs (tenant_id, school_id, action, resource_type, status)
    VALUES ('${TENANT}', '${SCHOOL}', 'UPDATE', 'Grade', 'success');
  `);
  const r = await db.query(
    'SELECT count(*)::int AS n FROM public.audit_logs WHERE school_id = $1',
    [SCHOOL],
  );
  assert.equal(r.rows[0].n, 1);
  await db.close();
});

// The write shape the backend emits (AuditService / onboarding audit helper:
// every audit_logs column incl. updated_at) and the school-scoped read the
// AuditSearchService issues (tenant_id AND school_id, newest first).
test('a Prisma-shaped write persists school_id and the school search returns only that school', async () => {
  const OTHER_SCHOOL = '20000000-0000-4000-8000-000000000002';
  const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  const insert = `
    INSERT INTO public.audit_logs
      (id, tenant_id, school_id, user_id, action, resource_type, resource_id,
       changes, status, created_at, updated_at)
    VALUES ($1, $2, $3, NULL, 'invitation_accepted', 'invitation', NULL,
            '{"role":"teacher"}'::jsonb, 'success', $4::timestamptz, $4::timestamptz)`;
  const rows = [
    ['30000000-0000-4000-8000-000000000001', TENANT, SCHOOL, '2026-03-01T10:00:00Z'],
    ['30000000-0000-4000-8000-000000000002', TENANT, SCHOOL, '2026-03-02T10:00:00Z'],
    ['30000000-0000-4000-8000-000000000003', TENANT, null, '2026-03-03T10:00:00Z'],
    ['30000000-0000-4000-8000-000000000004', TENANT, OTHER_SCHOOL, '2026-03-04T10:00:00Z'],
    ['30000000-0000-4000-8000-000000000005', OTHER_TENANT, SCHOOL, '2026-03-05T10:00:00Z'],
  ];
  for (const [id, tenant, school, at] of rows) {
    await db.query(insert, [id, tenant, school, at]);
  }
  const search = await db.query(
    `SELECT id FROM public.audit_logs
      WHERE tenant_id = $1 AND school_id = $2
      ORDER BY created_at DESC, id DESC`,
    [TENANT, SCHOOL],
  );
  assert.deepEqual(
    search.rows.map((r) => r.id),
    [
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000001',
    ],
  );
  await db.close();
});
