#!/usr/bin/env node
// INV-TENANCY-027: owned PostgreSQL, whole migration ledger, production helpers.
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(resolve(root, 'backend/package.json'));
const { Client } = require('pg');
const name = `bp-w2-01a-r10-${randomUUID()}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const guardMigrations = new Set([
  '20261208010000_profile_tenant_binding_guard.sql',
  '20261208020000_profile_tenant_lifecycle_guard.sql',
]);
const rlsState = async (client) =>
  JSON.stringify(
    (
      await client.query(`
  SELECT relname, relrowsecurity, relforcerowsecurity, relacl::text FROM pg_class
    WHERE oid IN ('public.profiles'::regclass,'public.users'::regclass)
    ORDER BY relname`)
    ).rows
  ) +
  JSON.stringify(
    (
      await client.query(`
  SELECT * FROM pg_policies WHERE schemaname='public' AND tablename IN ('profiles','users')
    ORDER BY tablename,policyname`)
    ).rows
  );
let owned = false;
let db;
try {
  console.log(`R10_POSTGRES_CONTAINER ${name}`);
  docker(
    'run',
    '--detach',
    '--rm',
    '--name',
    name,
    '--cpus=2',
    '--memory=1g',
    '--publish',
    '127.0.0.1::5432',
    '--env',
    'POSTGRES_HOST_AUTH_METHOD=trust',
    '--env',
    'POSTGRES_DB=r10',
    'postgres:17-alpine'
  );
  owned = true;
  const port = docker('port', name, '5432/tcp').split(':').at(-1);
  const url = `postgresql://postgres@127.0.0.1:${port}/r10`;
  for (let attempt = 0; attempt < 45; attempt++) {
    db = new Client({ connectionString: url });
    try {
      await db.connect();
      break;
    } catch (error) {
      await db.end();
      if (attempt === 44) throw error;
      await setTimeout(1000);
    }
  }
  await db.query(
    readFileSync(
      resolve(
        root,
        'supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql'
      ),
      'utf8'
    )
  );
  const dir = resolve(root, 'supabase/migrations');
  const files = readdirSync(dir)
    .filter((file) => /^\d{14}_.*\.sql$/.test(file))
    .sort();
  if (files.length < 200) throw new Error('Whole-chain migration floor is 200');
  for (const file of files) {
    const before = guardMigrations.has(file) ? await rlsState(db) : null;
    try {
      await db.query(readFileSync(resolve(dir, file), 'utf8'));
    } catch (error) {
      throw new Error(`Migration ${file}: ${error.message}`, { cause: error });
    }
    if (before !== null) {
      if (before !== (await rlsState(db))) throw new Error('Profile/mirror RLS or ACL changed');
      console.log('R10_RLS_ACL_UNCHANGED rc=0');
    }
  }
  console.log(`R10_WHOLE_CHAIN migrations=${files.length} rc=0`);
  const writers = await db.query(`SELECT p.oid::regprocedure::text AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prokind='f'
      AND p.prosrc ~* '(INSERT[[:space:]]+INTO|UPDATE)[[:space:]]+(public[.])?profiles[[:space:](]'
    ORDER BY signature`);
  for (const writer of writers.rows) console.log(`R10_SQL_PROFILE_WRITER ${writer.signature}`);
  const triggers = await db.query(`SELECT tgname, pg_get_triggerdef(oid) AS definition
    FROM pg_trigger WHERE tgrelid='public.profiles'::regclass AND NOT tgisinternal ORDER BY tgname`);
  for (const trigger of triggers.rows) console.log(`R10_PROFILE_TRIGGER ${trigger.definition}`);
  // Mutation only on this disposable database; never changes a migration file.
  if (process.argv.includes('--drop-trigger')) {
    await db.query('DROP TRIGGER profiles_tenant_binding_guard ON public.profiles');
    console.log('R10_MUTATION dropped profiles_tenant_binding_guard');
  }
  if (process.argv.includes('--without-prior-membership-check')) {
    const definition = (
      await db.query(
        "SELECT pg_get_functiondef('public.guard_profile_tenant_binding()'::regprocedure) AS definition"
      )
    ).rows[0].definition;
    const check = `IF NEW.tenant_id IS NOT NULL AND NOT
        public.profile_has_active_tenant_membership(NEW.id, NEW.tenant_id) THEN`;
    if (!definition.includes(check)) throw new Error('Prior membership mutation target missing');
    await db.query(definition.replace(check, 'IF false THEN'));
    console.log('R11_MUTATION removed only prior destination membership check');
  }
  if (process.argv.includes('--without-departure-check')) {
    await db.query('DROP TRIGGER profiles_tenant_departure_guard ON public.profiles');
    console.log('R11_MUTATION removed only commit-time departure check');
  }
  if (process.argv.includes('--volatile-admission')) {
    const definition = (
      await db.query(
        "SELECT pg_get_functiondef('public.guard_profile_tenant_binding()'::regprocedure) AS definition"
      )
    ).rows[0].definition;
    if (!definition.includes('STABLE')) throw new Error('Stable admission mutation target missing');
    await db.query(definition.replace('STABLE', 'VOLATILE'));
    console.log('R11_MUTATION admission sees same-statement memberships');
  }
  await db.end();
  db = undefined;
  const tslib = readdirSync(resolve(root, 'node_modules/.pnpm')).find(
    (entry) => entry === 'tslib@2.8.1'
  );
  if (!tslib) throw new Error('Prepared tslib@2.8.1 is missing');
  const result = spawnSync(
    resolve(root, 'backend/node_modules/.bin/jest'),
    [
      '--config',
      './test/jest-integration.json',
      '--runTestsByPath',
      'src/misc/profile-tenant-binding.r10.postgres.integration.spec.ts',
      'src/users/profile-tenant-lifecycle.r11.postgres.integration.spec.ts',
      '--maxWorkers=2',
      '--colors=false',
      '--json',
    ],
    {
      cwd: resolve(root, 'backend'),
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
      env: {
        ...process.env,
        NODE_PATH: resolve(root, `node_modules/.pnpm/${tslib}/node_modules`),
        BP_R10_POSTGRES_URL: url,
      },
    }
  );
  if (result.error) throw result.error;
  process.stderr.write(result.stderr);
  // Production helpers may emit Nest logs before Jest's single-line JSON.
  const receipt = JSON.parse(result.stdout.trim().split('\n').at(-1));
  if (
    result.status === 0 &&
    (receipt.numTotalTests < 72 ||
      receipt.numPassedTests !== receipt.numTotalTests ||
      receipt.numPendingTests !== 0 ||
      receipt.numTodoTests !== 0)
  )
    throw new Error('R10 PostgreSQL test floor/completeness failed');
  console.log(`R10_POSTGRES_TESTS rc=${result.status}`);
  process.exitCode = result.status ?? 1;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (db) await db.end();
  if (owned) {
    docker('stop', name);
    console.log(`R10_POSTGRES_REMOVED ${name}`);
  }
}
