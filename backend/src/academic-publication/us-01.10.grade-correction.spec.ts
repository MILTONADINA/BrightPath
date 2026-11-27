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
import { GradeCorrectionService } from './grade-correction.service';

/** US-01.10: a correction cannot target a draft or rewrite the prior value. */
describe('US-01.10 correct a published grade by appending a reasoned version', () => {
  it('refuses to correct a version that is not published', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'APPROVED');
    await expect(
      new GradeCorrectionService(db.asPrisma()).correct(
        actorFor(REVIEWER, OPS.GRADE_CORRECT),
        ids[LEARNER_A],
        {
          intent_id: uuid(),
          value: '1',
          reason: 'x',
        },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });
    jest.restoreAllMocks();
  });
});
