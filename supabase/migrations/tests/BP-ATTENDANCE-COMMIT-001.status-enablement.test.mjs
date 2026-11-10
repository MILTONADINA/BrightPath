// Run: node --test supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.status-enablement.test.mjs
// Row BP-ATTENDANCE-COMMIT-001 and BP-ATTENDANCE-CORRECT-001 (FR-011, FR-012; PR #550
// finding 2). The database refuses a committed mark or a correction whose status the
// bound policy version does not enable, even when the application layer is bypassed.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const CORE = () => migrationFile(/^20261110083001_attendance_configured_sessions\.sql$/);
const CORRECTIONS = () => migrationFile(/^20261110124000_attendance_corrections\.sql$/);
const STATUS_GUARD = () => migrationFile(/^20261110124002_attendance_enabled_status_guard\.sql$/);

// A school policy that enables PRESENT and ABSENT only; EXCUSED is disabled.
const CONFIG = { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] };
const LEARNER_A = IDS.LEARNER;
const LEARNER_B = IDS.LEARNER_2;

async function publishedPolicy(db) {
  const { rows } = await db.query(
    `INSERT INTO public.attendance_policy_versions
       (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, 1, 'draft', $3) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, CONFIG],
  );
  await db.query('SELECT public.attendance_policy_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    IDS.SCHOOL,
    rows[0].id,
    IDS.ACTOR,
  ]);
  return rows[0].id;
}

async function openSession(db, policyId) {
  const { rows } = await db.query(
    `INSERT INTO public.attendance_sessions
       (tenant_id, organization_id, cohort_id, session_date, configured_session_id, policy_version_id, opened_by)
     VALUES ($1, $2, $3, '2026-11-10', 'morning', $4, $5) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, IDS.COHORT, policyId, IDS.ACTOR],
  );
  for (const learner of [LEARNER_A, LEARNER_B]) {
    await db.query(
      `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id)
       VALUES ($1, $2, $3, $4)`,
      [IDS.TENANT, IDS.SCHOOL, rows[0].id, learner],
    );
  }
  return rows[0].id;
}

// Commits the session with the given marks in one transaction.
function commit(db, { sessionId, policyId, intentId, marks }) {
  return db.transaction(async (tx) => {
    // The writer marks the roster first; the commit guard checks it against the commit.
    for (const [learner, status] of marks) {
      await tx.query(
        `UPDATE public.attendance_session_marks SET status = $3
          WHERE session_id = $1 AND learner_id = $2`,
        [sessionId, learner, status],
      );
    }
    const roster = await tx.query(
      'SELECT roster_version FROM public.attendance_sessions WHERE id = $1',
      [sessionId],
    );
    const { rows } = await tx.query(
      `INSERT INTO public.attendance_commits
         (tenant_id, organization_id, session_id, intent_id, base_roster_version, policy_version_id, entry_count, committed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        IDS.TENANT,
        IDS.SCHOOL,
        sessionId,
        intentId,
        roster.rows[0].roster_version,
        policyId,
        marks.length,
        IDS.ACTOR,
      ],
    );
    for (const [learner, status] of marks) {
      await tx.query(
        `INSERT INTO public.attendance_commit_marks
           (tenant_id, organization_id, commit_id, session_id, learner_id, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [IDS.TENANT, IDS.SCHOOL, rows[0].id, sessionId, learner, status],
      );
    }
    return rows[0].id;
  });
}

function correct(db, { commitId, sessionId, status, intentId }) {
  return db.query(
    `INSERT INTO public.attendance_corrections
       (tenant_id, organization_id, commit_id, session_id, learner_id, intent_id, version_no,
        status, reason, policy_version_id, corrected_by)
     SELECT $1, $2, $3, $4, $5, $6, 2, $7, 'late register', c.policy_version_id, $8
       FROM public.attendance_commits c WHERE c.id = $3`,
    [IDS.TENANT, IDS.SCHOOL, commitId, sessionId, LEARNER_A, intentId, status, IDS.ACTOR],
  );
}

test('BP-ATTENDANCE-COMMIT-001: a committed mark with a status the policy does not enable is refused', async () => {
  const db = await openDb([await CORE(), await CORRECTIONS(), await STATUS_GUARD()]);
  const policyId = await publishedPolicy(db);
  const sessionId = await openSession(db, policyId);

  const message = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '11111111-1111-4111-8111-111111111111',
      marks: [
        [LEARNER_A, 'PRESENT'],
        [LEARNER_B, 'EXCUSED'],
      ],
    }),
  );
  assert.match(message ?? '', /attendance\.status_not_enabled/);
  const { rows } = await db.query(
    'SELECT count(*)::int AS n FROM public.attendance_commits WHERE session_id = $1',
    [sessionId],
  );
  assert.equal(rows[0].n, 0, 'a refused commit persists nothing');
});

test('BP-ATTENDANCE-COMMIT-001: a commit of only enabled statuses is accepted', async () => {
  const db = await openDb([await CORE(), await CORRECTIONS(), await STATUS_GUARD()]);
  const policyId = await publishedPolicy(db);
  const sessionId = await openSession(db, policyId);

  const commitId = await commit(db, {
    sessionId,
    policyId,
    intentId: '22222222-2222-4222-8222-222222222222',
    marks: [
      [LEARNER_A, 'PRESENT'],
      [LEARNER_B, 'ABSENT'],
    ],
  });
  assert.match(commitId, /^[0-9a-f-]{36}$/);
});

test('BP-ATTENDANCE-CORRECT-001: a correction to a status the commit policy does not enable is refused', async () => {
  const db = await openDb([await CORE(), await CORRECTIONS(), await STATUS_GUARD()]);
  const policyId = await publishedPolicy(db);
  const sessionId = await openSession(db, policyId);
  const commitId = await commit(db, {
    sessionId,
    policyId,
    intentId: '33333333-3333-4333-8333-333333333333',
    marks: [
      [LEARNER_A, 'PRESENT'],
      [LEARNER_B, 'ABSENT'],
    ],
  });

  const message = await rejectionOf(
    correct(db, {
      commitId,
      sessionId,
      status: 'EXCUSED',
      intentId: '44444444-4444-4444-8444-444444444444',
    }),
  );
  assert.match(message ?? '', /attendance\.status_not_enabled/);
});

test('BP-ATTENDANCE-CORRECT-001: a correction to an enabled status is appended', async () => {
  const db = await openDb([await CORE(), await CORRECTIONS(), await STATUS_GUARD()]);
  const policyId = await publishedPolicy(db);
  const sessionId = await openSession(db, policyId);
  const commitId = await commit(db, {
    sessionId,
    policyId,
    intentId: '55555555-5555-4555-8555-555555555555',
    marks: [
      [LEARNER_A, 'PRESENT'],
      [LEARNER_B, 'ABSENT'],
    ],
  });

  await correct(db, {
    commitId,
    sessionId,
    status: 'ABSENT',
    intentId: '66666666-6666-4666-8666-666666666666',
  });
  const { rows } = await db.query(
    'SELECT count(*)::int AS n FROM public.attendance_corrections WHERE commit_id = $1',
    [commitId],
  );
  assert.equal(rows[0].n, 1);
});
