import {
  FakeAcademicDb,
  LEARNER_A,
  PUBLISHER,
  REVIEWER,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeCorrectionService } from './grade-correction.service';
import { GradePublicationService } from './grade-publication.service';
import { GradeReviewService } from './grade-review.service';

/** FR-010 (BP-GRADE-CORRECT-001): append a reasoned linked version. */
describe('FR-010 grade correction', () => {
  let db: FakeAcademicDb;
  let service: GradeCorrectionService;
  const correct = (versionId: string, value = '45', who = TEACHER) =>
    service.correct(actorFor(who, OPS.GRADE_CORRECT), versionId, {
      intent_id: uuid(),
      value,
      reason: 'marking error',
    });

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradeCorrectionService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('appends a linked SUBMITTED version and leaves the published row untouched', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const before = {
      ...db.rows('grade_versions').find((r) => r.id === ids[LEARNER_A]),
    };
    const correction = await correct(ids[LEARNER_A]);
    expect(correction).toMatchObject({
      state: 'SUBMITTED',
      source: 'CORRECTION',
      value: '45',
      correction_of_version_id: ids[LEARNER_A],
      reason: 'marking error',
    });
    expect(
      db.rows('grade_versions').find((r) => r.id === ids[LEARNER_A]),
    ).toEqual(before);
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A)?.current_version_id,
    ).toBe(ids[LEARNER_A]);
  });

  it('lets only one of two concurrent corrections win and keeps the loser as evidence', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await correct(ids[LEARNER_A], '45');
    await expect(correct(ids[LEARNER_A], '46')).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
    expect(db.rows('grade_conflicts')[0]).toMatchObject({
      kind: 'CORRECTION_STALE_BASE',
    });
  });

  it('re-publishes only through approval, superseding the earlier publication and fencing the projection', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const correction = await correct(ids[LEARNER_A], '45', REVIEWER);
    const approved = await new GradeReviewService(db.asPrisma()).decide(
      actorFor(PUBLISHER, OPS.GRADE_DECIDE),
      correction.id,
      {
        intent_id: uuid(),
        decision: 'APPROVE',
        reason: 'ok',
        conflict_declared: false,
      },
    );
    const third = '77777777-7777-4777-8777-777777777779';
    const republished = await new GradePublicationService(
      db.asPrisma(),
    ).publish(actorFor(third, OPS.GRADE_PUBLISH), approved.id, {
      intent_id: uuid(),
      audience: 'AUTHORIZED_STAFF',
    });
    const projection = db
      .rows('grade_current_projections')
      .find((p) => p.learner_id === LEARNER_A);
    expect(projection).toMatchObject({
      current_version_id: republished.id,
      projection_version: 2,
    });
    const pubs = db
      .rows('grade_publications')
      .filter((p) => p.learner_id === LEARNER_A);
    expect(
      pubs.find((p) => p.grade_version_id === ids[LEARNER_A])
        ?.superseded_by_publication_id,
    ).toBeDefined();
  });

  it('BP-GRADE-CORRECT-001 FR-010: a blank reason or an out-of-range value appends no version and leaves the published row current', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const count = db.rows('grade_versions').length;
    await expect(
      service.correct(actorFor(TEACHER, OPS.GRADE_CORRECT), ids[LEARNER_A], {
        intent_id: uuid(),
        value: '45',
        reason: '   ',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_REQUIRED' });
    await expect(correct(ids[LEARNER_A], '101')).rejects.toMatchObject({
      code: 'GRADE.VALUE.OUT_OF_RANGE',
    });
    expect(db.rows('grade_versions')).toHaveLength(count);
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A)?.current_version_id,
    ).toBe(ids[LEARNER_A]);
  });

  it('BP-GRADE-CORRECT-001 FR-010: only a published grade can be corrected, never an unapproved submission', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const count = db.rows('grade_versions').length;
    await expect(correct(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
    expect(db.rows('grade_versions')).toHaveLength(count);
  });

  it('BP-GRADE-CORRECT-001 FR-010: a correction stays unpublished until approved, so the prior value stays the current projection', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const correction = await correct(ids[LEARNER_A]);
    await expect(
      new GradePublicationService(db.asPrisma()).publish(
        actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
        correction.id,
        { intent_id: uuid(), audience: 'AUTHORIZED_STAFF' },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.PUBLICATION.NOT_APPROVED' });
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A)?.current_version_id,
    ).toBe(ids[LEARNER_A]);
  });
});
