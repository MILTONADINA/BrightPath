import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const sql = readFileSync(
  new URL(
    '../supabase/migrations/20261018020000_assessment_soft_delete.sql',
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

test('assessments soft-delete migration sorts after every migration already at the base', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const baseLatest = '20261018010000_restore_prisma_introspected_indexes.sql';
  const names = readdirSync(dir).filter((n) => /^\d{14}_.*\.sql$/.test(n));
  // Floor: the walk must see the base and the new migration, or an empty/renamed dir would pass.
  assert.ok(names.length > 1, 'supabase/migrations must hold the base and the new migration');
  assert.ok(names.includes(baseLatest));
  const mine = names.find((n) => n.endsWith('_assessment_soft_delete.sql'));
  assert.ok(mine, 'assessment soft-delete migration must exist');
  assert.ok(mine > baseLatest, 'must sort after the newest base migration');
});
