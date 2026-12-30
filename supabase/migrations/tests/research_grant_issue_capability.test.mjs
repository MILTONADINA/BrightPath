import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// Feature 77 FR-024: research_capability_grants admits research.grant.issue,
// and the closed vocabulary still refuses every other id. Proven on one PGlite
// database built from EVERY committed migration in filename order.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const migrations = join(root, 'supabase', 'migrations');
const FILE = '20261129120000_research_grant_issue_capability.sql';
const sql = readFileSync(join(migrations, FILE), 'utf8');
const BACKEND_IDS = readFileSync(
  join(root, 'backend', 'src', 'common', 'capabilities', 'research-supervision.capabilities.ts'),
  'utf8',
);

const run = replayChain(migrations);
after(async () => (await run).db.close());

async function asReplica(db, fn) {
  await db.exec('SET session_replication_role = replica');
  try { return await fn(); } finally { await db.exec('SET session_replication_role = origin'); }
}

/** A tenant and one school, written without FK/trigger enforcement (parents only). */
async function tenantWithSchool(db) {
  const tenant = randomUUID();
  const organization = randomUUID();
  await asReplica(db, async () => {
    const cols = async (table) => (await db.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
          AND column_default IS NULL AND is_generated = 'NEVER'`, [table])).rows;
    const insert = async (table, values) => {
      const row = { ...values };
      for (const c of await cols(table)) {
        if (Object.hasOwn(row, c.column_name)) continue;
        row[c.column_name] = c.data_type === 'uuid' ? randomUUID() : 'x';
      }
      const keys = Object.keys(row);
      await db.query(
        `INSERT INTO public.${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
        keys.map((k) => row[k]),
      );
    };
    await insert('tenants', { id: tenant, slug: `fixture-${tenant}` });
    await insert('organizations', { id: organization, tenant_id: tenant, type: 'school' });
  });
  return { tenant, organization };
}

const grant = (db, scope, capability) => db.query(
  `INSERT INTO public.research_capability_grants
     (tenant_id, organization_id, user_id, capability, valid_from, recorded_by)
   VALUES ($1, $2, $3, $4, now(), 'owner-grant-001') RETURNING capability`,
  [scope.tenant, scope.organization, randomUUID(), capability],
);

async function refusal(promise) {
  try { await promise; } catch (error) { return error; }
  return null;
}

test('the migration is static DDL that only re-creates the one CHECK, mirroring the backend catalogue', () => {
  const body = sql.replace(/^--.*$/gm, '');
  assert.doesNotMatch(body, /\bDO\b|\bEXECUTE\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b/i);
  assert.match(sql, /^-- Restore path: forward recovery\./m);
  const ids = [...body.matchAll(/'(research\.[a-z]+\.[a-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual(ids, [
    'research.ethics.approve',
    'research.supervisor.assign',
    'research.result.issue',
    'research.examiner.appoint',
    'research.grant.issue',
  ]);
  const backend = [...BACKEND_IDS.matchAll(/^\s+'(research\.[a-z]+\.[a-z]+)',$/gm)].map((m) => m[1]);
  assert.deepEqual(backend, ids, 'the CHECK mirrors RESEARCH_CAPABILITY_IDS exactly');
});

test('whole-chain replay applies the migration without a failure', async () => {
  const { files, failures } = await run;
  assert.ok(files.length > 600, `expected the whole chain, replayed ${files.length}`);
  assert.ok(files.includes(FILE));
  assert.deepEqual(failures.filter((f) => f.file === FILE), []);
});

test('a research.grant.issue capability grant can now be stored', async () => {
  const { db } = await run;
  const scope = await tenantWithSchool(db);
  const { rows } = await grant(db, scope, 'research.grant.issue');
  assert.deepEqual(rows, [{ capability: 'research.grant.issue' }]);
});

test('without this migration the same research.grant.issue row is refused (the defect it closes)', async () => {
  const before = await replayChain(migrations, { upTo: FILE.replace(/^\d{14}/, (t) => String(Number(t) - 1)) });
  try {
    assert.ok(!before.files.includes(FILE));
    const scope = await tenantWithSchool(before.db);
    const error = await refusal(grant(before.db, scope, 'research.grant.issue'));
    assert.ok(error, 'the four-id CHECK refuses research.grant.issue');
    assert.equal(error.code, '23514');
  } finally {
    await before.db.close();
  }
});

test('an unknown capability id is still refused by the CHECK', async () => {
  const { db } = await run;
  const scope = await tenantWithSchool(db);
  for (const id of ['research.grant.revoke', 'research.grant.*', 'RESEARCH.GRANT.ISSUE', '']) {
    const error = await refusal(grant(db, scope, id));
    assert.ok(error, `${JSON.stringify(id)} must be refused`);
    assert.equal(error.code, '23514');
    assert.match(error.message, /research_capability_grants_capability_check/);
  }
  const before = await db.query(
    `SELECT count(*)::int AS n FROM public.research_capability_grants WHERE tenant_id = $1`,
    [scope.tenant],
  );
  assert.equal(before.rows[0].n, 0, 'no refused row was stored');
});
