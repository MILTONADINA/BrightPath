import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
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
import { GradePublicationService } from './grade-publication.service';
import { GradeReviewService } from './grade-review.service';
import { AcademicPublicationPublishGradeDto } from './dto/academic-publication-grade-publication.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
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

  it('BP-GRADE-PUBLISH-001 FR-009: refuses to publish a draft or a submitted version', async () => {
    const drafts = await driveLifecycle(db, 'DRAFT');
    await expect(publish(drafts[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.PUBLICATION.NOT_APPROVED',
    });
  });

  it('BP-GRADE-PUBLISH-001 FR-009: publishes an approved version and advances the current projection', async () => {
    const ids = await driveLifecycle(db, 'APPROVED');
    const view = await publish(ids[LEARNER_A]);
    expect(view.state).toBe('PUBLISHED');
    expect(db.rows('grade_current_projections')[0]).toMatchObject({
      state: 'PUBLISHED',
      current_version_id: view.id,
      projection_version: 1,
    });
  });

  it('BP-GRADE-PUBLISH-001 FR-009: exposes no unpublished canary through the published list', async () => {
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

  it('BP-GRADE-PUBLISH-001 FR-009: refuses a stale approved version once a newer one exists', async () => {
    const ids = await driveLifecycle(db, 'APPROVED');
    await publish(ids[LEARNER_A]);
    await expect(publish(ids[LEARNER_A])).rejects.toMatchObject({
      code: 'GRADE.VERSION.STALE_BASE',
    });
  });
  const listPublished = () =>
    new GradePublishedReadService(db.asPrisma()).listPublished(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ),
      { assessment_id: ASSESSMENT },
    );

  it('BP-GRADE-PUBLISH-001 FR-009: refuses a rejected grade and never lists it', async () => {
    const ids = await driveLifecycle(db, 'SUBMITTED', '66.6');
    const rejected = await new GradeReviewService(db.asPrisma()).decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      ids[LEARNER_A],
      {
        intent_id: uuid(),
        decision: 'REJECT',
        reason: 'bad',
        conflict_declared: false,
      },
    );
    expect(rejected.state).toBe('REJECTED');
    await expect(publish(rejected.id)).rejects.toMatchObject({
      code: 'GRADE.PUBLICATION.NOT_APPROVED',
    });
    expect(db.rows('grade_publications')).toHaveLength(0);
    expect((await listPublished()).items).toEqual([]);
  });

  it('BP-GRADE-PUBLISH-001 FR-009: a withdrawn grade leaves the published list and cannot be republished', async () => {
    const ids = await driveLifecycle(db, 'APPROVED', '71.7');
    const published = await publish(ids[LEARNER_A]);
    expect((await listPublished()).items).toHaveLength(1);
    const withdrawn = await service.withdraw(
      actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
      published.id,
      { intent_id: uuid(), reason: 'error', notice: 'withdrawn in error' },
    );
    expect(withdrawn.state).toBe('WITHDRAWN');
    const page = await listPublished();
    expect(page.items).toEqual([]);
    expect(JSON.stringify(page)).not.toContain('71.7');
    await expect(publish(withdrawn.id)).rejects.toMatchObject({
      code: 'GRADE.PUBLICATION.NOT_APPROVED',
    });
  });

  it('BP-GRADE-PUBLISH-001 FR-009: a partial cohort publishes only the chosen learner and the other value is absent from the read', async () => {
    const ids = await driveLifecycle(db, 'APPROVED', '58.2');
    await publish(ids[LEARNER_B]);
    const page = await listPublished();
    expect(page.items.map((i) => i.learner_id)).toEqual([LEARNER_B]);
    expect(
      db
        .rows('grade_current_projections')
        .filter((r) => r.state === 'PUBLISHED'),
    ).toHaveLength(1);
    expect(
      db.rows('grade_versions').find((r) => r.id === ids[LEARNER_A])?.state,
    ).toBe('APPROVED');
  });

  it('BP-GRADE-PUBLISH-001 FR-009: the preparer cannot publish and the audience is staff-only at the DTO', async () => {
    const ids = await driveLifecycle(db, 'APPROVED');
    await expect(
      service.publish(actorFor(TEACHER, OPS.GRADE_PUBLISH), ids[LEARNER_A], {
        intent_id: uuid(),
        audience: 'AUTHORIZED_STAFF',
      }),
    ).rejects.toMatchObject({ code: 'GRADE.APPROVAL.SELF_FORBIDDEN' });
    const dto = (audience: string) =>
      validate(
        plainToInstance(AcademicPublicationPublishGradeDto, {
          intent_id: uuid(),
          audience,
        }),
      );
    expect(await dto('AUTHORIZED_STAFF')).toHaveLength(0);
    expect(await dto('GUARDIAN')).not.toHaveLength(0);
    expect(await dto('LEARNER')).not.toHaveLength(0);
    expect(db.rows('grade_publications')).toHaveLength(0);
  });
});
