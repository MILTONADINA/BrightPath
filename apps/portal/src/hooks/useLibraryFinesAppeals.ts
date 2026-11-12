import { useMutation } from '@tanstack/react-query';
import {
  assessLibraryFine,
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
  type AssessFineInput,
} from '@/lib/api/library/fines-appeals';

/** FR-006 fine and appeal mutations. None retries by itself. */
export function useAssessLibraryFine() {
  return useMutation({
    mutationFn: (args: { input: AssessFineInput; intentId: string }) => assessLibraryFine(args.input, args.intentId),
    retry: false,
  });
}

export function useFileLibraryFineAppeal() {
  return useMutation({
    mutationFn: (args: { fineId: string; reason: string; intentId: string }) =>
      fileLibraryFineAppeal(args.fineId, args.reason, args.intentId),
    retry: false,
  });
}

export function useDecideLibraryFineAppeal() {
  return useMutation({
    mutationFn: (args: { appealId: string; outcome: 'upheld' | 'reversed'; reason: string; intentId: string }) =>
      decideLibraryFineAppeal(args.appealId, args.outcome, args.reason, args.intentId),
    retry: false,
  });
}
