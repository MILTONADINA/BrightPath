import {
  FakeAcademicDb,
  LEARNER_B,
  PUBLISHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeReviewService } from './grade-review.service';

/** US-01.7: approval cannot skip a configured moderation stage. */
describe('US-01.7 record a configured moderation outcome', () => {
  it('denies approval of a SUBMITTED version when moderation is configured', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db, { moderation_required: true });
    allowAssignment();
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(
      new GradeReviewService(db.asPrisma()).decide(
        actorFor(PUBLISHER, OPS.GRADE_DECIDE),
        ids[LEARNER_B],
        {
          intent_id: uuid(),
          decision: 'APPROVE',
          reason: 'ok',
          conflict_declared: false,
        },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });
    jest.restoreAllMocks();
  });
});
