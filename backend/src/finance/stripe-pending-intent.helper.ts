import { Logger } from '@nestjs/common';
import axios from 'axios';

/**
 * Re-fetch an existing PaymentIntent so a replay returns the same client secret.
 * A stale/cancelled intent deliberately falls through to a fresh reservation.
 */
export async function fetchStripePendingIntent(
  secretKey: string,
  paymentIntentId: string,
  logger: Pick<Logger, 'warn'>,
): Promise<{ clientSecret: string; paymentIntentId: string } | null> {
  try {
    const res = await axios.get(
      `https://api.stripe.com/v1/payment_intents/${paymentIntentId}`,
      { headers: { Authorization: `Bearer ${secretKey}` }, timeout: 15000 },
    );
    const data = res.data as { client_secret?: string; id?: string };
    if (!data.id || !data.client_secret) return null;
    return { clientSecret: data.client_secret, paymentIntentId: data.id };
  } catch (err) {
    logger.warn(
      `Stripe PaymentIntent ${paymentIntentId} re-fetch failed on idempotent re-initiate; creating a fresh intent: ${(err as Error)?.message ?? err}`,
    );
    return null;
  }
}
