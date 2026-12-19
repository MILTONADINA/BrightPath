import assert from 'node:assert/strict';
import { fixtureRestoreProof, guardRemovalProof } from './revert-proof-fixture.mjs';

test('G6.2 grant checker enforcement removal fails the existing falsifier and restores', (t) => {
  guardRemovalProof(t, {
    testFile: import.meta.url,
    checker: 'check-grant-before-rls.mjs',
    testName: 'a write grant whose only policy is a tenant predicate is the falsifier',
    needle: 'if (permissive.every(policyGated)) continue;',
    replacement: 'if (permissive.length > 0) continue;',
  });
});

test('G6.2 grant disk fixture rejects tenant-only writes and restores', (t) => {
  const bad = `CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}GRANT UPDATE ON public.t TO authenticated;`;
  const clean = bad + 'REVOKE UPDATE ON public.t FROM authenticated;';
  fixtureRestoreProof(t, 'grant-before-rls', bad, clean,
    (sql) => findViolations(chain({ '20260101000000_a.sql': sql })));
});
import test from 'node:test';

import {
  baselineProblems,
  effectiveWrites,
  findViolations,
  isTenantOnly,
  replay,
  selftest,
  splitSql,
} from './check-grant-before-rls.mjs';

const chain = (files) => replay(Object.entries(files).map(([name, sql]) => ({ name, sql })));
const tenant = 'CREATE POLICY p ON public.t FOR ALL TO authenticated USING (tenant_id = get_user_tenant_id());';
const enable = 'ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;';

test('inline selftest passes', () => {
  assert.deepEqual(selftest(), []);
});

test('the baseline file cannot raise its ceiling past the in-code BASELINE_CEILING', () => {
  const finding = [{ table: 'students', problem: 'tenant-only-write:UPDATE', detail: 'x', detailHash: 'abc' }];
  // Recording the violation AND raising the JSON ceiling is not enough: the reviewed constant (0) still binds.
  const problems = baselineProblems(finding, { violations: finding, ceiling: 1 }, []);
  assert.ok(problems.some((problem) => problem.includes('exceeds BASELINE_CEILING 0')), problems.join('\n'));
  // The live baseline (ceiling 0, no violations) is within the constant.
  assert.deepEqual(baselineProblems([], { violations: [], ceiling: 0 }, []), []);
});

test('a tenant predicate is a tenant predicate, a role check is not', () => {
  assert.equal(isTenantOnly('tenant_id = get_user_tenant_id()'), true);
  assert.equal(isTenantOnly('(tenant_id = get_user_tenant_id()) AND (tenant_id = auth_tenant_id())'), true);
  assert.equal(isTenantOnly('tenant_id = get_user_tenant_id() OR true'), false);
  assert.equal(isTenantOnly('true'), false);
  assert.equal(isTenantOnly('tenant_id IS NOT NULL'), false);
  assert.equal(isTenantOnly('tenant_id = get_user_tenant_id() AND owner_id = auth.uid()'), false);
});

test('a write grant whose only policy is a tenant predicate is the falsifier', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}GRANT UPDATE ON public.t TO authenticated;`,
  });
  assert.deepEqual(
    findViolations(state).map((entry) => `${entry.table}:${entry.problem}`),
    ['t:tenant-only-write:UPDATE'],
  );
});

test('a role or ownership predicate keeps the same grant legitimate', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid, owner_id uuid);${enable}
      CREATE POLICY p ON public.t FOR ALL TO authenticated
        USING (tenant_id = get_user_tenant_id() AND owner_id = auth.uid());
      GRANT UPDATE ON public.t TO authenticated;`,
  });
  assert.deepEqual(findViolations(state), []);
});

test('a REVOKE ALL removes individual grants, not an ALL token', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}
      GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
      REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM authenticated;`,
  });
  assert.deepEqual([...effectiveWrites(state, 't')], []);
  assert.deepEqual(findViolations(state), []);
});

test('PUBLIC grants are inherited by authenticated', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}GRANT ALL ON public.t TO PUBLIC;`,
  });
  assert.deepEqual(
    findViolations(state).map((entry) => entry.problem).sort(),
    ['tenant-only-write:DELETE', 'tenant-only-write:INSERT', 'tenant-only-write:UPDATE'],
  );
});

test('default privileges reach tables created later and a revoke stops them', () => {
  const granted = chain({
    '20260101000000_a.sql': `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT ON TABLES TO authenticated;
      CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}`,
  });
  assert.deepEqual([...effectiveWrites(granted, 't')], ['INSERT']);
  const revoked = chain({
    '20260101000000_a.sql': `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT ON TABLES TO authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT ON TABLES FROM authenticated;
      CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}`,
  });
  assert.deepEqual([...effectiveWrites(revoked, 't')], []);
});

test('a write grant with no applicable policy is RLS-denied, not a violation', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}GRANT INSERT ON public.t TO authenticated;`,
  });
  assert.deepEqual(findViolations(state), []);
});

test('a write grant without RLS is flagged', () => {
  const state = chain({
    '20260101000000_a.sql': 'CREATE TABLE public.t (tenant_id uuid); GRANT INSERT ON public.t TO authenticated;',
  });
  assert.deepEqual(
    findViolations(state).map((entry) => entry.problem),
    ['write-grant-without-rls'],
  );
});

test('a dynamic GRANT is refused while a dynamic REVOKE is not', () => {
  const grant = chain({
    '20260101000000_a.sql': "DO $$ BEGIN EXECUTE format('GRANT INSERT ON TABLE %I TO authenticated', 'x'); END $$;",
  });
  assert.equal(grant.dynamicGrants.length, 1);
  const revoke = chain({
    '20260101000000_a.sql': "DO $$ BEGIN EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', 'x'); END $$;",
  });
  assert.equal(revoke.dynamicGrants.length, 0);
});

test('a dynamic default-privilege revoke removes the inherited grant', () => {
  const state = chain({
    '20260101000000_a.sql': `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT ON TABLES TO authenticated;
      DO $$ BEGIN EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated, PUBLIC', 'postgres'); END $$;
      CREATE TABLE public.t (tenant_id uuid);${enable}${tenant}`,
  });
  assert.deepEqual([...effectiveWrites(state, 't')], []);
});

test('a statement splitter keeps a semicolon inside a dollar quote or a string', () => {
  const { statements } = splitSql(
    "CREATE TABLE public.t (x text DEFAULT 'a;b'); DO $$ BEGIN NULL; END $$; GRANT SELECT ON public.t TO authenticated;",
  );
  assert.equal(statements.length, 3);
  assert.match(statements[0], /a;b/);
  assert.match(statements[1], /NULL; END/);
});

test('a restrictive-only policy grants nothing and is not the gate', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}
      CREATE POLICY narrow ON public.t AS RESTRICTIVE FOR ALL TO authenticated
        USING (tenant_id = get_user_tenant_id());
      GRANT UPDATE ON public.t TO authenticated;`,
  });
  assert.deepEqual(findViolations(state), []);
});

test('a permissive write policy with no predicate is an open write', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}
      CREATE POLICY open ON public.t FOR INSERT TO authenticated WITH CHECK (true);
      GRANT INSERT ON public.t TO authenticated;`,
  });
  assert.deepEqual(
    findViolations(state).map((entry) => `${entry.table}:${entry.problem}`),
    ['t:tenant-only-write:INSERT'],
  );
});

test("a table's own SELECT policy does not gate a write", () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid);${enable}
      CREATE POLICY read_only ON public.t FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
      GRANT UPDATE ON public.t TO authenticated;`,
  });
  assert.deepEqual(findViolations(state), []);
});

test('a tenant-only permissive policy beside an ownership one still opens the write (policies OR)', () => {
  const state = chain({
    '20260101000000_a.sql': `CREATE TABLE public.t (tenant_id uuid, owner_id uuid);${enable}${tenant}
      CREATE POLICY own ON public.t FOR UPDATE TO authenticated USING (owner_id = auth.uid());
      GRANT UPDATE ON public.t TO authenticated;`,
  });
  assert.deepEqual(
    findViolations(state).map((entry) => `${entry.table}:${entry.problem}`),
    ['t:tenant-only-write:UPDATE'],
  );
});
