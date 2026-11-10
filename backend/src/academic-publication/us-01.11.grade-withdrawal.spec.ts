import {
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradePublicationService } from './grade-publication.service';

/** US-01.11: only a published grade can be withdrawn; the reason is recorded. */
describe('US-01.11 withdraw a published grade from the current projection', () => {
  it('refuses an unpublished grade and records reason and notice on a published one', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const service = new GradePublicationService(db.asPrisma());
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await service.withdraw(
      actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
      ids[LEARNER_B],
      {
        intent_id: uuid(),
        reason: 'duplicate entry',
        notice: 'Withdrawn',
      },
    );
    expect(
      db.rows('grade_publications').find((p) => p.learner_id === LEARNER_B),
    ).toMatchObject({
      withdrawn_reason: 'duplicate entry',
      withdrawal_notice: 'Withdrawn',
      withdrawn_by: PUBLISHER,
    });
    const drafts = new FakeAcademicDb();
    seedSchool(drafts);
    const draftIds = await driveLifecycle(drafts, 'DRAFT');
    await expect(
      new GradePublicationService(drafts.asPrisma()).withdraw(
        actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
        draftIds[LEARNER_A],
        {
          intent_id: uuid(),
          reason: 'x',
          notice: 'y',
        },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });
    jest.restoreAllMocks();
  });
});
