import {
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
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

  it('BP-GRADE-MODERATE-001 FR-007: is disabled when the policy has no moderation stage', async () => {
    db.rows('academic_publication_policies')[0].moderation_required = false;
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(moderate(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.STAGE.DISABLED',
    });
  });

  it('BP-GRADE-MODERATE-001 FR-007: records a MODERATED version with reviewer provenance and publishes nothing', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const view = await moderate(ids[LEARNER_A]);
    expect(view.state).toBe('MODERATED');
    expect(db.rows('grade_reviews')[0]).toMatchObject({
      kind: 'MODERATION',
      reviewer_id: REVIEWER,
    });
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('BP-GRADE-MODERATE-001 FR-007: returns a revision request to the author without publishing', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const view = await moderate(ids[LEARNER_A], {
      outcome: 'REVISION_REQUESTED',
      note: 'recheck',
    });
    expect(view.state).toBe('RETURNED');
  });

  it('BP-GRADE-MODERATE-001 FR-007: refuses a conflicted reviewer and the preparer', async () => {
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

  it('BP-GRADE-MODERATE-001 FR-007: refuses a second decision on the same version', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await moderate(ids[LEARNER_A]);
    await expect(moderate(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.REVIEW.DUPLICATE',
    });
  });
  it('BP-GRADE-MODERATE-001 FR-007: a revision request keeps author and reviewer provenance in the chain and publishes nothing', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await moderate(ids[LEARNER_A], {
      outcome: 'REVISION_REQUESTED',
      note: 'recheck q3',
    });
    const chain = db
      .rows('grade_versions')
      .filter((r) => r.learner_id === LEARNER_A);
    expect(chain.map((r) => [r.state, r.acted_by])).toEqual([
      ['DRAFT', TEACHER],
      ['SUBMITTED', TEACHER],
      ['RETURNED', REVIEWER],
    ]);
    expect(db.rows('grade_reviews')[0]).toMatchObject({
      reviewer_id: REVIEWER,
      outcome: 'REVISION_REQUESTED',
      note: 'recheck q3',
    });
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('BP-GRADE-MODERATE-001 FR-007: refuses a stale version once a newer version exists and records no decision', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const rows = db.rows('grade_versions');
    const submitted = rows.find((r) => r.id === ids[LEARNER_A])!;
    rows.push({ ...submitted, id: uuid(), version: 3, state: 'RETURNED' });
    const count = rows.length;
    await expect(moderate(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
    expect(db.rows('grade_versions')).toHaveLength(count);
    expect(db.rows('grade_reviews')).toHaveLength(0);
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('BP-GRADE-MODERATE-001 FR-007: a partial cohort moderation leaves the rest SUBMITTED and publishes nothing', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await moderate(ids[LEARNER_A]);
    const latest = (learner: string) =>
      db
        .rows('grade_versions')
        .filter((r) => r.learner_id === learner)
        .at(-1)?.state;
    expect(latest(LEARNER_A)).toBe('MODERATED');
    expect(latest(LEARNER_B)).toBe('SUBMITTED');
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('BP-GRADE-MODERATE-001 FR-007: moderation is never implicit approval: approving an unmoderated version is refused', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const approver = actorFor(REVIEWER, OPS.GRADE_DECIDE);
    await expect(
      service.decide(approver, ids[LEARNER_A], {
        intent_id: uuid(),
        decision: 'APPROVE',
        reason: 'ok',
        conflict_declared: false,
      } as never),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });
    await moderate(ids[LEARNER_A]);
    expect(db.rows('grade_versions').some((r) => r.state === 'APPROVED')).toBe(
      false,
    );
  });

  it('BP-GRADE-MODERATE-001 FR-007: refuses a draft version and a version outside the reviewer school', async () => {
    const ids = await driveLifecycle(db, 'DRAFT');
    await expect(moderate(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
    const other = uuid();
    const policies = db.rows('academic_publication_policies');
    policies.push({ ...policies[0], id: uuid(), organization_id: other });
    await expect(
      service.moderate(
        { ...moderator, organizationId: other },
        ids[LEARNER_A],
        {
          intent_id: uuid(),
          outcome: 'CONFIRMED',
          conflict_declared: false,
        } as never,
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.NOT_FOUND' });
  });
});
