import { Logger } from '@nestjs/common';
import { providerAxios } from '../common/provider-http-deadline.helper';

const STRIPE_REQUEST_TIMEOUT_MS = 15000;

export type ExpectedStripePendingIntent = {
  invoiceId: string;
  // justified: authenticated Stripe minor-unit integer, compared only after
  // Number.isSafeInteger and produced by exactStripeChargeAmount at runtime.
  amountMinor: number; // justified: exact integer provider minor units, never major-unit money
  currency: string;
  livemode: boolean;
};

function matchesExpectedIntent(
  data: Record<string, unknown>,
  paymentIntentId: string,
  expected: ExpectedStripePendingIntent,
): boolean {
  const metadata =
    data.metadata &&
    typeof data.metadata === 'object' &&
    !Array.isArray(data.metadata)
      ? (data.metadata as Record<string, unknown>)
      : {};
  return (
    data.id === paymentIntentId &&
    Number.isSafeInteger(data.amount) &&
    data.amount === expected.amountMinor &&
    data.currency === expected.currency.toLowerCase() &&
    data.livemode === expected.livemode &&
    metadata.invoice_id === expected.invoiceId
  );
}

/**
 * Re-fetch an existing PaymentIntent so a replay returns the same client secret.
 * Only a provider-confirmed cancelled intent may fall through to a fresh
 * reservation. An indeterminate lookup fails closed: a network/auth outage is
 * not evidence that the original intent stopped being chargeable.
 */
export async function fetchStripePendingIntent(
  secretKey: string,
  paymentIntentId: string,
  expected: ExpectedStripePendingIntent,
  logger: Pick<Logger, 'warn'>,
  onProviderCancelled?: () => Promise<void>,
): Promise<{ clientSecret: string; paymentIntentId: string } | null> {
  try {
    const res = await providerAxios.get(
      `https://api.stripe.com/v1/payment_intents/${paymentIntentId}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
        timeout: STRIPE_REQUEST_TIMEOUT_MS,
      },
    );
    const data = res.data as Record<string, unknown>;
    if (!matchesExpectedIntent(data, paymentIntentId, expected)) {
      logger.warn(
        `Stripe PaymentIntent ${paymentIntentId} returned contradictory state on idempotent re-initiate; refusing mutation or duplicate intent`,
      );
      return { clientSecret: '', paymentIntentId: '' };
    }
    if (data.status === 'canceled') {
      await onProviderCancelled?.();
      return null;
    }
    if (typeof data.client_secret !== 'string' || !data.client_secret) {
      logger.warn(
        `Stripe PaymentIntent ${paymentIntentId} returned incomplete state on idempotent re-initiate; refusing a duplicate intent`,
      );
      return { clientSecret: '', paymentIntentId: '' };
    }
    return { clientSecret: data.client_secret, paymentIntentId };
  } catch (err) {
    logger.warn(
      `Stripe PaymentIntent ${paymentIntentId} re-fetch failed on idempotent re-initiate; refusing a duplicate intent: ${(err as Error)?.message ?? err}`,
    );
    return { clientSecret: '', paymentIntentId: '' };
  }
}
