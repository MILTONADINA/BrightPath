/**
 * FR-013 / FR-021 (BP-PAYMENT-ACCESSIBLE-UX-001, BP-FINANCE-DUE-POLICY-001):
 * the one rule set every collection screen uses to label a payment.
 *
 * - Only a server-reported state is ever shown; client state (a click, a
 *   redirect, an offline draft, a local timer) never yields "settled" or
 *   "failed".
 * - A timeout, lost response, offline state or `indeterminate`/`reserved`
 *   server state reads "reconciliation pending" and offers no charge action.
 * - "Settled" requires both the server state `settled` and a ledger
 *   settlement fact id; otherwise it is still pending.
 * - An overdue label appears only when the backend returned an approved
 *   due-policy consequence; no restriction is ever rendered by the portal.
 * - Nothing scores a payer's means or judges their payment history.
 */
import type {
  DuePolicyConsequence,
  ProviderIntentState,
} from './collection-types';

/** What the transport, not the server, knows about the last exchange. */
export type TransportCondition = 'ok' | 'timeout' | 'lost_response' | 'offline';

export type PaymentDisplayKind =
  | 'reconciliation_pending'
  | 'reserved'
  | 'settled'
  | 'failed'
  | 'unknown';

export interface PaymentDisplayInput {
  serverState: ProviderIntentState | null | undefined;
  ledgerSettlementId?: string | null;
  transport?: TransportCondition;
  /** True when the value came from a local/offline draft, not the server. */
  fromClientDraft?: boolean;
  duePolicyConsequence?: DuePolicyConsequence | null;
}

export interface PaymentDisplay {
  kind: PaymentDisplayKind;
  label: string;
  /** Plain guidance for shared-device, low-literacy readers. */
  guidance: string;
  /** Always false: no screen in this feature offers a new or retried charge. */
  offersChargeAction: false;
  overdueLabel: string | null;
}

const PENDING: Omit<PaymentDisplay, 'overdueLabel'> = {
  kind: 'reconciliation_pending',
  label: 'Reconciliation pending',
  guidance:
    'We are checking this payment. This can take a few minutes. Do not pay again.',
  offersChargeAction: false,
};

function overdueLabelFor(
  consequence: DuePolicyConsequence | null | undefined,
): string | null {
  if (
    consequence &&
    consequence.approved === true &&
    consequence.kind === 'overdue_label' &&
    typeof consequence.due_policy_version_id === 'string' &&
    consequence.due_policy_version_id.length > 0
  ) {
    return "Past the due date under the school's approved fee policy";
  }
  return null;
}

export function derivePaymentDisplay(input: PaymentDisplayInput): PaymentDisplay {
  const overdueLabel = overdueLabelFor(input.duePolicyConsequence);
  const transport = input.transport ?? 'ok';
  if (input.fromClientDraft || transport !== 'ok') {
    return { ...PENDING, overdueLabel };
  }
  switch (input.serverState) {
    case 'settled':
      if (typeof input.ledgerSettlementId === 'string' && input.ledgerSettlementId.length > 0) {
        return {
          kind: 'settled',
          label: 'Settled',
          guidance: 'This payment is recorded in the school ledger.',
          offersChargeAction: false,
          overdueLabel,
        };
      }
      return { ...PENDING, overdueLabel };
    case 'failed':
      return {
        kind: 'failed',
        label: 'Not completed',
        guidance:
          'The provider reported that this payment did not complete. Ask the school office before paying again.',
        offersChargeAction: false,
        overdueLabel,
      };
    case 'reserved':
      return {
        kind: 'reserved',
        label: 'Waiting for the provider',
        guidance:
          'This payment has been started and is waiting for the provider. Do not pay again.',
        offersChargeAction: false,
        overdueLabel,
      };
    case 'indeterminate':
      return { ...PENDING, overdueLabel };
    default:
      return {
        kind: 'unknown',
        label: 'Status unavailable',
        guidance: 'We cannot show this status right now. Do not pay again; ask the school office.',
        offersChargeAction: false,
        overdueLabel,
      };
  }
}
