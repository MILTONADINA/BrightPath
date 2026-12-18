import {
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
import { GradeReviewService } from './grade-review.service';

/** FR-008 (BP-GRADE-APPROVE-001): separation of duties and one outcome. */
describe('FR-008 grade approval', () => {
  let db: FakeAcademicDb;
  let service: GradeReviewService;
  const decide = (
    who: string,
    versionId: string,
    over: Record<string, unknown> = {},
  ) =>
    service.decide(actorFor(who, OPS.GRADE_DECIDE), versionId, {
      intent_id: uuid(),
      decision: 'APPROVE',
      reason: 'ok',
      conflict_declared: false,
      ...over,
    } as never);

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradeReviewService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('denies self-approval by the preparer', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(decide(TEACHER, ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.APPROVAL.SELF_FORBIDDEN',
    });
  });

  it('lets an independent reviewer approve exactly once', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const approved = await decide(REVIEWER, ids[LEARNER_A]);
    expect(approved.state).toBe('APPROVED');
    await expect(decide(PUBLISHER, ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.REVIEW.DUPLICATE',
    });
    expect(db.rows('grade_reviews')).toHaveLength(1);
  });

  it('records a rejection as a REJECTED version with its reason', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const rejected = await decide(REVIEWER, ids[LEARNER_B], {
      decision: 'REJECT',
      reason: 'wrong scale',
    });
    expect(rejected).toMatchObject({
      state: 'REJECTED',
      reason: 'wrong scale',
    });
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('refuses a draft that was never submitted', async () => {
    const ids = await driveLifecycle(db, 'DRAFT');
    await expect(decide(REVIEWER, ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
  });

  it('BP-GRADE-APPROVE-001 FR-008 NOT_PROVEN (stale-moderation and revoked-authority clauses unproven; see the sibling replay title): a preparer holding another reviewing role is still refused self-approval and no decision is written', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const multiRole = Object.freeze({
      ...actorFor(TEACHER, OPS.GRADE_DECIDE),
      roles: Object.freeze(['teacher', 'principal', 'reviewer']),
    });
    await expect(
      service.decide(multiRole, ids[LEARNER_A], {
        intent_id: uuid(),
        decision: 'APPROVE',
        reason: 'ok',
        conflict_declared: false,
      } as never),
    ).rejects.toMatchObject({ code: 'GRADE.APPROVAL.SELF_FORBIDDEN' });
    expect(db.rows('grade_reviews')).toHaveLength(0);
    expect(
      db.rows('grade_versions').filter((v) => v.state === 'APPROVED'),
    ).toHaveLength(0);
  });

  it('BP-GRADE-APPROVE-001 FR-008 NOT_PROVEN (stale-moderation and revoked-authority clauses unproven; see the sibling replay title): omitting the configured moderation stage never auto-approves a submitted version', async () => {
    db.tables.academic_publication_policies[0].moderation_required = true;
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(decide(REVIEWER, ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
    expect(db.rows('grade_reviews')).toHaveLength(0);
    const moderated = await service.moderate(
      actorFor(REVIEWER, OPS.GRADE_MODERATE),
      ids[LEARNER_A],
      {
        intent_id: uuid(),
        outcome: 'CONFIRMED',
        conflict_declared: false,
      } as never,
    );
    expect(moderated.state).toBe('MODERATED');
    const approved = await decide(PUBLISHER, moderated.id);
    expect(approved.state).toBe('APPROVED');
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('BP-GRADE-APPROVE-001 FR-008: a replayed approval creates one outcome and a conflicting second decision is refused as a duplicate (stale-moderation and revoked-authority clauses NOT_PROVEN here)', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const intent = uuid();
    const first = await decide(REVIEWER, ids[LEARNER_A], {
      intent_id: intent,
    });
    const replay = await decide(REVIEWER, ids[LEARNER_A], {
      intent_id: intent,
    });
    expect(replay.id).toBe(first.id);
    expect(db.rows('grade_reviews')).toHaveLength(1);
    await expect(
      decide(PUBLISHER, ids[LEARNER_A], { decision: 'REJECT' }),
    ).rejects.toMatchObject({ code: 'GRADE.REVIEW.DUPLICATE' });
    expect(db.rows('grade_reviews')).toHaveLength(1);
  });
});
