import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const sql = readFileSync(
  new URL(
    '../supabase/migrations/20261016090000_assessment_soft_delete.sql',
    import.meta.url,
  ),
  'utf8',
);

test('assessments soft-delete uses a tenant-scoped partial index over live rows', () => {
  assert.match(
    sql,
    /CREATE INDEX IF NOT EXISTS idx_assessments_live_tenant\s+ON public\.assessments \(tenant_id\)\s+WHERE deleted_at IS NULL;/,
  );
  assert.doesNotMatch(sql, /idx_assessments_deleted_at/);
});
