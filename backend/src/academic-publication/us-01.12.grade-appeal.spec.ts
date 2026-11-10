import {
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeAppealService } from './grade-appeal.service';

/** US-01.12: a remand records reason and next-path notice; the grade is untouched. */
describe('US-01.12 file and resolve a grade appeal through an independent path', () => {
  it('remands with a notice of the next review path', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db, {
      appeal_enabled: true,
      appeal_window_days: 7,
      appeal_evidence_minimum: 0,
    });
    allowAssignment();
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const service = new GradeAppealService(db.asPrisma());
    const appeal = await service.file(
      actorFor(LEARNER_B, OPS.GRADE_APPEAL_FILE),
      ids[LEARNER_A],
      {
        intent_id: uuid(),
        grounds: 'Re-check',
        evidence_refs: [],
      },
    );
    const decided = await service.resolve(
      actorFor(uuid(), OPS.GRADE_APPEAL_RESOLVE),
      appeal.id,
      {
        intent_id: uuid(),
        outcome: 'REMAND',
        reason: 'Needs moderation',
        next_review_notice: 'Sent to HOD panel',
        conflict_declared: false,
      },
    );
    expect(decided).toMatchObject({
      status: 'REMANDED',
      next_review_notice: 'Sent to HOD panel',
      correction_version_id: null,
    });
    jest.restoreAllMocks();
  });
});
