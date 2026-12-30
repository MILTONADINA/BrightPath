/**
 * Gate [73] part 5, INV-TENANCY-030 / feature 01 FR-010, FR-011, FR-012:
 * grade_appeals and grade_publications keep their facts at the database and
 * admit only their declared transitions. Runs against the runner-owned
 * PostgreSQL database carrying the whole migration chain; each allowed case is
 * the exact statement the backend issues (grade-appeal.service.ts decide,
 * grade-publication.service.ts publish/withdraw). The last block drives the
 * production GradeAppealService and GradePublicationService through the real
 * PrismaService against the same guarded tables (gate [73] verifier part 4).
 */
import type { Pool, PoolClient } from 'pg';
import {
  describeGuardedHistory,
  expectAllowed,
  expectGuard,
  fixtureId,
  guardedHistoryDatabaseUrl,
  inRollback,
  openPool,
  registerAdmissionCase,
  commitAsReplica,
} from '../common/guarded-history-postgres.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { GradeAppealService } from './grade-appeal.service';
import { GradePublicationService } from './grade-publication.service';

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

/* ------------------------------------------------------------------------- */
/* Production services against the guarded tables (verifier part 4).          */
/* ------------------------------------------------------------------------- */

const PT = fixtureId(7311, 1);
const PO = fixtureId(7311, 2);
const P_ASSESSMENT = fixtureId(7311, 3);
const P_POLICY = fixtureId(7311, 4);
const PREPARER = fixtureId(7311, 5);
const PUBLISHER = fixtureId(7311, 6);
const P_APPELLANT = fixtureId(7311, 7);
const P_REVIEWER = fixtureId(7311, 8);
/** One learner per scenario, so no scenario sees another's grade chain. */
const LEARNERS = {
  publish: fixtureId(7311, 11),
  withdraw: fixtureId(7311, 12),
  withdrawSealed: fixtureId(7311, 13),
  appeal: fixtureId(7311, 14),
  appealSealed: fixtureId(7311, 15),
} as const;
type Scenario = keyof typeof LEARNERS;
const SCENARIO_INDEX: Record<Scenario, number> = {
  publish: 1,
  withdraw: 2,
  withdrawSealed: 3,
  appeal: 4,
  appealSealed: 5,
};
/** Version n of a scenario's chain, its publication and its appeal. */
const versionId = (s: Scenario, n: number) =>
  fixtureId(7312, SCENARIO_INDEX[s] * 10 + n);
const publicationId = (s: Scenario) => fixtureId(7313, SCENARIO_INDEX[s]);
const appealId = (s: Scenario) => fixtureId(7314, SCENARIO_INDEX[s]);
const intentId = (n: number) => fixtureId(7315, n);

function productionActor(
  actorId: string,
  operation: AcademicActor['operation'],
): AcademicActor {
  return {
    actorId,
    tenantId: PT,
    organizationId: PO,
    roles: ['fixture-role'],
    operation,
  };
}

/** One grade_versions row of a scenario's chain (FKs are live at 'origin'). */
function chainVersion(
  s: Scenario,
  n: number,
  state: string,
  actedBy: string,
  extra: { source?: string; reason?: string; correctionOf?: string } = {},
): string {
  return `INSERT INTO public.grade_versions
    (id, tenant_id, organization_id, assessment_id, learner_id, version, state, source, value, max_value,
     base_version, supersedes_version_id, policy_version_id, correction_of_version_id, reason, acted_by, intent_id)
    VALUES ('${versionId(s, n)}', '${PT}', '${PO}', '${P_ASSESSMENT}', '${LEARNERS[s]}', ${n}, '${state}',
     '${extra.source ?? 'PORTAL'}', 70, 100, ${n === 1 ? 'NULL' : n - 1},
     ${n === 1 ? 'NULL' : `'${versionId(s, n - 1)}'`}, '${P_POLICY}',
     ${extra.correctionOf ? `'${extra.correctionOf}'` : 'NULL'}, ${extra.reason ? `'${extra.reason}'` : 'NULL'},
     '${actedBy}', '${versionId(s, n)}');`;
}

/** DRAFT (preparer) -> APPROVED -> PUBLISHED, with the current publication. */
function publishedChain(
  s: Scenario,
  withdrawalNotice: string | null = null,
): string {
  return (
    chainVersion(s, 1, 'DRAFT', PREPARER) +
    chainVersion(s, 2, 'APPROVED', P_REVIEWER) +
    chainVersion(s, 3, 'PUBLISHED', PUBLISHER) +
    `INSERT INTO public.grade_publications
      (id, tenant_id, organization_id, grade_version_id, assessment_id, learner_id, audience, published_by, withdrawal_notice)
      VALUES ('${publicationId(s)}', '${PT}', '${PO}', '${versionId(s, 3)}', '${P_ASSESSMENT}', '${LEARNERS[s]}',
       'AUTHORIZED_STAFF', '${PUBLISHER}', ${withdrawalNotice ? `'${withdrawalNotice}'` : 'NULL'});`
  );
}

function filedAppeal(s: Scenario, notice: string | null = null): string {
  return `INSERT INTO public.grade_appeals
    (id, tenant_id, organization_id, published_version_id, assessment_id, learner_id, appellant_id, grounds,
     evidence_refs, policy_version_id, deadline_at, status, next_review_notice)
    VALUES ('${appealId(s)}', '${PT}', '${PO}', '${versionId(s, 3)}', '${P_ASSESSMENT}', '${LEARNERS[s]}',
     '${P_APPELLANT}', 'Marks were added wrongly', '{evidence-1}', '${P_POLICY}', now() + interval '7 days',
     'FILED', ${notice ? `'${notice}'` : 'NULL'});`;
}

const user = (id: string, name: string) =>
  `INSERT INTO public.users (id, email, first_name, last_name)
     VALUES ('${id}', 'gate73.${name}@example.org', 'Gate73', '${name}');`;

const productionFixtures =
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
     VALUES ('${PT}', 'Grade service proof', 'standalone', 'gate73-grade-service-proof', 'KE');
   INSERT INTO public.organizations (id, tenant_id, name, type)
     VALUES ('${PO}', '${PT}', 'Grade service school', 'school');` +
  user(PREPARER, 'preparer') +
  user(PUBLISHER, 'publisher') +
  user(P_APPELLANT, 'appellant') +
  user(P_REVIEWER, 'reviewer') +
  Object.values(LEARNERS)
    .map(
      (id, k) => `INSERT INTO public.students
        (id, tenant_id, organization_id, admission_number, first_name, last_name, enrollment_date)
        VALUES ('${id}', '${PT}', '${PO}', 'G73-${k}', 'Learner', '${k}', '2026-01-10');`,
    )
    .join('') +
  `INSERT INTO public.assessments (id, tenant_id, organization_id, name, type, max_marks_exact)
     VALUES ('${P_ASSESSMENT}', '${PT}', '${PO}', 'Term 1 paper', 'exam', 100);
   INSERT INTO public.academic_publication_policies
     (id, tenant_id, organization_id, version, moderation_required, appeal_enabled, appeal_window_days,
      appeal_evidence_minimum, signed_at, signed_by, drafted_by)
     VALUES ('${P_POLICY}', '${PT}', '${PO}', 1, false, true, 30, 1, now(), '${P_REVIEWER}', '${PREPARER}');` +
  // publish(): an earlier current publication and a correction awaiting publication.
  publishedChain('publish') +
  chainVersion('publish', 4, 'APPROVED', P_REVIEWER, {
    source: 'CORRECTION',
    reason: 'Marks were added wrongly',
    correctionOf: versionId('publish', 3),
  }) +
  publishedChain('withdraw') +
  // A withdrawal notice was already written on the current publication: sealed.
  publishedChain('withdrawSealed', 'A notice written earlier') +
  publishedChain('appeal') +
  filedAppeal('appeal') +
  publishedChain('appealSealed') +
  // A next-review notice was already written on the filed appeal: sealed.
  filedAppeal('appealSealed', 'A notice written earlier');

const removeProductionRows = `
  DELETE FROM public.audit_logs WHERE tenant_id = '${PT}';
  DELETE FROM public.academic_publication_intents WHERE tenant_id = '${PT}';
  DELETE FROM public.grade_current_projections WHERE tenant_id = '${PT}';
  DELETE FROM public.grade_appeals WHERE tenant_id = '${PT}';
  DELETE FROM public.grade_publications WHERE tenant_id = '${PT}';
  DELETE FROM public.grade_versions WHERE tenant_id = '${PT}';
  DELETE FROM public.academic_publication_policies WHERE tenant_id = '${PT}';
  DELETE FROM public.assessments WHERE tenant_id = '${PT}';
  DELETE FROM public.students WHERE tenant_id = '${PT}';
  DELETE FROM public.organizations WHERE tenant_id = '${PT}';
  DELETE FROM public.tenants WHERE id = '${PT}';
  DELETE FROM public.users WHERE id IN ('${PREPARER}', '${PUBLISHER}', '${P_APPELLANT}', '${P_REVIEWER}');`;

/** The declared error a service surfaced: its code and HTTP status, never a 500. */
async function declaredError(
  run: Promise<unknown>,
): Promise<{ code: string; status: number }> {
  const error: unknown = await run.then(
    () => new Error('the service accepted the change'),
    (e: unknown) => e,
  );
  if (!(error instanceof DomainException)) throw error;
  return { code: error.code, status: error.getStatus() };
}

describeGuardedHistory(
  'gate 73 verifier part 4: GradeAppealService and GradePublicationService against the guarded tables (feature 01 FR-010, FR-011, FR-012)',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    let appeals: GradeAppealService;
    let publications: GradePublicationService;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(pool, removeProductionRows + productionFixtures);
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
      appeals = new GradeAppealService(prisma);
      publications = new GradePublicationService(prisma);
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeProductionRows);
      await pool.end();
    });
    const publicationRowOf = (s: Scenario) =>
      prisma.grade_publications.findFirstOrThrow({
        where: { id: publicationId(s), tenant_id: PT, organization_id: PO },
      });
    const appealRowOf = (s: Scenario) =>
      prisma.grade_appeals.findFirstOrThrow({
        where: { id: appealId(s), tenant_id: PT, organization_id: PO },
      });
    const versionsOf = (s: Scenario) =>
      prisma.grade_versions.count({
        where: { tenant_id: PT, organization_id: PO, learner_id: LEARNERS[s] },
      });

    it('publish() of a correction succeeds with the guards installed and supersedes the earlier publication once', async () => {
      const view = await publications.publish(
        productionActor(PUBLISHER, OPS.GRADE_PUBLISH),
        versionId('publish', 4),
        { intent_id: intentId(1), audience: 'AUTHORIZED_STAFF' },
      );
      expect(view).toMatchObject({ state: 'PUBLISHED', version: 5 });
      const current = await prisma.grade_publications.findFirstOrThrow({
        where: {
          tenant_id: PT,
          organization_id: PO,
          grade_version_id: view.id,
        },
        select: { id: true, superseded_by_publication_id: true },
      });
      const earlier = await publicationRowOf('publish');
      expect(earlier.superseded_by_publication_id).toBe(current.id);
      expect(current.superseded_by_publication_id).toBeNull();
      expect(earlier.withdrawn_at).toBeNull();
    });

    it('withdraw() succeeds with the guards installed: the current publication records one complete withdrawal', async () => {
      const view = await publications.withdraw(
        productionActor(P_REVIEWER, OPS.GRADE_WITHDRAW),
        versionId('withdraw', 3),
        {
          intent_id: intentId(2),
          reason: 'Entered against the wrong learner',
          notice: 'Notice sent to the learner',
        },
      );
      expect(view).toMatchObject({ state: 'WITHDRAWN', version: 4 });
      const row = await publicationRowOf('withdraw');
      expect(row.withdrawn_at).toBeInstanceOf(Date);
      expect(row).toMatchObject({
        withdrawn_by: P_REVIEWER,
        withdrawn_reason: 'Entered against the wrong learner',
        withdrawal_notice: 'Notice sent to the learner',
        superseded_by_publication_id: null,
      });
    });

    it('withdraw() over a sealed withdrawal notice is refused by the database and surfaces GRADE.VERSION.INVALID_TRANSITION (409), changing nothing', async () => {
      await expect(
        declaredError(
          publications.withdraw(
            productionActor(P_REVIEWER, OPS.GRADE_WITHDRAW),
            versionId('withdrawSealed', 3),
            {
              intent_id: intentId(3),
              reason: 'Entered against the wrong learner',
              notice: 'A different notice',
            },
          ),
        ),
      ).resolves.toEqual({
        code: ErrorCode.GRADE_INVALID_TRANSITION,
        status: 409,
      });
      const row = await publicationRowOf('withdrawSealed');
      expect(row).toMatchObject({
        withdrawn_at: null,
        withdrawn_by: null,
        withdrawn_reason: null,
        withdrawal_notice: 'A notice written earlier',
      });
      // The refusal rolled the whole transaction back: no WITHDRAWN version, no intent.
      expect(await versionsOf('withdrawSealed')).toBe(3);
      expect(
        await prisma.academic_publication_intents.count({
          where: { tenant_id: PT, intent_id: intentId(3) },
        }),
      ).toBe(0);
    });

    it('resolve() succeeds with the guards installed: the one decision FILED -> CONFIRMED', async () => {
      const view = await appeals.resolve(
        productionActor(P_REVIEWER, OPS.GRADE_APPEAL_RESOLVE),
        appealId('appeal'),
        {
          intent_id: intentId(4),
          outcome: 'CONFIRM',
          reason: 'Marks were checked',
          next_review_notice: 'Next: board review',
          conflict_declared: false,
        },
      );
      expect(view).toMatchObject({
        status: 'CONFIRMED',
        reviewer_id: P_REVIEWER,
        decision_reason: 'Marks were checked',
        next_review_notice: 'Next: board review',
      });
    });

    it('resolve() over a sealed decision column is refused by the database and surfaces GRADE.REVIEW.DUPLICATE (409), changing nothing', async () => {
      await expect(
        declaredError(
          appeals.resolve(
            productionActor(P_REVIEWER, OPS.GRADE_APPEAL_RESOLVE),
            appealId('appealSealed'),
            {
              intent_id: intentId(5),
              outcome: 'REMAND',
              reason: 'Marks were checked',
              next_review_notice: 'A rewritten notice',
              conflict_declared: false,
            },
          ),
        ),
      ).resolves.toEqual({
        code: ErrorCode.GRADE_DECISION_DUPLICATE,
        status: 409,
      });
      const row = await appealRowOf('appealSealed');
      expect(row).toMatchObject({
        status: 'FILED',
        reviewer_id: null,
        decided_at: null,
        next_review_notice: 'A notice written earlier',
      });
    });
  },
);
