import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';

/** FR-011 (BP-GRADE-WITHDRAW-001): withdraw from the projection, keep history. */
describe('FR-011 grade withdrawal', () => {
  let db: FakeAcademicDb;
  let service: GradePublicationService;
  const withdraw = (versionId: string, intent = uuid()) =>
    service.withdraw(actorFor(PUBLISHER, OPS.GRADE_WITHDRAW), versionId, {
      intent_id: intent,
      reason: 'invalid paper',
      notice: 'Grade withdrawn pending re-sit',
    });

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradePublicationService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('exposes one current WITHDRAWN state and retains the published history', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const view = await withdraw(ids[LEARNER_A]);
    expect(view.state).toBe('WITHDRAWN');
    expect(db.rows('grade_versions').some((r) => r.id === ids[LEARNER_A])).toBe(
      true,
    );
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A),
    ).toMatchObject({
      state: 'WITHDRAWN',
      current_publication_id: null,
      projection_version: 2,
    });
    const page = await new GradePublishedReadService(
      db.asPrisma(),
    ).listPublished(actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ), {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((i) => i.learner_id)).toEqual([LEARNER_B]);
  });

  it('is idempotent for the same intent and refuses a second withdrawal', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const intent = uuid();
    const first = await withdraw(ids[LEARNER_A], intent);
    expect((await withdraw(ids[LEARNER_A], intent)).id).toBe(first.id);
    await expect(withdraw(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
  });

  it('BP-GRADE-WITHDRAW-001 FR-011 NOT_PROVEN (learner, parent, cached/offline projection and reissue cases unproven; see the sibling title): a withdrawal needs a reason and a notice and an unpublished grade cannot be withdrawn', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await expect(
      service.withdraw(
        actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
        ids[LEARNER_A],
        {
          intent_id: uuid(),
          reason: 'invalid paper',
          notice: ' ',
        },
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_REQUIRED' });
    expect(
      db
        .rows('grade_current_projections')
        .find((p) => p.learner_id === LEARNER_A)?.state,
    ).toBe('PUBLISHED');
    const fresh = new FakeAcademicDb();
    seedSchool(fresh);
    const submitted = await driveLifecycle(fresh, 'APPROVED');
    await expect(
      new GradePublicationService(fresh.asPrisma()).withdraw(
        actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
        submitted[LEARNER_A],
        { intent_id: uuid(), reason: 'r', notice: 'n' },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });
  });

  it('BP-GRADE-WITHDRAW-001 FR-011: the withdrawal records reason and notice on the publication and removes the grade from the published read for the publisher and teacher audiences only (learner, parent, cache and reissue NOT_PROVEN)', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    await withdraw(ids[LEARNER_A]);
    const pub = db
      .rows('grade_publications')
      .find((p) => p.learner_id === LEARNER_A);
    expect(pub).toMatchObject({
      withdrawn_by: PUBLISHER,
      withdrawn_reason: 'invalid paper',
      withdrawal_notice: 'Grade withdrawn pending re-sit',
    });
    expect(pub?.withdrawn_at).toBeInstanceOf(Date);
    const read = new GradePublishedReadService(db.asPrisma());
    for (const who of [PUBLISHER, TEACHER]) {
      const page = await read.listPublished(
        actorFor(who, OPS.GRADE_PUBLISHED_READ),
        { assessment_id: ASSESSMENT },
      );
      expect(page.items.map((i) => i.learner_id)).not.toContain(LEARNER_A);
    }
  });
});
