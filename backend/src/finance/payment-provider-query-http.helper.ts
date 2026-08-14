import { classifyMpesaResultCode } from '../financial/mpesa-result-code';

export type ProviderStatus = 'completed' | 'failed' | 'pending' | 'unknown';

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

async function body(response: Response): Promise<Record<string, unknown>> {
  if (response.ok === false) return {};
  return (await response.json()) as Record<string, unknown>;
}

export async function queryMpesaWithConfig(
  checkoutRequestId: string,
  config: ProviderConfig,
): Promise<ProviderStatus> {
  const consumerKey = text(config, 'consumer_key');
  const consumerSecret = text(config, 'consumer_secret');
  const shortcode = text(config, 'business_shortcode', 'shortcode');
  const passkey = text(config, 'passkey');
  if (!consumerKey || !consumerSecret || !shortcode || !passkey) {
    return 'unknown';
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
  if (typeof accessToken !== 'string' || !accessToken) return 'unknown';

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
  return classifyMpesaResultCode(
    data.ResultCode as string | number | undefined,
  );
}

export async function queryStripeWithConfig(
  paymentIntentId: string,
  config: ProviderConfig,
): Promise<ProviderStatus> {
  const secretKey = text(config, 'secret_key');
  if (!secretKey) return 'unknown';
  const response = await fetch(
    `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    },
  );
  const data = await body(response);
  const status = typeof data.status === 'string' ? data.status : '';
  if (status === 'succeeded') return 'completed';
  if (status === 'canceled' || status === 'requires_payment_method') {
    return 'failed';
  }
  return status ? 'pending' : 'unknown';
}

export async function queryMtnWithConfig(
  referenceId: string,
  config: ProviderConfig,
): Promise<ProviderStatus> {
  const collectionUrl = text(config, 'collection_url');
  const subscriptionKey = text(config, 'subscription_key');
  const apiUser = text(config, 'api_user');
  const apiKey = text(config, 'api_key');
  const environment =
    text(config, 'target_environment', 'environment') ?? 'sandbox';
  if (!subscriptionKey && !collectionUrl) return 'unknown';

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

  if (!accessToken) return 'unknown';
  const requestToPayUrl =
    collectionUrl ?? `${providerBase}/collection/v1_0/requesttopay`;
  const response = await fetch(statusUrl(requestToPayUrl, referenceId), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(subscriptionKey
        ? { 'Ocp-Apim-Subscription-Key': subscriptionKey }
        : {}),
      'X-Target-Environment': environment,
    },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  const data = await body(response);
  const status =
    typeof data.status === 'string' ? data.status.toUpperCase() : '';
  if (status === 'SUCCESSFUL') return 'completed';
  if (status === 'FAILED') return 'failed';
  return status ? 'pending' : 'unknown';
}

export async function queryAirtelWithConfig(
  transactionId: string,
  config: ProviderConfig,
): Promise<ProviderStatus> {
  const collectionUrl = text(config, 'collection_url');
  const apiKey = text(config, 'api_key');
  let data: Record<string, unknown>;

  if (collectionUrl && apiKey) {
    const response = await fetch(statusUrl(collectionUrl, transactionId), {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    data = await body(response);
  } else {
    const clientId = text(config, 'client_id');
    const clientSecret = text(config, 'client_secret');
    if (!clientId || !clientSecret) return 'unknown';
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
    if (typeof token.access_token !== 'string') return 'unknown';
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
    { transaction?: { status?: unknown } } | undefined;
  const raw = nested?.transaction?.status ?? data.status;
  const status = typeof raw === 'string' ? raw.toUpperCase() : '';
  if (status === 'TS' || status === 'SUCCESS') return 'completed';
  if (status === 'TF' || status === 'FAILED') return 'failed';
  return status ? 'pending' : 'unknown';
}
