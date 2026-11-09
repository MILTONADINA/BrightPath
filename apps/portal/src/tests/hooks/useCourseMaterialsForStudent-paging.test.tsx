/**
 * Consumer paging for GET /academic/materials/by-courses.
 *
 * The backend returns a page envelope { data, meta }. A partial page must never
 * be presented as the complete list: the hook has to expose hasNextPage and load
 * the following page with meta.nextCursor until hasMore is false.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: mockGet },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), log: vi.fn(), warn: vi.fn() },
}));

import { fetchCourseMaterialsForStudent } from '@/lib/api/students/pages-extended';
import { useCourseMaterialsForStudent } from '@/hooks/useStudents/pages';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const m1 = { id: 'm1', title: 'Week 1' };
const m2 = { id: 'm2', title: 'Week 2' };

describe('course materials by-courses paging (consumer)', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('fetchCourseMaterialsForStudent returns the server envelope and forwards the cursor', async () => {
    const page = {
      data: [m1],
      meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'cursor-2' },
    };
    mockGet.mockResolvedValueOnce({ data: page });

    const result = await fetchCourseMaterialsForStudent(['c1'], 't1', 'cursor-1');

    expect(mockGet).toHaveBeenCalledWith('/academic/materials/by-courses', {
      params: { courseIds: 'c1', after: 'cursor-1' },
    });
    expect(result).toEqual(page);
  });

  it('exposes hasNextPage and loads the next page with its cursor before presenting the list as complete', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [m1],
          meta: { total: 2, limit: 100, hasMore: true, nextCursor: 'cursor-2' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [m2],
          meta: { total: 2, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const { result } = renderHook(
      () => useCourseMaterialsForStudent(['c1'], 't1'),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([m1]);
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockGet).toHaveBeenLastCalledWith('/academic/materials/by-courses', {
      params: { courseIds: 'c1', after: 'cursor-2' },
    });
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
    expect(result.current.data).toEqual([m1, m2]);
  });
});
