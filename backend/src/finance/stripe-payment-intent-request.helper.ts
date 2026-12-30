import { providerAxios } from '../common/provider-http-deadline.helper';

const STRIPE_REQUEST_TIMEOUT_MS = 15000;

interface StripePaymentIntentRequest {
  secretKey: string;
  reservationToken: string;
  invoiceId: string;
  currency: string;
  minorUnit: number;
}

/** Contact Stripe after the local invoice reservation is held. */
export async function requestStripePaymentIntent(
  request: StripePaymentIntentRequest,
): Promise<{ paymentIntentId: string; clientSecret: string }> {
  const body = new URLSearchParams({
    amount: String(request.minorUnit),
    currency: request.currency,
    // The webhook uses this exact snake_case metadata key for reconciliation.
    'metadata[invoice_id]': request.invoiceId,
  });
  const response = await providerAxios.post(
    'https://api.stripe.com/v1/payment_intents',
    body.toString(),
    {
      headers: {
        Authorization: `Bearer ${request.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': request.reservationToken,
      },
      timeout: STRIPE_REQUEST_TIMEOUT_MS,
    },
  );
  const data = response.data as { client_secret?: string; id?: string };
  return {
    paymentIntentId: data.id ?? '',
    clientSecret: data.client_secret ?? '',
  };
}
