import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { reviewMigrationSql } from './rls-policy-review.helper';

const MIGRATIONS = resolve(__dirname, '..', '..', '..', 'supabase', 'migrations');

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

  it('FR-005: the feature-37 migration passes its own review (RLS on, deny-direct USING + WITH CHECK)', () => {
    const file = readdirSync(MIGRATIONS).find((name) => /_37_tenant_isolation\.sql$/.test(name));
    expect(file).toBeDefined();
    const sql = readFileSync(resolve(MIGRATIONS, file!), 'utf8');
    expect(reviewMigrationSql(sql)).toEqual([]);
    for (const table of ['audit_search_snapshots', 'support_elevations', 'report_projection_versions']) {
      expect(sql).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`));
    }
  });
});
