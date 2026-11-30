/**
 * FR-021: what the payer sees, decided from the server record alone.
 * - The amount is the wire decimal string with its wire currency, formatted by
 *   grouping digits only (never parsed to a number, never rounded).
 * - The wire carries no ledger settlement fact id, so "settled" is never
 *   claimed here: derivePaymentDisplay keeps it pending without that fact.
 * - A timeout, lost response or offline state reads reconciliation pending,
 *   never paid and never failed.
 * - No timing, hardship, overdue or history field is read.
 */
import { formatCollectionMoney, moneyAccessibleName } from '../collection-money';
import {
  derivePaymentDisplay,
  type PaymentDisplayKind,
  type TransportCondition,
} from '../provider-status';
import type { PayerIntentWire } from './payer-intent-api';

export interface PayerView {
  kind: PaymentDisplayKind;
  /** Null until a server record has been read; nothing is invented. */
  amountText: string | null;
  amountName: string | null;
}

export function buildPayerView(
  intent: PayerIntentWire | null,
  transport: TransportCondition,
  locale?: string,
): PayerView {
  const display = derivePaymentDisplay({
    serverState: intent?.state ?? null,
    ledgerSettlementId: null,
    transport,
  });
  if (!intent) return { kind: display.kind, amountText: null, amountName: null };
  const money = { amount: intent.reserved_amount, currency: intent.currency };
  return {
    kind: display.kind,
    amountText: formatCollectionMoney(money, locale),
    amountName: moneyAccessibleName(money),
  };
}
