import {
  FakeAcademicDb,
  LEARNER_A,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { ErrorCode } from '../common/errors';
import { GradeCorrectionService } from './grade-correction.service';

/**
 * PREFLIGHT G5.2 (client: `apps/portal` g52-grade-correction-receipt.test.tsx
 * asserts the same intent id on the wire). Backend single effect for
 * POST /academic-publication/grade-versions/:versionId/corrections: a lost
 * response is retried with the same intent, and that retry must append exactly
 * one linked correction version, returning the original on replay.
 */
describe('G5.2 grade correction route: one effect per intent', () => {
  let db: FakeAcademicDb;
  let service: GradeCorrectionService;
  const actor = () => actorFor(TEACHER, OPS.GRADE_CORRECT);
  const corrections = (versionId: string) =>
    db
      .rows('grade_versions')
      .filter((r) => r.correction_of_version_id === versionId);

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradeCorrectionService(db.asPrisma());
  });

  afterEach(() => jest.restoreAllMocks());

  it('a retry with the same intent replays the first correction and appends no second version', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const dto = { intent_id: uuid(), value: '45', reason: 'marking error' };

    const first = await service.correct(actor(), ids[LEARNER_A], dto);
    const second = await service.correct(actor(), ids[LEARNER_A], dto);

    expect(second).toEqual(first);
    expect(corrections(ids[LEARNER_A])).toHaveLength(1);
  });

  it('the same intent with a different correction is refused and appends nothing', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const intent_id = uuid();

    await service.correct(actor(), ids[LEARNER_A], {
      intent_id,
      value: '45',
      reason: 'marking error',
    });
    await expect(
      service.correct(actor(), ids[LEARNER_A], {
        intent_id,
        value: '30',
        reason: 'marking error',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });

    expect(corrections(ids[LEARNER_A])).toHaveLength(1);
  });
});
