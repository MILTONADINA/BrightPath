/**
 * Keyset list reader for GET /academic/years, /programs,
 * /subjects/option-groups and /subjects/enrollments/student/:id
 * (ledger academic-12..15).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  ACADEMIC_LIST_MAX_PAGES,
  AcademicListPageCapError,
  AcademicListShapeError,
  fetchAcademicYearRows,
  fetchAcademicProgramRows,
  fetchSubjectOptionGroupRows,
  fetchStudentSubjectEnrollmentRows,
} from '@/lib/api/academic-list-pages';

const page = (data: unknown[], nextCursor: string | null = null) => ({
  data: {
    data,
    meta: { total: data.length, limit: 100, hasMore: nextCursor !== null, nextCursor },
  },
});

interface Case {
  id: string;
  name: string;
  path: string;
  params: Record<string, unknown>;
  read: () => Promise<unknown[]>;
}

const STUDENT = '11111111-1111-4111-8111-111111111111';

const CASES: Case[] = [
  {
    id: 'academic-12',
    name: 'years',
    path: '/academic/years',
    params: {},
    read: () => fetchAcademicYearRows<{ id: string }>(),
  },
  {
    id: 'academic-13',
    name: 'programs',
    path: '/academic/programs',
    params: {},
    read: () => fetchAcademicProgramRows<{ id: string }>(),
  },
  {
    id: 'academic-14',
    name: 'option groups',
    path: '/academic/subjects/option-groups',
    params: {},
    read: () => fetchSubjectOptionGroupRows<{ id: string }>(),
  },
  {
    id: 'academic-15',
    name: 'enrollments',
    path: `/academic/subjects/enrollments/student/${STUDENT}`,
    params: {},
    read: () => fetchStudentSubjectEnrollmentRows<{ id: string }>(STUDENT),
  },
];

describe.each(CASES)('$id $name', ({ id, name, path, params, read }) => {
  beforeEach(() => mockGet.mockReset());

  it(`${id} ${name}: a single page returns its data`, async () => {
    mockGet.mockResolvedValueOnce(page([{ id: 'a' }, { id: 'b' }]));
    await expect(read()).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith(path, { params: { ...params, limit: 100 } });
  });

  it(`${id} ${name}: two pages are followed via nextCursor`, async () => {
    mockGet
      .mockResolvedValueOnce(page([{ id: 'a' }], 'cursor-1'))
      .mockResolvedValueOnce(page([{ id: 'b' }]));
    await expect(read()).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(2, path, {
      params: { ...params, limit: 100, after: 'cursor-1' },
    });
  });

  it(`${id} ${name}: a malformed body errors instead of returning []`, async () => {
    for (const body of [null, [], { data: [] }, { meta: {} }, page([], 'x').data.meta]) {
      mockGet.mockResolvedValueOnce({ data: body });
      await expect(read()).rejects.toBeInstanceOf(AcademicListShapeError);
    }
    mockGet.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, limit: 100, hasMore: true, nextCursor: null } },
    });
    await expect(read()).rejects.toBeInstanceOf(AcademicListShapeError);
  });

  it(`${id} ${name}: the page cap errors instead of truncating`, async () => {
    mockGet.mockResolvedValue(page([{ id: 'a' }], 'more'));
    await expect(read()).rejects.toBeInstanceOf(AcademicListPageCapError);
    expect(mockGet).toHaveBeenCalledTimes(ACADEMIC_LIST_MAX_PAGES);
  });
});

describe('academic-13 programs: organization filter', () => {
  beforeEach(() => mockGet.mockReset());

  it('academic-13 programs: forwards organizationId on every page', async () => {
    mockGet
      .mockResolvedValueOnce(page([{ id: 'a' }], 'c1'))
      .mockResolvedValueOnce(page([{ id: 'b' }]));
    await fetchAcademicProgramRows('org-1');
    expect(mockGet).toHaveBeenNthCalledWith(2, '/academic/programs', {
      params: { organizationId: 'org-1', limit: 100, after: 'c1' },
    });
  });
});
