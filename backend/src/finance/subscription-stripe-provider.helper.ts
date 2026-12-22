import { providerAxios } from '../common/provider-http-deadline.helper';

const STRIPE_REQUEST_TIMEOUT_MS = 15000;

const INTENT_STATUSES = new Set([
  'canceled',
  'processing',
  'requires_action',
  'requires_capture',
  'requires_confirmation',
  'requires_payment_method',
  'succeeded',
]);

export class DefinitiveStripeSubscriptionRejection extends Error {}
export class UnknownStripeSubscriptionOutcome extends Error {}

export interface StripeSubscriptionHttp {
  post(
    url: string,
    body: string,
    options: { headers: Record<string, string>; timeout: number },
  ): Promise<{ data: unknown }>;
  get(
    url: string,
    options: { headers: Record<string, string>; timeout: number },
  ): Promise<{ data: unknown }>;
}

export type StripeSubscriptionTerms = {
  secretKey: string;
  livemode: boolean;
  amountMinor: number | string; // justified: Stripe's provider-native safe integer, or its exact decimal text.
  currency: string;
  tenantId: string;
  invoiceId: string;
  paymentId: string;
};

export type StripeSubscriptionIntent = {
  id: string;
  status: string;
  clientSecret: string | null;
};

/** Exact amount text: canonical non-negative integer, at most 15 digits. */
const AMOUNT_TEXT = /^(?:0|[1-9][0-9]{0,14})$/;

function malformedAmountText(terms: StripeSubscriptionTerms): boolean {
  return (
    typeof terms.amountMinor === 'string' &&
    !AMOUNT_TEXT.test(terms.amountMinor)
  );
}

function exactMetadata(
  value: unknown,
  terms: StripeSubscriptionTerms,
): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const metadata = value as Record<string, unknown>;
  const keys = Object.keys(metadata).sort();
  return (
    keys.join(',') === 'invoice_id,subscription_payment_id,tenant_id' &&
    metadata.tenant_id === terms.tenantId &&
    metadata.invoice_id === terms.invoiceId &&
    metadata.subscription_payment_id === terms.paymentId
  );
}

function checkedIntent(
  value: unknown,
  terms: StripeSubscriptionTerms,
  expectedId?: string,
): StripeSubscriptionIntent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const intent = value as Record<string, unknown>;
  if (
    typeof intent.id !== 'string' ||
    !intent.id ||
    (expectedId !== undefined && intent.id !== expectedId) ||
    !Number.isSafeInteger(intent.amount) ||
    String(intent.amount) !== String(terms.amountMinor) ||
    intent.currency !== terms.currency.toLowerCase() ||
    intent.livemode !== terms.livemode ||
    typeof intent.status !== 'string' ||
    !INTENT_STATUSES.has(intent.status) ||
    !(
      intent.client_secret === null ||
      (typeof intent.client_secret === 'string' && intent.client_secret)
    ) ||
    !exactMetadata(intent.metadata, terms)
  ) {
    return null;
  }
  return {
    id: intent.id,
    status: intent.status,
    clientSecret: intent.client_secret,
  };
}

function definitiveRejection(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as Record<string, unknown>;
  const response =
    value.response && typeof value.response === 'object'
      ? (value.response as Record<string, unknown>)
      : {};
  const data =
    response.data &&
    typeof response.data === 'object' &&
    !Array.isArray(response.data)
      ? (response.data as Record<string, unknown>)
      : {};
  const providerError =
    data.error && typeof data.error === 'object' && !Array.isArray(data.error)
      ? (data.error as Record<string, unknown>)
      : data;
  const fields = [
    providerError.type,
    providerError.code,
    providerError.message,
    providerError.param,
  ];
  if (fields.some((part) => part != null && typeof part !== 'string'))
    return false;
  const detail = fields
    .filter((part): part is string => typeof part === 'string')
    .map((part) => part.toLowerCase())
    .join(' ');
  if (detail.includes('idempotenc')) return false;
  const status =
    typeof response.status === 'number'
      ? response.status
      : typeof value.status === 'number'
        ? value.status
        : null;
  const type =
    typeof providerError.type === 'string'
      ? providerError.type.toLowerCase()
      : '';
  return (
    status !== null &&
    status >= 400 &&
    status < 500 &&
    [
      'authentication_error',
      'invalid_request_error',
      'permission_error',
    ].includes(type)
  );
}

export async function createStripeSubscriptionIntent(
  terms: StripeSubscriptionTerms,
  idempotencyKey: string,
  http: StripeSubscriptionHttp = providerAxios,
  cardOnly = false,
): Promise<StripeSubscriptionIntent> {
  // Nothing has been sent, so the provider holds no intent.
  if (malformedAmountText(terms)) {
    throw new DefinitiveStripeSubscriptionRejection();
  }
  const body = new URLSearchParams({
    amount: String(terms.amountMinor),
    currency: terms.currency.toLowerCase(),
    'metadata[tenant_id]': terms.tenantId,
    'metadata[invoice_id]': terms.invoiceId,
    'metadata[subscription_payment_id]': terms.paymentId,
    ...(cardOnly
      ? { 'payment_method_types[]': 'card' }
      : { 'automatic_payment_methods[enabled]': 'true' }),
  });
  let data: unknown;
  try {
    const response = await http.post(
      'https://api.stripe.com/v1/payment_intents',
      body.toString(),
      {
        headers: {
          Authorization: `Bearer ${terms.secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Idempotency-Key': idempotencyKey,
        },
        timeout: STRIPE_REQUEST_TIMEOUT_MS,
      },
    );
    data = response.data;
  } catch (error) {
    if (definitiveRejection(error)) {
      throw new DefinitiveStripeSubscriptionRejection();
    }
    throw new UnknownStripeSubscriptionOutcome();
  }
  const intent = checkedIntent(data, terms);
  if (!intent || !intent.clientSecret) {
    throw new UnknownStripeSubscriptionOutcome();
  }
  return intent;
}

export async function recoverStripeSubscriptionIntent(
  terms: StripeSubscriptionTerms,
  paymentIntentId: string,
  http: StripeSubscriptionHttp = providerAxios,
): Promise<StripeSubscriptionIntent> {
  // An earlier intent may exist, so this is unknown, never a rejection.
  if (malformedAmountText(terms)) throw new UnknownStripeSubscriptionOutcome();
  let data: unknown;
  try {
    const response = await http.get(
      `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`,
      {
        headers: { Authorization: `Bearer ${terms.secretKey}` },
        timeout: STRIPE_REQUEST_TIMEOUT_MS,
      },
    );
    data = response.data;
  } catch {
    throw new UnknownStripeSubscriptionOutcome();
  }
  const intent = checkedIntent(data, terms, paymentIntentId);
  if (!intent) throw new UnknownStripeSubscriptionOutcome();
  return intent;
}
