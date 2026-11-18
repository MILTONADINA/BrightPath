import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';

/** FR-009 (BP-GRADE-PUBLISH-001): one approved version to its exact audience. */
describe('FR-009 grade publication', () => {
  let db: FakeAcademicDb;
  let service: GradePublicationService;
  const publish = (versionId: string) =>
    service.publish(actorFor(PUBLISHER, OPS.GRADE_PUBLISH), versionId, {
      intent_id: uuid(),
      audience: 'AUTHORIZED_STAFF',
    });

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    service = new GradePublicationService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it('refuses to publish a draft or a submitted version', async () => {
    const drafts = await driveLifecycle(db, 'DRAFT');
    await expect(publish(drafts[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.PUBLICATION.NOT_APPROVED',
    });
  });

  it('publishes an approved version and advances the current projection', async () => {
    const ids = await driveLifecycle(db, 'APPROVED');
    const view = await publish(ids[LEARNER_A]);
    expect(view.state).toBe('PUBLISHED');
    expect(db.rows('grade_current_projections')[0]).toMatchObject({
      state: 'PUBLISHED',
      current_version_id: view.id,
      projection_version: 1,
    });
  });

  it('exposes no unpublished canary through the published list', async () => {
    const ids = await driveLifecycle(db, 'APPROVED', '13.1337');
    await publish(ids[LEARNER_A]);
    const reads = new GradePublishedReadService(db.asPrisma());
    const page = await reads.listPublished(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ),
      {
        assessment_id: ASSESSMENT,
      },
    );
    expect(page.items.map((i) => i.learner_id)).toEqual([LEARNER_A]);
    expect(JSON.stringify(page)).not.toContain(LEARNER_B);
  });

  it('refuses a stale approved version once a newer one exists', async () => {
    const ids = await driveLifecycle(db, 'APPROVED');
    await publish(ids[LEARNER_A]);
    await expect(publish(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
  });
});
