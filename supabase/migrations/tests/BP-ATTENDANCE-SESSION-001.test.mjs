// Run: node --test supabase/migrations/tests/BP-ATTENDANCE-SESSION-001.test.mjs
// Row BP-ATTENDANCE-SESSION-001 (FR-017; US-31.2): a session is one configured
// aggregate per cohort, date and configured session id. Two same-day sessions stay
// distinct, every learner starts UNMARKED, the session stamps the policy and roster
// versions, and a session cannot open without a published policy that configures it.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^20261110120000_attendance_configured_sessions\.sql$/);
const DATE = '2026-11-10';
const CONFIG = {
  sessions: [{ id: 'morning' }, { id: 'lesson-2' }],
  statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
};

async function publishedPolicy(db, configuration = CONFIG) {
  const { rows } = await db.query(
    `INSERT INTO public.attendance_policy_versions
       (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, 1, 'draft', $3) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, configuration],
  );
  await db.query('SELECT public.attendance_policy_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    IDS.SCHOOL,
    rows[0].id,
    IDS.ACTOR,
  ]);
  return rows[0].id;
}

async function openSession(db, { policyId, configured, cohort = IDS.COHORT, org = IDS.SCHOOL, date = DATE }) {
  const { rows } = await db.query(
    `INSERT INTO public.attendance_sessions
       (tenant_id, organization_id, cohort_id, session_date, configured_session_id, policy_version_id, opened_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [IDS.TENANT, org, cohort, date, configured, policyId, IDS.ACTOR],
  );
  return rows[0].id;
}

async function addLearner(db, sessionId, learnerId, org = IDS.SCHOOL) {
  await db.query(
    `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id)
     VALUES ($1, $2, $3, $4)`,
    [IDS.TENANT, org, sessionId, learnerId],
  );
}

test('BP-ATTENDANCE-SESSION-001: a session cannot open without a published policy of the same school', async () => {
  const db = await openDb([await MIGRATION()]);
  const draft = await db.query(
    `INSERT INTO public.attendance_policy_versions
       (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, 1, 'draft', $3) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, CONFIG],
  );
  const message = await rejectionOf(
    openSession(db, { policyId: draft.rows[0].id, configured: 'morning' }),
  );
  assert.match(message, /attendance\.policy_not_published/);
});

test('BP-ATTENDANCE-SESSION-001: a session may only use a session id the published policy configures', async () => {
  const db = await openDb([await MIGRATION()]);
  const policyId = await publishedPolicy(db);
  const message = await rejectionOf(openSession(db, { policyId, configured: 'evening' }));
  assert.match(message, /attendance\.session_not_configured/);
});

test('BP-ATTENDANCE-SESSION-001: two same-day sessions on one cohort stay distinct; a duplicate open is refused', async () => {
  const db = await openDb([await MIGRATION()]);
  const policyId = await publishedPolicy(db);
  const morning = await openSession(db, { policyId, configured: 'morning' });
  const lesson2 = await openSession(db, { policyId, configured: 'lesson-2' });
  assert.notEqual(morning, lesson2);
  const duplicate = await rejectionOf(openSession(db, { policyId, configured: 'morning' }));
  assert.match(duplicate, /attendance_sessions_distinct_key|duplicate key/);
});

test('BP-ATTENDANCE-SESSION-001: learners start UNMARKED and nothing defaults to PRESENT', async () => {
  const db = await openDb([await MIGRATION()]);
  const policyId = await publishedPolicy(db);
  const session = await openSession(db, { policyId, configured: 'morning' });
  await addLearner(db, session, IDS.LEARNER);
  await addLearner(db, session, IDS.LEARNER_2);
  const { rows } = await db.query(
    'SELECT DISTINCT status FROM public.attendance_session_marks WHERE session_id = $1',
    [session],
  );
  assert.deepEqual(rows.map((row) => row.status), ['UNMARKED']);
  const explicit = await rejectionOf(
    db.query(
      `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id, status)
       VALUES ($1, $2, $3, $4, 'DEFAULT_PRESENT')`,
      [IDS.TENANT, IDS.SCHOOL, session, IDS.SIBLING_LEARNER],
    ),
  );
  assert.match(explicit, /attendance_session_marks_status_check/);
});

test('BP-ATTENDANCE-SESSION-001: the roster version is stamped and bumped by every membership change', async () => {
  const db = await openDb([await MIGRATION()]);
  const policyId = await publishedPolicy(db);
  const session = await openSession(db, { policyId, configured: 'morning' });
  const version = async () =>
    (await db.query('SELECT roster_version FROM public.attendance_sessions WHERE id = $1', [session])).rows[0]
      .roster_version;
  assert.equal(await version(), 1);
  await addLearner(db, session, IDS.LEARNER);
  assert.equal(await version(), 2);
  await db.query('DELETE FROM public.attendance_session_marks WHERE session_id = $1', [session]);
  assert.equal(await version(), 3);
});

test('BP-ATTENDANCE-SESSION-001: a session and its roster stay inside one school (sibling schools refused)', async () => {
  const db = await openDb([await MIGRATION()]);
  const policyId = await publishedPolicy(db);
  // A session for a sibling school's cohort, stamped with this school's policy.
  const crossCohort = await rejectionOf(
    openSession(db, { policyId, configured: 'morning', cohort: IDS.SIBLING_COHORT }),
  );
  assert.match(crossCohort, /attendance_sessions_cohort_fk/);
  // A learner from a sibling school cannot be added to this school's roster.
  const session = await openSession(db, { policyId, configured: 'morning' });
  const crossLearner = await rejectionOf(addLearner(db, session, IDS.SIBLING_LEARNER));
  assert.match(crossLearner, /attendance_session_marks_learner_fk/);
});

test('BP-ATTENDANCE-SESSION-001: a session is not reopened under a superseded policy', async () => {
  const db = await openDb([await MIGRATION()]);
  const first = await publishedPolicy(db);
  await db.query(
    `INSERT INTO public.attendance_policy_versions
       (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, 2, 'draft', $3)`,
    [IDS.TENANT, IDS.SCHOOL, CONFIG],
  );
  await db.query(
    `SELECT public.attendance_policy_publish($1, $2, (SELECT id FROM public.attendance_policy_versions WHERE version_no = 2), $3)`,
    [IDS.TENANT, IDS.SCHOOL, IDS.ACTOR],
  );
  const message = await rejectionOf(openSession(db, { policyId: first, configured: 'morning' }));
  assert.match(message, /attendance\.policy_not_published/);
});
