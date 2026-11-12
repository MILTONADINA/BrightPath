import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  correctLibraryLoss,
  recordLibraryLoss,
  reviewLibraryLoss,
  type CorrectLossInput,
  type LibraryLossDecision,
  type RecordLossInput,
} from '@/lib/api/library/losses';
import { LIBRARY_COPIES_KEY } from './useLibraryCopiesLicences';
import { LIBRARY_LOSS_RECORDS_KEY } from './useLibraryReads';

/**
 * FR-006 loss and damage mutations. Each changes copy custody, so the copy list
 * is re-read afterwards. None retries by itself.
 */
export function useRecordLibraryLoss() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { input: RecordLossInput; intentId: string }) => recordLibraryLoss(args.input, args.intentId),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: LIBRARY_COPIES_KEY }),
        client.invalidateQueries({ queryKey: LIBRARY_LOSS_RECORDS_KEY }),
      ]),
    retry: false,
  });
}

export function useReviewLibraryLoss() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { lossId: string; decision: LibraryLossDecision; intentId: string }) =>
      reviewLibraryLoss(args.lossId, args.decision, args.intentId),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: LIBRARY_COPIES_KEY }),
        client.invalidateQueries({ queryKey: LIBRARY_LOSS_RECORDS_KEY }),
      ]),
    retry: false,
  });
}

export function useCorrectLibraryLoss() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: { lossId: string; input: CorrectLossInput; intentId: string }) =>
      correctLibraryLoss(args.lossId, args.input, args.intentId),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: LIBRARY_COPIES_KEY }),
        client.invalidateQueries({ queryKey: LIBRARY_LOSS_RECORDS_KEY }),
      ]),
    retry: false,
  });
}
