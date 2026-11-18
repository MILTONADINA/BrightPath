import {
  FakeAcademicDb,
  LEARNER_A,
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
import { GRADE_PUBLICATION_AUDIENCES } from './grade-version-states';

/** FR-014 (LB-07-ACADEMIC): no self-approval, explicit staff-only publication. */
describe('FR-014 academic product-safety defaults', () => {
  afterEach(() => jest.restoreAllMocks());

  it('offers authorized staff as the only publication audience', () => {
    expect(GRADE_PUBLICATION_AUDIENCES).toEqual(['AUTHORIZED_STAFF']);
  });

  it('forbids the preparer from publishing their own grade', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'APPROVED');
    await expect(
      new GradePublicationService(db.asPrisma()).publish(
        actorFor(TEACHER, OPS.GRADE_PUBLISH),
        ids[LEARNER_A],
        {
          intent_id: uuid(),
          audience: 'AUTHORIZED_STAFF',
        },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.APPROVAL.SELF_FORBIDDEN' });
  });

  it('publishes one grade per explicit act, not a bulk assessment flip', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'APPROVED');
    await new GradePublicationService(db.asPrisma()).publish(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
      ids[LEARNER_A],
      {
        intent_id: uuid(),
        audience: 'AUTHORIZED_STAFF',
      },
    );
    expect(db.rows('grade_publications')).toHaveLength(1);
    expect(db.rows('grade_publications')[0].learner_id).toBe(LEARNER_A);
  });
});
