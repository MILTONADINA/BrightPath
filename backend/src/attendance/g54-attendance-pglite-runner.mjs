// PREFLIGHT G5.4 test support: jest cannot load PGlite, so the database half of
// the G5.4 proof runs here in a child process against the checked-in attendance
// migrations (applied unmodified through the shared record-boundaries fixture).
// stdout: one JSON object of observations; the jest test asserts on it.
// argv: the migration file names to apply, in order. The jest test owns that
// list (it reads each file as the subject of the proof), so the runner applies
// exactly what the test names and nothing else.
import {
  IDS,
  closeAllDbs,
  migrationFile,
  openDb,
  rejectionOf,
} from '../../../supabase/migrations/tests/fixtures/record-boundaries.mjs';

const names = process.argv.slice(2);
if (names.length === 0) throw new Error('usage: g54-attendance-pglite-runner.mjs <migration.sql>...');
const exactly = (name) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const CONFIG = { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] };
const db = await openDb(await Promise.all(names.map((name) => migrationFile(exactly(name)))));
const out = {};
const version = async (sessionId) =>
  (await db.query('SELECT roster_version FROM public.attendance_sessions WHERE id = $1', [sessionId]))
    .rows[0].roster_version;
const addLearner = (sessionId, learner) =>
  db.query(
    `INSERT INTO public.attendance_session_marks (tenant_id, organization_id, session_id, learner_id)
     VALUES ($1, $2, $3, $4)`,
    [IDS.TENANT, IDS.SCHOOL, sessionId, learner],
  );
const commit = (sessionId, policyId, intentId, base, marks) =>
  db.transaction(async (tx) => {
    for (const [learner, status] of marks) {
      await tx.query(
        'UPDATE public.attendance_session_marks SET status = $3 WHERE session_id = $1 AND learner_id = $2',
        [sessionId, learner, status],
      );
    }
    const { rows } = await tx.query(
      `INSERT INTO public.attendance_commits
         (tenant_id, organization_id, session_id, intent_id, base_roster_version, policy_version_id, entry_count, committed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [IDS.TENANT, IDS.SCHOOL, sessionId, intentId, base, policyId, marks.length, IDS.ACTOR],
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
const correct = (commitId, sessionId, intentId, versionNo, status, reason) =>
  db.query(
    `INSERT INTO public.attendance_corrections
       (tenant_id, organization_id, commit_id, session_id, learner_id, intent_id, version_no,
        status, reason, policy_version_id, corrected_by)
     SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, c.policy_version_id, $10
       FROM public.attendance_commits c WHERE c.id = $3`,
    [IDS.TENANT, IDS.SCHOOL, commitId, sessionId, IDS.LEARNER, intentId, versionNo, status, reason, IDS.ACTOR],
  );

try {
  const draft = await db.query(
    `INSERT INTO public.attendance_policy_versions (tenant_id, organization_id, version_no, status, configuration)
     VALUES ($1, $2, 1, 'draft', $3) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, CONFIG],
  );
  const policyId = draft.rows[0].id;
  await db.query('SELECT public.attendance_policy_publish($1, $2, $3, $4)', [
    IDS.TENANT, IDS.SCHOOL, policyId, IDS.ACTOR,
  ]);
  const session = await db.query(
    `INSERT INTO public.attendance_sessions
       (tenant_id, organization_id, cohort_id, session_date, configured_session_id, policy_version_id, opened_by)
     VALUES ($1, $2, $3, '2026-11-10', 'morning', $4, $5) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, IDS.COHORT, policyId, IDS.ACTOR],
  );
  const sessionId = session.rows[0].id;
  await addLearner(sessionId, IDS.LEARNER);
  await addLearner(sessionId, IDS.LEARNER_2);

  // 1. A configured session with no marks: every learner is stored UNMARKED.
  out.openStatuses = (
    await db.query('SELECT DISTINCT status FROM public.attendance_session_marks WHERE session_id = $1', [sessionId])
  ).rows.map((r) => r.status);
  out.unmarkedCommitRefusal = await rejectionOf(
    commit(sessionId, policyId, '11111111-1111-4111-8111-000000000001', await version(sessionId), [
      [IDS.LEARNER, 'UNMARKED'], [IDS.LEARNER_2, 'UNMARKED'],
    ]),
  );

  // 2. Roster drift: a joiner and a leaver after open each bump roster_version.
  const opened = await version(sessionId);
  await addLearner(sessionId, IDS.LEARNER_3);
  await db.query('DELETE FROM public.attendance_session_marks WHERE session_id = $1 AND learner_id = $2', [
    sessionId, IDS.LEARNER_2,
  ]);
  out.versionBump = (await version(sessionId)) - opened;
  out.staleCommitRefusal = await rejectionOf(
    commit(sessionId, policyId, '11111111-1111-4111-8111-000000000002', opened, [
      [IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_3, 'ABSENT'],
    ]),
  );
  out.commitsAfterStale = (
    await db.query('SELECT count(*)::int AS n FROM public.attendance_commits WHERE session_id = $1', [sessionId])
  ).rows[0].n;
  const commitId = await commit(sessionId, policyId, '11111111-1111-4111-8111-000000000003', await version(sessionId), [
    [IDS.LEARNER, 'PRESENT'], [IDS.LEARNER_3, 'ABSENT'],
  ]);

  // 3. Corrections append versions; nothing is overwritten or erased.
  await correct(commitId, sessionId, '11111111-1111-4111-8111-000000000004', 2, 'ABSENT', 'left at break');
  await correct(commitId, sessionId, '11111111-1111-4111-8111-000000000005', 3, 'PRESENT', 'returned');
  out.correctionUpdateRefusal = await rejectionOf(
    db.query(`UPDATE public.attendance_corrections SET status = 'PRESENT' WHERE version_no = 2`),
  );
  out.correctionDeleteRefusal = await rejectionOf(db.query('DELETE FROM public.attendance_corrections'));
  out.commitMarkUpdateRefusal = await rejectionOf(
    db.query(`UPDATE public.attendance_commit_marks SET status = 'ABSENT' WHERE learner_id = $1`, [IDS.LEARNER]),
  );
  out.history = [
    ...(
      await db.query(
        `SELECT 1 AS version_no, status, NULL::text AS reason FROM public.attendance_commit_marks
          WHERE commit_id = $1 AND learner_id = $2`,
        [commitId, IDS.LEARNER],
      )
    ).rows,
    ...(
      await db.query(
        `SELECT version_no, status, reason FROM public.attendance_corrections
          WHERE commit_id = $1 AND learner_id = $2 ORDER BY version_no`,
        [commitId, IDS.LEARNER],
      )
    ).rows,
  ];
} catch (error) {
  out.error = String(error?.message ?? error);
}
await closeAllDbs();
process.stdout.write(JSON.stringify(out));
