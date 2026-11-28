import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicPublicationAppealsController } from './academic-publication-appeals.controller';
import { shapeSchool } from './academic-publication-shape.spec-helper';
import {
  LEARNER_A,
  actorFor,
  driveLifecycle,
  uuid,
} from './academic-publication.spec-helper';
import { GradeAppealService } from './grade-appeal.service';

const APPELLANT = '77777777-7777-4777-8777-777777777774';
const JUDGE = '77777777-7777-4777-8777-777777777775';

/** INV-CONTRACT-023: filing an appeal publishes what `toGradeAppealView` returns. */
describe('INV-CONTRACT-023 grade appeal responses match their published DTOs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('file: a new appeal, its replay, and the replay once the appeal is decided', async () => {
    const { db, prisma } = shapeSchool({
      appeal_enabled: true,
      appeal_window_days: 14,
      appeal_evidence_minimum: 1,
    });
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const service = new GradeAppealService(prisma);
    const request = {
      intent_id: uuid(),
      grounds: 'Question 4 was marked against the wrong key',
      evidence_refs: ['doc-1'],
    };
    const file = () =>
      service.file(
        actorFor(APPELLANT, OPS.GRADE_APPEAL_FILE),
        ids[LEARNER_A],
        request,
      );
    const filed = await file();
    const replay = await file();
    await service.resolve(actorFor(JUDGE, OPS.GRADE_APPEAL_RESOLVE), filed.id, {
      intent_id: uuid(),
      outcome: 'CONFIRM',
      reason: 'Key verified',
      next_review_notice: 'You may request a second review',
      conflict_declared: false,
    } as never);
    const decided = await file();
    expect(filed.decided_at).toBeNull();
    expect(decided.decided_at).not.toBeNull();
    const mismatches = [filed, replay, decided].flatMap((body) =>
      routeResponseMismatches(
        AcademicPublicationAppealsController,
        'file',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
