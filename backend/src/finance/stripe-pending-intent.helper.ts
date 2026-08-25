import { Logger } from '@nestjs/common';
import axios from 'axios';

/**
 * Re-fetch an existing PaymentIntent so a replay returns the same client secret.
 * Only a provider-confirmed cancelled intent may fall through to a fresh
 * reservation. An indeterminate lookup fails closed: a network/auth outage is
 * not evidence that the original intent stopped being chargeable.
 */
export async function fetchStripePendingIntent(
  secretKey: string,
  paymentIntentId: string,
  logger: Pick<Logger, 'warn'>,
  onProviderCancelled?: () => Promise<void>,
): Promise<{ clientSecret: string; paymentIntentId: string } | null> {
  try {
    const res = await axios.get(
      `https://api.stripe.com/v1/payment_intents/${paymentIntentId}`,
      { headers: { Authorization: `Bearer ${secretKey}` }, timeout: 15000 },
    );
    const data = res.data as {
      client_secret?: string;
      id?: string;
      status?: string;
    };
    if (data.status === 'canceled') {
      await onProviderCancelled?.();
      return null;
    }
    if (!data.id || !data.client_secret) {
      logger.warn(
        `Stripe PaymentIntent ${paymentIntentId} returned incomplete state on idempotent re-initiate; refusing a duplicate intent`,
      );
      return { clientSecret: '', paymentIntentId: '' };
    }
    return { clientSecret: data.client_secret, paymentIntentId: data.id };
  } catch (err) {
    logger.warn(
      `Stripe PaymentIntent ${paymentIntentId} re-fetch failed on idempotent re-initiate; refusing a duplicate intent: ${(err as Error)?.message ?? err}`,
    );
    return { clientSecret: '', paymentIntentId: '' };
  }
}
