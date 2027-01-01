// Feature 77 FR-025 to FR-027 at the database, on the whole committed migration
// chain replayed into in-process PGlite. The chain is replayed up to the file
// before the lifecycle migration, one row is written in the old shape, then the
// lifecycle migration and every later one are applied, so existing data is the
// case under test. Not a proof of multi-connection lock contention.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  actualColumns,
  compare,
  expectedColumns,
  MIGRATION_FILE,
  replayChain,
} from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const migrations = join(root, 'supabase/migrations');
const files = readdirSync(migrations).filter((f) => MIGRATION_FILE.test(f)).sort();
const own = files.find((f) => f.endsWith('_research_family_activation_lifecycle.sql'));
const results = {};

const T = '11111111-1111-4111-8111-111111111111';
const A = '33333333-3333-4333-8333-333333333333';
const B = '44444444-4444-4444-8444-444444444444';
const U = '55555555-5555-4555-8555-555555555555';
const LEGACY = '77777777-7777-4777-8777-000000000001';
const ROW = '77777777-7777-4777-8777-000000000002';

const upTo = own ? files[files.indexOf(own) - 1] : undefined;
const { db } = await replayChain(migrations, { upTo });

async function check(name, run) {
  try {
    await run();
    results[name] = 'pass';
  } catch (error) {
    results[name] = String(error.message).replace(/\s+/g, ' ').slice(0, 300);
  }
}
const refuses = (sql, pattern) => assert.rejects(db.query(sql), pattern);
const count = async (table) =>
  Number((await db.query(`SELECT count(*) AS n FROM public.${table}`)).rows[0].n);

await db.exec(`
  BEGIN;
  INSERT INTO public.tenants (id, name, slug, type, country_code) VALUES ('${T}', 'T', 't', 'school', 'KE');
  INSERT INTO public.organizations (id, tenant_id, name, type)
    VALUES ('${A}', '${T}', 'A', 'school'), ('${B}', '${T}', 'B', 'school');
  INSERT INTO public.schools (tenant_id, organization_id, name)
    VALUES ('${T}', '${A}', 'A'), ('${T}', '${B}', 'B');
  INSERT INTO public.research_family_activations
    (id, tenant_id, organization_id, family, profile_version, activated_at, revoked_at)
    VALUES ('${LEGACY}', '${T}', '${A}', 'BP-TVET-COMPETENCY-001', 'old',
            '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z');
  COMMIT;
`);
const legacy = async () =>
  (await db.query(`SELECT family, profile_version, activated_at, revoked_at, created_at
    FROM public.research_family_activations WHERE id = '${LEGACY}'`)).rows[0];
const before = await legacy();

await check('the lifecycle migration applies on top of the chain', async () => {
  assert.ok(own, 'no *_research_family_activation_lifecycle.sql migration');
  for (const file of files.slice(files.indexOf(own))) {
    await db.exec(readFileSync(join(migrations, file), 'utf8'));
  }
});

await check('a row written before the migration is left as it was', async () => {
  assert.ok(own, 'no migration');
  assert.deepEqual(await legacy(), before);
});

await check('schema.prisma matches both migrated tables', async () => {
  const names = ['research_family_drafts', 'research_family_activations', 'research_family_activation_revocations'];
  const expected = expectedColumns(readFileSync(join(root, 'backend/prisma/schema.prisma'), 'utf8'));
  const models = expected.models.filter((m) => names.includes(m.table));
  assert.deepEqual(models.map((m) => m.table).sort(), [...names].sort());
  const actual = await actualColumns(db);
  assert.deepEqual(compare({ ...expected, models }, actual).mismatches, []);
  for (const m of models) assert.equal(m.cols.length, actual.get(m.table).size, m.table);
});

const activation = (id, school, version, intent) => `
  INSERT INTO public.research_family_activations
    (id, tenant_id, organization_id, family, profile_version, activated_at,
     activated_by, reason, intent_id)
  VALUES ('${id}', '${T}', '${school}', 'BP-RESEARCH-001', '${version}', now(),
          '${U}', 'approved', '${intent}')`;
const revocation = (activationId, school, intent, reason = 'withdrawn') => `
  INSERT INTO public.research_family_activation_revocations
    (tenant_id, organization_id, activation_id, revoked_by, reason, intent_id, revoked_at)
  VALUES ('${T}', '${school}', '${activationId}', '${U}', '${reason}', '${intent}', now())`;
const intent = (n) => `66666666-6666-4666-8666-${String(n).padStart(12, '0')}`;

await check('a new activation without actor, reason and intent is refused', async () => {
  await refuses(
    `INSERT INTO public.research_family_activations
      (tenant_id, organization_id, family, profile_version, activated_at)
     VALUES ('${T}', '${A}', 'BP-RESEARCH-001', 'bare', now())`,
    /research_family_activations_append_form_check/,
  );
});

await check('an activation is revoked once, by a reasoned appended row', async () => {
  await db.query(activation(ROW, A, '2027.1', intent(1)));
  await refuses(revocation(ROW, A, intent(2), '  '), /reason_check/);
  await db.query(revocation(ROW, A, intent(2)));
  await refuses(revocation(ROW, A, intent(3)), /research_family_activation_revocations_once_key/);
});

await check('a revocation cannot name another school activation', async () => {
  const other = '77777777-7777-4777-8777-000000000003';
  await db.query(activation(other, B, '2027.1', intent(4)));
  await refuses(revocation(other, A, intent(5)), /research_family_activation_revocations_activation_fkey/);
});

await check('draft names cannot be reused in one school and family', async () => {
  const draft = (school, n) => `INSERT INTO public.research_family_drafts
    (tenant_id, organization_id, family, profile_version, drafted_by, reason, intent_id)
    VALUES ('${T}', '${school}', 'BP-RESEARCH-001', 'v2', '${U}', 'proposed', '${intent(n)}')`;
  await db.query(draft(A, 10));
  await refuses(draft(A, 11), /research_family_drafts_version_key/);
  await db.query(draft(B, 12));
});

for (const [table, column] of [
  ['research_family_drafts', 'reason'],
  ['research_family_activations', 'profile_version'],
  ['research_family_activation_revocations', 'reason'],
]) {
  await check(`${table} refuses update, delete and truncate`, async () => {
    assert.ok((await count(table)) > 0, 'no row to protect');
    const append = /RESEARCH_FAMILY_ACTIVATION_APPEND_ONLY/;
    await refuses(`UPDATE public.${table} SET ${column} = 'rewritten'`, append);
    await refuses(`DELETE FROM public.${table}`, append);
    await refuses(`TRUNCATE public.${table} CASCADE`, append);
  });
}

await check('neither table is reachable by anon or authenticated', async () => {
  for (const table of ['research_family_drafts', 'research_family_activations', 'research_family_activation_revocations']) {
    const { rows } = await db.query(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.${table}'::regclass`);
    assert.equal(rows[0].relrowsecurity, true, `${table} has no RLS`);
    for (const role of ['anon', 'authenticated']) {
      for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        const held = await db.query(`SELECT has_table_privilege($1, $2, $3) AS held`,
          [role, `public.${table}`, privilege]);
        assert.equal(held.rows[0].held, false, `${role} holds ${privilege} on ${table}`);
      }
    }
  }
});

await check('rows leave with their tenant', async () => {
  // A bare tenant delete is stopped by unrelated finance triggers on the parent
  // rows. Only those parents' own triggers are switched off; the foreign-key
  // cascades and the two append-only triggers under test stay on.
  for (const parent of ['tenants', 'organizations', 'schools']) {
    await db.exec(`ALTER TABLE public.${parent} DISABLE TRIGGER USER`);
  }
  await db.query(`DELETE FROM public.tenants WHERE id = '${T}'`);
  assert.equal(await count('research_family_drafts'), 0);
  assert.equal(await count('research_family_activations'), 0);
  assert.equal(await count('research_family_activation_revocations'), 0);
});

await db.close();
process.stdout.write(JSON.stringify(results));
