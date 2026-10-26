import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import {
  LIBRARY_BORROWING_FILTER_STATUSES,
  fetchBorrowings,
  type LibraryBorrowingFilterStatus,
} from '@/lib/api/library/books';

type BorrowingFilter = NonNullable<Parameters<typeof fetchBorrowings>[0]>;

describe('fetchBorrowings status filter', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({
      data: { success: true, data: [], meta: { page: 1, limit: 100, hasMore: false } },
    });
  });

  it('accepts only the statuses the backend LibraryBorrowingStatus enum accepts', () => {
    // 'lost' is a readable row status but a 400 as a filter, so it must not type-check.
    expectTypeOf<BorrowingFilter['status']>().toEqualTypeOf<
      'borrowed' | 'returned' | 'overdue' | undefined
    >();
  });

  it('lists exactly the values of the backend enum', () => {
    const source = readFileSync(
      resolve(__dirname, '../../../../../../backend/src/library/library-query.enums.ts'),
      'utf8',
    );
    const body = /export enum LibraryBorrowingStatus \{([^}]*)\}/.exec(source)?.[1] ?? '';
    const values = [...body.matchAll(/=\s*'([^']+)'/g)].map((m) => m[1]);
    expect([...LIBRARY_BORROWING_FILTER_STATUSES].sort()).toEqual(values.sort());
    expect(values).not.toHaveLength(0);
  });

  it.each(LIBRARY_BORROWING_FILTER_STATUSES)('sends the supported status %s', async (status) => {
    await fetchBorrowings({ status });
    expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
      params: expect.objectContaining({ status }),
    });
  });

  it('refuses a status the backend rejects, before any request', async () => {
    const lost: string = 'lost';
    await expect(
      fetchBorrowings({ status: lost as LibraryBorrowingFilterStatus }),
    ).rejects.toThrow('Unsupported borrowing status filter.');
    expect(mockGet).not.toHaveBeenCalled();
  });
});
