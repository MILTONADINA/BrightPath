import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeSubmissionService } from './grade-submission.service';
import { GradeDraftService } from './grade-draft.service';

/** FR-006 (BP-GRADE-SUBMIT-001): complete, fresh, replay-safe submission. */
describe('FR-006 grade submission', () => {
  let db: FakeAcademicDb;
  let service: GradeSubmissionService;
  const actor = actorFor(TEACHER, OPS.GRADE_SUBMIT);

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradeSubmissionService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('refuses a submission missing a roster learner', async () => {
    await driveLifecycle(db, 'DRAFT');
    await expect(
      service.submit(actor, {
        intent_id: uuid(),
        assessment_id: ASSESSMENT,
        base_versions: [{ learner_id: LEARNER_A, version: 1 }],
      }),
    ).rejects.toMatchObject({ code: 'GRADE.SUBMISSION.INCOMPLETE' });
  });

  it('refuses a learner with no entered grade', async () => {
    const drafts = new GradeDraftService(db.asPrisma());
    for (const learner of [LEARNER_A, LEARNER_B]) {
      await drafts.saveDraft(actorFor(TEACHER), ASSESSMENT, learner, {
        intent_id: uuid(),
        base_version: null,
        value: learner === LEARNER_A ? '5' : null,
        drafted_max_value: '100',
      });
    }
    await expect(
      service.submit(actor, {
        intent_id: uuid(),
        assessment_id: ASSESSMENT,
        base_versions: [
          { learner_id: LEARNER_A, version: 1 },
          { learner_id: LEARNER_B, version: 1 },
        ],
      }),
    ).rejects.toMatchObject({ code: 'GRADE.SUBMISSION.INCOMPLETE' });
  });

  it('rejects a stale base and retains authored intent and current version', async () => {
    await driveLifecycle(db, 'DRAFT');
    await expect(
      service.submit(actor, {
        intent_id: uuid(),
        assessment_id: ASSESSMENT,
        base_versions: [
          { learner_id: LEARNER_A, version: 7 },
          { learner_id: LEARNER_B, version: 1 },
        ],
      }),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.STALE_BASE' });
    expect(db.rows('grade_conflicts')[0]).toMatchObject({
      base_version: 7,
      current_version: 1,
    });
  });

  it('collapses a replay to one submission', async () => {
    await driveLifecycle(db, 'DRAFT');
    const dto = {
      intent_id: uuid(),
      assessment_id: ASSESSMENT,
      base_versions: [
        { learner_id: LEARNER_A, version: 1 },
        { learner_id: LEARNER_B, version: 1 },
      ],
    };
    const first = await service.submit(actor, dto);
    const again = await service.submit(actor, dto);
    expect(again.versions.map((v) => v.id)).toEqual(
      first.versions.map((v) => v.id),
    );
    expect(
      db.rows('grade_versions').filter((r) => r.state === 'SUBMITTED'),
    ).toHaveLength(2);
    expect(db.rows('grade_publications')).toHaveLength(0);
  });
});
