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

  it('BP-GRADE-SUBMIT-001 FR-006: refuses a submission missing a roster learner', async () => {
    await driveLifecycle(db, 'DRAFT');
    await expect(
      service.submit(actor, {
        intent_id: uuid(),
        assessment_id: ASSESSMENT,
        base_versions: [{ learner_id: LEARNER_A, version: 1 }],
      }),
    ).rejects.toMatchObject({ code: 'GRADE.SUBMISSION.INCOMPLETE' });
  });

  it('BP-GRADE-SUBMIT-001 FR-006: refuses a learner with no entered grade', async () => {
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

  it('BP-GRADE-SUBMIT-001 FR-006: rejects a stale base and retains authored intent and current version', async () => {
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

  it('BP-GRADE-SUBMIT-001 FR-006: collapses a replay to one submission', async () => {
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
  const full = (versions: [number, number] = [1, 1], intent = uuid()) => ({
    intent_id: intent,
    assessment_id: ASSESSMENT,
    base_versions: [
      { learner_id: LEARNER_A, version: versions[0] },
      { learner_id: LEARNER_B, version: versions[1] },
    ],
  });

  it('BP-GRADE-SUBMIT-001 FR-006: refuses an off-roster learner in the cohort and writes no SUBMITTED row', async () => {
    await driveLifecycle(db, 'DRAFT');
    const dto = full();
    dto.base_versions.push({ learner_id: uuid(), version: 1 });
    await expect(service.submit(actor, dto)).rejects.toMatchObject({
      code: 'GRADE.SUBMISSION.INCOMPLETE',
    });
    expect(
      db.rows('grade_versions').filter((r) => r.state === 'SUBMITTED'),
    ).toHaveLength(0);
  });

  it('BP-GRADE-SUBMIT-001 FR-006: a concurrent correction after load rejects the stale base and keeps both versions', async () => {
    await driveLifecycle(db, 'DRAFT');
    await new GradeDraftService(db.asPrisma()).saveDraft(
      actorFor(TEACHER),
      ASSESSMENT,
      LEARNER_A,
      {
        intent_id: uuid(),
        base_version: 1,
        value: '77',
        drafted_max_value: '100',
      },
    );
    await expect(service.submit(actor, full([1, 1]))).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
    expect(db.rows('grade_conflicts')[0]).toMatchObject({
      kind: 'SUBMIT_STALE_BASE',
      base_version: 1,
      current_version: 2,
    });
    expect(
      db.rows('grade_versions').filter((r) => r.state === 'SUBMITTED'),
    ).toHaveLength(0);
    expect(
      db.rows('grade_versions').filter((r) => r.learner_id === LEARNER_A),
    ).toHaveLength(2);
  });

  it('BP-GRADE-SUBMIT-001 FR-006: submit lands in SUBMITTED even when moderation is required, never APPROVED or published', async () => {
    jest.restoreAllMocks();
    db = new FakeAcademicDb();
    seedSchool(db, { moderation_required: true });
    allowAssignment();
    service = new GradeSubmissionService(db.asPrisma());
    await driveLifecycle(db, 'DRAFT');
    const out = await service.submit(actor, full());
    expect(out.versions.map((v) => v.state)).toEqual([
      'SUBMITTED',
      'SUBMITTED',
    ]);
    expect(db.rows('grade_publications')).toHaveLength(0);
    expect(db.rows('grade_versions').some((r) => r.state === 'APPROVED')).toBe(
      false,
    );
  });

  it('BP-GRADE-SUBMIT-001 FR-006: an already submitted cohort and an expired assignment are both refused', async () => {
    await driveLifecycle(db, 'DRAFT');
    await service.submit(actor, full());
    await expect(service.submit(actor, full([2, 2]))).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
    jest.restoreAllMocks();
    allowAssignment(false);
    await expect(service.submit(actor, full([2, 2]))).rejects.toMatchObject({
      code: 'GRADE.ASSIGNMENT.REQUIRED',
    });
  });
});
