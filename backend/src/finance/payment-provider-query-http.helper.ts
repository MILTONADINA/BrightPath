import { classifyMpesaResultCode } from '../financial/mpesa-result-code';
import { fromStripeMinorUnit } from './stripe-currency-amount.helper';
import { providerEgressGet } from '../common/provider-egress-deadline.helper';

export type ProviderStatus = 'completed' | 'failed' | 'pending' | 'unknown';

export type CompletedProviderObservation = {
  status: 'completed';
  provider: 'mpesa' | 'mtn' | 'airtel' | 'stripe';
  provider_reference: string;
  provider_amount: string;
  provider_currency: string;
  observed_at: string;
  provider_source?: 'tenant' | 'platform';
  provider_livemode?: boolean;
};

export type FailedProviderObservation = {
  status: 'failed';
  provider: 'mpesa' | 'mtn' | 'airtel' | 'stripe';
  provider_reference: string;
};

export type ProviderObservation =
  | CompletedProviderObservation
  | FailedProviderObservation
  | {
      status: Exclude<ProviderStatus, 'completed' | 'failed'>;
      provider_reference: string | null;
    };

export type ProviderConfig = Record<string, unknown>;

/**
 * Hard ceiling on every outbound provider call. Without it a hung gateway
 * socket would stall a reconciliation-cleanup batch indefinitely.
 */
const PROVIDER_TIMEOUT_MS = 8000;

const text = (config: ProviderConfig, ...keys: string[]): string | null => {
  for (const key of keys) {
    const value = config[key];
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return null;
};

const production = (config: ProviderConfig): boolean =>
  config.is_sandbox === false || text(config, 'environment') === 'production';

const statusUrl = (base: string, reference: string): string =>
  `${base.replace(/\/$/, '')}/${encodeURIComponent(reference)}`;

const canonicalProviderReference = (value: string): boolean =>
  value.length <= 255 && /^[A-Za-z0-9_-]+$/.test(value);

const observation = (
  status: Exclude<ProviderStatus, 'completed'>,
  providerReference: string | null,
  provider?: FailedProviderObservation['provider'],
): ProviderObservation =>
  status === 'failed' &&
  provider !== undefined &&
  providerReference !== null &&
  canonicalProviderReference(providerReference)
    ? { status, provider, provider_reference: providerReference }
    : {
        status: status === 'failed' ? 'unknown' : status,
        provider_reference: providerReference,
      };

function exactProviderMoney(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(0|[1-9]\d{0,7})(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const amount = `${match[1]}.${(match[2] ?? '').padEnd(2, '0')}`;
  return amount === '0.00' ? null : amount;
}

function exactCurrency(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value) ? value : null;
}

function completedObservation(
  provider: CompletedProviderObservation['provider'],
  providerReference: string,
  amount: unknown,
  currency: unknown,
  extra: Pick<
    CompletedProviderObservation,
    'provider_source' | 'provider_livemode'
  > = {},
): ProviderObservation {
  const providerAmount = exactProviderMoney(amount);
  const providerCurrency = exactCurrency(currency);
  return providerAmount &&
    providerCurrency &&
    canonicalProviderReference(providerReference)
    ? {
        status: 'completed',
        provider,
        provider_reference: providerReference,
        provider_amount: providerAmount,
        provider_currency: providerCurrency,
        observed_at: new Date().toISOString(),
        ...extra,
      }
    : observation('unknown', providerReference);
}

async function body(response: Response): Promise<Record<string, unknown>> {
  if (response.ok === false) return {};
  const value = (await response.json()) as unknown;
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function queryMpesaWithConfig(
  checkoutRequestId: string,
  config: ProviderConfig,
): Promise<ProviderObservation> {
  const consumerKey = text(config, 'consumer_key');
  const consumerSecret = text(config, 'consumer_secret');
  const shortcode = text(config, 'business_shortcode', 'shortcode');
  const passkey = text(config, 'passkey');
  if (!consumerKey || !consumerSecret || !shortcode || !passkey) {
    return observation('unknown', checkoutRequestId);
  }

  const baseUrl = production(config)
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString(
    'base64',
  );
  const tokenRes = await fetch(
    `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    },
  );
  const tokenData = await body(tokenRes);
  const accessToken = tokenData.access_token;
  if (typeof accessToken !== 'string' || !accessToken)
    return observation('unknown', checkoutRequestId);

  const timestamp = new Date()
    .toISOString()
    .replace(/[-T:.Z]/g, '')
    .slice(0, 14);
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString(
    'base64',
  );
  const response = await fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  const data = await body(response);
  if (
    data.CheckoutRequestID !== undefined &&
    data.CheckoutRequestID !== checkoutRequestId
  ) {
    return observation('unknown', checkoutRequestId);
  }
  const status = classifyMpesaResultCode(
    data.ResultCode as string | number | undefined,
  );
  // Daraja's STK query response authenticates only lifecycle status; it does
  // not contain the captured amount/currency required to move ledger money.
  return observation(
    status === 'completed' ? 'unknown' : status,
    checkoutRequestId,
    status === 'failed' ? 'mpesa' : undefined,
  );
}

export async function queryStripeWithConfig(
  paymentIntentId: string,
  config: ProviderConfig,
  source: 'tenant' | 'platform' = 'tenant',
): Promise<ProviderObservation> {
  const secretKey = text(config, 'secret_key');
  if (!secretKey) return observation('unknown', paymentIntentId);
  const response = await fetch(
    `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    },
  );
  const data = await body(response);
  if (data.id !== undefined && data.id !== paymentIntentId) {
    return observation('unknown', paymentIntentId);
  }
  const status = typeof data.status === 'string' ? data.status : '';
  if (status === 'succeeded') {
    const expectedLivemode = secretKey.startsWith('sk_live_')
      ? true
      : secretKey.startsWith('sk_test_')
        ? false
        : null;
    const providerCurrency =
      typeof data.currency === 'string' && /^[a-z]{3}$/.test(data.currency)
        ? data.currency.toUpperCase()
        : null;
    const providerAmount = providerCurrency
      ? fromStripeMinorUnit(data.amount_received, providerCurrency)
      : null;
    if (
      data.id !== paymentIntentId ||
      expectedLivemode === null ||
      typeof data.livemode !== 'boolean' ||
      data.livemode !== expectedLivemode ||
      providerAmount === null ||
      providerCurrency === null
    ) {
      return observation('unknown', paymentIntentId);
    }
    return {
      status: 'completed',
      provider: 'stripe',
      provider_reference: paymentIntentId,
      provider_amount: providerAmount,
      provider_currency: providerCurrency,
      provider_livemode: data.livemode,
      provider_source: source,
      observed_at: new Date().toISOString(),
    };
  }
  if (status === 'canceled' || status === 'requires_payment_method') {
    return observation('failed', paymentIntentId, 'stripe');
  }
  return observation(status ? 'pending' : 'unknown', paymentIntentId);
}

export async function queryMtnWithConfig(
  referenceId: string,
  config: ProviderConfig,
): Promise<ProviderObservation> {
  const collectionUrl = text(config, 'collection_url');
  const subscriptionKey = text(config, 'subscription_key');
  const apiUser = text(config, 'api_user');
  const apiKey = text(config, 'api_key');
  const environment =
    text(config, 'target_environment', 'environment') ?? 'sandbox';
  if (!subscriptionKey && !collectionUrl)
    return observation('unknown', referenceId);

  const providerBase =
    environment === 'production'
      ? 'https://proxy.momoapi.mtn.com'
      : 'https://sandbox.momodeveloper.mtn.com';
  let accessToken: string | null = null;

  if (apiUser && apiKey && subscriptionKey) {
    // MTN MoMo does not accept the API key as a status-query bearer. Match the
    // canonical initiate-mtn-payment flow: exchange API user/key via Basic auth
    // at /collection/token/, then attach the returned OAuth access token.
    const tokenResponse = await fetch(`${providerBase}/collection/token/`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiUser}:${apiKey}`).toString(
          'base64',
        )}`,
        'Ocp-Apim-Subscription-Key': subscriptionKey,
      },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    const tokenPayload = await body(tokenResponse);
    accessToken =
      typeof tokenPayload.access_token === 'string'
        ? tokenPayload.access_token.trim()
        : null;
  } else if (collectionUrl && apiKey) {
    // Preserve explicitly configured proxy gateways whose collection_url
    // contract already supplies a bearer token rather than raw MTN API-user
    // credentials. The official MTN endpoint never enters this branch.
    accessToken = apiKey;
  }

  if (!accessToken) return observation('unknown', referenceId);
  const requestToPayUrl =
    collectionUrl ?? `${providerBase}/collection/v1_0/requesttopay`;
  const queryHeaders = {
    Authorization: `Bearer ${accessToken}`,
    ...(subscriptionKey
      ? { 'Ocp-Apim-Subscription-Key': subscriptionKey }
      : {}),
    'X-Target-Environment': environment,
  };
  const queryTarget = statusUrl(requestToPayUrl, referenceId);
  // INV-SEC-081: a tenant collection_url is vetted, pinned and never
  // redirect-followed; only the fixed official MTN host uses plain fetch.
  const response = collectionUrl
    ? await providerEgressGet(queryTarget, {
        headers: queryHeaders,
        timeoutMs: PROVIDER_TIMEOUT_MS,
        deadlineMs: PROVIDER_TIMEOUT_MS,
      })
    : await fetch(queryTarget, {
        headers: queryHeaders,
        redirect: 'error',
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      });
  const data = await body(response);
  const status =
    typeof data.status === 'string' ? data.status.toUpperCase() : '';
  if (status === 'SUCCESSFUL') {
    return completedObservation('mtn', referenceId, data.amount, data.currency);
  }
  if (status === 'FAILED') return observation('failed', referenceId, 'mtn');
  return observation(status ? 'pending' : 'unknown', referenceId);
}

export async function queryAirtelWithConfig(
  transactionId: string,
  config: ProviderConfig,
): Promise<ProviderObservation> {
  const collectionUrl = text(config, 'collection_url');
  const apiKey = text(config, 'api_key');
  let data: Record<string, unknown>;

  if (collectionUrl && apiKey) {
    // INV-SEC-081: tenant collection_url egress is vetted, pinned, no redirects.
    const response = await providerEgressGet(
      statusUrl(collectionUrl, transactionId),
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeoutMs: PROVIDER_TIMEOUT_MS,
        deadlineMs: PROVIDER_TIMEOUT_MS,
      },
    );
    data = await body(response);
  } else {
    const clientId = text(config, 'client_id');
    const clientSecret = text(config, 'client_secret');
    if (!clientId || !clientSecret)
      return observation('unknown', transactionId);
    const baseUrl = production(config)
      ? 'https://openapi.airtel.africa'
      : 'https://openapiuat.airtel.africa';
    const tokenRes = await fetch(`${baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    const token = await body(tokenRes);
    if (typeof token.access_token !== 'string')
      return observation('unknown', transactionId);
    const response = await fetch(
      `${baseUrl}/merchant/v1/payments/${encodeURIComponent(transactionId)}`,
      {
        headers: {
          Authorization: `Bearer ${token.access_token}`,
          'X-Country': text(config, 'country') ?? 'KE',
          'X-Currency': text(config, 'currency') ?? 'KES',
        },
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      },
    );
    data = await body(response);
  }

  const nested = data.data as
    | {
        transaction?: {
          id?: unknown;
          status?: unknown;
          amount?: unknown;
          currency?: unknown;
        };
      }
    | undefined;
  const raw = nested?.transaction?.status ?? data.status;
  const status = typeof raw === 'string' ? raw.toUpperCase() : '';
  const echoedReference =
    nested?.transaction?.id ?? data.transaction_id ?? data.reference;
  if (echoedReference !== undefined && echoedReference !== transactionId) {
    return observation('unknown', transactionId);
  }
  if (status === 'TS' || status === 'SUCCESS') {
    return completedObservation(
      'airtel',
      transactionId,
      nested?.transaction?.amount ?? data.amount,
      nested?.transaction?.currency ?? data.currency,
    );
  }
  if (status === 'TF' || status === 'FAILED')
    return observation('failed', transactionId, 'airtel');
  return observation(status ? 'pending' : 'unknown', transactionId);
}
