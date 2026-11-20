import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  reviewMigrationSql,
  splitStatements,
} from './rls-policy-review.helper';

const repoRoot = join(__dirname, '..', '..', '..');
const migrations = [
  'supabase/migrations/20261110124411_31_academic_version_intents.sql',
  'supabase/migrations/20261110124521_31_record_boundary_records.sql',
];
const read = (path: string) => readFileSync(join(repoRoot, path), 'utf8');

const createdTables = (sql: string) =>
  splitStatements(sql).flatMap((statement) => {
    const match = /^create\s+table\s+(?:if\s+not\s+exists\s+)?([\w."]+)/i.exec(
      statement,
    );
    return match ? [{ name: match[1], statement }] : [];
  });

describe('BP-BLUEPRINT-0080-001 FR-005 the RLS review gate', () => {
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

    // The shipped feature-31 migrations pass the same review: every table they
    // create enables RLS and states both USING and WITH CHECK where each is
    // required, and no security-definer helper is unscoped or unpinned.
    for (const path of migrations) {
      const sql = read(path);
      expect({ path, findings: reviewMigrationSql(sql) }).toEqual({
        path,
        findings: [],
      });
      const tables = createdTables(sql);
      expect(tables.length).toBeGreaterThan(0);
      for (const table of tables) {
        expect({
          table: table.name,
          hasTenant: /tenant_id/i.test(table.statement),
        }).toEqual({ table: table.name, hasTenant: true });
      }
    }
  });
});
