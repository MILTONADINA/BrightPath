import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { reviewMigrationSql } from './rls-policy-review.helper';

const ISOLATION_MIGRATION = join(
  resolve(__dirname, '..', '..', '..'),
  'supabase',
  'migrations',
  '20261110124417_37_tenant_isolation.sql',
);

describe('FR-005 RLS review: USING/WITH CHECK stated, definers pinned and scoped, RLS on new tables', () => {
  it('FR-005: an unsafe security-definer helper fails review (no search_path, no scope argument)', () => {
    const findings = reviewMigrationSql(`
      CREATE OR REPLACE FUNCTION public.read_any(p_id uuid) RETURNS int
      LANGUAGE sql SECURITY DEFINER AS $$ SELECT 1; $$;
    `);
    expect(findings).toEqual(
      expect.arrayContaining([
        { kind: 'DEFINER_UNSAFE_SEARCH_PATH', name: 'read_any' },
        { kind: 'DEFINER_MISSING_SCOPE_ARGUMENT', name: 'read_any' },
      ]),
    );
  });

  it('FR-005: a definer whose search_path includes $user is unsafe; a pinned, tenant-scoped one passes', () => {
    expect(
      reviewMigrationSql(`CREATE FUNCTION f(p_tenant_id uuid) RETURNS int
        LANGUAGE sql SECURITY DEFINER SET search_path = "$user", public AS $$ SELECT 1 $$;`),
    ).toEqual([{ kind: 'DEFINER_UNSAFE_SEARCH_PATH', name: 'f' }]);
    expect(
      reviewMigrationSql(`CREATE FUNCTION g(p_tenant_id uuid) RETURNS int
        LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$ SELECT 1 $$;`),
    ).toEqual([]);
  });

  it('FR-005: a write policy without WITH CHECK and a read policy without USING fail review', () => {
    const findings = reviewMigrationSql(`
      CREATE POLICY p_ins ON public.t FOR INSERT TO authenticated USING (true);
      CREATE POLICY p_sel ON public.t FOR SELECT TO authenticated WITH CHECK (true);
    `);
    expect(findings).toEqual(
      expect.arrayContaining([
        { kind: 'POLICY_MISSING_WITH_CHECK', name: 't.p_ins' },
        { kind: 'POLICY_MISSING_USING', name: 't.p_sel' },
      ]),
    );
  });

  it('FR-005: a new table without ENABLE ROW LEVEL SECURITY fails review', () => {
    expect(reviewMigrationSql('CREATE TABLE public.naked (id uuid);')).toEqual([
      { kind: 'TABLE_WITHOUT_RLS', name: 'naked' },
    ]);
  });

  // The canonical backend-only mount lacks supabase/migrations; skip visibly there.
  const itWhereRepoMounted = existsSync(ISOLATION_MIGRATION) ? it : it.skip;
  itWhereRepoMounted(
    'BP-BLUEPRINT-0080-001 the shipped isolation migration enables RLS on every table and states USING and WITH CHECK on every policy',
    () => {
      const sql = readFileSync(ISOLATION_MIGRATION, 'utf8');

      // No table is created without RLS, no policy is half-stated and no
      // security-definer helper is left unpinned or unscoped.
      expect(reviewMigrationSql(sql)).toEqual([]);

      for (const table of [
        'audit_search_snapshots',
        'support_elevations',
        'report_projection_versions',
      ]) {
        expect(sql).toMatch(
          new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`),
        );
        // Each policy states both clauses: USING for read/visibility and
        // WITH CHECK for insert/update, under the client roles only.
        expect(sql).toMatch(
          new RegExp(
            `CREATE POLICY ${table}_deny_direct ON public\\.${table}[\\s\\S]*?USING \\(false\\)[\\s\\S]*?WITH CHECK \\(false\\)`,
          ),
        );
      }

      // The tenant-scoped isolation table carries tenant_id; the two control
      // tables are declared closed classes and carry none.
      expect(sql).toMatch(
        /CREATE TABLE IF NOT EXISTS public\.audit_search_snapshots \(\s*id uuid[\s\S]*?tenant_id uuid/,
      );
      // `target_tenant_id` is the approved target, not an owning tenant_id, so
      // the lookbehind keeps it from counting as one.
      expect(sql).not.toMatch(
        /CREATE TABLE IF NOT EXISTS public\.support_elevations \([\s\S]*?(?<![_a-z])tenant_id uuid/,
      );
      expect(sql).not.toMatch(
        /CREATE TABLE IF NOT EXISTS public\.report_projection_versions \([\s\S]*?(?<![_a-z])tenant_id uuid/,
      );
    },
  );
});
