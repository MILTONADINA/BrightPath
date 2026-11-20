import {
  ASSESSMENT,
  CLASS,
  FakeAcademicDb,
  SCHOOL,
  LEARNER_A,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeDraftService } from './grade-draft.service';
import { AcademicPublicationSaveGradeDraftDto } from './dto/academic-publication-grade-draft.dto';
import * as teacherHelper from '../teacher/teacher-effective-assignment.helper';
import {
  assertLiveAssignment,
  loadScopedAssessment,
} from './grade-target.helper';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AcademicActor } from './academic-publication-actor.helper';

/** FR-004 (BP-GRADE-DRAFT-001): authorized draft with exact base and provenance. */
describe('FR-004 grade draft', () => {
  let db: FakeAcademicDb;
  let service: GradeDraftService;
  const actor = actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE);
  const save = (over: Record<string, unknown> = {}) =>
    service.saveDraft(actor, ASSESSMENT, LEARNER_A, {
      intent_id: uuid(),
      base_version: null,
      value: '40',
      drafted_max_value: '100',
      ...over,
    } as never);

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradeDraftService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-GRADE-DRAFT-001 FR-004: saves a DRAFT version bound to the policy and the server maximum', async () => {
    const view = await save();
    expect(view).toMatchObject({
      state: 'DRAFT',
      version: 1,
      value: '40',
      max_value: '100',
    });
    expect(db.rows('grade_versions')[0].policy_version_id).toBeDefined();
    expect(db.rows('grade_publications')).toHaveLength(0);
  });

  it('BP-GRADE-DRAFT-001 FR-004: refuses an out-of-range score without writing', async () => {
    await expect(save({ value: '100.0001' })).rejects.toMatchObject({
      code: 'GRADE.VALUE.OUT_OF_RANGE',
    });
    expect(db.rows('grade_versions')).toHaveLength(0);
  });

  it('BP-GRADE-DRAFT-001 FR-004: keeps a blank as NOT_ENTERED, never zero', async () => {
    const view = await save({ value: null });
    expect(view.value).toBeNull();
    expect(view.value_status).toBe('NOT_ENTERED');
  });

  it('BP-GRADE-DRAFT-001 FR-004: turns a stale base into a typed conflict and keeps both versions', async () => {
    await save();
    await expect(
      save({ base_version: null, value: '41' }),
    ).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
    expect(db.rows('grade_versions')).toHaveLength(1);
    expect(db.rows('grade_conflicts')[0]).toMatchObject({
      kind: 'STALE_BASE_VERSION',
      authored_payload: expect.objectContaining({ value: '41' }),
      current_version: 1,
    });
  });

  it('BP-GRADE-DRAFT-001 FR-004: conflicts on a changed scale instead of rounding', async () => {
    await expect(save({ drafted_max_value: '50' })).rejects.toMatchObject({
      code: 'GRADE.SCALE.CHANGED',
    });
    expect(db.rows('grade_conflicts')[0].kind).toBe('SCALE_CHANGED');
  });

  it('BP-GRADE-DRAFT-001 FR-004: denies a teacher whose assignment expired, even with the same role', async () => {
    jest.restoreAllMocks();
    allowAssignment(false);
    await expect(save()).rejects.toMatchObject({
      code: 'GRADE.ASSIGNMENT.REQUIRED',
    });
  });

  it('BP-GRADE-DRAFT-001 FR-004: refuses a learner who is not on the roster', async () => {
    await expect(
      service.saveDraft(actor, ASSESSMENT, uuid(), {
        intent_id: uuid(),
        base_version: null,
        value: '1',
        drafted_max_value: '100',
      }),
    ).rejects.toMatchObject({ code: 'GRADE.LEARNER.NOT_ON_ROSTER' });
  });

  it('BP-GRADE-DRAFT-001 FR-004: replays a lost response with the original version', async () => {
    const intent = uuid();
    const first = await save({ intent_id: intent });
    const replay = await save({ intent_id: intent });
    expect(replay.id).toBe(first.id);
    expect(db.rows('grade_versions')).toHaveLength(1);
  });

  it('BP-GRADE-DRAFT-001 FR-004: refuses drafting over a submitted version', async () => {
    await driveLifecycle(db, 'SUBMITTED');
    await expect(save({ base_version: 2 })).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
  });
  const dtoErrors = async (body: Record<string, unknown>) =>
    validate(plainToInstance(AcademicPublicationSaveGradeDraftDto, body), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

  it('BP-GRADE-DRAFT-001 FR-004: rejects a non-numeric score type at the DTO boundary and refuses a client-supplied total', async () => {
    const ok = { intent_id: uuid(), value: '40', drafted_max_value: '100' };
    expect(await dtoErrors(ok)).toHaveLength(0);
    const bad = await dtoErrors({ ...ok, value: 'forty' });
    expect(bad.map((e) => e.property)).toContain('value');
    const total = await dtoErrors({ ...ok, total: '999' });
    expect(total.map((e) => e.property)).toContain('total');
  });

  it('BP-GRADE-DRAFT-001 FR-004: stores the server-bound maximum, never a client total', async () => {
    const view = await save({ total: '9999', max_value: '9999' });
    expect(view.max_value).toBe('100');
    expect(String(db.rows('grade_versions')[0].max_value)).toBe('100');
  });

  it('BP-GRADE-DRAFT-001 FR-004: an assessment from another school is a wrong cohort and writes nothing', async () => {
    const foreign: AcademicActor = { ...actor, organizationId: uuid() };
    await expect(
      service.saveDraft(foreign, ASSESSMENT, LEARNER_A, {
        intent_id: uuid(),
        base_version: null,
        value: '1',
        drafted_max_value: '100',
      }),
    ).rejects.toMatchObject({ code: 'GRADE.ASSESSMENT.NOT_FOUND' });
    expect(db.rows('grade_versions')).toHaveLength(0);
    await expect(
      loadScopedAssessment(
        db.asPrisma(),
        { ...actor, tenantId: uuid() },
        ASSESSMENT,
      ),
    ).rejects.toMatchObject({ code: 'GRADE.ASSESSMENT.NOT_FOUND' });
  });

  describe('live assignment gate (real assertLiveAssignment)', () => {
    const target = {
      classSectionId: CLASS,
      parentClassId: null,
      organizationId: SCHOOL,
    };
    const assignment = (subjectId: string) =>
      ({
        classSectionId: CLASS,
        parentClassId: null,
        subjectId,
        organizationId: SCHOOL,
      }) as never;
    beforeEach(() => {
      jest.restoreAllMocks();
      jest
        .spyOn(teacherHelper, 'resolveTeachingTarget')
        .mockResolvedValue(target);
    });

    it('BP-GRADE-DRAFT-001 FR-004: denies an expired assignment (no live row), a wrong subject and a foreign school', async () => {
      const assessment = await loadScopedAssessment(
        db.asPrisma(),
        actor,
        ASSESSMENT,
      );
      const load = jest.spyOn(
        teacherHelper,
        'loadEffectiveTeachingAssignments',
      );
      load.mockResolvedValue([]);
      await expect(
        assertLiveAssignment(db.asPrisma(), actor, assessment),
      ).rejects.toMatchObject({ code: 'GRADE.ASSIGNMENT.REQUIRED' });
      load.mockResolvedValue([assignment(uuid())]);
      await expect(
        assertLiveAssignment(db.asPrisma(), actor, assessment),
      ).rejects.toMatchObject({ code: 'GRADE.ASSIGNMENT.REQUIRED' });
      load.mockResolvedValue([assignment(assessment.subjectId)]);
      await expect(
        assertLiveAssignment(db.asPrisma(), actor, assessment),
      ).resolves.toBeUndefined();
      jest
        .spyOn(teacherHelper, 'resolveTeachingTarget')
        .mockResolvedValue({ ...target, organizationId: uuid() });
      await expect(
        assertLiveAssignment(db.asPrisma(), actor, assessment),
      ).rejects.toMatchObject({ code: 'GRADE.ASSIGNMENT.REQUIRED' });
    });
  });
});
