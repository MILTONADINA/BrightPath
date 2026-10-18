import { backendApi } from '../backend-api-client';

export interface SubscriptionStripeIntent {
  success: true;
  payment_intent_id: string;
  client_secret: string;
  publishable_key: string;
}

export interface SubscriptionMpesaInitiation {
  success: true;
  checkout_request_id: string;
  merchant_request_id: string;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function decodeStripeIntent(value: unknown): SubscriptionStripeIntent {
  if (
    !isRecord(value) ||
    value.success !== true ||
    typeof value.payment_intent_id !== 'string' ||
    !value.payment_intent_id ||
    typeof value.client_secret !== 'string' ||
    !value.client_secret ||
    typeof value.publishable_key !== 'string' ||
    !/^pk_(?:test|live)_\S+$/.test(value.publishable_key)
  ) {
    throw new Error('Payment provider returned an invalid card checkout');
  }
  return value as unknown as SubscriptionStripeIntent;
}

function decodeMpesaInitiation(value: unknown): SubscriptionMpesaInitiation {
  if (
    !isRecord(value) ||
    value.success !== true ||
    typeof value.checkout_request_id !== 'string' ||
    !value.checkout_request_id ||
    typeof value.merchant_request_id !== 'string' ||
    !value.merchant_request_id ||
    typeof value.message !== 'string'
  ) {
    throw new Error('Payment provider returned an invalid M-Pesa response');
  }
  return value as unknown as SubscriptionMpesaInitiation;
}

/** The backend derives the exact charge and tenant from owned server state. */
export async function createSubscriptionStripeIntent(
  invoiceId: string,
): Promise<SubscriptionStripeIntent> {
  const { data } = await backendApi.post<SubscriptionStripeIntent>(
    '/finance/subscription-payments/stripe/intent',
    { invoice_id: invoiceId },
  );
  return decodeStripeIntent(data);
}

/** The backend derives the exact KES balance; callers never submit money. */
export async function initiateSubscriptionMpesaPayment(
  invoiceId: string,
  phoneNumber: string,
): Promise<SubscriptionMpesaInitiation> {
  const { data } = await backendApi.post<SubscriptionMpesaInitiation>(
    '/finance/subscription-payments/mpesa/initiate',
    { invoice_id: invoiceId, phone_number: phoneNumber },
  );
  return decodeMpesaInitiation(data);
}
