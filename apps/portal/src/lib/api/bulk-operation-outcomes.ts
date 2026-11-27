export interface BulkItemOutcome {
  requestedId: string;
  status: 'succeeded' | 'failed';
  reason?: string;
}

export interface BulkOperationResult {
  success: number;
  failed: number;
  outcomes: BulkItemOutcome[];
}

export function summarizeBulkOutcomes(
  requestedIds: string[],
  failures: ReadonlyMap<string, string>,
): BulkOperationResult {
  const outcomes = requestedIds.map((requestedId) => {
    const reason = failures.get(requestedId);
    return reason === undefined
      ? { requestedId, status: 'succeeded' as const }
      : { requestedId, status: 'failed' as const, reason };
  });
  const failed = outcomes.filter((outcome) => outcome.status === 'failed').length;
  return { success: outcomes.length - failed, failed, outcomes };
}
