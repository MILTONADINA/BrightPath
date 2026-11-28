import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// Independent verification (2026-11-28) of 20261128103000, on whole-chain
// PGlite replays. What the builder's test does not ask:
//  - the migration applies to a database that already holds clinic visits,
//    their intents, versions and items, and rewrites none of those rows;
//  - TRUNCATE ... CASCADE from clinic_visits itself is refused by the new
//    history guards, so a restricted visit cannot be truncated away;
//  - no API role can lift a restriction: service_role (which the backend uses
//    and which bypasses RLS) and authenticated can neither clear the marker,
//    disable or drop the freeze trigger, replace its function nor switch off
//    triggers with session_replication_role; no other public function names
//    restricted_at; anon and authenticated have no read grant on clinic_visits.
const here = dirname(fileURLToPath(import.meta.url));
const migrations = join(here, '..');
const FILE = '20261128103000_clinic_visit_erasure_restriction.sql';
const PREDECESSOR = '20261127020100_gate73_native_offline_intent_receipts_guarded_history.sql';
const HEX = 'a'.repeat(64);

const full = replayChain(migrations);
const before = replayChain(migrations, { upTo: PREDECESSOR });
after(async () => {
  await (await full).db.close();
  await (await before).db.close();
});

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

/** A tenant, school, learner and staff user; one visit with intent, version and item, one plain visit. */
async function fixture(db) {
  const ids = { tenant: randomUUID(), school: randomUUID(), student: randomUUID(), user: randomUUID() };
  await db.exec('SET session_replication_role = replica');
  try {
    await fill(db, 'tenants', { id: ids.tenant, slug: `t-${ids.tenant}` });
    await fill(db, 'organizations', { id: ids.school, tenant_id: ids.tenant, type: 'school' });
    await fill(db, 'students', { id: ids.student, tenant_id: ids.tenant, organization_id: ids.school });
    await fill(db, 'users', { id: ids.user, tenant_id: ids.tenant, email: `${ids.user}@example.test` });
  } finally {
    await db.exec('SET session_replication_role = origin');
  }
  const visit = async (complaint) => (await db.query(
    `INSERT INTO public.clinic_visits (tenant_id, organization_id, student_id, complaint, attended_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [ids.tenant, ids.school, ids.student, complaint, ids.user])).rows[0].id;
  ids.guarded = await visit('guarded');
  await db.query(
    `INSERT INTO public.clinic_visit_intents (tenant_id, organization_id, visit_id, operation, actor_id, intent_id, effect_digest)
     VALUES ($1, $2, $3, 'create', $4, $5, $6)`, [ids.tenant, ids.school, ids.guarded, ids.user, randomUUID(), HEX]);
  await db.query(
    `INSERT INTO public.clinic_visit_versions (tenant_id, organization_id, visit_id, version_no, actor_id, reason, content)
     VALUES ($1, $2, $3, 1, $4, 'recorded', '{}'::jsonb)`, [ids.tenant, ids.school, ids.guarded, ids.user]);
  await db.query(
    `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
     VALUES ($1, $2, $3, 'diagnosis', 'migraine')`, [ids.tenant, ids.school, ids.guarded]);
  ids.plain = await visit('plain');
  return ids;
}

const state = async (db, tenant) => (await db.query(
  `SELECT to_jsonb(cv) - 'restricted_at' - 'restriction_reason' AS row,
          (SELECT count(*)::int FROM public.clinic_visit_intents i WHERE i.visit_id = cv.id) AS intents,
          (SELECT count(*)::int FROM public.clinic_visit_versions v WHERE v.visit_id = cv.id) AS versions,
          (SELECT count(*)::int FROM public.clinic_visit_items it WHERE it.visit_id = cv.id) AS items
     FROM public.clinic_visits cv WHERE cv.tenant_id = $1 ORDER BY cv.complaint`, [tenant])).rows;

test('the migration applies to a database that already has clinic visits and rewrites none of them', async () => {
  const { db, files, failures } = await before;
  assert.deepEqual(failures, []);
  assert.equal(files.at(-1), PREDECESSOR);
  assert.ok(!files.includes(FILE));
  const ids = await fixture(db);
  const prior = await state(db, ids.tenant);
  assert.equal(prior.length, 2);

  await db.exec(readFileSync(join(migrations, FILE), 'utf8'));

  assert.deepEqual(await state(db, ids.tenant), prior);
  const markers = (await db.query(
    `SELECT count(*)::int AS n FROM public.clinic_visits
      WHERE tenant_id = $1 AND (restricted_at IS NOT NULL OR restriction_reason IS NOT NULL)`, [ids.tenant])).rows[0];
  assert.equal(markers.n, 0);
  // Existing rows stay ordinary, writable visits.
  await db.query(`UPDATE public.clinic_visits SET status = 'discharged' WHERE id = $1`, [ids.plain]);
});

test('TRUNCATE clinic_visits CASCADE is refused by the history guards and a restricted visit survives', async () => {
  const { db } = await full;
  const ids = await fixture(db);
  await db.query(
    `UPDATE public.clinic_visits SET restricted_at = now(), restriction_reason = 'ERASURE_GUARDED_HISTORY' WHERE id = $1`,
    [ids.guarded]);
  const plain = await refusal(db, 'TRUNCATE public.clinic_visits');
  assert.equal(plain?.code, '0A000', JSON.stringify(plain));
  const cascade = await refusal(db, 'TRUNCATE public.clinic_visits CASCADE');
  assert.equal(cascade?.code, '23514', JSON.stringify(cascade));
  assert.match(cascade.message, /clinic_visit_(versions|intents)\.append_only/);
  const left = await state(db, ids.tenant);
  assert.deepEqual(left.map((r) => [r.row.complaint, r.intents, r.versions, r.items]),
    [['guarded', 1, 1, 1], ['plain', 0, 0, 0]]);
});

test('no API role can lift a restriction or switch the freeze off', async () => {
  const { db } = await full;
  const ids = await fixture(db);
  await db.query(
    `UPDATE public.clinic_visits SET restricted_at = now(), restriction_reason = 'ERASURE_GUARDED_HISTORY' WHERE id = $1`,
    [ids.guarded]);
  const owner = (await db.query(
    `SELECT tableowner FROM pg_tables WHERE schemaname = 'public' AND tablename = 'clinic_visits'`)).rows[0];
  assert.notEqual(owner.tableowner, 'service_role');
  for (const role of ['service_role', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    try {
      for (const text of [
        `UPDATE public.clinic_visits SET restricted_at = NULL, restriction_reason = NULL WHERE id = '${ids.guarded}'`,
        'ALTER TABLE public.clinic_visits DISABLE TRIGGER clinic_visits_restriction_freeze',
        'ALTER TABLE public.clinic_visits DISABLE TRIGGER ALL',
        'DROP TRIGGER clinic_visits_restriction_freeze ON public.clinic_visits',
        `CREATE OR REPLACE FUNCTION public.clinic_visits_restriction_freeze() RETURNS trigger
           LANGUAGE plpgsql AS $f$ BEGIN RETURN NEW; END $f$`,
        'SET session_replication_role = replica',
      ]) {
        const refused = await refusal(db, text);
        assert.ok(refused, `${role} was allowed: ${text}`);
        assert.ok(['23514', '42501'].includes(refused.code), `${role}: ${text}: ${JSON.stringify(refused)}`);
      }
    } finally {
      await db.exec('RESET ROLE');
    }
  }
  const row = (await db.query(
    `SELECT restriction_reason, restricted_at IS NOT NULL AS restricted FROM public.clinic_visits WHERE id = $1`,
    [ids.guarded])).rows[0];
  assert.deepEqual(row, { restriction_reason: 'ERASURE_GUARDED_HISTORY', restricted: true });
  const writers = (await db.query(
    `SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace
        AND prosrc ILIKE '%restricted_at%' ORDER BY proname`)).rows;
  assert.deepEqual(writers, []);
  for (const role of ['anon', 'authenticated']) {
    const grant = (await db.query(
      `SELECT has_table_privilege($1, 'public.clinic_visits', 'SELECT') AS s`, [role])).rows[0];
    assert.equal(grant.s, false, role);
  }
});
