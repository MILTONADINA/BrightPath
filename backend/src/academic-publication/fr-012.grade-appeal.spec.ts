import {
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  REVIEWER,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeAppealService } from './grade-appeal.service';

const APPELLANT = '77777777-7777-4777-8777-777777777774';
const JUDGE = '77777777-7777-4777-8777-777777777775';

/** FR-012 (BP-GRADE-APPEAL-001): explicit procedure; an appeal never rewrites a grade. */
describe('FR-012 grade appeal', () => {
  let db: FakeAcademicDb;
  let service: GradeAppealService;
  const file = (versionId: string, evidence = ['doc-1']) =>
    service.file(actorFor(APPELLANT, OPS.GRADE_APPEAL_FILE), versionId, {
      intent_id: uuid(),
      grounds: 'Question 4 was marked against the wrong key',
      evidence_refs: evidence,
    });
  const resolve = (
    appealId: string,
    who: string,
    over: Record<string, unknown> = {},
  ) =>
    service.resolve(actorFor(who, OPS.GRADE_APPEAL_RESOLVE), appealId, {
      intent_id: uuid(),
      outcome: 'CONFIRM',
      reason: 'Key verified',
      next_review_notice: 'You may request a second review',
      conflict_declared: false,
      ...over,
    } as never);

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db, {
      appeal_enabled: true,
      appeal_window_days: 14,
      appeal_evidence_minimum: 1,
    });
    allowAssignment();
    service = new GradeAppealService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-GRADE-APPEAL-001 FR-012: is disabled when the procedure values are not in the signed policy', async () => {
    db.rows('academic_publication_policies')[0].appeal_window_days = null;
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await expect(file(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.STAGE.DISABLED',
    });
  });

  it('BP-GRADE-APPEAL-001 FR-012: files an appeal with an explicit deadline and leaves the grade unchanged', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const versions = db.rows('grade_versions').length;
    const appeal = await file(ids[LEARNER_A]);
    expect(appeal.status).toBe('FILED');
    expect(new Date(appeal.deadline_at).getTime()).toBeGreaterThan(Date.now());
    expect(db.rows('grade_versions')).toHaveLength(versions);
  });

  it('BP-GRADE-APPEAL-001 FR-012: refuses an appeal after the deadline', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const pub = db
      .rows('grade_publications')
      .find((p) => p.grade_version_id === ids[LEARNER_A])!;
    pub.published_at = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    await expect(file(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.APPEAL.DEADLINE_PASSED',
    });
  });

  it('BP-GRADE-APPEAL-001 FR-012: refuses an appeal below the evidence minimum', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await expect(file(ids[LEARNER_A], [])).rejects.toMatchObject({
      code: 'GRADE.APPEAL.EVIDENCE_INSUFFICIENT',
    });
  });

  it('BP-GRADE-APPEAL-001 FR-012: refuses a conflicted reviewer: the appellant, a preparer or an earlier reviewer', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const appeal = await file(ids[LEARNER_A]);
    for (const who of [APPELLANT, TEACHER, REVIEWER]) {
      await expect(resolve(appeal.id, who)).rejects.toMatchObject({
        code: 'GRADE.REVIEW.CONFLICT',
      });
    }
  });

  it('BP-GRADE-APPEAL-001 FR-012: links a CORRECT outcome to a new correction version without overwriting the published grade', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const appeal = await file(ids[LEARNER_A]);
    const decided = await resolve(appeal.id, JUDGE, {
      outcome: 'CORRECT',
      corrected_value: '48',
    });
    expect(decided.status).toBe('CORRECTED');
    const correction = db
      .rows('grade_versions')
      .find((r) => r.id === decided.correction_version_id)!;
    expect(correction).toMatchObject({
      state: 'SUBMITTED',
      source: 'APPEAL_CORRECTION',
      appeal_id: appeal.id,
    });
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A)?.current_version_id,
    ).toBe(ids[LEARNER_A]);
    await expect(resolve(appeal.id, JUDGE)).rejects.toMatchObject({
      code: 'GRADE.REVIEW.DUPLICATE',
    });
  });
  it('BP-GRADE-APPEAL-001 FR-012: REMAND and CONFIRM close the appeal with reason and next-review notice and never touch the grade', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const versions = db.rows('grade_versions').length;
    const remanded = await resolve((await file(ids[LEARNER_A])).id, JUDGE, {
      outcome: 'REMAND',
      reason: 'Re-mark question 4',
      next_review_notice: 'Second marker within 5 days',
    });
    expect(remanded).toMatchObject({
      status: 'REMANDED',
      reviewer_id: JUDGE,
      decision_reason: 'Re-mark question 4',
      next_review_notice: 'Second marker within 5 days',
      correction_version_id: null,
    });
    expect(remanded.decided_at).not.toBeNull();
    const confirmed = await resolve((await file(ids[LEARNER_A])).id, JUDGE);
    expect(confirmed).toMatchObject({
      status: 'CONFIRMED',
      next_review_notice: 'You may request a second review',
    });
    expect(db.rows('grade_versions')).toHaveLength(versions);
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A)?.current_version_id,
    ).toBe(ids[LEARNER_A]);
  });

  it('BP-GRADE-APPEAL-001 FR-012: a decision requires reason, notice and, for CORRECT, a corrected value', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const appeal = await file(ids[LEARNER_A]);
    await expect(
      resolve(appeal.id, JUDGE, { outcome: 'CORRECT' }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_REQUIRED' });
    await expect(
      resolve(appeal.id, JUDGE, { next_review_notice: '   ' }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_REQUIRED' });
    await expect(
      resolve(appeal.id, JUDGE, { reason: '' }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_REQUIRED' });
    expect(
      db.rows('grade_appeals').find((a) => a.id === appeal.id)?.status,
    ).toBe('FILED');
  });

  it('BP-GRADE-APPEAL-001 FR-012: allows one open appeal per grade and only for the current published version', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await file(ids[LEARNER_A]);
    await expect(file(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
    const pub = db
      .rows('grade_publications')
      .find((p) => p.grade_version_id === ids[LEARNER_B])!;
    pub.withdrawn_at = new Date();
    expect(db.rows('grade_appeals')).toHaveLength(1);
    await expect(file(ids[LEARNER_B])).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
    expect(
      db
        .rows('grade_appeals')
        .filter((a) => a.published_version_id === ids[LEARNER_B]),
    ).toHaveLength(0);
  });

  it('BP-GRADE-APPEAL-001 FR-012: an appeal from another school is not found and cannot be decided', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const appeal = await file(ids[LEARNER_A]);
    const other = uuid();
    const policies = db.rows('academic_publication_policies');
    policies.push({ ...policies[0], id: uuid(), organization_id: other });
    await expect(
      service.resolve(
        { ...actorFor(JUDGE, OPS.GRADE_APPEAL_RESOLVE), organizationId: other },
        appeal.id,
        {
          intent_id: uuid(),
          outcome: 'CONFIRM',
          reason: 'x',
          next_review_notice: 'y',
          conflict_declared: false,
        } as never,
      ),
    ).rejects.toMatchObject({ code: 'GRADE.APPEAL.NOT_FOUND' });
  });
});
