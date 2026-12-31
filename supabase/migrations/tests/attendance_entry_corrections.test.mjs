// Run: node --test supabase/migrations/tests/attendance_entry_corrections.test.mjs
// BP-ATTENDANCE-CORRECT-001 on the submitted register: versions and reopenings are
// append-only, one version number per mark, and a corrected mark's stored row
// (version 1) cannot be rewritten or deleted even when the application is bypassed.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationsDir, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const RECORD = '81000000-0000-4000-8000-000000000001';
const ENTRY = '82000000-0000-4000-8000-000000000001';
const UNTOUCHED = '82000000-0000-4000-8000-000000000002';
const INTENT = 'c0000000-0000-4000-8000-000000000001';

// The two legacy tables, with the columns the new migration references.
const LEGACY = `
  CREATE TABLE public.attendance_records (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    organization_id uuid,
    status varchar(50) NOT NULL);
  CREATE TABLE public.attendance_entries (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    organization_id uuid,
    attendance_record_id uuid NOT NULL REFERENCES public.attendance_records(id) ON DELETE CASCADE,
    student_id uuid NOT NULL,
    status varchar(50) NOT NULL,
    notes text);
  INSERT INTO public.attendance_records VALUES ('${RECORD}', '${IDS.TENANT}', '${IDS.SCHOOL}', 'submitted');
  INSERT INTO public.attendance_entries VALUES
    ('${ENTRY}', '${IDS.TENANT}', '${IDS.SCHOOL}', '${RECORD}', '${IDS.LEARNER}', 'present', NULL),
    ('${UNTOUCHED}', '${IDS.TENANT}', '${IDS.SCHOOL}', '${RECORD}', '${IDS.LEARNER_2}', 'present', NULL);
`;

async function migrated() {
  const names = (await readdir(migrationsDir)).sort();
  const db = await openDb(names.filter((n) => /_attendance_configured_sessions\.sql$/.test(n)));
  await db.exec(LEGACY);
  for (const name of names.filter((n) => /_attendance_register_corrections\.sql$/.test(n))) {
    await db.exec(await readFile(join(migrationsDir, name), 'utf8'));
  }
  return db;
}

function correct(db, { versionNo = 2, intentId = INTENT, status = 'absent', reason = 'mistake' } = {}) {
  return db.query(
    `INSERT INTO public.attendance_entry_corrections
       (tenant_id, organization_id, attendance_record_id, attendance_entry_id, student_id,
        intent_id, version_no, status, previous_status, reason, corrected_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'present', $9, $10)`,
    [IDS.TENANT, IDS.SCHOOL, RECORD, ENTRY, IDS.LEARNER, intentId, versionNo, status, reason, IDS.ACTOR],
  );
}

function reopen(db) {
  return db.query(
    `INSERT INTO public.attendance_register_reopenings
       (tenant_id, organization_id, attendance_record_id, intent_id, reason, reopened_by)
     VALUES ($1, $2, $3, $4, 'fix', $5)`,
    [IDS.TENANT, IDS.SCHOOL, RECORD, INTENT, IDS.ACTOR],
  );
}

test('versions are appended once per number and intent, with a non-blank reason', async () => {
  const db = await migrated();
  await correct(db);
  assert.match(await rejectionOf(correct(db, { intentId: IDS.ACTOR })), /version_key/);
  assert.match(await rejectionOf(correct(db, { versionNo: 3 })), /intent_key/);
  assert.match(await rejectionOf(correct(db, { versionNo: 1, intentId: IDS.ACTOR })), /check constraint/);
  assert.match(await rejectionOf(correct(db, { versionNo: 3, intentId: IDS.ACTOR, reason: '  ' })), /check constraint/);
  assert.match(await rejectionOf(correct(db, { versionNo: 3, intentId: IDS.ACTOR, status: 'gone' })), /check constraint/);
});

test('corrections and reopenings are never updated, deleted or truncated', async () => {
  const db = await migrated();
  await correct(db);
  await reopen(db);
  for (const table of ['attendance_entry_corrections', 'attendance_register_reopenings']) {
    for (const statement of [
      `UPDATE public.${table} SET reason = 'x'`,
      `DELETE FROM public.${table}`,
      `TRUNCATE public.${table}`,
    ]) {
      assert.match(String(await rejectionOf(db.query(statement))), /append_only/, statement);
    }
  }
});

test('a corrected mark keeps its stored row; an uncorrected one is edited as before', async () => {
  const db = await migrated();
  await correct(db);
  const change = (id) => db.query(`UPDATE public.attendance_entries SET status = 'late' WHERE id = $1`, [id]);
  assert.match(String(await rejectionOf(change(ENTRY))), /attendance\.corrected_mark_immutable/);
  assert.match(String(await rejectionOf(db.query('DELETE FROM public.attendance_entries WHERE id = $1', [ENTRY]))), /violates foreign key/);
  // Writing the same status back and editing notes are not a rewrite of the mark.
  await db.query(`UPDATE public.attendance_entries SET status = 'present', notes = 'n' WHERE id = $1`, [ENTRY]);
  await change(UNTOUCHED);
});

test('the new tables deny direct client access', async () => {
  const db = await migrated();
  const { rows } = await db.query(
    `SELECT c.relname, c.relrowsecurity,
            (SELECT count(*)::int FROM pg_policies p WHERE p.tablename = c.relname) AS policies
       FROM pg_class c
      WHERE c.relname IN ('attendance_entry_corrections', 'attendance_register_reopenings')
      ORDER BY c.relname`,
  );
  assert.deepEqual(rows, [
    { relname: 'attendance_entry_corrections', relrowsecurity: true, policies: 1 },
    { relname: 'attendance_register_reopenings', relrowsecurity: true, policies: 1 },
  ]);
});
