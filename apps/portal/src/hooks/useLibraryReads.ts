import { useInfiniteQuery } from '@tanstack/react-query';
import type { LibraryPage } from '@/lib/api/library/library-request';
import {
  fetchAllocationsPage,
  fetchCopyCustodyPage,
  fetchFineAppealsPage,
  fetchFineObligationsPage,
  fetchLossRecordsPage,
  type LibraryAllocation,
  type LibraryCustodyTransition,
  type LibraryFineAppealRead,
  type LibraryFineObligation,
  type LibraryLossRecord,
} from '@/lib/api/library/reads';

/**
 * FR-006 cursor-paged reads. Keys sit under the screen's existing prefixes so
 * the mutations that already invalidate them re-read these lists too. None
 * retries by itself: a failure is shown with its request id.
 */
export const LIBRARY_LOSS_RECORDS_KEY = ['library-losses'] as const;
export const LIBRARY_FINE_OBLIGATIONS_KEY = ['library-fines', 'obligations'] as const;
export const LIBRARY_FINE_APPEALS_KEY = ['library-fines', 'appeals'] as const;
export const LIBRARY_ALLOCATIONS_KEY = ['library-reservations', 'allocations'] as const;

function usePaged<T>(key: readonly unknown[], fetchPage: (cursor: string | null) => Promise<LibraryPage<T>>, enabled = true) {
  return useInfiniteQuery<LibraryPage<T>, Error>({
    queryKey: key,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchPage(typeof pageParam === 'string' ? pageParam : null),
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    retry: false,
  });
}

export const useLibraryLossRecords = () => usePaged<LibraryLossRecord>(LIBRARY_LOSS_RECORDS_KEY, fetchLossRecordsPage);

export const useLibraryFineObligations = () =>
  usePaged<LibraryFineObligation>(LIBRARY_FINE_OBLIGATIONS_KEY, fetchFineObligationsPage);

export const useLibraryFineAppeals = () => usePaged<LibraryFineAppealRead>(LIBRARY_FINE_APPEALS_KEY, fetchFineAppealsPage);

/** Active reservations only: cancelled and expired ones cannot be cancelled again. */
export const useLibraryActiveAllocations = () =>
  usePaged<LibraryAllocation>([...LIBRARY_ALLOCATIONS_KEY, 'active'], (cursor) => fetchAllocationsPage(cursor, 'active'));

/** Custody history of one copy; idle until a copy is chosen. */
export const useLibraryCopyCustody = (copyId: string | null) =>
  usePaged<LibraryCustodyTransition>(['library-copies', 'custody', copyId], (cursor) => fetchCopyCustodyPage(copyId ?? '', cursor), copyId !== null);
