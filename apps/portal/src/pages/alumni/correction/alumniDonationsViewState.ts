/**
 * Feature 41 FR-005 / FR-006 for the Alumni Donations screen.
 *
 * - The donations list: a failed read is error with re-read (or its side
 *   state by registered code); only a settled rows array is proof of the list.
 * - The summary figures: they render only once every summary read settled;
 *   while pending they show loading, never zero; a failed summary read is an
 *   error, never "0 donations" or "0 alumni".
 */
import { listQueryViewState, viewDescriptor, type UxOutcome } from '@/components/states/view-state';

export function donationsListView(q: { isPending: boolean; error: unknown; data: unknown }): UxOutcome {
  return listQueryViewState({
    requested: true,
    pending: q.isPending,
    error: q.error,
    items: Array.isArray(q.data) ? q.data : null,
    complete: Array.isArray(q.data) ? true : null,
  });
}

export function donationSummaryView(
  reads: ReadonlyArray<{ isPending: boolean; error: unknown; data: unknown }>,
): UxOutcome {
  const failed = reads.find((r) => r.error !== null && r.error !== undefined);
  if (failed) {
    return listQueryViewState({ requested: true, pending: false, error: failed.error, items: null, complete: null });
  }
  if (reads.some((r) => r.isPending || r.data === undefined || r.data === null)) {
    return listQueryViewState({ requested: true, pending: true, error: null, items: null, complete: null });
  }
  return { ...viewDescriptor('current'), outcome: 'current' };
}
