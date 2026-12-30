import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// Data rights (feature 83 FR-013; feature 07 "history retained, never
// cascade-deleted"), owner decision 2026-11-28, on a whole-chain PGlite replay:
// 20261128103000 adds the clinic-visit restriction marker, freezes a restricted
// visit, and gives clinic_visit_versions and clinic_visit_intents the BEFORE
// TRUNCATE guard INV-TENANCY-030 requires. The append-only row guards of both
// history tables stay as they were. Parent rows only are written with
// session_replication_role = replica; every clinic row is written with every
// trigger and foreign key active.
const here = dirname(fileURLToPath(import.meta.url));
const migrations = join(here, '..');
const FILE = '20261128103000_clinic_visit_erasure_restriction.sql';
const sql = readFileSync(join(migrations, FILE), 'utf8');
const HEX = 'a'.repeat(64);

const run = replayChain(migrations);
after(async () => (await run).db.close());

async function asReplica(db, fn) {
  await db.exec('SET session_replication_role = replica');
  try { return await fn(); } finally { await db.exec('SET session_replication_role = origin'); }
}

async function refusal(db, text, params = []) {
  try {
    await db.query(text, params);
  } catch (error) {
    return { code: error.code, message: error.message };
  }
  return null;
}

const DUMMY = {
  uuid: () => randomUUID(),
  text: () => 'x',
  'character varying': () => 'x',
  character: (c) => 'a'.repeat(c.character_maximum_length ?? 1),
  integer: () => 1, smallint: () => 1, bigint: () => 1, numeric: () => 1,
  boolean: () => false,
  'timestamp with time zone': () => new Date().toISOString(),
  'timestamp without time zone': () => new Date().toISOString(),
  date: () => new Date().toISOString().slice(0, 10),
  jsonb: () => '{}', json: () => '{}',
  ARRAY: () => '{}',
};

/** Insert one parent row: every NOT NULL column without a default gets a typed placeholder unless `values` names it. */
async function fill(db, table, values = {}) {
  const { rows } = await db.query(
    `SELECT column_name, data_type, character_maximum_length FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO' AND column_default IS NULL
        AND is_generated = 'NEVER'`, [table]);
  const row = { ...values };
  for (const c of rows) {
    if (Object.hasOwn(row, c.column_name)) continue;
    assert.ok(DUMMY[c.data_type], `${table}.${c.column_name}: no placeholder for ${c.data_type}`);
    row[c.column_name] = DUMMY[c.data_type](c);
  }
  const cols = Object.keys(row);
  await db.query(
    `INSERT INTO public.${table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    cols.map((k) => row[k]));
}

/** A tenant, school, learner and staff user; a visit with one intent and one version. */
async function fixture(db) {
  const ids = { tenant: randomUUID(), school: randomUUID(), student: randomUUID(), user: randomUUID() };
  await asReplica(db, async () => {
    await fill(db, 'tenants', { id: ids.tenant, slug: `t-${ids.tenant}` });
    await fill(db, 'organizations', { id: ids.school, tenant_id: ids.tenant, type: 'school' });
    await fill(db, 'students', { id: ids.student, tenant_id: ids.tenant, organization_id: ids.school });
    await fill(db, 'users', { id: ids.user, tenant_id: ids.tenant, email: `${ids.user}@example.test` });
  });
  const visit = async () => (await db.query(
    `INSERT INTO public.clinic_visits (tenant_id, organization_id, student_id, complaint, attended_by)
     VALUES ($1, $2, $3, 'headache', $4) RETURNING id`, [ids.tenant, ids.school, ids.student, ids.user])).rows[0].id;
  ids.visit = await visit();
  await db.query(
    `INSERT INTO public.clinic_visit_intents (tenant_id, organization_id, visit_id, operation, actor_id, intent_id, effect_digest)
     VALUES ($1, $2, $3, 'create', $4, $5, $6)`, [ids.tenant, ids.school, ids.visit, ids.user, randomUUID(), HEX]);
  await db.query(
    `INSERT INTO public.clinic_visit_versions (tenant_id, organization_id, visit_id, version_no, actor_id, reason, content)
     VALUES ($1, $2, $3, 1, $4, 'recorded', '{}'::jsonb)`, [ids.tenant, ids.school, ids.visit, ids.user]);
  ids.plainVisit = await visit();
  return ids;
}

const restrict = (db, id) => db.query(
  `UPDATE public.clinic_visits SET restricted_at = now(), restriction_reason = 'ERASURE_GUARDED_HISTORY' WHERE id = $1`, [id]);

test('the migration is static, reuses the no-truncate guard function and alters no history table', () => {
  const body = sql.replace(/^--.*$/gm, '');
  assert.doesNotMatch(body, /\bDO\s*\$|^\s*EXECUTE\s+(?!FUNCTION\b)|\bEXECUTE\s+format\b/im);
  assert.doesNotMatch(body, /ALTER TABLE public\.clinic_visit_(versions|intents)\b/);
  assert.doesNotMatch(body, /DROP TRIGGER IF EXISTS clinic_visit_(versions|intents)_immutable/);
  assert.doesNotMatch(body, /DISABLE ROW LEVEL SECURITY|NO FORCE/i);
  assert.match(sql, /^-- Forward recovery: \S/m);
});

test('whole-chain replay applies every migration including this one', async () => {
  const { files, failures } = await run;
  assert.ok(files.length > 600, `expected the whole chain, replayed ${files.length}`);
  assert.ok(files.includes(FILE));
  assert.deepEqual(failures, []);
});

test('both clinic history tables refuse TRUNCATE through an enabled statement trigger', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  for (const table of ['clinic_visit_versions', 'clinic_visit_intents']) {
    const { rows } = await db.query(
      `SELECT t.tgtype, t.tgenabled, p.proname FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
        WHERE t.tgname = $1 AND NOT t.tgisinternal`, [`${table}_no_truncate`]);
    assert.equal(rows.length, 1, table);
    assert.equal(rows[0].tgtype & 1, 0, `${table}: statement level`);
    assert.equal(rows[0].tgtype & 32, 32, `${table}: TRUNCATE`);
    assert.equal(rows[0].tgenabled, 'O');
    assert.equal(rows[0].proname, 'bp_history_no_truncate_guard');
    const refused = await refusal(db, `TRUNCATE public.${table} CASCADE`);
    assert.equal(refused?.code, '23514', `${table}: ${JSON.stringify(refused)}`);
    assert.match(refused.message, new RegExp(`${table}\\.append_only`));
  }
  const left = await db.query(
    `SELECT (SELECT count(*)::int FROM public.clinic_visit_versions WHERE visit_id = $1) AS versions,
            (SELECT count(*)::int FROM public.clinic_visit_intents WHERE visit_id = $1) AS intents`, [ids.visit]);
  assert.deepEqual(left.rows[0], { versions: 1, intents: 1 });
});

test('the append-only row guards of both history tables still refuse UPDATE and DELETE', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  await restrict(db, ids.visit);
  for (const [table, message] of [
    ['clinic_visit_versions', /clinic visit versions are append-only/],
    ['clinic_visit_intents', /clinic visit intents are append-only/],
  ]) {
    const update = await refusal(db, `UPDATE public.${table} SET actor_id = actor_id WHERE visit_id = $1`, [ids.visit]);
    assert.equal(update?.code, '23514', table);
    assert.match(update.message, message);
    const del = await refusal(db, `DELETE FROM public.${table} WHERE visit_id = $1`, [ids.visit]);
    assert.equal(del?.code, '23514', table);
    assert.match(del.message, message);
  }
});

test('a restricted visit is frozen: no write clears the restriction or changes it, and it cannot be deleted', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  await restrict(db, ids.visit);
  for (const text of [
    `UPDATE public.clinic_visits SET restricted_at = NULL, restriction_reason = NULL WHERE id = $1`,
    `UPDATE public.clinic_visits SET restricted_at = now() + interval '1 day' WHERE id = $1`,
    `UPDATE public.clinic_visits SET complaint = 'edited' WHERE id = $1`,
    `UPDATE public.clinic_visits SET deleted_at = now() WHERE id = $1`,
  ]) {
    const refused = await refusal(db, text, [ids.visit]);
    assert.equal(refused?.code, '23514', text);
    assert.match(refused.message, /clinic_visits\.restricted/);
  }
  const del = await refusal(db, `DELETE FROM public.clinic_visits WHERE id = $1`, [ids.visit]);
  assert.equal(del?.code, '23514');
  const row = (await db.query(
    `SELECT complaint, restriction_reason, restricted_at IS NOT NULL AS restricted, deleted_at
       FROM public.clinic_visits WHERE id = $1`, [ids.visit])).rows[0];
  assert.deepEqual(row, { complaint: 'headache', restriction_reason: 'ERASURE_GUARDED_HISTORY', restricted: true, deleted_at: null });
  // An unrestricted visit is still an ordinary, writable row.
  await db.query(`UPDATE public.clinic_visits SET complaint = 'edited' WHERE id = $1`, [ids.plainVisit]);
});

test('the marker is all-or-nothing with one closed reason', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  for (const text of [
    `UPDATE public.clinic_visits SET restricted_at = now() WHERE id = $1`,
    `UPDATE public.clinic_visits SET restriction_reason = 'ERASURE_GUARDED_HISTORY' WHERE id = $1`,
    `UPDATE public.clinic_visits SET restricted_at = now(), restriction_reason = 'other' WHERE id = $1`,
  ]) {
    const refused = await refusal(db, text, [ids.plainVisit]);
    assert.equal(refused?.code, '23514', `${text}: ${JSON.stringify(refused)}`);
    assert.match(refused.message, /clinic_visits_restriction_pair/);
  }
});

test('deleting the staff user still nulls attended_by on a restricted visit (FK SET NULL keeps working)', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  await restrict(db, ids.visit);
  await db.query(`DELETE FROM public.users WHERE id = $1`, [ids.user]);
  const row = (await db.query(`SELECT attended_by FROM public.clinic_visits WHERE id = $1`, [ids.visit])).rows[0];
  assert.equal(row.attended_by, null);
});

test('RLS stays enabled on the visit table and both history tables', async () => {
  const { db } = await run;
  const { rows } = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
      WHERE relnamespace = 'public'::regnamespace AND relname = ANY($1) ORDER BY relname`,
    [['clinic_visit_intents', 'clinic_visit_versions', 'clinic_visits']]);
  assert.deepEqual(rows, [
    { relname: 'clinic_visit_intents', relrowsecurity: true },
    { relname: 'clinic_visit_versions', relrowsecurity: true },
    { relname: 'clinic_visits', relrowsecurity: true },
  ]);
});
