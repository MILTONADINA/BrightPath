export class MpesaSubscriptionRequestNotSentError extends Error {}
export class MpesaSubscriptionDefinitiveRejection extends Error {}
export class MpesaSubscriptionOutcomeUnknown extends Error {}

export type MpesaSubscriptionProviderConfig = {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  callbackUrl: string;
  environment: 'sandbox' | 'production';
};

export type MpesaSubscriptionReservationIdentity = {
  paymentId: string;
  tenantId: string;
  invoiceId: string;
  localReference: string;
};

export type MpesaSubscriptionProviderResponse = {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  CustomerMessage: string;
};

/** CTO ruling R-M1: the callback URL secret floor (32 characters). */
export const MIN_MPESA_WEBHOOK_SECRET_LENGTH = 32;

/**
 * The configured callback must be an https URL without userinfo that carries the
 * webhook secret. It deliberately names no endpoint: the former requirement that
 * the path end in `functions/v1/mpesa-webhook` pointed Daraja at an Edge Function
 * O-55-6 says is never deployed, and the NestJS callback contract that replaces it
 * is not yet decided (SubscriptionMpesaPaymentService refuses until one is
 * admitted; subscription-mpesa-callback-admission.helper.ts).
 */
function secretBearingCallbackUrl(
  configuredUrl: string,
  webhookSecret: string,
): string | null {
  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const querySecret =
    url.searchParams.get('s') ?? url.searchParams.get('secret');
  return querySecret === webhookSecret ? url.toString() : null;
}

export function resolveMpesaSubscriptionProviderConfig(
  env: NodeJS.ProcessEnv,
): MpesaSubscriptionProviderConfig | null {
  const environment = env.MPESA_ENVIRONMENT?.trim();
  const consumerKey = env.MPESA_CONSUMER_KEY?.trim();
  const consumerSecret = env.MPESA_CONSUMER_SECRET?.trim();
  const passkey = env.MPESA_PASSKEY?.trim();
  const shortcode = env.MPESA_SHORTCODE?.trim();
  const webhookSecret = env.MPESA_WEBHOOK_SECRET?.trim();
  const rawCallback = env.MPESA_CALLBACK_URL?.trim();
  if (
    (environment !== 'sandbox' && environment !== 'production') ||
    !consumerKey ||
    !consumerSecret ||
    !passkey ||
    !shortcode ||
    !/^\d{5,10}$/.test(shortcode) ||
    !webhookSecret ||
    webhookSecret.length < MIN_MPESA_WEBHOOK_SECRET_LENGTH ||
    !rawCallback
  ) {
    return null;
  }
  const callbackUrl = secretBearingCallbackUrl(rawCallback, webhookSecret);
  if (!callbackUrl) return null;
  return {
    consumerKey,
    consumerSecret,
    passkey,
    shortcode,
    callbackUrl,
    environment,
  };
}

export function normalizeMpesaSubscriptionPhone(phoneNumber: string): string {
  const digits = phoneNumber.replace(/^\+/, '');
  return digits.startsWith('0') ? `254${digits.slice(1)}` : digits;
}

export function appendMpesaSubscriptionReservationHint(
  callbackUrl: string,
  identity: MpesaSubscriptionReservationIdentity,
): string {
  const url = new URL(callbackUrl);
  url.searchParams.set('reservation', identity.localReference);
  url.searchParams.set('reservation_id', identity.paymentId);
  url.searchParams.set('reservation_tenant', identity.tenantId);
  url.searchParams.set('reservation_invoice', identity.invoiceId);
  return url.toString();
}

function timestamp(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  );
}

function exactProviderResponse(
  value: unknown,
): MpesaSubscriptionProviderResponse {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new MpesaSubscriptionOutcomeUnknown();
  }
  const row = value as Record<string, unknown>;
  if (typeof row.ResponseCode !== 'string' || !row.ResponseCode) {
    throw new MpesaSubscriptionOutcomeUnknown();
  }
  if (row.ResponseCode !== '0') {
    if (
      typeof row.ResponseDescription !== 'string' ||
      !row.ResponseDescription
    ) {
      throw new MpesaSubscriptionOutcomeUnknown();
    }
    throw new MpesaSubscriptionDefinitiveRejection();
  }
  if (
    typeof row.MerchantRequestID !== 'string' ||
    !row.MerchantRequestID ||
    typeof row.CheckoutRequestID !== 'string' ||
    !row.CheckoutRequestID ||
    typeof row.CustomerMessage !== 'string'
  ) {
    throw new MpesaSubscriptionOutcomeUnknown();
  }
  return {
    MerchantRequestID: row.MerchantRequestID,
    CheckoutRequestID: row.CheckoutRequestID,
    CustomerMessage: row.CustomerMessage,
  };
}

function isExplicitDarajaHttpRejection(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.errorCode === 'string' &&
    row.errorCode.length > 0 &&
    typeof row.errorMessage === 'string' &&
    row.errorMessage.length > 0
  );
}

/** Exact amount text: canonical non-negative integer, at most 15 digits. */
const AMOUNT_TEXT = /^(?:0|[1-9][0-9]{0,14})$/;

/**
 * Daraja takes `Amount` as a JSON number. Text digits are written as that
 * number literal, so they never pass through an IEEE value. The caller has
 * already matched them against AMOUNT_TEXT.
 */
function collectionBody(fields: Record<string, unknown>): string {
  const body = JSON.stringify(fields);
  const whole = fields.Amount;
  return typeof whole === 'string'
    ? body.replace(`"Amount":"${whole}"`, `"Amount":${whole}`)
    : body;
}

export async function requestMpesaSubscriptionCollection(args: {
  config: MpesaSubscriptionProviderConfig;
  identity: MpesaSubscriptionReservationIdentity;
  phoneNumber: string;
  amount: number | string; // justified: bounded whole-KES integer required by Daraja after exact bigint validation.
  send?: typeof fetch;
  now?: Date;
}): Promise<MpesaSubscriptionProviderResponse> {
  if (typeof args.amount === 'string' && !AMOUNT_TEXT.test(args.amount)) {
    throw new MpesaSubscriptionRequestNotSentError();
  }
  const send = args.send ?? fetch;
  const baseUrl =
    args.config.environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
  let accessToken: string;
  try {
    const auth = Buffer.from(
      `${args.config.consumerKey}:${args.config.consumerSecret}`,
    ).toString('base64');
    const tokenResponse = await send(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!tokenResponse.ok) throw new Error('OAuth rejected');
    const token = (await tokenResponse.json()) as { access_token?: unknown };
    if (typeof token.access_token !== 'string' || !token.access_token) {
      throw new Error('OAuth token missing');
    }
    accessToken = token.access_token;
  } catch {
    throw new MpesaSubscriptionRequestNotSentError();
  }

  const issuedAt = timestamp(args.now);
  const password = Buffer.from(
    `${args.config.shortcode}${args.config.passkey}${issuedAt}`,
  ).toString('base64');
  let response: Response;
  try {
    response = await send(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: collectionBody({
        BusinessShortCode: args.config.shortcode,
        Password: password,
        Timestamp: issuedAt,
        TransactionType: 'CustomerPayBillOnline',
        Amount: args.amount,
        PartyA: args.phoneNumber,
        PartyB: args.config.shortcode,
        PhoneNumber: args.phoneNumber,
        CallBackURL: appendMpesaSubscriptionReservationHint(
          args.config.callbackUrl,
          args.identity,
        ),
        AccountReference: `INV-${args.identity.invoiceId.slice(0, 8)}`,
        TransactionDesc: 'BrightPath subscription payment',
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new MpesaSubscriptionOutcomeUnknown();
  }
  if (!response.ok) {
    // A server failure or throttle may follow an accepted prompt, so an error
    // body on it is not proof that nothing was queued.
    if (response.status >= 500 || response.status === 429) {
      throw new MpesaSubscriptionOutcomeUnknown();
    }
    let rejection: unknown;
    try {
      rejection = await response.json();
    } catch {
      throw new MpesaSubscriptionOutcomeUnknown();
    }
    if (isExplicitDarajaHttpRejection(rejection)) {
      throw new MpesaSubscriptionDefinitiveRejection();
    }
    throw new MpesaSubscriptionOutcomeUnknown();
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new MpesaSubscriptionOutcomeUnknown();
  }
  return exactProviderResponse(payload);
}
