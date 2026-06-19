// Pure partition helper for batchPromote, extracted so the service stays under
// the 200-line gate. Mirrors the single promote(), which filters
// status:'enrolled': only an ACTIVELY enrolled student may be promoted.
// Promoting a withdrawn/completed/graduated row would re-activate it AND create
// a duplicate active enrollment — so ineligible rows are reported per-item and
// only the enrolled subset is written.

export type PromotionResult = {
  enrollmentId: string;
  success: boolean;
  newEnrollmentId?: string;
  error?: string;
};

export interface PromotionPartition<T extends { id: string; status: string }> {
  eligible: T[];
  results: PromotionResult[];
}

/**
 * Split the caller-requested ids into eligible (existing + status==='enrolled')
 * and seed the per-item result envelope with not-found / not-enrolled outcomes.
 */
export function partitionPromotable<T extends { id: string; status: string }>(
  requestedIds: string[],
  existing: T[],
): PromotionPartition<T> {
  const existingMap = new Map(existing.map((e) => [e.id, e]));
  const results: PromotionResult[] = [];
  // envelope: intentional 200 — per-item outcome inside a batch-promotion
  // result; unmatched ids are reported as data, not an HTTP error.
  for (const id of requestedIds.filter((id) => !existingMap.has(id)))
    results.push({ enrollmentId: id, success: false, error: 'Not found' });
  for (const e of existing.filter((e) => e.status !== 'enrolled'))
    results.push({
      enrollmentId: e.id,
      success: false,
      error: 'Not in enrolled state',
    });
  const eligible = existing.filter((e) => e.status === 'enrolled');
  return { eligible, results };
}
