// Run: node --test supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.test.mjs
// Row BP-ATTENDANCE-COMMIT-001 (FR-006, FR-007, FR-008; US-31.2): a commit is one
// complete, append-only aggregate per session with a unique intent and one
// server-issued effect id (ZERO_OR_ONE). It refuses a stale roster, a changed
// policy and an incomplete register, and nothing committed is ever rewritten.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^20261110120000_attendance_configured_sessions\.sql$/);
const CONFIG = { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT', 'EXCUSED'] };

async function publishPolicy(db, versionNo = 1) {
  const { rows } = await db.query(
    `INSERT INTO public.attendance_policy_versions
       (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, $3, 'draft', $4) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, versionNo, CONFIG],
  );
  await db.query('SELECT public.attendance_policy_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    IDS.SCHOOL,
    rows[0].id,
    IDS.ACTOR,
  ]);
  return rows[0].id;
}

// A session with a two-learner roster, both still UNMARKED.
async function sessionWithRoster(db) {
  const policyId = await publishPolicy(db);
  const { rows } = await db.query(
    `INSERT INTO public.attendance_sessions
       (tenant_id, organization_id, cohort_id, session_date, configured_session_id, policy_version_id, opened_by)
     VALUES ($1, $2, $3, '2026-11-10', 'morning', $4, $5) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, IDS.COHORT, policyId, IDS.ACTOR],
  );
  const sessionId = rows[0].id;
  for (const learner of [IDS.LEARNER, IDS.LEARNER_2]) {
    await db.query(
      `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id)
       VALUES ($1, $2, $3, $4)`,
      [IDS.TENANT, IDS.SCHOOL, sessionId, learner],
    );
  }
  return { sessionId, policyId };
}

async function markRoster(db, sessionId, statuses) {
  for (const [learner, status] of statuses) {
    await db.query(
      `UPDATE public.attendance_session_marks SET status = $3
        WHERE session_id = $1 AND learner_id = $2`,
      [sessionId, learner, status],
    );
  }
}

// Commits the whole session in one transaction. `marks` defaults to every roster
// learner with the status it carries now.
async function commit(db, { sessionId, policyId, intentId, baseRosterVersion, entryCount, marks }) {
  return db.transaction(async (tx) => {
    const { rows } = await tx.query(
      `INSERT INTO public.attendance_commits
         (tenant_id, organization_id, session_id, intent_id, base_roster_version, policy_version_id, entry_count, committed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, effect_id`,
      [IDS.TENANT, IDS.SCHOOL, sessionId, intentId, baseRosterVersion, policyId, entryCount, IDS.ACTOR],
    );
    for (const [learner, status] of marks) {
      await tx.query(
        `INSERT INTO public.attendance_commit_marks
           (tenant_id, organization_id, commit_id, session_id, learner_id, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [IDS.TENANT, IDS.SCHOOL, rows[0].id, sessionId, learner, status],
      );
    }
    return rows[0];
  });
}

test('BP-ATTENDANCE-COMMIT-001: a complete reviewed register commits once, with one server-issued effect id', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  await markRoster(db, sessionId, [
    [IDS.LEARNER, 'PRESENT'],
    [IDS.LEARNER_2, 'ABSENT'],
  ]);
  const result = await commit(db, {
    sessionId,
    policyId,
    intentId: '11111111-1111-4111-8111-111111111111',
    baseRosterVersion: 3,
    entryCount: 2,
    marks: [
      [IDS.LEARNER, 'PRESENT'],
      [IDS.LEARNER_2, 'ABSENT'],
    ],
  });
  assert.match(result.effect_id, /^[0-9a-f-]{36}$/);
  const { rows } = await db.query(
    'SELECT status FROM public.attendance_sessions WHERE id = $1',
    [sessionId],
  );
  assert.equal(rows[0].status, 'committed');
});

test('BP-ATTENDANCE-COMMIT-001: an incomplete register is refused at commit, with nothing persisted', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  await markRoster(db, sessionId, [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']]);
  const message = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '22222222-2222-4222-8222-222222222222',
      baseRosterVersion: 3,
      entryCount: 2,
      marks: [[IDS.LEARNER, 'PRESENT']],
    }),
  );
  assert.match(message, /attendance\.commit_incomplete/);
  const { rows } = await db.query('SELECT count(*)::int AS n FROM public.attendance_commits');
  assert.equal(rows[0].n, 0);
});

test('BP-ATTENDANCE-COMMIT-001: an UNMARKED learner can never be committed as a mark', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  const message = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '33333333-3333-4333-8333-333333333333',
      baseRosterVersion: 3,
      entryCount: 2,
      marks: [[IDS.LEARNER, 'UNMARKED'], [IDS.LEARNER_2, 'PRESENT']],
    }),
  );
  assert.match(message, /attendance_commit_marks_status_check/);
});

test('BP-ATTENDANCE-COMMIT-001: a stale roster submission is a typed roster conflict and overwrites nothing', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  // The register was opened at roster version 3; a learner joins (version 3 -> 4).
  await db.query(
    `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id)
     VALUES ($1, $2, $3, $4)`,
    [IDS.TENANT, IDS.SCHOOL, sessionId, IDS.LEARNER_3],
  );
  const message = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '44444444-4444-4444-8444-444444444444',
      baseRosterVersion: 3,
      entryCount: 2,
      marks: [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']],
    }),
  );
  assert.match(message, /attendance\.roster_conflict/);
});

test('BP-ATTENDANCE-COMMIT-001: a commit under a superseded policy is a typed policy conflict', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  await markRoster(db, sessionId, [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']]);
  await publishPolicy(db, 2); // supersedes the policy the session was opened under
  const message = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '55555555-5555-4555-8555-555555555555',
      baseRosterVersion: 3,
      entryCount: 2,
      marks: [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']],
    }),
  );
  assert.match(message, /attendance\.policy_conflict/);
});

test('BP-ATTENDANCE-COMMIT-001: a replay under the same intent or a second intent for the session yields no second effect', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  await markRoster(db, sessionId, [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']]);
  const marks = [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']];
  const first = await commit(db, {
    sessionId,
    policyId,
    intentId: '66666666-6666-4666-8666-666666666666',
    baseRosterVersion: 3,
    entryCount: 2,
    marks,
  });
  // A lost response retried under the same intent is refused by the intent key;
  // the application returns the existing commit instead of writing a second one.
  const replay = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '66666666-6666-4666-8666-666666666666',
      baseRosterVersion: 3,
      entryCount: 2,
      marks,
    }),
  );
  assert.match(replay, /attendance_commits_intent_key|session_committed/);
  // A different intent for the same session is refused: one effect per session.
  const second = await rejectionOf(
    commit(db, {
      sessionId,
      policyId,
      intentId: '77777777-7777-4777-8777-777777777777',
      baseRosterVersion: 3,
      entryCount: 2,
      marks,
    }),
  );
  assert.match(second, /attendance\.session_committed/);
  const { rows } = await db.query(
    'SELECT count(*)::int AS n, count(DISTINCT effect_id)::int AS effects FROM public.attendance_commits WHERE session_id = $1',
    [sessionId],
  );
  assert.deepEqual(rows[0], { n: 1, effects: 1 });
  assert.ok(first.effect_id);
});

test('BP-ATTENDANCE-COMMIT-001: a committed session cannot change its roster, and its commit is append-only', async () => {
  const db = await openDb([await MIGRATION()]);
  const { sessionId, policyId } = await sessionWithRoster(db);
  await markRoster(db, sessionId, [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']]);
  await commit(db, {
    sessionId,
    policyId,
    intentId: '88888888-8888-4888-8888-888888888888',
    baseRosterVersion: 3,
    entryCount: 2,
    marks: [[IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_2, 'PRESENT']],
  });
  assert.match(
    await rejectionOf(
      db.query(`UPDATE public.attendance_session_marks SET status = 'ABSENT' WHERE session_id = $1`, [sessionId]),
    ),
    /attendance\.session_committed/,
  );
  assert.match(
    await rejectionOf(
      db.query(
        `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id)
         VALUES ($1, $2, $3, $4)`,
        [IDS.TENANT, IDS.SCHOOL, sessionId, IDS.SIBLING_LEARNER],
      ),
    ),
    /attendance\.session_committed|learner_fk/,
  );
  assert.match(
    await rejectionOf(db.query(`UPDATE public.attendance_commits SET entry_count = 1`)),
    /attendance\.commit_append_only/,
  );
  assert.match(
    await rejectionOf(db.query('DELETE FROM public.attendance_commit_marks')),
    /attendance\.commit_append_only/,
  );
  assert.match(
    await rejectionOf(db.query('TRUNCATE public.attendance_commits')),
    /attendance\.commit_append_only|cannot truncate a table referenced in a foreign key/,
  );
});
