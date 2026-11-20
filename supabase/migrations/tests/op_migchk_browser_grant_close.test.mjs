import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// op-migchk (2026-11-18), INV-AUTHZ-028 data plane. Replays the WHOLE chain
// (with Supabase's default privileges stubbed, so a table that never revokes
// is visibly open) and proves:
//  - 20261118190000 closes the two re-opened browser grants (users column
//    SELECT, transition_records SELECT) and the transition_records browser
//    policies;
//  - 20261118190100 leaves integration_settings with RLS, exactly one
//    constant-false deny-direct policy for anon/authenticated and no privilege;
//  - after the chain, no public table or column grants anything to anon,
//    authenticated or PUBLIC.
// The "before" replay stops at the last migration before the fix, so each
// assertion is shown to depend on the forward migrations (mutation proof).
const migrations = join(dirname(fileURLToPath(import.meta.url)), '..');
const BEFORE_FIX = '20261118189999';

const open = [];
after(async () => { for (const db of open) await db.close(); });
async function replay(upTo) {
  const run = await replayChain(migrations, upTo ? { upTo } : {});
  open.push(run.db);
  return run.db;
}

async function browserGrants(db) {
  const tables = await db.query(`SELECT c.relname || ':' || coalesce(r.rolname, 'PUBLIC') || ':' || a.privilege_type AS g
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace,
         aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm')
      AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))`);
  const columns = await db.query(`SELECT c.relname || '.' || at.attname || ':' || coalesce(r.rolname, 'PUBLIC') || ':' || a.privilege_type AS g
    FROM pg_attribute at JOIN pg_class c ON c.oid = at.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace,
         aclexplode(at.attacl) a LEFT JOIN pg_roles r ON r.oid = a.grantee
    WHERE n.nspname = 'public' AND at.attacl IS NOT NULL AND (a.grantee = 0 OR r.rolname IN ('anon', 'authenticated'))`);
  return [...tables.rows, ...columns.rows].map((r) => r.g).sort();
}

async function policies(db, table) {
  const { rows } = await db.query(
    `SELECT policyname, permissive, roles::text AS roles, cmd, qual, with_check FROM pg_policies
     WHERE schemaname = 'public' AND tablename = $1 ORDER BY policyname`, [table]);
  return rows;
}

const DENY_DIRECT = (name) => [{
  policyname: name, permissive: 'PERMISSIVE', roles: '{anon,authenticated}', cmd: 'ALL', qual: 'false', with_check: 'false',
}];

test('the close-out migration removes the browser grants a legacy chain left open', async () => {
  const db = await replay(BEFORE_FIX);
  // 78e9e6462 stopped the base migrations granting these two privileges, so a
  // plain replay before the close-out no longer shows them. The historical
  // pre-fix state is recreated here so each assertion still depends on the
  // forward migration instead of on a grant the chain no longer makes.
  await db.exec(`
    GRANT SELECT ON TABLE public.transition_records TO authenticated;
    GRANT SELECT (email) ON TABLE public.users TO authenticated;
  `);
  const grants = await browserGrants(db);
  assert.ok(grants.includes('transition_records:authenticated:SELECT'));
  assert.ok(grants.includes('users.email:authenticated:SELECT'));
  await db.exec(
    await readFile(
      join(migrations, '20261118190000_close_browser_grants_transition_records_users.sql'),
      'utf8',
    ),
  );
  const closed = await browserGrants(db);
  assert.deepEqual(
    closed.filter((g) => g.startsWith('transition_records') || g.startsWith('users')),
    [],
  );
});

test('after the chain no public table or column is granted to anon, authenticated or PUBLIC', async () => {
  const db = await replay();
  assert.deepEqual(await browserGrants(db), []);
  assert.deepEqual(await policies(db, 'transition_records'), DENY_DIRECT('transition_records_deny_direct'));
  assert.deepEqual(await policies(db, 'users'), DENY_DIRECT('users_deny_direct'));
  for (const role of ['authenticated', 'anon']) {
    await db.exec(`SET ROLE ${role}`);
    try {
      await assert.rejects(db.query('SELECT id FROM public.transition_records'), /permission denied/);
      await assert.rejects(db.query('SELECT email FROM public.users'), /permission denied/);
    } finally {
      await db.exec('RESET ROLE');
    }
  }
});

test('integration_settings ends the chain deny-direct: RLS, one constant-false policy, no client privilege', async () => {
  const db = await replay();
  const { rows } = await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid = 'public.integration_settings'::regclass`);
  assert.equal(rows[0].relrowsecurity, true);
  assert.deepEqual(await policies(db, 'integration_settings'), DENY_DIRECT('integration_settings_deny_direct'));
  for (const role of ['authenticated', 'anon']) {
    await db.exec(`SET ROLE ${role}`);
    try {
      await assert.rejects(db.query('SELECT oauth_token_encrypted FROM public.integration_settings'), /permission denied/);
      await assert.rejects(db.query(`INSERT INTO public.integration_settings (tenant_id) VALUES (gen_random_uuid())`), /permission denied/);
    } finally {
      await db.exec('RESET ROLE');
    }
  }
});

test('integration_settings: the old all-role policies with the platform-admin bypass are replaced even where containment never ran', async () => {
  const db = await replay(BEFORE_FIX);
  // An environment that skipped 20260904220000 still holds the 20260404000002 policies.
  await db.exec(`CREATE OR REPLACE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
    CREATE POLICY "integration_settings_select_tenant" ON public.integration_settings FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
    CREATE POLICY "integration_settings_insert_tenant" ON public.integration_settings FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
    CREATE POLICY "integration_settings_update_tenant" ON public.integration_settings FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
    CREATE POLICY "integration_settings_delete_tenant" ON public.integration_settings FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
    GRANT ALL ON public.integration_settings TO authenticated;`);
  const { readFile } = await import('node:fs/promises');
  await db.exec(await readFile(join(migrations, '20261118190100_integration_settings_deny_direct.sql'), 'utf8'));
  assert.deepEqual(await policies(db, 'integration_settings'), DENY_DIRECT('integration_settings_deny_direct'));
  assert.deepEqual((await browserGrants(db)).filter((g) => g.startsWith('integration_settings')), []);
});
