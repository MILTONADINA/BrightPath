import type { PlatformPaymentRecord } from '../platform-payments/platform-payment-contract';
import { assertNotStranded } from '../platform-payments/platform-payment-failure';
import { PlatformPaymentError } from '../platform-payments/platform-payment-helper';
import type { PlatformSchoolQuote } from './platform-payment-api.ports';
import type { PlatformPaymentStatusDto } from './dto/platform-payment.dto';

/** The provider follows the quote's country; a caller never picks one. */
export const providerFor = (country: string): 'mpesa' | 'stripe' =>
  country === 'KE' ? 'mpesa' : 'stripe';

export function operatorActionRequired(
  row: PlatformPaymentRecord,
  now: Date,
): boolean {
  try {
    assertNotStranded(row, now);
    return false;
  } catch (error) {
    if (error instanceof PlatformPaymentError) return true;
    throw error;
  }
}

/** No tenant, school, merchant or provider reference leaves through this. */
export function statusView(
  paymentId: string,
  quote: PlatformSchoolQuote,
  row: PlatformPaymentRecord | null,
  now: Date,
  available: boolean,
): PlatformPaymentStatusDto {
  return {
    payment_id: paymentId,
    status: row?.status ?? 'not_started',
    provider: providerFor(quote.country),
    currency: quote.currency,
    amount_minor: quote.amountMinor,
    settlement: row?.settlement ?? null,
    reconciliation_required: row?.reconciliationRequired === true,
    operator_action_required: row ? operatorActionRequired(row, now) : false,
    available,
  };
}
