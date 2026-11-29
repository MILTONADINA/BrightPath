import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// Feature 77 FR-024: research_data_grants carries an optional expiry and a
// revocation whose three facts are written together, only on an inactive grant,
// and once per revoke intent. Proven on one PGlite database built from EVERY
// committed migration in filename order.
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const migrations = join(root, 'supabase', 'migrations');
const FILE = '20261129120100_research_data_grant_lifetime.sql';
const sql = readFileSync(join(migrations, FILE), 'utf8');

const run = replayChain(migrations);
after(async () => (await run).db.close());

async function asReplica(db, fn) {
  await db.exec('SET session_replication_role = replica');
  try { return await fn(); } finally { await db.exec('SET session_replication_role = origin'); }
}

async function insert(db, table, values) {
  const { rows } = await db.query(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
        AND column_default IS NULL AND is_generated = 'NEVER'`, [table]);
  const row = { ...values };
  for (const c of rows) {
    if (Object.hasOwn(row, c.column_name)) continue;
    row[c.column_name] = c.data_type === 'uuid' ? randomUUID()
      : c.data_type === 'integer' ? 1
        : c.data_type.startsWith('timestamp') ? new Date().toISOString() : 'x';
  }
  const keys = Object.keys(row);
  return db.query(
    `INSERT INTO public.${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    keys.map((k) => row[k]),
  );
}

/** A tenant, a school and a research project (parents written without FK/trigger enforcement). */
async function scope(db) {
  const tenant = randomUUID();
  const organization = randomUUID();
  const project = randomUUID();
  await asReplica(db, async () => {
    await insert(db, 'tenants', { id: tenant, slug: `fixture-${tenant}` });
    await insert(db, 'organizations', { id: organization, tenant_id: tenant, type: 'school' });
    await insert(db, 'research_projects', { id: project, tenant_id: tenant });
  });
  return { tenant, organization, project };
}

const grant = (db, s, over = {}) => insert(db, 'research_data_grants', {
  tenant_id: s.tenant,
  organization_id: s.organization,
  project_id: s.project,
  holder_user_id: randomUUID(),
  purpose: 'participant_data',
  granted_by: randomUUID(),
  intent_id: randomUUID(),
  ...over,
});

async function refusal(promise) {
  try { await promise; } catch (error) { return error; }
  return null;
}

test('the migration is static, expand-only DDL with a forward-recovery note', () => {
  const body = sql.replace(/^--.*$/gm, '');
  assert.doesNotMatch(body, /\bDO\b|\bEXECUTE\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bDROP\b/i);
  assert.match(sql, /^-- Restore path: forward recovery\./m);
  assert.equal([...body.matchAll(/ADD COLUMN (\w+) \w+ NULL/g)].length, 4);
});

test('whole-chain replay applies the migration; the four columns are nullable', async () => {
  const { db, files, failures } = await run;
  assert.ok(files.length > 600, `expected the whole chain, replayed ${files.length}`);
  assert.ok(files.includes(FILE));
  assert.deepEqual(failures.filter((f) => f.file === FILE), []);
  const { rows } = await db.query(
    `SELECT column_name, data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'research_data_grants'
        AND column_name IN ('valid_to', 'revoked_at', 'revoked_by', 'revoke_intent_id')
      ORDER BY column_name`);
  assert.deepEqual(rows, [
    { column_name: 'revoke_intent_id', data_type: 'uuid', is_nullable: 'YES' },
    { column_name: 'revoked_at', data_type: 'timestamp with time zone', is_nullable: 'YES' },
    { column_name: 'revoked_by', data_type: 'uuid', is_nullable: 'YES' },
    { column_name: 'valid_to', data_type: 'timestamp with time zone', is_nullable: 'YES' },
  ]);
});

test('a grant stores with no end or a future valid_to; a valid_to not after granted_at is refused', async () => {
  const { db } = await run;
  const s = await scope(db);
  assert.equal((await grant(db, s)).rows[0].valid_to, null);
  const future = new Date(Date.now() + 3_600_000);
  assert.equal((await grant(db, s, { valid_to: future.toISOString() })).rows[0].valid_to.getTime(), future.getTime());
  const error = await refusal(grant(db, s, { granted_at: future.toISOString(), valid_to: new Date(0).toISOString() }));
  assert.equal(error?.code, '23514');
  assert.match(error.message, /research_data_grants_window_check/);
});

test('revocation facts are written together and only on an inactive grant', async () => {
  const { db } = await run;
  const s = await scope(db);
  const row = (await grant(db, s)).rows[0];
  const partial = await refusal(db.query(
    `UPDATE public.research_data_grants SET active = false, revoked_at = now() WHERE id = $1`, [row.id]));
  assert.equal(partial?.code, '23514');
  assert.match(partial.message, /research_data_grants_revocation_check/);
  const stillActive = await refusal(db.query(
    `UPDATE public.research_data_grants SET revoked_at = now(), revoked_by = $2, revoke_intent_id = $3
      WHERE id = $1`, [row.id, randomUUID(), randomUUID()]));
  assert.equal(stillActive?.code, '23514');
  const ok = await db.query(
    `UPDATE public.research_data_grants SET active = false, revoked_at = now(), revoked_by = $2, revoke_intent_id = $3
      WHERE id = $1 RETURNING active, revoked_at IS NOT NULL AS revoked`, [row.id, randomUUID(), randomUUID()]);
  assert.deepEqual(ok.rows, [{ active: false, revoked: true }]);
});

test('one revoke intent revokes at most one grant per tenant', async () => {
  const { db } = await run;
  const s = await scope(db);
  const a = (await grant(db, s)).rows[0];
  const b = (await grant(db, s)).rows[0];
  const intent = randomUUID();
  const revoke = (id) => db.query(
    `UPDATE public.research_data_grants SET active = false, revoked_at = now(), revoked_by = $2, revoke_intent_id = $3
      WHERE id = $1`, [id, randomUUID(), intent]);
  await revoke(a.id);
  const error = await refusal(revoke(b.id));
  assert.equal(error?.code, '23505');
  assert.match(error.message, /research_data_grants_revoke_intent_key/);
});
