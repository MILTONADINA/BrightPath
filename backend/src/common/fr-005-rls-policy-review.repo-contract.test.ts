import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { reviewMigrationSql } from './rls-policy-review.helper';

const MIGRATIONS = resolve(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
);

describe('FR-005 RLS review: USING/WITH CHECK stated, definers pinned and scoped, RLS on new tables', () => {
  it('FR-005: the feature-37 migration passes its own review (RLS on, deny-direct USING + WITH CHECK)', () => {
    const file = readdirSync(MIGRATIONS).find((name) =>
      /_37_tenant_isolation\.sql$/.test(name),
    );
    expect(file).toBeDefined();
    const sql = readFileSync(resolve(MIGRATIONS, file!), 'utf8');
    expect(reviewMigrationSql(sql)).toEqual([]);
    for (const table of [
      'audit_search_snapshots',
      'support_elevations',
      'report_projection_versions',
    ]) {
      expect(sql).toMatch(
        new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`),
      );
    }
  });
});
