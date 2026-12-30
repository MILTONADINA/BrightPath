import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { shapeSchool } from './academic-publication-shape.spec-helper';
import {
  ASSESSMENT,
  LEARNER_A,
  TEACHER,
  actorFor,
  driveLifecycle,
} from './academic-publication.spec-helper';
import { GradePublishedReadService } from './grade-published-read.service';

/** INV-CONTRACT-023: the published list and the history publish what the read service returns. */
describe('INV-CONTRACT-023 grade read responses match their published DTOs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('listPublished and history: a page with a cursor, the last page and an empty list', async () => {
    const { db, prisma } = shapeSchool();
    const reads = new GradePublishedReadService(prisma);
    const reader = actorFor(TEACHER, OPS.GRADE_PUBLISHED_READ);
    const none = await reads.listPublished(reader, {
      assessment_id: ASSESSMENT,
    });
    await driveLifecycle(db, 'PUBLISHED');
    const first = await reads.listPublished(reader, {
      assessment_id: ASSESSMENT,
      limit: 1,
    });
    const last = await reads.listPublished(reader, {
      assessment_id: ASSESSMENT,
      limit: 1,
      cursor: first.next_cursor ?? undefined,
    });
    expect(none.items).toEqual([]);
    expect(first.next_cursor).not.toBeNull();
    expect(last.next_cursor).toBeNull();
    const historian = actorFor(TEACHER, OPS.GRADE_HISTORY_READ);
    const newest = await reads.history(historian, LEARNER_A, {
      assessment_id: ASSESSMENT,
      limit: 2,
    });
    const oldest = await reads.history(historian, LEARNER_A, {
      assessment_id: ASSESSMENT,
      before_version: newest.next_before_version ?? undefined,
    });
    expect(newest.next_before_version).not.toBeNull();
    expect(oldest.next_before_version).toBeNull();
    const check = (handler: string, bodies: unknown[]) =>
      bodies.flatMap((body) =>
        routeResponseMismatches(
          AcademicPublicationReadsController,
          handler,
          body,
        ),
      );
    expect([
      ...check('listPublished', [none, first, last]),
      ...check('history', [newest, oldest]),
    ]).toEqual([]);
  });
});
