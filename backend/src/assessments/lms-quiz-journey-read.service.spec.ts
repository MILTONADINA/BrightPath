import { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import {
  assertLmsSchoolInScope,
  lmsQuizNotFound,
  toAttemptDto,
} from './lms-quiz-journey.helper';
import { listLiveQuizAssignments } from './lms-quiz-journey-publish.helper';
import { assertStaffAuthority } from './lms-quiz-journey-attempt.helper';

jest.mock('./lms-quiz-journey.helper', () => ({
  LMS_ATTEMPT_SELECT: { id: true },
  assertLmsSchoolInScope: jest.fn(),
  lmsQuizNotFound: jest.fn(() => new Error('quiz not found')),
  toAttemptDto: jest.fn((r: { id: string }) => ({ attempt: r.id })),
}));
jest.mock('./lms-quiz-journey-publish.helper', () => ({
  listLiveQuizAssignments: jest.fn(),
}));
jest.mock('./lms-quiz-journey-attempt.helper', () => ({
  assertStaffAuthority: jest.fn(),
}));

describe('LmsQuizJourneyReadService', () => {
  const pubs = { findMany: jest.fn(), findFirst: jest.fn() };
  const timing = { findMany: jest.fn() };
  const prisma = { lms_quiz_publications: pubs, lms_attempt_timing: timing };
  const grants = { g: 1 };
  const svc = new LmsQuizJourneyReadService(prisma as never, grants as never);
  const scope = { tenantWide: false, organizationIds: ['s1'] } as never;
  const d = (s: string) => new Date(s);

  beforeEach(() => {
    jest.clearAllMocks();
    (lmsQuizNotFound as jest.Mock).mockImplementation(
      () => new Error('quiz not found'),
    );
  });

  describe('listQuizzes', () => {
    it('returns an empty page when the actor has no live assignments', async () => {
      (listLiveQuizAssignments as jest.Mock).mockResolvedValue([]);
      await expect(
        svc.listQuizzes('u1', { organization_id: 's1' } as never, scope, 't1'),
      ).resolves.toEqual({
        items: [],
        next_cursor: null,
      });
      expect(assertLmsSchoolInScope).toHaveBeenCalledWith(scope, 's1');
      expect(listLiveQuizAssignments).toHaveBeenCalledWith(
        prisma,
        't1',
        's1',
        'u1',
        expect.any(Date),
      );
      expect(pubs.findMany).not.toHaveBeenCalled();
    });

    it('scopes publications to tenant, school and assignments and pages by id', async () => {
      (listLiveQuizAssignments as jest.Mock).mockResolvedValue([
        { class_section_id: 'c1', subject_id: 'sub1' },
        { class_section_id: 'c2', subject_id: 'sub2' },
      ]);
      const row = (id: string) => ({
        id,
        quiz_id: `q-${id}`,
        version_no: 2,
        window_opens_at: d('2026-01-01T00:00:00Z'),
        window_closes_at: d('2026-01-02T00:00:00Z'),
      });
      pubs.findMany.mockResolvedValue([row('p1'), row('p2'), row('p3')]);
      const out = await svc.listQuizzes(
        'u1',
        { organization_id: 's1', limit: 2, after: 'p0' } as never,
        scope,
        't1',
      );
      expect(pubs.findMany.mock.calls[0][0]).toMatchObject({
        where: {
          tenant_id: 't1',
          organization_id: 's1',
          OR: [
            { class_section_id: 'c1', subject_id: 'sub1' },
            { class_section_id: 'c2', subject_id: 'sub2' },
          ],
          id: { gt: 'p0' },
        },
        orderBy: { id: 'asc' },
        take: 3,
      });
      expect(out.next_cursor).toBe('p2');
      expect(out.items).toEqual([
        {
          quiz_id: 'q-p1',
          publication_id: 'p1',
          version_no: 2,
          window_opens_at: '2026-01-01T00:00:00.000Z',
          window_closes_at: '2026-01-02T00:00:00.000Z',
        },
        {
          quiz_id: 'q-p2',
          publication_id: 'p2',
          version_no: 2,
          window_opens_at: '2026-01-01T00:00:00.000Z',
          window_closes_at: '2026-01-02T00:00:00.000Z',
        },
      ]);
    });

    it('defaults to 25 rows, no cursor filter, and a null cursor on the last page', async () => {
      (listLiveQuizAssignments as jest.Mock).mockResolvedValue([
        { class_section_id: 'c1', subject_id: 's' },
      ]);
      pubs.findMany.mockResolvedValue([]);
      const out = await svc.listQuizzes(
        'u1',
        { organization_id: 's1' } as never,
        scope,
        't1',
      );
      expect(pubs.findMany.mock.calls[0][0].take).toBe(26);
      expect(pubs.findMany.mock.calls[0][0].where).not.toHaveProperty('id');
      expect(out).toEqual({ items: [], next_cursor: null });
    });
  });

  describe('listAttempts', () => {
    const publication = {
      id: 'pub1',
      class_section_id: 'c1',
      subject_id: 'sub1',
    };

    it('404s when the publication is not in the actor school', async () => {
      pubs.findFirst.mockResolvedValue(null);
      await expect(
        svc.listAttempts(
          'u1',
          'q1',
          { organization_id: 's1' } as never,
          scope,
          't1',
        ),
      ).rejects.toThrow('quiz not found');
      expect(assertStaffAuthority).not.toHaveBeenCalled();
      expect(timing.findMany).not.toHaveBeenCalled();
    });

    it('checks staff authority then reads tenant+school+publication scoped attempts', async () => {
      pubs.findFirst.mockResolvedValue(publication);
      timing.findMany.mockResolvedValue([{ id: 'a1' }, { id: 'a2' }]);
      const out = await svc.listAttempts(
        'u1',
        'q1',
        { organization_id: 's1', version: 3, after: 'a0', limit: 1 } as never,
        scope,
        't1',
      );
      expect(pubs.findFirst.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        organization_id: 's1',
        quiz_id: 'q1',
        version_no: 3,
      });
      expect(assertStaffAuthority).toHaveBeenCalledWith(
        prisma,
        grants,
        'lms.quiz.attempts_read',
        't1',
        's1',
        'u1',
        publication,
      );
      expect(timing.findMany.mock.calls[0][0]).toMatchObject({
        where: {
          tenant_id: 't1',
          organization_id: 's1',
          publication_id: 'pub1',
          id: { gt: 'a0' },
        },
        take: 2,
      });
      expect(out).toEqual({ items: [{ attempt: 'a1' }], next_cursor: 'a1' });
      expect(toAttemptDto).toHaveBeenCalledWith({ id: 'a1' }, expect.any(Date));
    });

    it('uses the latest version by default and a null cursor when the page fits', async () => {
      pubs.findFirst.mockResolvedValue(publication);
      timing.findMany.mockResolvedValue([{ id: 'a1' }]);
      const out = await svc.listAttempts(
        'u1',
        'q1',
        { organization_id: 's1' } as never,
        scope,
        't1',
      );
      expect(pubs.findFirst.mock.calls[0][0].where).not.toHaveProperty(
        'version_no',
      );
      expect(pubs.findFirst.mock.calls[0][0].orderBy).toEqual({
        version_no: 'desc',
      });
      expect(timing.findMany.mock.calls[0][0].take).toBe(26);
      expect(out.next_cursor).toBeNull();
    });
  });
});
