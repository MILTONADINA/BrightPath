import {
  FakeAcademicDb,
  LEARNER_A,
  REVIEWER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeReviewService } from './grade-review.service';

/** US-01.8: a replayed decision collapses to one outcome. */
describe('US-01.8 approve or reject under separation of duties', () => {
  it('returns the original outcome for the same intent', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const service = new GradeReviewService(db.asPrisma());
    const dto = {
      intent_id: uuid(),
      decision: 'APPROVE' as const,
      reason: 'ok',
      conflict_declared: false,
    };
    const first = await service.decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      ids[LEARNER_A],
      dto,
    );
    const replay = await service.decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      ids[LEARNER_A],
      dto,
    );
    expect(replay.id).toBe(first.id);
    expect(db.rows('grade_reviews')).toHaveLength(1);
    jest.restoreAllMocks();
  });
});
