import {
  ASSESSMENT,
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
import { GradeDraftService } from './grade-draft.service';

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

  it('saves a DRAFT version bound to the policy and the server maximum', async () => {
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

  it('refuses an out-of-range score without writing', async () => {
    await expect(save({ value: '100.0001' })).rejects.toMatchObject({
      code: 'GRADE.VALUE.OUT_OF_RANGE',
    });
    expect(db.rows('grade_versions')).toHaveLength(0);
  });

  it('keeps a blank as NOT_ENTERED, never zero', async () => {
    const view = await save({ value: null });
    expect(view.value).toBeNull();
    expect(view.value_status).toBe('NOT_ENTERED');
  });

  it('turns a stale base into a typed conflict and keeps both versions', async () => {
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

  it('conflicts on a changed scale instead of rounding', async () => {
    await expect(save({ drafted_max_value: '50' })).rejects.toMatchObject({
      code: 'GRADE.SCALE.CHANGED',
    });
    expect(db.rows('grade_conflicts')[0].kind).toBe('SCALE_CHANGED');
  });

  it('denies a teacher whose assignment expired, even with the same role', async () => {
    jest.restoreAllMocks();
    allowAssignment(false);
    await expect(save()).rejects.toMatchObject({
      code: 'GRADE.ASSIGNMENT.REQUIRED',
    });
  });

  it('refuses a learner who is not on the roster', async () => {
    await expect(
      service.saveDraft(actor, ASSESSMENT, uuid(), {
        intent_id: uuid(),
        base_version: null,
        value: '1',
        drafted_max_value: '100',
      }),
    ).rejects.toMatchObject({ code: 'GRADE.LEARNER.NOT_ON_ROSTER' });
  });

  it('replays a lost response with the original version', async () => {
    const intent = uuid();
    const first = await save({ intent_id: intent });
    const replay = await save({ intent_id: intent });
    expect(replay.id).toBe(first.id);
    expect(db.rows('grade_versions')).toHaveLength(1);
  });

  it('refuses drafting over a submitted version', async () => {
    await driveLifecycle(db, 'SUBMITTED');
    await expect(save({ base_version: 2 })).rejects.toMatchObject({
      code: 'GRADE.VERSION.INVALID_TRANSITION',
    });
  });
});
