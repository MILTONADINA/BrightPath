/**
 * FR-028 (BP-PAYMENT-REVERSAL-001) request-form fields, validation and the
 * mapping to the declared FinanceLedgerReversalRequestDto body. The checks
 * mirror the DTO (UUID ids, exact two-place money, ISO 4217 currency, a 3-500
 * character reason) so a malformed request is refused before sending; the
 * server stays authoritative.
 */
import { isLedgerMoney, type ReversalRequestInput } from './collection-reversal-api';
import { isCurrencyCode } from './collection-money';
import { isUuid } from './collection-ids';

export type ReversalFields = {
  settlementId: string;
  amount: string;
  currency: string;
  reason: string;
  unwindObligation: string;
  unwindAmount: string;
};

export const emptyReversalFields = (settlementId: string): ReversalFields => ({
  settlementId,
  amount: '',
  currency: '',
  reason: '',
  unwindObligation: '',
  unwindAmount: '',
});

/** Returns the first validation message, or null when the fields are sendable. */
export function reversalFieldError(f: ReversalFields): string | null {
  if (!isUuid(f.settlementId)) return 'Enter the settlement ID as a UUID.';
  if (!isLedgerMoney(f.amount)) return 'Enter the amount with two decimal places, for example 500.00.';
  if (!isCurrencyCode(f.currency.trim())) return 'Enter the three-letter currency code of the payment.';
  const reason = f.reason.trim();
  if (reason.length < 3 || reason.length > 500) return 'Give a reason of 3 to 500 characters.';
  const unwindGiven = Boolean(f.unwindObligation.trim() || f.unwindAmount.trim());
  if (unwindGiven && !isUuid(f.unwindObligation)) return 'Enter the fee to unwind as a UUID.';
  if (unwindGiven && !isLedgerMoney(f.unwindAmount)) {
    return 'Enter the unwind amount with two decimal places.';
  }
  return null;
}

/** The request body; `unwind` is sent only when the operator names a line. */
export function toReversalInput(f: ReversalFields): ReversalRequestInput {
  const input: ReversalRequestInput = {
    settlement_id: f.settlementId.trim(),
    amount: f.amount.trim(),
    currency: f.currency.trim(),
    reason: f.reason.trim(),
  };
  if (f.unwindObligation.trim()) {
    input.unwind = [{ obligation_id: f.unwindObligation.trim(), amount: f.unwindAmount.trim() }];
  }
  return input;
}
