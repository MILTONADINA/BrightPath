import {
  FakeAcademicDb,
  LEARNER_A,
  PUBLISHER,
  REVIEWER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradePublicationService } from './grade-publication.service';

/** US-01.9: a rejected grade can never be published. */
describe('US-01.9 publish one approved grade version to its exact audience', () => {
  it('refuses a rejected version', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const { GradeReviewService } = await import('./grade-review.service');
    const rejected = await new GradeReviewService(db.asPrisma()).decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      ids[LEARNER_A],
      {
        intent_id: uuid(),
        decision: 'REJECT',
        reason: 'no',
        conflict_declared: false,
      },
    );
    await expect(
      new GradePublicationService(db.asPrisma()).publish(
        actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
        rejected.id,
        {
          intent_id: uuid(),
          audience: 'AUTHORIZED_STAFF',
        },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.PUBLICATION.NOT_APPROVED' });
    expect(db.rows('grade_publications')).toHaveLength(0);
    jest.restoreAllMocks();
  });
});
