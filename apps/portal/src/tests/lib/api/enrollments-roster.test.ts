/**
 * Class-roster completeness.
 *
 * GET /enrollments/class/:id/detailed applies a hard `take: 100` with no cursor
 * and no completeness metadata, so the attendance register (and the bulk grade
 * sheet, and the report-card generator) silently lost every student past the
 * hundredth. The roster loader must walk the paginating /enrollments endpoint to
 * exhaustion, and must FAIL rather than hand back a short list it cannot vouch
 * for.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { AxiosRequestConfig } from 'axios';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import { fetchAllTenantEnrollments, fetchClassRoster, fetchClassEnrollmentsWithDetails } from '@/lib/api/enrollments';

const mockGet = vi.mocked(backendApi.get);

const CLASS_ID = 'cs1';
const ROSTER_SIZE = 120;

const row = (i: number) => ({
  id: `enr-${i}`,
  student_id: `stu-${i}`,
  class_section_id: CLASS_ID,
  status: 'enrolled',
  students: {
    id: `stu-${i}`,
    first_name: 'Ada',
    last_name: `Student${i}`,
    admission_number: `ADM-${i}`,
  },
});

const allRows = Array.from({ length: ROSTER_SIZE }, (_, i) => row(i));

/**
 * Stands in for BOTH real handlers: the legacy detailed route (bare array, hard
 * cap of 100, no metadata) and the paginating list route (skip/take +
 * authoritative meta). A loader that still calls the legacy route therefore
 * observes exactly the production truncation.
 */
function serveBothHandlers() {
  mockGet.mockImplementation((url: string, config?: AxiosRequestConfig) => {
    if (url === `/enrollments/class/${CLASS_ID}/detailed`) {
      return Promise.resolve({ data: allRows.slice(0, 100) } as never);
    }
    if (url === '/enrollments') {
      const page = Number(config?.params?.page ?? 1);
      const limit = Number(config?.params?.limit ?? 25);
      const slice = allRows.slice((page - 1) * limit, page * limit);
      return Promise.resolve({
        data: {
          data: slice,
          meta: { total: allRows.length, page, limit, hasMore: page * limit < allRows.length },
        },
      } as never);
    }
    throw new Error(`unexpected GET ${url}`);
  });
}

describe('class roster completeness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockReset();
  });

  it('returns every enrolled student, not just the first server page', async () => {
    serveBothHandlers();

    const roster = await fetchClassEnrollmentsWithDetails(CLASS_ID, 'tenant-1');

    expect(roster).toHaveLength(ROSTER_SIZE);
    // The 20 longest-enrolled students are the ones the cap dropped.
    expect(roster.map((r) => r.student_id)).toContain('stu-119');
    expect(new Set(roster.map((r) => r.id)).size).toBe(ROSTER_SIZE);
  });

  it('walks the paginating endpoint page by page with the enrolled filter', async () => {
    serveBothHandlers();

    await fetchClassRoster(CLASS_ID);

    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/enrollments', {
      params: { classSectionId: CLASS_ID, status: 'enrolled', page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/enrollments', {
      params: { classSectionId: CLASS_ID, status: 'enrolled', page: 2, limit: 100 },
    });
    expect(mockGet).not.toHaveBeenCalledWith(
      `/enrollments/class/${CLASS_ID}/detailed`,
      expect.anything(),
    );
  });

  it('forwards a non-default status filter', async () => {
    serveBothHandlers();

    await fetchClassRoster(CLASS_ID, 'withdrawn');

    expect(mockGet).toHaveBeenNthCalledWith(1, '/enrollments', {
      params: { classSectionId: CLASS_ID, status: 'withdrawn', page: 1, limit: 100 },
    });
  });

  it('derives students.profiles.full_name so roster names never regress to N/A', async () => {
    serveBothHandlers();

    const roster = await fetchClassRoster(CLASS_ID);

    expect(roster[0].students?.profiles?.full_name).toBe('Ada Student0');
  });

  it('keeps a full_name the server already supplied', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [
          {
            ...row(0),
            students: { ...row(0).students, profiles: { full_name: 'Ada Lovelace' } },
          },
        ],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    } as never);

    const roster = await fetchClassRoster(CLASS_ID);

    expect(roster[0].students?.profiles?.full_name).toBe('Ada Lovelace');
  });

  // Same defect form on the tenant-wide list: GET /enrollments defaults to
  // limit 25, and the enrollments dashboard counts the rows it got back into
  // its Total/Active/Completed/Withdrawn cards.
  it('walks every page of the tenant-wide enrollment list', async () => {
    serveBothHandlers();

    const rows = await fetchAllTenantEnrollments();

    expect(rows).toHaveLength(ROSTER_SIZE);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/enrollments', {
      params: { page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/enrollments', {
      params: { page: 2, limit: 100 },
    });
  });

  it('throws instead of returning a roster whose completeness the server did not state', async () => {
    // A bare array carries no hasMore/total: the loader cannot tell a complete
    // roster from a capped one, so it must surface an error rather than seed a
    // register that looks legitimate.
    mockGet.mockResolvedValueOnce({ data: allRows.slice(0, 100) } as never);

    await expect(fetchClassRoster(CLASS_ID)).rejects.toThrow(/metadata/i);
  });
});
