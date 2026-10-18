import assert from 'node:assert/strict';
import test from 'node:test';

import {
  constTruth,
  dynamicProtectionDdl,
  evaluateChain,
  findViolations,
  isOpenPolicy,
  opaqueDdl,
  replayChain,
  selftest,
} from './check-migration-rls.mjs';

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

const tenantTable = (t, extra = '') =>
  `CREATE TABLE public.${t} (id int, tenant_id uuid); ${enable(t)} CREATE POLICY p ON public.${t} USING (tenant_id IS NOT NULL); ${extra}`;

test('a CREATE TABLE built by string concatenation inside EXECUTE is replayed and refused', () => {
  const sql = "DO $$ BEGIN EXECUTE 'CREA'||'TE TABLE public.a5 (tenant_id uuid)'; END $$;";
  assert.deepEqual(problems(sql), ['a5:no-rls']);
  assert.equal(opaqueDdl(sql).length, 1);
  assert.equal(opaqueDdl("DO $$ BEGIN v := 'CREATE TABLE public.a6 (id int)'; EXECUTE v; END $$;").length, 1);
});

test('ALTER POLICY re-evaluates USING, WITH CHECK and TO', () => {
  assert.deepEqual(problems(tenantTable('a1', 'ALTER POLICY p ON public.a1 USING (true);')), ['a1:open-policy']);
  assert.deepEqual(problems(tenantTable('a2', 'ALTER POLICY p ON public.a2 WITH CHECK (true);')), ['a2:open-policy']);
  const opened = 'CREATE POLICY q ON public.a3 USING (true);';
  assert.deepEqual(problems(tenantTable('a3', opened)), ['a3:open-policy']);
  assert.deepEqual(problems(tenantTable('a3', `${opened} ALTER POLICY q ON public.a3 USING (false);`)), []);
  assert.deepEqual(problems(tenantTable('a4', `${opened.replace('a3', 'a4')} ALTER POLICY q ON public.a4 TO service_role;`)), []);
  assert.deepEqual(problems(tenantTable('a7', 'ALTER POLICY p ON public.a7 RENAME TO p2;')), []);
});

test('constant predicates are folded, data-dependent ones are not', () => {
  for (const open of ['true OR false', 'TRUE::boolean', 'NOT false', "'1'='1'", '(SELECT true)', "'x' = 'x'", '(true)', 'true AND NOT false', "'t'::boolean", 'CAST(true AS boolean)', '1 < 2']) {
    assert.equal(constTruth(open), true, open);
    assert.equal(isOpenPolicy(`CREATE POLICY p ON public.t USING (${open})`), true, open);
    assert.equal(isOpenPolicy(`CREATE POLICY p ON public.t FOR INSERT WITH CHECK (${open})`), true, open);
  }
  for (const closed of ['false', 'true AND false', 'NOT true', "'1'='2'", 'tenant_id IS NOT NULL', "current_setting('x') = 'y'", 'true AND tenant_id = auth.uid()', 'false OR x']) {
    assert.notEqual(constTruth(closed), true, closed);
    assert.equal(isOpenPolicy(`CREATE POLICY p ON public.t USING (${closed})`), false, closed);
  }
});

test('RENAME COLUMN tenant_id is tracked in both directions', () => {
  assert.deepEqual(problems(tenantTable('r1', 'ALTER TABLE public.r1 RENAME COLUMN tenant_id TO org_id;')), ['r1:unclassified-no-tenant-id']);
  assert.deepEqual(problems(tenantTable('r2', 'ALTER TABLE public.r2 RENAME tenant_id TO org_id;')), ['r2:unclassified-no-tenant-id']);
  const back = `CREATE TABLE public.r3 (id int, org_id uuid); ${enable('r3')} CREATE POLICY p ON public.r3 USING (org_id IS NOT NULL);
    ALTER TABLE public.r3 RENAME COLUMN org_id TO tenant_id;`;
  assert.deepEqual(problems(back), []);
  assert.deepEqual(problems(tenantTable('r4', 'ALTER TABLE public.r4 RENAME CONSTRAINT a TO b;')), []);
});

test('only the select list gives a CREATE TABLE AS / SELECT INTO table a tenant_id', () => {
  const finish = (t) => `${enable(t)} CREATE POLICY p ON public.${t} USING (id IS NOT NULL);`;
  const ctas = (t, select) => problems(`CREATE TABLE public.${t} AS ${select}; ${finish(t)}`);
  assert.deepEqual(ctas('c1', 'SELECT 1 AS id FROM public.nowhere WHERE tenant_id = 1'), ['c1:unclassified-no-tenant-id']);
  assert.deepEqual(ctas('c2', 'SELECT 1 AS id, 2 AS tenant_id'), []);
  assert.deepEqual(ctas('c3', 'SELECT s.tenant_id, s.id FROM public.nowhere s'), []);
  const star = `${tenantTable('src')} CREATE TABLE public.c4 AS SELECT * FROM public.src; ${finish('c4')}`;
  assert.deepEqual(problems(star), []);
  const starNoTenant = `CREATE TABLE public.plain (id int); CREATE TABLE public.c5 AS SELECT * FROM public.plain WHERE tenant_id = 1; ${finish('c5')}`;
  assert.ok(problems(starNoTenant).includes('c5:unclassified-no-tenant-id'));
  assert.deepEqual(problems(`SELECT 1 AS id INTO public.c6 FROM public.nowhere WHERE tenant_id = 1; ${finish('c6')}`), ['c6:unclassified-no-tenant-id']);
  assert.deepEqual(problems(`SELECT 1 AS tenant_id INTO public.c7; ${finish('c7')}`), []);
});

test('dynamic or function-body policy and RLS removal is refused, literal removal is replayed', () => {
  const dyn = (statement) => `DO $$ DECLARE t text; BEGIN EXECUTE format('${statement}', t); END $$;`;
  assert.deepEqual(dynamicProtectionDdl(dyn('DROP POLICY p ON public.%I')), ['dynamic DROP POLICY']);
  assert.deepEqual(dynamicProtectionDdl(dyn('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY')), ['dynamic DISABLE ROW LEVEL SECURITY']);
  assert.deepEqual(dynamicProtectionDdl(dyn('ALTER POLICY p ON public.%I USING (true)')), ['dynamic ALTER POLICY']);
  assert.deepEqual(dynamicProtectionDdl(dyn('CREATE POLICY p ON public.%I USING (true)')), ['dynamic open CREATE POLICY']);
  assert.deepEqual(dynamicProtectionDdl("DO $$ BEGIN EXECUTE 'DROP '||'POLICY p ON public.'||t; END $$;").length, 1);
  assert.deepEqual(
    dynamicProtectionDdl('CREATE FUNCTION public.f() RETURNS void AS $f$ BEGIN DROP POLICY p ON public.x; END $f$ LANGUAGE plpgsql;'),
    ['function-body DROP POLICY']);
  assert.deepEqual(dynamicProtectionDdl("DO $$ BEGIN EXECUTE 'DROP POLICY p ON public.x'; END $$;"), []);
  assert.deepEqual(problems(`${tenantTable('l1')} DO $$ BEGIN EXECUTE 'DROP POLICY p ON public.l1'; END $$;`), ['l1:no-policy']);
  const file = [{ name: '20260101000000_dyn.sql', sql: dyn('DROP POLICY p ON public.%I') }];
  assert.ok(evaluateChain(file, [], [], []).problems.some((p) => p.includes('dynamic DROP POLICY cannot be replayed')));
  assert.ok(!evaluateChain(file, [], [], ['20260101000000_dyn.sql']).problems.some((p) => p.includes('cannot be replayed')));
  assert.ok(evaluateChain([], [], [], ['20260101000000_gone.sql']).problems.some((p) => p.includes('stale DYNAMIC_DDL_LEGACY entry')));
});

test('a table rename moves its state: the new name is checked, the old one is gone', () => {
  const tables = replayChain([{ name: '20260101000000_t.sql', sql: 'CREATE TABLE public.o (tenant_id uuid); ALTER TABLE public.o RENAME TO n;' }]);
  assert.deepEqual([...tables.keys()], ['n']);
  assert.deepEqual(findViolations(tables, []).map((v) => `${v.table}:${v.problem}`), ['n:no-rls']);
});

test('a baseline entry whose violation was fixed is reported stale by evaluateChain', () => {
  const files = [{ name: '20260101000000_t.sql', sql: tenantTable('fixed') }];
  const { problems: found } = evaluateChain(files, [], [{ table: 'fixed', problem: 'no-rls' }]);
  assert.ok(found.some((p) => p.includes('stale baseline entry fixed: no-rls')));
});
