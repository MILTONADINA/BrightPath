/**
 * F0436 — "Grade release silently treats the first 100 assessments as the whole term".
 *
 * `/grades/assessments` is a BARE array hard-capped at `take: 100`
 * (backend/src/grades/grades-assessments.service.ts) with no total/hasMore, so
 * the release screen read 100 rows as if they were the entire term.
 * `getTermAssessmentsForRelease` must now walk `/grades/assessments/list`
 * (which carries authoritative page metadata) to completion, and
 * `publishAssessments` must respect PublishAssessmentsDto's 100-id cap.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: vi.fn(),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import { principalPortalService } from '@/lib/api/principal-portal';

/** Distinctly tagged rows so a value from a wrong source cannot pass by luck. */
function makeAssessments(from: number, count: number, published: boolean) {
  return Array.from({ length: count }, (_, i) => ({
    id: `F0436-assessment-${String(from + i).padStart(3, '0')}`,
    name: `F0436 Assessment ${from + i}`,
    type: 'exam',
    max_marks: 100,
    due_date: null,
    is_published: published,
    created_at: '2026-01-01T00:00:00.000Z',
  }));
}

function pageEnvelope(rows: unknown[], page: number, total: number, limit = 100) {
  return {
    data: {
      data: rows,
      meta: { total, page, limit, hasMore: page * limit < total },
    },
  };
}

describe('principalPortalService.getTermAssessmentsForRelease (F0436)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---- REGRESSION ----
  it('walks every page of /grades/assessments/list and returns the whole term', async () => {
    const total = 250;
    mockGet.mockImplementation((_url: string, config: { params: { page: number } }) => {
      const page = config.params.page;
      const start = (page - 1) * 100;
      return Promise.resolve(
        pageEnvelope(makeAssessments(start, Math.min(100, total - start), false), page, total),
      );
    });

    const rows = await principalPortalService.getTermAssessmentsForRelease('tenant1', 'term-1');

    expect(rows.length).toBe(250);
    // The 101st and the last row are exactly the ones the 100-row cap dropped.
    expect(rows[100].id).toBe('F0436-assessment-100');
    expect(rows[249].id).toBe('F0436-assessment-249');
    expect(mockGet).toHaveBeenCalledTimes(3);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/grades/assessments/list', {
      params: { term_id: 'term-1', page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(3, '/grades/assessments/list', {
      params: { term_id: 'term-1', page: 3, limit: 100 },
    });
  });

  // ---- REGRESSION ----
  it('rejects instead of silently truncating when the response omits page metadata', async () => {
    // This is the exact shape of the old capped endpoint: a bare array.
    mockGet.mockResolvedValue({ data: makeAssessments(0, 100, false) });

    await expect(
      principalPortalService.getTermAssessmentsForRelease('tenant1', 'term-1'),
    ).rejects.toThrow(/page metadata/i);
  });

  // ---- PRESERVATION ----
  it('resolves a genuinely empty term to an empty list with a single request', async () => {
    mockGet.mockResolvedValue(pageEnvelope([], 1, 0));

    const rows = await principalPortalService.getTermAssessmentsForRelease('tenant1', 'term-1');

    expect(rows).toEqual([]);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  // ---- PRESERVATION ----
  it('fetches a small term (under the cap) in one request and keeps every field', async () => {
    mockGet.mockResolvedValue(pageEnvelope(makeAssessments(0, 3, true), 1, 3));

    const rows = await principalPortalService.getTermAssessmentsForRelease('tenant1', 'term-1');

    expect(rows.length).toBe(3);
    expect(rows[0]).toMatchObject({
      id: 'F0436-assessment-000',
      name: 'F0436 Assessment 0',
      is_published: true,
      max_marks: 100,
    });
    expect(mockGet).toHaveBeenCalledTimes(1);
  });
});

describe('principalPortalService.publishAssessments (F0436)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- REGRESSION ----
  it('splits a whole-term release into batches of at most 100 ids', async () => {
    const ids = makeAssessments(0, 250, false).map((a) => a.id);

    await principalPortalService.publishAssessments('tenant1', ids);

    expect(mockPatch).toHaveBeenCalledTimes(3);
    const sent = mockPatch.mock.calls.map(
      (call) => (call[1] as { assessmentIds: string[] }).assessmentIds,
    );
    expect(sent.map((batch) => batch.length)).toEqual([100, 100, 50]);
    // Nothing dropped, nothing duplicated, order preserved.
    expect(sent.flat()).toEqual(ids);
    expect(mockPatch.mock.calls.every((call) => call[0] === '/grades/assessments/publish')).toBe(true);
  });

  // ---- PRESERVATION ----
  it('sends a single request with the exact ids when the selection fits the cap', async () => {
    await principalPortalService.publishAssessments('tenant1', ['a1', 'a2']);

    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/grades/assessments/publish', {
      assessmentIds: ['a1', 'a2'],
    });
  });

  // ---- PRESERVATION (partial application must be reported, not swallowed) ----
  it('reports how many assessments were released before a mid-run failure', async () => {
    const ids = makeAssessments(0, 150, false).map((a) => a.id);
    mockPatch
      .mockResolvedValueOnce({ data: {} })
      .mockRejectedValueOnce(new Error('boom'));

    await expect(principalPortalService.publishAssessments('tenant1', ids)).rejects.toThrow(
      /released 100 of 150 assessments before failing/,
    );
    expect(mockPatch).toHaveBeenCalledTimes(2);
  });
});
