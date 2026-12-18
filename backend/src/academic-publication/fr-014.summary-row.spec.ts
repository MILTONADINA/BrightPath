import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  REVIEWER,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeCorrectionService } from './grade-correction.service';
import { GradeDraftService } from './grade-draft.service';
import { GradePublicationService } from './grade-publication.service';
import { GradeReviewService } from './grade-review.service';
import { GRADE_PUBLICATION_AUDIENCES } from './grade-version-states';

/**
 * Feature 01 FR-014 (LB-07-ACADEMIC), a summary row over FR-008, FR-009,
 * FR-010, FR-011 and FR-004. Sentence by sentence, through the real grade
 * services on the in-memory academic database:
 *   1. the submitter cannot approve their own grade (BP-GRADE-APPROVE-001);
 *   2. publication is one explicit act to the school's authorized staff only
 *      (BP-GRADE-PUBLISH-001);
 *   3. a published grade is corrected or withdrawn only by appending a reasoned
 *      version, the published row untouched (BP-GRADE-CORRECT-001,
 *      BP-GRADE-WITHDRAW-001);
 *   4. no scale, weight, rounding rule, pass mark or quorum is invented: the
 *      server-bound maximum and signed policy are used, a changed scale
 *      conflicts instead of rounding, a blank is never zero, no policy means no
 *      draft, and the grade code carries no weight, rounding, pass-mark or
 *      quorum constant (BP-GRADE-DRAFT-001; quorum also BP-GRADE-APPROVE-001).
 */
const _req =
  'BP-GRADE-APPROVE-001 BP-GRADE-PUBLISH-001 BP-GRADE-CORRECT-001 BP-GRADE-WITHDRAW-001 BP-GRADE-DRAFT-001';
// Sentence 2 also says no learner or guardian sees a grade through BrightPath
// in the first profile. The legacy grades module still declares STUDENT and
// PARENT on grade reads; their refusal under FIRST_SCHOOL_PORTAL_V1 (release
// admission) is not exercised here, so the row is not credited.
const NOT_PROVEN =
  'NOT_PROVEN (learner and guardian refusal of the legacy grade reads that admit STUDENT and PARENT, e.g. GET /api/v1/grades/student/:studentId in backend/src/grades/grades-read.controller.ts and /card in backend/src/grades/grades-student-report.controller.ts, is not proven under FIRST_SCHOOL_PORTAL_V1)';

describe('feature 01 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the inner title and fr-014.row-proof-20261204.spec.ts) academic product-safety summary', () => {
  let db: FakeAcademicDb;
  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
  });
  afterEach(() => jest.restoreAllMocks());

  it(`${_req} FR-014 ${NOT_PROVEN}: no self-approval, explicit staff-only publication, append-only reasoned correction and withdrawal, and no invented scale, weight, rounding, pass mark or quorum`, async () => {
    const prisma = db.asPrisma();
    const review = new GradeReviewService(prisma);
    const publication = new GradePublicationService(prisma);
    const decide = (who: string, versionId: string) =>
      review.decide(actorFor(who, OPS.GRADE_DECIDE), versionId, {
        intent_id: uuid(),
        decision: 'APPROVE',
        reason: 'ok',
        conflict_declared: false,
      } as never);

    // 1. The submitter (TEACHER prepared and submitted) cannot approve it.
    const submitted = await driveLifecycle(db, 'SUBMITTED');
    await expect(decide(TEACHER, submitted[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.APPROVAL.SELF_FORBIDDEN',
    });
    expect(db.rows('grade_reviews')).toHaveLength(0);
    const approved = await decide(REVIEWER, submitted[LEARNER_A]);
    expect(approved.state).toBe('APPROVED');

    // 2. Publication: authorized staff is the only audience; the preparer
    // cannot publish; one explicit act publishes exactly one learner's grade.
    expect(GRADE_PUBLICATION_AUDIENCES).toEqual(['AUTHORIZED_STAFF']);
    await expect(
      publication.publish(actorFor(TEACHER, OPS.GRADE_PUBLISH), approved.id, {
        intent_id: uuid(),
        audience: 'AUTHORIZED_STAFF',
      }),
    ).rejects.toMatchObject({ code: 'GRADE.APPROVAL.SELF_FORBIDDEN' });
    expect(db.rows('grade_publications')).toHaveLength(0);
    const pub = await publication.publish(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
      approved.id,
      { intent_id: uuid(), audience: 'AUTHORIZED_STAFF' },
    );
    expect(db.rows('grade_publications')).toHaveLength(1);
    expect(db.rows('grade_publications')[0]).toMatchObject({
      learner_id: LEARNER_A,
    });

    // 3. Correction appends a reasoned linked version; the published row and
    // the current projection stay untouched until a new approval.
    const published = {
      ...db.rows('grade_versions').find((r) => r.id === pub.id),
    };
    const correction = await new GradeCorrectionService(prisma).correct(
      actorFor(TEACHER, OPS.GRADE_CORRECT),
      pub.id,
      { intent_id: uuid(), value: '45', reason: 'marking error' },
    );
    expect(correction).toMatchObject({
      state: 'SUBMITTED',
      source: 'CORRECTION',
      correction_of_version_id: pub.id,
      reason: 'marking error',
    });
    expect(db.rows('grade_versions').find((r) => r.id === pub.id)).toEqual(
      published,
    );
    // Withdrawal appends one WITHDRAWN current state with its reason and keeps
    // the published history (learner B, published by the lifecycle).
    const db2 = new FakeAcademicDb();
    seedSchool(db2);
    const ids = await driveLifecycle(db2, 'PUBLISHED');
    const withdrawn = await new GradePublicationService(
      db2.asPrisma(),
    ).withdraw(actorFor(PUBLISHER, OPS.GRADE_WITHDRAW), ids[LEARNER_B], {
      intent_id: uuid(),
      reason: 'invalid paper',
      notice: 'Grade withdrawn pending re-sit',
    });
    expect(withdrawn.state).toBe('WITHDRAWN');
    expect(
      db2.rows('grade_versions').some((r) => r.id === ids[LEARNER_B]),
    ).toBe(true);

    // 4. Nothing is invented. The draft binds the server maximum and the
    // signed policy; a changed scale conflicts instead of rounding; a blank is
    // NOT_ENTERED, never zero; without a signed policy no draft is saved.
    const db3 = new FakeAcademicDb();
    seedSchool(db3);
    const drafts = new GradeDraftService(db3.asPrisma());
    const save = (over: Record<string, unknown>) =>
      drafts.saveDraft(
        actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE),
        ASSESSMENT,
        LEARNER_A,
        {
          intent_id: uuid(),
          base_version: null,
          value: '40',
          drafted_max_value: '100',
          ...over,
        } as never,
      );
    await expect(save({ drafted_max_value: '50' })).rejects.toMatchObject({
      code: 'GRADE.SCALE.CHANGED',
    });
    const blank = await save({ value: null });
    expect([blank.value, blank.value_status, blank.max_value]).toEqual([
      null,
      'NOT_ENTERED',
      '100',
    ]);
    expect(db3.rows('grade_versions')[0].policy_version_id).toBe(
      db3.rows('academic_publication_policies')[0].id,
    );
    const db4 = new FakeAcademicDb();
    seedSchool(db4);
    db4.tables.academic_publication_policies = [];
    await expect(
      new GradeDraftService(db4.asPrisma()).saveDraft(
        actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE),
        ASSESSMENT,
        LEARNER_A,
        {
          intent_id: uuid(),
          base_version: null,
          value: '40',
          drafted_max_value: '100',
        } as never,
      ),
    ).rejects.toMatchObject({ code: expect.stringMatching(/POLICY/) });
    expect(db4.rows('grade_versions')).toHaveLength(0);

    const sources = readdirSync(__dirname).filter(
      (f) =>
        f.endsWith('.ts') &&
        !f.endsWith('.spec.ts') &&
        !f.includes('spec-helper'),
    );
    expect(sources.length).toBeGreaterThan(20);
    const invented = sources.filter((f) =>
      /\b(pass_?mark|passMark|weight\w*|quorum|Math\.round|toFixed)\b/i.test(
        readFileSync(join(__dirname, f), 'utf8'),
      ),
    );
    expect(invented).toEqual([]);
  });
});
