import assert from 'node:assert/strict';
import { fixtureRestoreProof, guardRemovalProof } from './revert-proof-fixture.mjs';

test('G6.2 RLS checker enforcement removal fails the existing no-RLS assertion and restores', (t) => {
  guardRemovalProof(t, {
    testFile: import.meta.url,
    checker: 'check-migration-rls.mjs',
    testName: 'a table with no RLS is flagged',
    needle: "if (!state.rls) violations.push({ table, problem: 'no-rls' });",
    replacement: 'if (!state.rls) void state;',
  });
});

test('G6.2 RLS disk fixture rejects missing RLS and restores', (t) => {
  const create = 'CREATE TABLE public.a (tenant_id uuid);';
  fixtureRestoreProof(t, 'migration-rls', create,
    `${create}${enable('a')} CREATE POLICY p ON public.a FOR ALL TO authenticated USING (tenant_id = public.get_user_tenant_id());`,
    problems);
});
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import {
  bindsCaller,
  bindsCallerCanonical,
  canonicalise,
  constTruth,
  dynamicProtectionDdl,
  evaluateChain,
  findViolations,
  isOpenPolicy,
  migrationNameProblems,
  legacyStaleProblems,
  nonPublicTableDdl,
  opaqueDdl,
  PRIVILEGE_LEGACY,
  PRIVILEGE_LEGACY_SIZE,
  AUTHORITY_FN_LEGACY,
  AUTHORITY_FN_LEGACY_SIZE,
  DYNAMIC_DDL_LEGACY,
  DYNAMIC_DDL_LEGACY_SIZE,
  VARIABLE_FORMAT_LEGACY,
  VARIABLE_FORMAT_LEGACY_SIZE,
  privilegeDdl,
  PINNED_ROLES,
  PINNED_ROLES_SIZE,
  privilegeProblems,
  policyFunctionNames,
  allowlistPinProblems,
  ALLOWLIST_SIZE,
  ALLOWLIST_SHA256,
  TENANT_RESOLVER_LEGACY,
  TENANT_RESOLVER_LEGACY_SIZE,
  replayChain,
  effectiveStatement,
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

test('round 48 (finding 2): CASE ... ELSE inside a DO block is not the IF\'s ELSE and never crashes the scan', () => {
  const t = 'CREATE TABLE public.ctl (tenant_id uuid);';
  const prot = `${enable('ctl')} CREATE POLICY pol ON public.ctl FOR ALL TO authenticated USING (tenant_id = public.get_user_tenant_id());`;
  const doBlock = (body) => `${t} DO $$ BEGIN ${body} END $$;`;
  // Rejected: protection placed in a dead `IF false` branch behind a CASE's own ELSE is not protection.
  for (const [name, body] of [
    ['CASE expression ELSE', `IF false THEN PERFORM CASE WHEN x THEN 1 ELSE 2 END; ${prot} END IF;`],
    ['CASE statement ELSE', `IF false THEN CASE WHEN x THEN NULL; ELSE NULL; END CASE; ${prot} END IF;`],
    ['CASE inside the IF condition', `IF false THEN IF CASE WHEN x THEN true ELSE false END THEN NULL; END IF; ${prot} END IF;`],
    ["'else' inside a string literal", `IF false THEN PERFORM 'else'; ${prot} END IF;`],
  ]) assert.deepEqual(problems(doBlock(body)), ['ctl:no-rls'], name);
  // Accepted controls: the same protection run unconditionally, or in the ELSE of a dead IF, counts.
  for (const [name, body] of [
    ['unconditional after a CASE expression', `PERFORM CASE WHEN x THEN 1 ELSE 2 END; ${prot}`],
    ['UPDATE ... CASE ... ELSE then DDL', `UPDATE public.ctl SET a = CASE WHEN b THEN 1 ELSE 2 END; ${prot}`],
    ['real ELSE of a dead IF', `IF false THEN NULL; ELSE ${prot} END IF;`],
  ]) assert.deepEqual(problems(doBlock(body)), [], name);
  // A CASE ... ELSE ahead of DDL used to throw (`reading 'prevDead'`); it must just analyse.
  assert.deepEqual(problems(`${t} ${prot} DO $$ BEGIN UPDATE public.ctl SET a = CASE WHEN b THEN 1 ELSE 2 END; CREATE INDEX i ON public.ctl (a); END $$;`), []);
  // Control: the bare table is still flagged.
  assert.deepEqual(problems(t), ['ctl:no-rls']);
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
  `CREATE TABLE public.${t} (id int, tenant_id uuid); ${enable(t)} CREATE POLICY p ON public.${t} USING (tenant_id = public.get_user_tenant_id()); ${extra}`;

test('a CREATE TABLE built by string concatenation inside EXECUTE is replayed and refused', () => {
  const sql = "DO $$ BEGIN EXECUTE 'CREA'||'TE TABLE public.a5 (tenant_id uuid)'; END $$;";
  assert.deepEqual(problems(sql), ['a5:no-rls']);
  assert.equal(opaqueDdl(sql).length, 1);
  assert.equal(opaqueDdl("DO $$ BEGIN v := 'CREATE TABLE public.a6 (id int)'; EXECUTE v; END $$;").length, 1);
});

test('a CREATE TABLE spliced by concat, concat_ws, format %s or replace inside EXECUTE is opaque', () => {
  for (const exec of [
    "concat('CREATE ', 'TABLE public.sp3 (x int)')",
    "format('CREATE %s public.f1 (x int)', 'TABLE')",
    "concat_ws(' ', 'CREATE', 'TABLE', 'public.f2 (x int)')",
    "replace('CREATE XX public.r1 (x int)', 'XX', 'TABLE')",
  ]) {
    assert.equal(opaqueDdl(`DO $$ BEGIN EXECUTE ${exec}; END $$;`).length, 1, exec);
  }
  assert.equal(opaqueDdl("DO $$ DECLARE v text; BEGIN v := concat('CREATE ', 'TABLE public.z (x int)'); EXECUTE v; END $$;").length, 1);
});

test('non-table dynamic EXECUTE and trigger EXECUTE FUNCTION in a DO block are not opaque', () => {
  assert.equal(opaqueDdl("DO $$ BEGIN EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', 't'); END $$;").length, 0);
  assert.equal(opaqueDdl("DO $$ BEGIN EXECUTE format('CREATE POLICY p ON public.%I USING (tenant_id = public.get_user_tenant_id())', 't'); END $$;").length, 0);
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
  for (const closed of ['false', 'true AND false', 'NOT true', "'1'='2'", "current_setting('x') = 'y'", 'true AND tenant_id = auth.uid()', 'false OR x']) {
    assert.notEqual(constTruth(closed), true, closed);
    assert.equal(isOpenPolicy(`CREATE POLICY p ON public.t USING (${closed})`), false, closed);
  }
});

test('RENAME COLUMN tenant_id is tracked in both directions', () => {
  assert.deepEqual(problems(tenantTable('r1', 'ALTER TABLE public.r1 RENAME COLUMN tenant_id TO org_id;')), ['r1:unclassified-no-tenant-id']);
  assert.deepEqual(problems(tenantTable('r2', 'ALTER TABLE public.r2 RENAME tenant_id TO org_id;')), ['r2:unclassified-no-tenant-id']);
  const back = `CREATE TABLE public.r3 (id int, org_id uuid); ${enable('r3')} CREATE POLICY p ON public.r3 USING (id = auth.uid());
    ALTER TABLE public.r3 RENAME COLUMN org_id TO tenant_id;`;
  assert.deepEqual(problems(back), []);
  assert.deepEqual(problems(tenantTable('r4', 'ALTER TABLE public.r4 RENAME CONSTRAINT a TO b;')), []);
});

test('only the select list gives a CREATE TABLE AS / SELECT INTO table a tenant_id', () => {
  const finish = (t) => `${enable(t)} CREATE POLICY p ON public.${t} USING (id = auth.uid());`;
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
  const pinned = { '20260101000000_dyn.sql': createHash('sha256').update(file[0].sql).digest('hex') };
  assert.ok(evaluateChain(file, [], [], {}).problems.some((p) => p.includes('dynamic DROP POLICY cannot be replayed')));
  assert.ok(!evaluateChain(file, [], [], pinned).problems.some((p) => p.includes('cannot be replayed')));
  assert.ok(evaluateChain([], [], [], { '20260101000000_gone.sql': 'x'.repeat(64) }).problems.some((p) => p.includes('stale DYNAMIC_DDL_LEGACY entry')));
  // Round 39 (finding 6): the exemption is content-addressed, so an edited file or a new name is not exempt.
  const edited = [{ ...file[0], sql: `${file[0].sql}\n-- edited` }];
  assert.ok(evaluateChain(edited, [], [], pinned).problems.some((p) => p.includes('dynamic DROP POLICY cannot be replayed')));
  assert.ok(evaluateChain(edited, [], [], pinned).problems.some((p) => p.includes('stale DYNAMIC_DDL_LEGACY entry') && p.includes('content changed')));
  assert.ok(evaluateChain(file, [], [], pinned).problems.some((p) => p.includes('DYNAMIC_DDL_LEGACY') && p.includes('below its ceiling')), 'a list shorter than its size pin must lower the pin');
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

test('protection inside a conditional DO branch is not credited; a dead branch still never runs', () => {
  const tbl = 'CREATE TABLE public.c (id int, tenant_id uuid);';
  const guarded = (cond) => `${tbl} DO $$ BEGIN IF ${cond} THEN ${enable('c')} CREATE POLICY deny ON public.c USING (false); END IF; END $$;`;
  assert.deepEqual(problems(guarded('2 = 3')), ['c:no-rls']);
  assert.deepEqual(problems(guarded('EXISTS (SELECT 1)')), ['c:no-rls']);
  assert.deepEqual(problems(`${tbl} DO $$ BEGIN IF true THEN ${enable('c')} ELSE NULL; END IF; END $$;`), ['c:no-rls']);
  const unconditional = `${tbl} DO $$ BEGIN ${enable('c')} CREATE POLICY deny ON public.c USING (false); END $$;`;
  assert.deepEqual(problems(unconditional), []);
  // a conditional ALTER POLICY that opens a closed policy is applied; one that closes an open policy is not
  const closed = `${tbl} ${enable('c')} CREATE POLICY p ON public.c USING (false);`;
  assert.deepEqual(problems(`${closed} DO $$ BEGIN IF x THEN ALTER POLICY p ON public.c USING (true); END IF; END $$;`), ['c:open-policy']);
});

test('ENABLE ROW LEVEL SECURITY inside a quoted string literal is data, not a command', () => {
  const sql = `CREATE TABLE public.q (id uuid, tenant_id uuid);
    ALTER TABLE public.q ADD COLUMN note text DEFAULT 'ENABLE ROW LEVEL SECURITY';
    CREATE POLICY deny ON public.q USING (false);`;
  assert.deepEqual(problems(sql), ['q:no-rls']);
  assert.deepEqual(problems(`${sql} ${enable('q')}`), []);
});

test('the NOT EXISTS pg_policy idempotency guard credits its own policy and nothing broader', () => {
  const tbl = `CREATE TABLE public.g (id int, tenant_id uuid); ${enable('g')}`;
  const guard = (cond, body = 'CREATE POLICY g_iso ON public.g USING (false);') =>
    `${tbl} DO $$ BEGIN IF ${cond} THEN ${body} END IF; END $$;`;
  const absent = "NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='g_iso' AND polrelid='public.g'::regclass)";
  assert.deepEqual(problems(guard(absent)), []);
  assert.deepEqual(problems(guard("NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='other')")), ['g:no-policy']);
  assert.deepEqual(problems(guard(`${absent} AND 2 = 3`)), ['g:no-policy']);
  assert.deepEqual(problems(guard("EXISTS (SELECT 1 FROM pg_policy WHERE polname='g_iso')")), ['g:no-policy']);
});

test('a branch that creates the table protects it; DROP TABLE hides one only under its own existence guard', () => {
  const made = `DO $$ BEGIN IF to_regclass('public.m') IS NULL THEN CREATE TABLE public.m (id int, tenant_id uuid);
    ${enable('m')} CREATE POLICY deny ON public.m USING (false); END IF; END $$;`;
  assert.deepEqual(problems(made), []);
  const bare = 'CREATE TABLE public.m (id int, tenant_id uuid);';
  assert.deepEqual(problems(`${bare} DO $$ BEGIN IF 2 = 3 THEN DROP TABLE public.m; END IF; END $$;`), ['m:no-rls']);
  assert.deepEqual(problems(`${bare} DO $$ BEGIN IF to_regclass('public.m') IS NOT NULL THEN DROP TABLE public.m; END IF; END $$;`), []);
  assert.deepEqual(problems(`${bare} DO $$ BEGIN IF to_regclass('public.zzz') IS NOT NULL THEN DROP TABLE public.m; END IF; END $$;`), ['m:no-rls']);
});

test('a function or procedure body that assembles CREATE TABLE dynamically is opaque', () => {
  for (const exec of [
    "'CRE'||'ATE TABLE public.zz (tenant_id uuid)'",
    "concat('CREATE ', 'TABLE public.zz (tenant_id uuid)')",
    "format('CREATE %s public.zz (tenant_id uuid)', 'TABLE')",
  ]) {
    const fn = `CREATE FUNCTION public.mk() RETURNS void LANGUAGE plpgsql AS $$ BEGIN EXECUTE ${exec}; END $$; SELECT public.mk();`;
    assert.equal(opaqueDdl(fn).length >= 1, true, exec);
  }
  const quoted = "CREATE FUNCTION public.mk() RETURNS void LANGUAGE plpgsql AS ' BEGIN EXECUTE concat(''CREATE '', ''TABLE public.zz (x int)''); END ';";
  assert.equal(opaqueDdl(quoted).length >= 1, true);
  const benign = "CREATE FUNCTION public.ok() RETURNS void LANGUAGE plpgsql AS $$ BEGIN EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', 't'); END $$;";
  assert.equal(opaqueDdl(benign).length, 0);
});

test('a backslash-escaped quote in E-string does not hide the next statement', () => {
  const sql = "SELECT E'a\\'; ' ; CREATE TABLE public.esc (tenant_id uuid);";
  assert.deepEqual(problems(sql), ['esc:no-rls']);
  assert.deepEqual(problems("SELECT 'a\\'; CREATE TABLE public.plain (tenant_id uuid);"), ['plain:no-rls']);
});

test('self-comparison and signed-in-only predicates name no tenant and are open', () => {
  for (const open of ['tenant_id = tenant_id', 'tenant_id=tenant_id', 'auth.uid() IS NOT NULL', "auth.role() = 'authenticated'", '(tenant_id)::uuid = tenant_id',
    '(select auth.uid()) IS NOT NULL', '( SELECT auth.uid() ) IS NOT NULL', 'tenant_id IS NOT NULL', 'EXISTS (SELECT 1)', 'auth.role() IS NOT NULL',
    '((SELECT auth.uid()) IS NOT NULL) AND (tenant_id IS NOT NULL)']) {
    assert.equal(isOpenPolicy(`CREATE POLICY p ON public.t USING (${open})`), true, open);
  }
  for (const closed of ['tenant_id = other_id', 'tenant_id = auth.uid()', 'EXISTS (SELECT 1 FROM public.m WHERE m.user_id = auth.uid())']) {
    assert.equal(isOpenPolicy(`CREATE POLICY p ON public.t USING (${closed})`), false, closed);
  }
  const sql = `CREATE TABLE public.sc (tenant_id uuid); ${enable('sc')} CREATE POLICY p ON public.sc USING (tenant_id = tenant_id);`;
  assert.deepEqual(problems(sql), ['sc:open-policy']);
});

test('a policy on a tenant table must name a tenant or the caller, not just be non-constant', () => {
  const on = (name, using) => problems(`CREATE TABLE public.${name} (id int, tenant_id uuid, flag int); ${enable(name)} CREATE POLICY p ON public.${name} FOR ALL TO authenticated USING (${using});`);
  for (const bad of ['flag > 0', '(select auth.uid()) IS NOT NULL', 'tenant_id IS NOT NULL', 'EXISTS (SELECT 1)', 'auth.role() IS NOT NULL', 'auth.uid() IS NOT NULL AND flag > 0']) {
    assert.deepEqual(on('pt', bad), ['pt:open-policy'], bad);
  }
  for (const good of ['tenant_id = public.get_user_tenant_id()', 'id = (select auth.uid())', 'false', 'public.is_platform_admin()']) {
    assert.deepEqual(on('pg', good), [], good);
  }
  for (const bad of ['length(tenant_id::text) > 0', "coalesce(tenant_id, '') <> ''", 'public.is_anything()', 'tenant_id = tenant_id AND flag = 1',
    'tenant_id IS NOT NULL AND public.get_user_tenant_id() IS NOT NULL', 'public.is_platform_admin() OR flag > 0']) {
    assert.deepEqual(on('pb', bad), ['pb:open-policy'], `USING ${bad}`);
    const withCheck = problems(`CREATE TABLE public.pw (id int, tenant_id uuid, flag int); ${enable('pw')} CREATE POLICY p ON public.pw FOR INSERT TO authenticated WITH CHECK (${bad});`);
    assert.deepEqual(withCheck, ['pw:open-policy'], `CHECK ${bad}`);
  }
  for (const good of ["tenant_id = (auth.jwt() ->> 'tenant_id')::uuid", 'tenant_id = tenant_id AND tenant_id = public.get_user_tenant_id()',
    'tenant_id IN (SELECT m.tenant_id FROM public.memberships m WHERE m.user_id = (select auth.uid()))']) {
    assert.deepEqual(on('pg2', good), [], good);
  }
  for (const inverted of ['tenant_id <> public.get_user_tenant_id()', 'NOT (tenant_id = public.get_user_tenant_id())',
    'tenant_id != public.get_user_tenant_id()', 'tenant_id = public.get_user_tenant_id() IS FALSE', 'tenant_id > public.get_user_tenant_id()',
    "tenant_id = current_setting('x')::uuid", "tenant_id = current_setting('app.tenant', true)::uuid",
    'auth.uid() <> id', 'id != (select auth.uid())', 'NOT public.is_platform_admin()',
    'tenant_id NOT IN (SELECT m.tenant_id FROM public.memberships m WHERE m.user_id = (select auth.uid()))']) {
    assert.deepEqual(on('pi', inverted), ['pi:open-policy'], `inverted ${inverted}`);
  }
  for (const tautology of ['tenant_id IN (SELECT tenant_id FROM public.profiles WHERE auth.uid() = auth.uid())',
    'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE auth.uid() = id OR true)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id IN (SELECT id FROM public.p2 WHERE auth.uid() = auth.uid()))']) {
    assert.deepEqual(on('ps', tautology), ['ps:open-policy'], `subquery ${tautology}`);
  }
  for (const setOp of ['tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION SELECT tenant_id FROM public.profiles)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION ALL SELECT tenant_id FROM public.profiles)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION SELECT tenant_id FROM public.profiles WHERE true)',
    'EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() UNION SELECT 1 FROM public.profiles)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION TABLE public.profiles)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION ALL TABLE public.profiles)',
    'EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() UNION TABLE public.profiles)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION VALUES (tenant_id))',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION WITH x AS (SELECT 1) SELECT 1)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION SELECT tenant_id)',
    'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION SELECT tenant_id WHERE true)',
    'tenant_id IN (SELECT tenant_id UNION SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid())']) {
    assert.deepEqual(on('pu', setOp), ['pu:open-policy'], `set operation ${setOp}`);
  }
  assert.deepEqual(on('pug', 'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION ALL SELECT tenant_id FROM public.memberships m WHERE m.user_id = auth.uid())'), [], 'every branch binds');
  for (const good of ['tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())',
    'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id IN (SELECT id FROM public.p2 WHERE p2.user_id = auth.uid()))']) {
    assert.deepEqual(on('psg', good), [], good);
  }
  for (const good of ["tenant_id = (current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_id')::uuid",
    "tenant_id = current_setting('request.jwt.claim.tenant_id', true)::uuid", 'tenant_id = ANY (ARRAY[public.get_user_tenant_id()])']) {
    assert.deepEqual(on('pj', good), [], good);
  }
  for (const wrapped of ['tenant_id = coalesce(public.get_user_tenant_id(), tenant_id)',
    'tenant_id = nullif(public.get_user_tenant_id(), tenant_id)', 'tenant_id = greatest(public.get_user_tenant_id(), tenant_id)',
    'tenant_id = CASE WHEN public.get_user_tenant_id() IS NULL THEN tenant_id ELSE public.get_user_tenant_id() END',
    "tenant_id = current_setting('request.jwt.claims')::json->>'x'",
    "tenant_id = (auth.jwt() ->> 'x')::uuid"]) {
    assert.deepEqual(on('pc', wrapped), ['pc:open-policy'], `wrapped ${wrapped}`);
  }
  for (const selfMember of ['tenant_id IN (public.get_user_tenant_id(), tenant_id)',
    'tenant_id = ANY (ARRAY[public.get_user_tenant_id(), tenant_id])',
    'tenant_id IN ((SELECT public.get_user_tenant_id()), tenant_id)',
    'tenant_id = ANY (ARRAY[(SELECT public.get_user_tenant_id()), tenant_id])']) {
    assert.deepEqual(on('psm', selfMember), ['psm:open-policy'], `self-inclusive ${selfMember}`);
  }
  const insertCheck = (check) => problems(`CREATE TABLE public.ic (tenant_id uuid); ${enable('ic')} CREATE POLICY p ON public.ic FOR INSERT TO authenticated WITH CHECK (${check});`);
  assert.deepEqual(insertCheck('((SELECT auth.uid()) IS NOT NULL) AND (tenant_id IS NOT NULL)'), ['ic:open-policy']);
  assert.deepEqual(insertCheck('tenant_id = public.get_user_tenant_id()'), []);
});

// CTO ruling 2026-10-19: one canonical form, one decision. Every bypass fixture
// from rounds 13-30 (plus r30's) and every generated paren / SELECT-wrapper /
// whitespace / case variant must get the verdict of its canonical form.
const ACCEPTED = [
  'tenant_id = public.get_user_tenant_id()',
  "tenant_id = (auth.jwt() ->> 'tenant_id')::uuid",
  'tenant_id = tenant_id AND tenant_id = public.get_user_tenant_id()',
  'tenant_id IN (SELECT m.tenant_id FROM public.memberships m WHERE m.user_id = (select auth.uid()))',
  'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())',
  'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id IN (SELECT id FROM public.p2 WHERE p2.user_id = auth.uid()))',
  'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION ALL SELECT tenant_id FROM public.memberships m WHERE m.user_id = auth.uid())',
  "tenant_id = (current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_id')::uuid",
  "tenant_id = current_setting('request.jwt.claim.tenant_id', true)::uuid",
  "user_id = (auth.jwt() ->> 'sub')::uuid", "(current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid = user_id",
  'tenant_id = ANY (ARRAY[public.get_user_tenant_id()])',
  'tenant_id IN (public.get_user_tenant_id())',
  "tenant_id IN ((auth.jwt() ->> 'tenant_id')::uuid)", "(auth.jwt() ->> 'tenant_id')::uuid = tenant_id",
  'id = auth.uid()',
  'false',
  'public.is_platform_admin()',
  // Round 38: each allowlisted authority shape is one schema-anchored call (or a column in its result set).
  "public.user_has_role('owner')", "public.user_has_role(ARRAY['owner','admin'])", 'public.is_org_admin()', 'is_org_admin()',
  'id IN (public.user_org_ids())', 'id = ANY (public.user_org_ids())', 'app_private.can_admin_organization(id)',
  'app_private.can_manage_role_scope(tenant_id, id)', 'app_private.is_active_conversation_participant(id)',
  "EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = (SELECT auth.uid()) AND ur.role IN ('platform_admin', 'super_admin'))",
  'EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = tv.id AND cp.user_id = auth.uid())',
];
const REJECTED = [
  // Round 38: whole-atom authority grammar, schema-anchored, and a membership EXISTS must be tied to the row.
  'public.is_platform_admin() IS NOT NULL', "public.user_has_role('x') IN (true, false)",
  'public.is_platform_admin() = ANY (ARRAY[true, false])', "public.user_has_role('a') = public.user_has_role('b')",
  'EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = auth.uid())', 'evil.is_platform_admin()',
  'app_private.is_platform_admin()', 'public.can_admin_organization(id)', 'public.user_has_role(flag)',
  'public.is_platform_admin() = true',
  'EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = pr.id AND pr.user_id = auth.uid())',
  'EXISTS (SELECT 1 FROM public.conversation_participants cp WHERE cp.conversation_id = id AND cp.user_id = auth.uid())',
  "EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('owner'))",
  "EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('platform_admin', 'x'))",
  "EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role IN ('platform_admin')) = EXISTS (SELECT 1)",
  'flag > 0', 'tenant_id IS NOT NULL', 'EXISTS (SELECT 1)', 'auth.role() IS NOT NULL', 'auth.uid() IS NOT NULL AND flag > 0',
  'length(tenant_id::text) > 0', "coalesce(tenant_id, '') <> ''", 'public.is_anything()', 'tenant_id = tenant_id AND flag = 1',
  'tenant_id IS NOT NULL AND public.get_user_tenant_id() IS NOT NULL', 'public.is_platform_admin() OR flag > 0',
  'tenant_id <> public.get_user_tenant_id()', 'NOT (tenant_id = public.get_user_tenant_id())',
  'tenant_id != public.get_user_tenant_id()', 'tenant_id = public.get_user_tenant_id() IS FALSE',
  'tenant_id > public.get_user_tenant_id()', "tenant_id = current_setting('x')::uuid",
  "tenant_id = current_setting('app.tenant', true)::uuid", 'auth.uid() <> id', 'id != (select auth.uid())',
  'NOT public.is_platform_admin()',
  'tenant_id NOT IN (SELECT m.tenant_id FROM public.memberships m WHERE m.user_id = (select auth.uid()))',
  'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE auth.uid() = auth.uid())',
  'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE auth.uid() = id OR true)',
  'tenant_id IN (SELECT tenant_id FROM public.profiles)',
  'tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id IN (SELECT id FROM public.p2 WHERE auth.uid() = auth.uid()))',
  'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION SELECT tenant_id FROM public.profiles)',
  'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION ALL TABLE public.profiles)',
  'tenant_id IN (SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid() UNION VALUES (tenant_id))',
  'tenant_id IN (SELECT tenant_id UNION SELECT tenant_id FROM public.profiles p WHERE p.id = auth.uid())',
  'tenant_id = coalesce(public.get_user_tenant_id(), tenant_id)', 'tenant_id = nullif(public.get_user_tenant_id(), tenant_id)',
  'tenant_id = greatest(public.get_user_tenant_id(), tenant_id)',
  'tenant_id = CASE WHEN public.get_user_tenant_id() IS NULL THEN tenant_id ELSE public.get_user_tenant_id() END',
  "tenant_id = current_setting('request.jwt.claims')::json->>'x'", "tenant_id = (auth.jwt() ->> 'x')::uuid",
  'tenant_id IN (public.get_user_tenant_id(), tenant_id)', 'tenant_id = ANY (ARRAY[public.get_user_tenant_id(), tenant_id])',
  'tenant_id IN ((SELECT public.get_user_tenant_id()), tenant_id)', 'tenant_id = ANY (ARRAY[(SELECT public.get_user_tenant_id()), tenant_id])',
  'tenant_id IN ((SELECT f()), tenant_id)', 'tenant_id IN ((SELECT public.get_user_tenant_id()), (tenant_id))',
  'tenant_id IN (((SELECT public.get_user_tenant_id())), ((tenant_id)))',
  // Round 32: the resolver / uid must be compared with the row's tenant_id (or an owner column, uuid/text casts only).
  'public.get_user_tenant_id() = id', 'flag = public.get_user_tenant_id()',
  "public.get_user_tenant_id() = '00000000-0000-0000-0000-000000000001'::uuid", 'flag = (select auth.uid())::int',
  'tenant_id = tenant_id OR tenant_id = public.get_user_tenant_id()',
  // Round 33: tenant_id must be compared directly with the caller's tenant value, not merely co-occur with it.
  '(tenant_id = tenant_id) = (auth.uid() = auth.uid())', 'tenant_id = tenant_id = (auth.jwt() = auth.jwt())',
  'tenant_id = auth.uid()', "tenant_id = tenant_id AND (auth.jwt() ->> 'tenant_id') = (auth.jwt() ->> 'tenant_id') OR flag = 1",
  "(tenant_id = tenant_id) = (auth.jwt() ->> 'tenant_id' = auth.jwt() ->> 'tenant_id')",
  // Round 34: the `sub` claim is a user id, never a tenant; the tenant_id claim is never an owner id.
  "tenant_id = (auth.jwt() ->> 'sub')::uuid", "tenant_id = (auth.jwt() ->> 'sub')", "(auth.jwt() ->> 'sub')::uuid = tenant_id",
  "tenant_id = current_setting('request.jwt.claim.sub', true)::uuid",
  "tenant_id = (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid",
  "tenant_id IN ((auth.jwt() ->> 'sub')::uuid)", "tenant_id = ANY (ARRAY[(auth.jwt() ->> 'sub')::uuid])",
  "id = (auth.jwt() ->> 'tenant_id')::uuid", "user_id = current_setting('request.jwt.claim.tenant_id', true)::uuid",
];
const CALL = /(?:public\.get_user_tenant_id|auth\.uid|auth\.jwt|public\.is_platform_admin)\(\)/g;
const spellings = (form) => {
  const out = new Set([form, `(${form})`, `((${form}))`, `( ${form} )`, form.toUpperCase().replace(/'[^']*'/g, (q) => q.toLowerCase()),
    form.replace(/ /g, ' \n\t '), form.replace(CALL, (c) => `(${c})`), form.replace(CALL, (c) => `(SELECT ${c})`),
    form.replace(CALL, (c) => `((SELECT ${c}))`), form.replace(CALL, (c) => `( select  ${c} )`),
    form.replace(/\btenant_id\b(?!')/g, '(tenant_id)'), form.replace(/\btenant_id\b(?!')/g, '((tenant_id))'),
    form.replace(/\(/g, '( ').replace(/\)/g, ' )')]);
  out.delete('');
  return [...out];
};
const verdict = (using) => problems(`CREATE TABLE public.tv (id int, tenant_id uuid, flag int); ${enable('tv')} CREATE POLICY p ON public.tv FOR ALL TO authenticated USING (${using});`);

test('canonicalise collapses paren, SELECT-wrapper, whitespace and case spellings to one form', () => {
  const canon = 'tenant_id = public.get_user_tenant_id()';
  for (const v of ['(tenant_id) = ((public.get_user_tenant_id()))', 'TENANT_ID  =  (SELECT public.get_user_tenant_id())',
    '((tenant_id = (select  public.get_user_tenant_id())))']) assert.equal(canonicalise(v), canon, v);
  assert.equal(canonicalise('tenant_id IN ((SELECT f()), tenant_id)'), 'tenant_id in (f(), tenant_id)');
  assert.equal(canonicalise("x = 'A  B'"), "x = 'A  B'");
  assert.equal(canonicalise('not (a = b)'), 'not (a = b)');
});

test('spellings that only canonicalisation resolves: the bare classifier alone gets them wrong', () => {
  for (const v of ['(((tenant_id))) = ((SELECT public.get_user_tenant_id()))', 'TENANT_ID  =  (SELECT public.get_user_tenant_id())',
    '(tenant_id) = public.get_user_tenant_id()', '((id)) = (SELECT auth.uid())', 'tenant_id = (SELECT public.get_user_tenant_id())::uuid']) {
    assert.equal(bindsCallerCanonical(v), false, `uncanonicalised: ${v}`);
    assert.equal(bindsCallerCanonical(canonicalise(v)), true, `canonicalised: ${v}`);
    assert.equal(bindsCaller(v), true, `bindsCaller: ${v}`);
  }
});

test('round 32: the compared column must be tenant_id, and an owner uid may only be cast to uuid/text', () => {
  const on = (using) => problems(`CREATE TABLE public.tw (id uuid, tenant_id uuid, flag int); ${enable('tw')} CREATE POLICY p ON public.tw FOR ALL TO authenticated USING (${using});`);
  for (const bad of ['public.get_user_tenant_id() = id', 'flag = public.get_user_tenant_id()',
    "public.get_user_tenant_id() = '00000000-0000-0000-0000-000000000001'::uuid", 'flag = (select auth.uid())::int']) {
    assert.deepEqual(on(bad), ['tw:open-policy'], bad);
  }
  for (const good of ['tenant_id = public.get_user_tenant_id()', 'public.get_user_tenant_id() = tenant_id', 'id = auth.uid()',
    'id = (select auth.uid())::uuid', 'id = auth.uid()::text']) assert.deepEqual(on(good), [], good);
});

test('every accepted fixture and every generated spelling of it is accepted; every rejected one is rejected', () => {
  for (const [forms, expected] of [[ACCEPTED, []], [REJECTED, ['tv:open-policy']]]) {
    for (const form of forms) {
      // The expected verdict is the fixture's own (accepted/rejected), never derived from bindsCaller or
      // canonicalise. The classifier runs on canonicalise(v) only, so it cannot re-canonicalise and mask a
      // broken canonicalise: replacing it with an identity function fails the paren / SELECT-wrapper variants.
      const accepted = expected.length === 0;
      assert.equal(bindsCallerCanonical(canonicalise(form)), accepted, `canonical form: ${form}`);
      for (const v of spellings(form)) {
        assert.equal(bindsCallerCanonical(canonicalise(v)), accepted, `classified variant of: ${form} -> ${v}`);
        assert.deepEqual(verdict(v), expected, `${expected.length ? 'rejected' : 'accepted'} variant of: ${form} -> ${v}`);
      }
    }
  }
});


const chain = (sql) => replayChain([{ name: '20260101000000_t.sql', sql }]);
const names = (sql) => [...chain(sql).keys()];

test('round 34: a non-ASCII dollar-quote tag does not hide a DO block', () => {
  for (const tag of ['$x$', '$é$', '$日本$', '$_é9$', '$Ünï$']) {
    const create = `DO ${tag} BEGIN CREATE TABLE public.fx7 (id uuid, tenant_id uuid); END ${tag};`;
    assert.deepEqual(problems(create), ['fx7:no-rls'], tag);
    const exec = `DO ${tag} BEGIN EXECUTE format('CREATE TABLE public.%I (tenant_id uuid)', 'dyn'); END ${tag};`;
    assert.equal(opaqueDdl(exec).length, 1, `opaque ${tag}`);
    const protect = `${tenantTable('pz')} DO ${tag} BEGIN DROP POLICY p ON public.pz; END ${tag};`;
    assert.deepEqual(problems(protect), ['pz:no-policy'], `drop policy ${tag}`);
    const off = `${tenantTable('oz')} DO ${tag} BEGIN ALTER TABLE public.oz DISABLE ROW LEVEL SECURITY; END ${tag};`;
    assert.deepEqual(problems(off), ['oz:no-rls'], `disable rls ${tag}`);
    const dyn = `DO ${tag} BEGIN EXECUTE format('DROP POLICY p ON public.%I', 't'); END ${tag};`;
    assert.deepEqual(dynamicProtectionDdl(dyn), ['dynamic DROP POLICY'], `dynamic ${tag}`);
  }
  // A semicolon inside a non-ASCII-tagged body must not split the statement either.
  assert.deepEqual(problems("SELECT $é$ ; CREATE TABLE public.hid (tenant_id uuid); $é$; CREATE TABLE public.seen (tenant_id uuid);"), ['seen:no-rls']);
});

test('round 34: EXPLAIN [ANALYZE] CREATE TABLE AS and WITH ... SELECT INTO create a table', () => {
  for (const [sql, table] of [
    ['EXPLAIN ANALYZE CREATE TABLE public.e1 AS SELECT 1 AS tenant_id', 'e1'],
    ['explain analyse create table public.e2 as select 1 as tenant_id', 'e2'],
    ['EXPLAIN (ANALYZE, VERBOSE) CREATE TABLE public.e3 AS SELECT 1 AS tenant_id', 'e3'],
    ['EXPLAIN ANALYZE VERBOSE CREATE TABLE IF NOT EXISTS public.e4 AS SELECT 1 AS tenant_id', 'e4'],
    ['EXPLAIN ANALYZE SELECT 1 AS tenant_id INTO public.e5', 'e5'],
    ['WITH a AS (SELECT 1) SELECT 1 AS tenant_id INTO public.w1 FROM a', 'w1'],
    ['WITH RECURSIVE a AS (SELECT 1) SELECT 1 AS tenant_id INTO public.w2 FROM a', 'w2'],
    ['EXPLAIN ANALYZE WITH a AS (SELECT 1) SELECT 1 AS tenant_id INTO public.w3 FROM a', 'w3'],
    ['WITH a AS (SELECT 1 AS n) SELECT n INTO public.w4 FROM a', 'w4'],
  ]) {
    assert.ok(problems(sql).includes(`${table}:no-rls`), sql);
  }
  assert.deepEqual(problems(`EXPLAIN ANALYZE CREATE TABLE public.e6 AS SELECT 1 AS tenant_id; ${enable('e6')} CREATE POLICY p ON public.e6 USING (tenant_id = public.get_user_tenant_id());`), []);
  // A data-modifying WITH and a temp target are not new public tables.
  assert.deepEqual(names('WITH a AS (SELECT 1) INSERT INTO public.nope SELECT * FROM a'), []);
  assert.deepEqual(names('WITH a AS (SELECT 1) SELECT 1 INTO TEMP t FROM a'), []);
  assert.equal(effectiveStatement('EXPLAIN (ANALYZE) CREATE TABLE x AS SELECT 1'), 'CREATE TABLE x AS SELECT 1');
});

test('round 34: ALTER TABLE x * RENAME follows the table', () => {
  const sql = 'CREATE TABLE public.old_t (tenant_id uuid); ALTER TABLE public.old_t * RENAME TO new_t;';
  assert.deepEqual(names(sql), ['new_t']);
  assert.deepEqual(problems(sql), ['new_t:no-rls']);
  assert.deepEqual(names('CREATE TABLE public.o2 (tenant_id uuid); ALTER TABLE ONLY public.o2 * RENAME TO n2;'), ['n2']);
  assert.deepEqual(problems(`${tenantTable('s1')} ALTER TABLE public.s1 * DISABLE ROW LEVEL SECURITY;`), ['s1:no-rls']);
  // A renamed unprotected table cannot hide behind a new protected table of the same name.
  const swap = `CREATE TABLE public.dup (tenant_id uuid); ALTER TABLE public.dup * RENAME TO dup_old; ${tenantTable('dup')}`;
  assert.deepEqual(problems(swap), ['dup_old:no-rls']);
});

test('round 34: the real chain retires participant-bound browser inserts in favour of deny-direct', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const files = readdirSync(dir)
    .filter((f) => /^\d{14}_.+\.sql$/.test(f))
    .map((name) => ({ name, sql: readFileSync(new URL(name, dir), 'utf8') }));
  const boundary = '20261209095800_conversation_participants_deny_browser_writes.sql';
  const before = replayChain(files.filter(({ name }) => name < boundary)).get(
    'conversation_participants'
  );
  const check = before.defs.get('conv_participants_insert').check;
  assert.match(check, /is_active_conversation_participant\(conversation_id\)/);
  assert.match(check, /tenant_id\s*=\s*public\.get_user_tenant_id\(\)/);
  const current = replayChain(files).get('conversation_participants');
  assert.equal(current.rls, true);
  assert.equal(current.defs.has('conv_participants_insert'), false);
  const deny = current.defs.get('conversation_participants_deny_direct');
  assert.ok(deny, 'the final chain must retain the deny-direct policy');
  assert.equal(deny.using, 'false');
  assert.equal(deny.check, 'false');
  assert.deepEqual(
    deny.roles
      .trim()
      .split(/\s*,\s*/)
      .sort(),
    ['anon', 'authenticated']
  );
  assert.equal(current.defs.get('conv_participants_service_role').check, 'true');
});

test('round 36 (R-A): CREATE FOREIGN TABLE and IMPORT FOREIGN SCHEMA are refused in every spelling', () => {
  const cases = [
    'CREATE FOREIGN TABLE public.zz_ft (id uuid, tenant_id uuid) SERVER s;',
    'create   foreign\n table if not exists zz_ft (id uuid) server s;',
    'DO $$ BEGIN CREATE FOREIGN TABLE public.zz_ft3 (id uuid) SERVER s; END $$;',
    "DO $$ BEGIN EXECUTE 'CREATE FOREIGN '||'TABLE public.zz (id uuid) SERVER s'; END $$;",
    "DO 'BEGIN CREATE FOREIGN TABLE public.zz (id uuid) SERVER s; END';",
    'CREATE FOREIGN TABLE public.zz_part PARTITION OF public.p FOR VALUES IN (1) SERVER s;',
    'IMPORT FOREIGN SCHEMA remote FROM SERVER s INTO public;',
  ];
  for (const sql of cases) {
    assert.ok(opaqueDdl(sql).length >= 1, sql);
    const files = [{ name: '20260101000000_t.sql', sql }];
    assert.ok(evaluateChain(files, [], []).problems.some((p) => p.includes('FOREIGN')), sql);
  }
  assert.equal(opaqueDdl('CREATE SERVER s FOREIGN DATA WRAPPER postgres_fdw;').length, 0);
});

test('round 37: a DO-block EXECUTE that is not one plain literal or a safe format() is refused (variable halves, comments, calls)', () => {
  const refused = [
    "DO $$ DECLARE v text := 'CREATE TA'; BEGIN EXECUTE v || 'BLE public.zz (id uuid)'; END $$;",
    "DO $$ DECLARE v text := 'CREATE FOREIGN TA'; BEGIN EXECUTE v || 'BLE public.zz (id uuid) SERVER s'; END $$;",
    "DO $$ BEGIN EXECUTE 'CREATE FOREIGN/**/TABLE public.zz (id uuid) SERVER s'; END $$;",
    "DO $$ BEGIN EXECUTE 'CREATE/**/TABLE public.zz (id uuid)'; END $$;",
    "DO $$ BEGIN EXECUTE 'CREATE FOREIGN -- c\n TABLE public.zz (id uuid) SERVER s'; END $$;",
    "DO $$ DECLARE v text := 'CREATE TABLE public.zz (id uuid)'; BEGIN EXECUTE v; END $$;",
    "DO $$ DECLARE v text := 'ALTER ROLE x BYPASSRLS'; BEGIN EXECUTE v; END $$;",
    "DO $$ BEGIN EXECUTE upper('create table public.zz (id uuid)'); END $$;",
    "DO $$ BEGIN EXECUTE format('CRE%sTABLE public.zz (id uuid)', 'ATE '); END $$;",
    "DO $$ BEGIN EXECUTE format('%s TABLE public.zz (id uuid)', 'CREATE'); END $$;",
    "DO $$ BEGIN EXECUTE format('CREATE %s public.zz (id uuid)', 'TABLE'); END $$;",
    "DO $$ BEGIN EXECUTE format('%s', 'CREATE FOREIGN TABLE public.zz (id uuid) SERVER s'); END $$;",
    "DO $$ BEGIN EXECUTE format('CREATE FOREIGN TABLE %I (id uuid) SERVER s', 'zz'); END $$;",
    "DO $$ BEGIN EXECUTE $\u00e9$CREATE TABLE public.zz (id uuid)$\u00e9$; END $$;",
  ];
  for (const sql of refused) {
    assert.ok(opaqueDdl(sql).length >= 1, sql);
    assert.ok(evaluateChain([{ name: '20260101000000_t.sql', sql }], [], []).problems.some((p) => p.includes('cannot be replayed')), sql);
  }
});

test('round 37: single literal, dollar-quoted literal and safe format() EXECUTE stay accepted', () => {
  for (const sql of [
    "DO $$ BEGIN EXECUTE 'ALTER TABLE public.t ENABLE ROW LEVEL SECURITY'; END $$;",
    "DO $$ BEGIN EXECUTE $q$ALTER TABLE public.t ENABLE ROW LEVEL SECURITY; ALTER TABLE public.u ENABLE ROW LEVEL SECURITY$q$; END $$;",
    "DO $$ BEGIN EXECUTE format('DROP POLICY IF EXISTS %I_sel ON public.%I', t, t); END $$;",
    "DO $$ BEGIN EXECUTE format('CREATE TRIGGER x '\n 'AFTER INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.f()', t); END $$;",
  ]) assert.deepEqual(opaqueDdl(sql), [], sql);
  // Round 44 (finding 5): a variable argument for %s is refused (it can spell a second statement).
  assert.equal(opaqueDdl(String.raw`DO $$ BEGIN EXECUTE format($f$CREATE POLICY %1$s_p ON public.%1$I USING (tenant_id = public.get_user_tenant_id())$f$, t); END $$;`).length, 1);
});

test('round 37: privilege-widening statements are refused by default; benign neighbours are not', () => {
  const refused = [
    'ALTER ROLE app BYPASSRLS;',
    'ALTER USER app WITH LOGIN BYPASSRLS;',
    'CREATE ROLE app BYPASSRLS;',
    "DO $$ BEGIN EXECUTE 'ALTER ROLE app BYPASSRLS'; END $$;",
    'GRANT ALL ON public.t TO anon;',
    'GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO authenticated;',
    'ALTER TABLE public.t NO FORCE ROW LEVEL SECURITY;',
    'ALTER TABLE public.t OWNER TO postgres;',
    'ALTER FUNCTION public.f() OWNER TO postgres;',
    'CREATE MATERIALIZED VIEW public.mv AS SELECT * FROM public.t;',
    'CREATE OR REPLACE FUNCTION public.get_user_tenant_id() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;',
    'create function get_user_tenant_id() returns uuid language sql as $$ select null::uuid $$;',
  ];
  for (const sql of refused) {
    assert.ok(privilegeDdl(sql).length >= 1, sql);
    const verdict = evaluateChain([{ name: '20260101000000_t.sql', sql }], [], []);
    assert.ok(verdict.problems.some((p) => p.includes('unrecognised construct')), sql);
  }
  for (const sql of [
    'ALTER ROLE app NOBYPASSRLS;',
    'GRANT SELECT ON public.t TO authenticated;',
    'GRANT ALL ON public.t TO service_role;',
    'ALTER TABLE public.t FORCE ROW LEVEL SECURITY;',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;',
    'CREATE OR REPLACE FUNCTION public.other_fn() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;',
  ]) assert.deepEqual(privilegeDdl(sql), [], sql);
});


// ---------------------------------------------------------------- round 38

const FILE = '20260101000000_t.sql';
const chainProblems = (sql) => evaluateChain([{ name: FILE, sql }], [], []).problems
  .filter((p) => /cannot be replayed|unrecognised construct/.test(p));
const refused = (sql) => chainProblems(sql).length > 0;

test('round 38 (findings 1 and 2): an EXECUTE operand the lint cannot read as written is refused, whatever it hides', () => {
  const run = (operand, declare = '') => `DO $$ ${declare} BEGIN EXECUTE ${operand}; END $$;`;
  const hidden = [
    run("E'CREATE\\x20TABLE public.e1 (id int)'"),
    run("'CREATE /* a /* b */ c */ TABLE public.e2 (id int)'"),
    run("'CREATE FOREIGN/* a /* b */ c */TABLE public.ft (id int) SERVER s'"),
    run("E'CREATE FOREIGN\\x20TABLE public.ft (id int) SERVER s'"),
    run("format('%s %s public.e4b (id int)', a, b)", "DECLARE a text := 'CREATE'; b text := 'TABLE';"),
    run("E'ALTER TABLE public.t DISABLE ROW LEVEL\\x20SECURITY'"),
    run("E'ALTER TABLE public.t NO\\x20FORCE ROW LEVEL SECURITY'"),
    run("E'ALTER ROLE x BYPASS\\x52LS'"),
    run("E'GRANT AL\\x4c ON public.t TO anon'"),
    run("E'ALTER TABLE public.t OWNER\\x20TO x'"),
    run("E'CREATE\\u0020TABLE public.e5 (id int)'"),
    run("E'CREATE\\040TABLE public.e6 (id int)'"),
    run("U&'CREATE\\0020TABLE public.e7 (id int)'"),
    run("$é$CREATE TABLE public.e8 (id int)$é$"),
    run("v"),
    // Round 44 (finding 5): %s splices raw text, so a variable argument is refused whatever the template opens with.
    run("format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', r)", 'DECLARE r text;'),
  ];
  for (const sql of hidden) assert.ok(refused(sql), sql);
  // A plain `--` or `/* */` comment inside an executed string is still SQL: the replay folds it away and sees the statement.
  for (const comment of ["-- c\n", '/* c */', '\r']) {
    const sql = `${tenantTable('cm')} DO $$ BEGIN EXECUTE 'ALTER TABLE public.cm DISABLE ROW LEVEL ${comment} SECURITY'; END $$;`;
    assert.ok(problems(sql).includes('cm:no-rls'), JSON.stringify(comment));
  }
  // Same class, spelled plainly and readable: accepted by the EXECUTE rule (the plain literal is replayed instead).
  for (const sql of [
    run("'REVOKE ALL ON public.t FROM anon'"),
    run("format('CREATE INDEX IF NOT EXISTS %I ON public.%I (id)', p, t)", 'DECLARE p text; t text;'),
    run("format('COMMENT ON TABLE public.%I IS %L', t, 'x')", 'DECLARE t text;'),
  ]) assert.deepEqual(chainProblems(sql), [], sql);
});

test('round 38 (finding 3): the lexer reads what Postgres reads, so a table cannot hide from the replay', () => {
  const seen = (sql) => [...chain(sql).keys()];
  assert.deepEqual(seen('SELECT 1 AS a$b$; CREATE TABLE public.hid (id int); SELECT 2 AS c$b$;'), ['hid']);
  assert.deepEqual(seen('-- note\rCREATE TABLE public.cr (id int);'), ['cr']);
  assert.deepEqual(seen('CREATE TABLE public.état (id int);'), ['état']);
  assert.deepEqual(seen('CREATE TABLE public."日本" (id int);'), ['日本']);
  assert.deepEqual(seen('SELECT $1; CREATE TABLE public.after_param (id int);'), ['after_param']);
  // A real dollar quote still hides its text: only an identifier-glued `$` is not a quote.
  assert.deepEqual(seen("SELECT $q$ CREATE TABLE public.in_text (id int); $q$;"), []);
  for (const sql of [
    'CREATE TABLE app.noprot (id int);',
    'CREATE TABLE "app"."noprot" (id int);',
    'CREATE TABLE public.mv (id int); ALTER TABLE public.mv SET SCHEMA app;',
    'CREATE TABLE app.ctas AS SELECT 1;',
    'SELECT 1 INTO app.si;',
    "DO $$ BEGIN CREATE TABLE app.in_do (id int); END $$;",
    'CREATE TABLE public.u&"x" (id int);',
    'SET standard_conforming_strings = off;',
    "SELECT set_config('row_security', 'off', true);",
  ]) assert.ok(refused(sql), sql);
  assert.deepEqual(nonPublicTableDdl('CREATE TABLE public.ok (id int); CREATE TEMP TABLE t (id int);'), []);
  assert.deepEqual(nonPublicTableDdl('CREATE TABLE staging.x (id int); ALTER TABLE staging.x SET SCHEMA public;'),
    ['table created outside schema public (the lint covers public only)']);
});

test('round 38 (finding 4): a permissive policy is accepted only when it is literally an allowlisted shape', () => {
  const on = (clause, extra = '') => problems(`CREATE TABLE public.tp (id int, tenant_id uuid); ${enable('tp')} CREATE POLICY p ON public.tp ${extra} ${clause};`);
  for (const bad of ['FOR ALL TO authenticated', 'FOR SELECT', 'FOR UPDATE TO authenticated', 'TO PUBLIC']) {
    assert.deepEqual(on(bad), ['tp:open-policy'], `no clauses: ${bad}`);
  }
  assert.deepEqual(on('TO service_role'), [], 'service_role-only without clauses cannot reach a non-bypass caller');
  assert.deepEqual(on('AS RESTRICTIVE FOR ALL TO authenticated'), [], 'a restrictive policy never grants');
});

test('round 38 (finding 5): role and privilege statements outside the allowlisted shapes are refused by default', () => {
  for (const sql of [
    'ALTER ROLE authenticated SUPERUSER;', 'ALTER USER authenticated WITH SUPERUSER;', 'CREATE ROLE evil LOGIN SUPERUSER;',
    'CREATE USER evil;', 'CREATE GROUP evil;', 'DROP ROLE authenticated;',
    'GRANT SELECT ON public.t TO anon;', 'GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;',
    'GRANT SELECT ON public.t TO PUBLIC;', 'GRANT SELECT ON public.t TO authenticated, "anon";',
    'GRANT service_role TO anon;', 'GRANT postgres TO authenticated;',
    'GRANT SELECT ON public.t TO GROUP g;', 'GRANT SELECT ON public.t TO current_user;',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon;',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO PUBLIC;',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public;',
    'REASSIGN OWNED BY a TO b;', 'SET ROLE postgres;', 'SET LOCAL ROLE postgres;', 'SET SESSION AUTHORIZATION postgres;',
    'ALTER ROLE authenticated SET row_security = off;', 'ALTER SYSTEM SET max_connections = 1;', 'ALTER DATABASE postgres SET x = 1;',
    'ALTER SCHEMA public RENAME TO old;', 'SET search_path = app;', 'SET LOCAL search_path TO app, public;',
    "DO $$ BEGIN EXECUTE 'GRANT SELECT ON public.t TO anon'; END $$;",
    "DO $$ BEGIN GRANT SELECT ON public.t TO anon; END $$;",
    "CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN ALTER ROLE authenticated SUPERUSER; END $f$;",
    "CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN EXECUTE 'GRANT SELECT ON public.t TO anon'; END $f$;",
    "DO $$ BEGIN EXECUTE format('GRANT SELECT ON public.t TO %I', r); END $$;",
  ]) assert.ok(refused(sql), sql);
  for (const sql of [
    'GRANT SELECT ON public.t TO authenticated;', 'GRANT ALL ON public.t TO service_role;', 'GRANT USAGE ON SCHEMA public TO authenticated, service_role;',
    'GRANT EXECUTE ON FUNCTION public.f(uuid) TO service_role WITH GRANT OPTION;', 'REVOKE ALL ON public.t FROM anon, PUBLIC;',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;',
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO authenticated;',
    'ALTER ROLE app NOBYPASSRLS;', 'ALTER ROLE app WITH NOSUPERUSER NOLOGIN;',
    "COMMENT ON TABLE public.t IS 'grant select to anon; set role postgres';",
    "CREATE FUNCTION public.f() RETURNS void LANGUAGE sql SET search_path = public AS $$ SELECT 1 $$;",
    "DO $$ BEGIN RAISE NOTICE 'GRANT SELECT ON t TO anon'; END $$;",
  ]) assert.deepEqual(chainProblems(sql), [], sql);
});

const migrationFiles = () => readdirSync('supabase/migrations').filter((f) => /^\d{14}_.+\.sql$/.test(f))
  .map((name) => ({ name, sql: readFileSync(`supabase/migrations/${name}`, 'utf8') }));

test('round 38 (finding 6): every grandfathered exemption is content-addressed, pinned in size and shown stale when unneeded', () => {
  const files = migrationFiles();
  assert.equal(Object.keys(TENANT_RESOLVER_LEGACY).length, TENANT_RESOLVER_LEGACY_SIZE);
  assert.equal(Object.keys(PRIVILEGE_LEGACY).length, PRIVILEGE_LEGACY_SIZE);
  assert.deepEqual(privilegeProblems(files), []);
  const resolverLabel = 'redefinition of get_user_tenant_id()';
  const grantLabel = 'GRANT to a role other than';
  const [resolverFile] = Object.keys(TENANT_RESOLVER_LEGACY);
  const [grantFile] = Object.keys(PRIVILEGE_LEGACY);
  const sqlOf = (name) => files.find((f) => f.name === name).sql;
  // Changed content: the exemption no longer applies, so the construct is refused and the entry is reported.
  const edited = files.map((f) => (f.name === resolverFile ? { ...f, sql: `${f.sql}\n-- edited` } : f));
  assert.ok(privilegeProblems(edited).some((p) => p.includes(resolverFile) && p.includes('unrecognised construct')));
  assert.ok(privilegeProblems(edited).some((p) => p.includes('stale TENANT_RESOLVER_LEGACY') && p.includes('content changed')));
  // Missing file / file that no longer needs the exemption.
  assert.ok(privilegeProblems(files.filter((f) => f.name !== grantFile)).some((p) => p.includes('stale PRIVILEGE_LEGACY') && p.includes('file is gone')));
  const clean = { name: grantFile, sql: 'SELECT 1;' };
  const stale = legacyStaleProblems([clean], { [grantFile]: 'x'.repeat(64) }, grantLabel, 'PRIVILEGE_LEGACY', 1);
  assert.ok(stale.some((p) => p.includes('content changed')), 'a hash mismatch is stale');
  const noLongerNeeded = legacyStaleProblems([clean], { [grantFile]: createHashOf(clean.sql) }, grantLabel, 'PRIVILEGE_LEGACY', 1);
  assert.ok(noLongerNeeded.some((p) => p.includes('no longer needs it')));
  // Size pins bind from both sides: a new entry cannot be added, a removed one must lower the pin.
  assert.ok(legacyStaleProblems(files, { ...TENANT_RESOLVER_LEGACY, extra: 'x' }, resolverLabel, 'TENANT_RESOLVER_LEGACY', TENANT_RESOLVER_LEGACY_SIZE).some((p) => p.includes('above its ceiling')));
  assert.ok(legacyStaleProblems(files, {}, resolverLabel, 'TENANT_RESOLVER_LEGACY', TENANT_RESOLVER_LEGACY_SIZE).some((p) => p.includes('below its ceiling')));
  assert.ok(sqlOf(grantFile).length > 0);
});

const createHashOf = (sql) => createHash('sha256').update(sql).digest('hex');

test('round 39 (finding 6): DYNAMIC_DDL_LEGACY and AUTHORITY_FN_LEGACY are file + sha256 pinned and pinned in size', () => {
  const files = migrationFiles();
  assert.equal(Object.keys(DYNAMIC_DDL_LEGACY).length, DYNAMIC_DDL_LEGACY_SIZE);
  assert.equal(Object.keys(AUTHORITY_FN_LEGACY).length, AUTHORITY_FN_LEGACY_SIZE);
  for (const [name, hash] of [...Object.entries(DYNAMIC_DDL_LEGACY), ...Object.entries(AUTHORITY_FN_LEGACY)]) {
    assert.match(hash, /^[0-9a-f]{64}$/, name);
  }
  // A new entry above the pin is refused.
  const grown = { ...DYNAMIC_DDL_LEGACY, '20260101000000_new.sql': 'x'.repeat(64) };
  assert.ok(evaluateChain(files, [], [], grown).problems.some((p) => p.includes('DYNAMIC_DDL_LEGACY') && p.includes('above its ceiling')));
  const legacyProblems = (legacy) => evaluateChain(files, [], [], legacy).problems.filter((p) => p.includes('DYNAMIC_DDL_LEGACY') || p.includes('cannot be replayed'));
  assert.deepEqual(legacyProblems(DYNAMIC_DDL_LEGACY), []);
  assert.deepEqual(privilegeProblems(files), []);
});

const refusedBy = (sql, needle) => chainProblems(sql).some((p) => p.includes(needle));

test('round 39 (finding 1): SELECT INTO inside a function body or EXECUTE text creates a table the replay cannot see', () => {
  for (const sql of [
    "DO $$ BEGIN EXECUTE 'SELECT 1 AS id INTO public.z2'; END $$;",
    'CREATE FUNCTION public.f() RETURNS void LANGUAGE sql AS $$ SELECT 1 AS id INTO public.z9 $$;',
    "CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN EXECUTE 'SELECT 1 AS id INTO public.z3'; END $f$;",
    "CREATE FUNCTION public.f() RETURNS void AS $f$ SELECT 1 AS id INTO public.z4 $f$ LANGUAGE sql;",
    "DO $a$ BEGIN EXECUTE 'DO $b$ BEGIN EXECUTE ''SELECT 1 INTO public.z5''; END $b$'; END $a$;",
    // A body that merely mentions plpgsql must not hide a SQL-language function.
    "CREATE FUNCTION public.f() RETURNS void LANGUAGE sql AS $f$ SELECT 1 AS id INTO public.z6 /* language plpgsql */ $f$;",
  ]) assert.ok(refusedBy(sql, 'SELECT INTO a table inside'), sql);
  for (const sql of [
    'CREATE FUNCTION public.f() RETURNS int LANGUAGE plpgsql AS $f$ DECLARE v int; BEGIN SELECT 1 INTO v; RETURN v; END $f$;',
    "DO $$ DECLARE v int; BEGIN SELECT 1 INTO v; EXECUTE 'SELECT 1 INTO TEMP tmp_ok'; END $$;",
    "DO $$ DECLARE v int; BEGIN EXECUTE 'SELECT 1' INTO v; END $$;",
  ]) assert.ok(!refusedBy(sql, 'SELECT INTO a table inside'), sql);
});

test('round 39 (finding 2): a view is refused unless security_invoker is true', () => {
  for (const sql of [
    'CREATE VIEW public.t_all AS SELECT * FROM public.t;',
    'CREATE OR REPLACE VIEW public.t_all AS SELECT * FROM public.t;',
    'CREATE VIEW public.v WITH (security_invoker=false) AS SELECT * FROM public.t;',
    'CREATE VIEW public.v WITH (security_barrier=true) AS SELECT * FROM public.t;',
    'CREATE VIEW public.v WITH (security_invoker=true, security_invoker=false) AS SELECT * FROM public.t;',
    'CREATE RECURSIVE VIEW public.v (n) AS SELECT 1;',
    'ALTER VIEW public.v SET (security_invoker = false);',
    'ALTER VIEW public.v RESET (security_invoker);',
    "DO $$ BEGIN EXECUTE 'CREATE VIEW public.v AS SELECT * FROM public.t'; END $$;",
    'CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN CREATE VIEW public.v AS SELECT 1; END $f$;',
  ]) assert.ok(refusedBy(sql, 'security_invoker'), sql);
  for (const sql of [
    'CREATE VIEW public.v WITH (security_invoker = true) AS SELECT * FROM public.t;',
    'CREATE OR REPLACE VIEW public.v WITH (security_barrier = true, security_invoker = on) AS SELECT * FROM public.t;',
    "CREATE VIEW public.v WITH (security_invoker = 'true') AS SELECT 1;",
    'ALTER VIEW public.v SET (security_invoker = true);',
    'CREATE TEMP VIEW tv AS SELECT 1;',
  ]) assert.ok(!refusedBy(sql, 'security_invoker'), sql);
});

test('round 39 (findings 3 and 4): every function a policy relies on is protected from redefinition and ALTER', () => {
  for (const name of ['get_user_tenant_id', 'is_platform_admin', 'is_org_admin', 'user_org_ids', 'user_has_role', 'uid', 'jwt', 'role', 'current_setting']) {
    for (const sql of [
      `CREATE OR REPLACE FUNCTION public.${name}() RETURNS boolean LANGUAGE sql AS 'select true';`,
      `CREATE FUNCTION ${name}() RETURNS boolean LANGUAGE sql AS 'select true';`,
      `DO $$ BEGIN EXECUTE 'CREATE OR REPLACE FUNCTION public.${name}() RETURNS boolean LANGUAGE sql AS ''select true'''; END $$;`,
    ]) assert.ok(refusedBy(sql, 'redefinition of'), sql);
  }
  for (const name of ['can_admin_organization', 'can_manage_role_scope', 'can_manage_policy_template', 'is_active_conversation_participant']) {
    assert.ok(refusedBy(`CREATE OR REPLACE FUNCTION app_private.${name}() RETURNS boolean LANGUAGE sql AS 'select true';`, 'redefinition of'), name);
  }
  for (const sql of [
    'ALTER FUNCTION public.get_user_tenant_id() SET search_path = evil, public;',
    'ALTER FUNCTION public.is_platform_admin() SECURITY INVOKER;',
    'ALTER FUNCTION public.is_platform_admin() RENAME TO old_admin;',
    'ALTER FUNCTION public.evil() RENAME TO is_platform_admin;',
    'ALTER FUNCTION public.user_has_role(text) SET SCHEMA evil;',
    'ALTER FUNCTION app_private.can_admin_organization(uuid) SET search_path = evil;',
    'ALTER ROUTINE public.is_org_admin() SECURITY INVOKER;',
  ]) assert.ok(refusedBy(sql, 'ALTER FUNCTION of a policy-relied-on function'), sql);
  for (const sql of [
    'ALTER FUNCTION public.get_user_tenant_id() STABLE;', 'ALTER FUNCTION public.is_org_admin() VOLATILE;',
    "ALTER FUNCTION public.set_updated_at() SET search_path = '';",
    'CREATE FUNCTION public.other_helper() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;',
  ]) assert.ok(!refusedBy(sql, 'ALTER FUNCTION of a policy-relied-on function') && !refusedBy(sql, 'redefinition of'), sql);
});

test('round 39 (finding 5): DROP tenant_id without the COLUMN keyword is replayed and refused when dynamic', () => {
  const create = 'CREATE TABLE public.dt (id int, tenant_id uuid);';
  for (const drop of ['DROP tenant_id CASCADE', 'DROP IF EXISTS tenant_id', 'DROP COLUMN tenant_id', 'DROP a, DROP tenant_id']) {
    assert.ok(problems(`${create} ALTER TABLE public.dt ${drop};`).includes('dt:unclassified-no-tenant-id'), drop);
  }
  assert.ok(!problems(`${create} ALTER TABLE public.dt DROP CONSTRAINT tenant_id_fkey;`).includes('dt:unclassified-no-tenant-id'));
  assert.ok(dynamicProtectionDdl("CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN ALTER TABLE public.t DROP tenant_id CASCADE; END $f$;").length > 0);
});

test('round 41 (finding 1): DROP FUNCTION / DROP ROUTINE of a protected function is refused, a harmless drop is not', () => {
  for (const sql of [
    'DROP FUNCTION public.get_user_tenant_id();',
    'DROP FUNCTION IF EXISTS public.get_user_tenant_id() CASCADE;',
    'DROP FUNCTION public.is_platform_admin();',
    'DROP ROUTINE public.is_org_admin();',
    'DROP FUNCTION app_private.can_admin_organization(uuid);',
    'DROP FUNCTION public.other(), public.user_has_role(text);',
    'DROP FUNCTION "public"."is_platform_admin"();',
    "DO $$ BEGIN DROP FUNCTION public.get_user_tenant_id() CASCADE; END $$;",
    "DO $$ BEGIN EXECUTE 'DROP FUNCTION public.is_platform_admin()'; END $$;",
    'CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN DROP FUNCTION public.get_user_tenant_id(); END $f$;',
  ]) assert.ok(refusedBy(sql, 'DROP FUNCTION of a policy-relied-on function'), sql);
  for (const sql of [
    'DROP FUNCTION public.set_updated_at();',
    'DROP FUNCTION IF EXISTS public.other_helper(uuid) CASCADE;',
    'DROP FUNCTION public.not_is_platform_admin();',
  ]) assert.ok(!refusedBy(sql, 'DROP FUNCTION of a policy-relied-on function'), sql);
});

test('round 41 (finding 2): ALTER TABLE on a view cannot turn security_invoker off', () => {
  for (const sql of [
    'ALTER TABLE public.v SET (security_invoker=false);',
    'ALTER TABLE public.v RESET (security_invoker);',
    'ALTER TABLE IF EXISTS ONLY public.v SET (security_invoker = off);',
    'ALTER TABLE public.v SET (security_barrier = true, security_invoker = false);',
    "DO $$ BEGIN EXECUTE 'ALTER TABLE public.v SET (security_invoker = false)'; END $$;",
  ]) assert.ok(refusedBy(sql, 'security_invoker'), sql);
  for (const sql of [
    'ALTER TABLE public.v SET (security_invoker = true);',
    "ALTER TABLE public.v SET (security_invoker = 'on');",
    'ALTER TABLE public.t SET (fillfactor = 70);',
    'ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;',
  ]) assert.ok(!refusedBy(sql, 'security_invoker'), sql);
});

test('round 41 (finding 3): every function a replayed policy calls is protected from later redefinition, ALTER and DROP', () => {
  const policy = { name: '20260101000000_a.sql', sql: 'CREATE FUNCTION app_private.my_gate(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;\nCREATE POLICY p ON public.t USING (app_private.my_gate(org_id));' };
  assert.ok(policyFunctionNames(policy.sql).has('my_gate'));
  assert.ok(!policyFunctionNames(policy.sql).has('using'));
  // Creating the helper in the same migration as its first policy is not a redefinition.
  const refusals = (files) => privilegeProblems(files, {}, {}, {}).filter((p) => p.includes('unrecognised construct')).join('\n');
  assert.equal(refusals([policy]), '');
  const later = (sql) => refusals([policy, { name: '20260102000000_b.sql', sql }]);
  for (const sql of [
    'CREATE OR REPLACE FUNCTION app_private.my_gate(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;',
    'ALTER FUNCTION app_private.my_gate(uuid) SET search_path = evil;',
    'ALTER FUNCTION app_private.my_gate(uuid) RENAME TO old_gate;',
    'DROP FUNCTION IF EXISTS app_private.my_gate(uuid) CASCADE;',
  ]) assert.match(later(sql), /unrecognised construct/, sql);
  for (const sql of [
    'ALTER FUNCTION app_private.my_gate(uuid) STABLE;',
    'DROP FUNCTION app_private.unrelated(uuid);',
    'CREATE FUNCTION app_private.fresh_helper() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;',
  ]) assert.equal(later(sql), '', sql);
  // The real chain: app_private.is_active_org_member is used by r122 policies and was not on the hardcoded list.
  const files = migrationFiles();
  const names = new Set(files.flatMap((f) => [...policyFunctionNames(f.sql)]));
  assert.ok(names.has('is_active_org_member'));
  const tail = { name: '29990101000000_x.sql', sql: 'CREATE OR REPLACE FUNCTION app_private.is_active_org_member(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;' };
  assert.match(privilegeProblems([...files, tail]).join('\n'), /29990101000000_x\.sql: unrecognised construct/);
  assert.deepEqual(privilegeProblems(files), []);
});

test('round 41 (finding 4): the control-plane catalogue is content-addressed and pinned in size', () => {
  const entries = JSON.parse(readFileSync('scripts/migration-rls-control-plane-allowlist.json', 'utf8')).entries;
  assert.equal(entries.length, ALLOWLIST_SIZE);
  assert.match(ALLOWLIST_SHA256, /^[0-9a-f]{64}$/);
  assert.deepEqual(allowlistPinProblems(entries), []);
  const grown = [...entries, { table: 'new_tenantless', class: 'GLOBAL_REFERENCE', reason: 'x'.repeat(30) }];
  assert.equal(allowlistPinProblems(grown).length, 2);
  const reworded = entries.map((e, i) => (i === 0 ? { ...e, reason: `${e.reason} (edited)` } : e));
  assert.equal(allowlistPinProblems(reworded).length, 1);
  const swapped = entries.map((e, i) => (i === 0 ? { ...e, table: 'other_table' } : e));
  assert.equal(allowlistPinProblems(swapped).length, 1);
});

const FN = 'CREATE FUNCTION app_private.my_gate(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;';
const GATE_POLICY = 'CREATE POLICY p ON public.t USING (app_private.my_gate(org_id));';
const REPLACE_GATE = 'CREATE OR REPLACE FUNCTION app_private.my_gate(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;';

test('round 43 (finding 1): a protected function or view cannot be reached through a literal format() inside EXECUTE', () => {
  const run = (statement) => `DO $$ BEGIN EXECUTE ${statement}; END $$;`;
  for (const sql of [
    run("format('CREATE OR REPLACE FUNCTION public.%I() RETURNS uuid LANGUAGE sql AS ''select null::uuid''', 'get_user_tenant_id')"),
    run("format('ALTER FUNCTION public.%I() SET search_path = evil', 'get_user_tenant_id')"),
    run("format('ALTER FUNCTION public.%1$I() SET search_path = evil', 'is_platform_admin')"),
    run("format('DROP FUNCTION public.%I()', 'get_user_tenant_id')"),
    run("format('CREATE VIEW public.%I AS SELECT 1', 'v')"),
    // A variable fills the placeholder: the lint cannot see which function or view it names.
    "DO $$ DECLARE n text := 'x'; BEGIN EXECUTE format('CREATE OR REPLACE FUNCTION public.%I() RETURNS uuid LANGUAGE sql AS ''select 1''', n); END $$;",
    "DO $$ DECLARE n text := 'x'; BEGIN EXECUTE format('DROP VIEW public.%I', n); END $$;",
  ]) assert.ok(refused(sql), sql);
  for (const sql of [
    run("format('CREATE POLICY %I ON public.t USING (tenant_id = public.get_user_tenant_id())', 'p')"),
    run("format('CREATE OR REPLACE FUNCTION public.%I() RETURNS int LANGUAGE sql AS ''select 1''', 'harmless_helper')"),
  ]) assert.ok(!refused(sql), sql);
});

test('round 43 (finding 2): a view body or comment cannot spoof WITH (security_invoker = true)', () => {
  for (const sql of [
    "CREATE VIEW public.vs2 AS SELECT * FROM public.students WHERE note = 'create view q with (security_invoker=true) as';",
    "CREATE VIEW public.vs3 AS SELECT 'x' /* create view q with (security_invoker=true) as */;",
    'CREATE VIEW public.vs4 AS SELECT 1 AS "create view q with (security_invoker=true) as";',
    "ALTER VIEW public.v SET (security_barrier = 'x alter view w set (security_invoker=true');",
  ]) assert.ok(refusedBy(sql, 'security_invoker'), sql);
  for (const sql of [
    "CREATE VIEW public.v WITH (security_invoker = true) AS SELECT * FROM public.t WHERE n = 'create view q as';",
    "CREATE VIEW public.v (a, b) WITH (security_invoker = 'on') AS SELECT 1, 2;",
    'CREATE OR REPLACE VIEW public.v\n  WITH (security_invoker = true)\n  AS SELECT 1;',
  ]) assert.ok(!refusedBy(sql, 'security_invoker'), sql);
});

test('round 43 (findings 3 and 4): a function is protected from the first CREATE or ALTER POLICY that calls it, in the same file too', () => {
  const refusals = (sql) => privilegeProblems([{ name: FILE, sql }], {}, {}, {}).filter((p) => p.includes('unrecognised construct'));
  for (const sql of [
    `${FN} ${GATE_POLICY} ${REPLACE_GATE}`,
    `${FN} ${GATE_POLICY} ALTER FUNCTION app_private.my_gate(uuid) SET search_path = evil;`,
    `${FN} ${GATE_POLICY} ALTER FUNCTION app_private.my_gate(uuid) RENAME TO old_gate;`,
    `${FN} ${GATE_POLICY} DROP FUNCTION app_private.my_gate(uuid) CASCADE;`,
    `${FN} ALTER POLICY p ON public.t USING (app_private.my_gate(org_id)); ${REPLACE_GATE}`,
    `${FN} ALTER POLICY p ON public.t WITH CHECK (app_private.my_gate(org_id)); DROP FUNCTION app_private.my_gate(uuid);`,
    `DO $$ BEGIN EXECUTE 'CREATE POLICY p ON public.t USING (app_private.my_gate(org_id))'; END $$; ${REPLACE_GATE}`,
  ]) assert.ok(refusals(sql).length > 0, sql);
  for (const sql of [
    `${FN} ${GATE_POLICY}`,
    `${REPLACE_GATE} ${GATE_POLICY}`,
    `${FN} ${GATE_POLICY} ALTER FUNCTION app_private.my_gate(uuid) STABLE;`,
    `${FN} ${GATE_POLICY} CREATE OR REPLACE FUNCTION app_private.unrelated() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;`,
  ]) assert.deepEqual(refusals(sql), [], sql);
  // A function only an ALTER POLICY in an earlier file calls is protected from a later file.
  const earlier = { name: '20260101000000_a.sql', sql: `${FN} ALTER POLICY p ON public.t USING (app_private.my_gate(org_id));` };
  assert.match(privilegeProblems([earlier, { name: '20260102000000_b.sql', sql: REPLACE_GATE }], {}, {}, {}).join('\n'), /20260102000000_b\.sql: unrecognised construct/);
  assert.ok(policyFunctionNames('ALTER POLICY p ON public.t USING (app_private.my_gate(org_id));').has('my_gate'));
});

test('round 43 (findings 5 and 6): DROP SCHEMA, DROP OWNED and CREATE RULE are refused', () => {
  for (const sql of [
    'DROP SCHEMA public CASCADE;',
    'DROP SCHEMA IF EXISTS app_private CASCADE;',
    'DROP OWNED BY postgres;',
    'CREATE RULE "_RETURN" AS ON SELECT TO public.zt DO INSTEAD SELECT * FROM public.t;',
    'CREATE OR REPLACE RULE r AS ON INSERT TO public.t DO INSTEAD NOTHING;',
    "DO $$ BEGIN EXECUTE 'DROP SCHEMA public CASCADE'; END $$;",
  ]) assert.ok(privilegeDdl(sql).length > 0, sql);
  for (const sql of [
    'DROP TABLE IF EXISTS public.nothing;',
    "COMMENT ON TABLE public.t IS 'drop schema and create rule are words in a comment';",
    'CREATE TRIGGER trg BEFORE INSERT ON public.t FOR EACH ROW EXECUTE FUNCTION public.fn();',
  ]) assert.deepEqual(privilegeDdl(sql), [], sql);
});

test('round 43 (finding 7): every .sql file is linted and one the CLI would apply under another name is refused', () => {
  const ok = [{ name: '20260101000000_a.sql', sql: 'SELECT 1;' }];
  assert.deepEqual(migrationNameProblems(ok), []);
  for (const name of ['2026102000000_probe.sql', '202610200000000_probe.sql', 'probe.sql', '20260101000000.sql', '20260101000000_.sql']) {
    assert.equal(migrationNameProblems([{ name, sql: 'SELECT 1;' }]).length, 1, name);
    assert.ok(evaluateChain([{ name, sql: 'SELECT 1;' }], [], []).problems.some((p) => p.startsWith(`${name}: migration file name`)), name);
  }
  // The real directory has only well-named .sql files.
  assert.deepEqual(migrationNameProblems(readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).map((name) => ({ name }))), []);
});

test('round 43 (finding 8): the R-E item 1 narrowing is stated and pinned by fixtures', () => {
  // Accepted by design (the clause says so): literal ALTER TABLE ADD COLUMN, CREATE INDEX and CREATE TRIGGER in a
  // function or DO body do not change RLS posture, so they are not "deferred DDL" and need no annotation.
  for (const sql of [
    'CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN ALTER TABLE public.t ADD COLUMN c int; END $f$;',
    'CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN CREATE INDEX i ON public.t (c); END $f$;',
    'DO $$ BEGIN ALTER TABLE public.t ADD COLUMN c int; END $$;',
  ]) assert.ok(!refused(sql), sql);
  // Refused: the deferred forms that can change RLS posture.
  for (const sql of [
    "DO $$ DECLARE v text := 'x'; BEGIN EXECUTE v; END $$;",
    'CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN CREATE TABLE public.t2 (id int); END $f$;',
  ]) assert.ok(refused(sql), sql);
  assert.ok(dynamicProtectionDdl('CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $f$ BEGIN DROP POLICY p ON public.t; END $f$;').length > 0);
  const clause = readFileSync('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', 'utf8');
  assert.match(clause, /Narrowing of R-E item 1/);
});

// ---------------------------------------------------------------- round 44
// Every case below is accepted by the round-43 checker (probed) and refused now; each control is accepted.

test('round 44 (finding 1): view options are read from literal-masked text, for every CREATE VIEW in a statement', () => {
  for (const sql of [
    String.raw`CREATE VIEW public.v4 ("c) with (security_invoker=true) as select 1 as ""x") AS SELECT 1;`,
    String.raw`CREATE VIEW public.v2 AS SELECT $$ create temp view $$ AS a;`,
    String.raw`CREATE VIEW public.v5 AS SELECT E'\'' AS a, 'create temp view' AS b;`,
    String.raw`CREATE SCHEMA IF NOT EXISTS s7 CREATE VIEW a WITH (security_invoker=true) AS SELECT 1 CREATE VIEW b AS SELECT tenant_id FROM public.students;`,
    String.raw`ALTER TABLE public.v8 ALTER COLUMN x SET DEFAULT E'\'', SET (security_invoker=false), ALTER COLUMN y SET DEFAULT E'z';`,
    String.raw`CREATE VIEW public.v6 AS SELECT $q$ with (security_invoker=true) as $q$ AS a;`,
  ]) assert.ok(refusedBy(sql, 'security_invoker'), sql);
  for (const sql of [
    String.raw`CREATE VIEW public.v WITH (security_invoker = true) AS SELECT E'\'' AS a;`,
    String.raw`CREATE VIEW public.v ("a b", "c(") WITH (security_invoker = true) AS SELECT 1, 2;`,
    String.raw`CREATE SCHEMA s CREATE VIEW a WITH (security_invoker=true) AS SELECT 1 CREATE VIEW b WITH (security_invoker=on) AS SELECT 2;`,
    String.raw`CREATE TEMP VIEW t AS SELECT 1;`,
  ]) assert.ok(!refusedBy(sql, 'security_invoker'), sql);
});

const advisors = (tail) => `CREATE TABLE public.academic_advisors (id int, tenant_id uuid); ${enable('academic_advisors')}
  CREATE POLICY p ON public.academic_advisors USING (tenant_id = public.get_user_tenant_id()); ${tail}`;

test('round 44 (findings 2, 3 and 8): DROP tenant_id is recognised behind E-strings, IF branches and a variable column', () => {
  for (const tail of [
    String.raw`ALTER TABLE public.academic_advisors ALTER COLUMN x SET DEFAULT E'\'', DROP tenant_id, ALTER COLUMN x SET DEFAULT E'y';`,
    'DO $$ BEGIN IF true THEN ALTER TABLE public.academic_advisors DROP COLUMN tenant_id; END IF; END $$;',
    'ALTER TABLE public.academic_advisors DROP tenant_id;',
    'DO $$ BEGIN IF true THEN ALTER TABLE public.academic_advisors RENAME COLUMN tenant_id TO t0; END IF; END $$;',
  ]) assert.deepEqual(problems(advisors(tail)), ['academic_advisors:unclassified-no-tenant-id'], tail);
  assert.deepEqual(problems(advisors("ALTER TABLE public.academic_advisors ALTER COLUMN x SET DEFAULT 'drop tenant_id';")), []);
  // A column named by a variable cannot be read: the dynamic statement is refused outright.
  assert.ok(refused("DO $$ DECLARE c text := 'tenant_id'; BEGIN EXECUTE format('alter table public.t drop column %I', c); END $$;"));
  assert.ok(!refused("DO $$ BEGIN EXECUTE format('alter table public.t add column %I int', 'c'); END $$;"));
});

test('round 44 (finding 4): a DO block is read whatever the LANGUAGE spelling, and an unreadable one is refused', () => {
  const create = 'BEGIN CREATE TABLE public.zz(id int); END';
  const hidden = [
    "DO LANGUAGE 'plpgsql' $$ BEGIN EXECUTE 'create or replace function get_user_tenant_id() returns uuid language sql as ''select null::uuid'''; END $$;",
    String.raw`DO E'BEGIN CREATE TABLE public.zz(id int); END \n';`,
    'DO LANGUAGE plpgsql plpgsql_body_unquoted;',
  ];
  for (const sql of hidden) assert.ok(refused(sql), sql);
  // Literal DDL under any spelling is replayed (not refused): the table it creates is then linted.
  for (const sql of [`DO LANGUAGE "plpgsql" $$ ${create} $$;`, `DO LANGUAGE 'plpgsql' $$ ${create} $$;`, `DO $$ ${create} $$ LANGUAGE "plpgsql";`, `DO LANGUAGE "plpgsql" '${create}';`, `DO LANGUAGE 'plpgsql' '${create}';`]) {
    assert.ok(problems(sql).includes('zz:no-rls'), sql);
  }
  for (const sql of ['DO LANGUAGE plpgsql $$ BEGIN PERFORM 1; END $$;', 'DO LANGUAGE "plpgsql" $$ BEGIN PERFORM 1; END $$;', "DO 'BEGIN PERFORM 1; END' LANGUAGE plpgsql;"]) {
    assert.ok(!refused(sql), sql);
  }
});

test('round 44 (findings 5, 6 and 7): every format() argument must be a plain literal, so no tail can spell a statement', () => {
  for (const sql of [
    "DO $$ DECLARE v text := 'drop function public.get_user_tenant_id()'; BEGIN EXECUTE format('revoke all on table public.t from public; %s', v); END $$;",
    "DO $$ BEGIN EXECUTE format('revoke all on table public.t from public; %s', $a$drop schema public cascade$a$); END $$;",
    String.raw`DO $$ BEGIN EXECUTE format('%s', E'\u0064rop schema public cascade'); END $$;`,
    String.raw`DO $$ BEGIN EXECUTE format('%s', E'alter function public.get_user_tenant_id() set search_path = evil'); END $$;`,
    "DO $$ DECLARE t text := 'x'; BEGIN EXECUTE format('select 1 as id into public.%I', t); END $$;",
    "DO $$ DECLARE s text := 'public'; t text := 'x'; BEGIN EXECUTE format('select 1 as id into %I.%I', s, t); END $$;",
    "CREATE FUNCTION public.f(t text) RETURNS void LANGUAGE plpgsql AS $f$ BEGIN EXECUTE format('select 1 as id into public.%I', t); END $f$;",
  ]) assert.ok(refused(sql), sql);
  for (const sql of [
    "DO $$ BEGIN EXECUTE format('revoke all on table public.%I from public', 't'); END $$;",
    "DO $$ BEGIN EXECUTE format('%s', 'revoke all on schema public from public'); END $$;",
    "DO $$ BEGIN EXECUTE format('comment on table public.t is %L', 'note ''x'''); END $$;",
  ]) assert.ok(!refused(sql), sql);
  // The literal expansion is still read by the guards.
  assert.ok(refused("DO $$ BEGIN EXECUTE format('%s', 'drop schema public cascade'); END $$;"));
});

test('round 44 (finding 9): protected-function matching covers quoted, mixed-case, non-ASCII and quoted-schema names', () => {
  const after = (policy, tail) => privilegeProblems([{ name: FILE, sql: `${policy} ${tail}` }], {}, {}, {}).filter((p) => p.includes('unrecognised construct'));
  for (const quote of ['"IsAdmin"', 'café', '"café"', '"my-fn"', '"a b"']) {
    const policy = `CREATE POLICY p ON public.t USING (${quote}());`;
    for (const tail of [
      `DROP FUNCTION public.${quote}();`,
      `CREATE OR REPLACE FUNCTION public.${quote}() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;`,
      `ALTER FUNCTION public.${quote}() SET search_path = evil;`,
      `DROP FUNCTION "my schema".${quote}();`,
    ]) assert.ok(after(policy, tail).length > 0, `${policy} ${tail}`);
    assert.deepEqual(after(policy, `ALTER FUNCTION public.${quote}() STABLE; DROP FUNCTION public.unrelated();`), [], quote);
  }
  assert.ok(after('', 'CREATE FUNCTION "my schema".get_user_tenant_id() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;').length > 0);
  assert.ok(after('', 'DROP FUNCTION "my-schema".get_user_tenant_id();').length > 0);
  assert.ok(after('', 'ALTER FUNCTION "my schema".is_platform_admin() SET search_path = evil;').length > 0);
  assert.ok(policyFunctionNames('CREATE POLICY p ON public.t USING ("IsAdmin"());').has('IsAdmin'));
});

test('round 44: the variable-format exemption is content-addressed, pinned in size and shrink-only', () => {
  const files = migrationFiles();
  assert.equal(Object.keys(VARIABLE_FORMAT_LEGACY).length, VARIABLE_FORMAT_LEGACY_SIZE);
  for (const [file, hash] of Object.entries(VARIABLE_FORMAT_LEGACY)) {
    const found = files.find((f) => f.name === file);
    assert.ok(found, file);
    assert.equal(createHash('sha256').update(found.sql).digest('hex'), hash, file);
    assert.ok(opaqueDdl(found.sql).length > 0, `${file} still needs its exemption`);
    assert.deepEqual(opaqueDdl(found.sql, true), [], file);
  }
  // No file outside the list may use a variable format() argument.
  const variable = "DO $$ DECLARE v text := 't'; BEGIN EXECUTE format('alter table public.%s enable row level security', v); END $$;";
  assert.ok(refused(variable));
  const hash = createHash('sha256').update(variable).digest('hex');
  const replayed = (sql) => evaluateChain([{ name: FILE, sql }], [], [], {}, { format: { [FILE]: hash } }).problems;
  assert.deepEqual(replayed(variable).filter((p) => /cannot be replayed/.test(p)), []);
  assert.ok(replayed(`${variable} `).some((p) => /cannot be replayed/.test(p)));
  const noop = createHash('sha256').update('SELECT 1;').digest('hex');
  assert.ok(evaluateChain([{ name: FILE, sql: 'SELECT 1;' }], [], [], {}, { format: { [FILE]: noop } }).problems.some((p) => /no longer needs it/.test(p)));
});

test('round 45 (finding 1): a double-quoted security_invoker option name cannot turn a view invoker off', () => {
  for (const sql of [
    'CREATE VIEW public.v WITH (security_invoker=true) AS SELECT tenant_id FROM public.students; ALTER TABLE public.v SET ("security_invoker"=false);',
    'ALTER TABLE public.v SET ("security_invoker"=off);',
    'ALTER TABLE public.v RESET ("security_invoker");',
    'ALTER VIEW public.v SET ("security_invoker" = false);',
  ]) assert.ok(refusedBy(sql, 'security_invoker'), sql);
  for (const sql of [
    'ALTER TABLE public.v SET (security_invoker = true);',
    'ALTER TABLE public.v SET (fillfactor = 70);',
  ]) assert.ok(!refusedBy(sql, 'security_invoker'), sql);
});

test('round 45 (findings 2 and 3): a policy inside a DO block registers its helper; a variable format() policy is refused', () => {
  const after = (policy, tail) => privilegeProblems([{ name: FILE, sql: `${policy} ${tail}` }], {}, {}, {}).filter((p) => p.includes('unrecognised construct'));
  const replace = (fn) => `CREATE OR REPLACE FUNCTION public.${fn}() RETURNS boolean LANGUAGE sql AS 'select true';`;
  const top = 'CREATE POLICY pw ON public.t1 FOR ALL TO authenticated USING (tenant_id = public.get_user_tenant_id() AND public.h1());';
  assert.ok(after(top, replace('h1')).length > 0, 'control: top-level policy');
  for (const policy of [
    `DO $$ BEGIN ${top} END $$;`,
    `DO $$ DECLARE x int; BEGIN ${top} END $$;`,
    `DO $$ BEGIN IF true THEN ${top} END IF; END $$;`,
    `DO $$ BEGIN EXECUTE '${top.replace(/'/g, "''")}'; END $$;`,
  ]) assert.ok(after(policy, replace('h1')).length > 0, policy);
  assert.deepEqual(after(`DO $$ BEGIN ${top} END $$;`, replace('unrelated')), []);
  const dyn = (arg, declare = "DECLARE n text := 'k1';") => `DO $$ ${declare} BEGIN NULL; EXECUTE format('CREATE POLICY pw ON public.t1 FOR ALL TO authenticated USING (tenant_id = public.get_user_tenant_id() AND public.%I())', ${arg}); END $$;`;
  assert.ok(after(dyn('n'), replace('k1')).length > 0, 'variable %I');
  assert.ok(after(dyn("'k1'", ''), replace('k1')).length > 0, 'control: literal %I');
  assert.ok(after(dyn('n'), '').length > 0, 'variable %I alone');
});

test('round 46 (finding 1): padded, flagged and starred format() placeholders still register the policy helper', () => {
  const after = (policy, tail) => privilegeProblems([{ name: FILE, sql: `${policy} ${tail}` }], {}, {}, {}).filter((p) => p.includes('unrecognised construct'));
  const replace = "CREATE OR REPLACE FUNCTION public.h1() RETURNS boolean LANGUAGE sql AS 'select true';";
  const dyn = (spec, arg, declare = "DECLARE n text := 'h1';") => `DO $$ ${declare} BEGIN EXECUTE format('CREATE POLICY pw ON public.t1 FOR ALL TO authenticated USING (tenant_id = public.get_user_tenant_id() AND public.${spec}())', ${arg}); END $$;`;
  // Controls: the plain placeholder forms are refused (variable) and register the helper (literal).
  assert.ok(after(dyn('%I', 'n'), replace).length > 0, 'control: %I variable');
  assert.ok(after(dyn('%I', "'h1'", ''), replace).length > 0, 'control: %I literal');
  for (const [spec, arg, declare] of [
    ['%-10I', 'n'],
    ['%10s', 'n'],
    ['%1$-5I', 'n'],
    ['%*I', '5, n'],
    ['%-10I', "'h1'", ''],
    ['%10s', "'h1'", ''],
    ['%*I', "5, 'h1'", ''],
    ['%I', "E'h\\x31'", ''],
  ]) assert.ok(after(dyn(spec, arg, declare), replace).length > 0, `${spec} ${arg}`);
  // A padded placeholder naming an unrelated function does not protect h1.
  assert.deepEqual(after(dyn('%-10I', "'other'", ''), replace), []);
});

test('INV-TENANCY-010 pinned writer role: the declared shape is accepted, every widening is refused', () => {
  const create = 'CREATE ROLE bp_release_evidence_writer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;';
  const usage = 'GRANT USAGE ON SCHEMA public TO bp_release_evidence_writer;';
  const insert = 'GRANT INSERT (journey_id, kind, artifact_digest, device, locale, result)\n  ON TABLE public.ux_evidence_records TO bp_release_evidence_writer;';
  const wrapped = `DO $role$\nBEGIN\n  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bp_release_evidence_writer') THEN\n    ${create}\n  END IF;\nEND\n$role$;`;
  for (const sql of [create, usage, insert, wrapped]) assert.deepEqual(privilegeDdl(sql), [], sql);
  for (const sql of [
    // extra grant: another privilege, another column set, another table, another grantee alongside
    'GRANT INSERT, UPDATE (journey_id, kind, artifact_digest, device, locale, result) ON TABLE public.ux_evidence_records TO bp_release_evidence_writer;',
    'GRANT SELECT ON TABLE public.ux_evidence_records TO bp_release_evidence_writer;',
    'GRANT INSERT (journey_id) ON TABLE public.ux_evidence_records TO bp_release_evidence_writer;',
    'GRANT INSERT (journey_id, kind, artifact_digest, device, locale, result) ON TABLE public.students TO bp_release_evidence_writer;',
    'GRANT USAGE ON SCHEMA public TO bp_release_evidence_writer, service_role;',
    'GRANT bp_release_evidence_writer TO authenticated;',
    // LOGIN / BYPASSRLS / missing NOLOGIN / authority attribute
    'CREATE ROLE bp_release_evidence_writer LOGIN NOBYPASSRLS;',
    'CREATE ROLE bp_release_evidence_writer NOLOGIN BYPASSRLS;',
    'CREATE ROLE bp_release_evidence_writer NOBYPASSRLS;',
    'CREATE ROLE bp_release_evidence_writer NOLOGIN;',
    'CREATE ROLE bp_release_evidence_writer NOLOGIN NOBYPASSRLS CREATEROLE;',
    'CREATE ROLE bp_release_evidence_writer NOLOGIN NOBYPASSRLS PASSWORD \'x\';',
    // unlisted role
    'CREATE ROLE bp_other_writer NOLOGIN NOBYPASSRLS;',
    'GRANT INSERT ON TABLE public.ux_evidence_records TO bp_other_writer;',
  ]) assert.ok(privilegeDdl(sql).length > 0, sql);
  assert.equal(Object.keys(PINNED_ROLES).length, PINNED_ROLES_SIZE);
});
