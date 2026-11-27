/**
 * Gate [73] part 5, INV-TENANCY-030 / feature 01 FR-010, FR-011, FR-012:
 * grade_appeals and grade_publications keep their facts at the database and
 * admit only their declared transitions. Runs against the runner-owned
 * PostgreSQL database carrying the whole migration chain; each allowed case is
 * the exact statement the backend issues (grade-appeal.service.ts decide,
 * grade-publication.service.ts publish/withdraw).
 */
import type { Pool, PoolClient } from 'pg';
import {
  describeGuardedHistory,
  expectAllowed,
  expectGuard,
  fixtureId,
  inRollback,
  openPool,
  registerAdmissionCase,
  commitAsReplica,
} from '../common/guarded-history-postgres.spec-helper';

const T = fixtureId(7301, 1);
const O = fixtureId(7301, 2);
const LEARNER = fixtureId(7301, 3);
const ASSESSMENT = fixtureId(7301, 4);
const POLICY = fixtureId(7301, 5);
const APPELLANT = fixtureId(7301, 6);
const REVIEWER = fixtureId(7301, 7);
const VERSION_1 = fixtureId(7301, 11);
const VERSION_2 = fixtureId(7301, 12);
const VERSION_3 = fixtureId(7301, 13);
const APPEAL = fixtureId(7301, 21);
const DECIDED = fixtureId(7301, 22);
const PUB_1 = fixtureId(7301, 31);
const PUB_2 = fixtureId(7301, 32);
const PUB_3 = fixtureId(7301, 33);

const APPEALS = 'grade_appeals.history_guard';
const PUBLICATIONS = 'grade_publications.history_guard';

registerAdmissionCase('grade history guard');

function appealRow(id: string, status: string): string {
  const decided =
    status === 'FILED'
      ? 'NULL, NULL, NULL, NULL, NULL, NULL'
      : `'${REVIEWER}', false, 'Marks were checked', 'Next: board review', NULL, now()`;
  return `INSERT INTO public.grade_appeals
    (id, tenant_id, organization_id, published_version_id, assessment_id, learner_id,
     appellant_id, grounds, evidence_refs, policy_version_id, deadline_at, status,
     reviewer_id, reviewer_conflict_declared, decision_reason, next_review_notice,
     correction_version_id, decided_at)
    VALUES ('${id}', '${T}', '${O}', '${VERSION_1}', '${ASSESSMENT}', '${LEARNER}',
     '${APPELLANT}', 'Marks were added wrongly', '{evidence-1}', '${POLICY}',
     now() + interval '7 days', '${status}', ${decided});`;
}

/** grade-appeal.service.ts decide(): updateMany WHERE id, scope, status FILED. */
function decide(outcome: string, correction: string | null = null): string {
  return `UPDATE public.grade_appeals SET status = '${outcome}',
      reviewer_id = '${REVIEWER}', reviewer_conflict_declared = false,
      decision_reason = 'Marks were checked', next_review_notice = 'Next: board review',
      correction_version_id = ${correction ? `'${correction}'` : 'NULL'}, decided_at = now()
    WHERE tenant_id = '${T}' AND organization_id = '${O}' AND id = '${APPEAL}' AND status = 'FILED'`;
}

function publicationRow(id: string, version: string): string {
  return `INSERT INTO public.grade_publications
    (id, tenant_id, organization_id, grade_version_id, assessment_id, learner_id, audience, published_by)
    VALUES ('${id}', '${T}', '${O}', '${version}', '${ASSESSMENT}', '${LEARNER}', 'AUTHORIZED_STAFF', '${REVIEWER}');`;
}

/** grade-publication.service.ts publish(): earlier current publications are superseded. */
function supersede(by: string): string {
  return `UPDATE public.grade_publications SET superseded_by_publication_id = '${by}'
    WHERE tenant_id = '${T}' AND organization_id = '${O}' AND assessment_id = '${ASSESSMENT}'
      AND learner_id = '${LEARNER}' AND id <> '${by}'
      AND superseded_by_publication_id IS NULL AND withdrawn_at IS NULL`;
}

/** grade-publication.service.ts withdraw(): the current publication records the withdrawal. */
function withdraw(id: string): string {
  return `UPDATE public.grade_publications SET withdrawn_at = now(), withdrawn_by = '${REVIEWER}',
      withdrawn_reason = 'Entered against the wrong learner', withdrawal_notice = 'Notice sent'
    WHERE tenant_id = '${T}' AND organization_id = '${O}' AND id = '${id}' AND withdrawn_at IS NULL`;
}

describeGuardedHistory(
  'gate 73 part 5: grade_appeals guarded history (feature 01 FR-012)',
  () => {
    let pool: Pool;
    // The correction version is a real grade_versions row: decide() sets the
    // correction_version_id foreign key, which PostgreSQL checks at 'origin'.
    const removeRows = `DELETE FROM public.grade_appeals WHERE id IN ('${APPEAL}', '${DECIDED}');
    DELETE FROM public.grade_versions WHERE id = '${VERSION_2}';`;
    const correctionVersion = `INSERT INTO public.grade_versions
    (id, tenant_id, organization_id, assessment_id, learner_id, version, state, source, max_value, acted_by, intent_id)
    VALUES ('${VERSION_2}', '${T}', '${O}', '${ASSESSMENT}', '${LEARNER}', 1, 'PUBLISHED', 'PORTAL', 100, '${REVIEWER}', '${VERSION_2}');`;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeRows +
          correctionVersion +
          appealRow(APPEAL, 'FILED') +
          appealRow(DECIDED, 'CONFIRMED'),
      );
    });
    afterAll(async () => {
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });
    const withAppeal = (body: (db: PoolClient) => Promise<void>) =>
      inRollback(pool, body);

    it.each(['CONFIRMED', 'REMANDED'])(
      'allows the one decision FILED -> %s',
      (outcome) => withAppeal((db) => expectAllowed(db, decide(outcome))),
    );

    it('allows the one decision FILED -> CORRECTED with its correction version', () =>
      withAppeal((db) => expectAllowed(db, decide('CORRECTED', VERSION_2))));

    it('allows a row-identical update (no change)', () =>
      withAppeal((db) =>
        expectAllowed(
          db,
          `UPDATE public.grade_appeals SET grounds = grounds WHERE id = '${APPEAL}'`,
        ),
      ));

    it('refuses a second decision on a decided appeal', () =>
      withAppeal(async (db) => {
        await expectGuard(
          db,
          `UPDATE public.grade_appeals SET status = 'REMANDED' WHERE id = '${DECIDED}'`,
          APPEALS,
          'decision_already_recorded',
        );
        await expectGuard(
          db,
          `UPDATE public.grade_appeals SET decision_reason = 'Rewritten' WHERE id = '${DECIDED}'`,
          APPEALS,
          'decision_already_recorded',
        );
        await expectGuard(
          db,
          `UPDATE public.grade_appeals SET status = 'FILED', reviewer_id = NULL,
           reviewer_conflict_declared = NULL, decision_reason = NULL,
           next_review_notice = NULL, decided_at = NULL WHERE id = '${DECIDED}'`,
          APPEALS,
          'decision_already_recorded',
        );
      }));

    it.each([
      ['grounds', `grounds = 'Different grounds'`],
      ['appellant', `appellant_id = '${REVIEWER}'`],
      ['evidence', `evidence_refs = '{evidence-2}'`],
      ['published version', `published_version_id = '${VERSION_3}'`],
      ['deadline', `deadline_at = deadline_at + interval '1 day'`],
      ['filed time', `filed_at = filed_at - interval '1 day'`],
    ])('refuses a change to the filing (%s)', (_label, set) =>
      withAppeal((db) =>
        expectGuard(
          db,
          `UPDATE public.grade_appeals SET ${set} WHERE id = '${APPEAL}'`,
          APPEALS,
          'filing_immutable',
        ),
      ),
    );

    it('refuses a decision without a notice of the next review path', () =>
      withAppeal((db) =>
        expectGuard(
          db,
          `UPDATE public.grade_appeals SET status = 'CONFIRMED', reviewer_id = '${REVIEWER}',
           decision_reason = 'Checked', decided_at = now() WHERE id = '${APPEAL}'`,
          APPEALS,
          'decision_incomplete',
        ),
      ));

    it('refuses DELETE and TRUNCATE', () =>
      withAppeal(async (db) => {
        await expectGuard(
          db,
          `DELETE FROM public.grade_appeals WHERE id = '${APPEAL}'`,
          APPEALS,
          'delete_refused',
        );
        await expectGuard(
          db,
          'TRUNCATE public.grade_appeals',
          APPEALS,
          'truncate_refused',
        );
      }));
  },
);

describeGuardedHistory(
  'gate 73 part 5: grade_publications guarded history (feature 01 FR-010, FR-011)',
  () => {
    let pool: Pool;
    const removeRows = `DELETE FROM public.grade_publications WHERE id IN ('${PUB_1}', '${PUB_2}', '${PUB_3}');`;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeRows +
          publicationRow(PUB_1, VERSION_1) +
          publicationRow(PUB_2, VERSION_2) +
          publicationRow(PUB_3, VERSION_3),
      );
    });
    afterAll(async () => {
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });
    const withPublications = (body: (db: PoolClient) => Promise<void>) =>
      inRollback(pool, body);

    it('allows the one-time supersession of the earlier publication by a correction', () =>
      withPublications((db) =>
        expectAllowed(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = '${PUB_2}'
          WHERE id = '${PUB_1}' AND superseded_by_publication_id IS NULL AND withdrawn_at IS NULL`,
        ),
      ));

    it('allows publish() to supersede every earlier current publication in one statement', () =>
      withPublications((db) => expectAllowed(db, supersede(PUB_3), 2)));

    it('allows the one-time withdrawal of the current publication', () =>
      withPublications((db) => expectAllowed(db, withdraw(PUB_1))));

    it('refuses a second supersession and a self-supersession', () =>
      withPublications(async (db) => {
        await expectAllowed(db, supersede(PUB_2), 2);
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = '${PUB_3}' WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'supersession_once',
        );
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = NULL WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'supersession_once',
        );
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = '${PUB_2}' WHERE id = '${PUB_2}'`,
          PUBLICATIONS,
          'supersession_once',
        );
      }));

    it('refuses a second withdrawal, a rewritten reason and an incomplete withdrawal', () =>
      withPublications(async (db) => {
        await expectAllowed(db, withdraw(PUB_1));
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET withdrawn_reason = 'Rewritten' WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'withdrawal_once',
        );
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET withdrawn_at = now(), withdrawn_by = '${REVIEWER}',
           withdrawn_reason = 'Missing notice' WHERE id = '${PUB_2}'`,
          PUBLICATIONS,
          'withdrawal_once',
        );
      }));

    it('refuses withdrawing a superseded publication', () =>
      withPublications(async (db) => {
        await expectAllowed(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = '${PUB_2}' WHERE id = '${PUB_1}'`,
        );
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET withdrawn_at = now(), withdrawn_by = '${REVIEWER}',
           withdrawn_reason = 'Late', withdrawal_notice = 'Notice' WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'withdrawal_once',
        );
      }));

    it('NOT_PROVEN: FR-011 whether a withdrawn publication is later marked superseded by a reissue (refused: strictest reading the code meets)', () =>
      withPublications(async (db) => {
        await expectAllowed(db, withdraw(PUB_1));
        await expectGuard(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = '${PUB_2}' WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'supersession_once',
        );
      }));

    it('refuses supersession and withdrawal in one statement', () =>
      withPublications((db) =>
        expectGuard(
          db,
          `UPDATE public.grade_publications SET superseded_by_publication_id = '${PUB_2}',
           withdrawn_at = now(), withdrawn_by = '${REVIEWER}', withdrawn_reason = 'Both',
           withdrawal_notice = 'Notice' WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'one_transition_per_update',
        ),
      ));

    it.each([
      ['grade version', `grade_version_id = '${VERSION_3}'`],
      ['publisher', `published_by = '${LEARNER}'`],
      ['published time', `published_at = published_at - interval '1 day'`],
      ['learner', `learner_id = '${REVIEWER}'`],
    ])('refuses a change to the publication fact (%s)', (_label, set) =>
      withPublications((db) =>
        expectGuard(
          db,
          `UPDATE public.grade_publications SET ${set} WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'publication_immutable',
        ),
      ),
    );

    it('refuses DELETE and TRUNCATE', () =>
      withPublications(async (db) => {
        await expectGuard(
          db,
          `DELETE FROM public.grade_publications WHERE id = '${PUB_1}'`,
          PUBLICATIONS,
          'delete_refused',
        );
        // grade_current_projections references it, so both are named.
        await expectGuard(
          db,
          'TRUNCATE public.grade_publications, public.grade_current_projections',
          PUBLICATIONS,
          'truncate_refused',
        );
      }));
  },
);
