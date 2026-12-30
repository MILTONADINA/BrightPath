import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsQuizJourneyController } from './lms-quiz-journey.controller';
import { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import {
  ATTEMPT,
  PUBLICATION,
  QUIZ,
  SCHOOL,
  SCOPE,
  SECTION,
  SUBJECT,
  TEACHER,
  TENANT,
  attemptRow,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';

/** INV-CONTRACT-023: staff quiz lists publish what LmsQuizJourneyReadService returns. */
const SECOND_PUBLICATION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaab2';
const SECOND_ATTEMPT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsQuizJourneyController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

function world() {
  const { tx, prisma } = mockPrisma();
  tx.class_subjects.findMany.mockResolvedValue([
    { id: 'cs-1', class_section_id: SECTION, subject_id: SUBJECT },
  ]);
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'cs-1' });
  const service = new LmsQuizJourneyReadService(
    selectHonouringPrisma(prisma),
    ports().grants,
  );
  return { tx, service };
}

describe('INV-CONTRACT-023 quiz journey list responses match their published DTOs', () => {
  it('listQuizzes: a page with a cursor, a last page and an empty page', async () => {
    const { tx, service } = world();
    tx.lms_quiz_publications.findMany.mockResolvedValue([
      publicationRow(),
      publicationRow({ id: SECOND_PUBLICATION, version_no: 2 }),
    ]);
    const query = { organization_id: SCHOOL };
    const first = await service.listQuizzes(
      TEACHER,
      { ...query, limit: 1 },
      SCOPE,
      TENANT,
    );
    const all = await service.listQuizzes(TEACHER, query, SCOPE, TENANT);
    tx.class_subjects.findMany.mockResolvedValue([]);
    const none = await service.listQuizzes(TEACHER, query, SCOPE, TENANT);
    expect(first.next_cursor).toBe(PUBLICATION);
    expect(all.items).toHaveLength(2);
    expect(none).toEqual({ items: [], next_cursor: null });
    expect([
      ...shape('listQuizzes', first),
      ...shape('listQuizzes', all),
      ...shape('listQuizzes', none),
    ]).toEqual([]);
  });

  it('listAttempts: an open attempt with a cursor and a finalized one', async () => {
    const { tx, service } = world();
    tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
    tx.lms_attempt_timing.findMany.mockResolvedValue([
      attemptRow(),
      attemptRow({
        id: SECOND_ATTEMPT,
        attempt_no: 2,
        status: 'submitted',
        final_at: new Date(),
      }),
    ]);
    const query = { organization_id: SCHOOL };
    const first = await service.listAttempts(
      TEACHER,
      QUIZ,
      { ...query, limit: 1 },
      SCOPE,
      TENANT,
    );
    const all = await service.listAttempts(TEACHER, QUIZ, query, SCOPE, TENANT);
    expect(first.next_cursor).toBe(ATTEMPT);
    expect(all.items.map((a) => a.final_at === null)).toEqual([true, false]);
    expect([
      ...shape('listAttempts', first),
      ...shape('listAttempts', all),
    ]).toEqual([]);
  });
});
