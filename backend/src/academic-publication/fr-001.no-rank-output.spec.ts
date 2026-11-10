import {
  ASSESSMENT,
  FakeAcademicDb,
  PUBLISHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradePublishedReadService } from './grade-published-read.service';
import { findForbiddenGradeKeys } from './grade-version-view.helper';

/** FR-001 (BP-BLUEPRINT-0183-001): the grade lifecycle emits no rank/ability/risk/progression. */
describe('FR-001 no rank, ability, risk or progression output', () => {
  afterEach(() => jest.restoreAllMocks());

  it('detects forbidden keys at any depth', () => {
    expect(
      findForbiddenGradeKeys({ items: [{ value: '1', Rank: 3 }] }),
    ).toEqual(['Rank']);
    expect(findForbiddenGradeKeys({ a: { promotion: true } })).toEqual([
      'promotion',
    ]);
  });

  it('publishes and lists grades without any forbidden field', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const reads = new GradePublishedReadService(db.asPrisma());
    const page = await reads.listPublished(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ),
      {
        assessment_id: ASSESSMENT,
      },
    );
    expect(page.items).toHaveLength(2);
    expect(findForbiddenGradeKeys(page)).toEqual([]);
    const history = await reads.history(
      actorFor(PUBLISHER, OPS.GRADE_HISTORY_READ),
      Object.keys(ids)[0],
      {
        assessment_id: ASSESSMENT,
      },
    );
    expect(findForbiddenGradeKeys(history)).toEqual([]);
  });
});
