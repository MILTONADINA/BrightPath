import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// Finding C2 of docs/evidence/gdpr-clinical-erasure-verification-20261128.md,
// closed by 20261128160000_clinic_visit_restriction_full_freeze, on a
// whole-chain PGlite replay (every migration, every trigger and foreign key):
//  - on a restricted visit the only change admitted is the ON DELETE SET NULL
//    of attended_by when that users row is removed; an ordinary UPDATE of
//    attended_by (to another user or to NULL) and a no-op UPDATE are refused;
//  - updated_at of a restricted visit never moves, the foreign-key SET NULL
//    included;
//  - new clinic_visit_items, clinic_visit_intents and clinic_visit_versions
//    rows for a restricted visit are refused, and its items cannot be changed
//    or removed;
//  - deleting the attending user still completes;
//  - an unrestricted visit behaves exactly as before.
const here = dirname(fileURLToPath(import.meta.url));
const FILE = '20261128160000_clinic_visit_restriction_full_freeze.sql';
const HEX = 'a'.repeat(64);

const run = replayChain(join(here, '..'));
after(async () => (await run).db.close());

async function refusal(db, text, params = []) {
  try {
    await db.query(text, params);
  } catch (error) {
    return { code: error.code, message: error.message };
  }
  return null;
}

async function fill(db, table, values) {
  const { rows } = await db.query(
    `SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
        AND column_default IS NULL AND is_generated = 'NEVER'`, [table]);
  const row = { ...values };
  for (const c of rows) {
    if (Object.hasOwn(row, c.column_name)) continue;
    const t = c.data_type;
    row[c.column_name] = t === 'uuid' ? randomUUID() : t === 'date' ? '2015-01-01'
      : t.startsWith('timestamp') ? new Date().toISOString() : t === 'boolean' ? false
        : ['integer', 'smallint', 'bigint', 'numeric'].includes(t) ? 1
          : t.startsWith('json') || t === 'ARRAY' ? '{}' : 'x';
  }
  const cols = Object.keys(row);
  await db.query(
    `INSERT INTO public.${table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    cols.map((k) => row[k]));
}

/** A tenant, school, learner and two staff users; a restricted visit with history and a plain visit. */
async function fixture(db) {
  const ids = {
    tenant: randomUUID(), school: randomUUID(), student: randomUUID(),
    nurse: randomUUID(), other: randomUUID(),
  };
  await db.exec('SET session_replication_role = replica');
  try {
    await fill(db, 'tenants', { id: ids.tenant, slug: `t-${ids.tenant}` });
    await fill(db, 'organizations', { id: ids.school, tenant_id: ids.tenant, type: 'school' });
    await fill(db, 'students', { id: ids.student, tenant_id: ids.tenant, organization_id: ids.school });
    for (const u of ['nurse', 'other']) {
      await fill(db, 'users', { id: ids[u], tenant_id: ids.tenant, email: `${ids[u]}@example.test` });
    }
  } finally {
    await db.exec('SET session_replication_role = origin');
  }
  const visit = async (complaint) => (await db.query(
    `INSERT INTO public.clinic_visits (tenant_id, organization_id, student_id, complaint, attended_by, updated_at)
     VALUES ($1, $2, $3, $4, $5, '2026-01-01T00:00:00Z') RETURNING id`,
    [ids.tenant, ids.school, ids.student, complaint, ids.nurse])).rows[0].id;
  ids.held = await visit('held');
  await intent(db, ids, ids.held);
  await version(db, ids, ids.held, 1);
  await item(db, ids, ids.held, 'diagnosis');
  ids.plain = await visit('plain');
  await db.query(
    `UPDATE public.clinic_visits SET restricted_at = now(), restriction_reason = 'ERASURE_GUARDED_HISTORY'
      WHERE id = $1`, [ids.held]);
  return ids;
}

const intent = (db, ids, visit) => db.query(
  `INSERT INTO public.clinic_visit_intents (tenant_id, organization_id, visit_id, operation, actor_id, intent_id, effect_digest)
   VALUES ($1, $2, $3, 'update', $4, $5, $6)`, [ids.tenant, ids.school, visit, ids.nurse, randomUUID(), HEX]);
const version = (db, ids, visit, no) => db.query(
  `INSERT INTO public.clinic_visit_versions (tenant_id, organization_id, visit_id, version_no, actor_id, reason, content)
   VALUES ($1, $2, $3, $4, $5, 'recorded', '{}'::jsonb)`, [ids.tenant, ids.school, visit, no, ids.nurse]);
const item = (db, ids, visit, kind) => db.query(
  `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
   VALUES ($1, $2, $3, $4, 'content')`, [ids.tenant, ids.school, visit, kind]);

const visitRow = async (db, id) => (await db.query(
  `SELECT to_jsonb(cv) AS row FROM public.clinic_visits cv WHERE cv.id = $1`, [id])).rows[0].row;

const history = async (db, id) => (await db.query(
  `SELECT (SELECT count(*)::int FROM public.clinic_visit_intents WHERE visit_id = $1) AS intents,
          (SELECT count(*)::int FROM public.clinic_visit_versions WHERE visit_id = $1) AS versions,
          (SELECT count(*)::int FROM public.clinic_visit_items WHERE visit_id = $1) AS items,
          (SELECT string_agg(content, ',') FROM public.clinic_visit_items WHERE visit_id = $1) AS content`,
  [id])).rows[0];

test('the migration replays with the whole chain', async () => {
  const { files, failures } = await run;
  assert.deepEqual(failures, []);
  assert.ok(files.includes(FILE), `${FILE} is not in the replayed chain`);
});

test('an ordinary UPDATE of attended_by on a restricted visit is refused, for service_role too', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  const prior = await visitRow(db, ids.held);
  for (const role of [null, 'service_role']) {
    if (role) await db.exec(`SET ROLE ${role}`);
    try {
      for (const [text, params] of [
        ['UPDATE public.clinic_visits SET attended_by = $2 WHERE id = $1', [ids.held, ids.other]],
        ['UPDATE public.clinic_visits SET attended_by = NULL WHERE id = $1', [ids.held]],
      ]) {
        const refused = await refusal(db, text, params);
        assert.equal(refused?.code, '23514', `${role ?? 'owner'} ${text}: ${JSON.stringify(refused)}`);
        assert.match(refused.message, /clinic_visits\.restricted/);
      }
    } finally {
      if (role) await db.exec('RESET ROLE');
    }
  }
  assert.deepEqual(await visitRow(db, ids.held), prior);
});

test('a no-op UPDATE of a restricted visit is refused and updated_at does not move', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  const prior = await visitRow(db, ids.held);
  for (const text of [
    'UPDATE public.clinic_visits SET complaint = complaint WHERE id = $1',
    'UPDATE public.clinic_visits SET attended_by = attended_by WHERE id = $1',
    'UPDATE public.clinic_visits SET updated_at = now() WHERE id = $1',
  ]) {
    const refused = await refusal(db, text, [ids.held]);
    assert.equal(refused?.code, '23514', `${text}: ${JSON.stringify(refused)}`);
  }
  assert.deepEqual(await visitRow(db, ids.held), prior);
});

test('deleting the attending user completes; the restricted visit loses only attended_by and updated_at stays', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  const prior = await visitRow(db, ids.held);
  const priorHistory = await history(db, ids.held);
  const priorPlain = await visitRow(db, ids.plain);
  assert.equal(prior.attended_by, ids.nurse);
  await db.query('DELETE FROM public.users WHERE id = $1', [ids.nurse]);
  const gone = (await db.query('SELECT count(*)::int AS n FROM public.users WHERE id = $1', [ids.nurse])).rows[0];
  assert.equal(gone.n, 0);
  const now = await visitRow(db, ids.held);
  assert.equal(now.attended_by, null);
  assert.equal(now.updated_at, prior.updated_at);
  assert.deepEqual({ ...now, attended_by: prior.attended_by }, prior);
  assert.deepEqual(await history(db, ids.held), priorHistory);
  // The plain visit took the same foreign-key action through the ordinary trigger.
  const plain = await visitRow(db, ids.plain);
  assert.equal(plain.attended_by, null);
  assert.notEqual(plain.updated_at, priorPlain.updated_at);
});

test('new version, intent and item rows for a restricted visit are refused, and its items cannot change', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  const prior = await history(db, ids.held);
  const writes = [
    () => version(db, ids, ids.held, 2),
    () => intent(db, ids, ids.held),
    () => item(db, ids, ids.held, 'treatment'),
    () => db.query(`UPDATE public.clinic_visit_items SET content = 'changed' WHERE visit_id = $1`, [ids.held]),
    () => db.query(`DELETE FROM public.clinic_visit_items WHERE visit_id = $1`, [ids.held]),
    () => db.query(`UPDATE public.clinic_visit_items SET visit_id = $2 WHERE visit_id = $1`, [ids.plain, ids.held]),
  ];
  await item(db, ids, ids.plain, 'diagnosis');
  for (const write of writes) {
    let error = null;
    try {
      await write();
    } catch (e) {
      error = e;
    }
    assert.equal(error?.code, '23514', `${write}: ${error?.message}`);
    assert.match(error.message, /clinic_visits\.restricted/);
  }
  assert.deepEqual(await history(db, ids.held), prior);
});

test('an unrestricted visit is unchanged: it takes history rows and updated_at still moves', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  await intent(db, ids, ids.plain);
  await version(db, ids, ids.plain, 1);
  await item(db, ids, ids.plain, 'diagnosis');
  await db.query(`UPDATE public.clinic_visit_items SET content = 'edited' WHERE visit_id = $1`, [ids.plain]);
  const before = await visitRow(db, ids.plain);
  await db.query('UPDATE public.clinic_visits SET attended_by = $2 WHERE id = $1', [ids.plain, ids.other]);
  const after = await visitRow(db, ids.plain);
  assert.equal(after.attended_by, ids.other);
  assert.notEqual(after.updated_at, before.updated_at);
  assert.deepEqual(await history(db, ids.plain), { intents: 1, versions: 1, items: 1, content: 'edited' });
});

test('the append-only guards and the delete refusal are still in place', async () => {
  const { db } = await run;
  const ids = await fixture(db);
  for (const [text, message] of [
    ['UPDATE public.clinic_visit_versions SET reason = reason WHERE visit_id = $1', /append-only/],
    ['DELETE FROM public.clinic_visit_intents WHERE visit_id = $1', /append-only/],
    ['DELETE FROM public.clinic_visits WHERE id = $1', /clinic_visits\.restricted/],
  ]) {
    const refused = await refusal(db, text, [ids.held]);
    assert.ok(refused, `not refused: ${text}`);
    assert.match(refused.message, message);
  }
  const { rows } = await db.query(
    `SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgenabled = 'O'
       AND tgrelid IN ('public.clinic_visit_versions'::regclass, 'public.clinic_visit_intents'::regclass)
     ORDER BY tgname`);
  const names = rows.map((r) => r.tgname);
  for (const t of ['clinic_visit_versions_no_truncate', 'clinic_visit_intents_no_truncate',
    'clinic_visit_versions_restriction_guard', 'clinic_visit_intents_restriction_guard']) {
    assert.ok(names.includes(t), `${t} missing from ${names.join(', ')}`);
  }
});
