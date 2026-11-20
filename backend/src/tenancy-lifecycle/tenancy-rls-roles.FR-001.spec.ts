/**
 * Feature 36 FR-001 (BP-BLUEPRINT-0098-001): role-specific RLS on the tenancy
 * tables, proven from the migration policy text. anon and authenticated are
 * fenced by a RESTRICTIVE deny policy (tenant_id/leaf scope is never reachable
 * for them) plus a REVOKE; only service_role (BYPASSRLS, behind the backend
 * tenant/leaf predicate) reaches the rows. Each case is re-run under a named
 * mutation of the policy text that must make it fail.
 */
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

const MIGRATION = join(
  __dirname,
  '../../../supabase/migrations/20261110124517_36_tenancy_lifecycle_controls.sql',
);
// The canonical backend-only mount lacks supabase/; the whole suite skips visibly there.
const describeWhereRepoMounted = existsSync(MIGRATION)
  ? describe
  : describe.skip;
const SQL = existsSync(MIGRATION)
  ? readFileSync(MIGRATION, 'utf8').replace(/^\s*--.*$/gm, '')
  : '';

const tablesOf = (sql: string) =>
  [...sql.matchAll(/CREATE TABLE IF NOT EXISTS public\.(\w+)/g)].map(
    (m) => m[1],
  );
const norm = (s: string) => s.replace(/\s+/g, ' ');
const policiesOn = (sql: string, t: string) =>
  [
    ...sql.matchAll(
      new RegExp(`CREATE POLICY \\w+ ON public\\.${t}\\b([^;]*);`, 'g'),
    ),
  ].map((m) => norm(m[1]));
const rlsEnabled = (sql: string, t: string) =>
  new RegExp(`ALTER TABLE public\\.${t} ENABLE ROW LEVEL SECURITY`).test(sql);
const revoked = (sql: string, t: string) =>
  [...sql.matchAll(/REVOKE ALL ON ([^;]*?) FROM anon, authenticated;/g)].some(
    (m) =>
      m[1]
        .split(',')
        .map((x) => x.trim().replace('public.', ''))
        .includes(t),
  );

/** Tables whose client roles are not fully fenced; empty means role-specific RLS holds. */
function unfenced(sql: string): string[] {
  const bad: string[] = [];
  for (const t of tablesOf(sql)) {
    const pols = policiesOn(sql, t);
    const fenced = pols.some(
      (p) =>
        p.includes('AS RESTRICTIVE') &&
        p.includes('FOR ALL TO anon, authenticated') &&
        p.includes('USING (false)') &&
        p.includes('WITH CHECK (false)'),
    );
    const widens = pols.some(
      (p) =>
        !p.includes('AS RESTRICTIVE') ||
        /service_role|PUBLIC|USING \(true\)|tenant_id/.test(p),
    );
    if (!rlsEnabled(sql, t) || !fenced || widens || !revoked(sql, t))
      bad.push(t);
  }
  return bad;
}
const base = tablesOf(SQL);

describeWhereRepoMounted(
  'FR-001 role-specific RLS on tenancy tables, each case with a failing mutation',
  () => {
    it('BP-BLUEPRINT-0098-001 FR-001: every tenancy table fences anon and authenticated by RESTRICTIVE deny policy and REVOKE; only service_role bypasses', () => {
      expect(base.length).toBeGreaterThanOrEqual(15);
      expect(unfenced(SQL)).toEqual([]);
    });
    it('BP-BLUEPRINT-0098-001 FR-001: MUTATION widening the policy to PERMISSIVE makes the role fence case fail', () => {
      expect(
        unfenced(SQL.replace(/AS RESTRICTIVE/g, 'AS PERMISSIVE')).length,
      ).toBe(base.length);
    });
    it('BP-BLUEPRINT-0098-001 FR-001: MUTATION dropping the role clause (policy applies to all roles incl. service_role path) makes the case fail', () => {
      expect(
        unfenced(
          SQL.replace(/TO anon, authenticated USING/g, 'TO PUBLIC USING'),
        ).length,
      ).toBeGreaterThan(0);
    });
    it('BP-BLUEPRINT-0098-001 FR-001: MUTATION USING (true) opening rows to client roles makes the case fail', () => {
      expect(
        unfenced(SQL.replace(/USING \(false\)/g, 'USING (true)')).length,
      ).toBeGreaterThan(0);
    });
    it('BP-BLUEPRINT-0098-001 FR-001: MUTATION removing the REVOKE from anon, authenticated makes the case fail', () => {
      expect(
        unfenced(
          SQL.replace(/REVOKE ALL ON/g, 'GRANT ALL ON').replace(
            /FROM anon, authenticated;/g,
            'TO anon, authenticated;',
          ),
        ).length,
      ).toBeGreaterThan(0);
    });
    it('BP-BLUEPRINT-0098-001 FR-001: MUTATION disabling RLS makes the case fail', () => {
      expect(
        unfenced(
          SQL.replace(
            /ENABLE ROW LEVEL SECURITY/g,
            'DISABLE ROW LEVEL SECURITY',
          ),
        ).length,
      ).toBeGreaterThan(0);
    });
    it('BP-BLUEPRINT-0098-001 FR-001: no policy names service_role: it reaches rows only through BYPASSRLS plus the backend tenant predicate', () => {
      expect(/TO[^;]*service_role/.test(SQL)).toBe(false);
      expect(
        /TO[^;]*service_role/.test(
          SQL.replace(/TO anon, authenticated/, 'TO service_role'),
        ),
      ).toBe(true);
    });
  },
);
