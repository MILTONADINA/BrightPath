import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { after } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const seedDir = fileURLToPath(new URL('../seed', import.meta.url));
const seed = readFileSync(join(seedDir, 'e2e-principals.mjs'), 'utf8');
const accountSql = readFileSync(join(seedDir, 'platform-grantee.sql'), 'utf8');
const portal = readFileSync(new URL('../../../apps/portal/e2e/list-a-operator.spec.ts', import.meta.url), 'utf8');
const id = '5e1f000d-0000-4000-8000-00000000000b';
const schoolGrantee = '5e1f000d-0000-4000-8000-000000000007';
const tenant = '5e1f0001-0000-4000-8000-000000000001';
const run = replayChain(fileURLToPath(new URL('../../../supabase/migrations', import.meta.url)));
after(async () => (await run).db.close());

function section(start, end) {
  const at = seed.indexOf(start), to = seed.indexOf(end, at);
  assert.ok(at >= 0 && to > at, 'production source boundaries exist');
  return seed.slice(at, to);
}

// Run the production psql transport boundary with a capturing stub; no Docker,
// credential files or network. Its exact stdin is replayed below, not re-created.
function capturedAccountWrite() {
  const sent = [], logs = [];
  vm.runInNewContext(section('function seedPlatformGrantee(', '// ---- database') +
    '\nseedPlatformGrantee("stub-db");', {
    SELFHOST: fileURLToPath(new URL('..', import.meta.url)), join, readFileSync,
    psql: (container, sql) => { assert.equal(container, 'stub-db'); sent.push(sql); },
    log: line => logs.push(line),
  });
  assert.deepEqual(sent, [accountSql]);
  assert.match(logs[0], /^step 1b: dedicated tenant-less platform grantee/);
  return sent[0];
}

// Execute the actual fixture predicate and actual target expression, rather
// than substituting a test-side eligibility rule or hard-coded selected id.
async function selected(db) {
  const sql = vm.runInNewContext(section('const FIXTURE_SQL = `', '/** Reads the fixture values') + '\nFIXTURE_SQL;', {
    TENANT_ID: tenant, SCHOOL_ID: '5e1f0002-0000-4000-8000-000000000001',
    LEARNER_PRINCIPAL_ID: schoolGrantee, GUARDIAN_PRINCIPAL_ID: schoolGrantee,
    PAYER_PRINCIPAL_ID: schoolGrantee, SIBLING_LEAF_LEARNER_ID: schoolGrantee,
    SIBLING_LEAF_SCHOOL_ID: schoolGrantee, OTHER_TENANT_ID: tenant, CROSS_TENANT_LEARNER_ID: schoolGrantee,
  });
  const target = sql.match(/'[^']+'::uuid AS grantee_id/);
  assert.ok(target);
  const from = sql.indexOf("SELECT 'E2E_PLATFORM_GRANTEE_ID='");
  const to = sql.indexOf('UNION ALL', from);
  assert.ok(from > 0 && to > from);
  return (await db.query(`WITH ids AS (SELECT ${target[0]}) ${sql.slice(from, to)}`)).rows;
}

let ready;
async function fixture() {
  if (ready) return ready;
  ready = (async () => {
    const { db, files, failures } = await run;
    assert.ok(files.length > 600, 'whole migration corpus replayed');
    // Canonical PGlite substrate failures remain bound to its shrink-only list.
    const baseline = JSON.parse(readFileSync(new URL('../../../scripts/pglite-whole-chain-replay-baseline.json', import.meta.url), 'utf8'));
    assert.deepEqual(failures, baseline.replay_failures, 'whole-chain replay has no unreviewed substrate failures');
    console.log(`PLATFORM_GRANTEE_REPLAY migrations=${files.length} substrate_failures=${failures.length}`);
    // GoTrue substrate only: these columns/table and pgcrypto are supplied by
    // the real provider, not application migrations. Password behaviour is not
    // under test; deterministic crypto stubs never leave this in-process DB.
    await db.exec(`ALTER TABLE auth.users ADD COLUMN instance_id uuid;
      ALTER TABLE auth.users ADD COLUMN confirmation_token text;
      ALTER TABLE auth.users ADD COLUMN recovery_token text;
      ALTER TABLE auth.users ADD COLUMN email_change_token_new text;
      ALTER TABLE auth.users ADD COLUMN email_change text;
      ALTER TABLE auth.users ADD COLUMN phone_change text;
      ALTER TABLE auth.users ADD COLUMN phone_change_token text;
      ALTER TABLE auth.users ADD COLUMN reauthentication_token text;
      ALTER TABLE auth.users ADD COLUMN email_change_token_current text;
      CREATE TABLE auth.identities (id uuid PRIMARY KEY, user_id uuid REFERENCES auth.users(id), identity_data jsonb,
        provider text, provider_id text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
      CREATE FUNCTION extensions.gen_random_bytes(integer) RETURNS bytea LANGUAGE sql AS $$ SELECT decode('00','hex') $$;
      CREATE FUNCTION extensions.gen_salt(text) RETURNS text LANGUAGE sql AS $$ SELECT 'test-salt' $$;
      CREATE FUNCTION extensions.crypt(text,text) RETURNS text LANGUAGE sql AS $$ SELECT 'test-password-1' $$;`);
    await db.exec(capturedAccountWrite());
    // Preserve the old school recipient as a real tenant-bound row. A mutation
    // back to it must fail eligibility, not merely select an absent account.
    await db.exec(`INSERT INTO public.tenants (id, name, type, slug, country_code)
      VALUES ('${tenant}', 'Synthetic bound tenant', 'school', 'platform-grantee-bound-test', 'KE');
      INSERT INTO auth.users (id, email) VALUES ('${schoolGrantee}', 'school-grantee@example.org');
      INSERT INTO public.profiles (id, tenant_id, status, email)
      VALUES ('${schoolGrantee}', '${tenant}', 'active', 'school-grantee@example.org');`);
    return db;
  })();
  return ready;
}

test('step 1b persists a separate tenant-less account with no role, staff record or grant and is insert-only on rerun', async () => {
  const db = await fixture();
  await db.exec(capturedAccountWrite());
  const { rows } = await db.query(`SELECT p.tenant_id, p.organization_id, p.school_id, p.status,
    u.tenant_id AS mirror_tenant, a.id AS auth_id,
    (SELECT count(*)::int FROM public.access_grants WHERE principal_id=p.id) AS grants,
    (SELECT count(*)::int FROM public.user_roles WHERE user_id=p.id) AS roles,
    (SELECT count(*)::int FROM public.staff WHERE profile_id=p.id) AS staff
    FROM public.profiles p JOIN public.users u ON u.id=p.id JOIN auth.users a ON a.id=p.id WHERE p.id=$1`, [id]);
  assert.deepEqual(rows, [{ tenant_id: null, organization_id: null, school_id: null, status: 'active',
    mirror_tenant: null, auth_id: id, grants: 0, roles: 0, staff: 0 }]);
  assert.notEqual(id, schoolGrantee);
  console.log('PLATFORM_GRANTEE_PERSISTENCE tenant_less=true grants=0 roles=0 staff=0 rerun=insert-only');
});

test('production seed fixture selects only its newly created tenant-less platform grantee for the operator grant form', async () => {
  const db = await fixture();
  const rows = await selected(db);
  assert.equal(rows.length, 1, 'platform fixture must select its dedicated tenant-less account, never the school grantee');
  assert.deepEqual(Object.values(rows[0]), [`E2E_PLATFORM_GRANTEE_ID=${id}`]);
  assert.match(portal, /const GRANTEE = listAFixture\('E2E_PLATFORM_GRANTEE_ID'\)/);
  assert.match(portal, /getByLabel\('Recipient profile ID'\)\.fill\(GRANTEE\)/);
  assert.match(portal, /getByRole\('button', \{ name: 'Grant platform access' \}\)\.click\(\)/);
  // Exercise the actual portal sender with a transport stub, using the exact
  // selected fixture as its recipient. No fabricated server response is used.
  const source = readFileSync(new URL('../../../apps/portal/src/pages/platform/platform-grants/platform-grants-api.ts', import.meta.url), 'utf8');
  const calls = [];
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, require: name => {
      if (name === '@/lib/api/backend-api-client') return { backendApi: { post: async (...args) => {
        calls.push(args); return { data: undefined };
      } } };
      if (name === '@/pages/admin/role-grants/grant-access') return {};
      throw new Error(`Unexpected production import: ${name}`);
    },
  });
  const recipient = Object.values(rows[0])[0].split('=')[1];
  await exports.sendPlatformGrantRequest({ kind: 'issue', body: { intent_id: 'idem-0001', principal_id: recipient } });
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [['/access/role-grants/platform',
    { intent_id: 'idem-0001', principal_id: id }, { headers: { 'Idempotency-Key': 'idem-0001' } }]]);
  assert.notEqual(calls[0][1].principal_id, schoolGrantee);
  const boundary = readFileSync(new URL('../../../apps/portal/e2e/list-a-learners.spec.ts', import.meta.url), 'utf8');
  assert.match(boundary, /const PLATFORM_GRANTEE = listAFixture\('E2E_PLATFORM_GRANTEE_ID'\)/);
  assert.match(boundary, /expectPlatformGrantBackendDenied\(page, teacherPage, PLATFORM_GRANTEE\)/);
});

test('a tenant-bound recipient is never exported, and rerunning account creation never rehomes it', async () => {
  const db = await fixture();
  await db.exec(`INSERT INTO public.tenants (id, name, type, slug, country_code)
    VALUES ('${tenant}', 'Synthetic bound tenant', 'school', 'platform-grantee-bound-test', 'KE') ON CONFLICT DO NOTHING;`);
  await db.exec("SET app.tenant_bind_reason = 'tenant_onboarding'");
  await db.query('UPDATE public.profiles SET tenant_id=$1 WHERE id=$2', [tenant, id]);
  await db.exec(capturedAccountWrite());
  assert.deepEqual(await selected(db), []);
  assert.equal((await db.query('SELECT tenant_id FROM public.profiles WHERE id=$1', [id])).rows[0].tenant_id, tenant);
});

test('full and resume seed paths create the dedicated fixture before exporting it; no seed SQL writes authority', () => {
  const resume = section("if (process.env.BP_SEED_RESUME === 'grants'", '// 1. Preconditions');
  const full = section('const container = dbContainer();\nconst guardianPassword', '// OWNER-INVITE-002');
  for (const path of [resume, full]) {
    assert.ok(path.indexOf('seedPlatformGrantee(container);') >= 0);
    assert.ok(path.indexOf('seedPlatformGrantee(container);') < path.indexOf('writeFixtures(container)'));
  }
  assert.doesNotMatch(accountSql, /INSERT INTO public\.(access_grants|user_roles|staff)\b/i);
  assert.doesNotMatch(accountSql.replace(/^--.*$/gm, ''), /DO UPDATE|bootstrap/i);
  const seedSh = readFileSync(new URL('../seed.sh', import.meta.url), 'utf8');
  const custodian = readFileSync(new URL('../practice/custodian-stack.mjs', import.meta.url), 'utf8');
  assert.match(seedSh, /operator_id="\$\(seeded_operator_id\)"/);
  assert.match(seedSh, /bootstrap-platform-operator\.js --principal "\$operator_id"/);
  assert.match(custodian, /const user = await api\('\/admin\/users', \{ email: EMAIL, password: PASSWORD, email_confirm: true \}\)/);
  assert.match(custodian, /const SUBJECT = user.id/);
  // The base now builds the argv once (bootstrapArgv) and reuses it for the
  // first grant and the refused repeat; both calls must carry SUBJECT.
  assert.match(custodian, /const bootstrapArgv = \['--provider-subject', SUBJECT,/);
  assert.match(custodian, /const result = await bootstrap\(\[\.\.\.bootstrapArgv\]/);
  console.log('PLATFORM_GRANTEE_SWEEP call_sites=4 seed.sh=seeded_operator_id custodian-stack=SUBJECT operator=E2E_PLATFORM_GRANTEE_ID denied=E2E_PLATFORM_GRANTEE_ID');
});
