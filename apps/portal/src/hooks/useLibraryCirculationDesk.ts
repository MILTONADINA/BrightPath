import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cancelLibraryReservation,
  commitLibraryLoan,
  reserveLibraryAllocation,
  returnLibraryLoan,
  type CommitLoanInput,
  type LibraryReturnResult,
  type ReserveInput,
} from '@/lib/api/library/circulation-desk';
import { LIBRARY_COPIES_KEY } from './useLibraryCopiesLicences';
import { LIBRARY_ALLOCATIONS_KEY } from './useLibraryReads';

/** FR-006 desk mutations. None retries by itself; the librarian decides. */
export function useCommitLibraryLoan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: CommitLoanInput; intentId: string }) =>
      commitLibraryLoan(args.input, args.intentId),
    // A loan bumps the copy custody version, so the copy list must be re-read.
    onSettled: () => client.invalidateQueries({ queryKey: LIBRARY_COPIES_KEY }),
    retry: false,
  });
}

export interface LibraryDeskReturn extends LibraryReturnResult {
  /** The same loan was already returned from this desk session. */
  replay: boolean;
}

/**
 * The server answers a second return of a loan with the first result, so the
 * desk remembers which loans it returned in this session and names a repeat as
 * "already returned" rather than as a new return.
 */
export function useReturnLibraryLoan() {
  const returned = useRef(new Set<string>());
  return useMutation({
    mutationFn: async (args: {
      borrowingId: string;
      conditionDisputed: boolean;
      intentId: string;
    }): Promise<LibraryDeskReturn> => {
      const replay = returned.current.has(args.borrowingId);
      const result = await returnLibraryLoan(args.borrowingId, args.conditionDisputed, args.intentId);
      returned.current.add(args.borrowingId);
      return { ...result, replay };
    },
    retry: false,
  });
}

export function useReserveLibraryAllocation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: ReserveInput; intentId: string }) =>
      reserveLibraryAllocation(args.input, args.intentId),
    onSettled: () => client.invalidateQueries({ queryKey: LIBRARY_ALLOCATIONS_KEY }),
    retry: false,
  });
}

export function useCancelLibraryReservation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; intentId: string }) => cancelLibraryReservation(args.id, args.intentId),
    onSettled: () => client.invalidateQueries({ queryKey: LIBRARY_ALLOCATIONS_KEY }),
    retry: false,
  });
}
