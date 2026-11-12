import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';

/** Binds the replayed intent to the exact completion payload (FR-010 pattern). */
export function completionDigest(
  requestId: string,
  dto: CompleteWorkOrderDto,
): string {
  return idempotencyFingerprint('maintenance.work-order.completion', {
    requestId,
    workOrderVersion: dto.workOrderVersion,
    performerRef: dto.performerRef,
    performedAt: dto.performedAt,
    findings: dto.findings ?? null,
    costAmount: dto.cost.amount,
    costCurrency: dto.cost.currency,
    financeRef: dto.financeRef,
    inspectionRef: dto.inspectionRef,
    nextDueRule: dto.nextDueRule,
  });
}
