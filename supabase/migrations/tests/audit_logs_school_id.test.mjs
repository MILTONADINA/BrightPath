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
