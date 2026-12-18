import { reviewMigrationSql } from './rls-policy-review.helper';

describe('BP-BLUEPRINT-0080-001 FR-005 NOT_PROVEN (USING and WITH CHECK under the actual client and maintenance roles needs the live Postgres migration-replay runner; policy text only) the RLS review gate', () => {
  it('BP-BLUEPRINT-0080-001 FR-005 NOT_PROVEN (USING and WITH CHECK exercised under the actual client and maintenance roles needs the live Postgres migration-replay runner; this deterministic gate reviews the policy text only)', () => {
    // Each defect class the row names fails the real reviewer.
    expect(
      reviewMigrationSql(
        `CREATE FUNCTION h(p_id uuid) RETURNS int LANGUAGE sql SECURITY DEFINER AS $$ SELECT 1 $$;`,
      ).map((finding) => finding.kind),
    ).toEqual(
      expect.arrayContaining([
        'DEFINER_UNSAFE_SEARCH_PATH',
        'DEFINER_MISSING_SCOPE_ARGUMENT',
      ]),
    );
    expect(
      reviewMigrationSql(
        `CREATE FUNCTION h(p_tenant_id uuid) RETURNS int LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$ SELECT 1 $$;`,
      ),
    ).toEqual([]);
    expect(
      reviewMigrationSql('CREATE TABLE public.loose_t (id uuid);'),
    ).toEqual([{ kind: 'TABLE_WITHOUT_RLS', name: 'loose_t' }]);
    expect(
      reviewMigrationSql(
        'CREATE POLICY p_upd ON public.t FOR UPDATE TO authenticated USING (true);',
      ),
    ).toEqual([{ kind: 'POLICY_MISSING_WITH_CHECK', name: 't.p_upd' }]);
    // INSERT needs WITH CHECK only; the write policy that needs USING is
    // refused when it omits it.
    expect(
      reviewMigrationSql(
        'CREATE POLICY p_ins ON public.t FOR INSERT TO authenticated WITH CHECK (true);',
      ),
    ).toEqual([]);
    expect(
      reviewMigrationSql(
        'CREATE POLICY p_del ON public.t FOR DELETE TO authenticated;',
      ),
    ).toEqual([{ kind: 'POLICY_MISSING_USING', name: 't.p_del' }]);
  });
});
