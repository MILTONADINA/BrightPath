import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateChain, findViolations, isOpenPolicy, opaqueDdl, replayChain, selftest } from './check-migration-rls.mjs';

const problems = (sql, allow = []) => {
  const tables = replayChain([{ name: '20260101000000_t.sql', sql }]);
  return findViolations(tables, allow).map((v) => `${v.table}:${v.problem}`);
};
const enable = (t) => `ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`;

test('inline selftest passes', () => {
  assert.deepEqual(selftest(), []);
});

test('a table with no RLS is flagged', () => {
  assert.deepEqual(problems('CREATE TABLE public.a (tenant_id uuid);'), ['a:no-rls']);
});

test('a partitioned parent and its child are both flagged', () => {
  const sql = `CREATE TABLE public.p (id int, tenant_id uuid) PARTITION BY LIST (tenant_id);
    CREATE TABLE public.p_1 PARTITION OF public.p FOR VALUES IN ('a');`;
  assert.deepEqual(problems(sql), ['p:no-rls', 'p_1:no-rls']);
});

test('a table created inside a DO block is flagged', () => {
  assert.deepEqual(problems('DO $$ BEGIN CREATE TABLE public.d (tenant_id uuid); END $$;'), ['d:no-rls']);
});

test('USING (true) on a tenant table is an open policy, not coverage', () => {
  const sql = `CREATE TABLE public.o (tenant_id uuid); ${enable('o')} CREATE POLICY p ON public.o USING (true);`;
  assert.deepEqual(problems(sql), ['o:open-policy']);
});

test('isOpenPolicy separates open, service-role-only, restrictive and deny policies', () => {
  assert.equal(isOpenPolicy('CREATE POLICY p ON public.t FOR ALL TO authenticated USING (true)'), true);
  assert.equal(isOpenPolicy('CREATE POLICY p ON public.t FOR INSERT WITH CHECK (true)'), true);
  assert.equal(isOpenPolicy('CREATE POLICY p ON public.t TO service_role USING (true)'), false);
  assert.equal(isOpenPolicy('CREATE POLICY p ON public.t AS RESTRICTIVE USING (true)'), false);
  assert.equal(isOpenPolicy('CREATE POLICY p ON public.t USING (false)'), false);
});

test('CREATE SCHEMA with a nested CREATE TABLE is refused', () => {
  assert.equal(opaqueDdl('CREATE SCHEMA IF NOT EXISTS public CREATE TABLE s (tenant_id uuid);').length, 1);
  assert.equal(opaqueDdl('CREATE SCHEMA archive;').length, 0);
});

test('evaluateChain turns an uncovered table into a blocking problem', () => {
  const files = [{ name: '20260101000000_t.sql', sql: 'CREATE TABLE public.z (tenant_id uuid);' }];
  assert.ok(evaluateChain(files, [], []).problems.some((p) => p.includes('new violation z: no-rls')));
});
