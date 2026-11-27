import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';

/**
 * Binds the replayed intent to the exact completion payload (FR-010 pattern).
 * The structured findings and the superseded completion are added to the
 * fingerprint only when present, so a completion recorded before they existed
 * keeps the digest it was stored with. A correction uses its own namespace.
 */
export function completionDigest(
  requestId: string,
  dto: CompleteWorkOrderDto,
  supersedesCompletionId?: string,
): string {
  return idempotencyFingerprint(
    supersedesCompletionId
      ? 'maintenance.work-order.completion-correction'
      : 'maintenance.work-order.completion',
    {
      requestId,
      ...(supersedesCompletionId ? { supersedesCompletionId } : {}),
      workOrderVersion: dto.workOrderVersion,
      performerRef: dto.performerRef,
      performedAt: dto.performedAt,
      findings: dto.findings ?? null,
      ...(dto.findingsDetail ? { findingsDetail: dto.findingsDetail } : {}),
      costAmount: dto.cost.amount,
      costCurrency: dto.cost.currency,
      financeRef: dto.financeRef,
      inspectionRef: dto.inspectionRef,
      nextDueRule: dto.nextDueRule,
    },
  );
}
