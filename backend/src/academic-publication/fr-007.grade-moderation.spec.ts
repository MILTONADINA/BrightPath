import {
  FakeAcademicDb,
  LEARNER_A,
  REVIEWER,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeReviewService } from './grade-review.service';

/** FR-007 (BP-GRADE-MODERATE-001): configured moderation, never implicit approval. */
describe('FR-007 grade moderation', () => {
  let db: FakeAcademicDb;
  let service: GradeReviewService;
  const moderator = actorFor(REVIEWER, OPS.GRADE_MODERATE);
  const moderate = (versionId: string, over: Record<string, unknown> = {}) =>
    service.moderate(moderator, versionId, {
      intent_id: uuid(),
      outcome: 'CONFIRMED',
      conflict_declared: false,
      ...over,
    } as never);

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db, { moderation_required: true });
    allowAssignment();
    service = new GradeReviewService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('is disabled when the policy has no moderation stage', async () => {
    db.rows('academic_publication_policies')[0].moderation_required = false;
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(moderate(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.STAGE.DISABLED',
    });
  });

  it('records a MODERATED version with reviewer provenance and publishes nothing', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const view = await moderate(ids[LEARNER_A]);
    expect(view.state).toBe('MODERATED');
    expect(db.rows('grade_reviews')[0]).toMatchObject({
      kind: 'MODERATION',
      reviewer_id: REVIEWER,
    });
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('returns a revision request to the author without publishing', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const view = await moderate(ids[LEARNER_A], {
      outcome: 'REVISION_REQUESTED',
      note: 'recheck',
    });
    expect(view.state).toBe('RETURNED');
  });

  it('refuses a conflicted reviewer and the preparer', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(
      moderate(ids[LEARNER_A], { conflict_declared: true }),
    ).rejects.toMatchObject({
      code: 'GRADE.REVIEW.CONFLICT',
    });
    await expect(
      service.moderate(actorFor(TEACHER, OPS.GRADE_MODERATE), ids[LEARNER_A], {
        intent_id: uuid(),
        outcome: 'CONFIRMED',
        conflict_declared: false,
      }),
    ).rejects.toMatchObject({ code: 'GRADE.REVIEW.CONFLICT' });
  });

  it('refuses a second decision on the same version', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await moderate(ids[LEARNER_A]);
    await expect(moderate(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.REVIEW.DUPLICATE',
    });
  });
});
