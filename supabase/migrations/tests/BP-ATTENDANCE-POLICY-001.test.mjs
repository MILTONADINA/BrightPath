// Run: node --test supabase/migrations/tests/BP-ATTENDANCE-POLICY-001.test.mjs
// Row BP-ATTENDANCE-POLICY-001 (FR-011, FR-012; LB-07-ATTENDANCE): the school's
// attendance policy is a versioned record with NO default. Publishing refuses
// without school-supplied configuration, never admits UNMARKED as a configurable
// mark, supersedes the previous version in the same transaction, and a published
// version is immutable.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^20261110120000_attendance_configured_sessions\.sql$/);

const CONFIG = {
  sessions: [{ id: 'morning' }, { id: 'lesson-2' }],
  statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
};

async function insertDraft(db, configuration, versionNo = 1) {
  const { rows } = await db.query(
    `INSERT INTO public.attendance_policy_versions
       (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, $3, 'draft', $4) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, versionNo, configuration],
  );
  return rows[0].id;
}

async function publish(db, versionId) {
  await db.query('SELECT public.attendance_policy_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    IDS.SCHOOL,
    versionId,
    IDS.ACTOR,
  ]);
}

test('BP-ATTENDANCE-POLICY-001: a policy cannot be inserted as published, only published by the validated act', async () => {
  const db = await openDb([await MIGRATION()]);
  const message = await rejectionOf(
    db.query(
      `INSERT INTO public.attendance_policy_versions
         (tenant_id, organization_id, version_no, status, configuration, published_by, published_at)
       VALUES ($1, $2, 1, 'published', $3, $4, now())`,
      [IDS.TENANT, IDS.SCHOOL, CONFIG, IDS.ACTOR],
    ),
  );
  assert.match(message, /attendance\.policy_publish_required/);
});

test('BP-ATTENDANCE-POLICY-001: there is no default policy; a draft without school configuration cannot be published', async () => {
  const db = await openDb([await MIGRATION()]);
  const versionId = await insertDraft(db, null);
  const message = await rejectionOf(publish(db, versionId));
  assert.match(message, /attendance\.policy_not_configured/);
  const { rows } = await db.query(
    'SELECT count(*)::int AS n FROM public.attendance_policy_versions WHERE status = $1',
    ['published'],
  );
  assert.equal(rows[0].n, 0);
});

test('BP-ATTENDANCE-POLICY-001: UNMARKED and unknown statuses are never configurable marks', async () => {
  const db = await openDb([await MIGRATION()]);
  const versionId = await insertDraft(db, {
    sessions: [{ id: 'morning' }],
    statuses: ['PRESENT', 'UNMARKED'],
  });
  const message = await rejectionOf(publish(db, versionId));
  assert.match(message, /attendance\.policy_status_invalid/);
});

test('BP-ATTENDANCE-POLICY-001: duplicate and invalid configured session ids are refused', async () => {
  const db = await openDb([await MIGRATION()]);
  const duplicate = await insertDraft(db, {
    sessions: [{ id: 'morning' }, { id: 'morning' }],
    statuses: ['PRESENT'],
  });
  assert.match(await rejectionOf(publish(db, duplicate)), /attendance\.policy_session_duplicate/);
  const invalid = await insertDraft(db, { sessions: [{ id: 'Morning!' }], statuses: ['PRESENT'] }, 2);
  assert.match(await rejectionOf(publish(db, invalid)), /attendance\.policy_session_invalid/);
});

test('BP-ATTENDANCE-POLICY-001: publishing a new version supersedes the old one; exactly one stays published', async () => {
  const db = await openDb([await MIGRATION()]);
  const first = await insertDraft(db, CONFIG, 1);
  await publish(db, first);
  const second = await insertDraft(db, CONFIG, 2);
  await publish(db, second);
  const { rows } = await db.query(
    `SELECT id, status FROM public.attendance_policy_versions
      WHERE tenant_id = $1 AND organization_id = $2 ORDER BY version_no`,
    [IDS.TENANT, IDS.SCHOOL],
  );
  assert.deepEqual(
    rows.map((row) => row.status),
    ['superseded', 'published'],
  );
  assert.equal(rows[1].id, second);
});

test('BP-ATTENDANCE-POLICY-001: a published version is immutable; only its supersession is allowed', async () => {
  const db = await openDb([await MIGRATION()]);
  const versionId = await insertDraft(db, CONFIG, 1);
  await publish(db, versionId);
  assert.match(
    await rejectionOf(
      db.query(`UPDATE public.attendance_policy_versions SET configuration = '{"sessions":[{"id":"x"}],"statuses":["PRESENT"]}' WHERE id = $1`, [versionId]),
    ),
    /attendance\.policy_immutable/,
  );
  assert.match(
    await rejectionOf(db.query('DELETE FROM public.attendance_policy_versions WHERE id = $1', [versionId])),
    /attendance\.policy_immutable/,
  );
  assert.match(
    await rejectionOf(db.query('TRUNCATE public.attendance_policy_versions')),
    /attendance\.policy_immutable|cannot truncate a table referenced in a foreign key/,
  );
});
