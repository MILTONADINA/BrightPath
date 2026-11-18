import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  assessLibraryFine,
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
  type AssessFineInput,
} from '@/lib/api/library/fines-appeals';

/**
 * FR-006 fine and appeal mutations. Each re-reads the obligation and appeal
 * lists (key prefix 'library-fines') afterwards. None retries by itself.
 */
const FINES_PREFIX = ['library-fines'] as const;
export function useAssessLibraryFine() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: AssessFineInput; intentId: string }) => assessLibraryFine(args.input, args.intentId),
    onSettled: () => client.invalidateQueries({ queryKey: FINES_PREFIX }),
    retry: false,
  });
}

export function useFileLibraryFineAppeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { fineId: string; reason: string; intentId: string }) =>
      fileLibraryFineAppeal(args.fineId, args.reason, args.intentId),
    onSettled: () => client.invalidateQueries({ queryKey: FINES_PREFIX }),
    retry: false,
  });
}

export function useDecideLibraryFineAppeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { appealId: string; outcome: 'upheld' | 'reversed'; reason: string; intentId: string }) =>
      decideLibraryFineAppeal(args.appealId, args.outcome, args.reason, args.intentId),
    onSettled: () => client.invalidateQueries({ queryKey: FINES_PREFIX }),
    retry: false,
  });
}
