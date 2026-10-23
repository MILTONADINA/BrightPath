import { describe, expect, expectTypeOf, it } from 'vitest';
import type { fetchBorrowings } from '@/lib/api/library/books';

type BorrowingFilter = NonNullable<Parameters<typeof fetchBorrowings>[0]>;

describe('fetchBorrowings status filter', () => {
  it('accepts only the statuses the backend LibraryBorrowingStatus enum accepts', () => {
    // 'lost' is a readable row status but a 400 as a filter, so it must not type-check.
    expectTypeOf<BorrowingFilter['status']>().toEqualTypeOf<
      'borrowed' | 'returned' | 'overdue' | undefined
    >();
    expect(true).toBe(true);
  });
});
