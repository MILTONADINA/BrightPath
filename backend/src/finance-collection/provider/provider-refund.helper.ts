import type {
  AdmittedOperation,
  ProviderAdmissionService,
} from './provider-admission.service';
import { PROVIDER_ROW } from './provider-admission.service';

/**
 * Provider refund states. `indeterminate` is the state of every dispatched
 * refund until an authenticated provider outcome is recorded as a ledger
 * fact; there is deliberately no `succeeded` or `paid` state here.
 */
export type ProviderRefundState =
  | 'requested'
  | 'approved'
  | 'indeterminate'
  | 'failed_no_effect'
  | 'reconciled';

/**
 * FR-027 (BP-BLUEPRINT-0450-AC-001): a refund through a provider needs its
 * OWN `refund` admission for the operation and the refund requirement row.
 * An inbound-collection, payout or recurring-mandate admission never admits
 * a refund, and the empty register denies every refund (deny by default).
 */
export function requireProviderRefundAdmission(
  admissions: Pick<ProviderAdmissionService, 'require'>,
  catalogueOperationId: string,
): AdmittedOperation {
  return admissions.require(catalogueOperationId, 'refund', [
    PROVIDER_ROW.REFUND,
  ]);
}

/**
 * Dispatch one approved refund to the admitted adapter. A provider answer
 * that accepts the request is NOT success: the refund stays `indeterminate`
 * until an authenticated outcome is reconciled. A thrown error or timeout is
 * an unknown outcome and also stays `indeterminate` (never retried as a new
 * effect). Only an answer proving no effect can occur is `failed_no_effect`.
 */
export async function dispatchProviderRefund(
  admitted: AdmittedOperation,
  request: { effect_id: string; amount: string; currency: string },
): Promise<{ state: ProviderRefundState; provider_reference: string | null }> {
  if (admitted.admission.kind !== 'refund') {
    return { state: 'failed_no_effect', provider_reference: null };
  }
  if (request.currency !== admitted.admission.currency) {
    return { state: 'failed_no_effect', provider_reference: null };
  }
  try {
    const outcome = await admitted.adapter.initiate({
      admission: admitted.admission,
      effect_id: request.effect_id,
      amount: request.amount,
      currency: request.currency,
    });
    if (outcome.kind === 'rejected_no_effect') {
      return { state: 'failed_no_effect', provider_reference: null };
    }
    return {
      state: 'indeterminate',
      provider_reference: outcome.provider_reference,
    };
  } catch {
    return { state: 'indeterminate', provider_reference: null };
  }
}
