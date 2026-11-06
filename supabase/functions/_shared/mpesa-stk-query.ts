/**
 * Server-side authenticity check for Daraja STK callbacks (INV-SEC-036).
 *
 * Daraja callbacks are unsigned and the source-IP allowlist is defence in
 * depth only, so a callback is never trusted on its own. Before ANY state
 * change the webhook re-queries the transaction through the Daraja STK Push
 * Query API with server-held credentials (the same pattern as mtn-webhook's
 * provider-status.ts) and only proceeds when the provider's own answer agrees
 * with the callback.
 *
 * What this module proves: the provider knows this CheckoutRequestID (and
 * MerchantRequestID when returned) and reports the same ResultCode. The
 * documented query response carries NO amount, receipt, phone or account, so
 * this module cannot bind those. That binding is done against the STORED local
 * payment by mpesa-local-binding.ts before anything is credited; an `Amount`
 * field is compared here only if a provider ever returns one.
 *
 * Outcomes: "confirmed" (proceed to local binding), "mismatch" (the provider
 * answered and contradicts the callback: no state change, 403), or a thrown
 * MpesaStatusUnavailableError (outage, malformed answer, or Daraja's
 * documented "still under processing" code 4999: no state change, retryable
 * 503). MpesaQueryConfigError (a subclass) marks 401/403, any other 4xx,
 * incomplete credentials and an unusable MPESA_ENVIRONMENT: still a retryable non-credit, but an operator problem rather
 * than a provider outage, so it is reported separately.
 */
import { canonicalAuthenticatedProviderAmount } from "./mobile-money-payment-state.ts";

export interface MpesaQueryEnv {
  readonly MPESA_CONSUMER_KEY?: string;
  readonly MPESA_CONSUMER_SECRET?: string;
  readonly MPESA_PASSKEY?: string;
  readonly MPESA_SHORTCODE?: string;
  readonly MPESA_ENVIRONMENT?: string;
}

export interface CallbackFacts {
  readonly checkoutRequestId: string;
  readonly merchantRequestId: string;
  readonly resultCode: number;
  /** Canonical callback amount when the callback carried one. */
  readonly amount: string | null;
}

export type MpesaVerification =
  | { readonly kind: "confirmed" }
  | { readonly kind: "mismatch"; readonly reason: string };

export class MpesaStatusUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MpesaStatusUnavailableError";
  }
}

/**
 * Credentials missing or refused (401/403), an unusable MPESA_ENVIRONMENT, or
 * a non-auth 4xx to our query: fix configuration, not Daraja.
 */
export class MpesaQueryConfigError extends MpesaStatusUnavailableError {
  constructor(message: string) {
    super(message);
    this.name = "MpesaQueryConfigError";
  }
}

export type Fetcher = typeof fetch;

/** Daraja's documented "request is still under processing" ResultCode. */
export const STILL_PROCESSING_RESULT_CODE = 4999;

const BASE_URL_PRODUCTION = "https://api.safaricom.co.ke";
const BASE_URL_SANDBOX = "https://sandbox.safaricom.co.ke";
const PER_CALL_TIMEOUT_MS = 10_000;
/** Token fetch and query together may never exceed this budget. */
export const TOTAL_BUDGET_MS = 15_000;
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

export interface TokenCache {
  get(key: string): string | null;
  set(key: string, token: string, ttlMs: number): void;
  delete(key: string): void;
}

export function createTokenCache(now: () => number = Date.now): TokenCache {
  const entries = new Map<string, { token: string; expiresAt: number }>();
  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= now()) {
        entries.delete(key);
        return null;
      }
      return entry.token;
    },
    set(key, token, ttlMs) {
      entries.set(key, { token, expiresAt: now() + ttlMs });
    },
    delete(key) {
      entries.delete(key);
    },
  };
}

const defaultTokenCache = createTokenCache();

export interface QueryOptions {
  readonly now?: () => number;
  readonly totalBudgetMs?: number;
  readonly tokenCache?: TokenCache;
}

/** Daraja wants Nairobi time (UTC+3) as yyyyMMddHHmmss. */
export function darajaTimestamp(now: Date = new Date()): string {
  const nairobi = new Date(now.getTime() + 3 * 3_600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${nairobi.getUTCFullYear()}${p(nairobi.getUTCMonth() + 1)}${
    p(nairobi.getUTCDate())
  }${p(nairobi.getUTCHours())}${p(nairobi.getUTCMinutes())}${
    p(nairobi.getUTCSeconds())
  }`;
}

async function readJson(res: Response, what: string): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    throw new MpesaStatusUnavailableError(`${what} response was not JSON`);
  }
}

/**
 * btoa throws on any character above U+00FF. That is our own credential
 * configuration, not a network outage: report it as an operator problem
 * (MpesaQueryConfigError) instead of the generic "unavailable" outage.
 */
function encodeCredential(text: string): string {
  try {
    return btoa(text);
  } catch {
    throw new MpesaQueryConfigError(
      "M-Pesa credentials contain characters outside Latin-1",
    );
  }
}

function isAuthRefusal(status: number): boolean {
  return status === 401 || status === 403;
}

/** Raw Daraja STK Push Query with server-held credentials. */
export async function queryDarajaStkStatus(
  checkoutRequestId: string,
  env: MpesaQueryEnv,
  fetcher: Fetcher = fetch,
  options: QueryOptions = {},
): Promise<unknown> {
  const key = env.MPESA_CONSUMER_KEY?.trim();
  const secret = env.MPESA_CONSUMER_SECRET?.trim();
  const passkey = env.MPESA_PASSKEY?.trim();
  const shortcode = env.MPESA_SHORTCODE?.trim();
  if (!key || !secret || !passkey || !shortcode) {
    throw new MpesaQueryConfigError("M-Pesa query credentials incomplete");
  }
  const now = options.now ?? Date.now;
  const cache = options.tokenCache ?? defaultTokenCache;
  const deadline = now() + (options.totalBudgetMs ?? TOTAL_BUDGET_MS);
  // Each outbound call gets the smaller of its own cap and what is left of the
  // total budget, so two slow calls can never add up to twice the budget.
  const signal = (): AbortSignal => {
    const remaining = deadline - now();
    if (remaining <= 0) {
      throw new MpesaStatusUnavailableError("M-Pesa query budget exhausted");
    }
    return AbortSignal.timeout(Math.min(PER_CALL_TIMEOUT_MS, remaining));
  };

  // Explicit allow-list: an unset or misspelt value must not silently query
  // the sandbox (which would never confirm a real payment).
  const environment = env.MPESA_ENVIRONMENT?.trim();
  if (environment !== "production" && environment !== "sandbox") {
    throw new MpesaQueryConfigError(
      'MPESA_ENVIRONMENT must be exactly "production" or "sandbox"',
    );
  }
  const baseUrl = environment === "production"
    ? BASE_URL_PRODUCTION
    : BASE_URL_SANDBOX;
  const cacheKey = `${baseUrl}|${key}`;

  let accessToken = cache.get(cacheKey);
  if (!accessToken) {
    let tokenRes: Response;
    try {
      tokenRes = await fetcher(
        `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        {
          method: "GET",
          headers: {
            Authorization: `Basic ${encodeCredential(`${key}:${secret}`)}`,
          },
          signal: signal(),
        },
      );
    } catch (error) {
      if (error instanceof MpesaStatusUnavailableError) throw error;
      throw new MpesaStatusUnavailableError(
        "M-Pesa token request unavailable",
      );
    }
    if (isAuthRefusal(tokenRes.status)) {
      throw new MpesaQueryConfigError("M-Pesa token request refused");
    }
    if (!tokenRes.ok) {
      throw new MpesaStatusUnavailableError("M-Pesa token request rejected");
    }
    const token = await readJson(tokenRes, "M-Pesa token") as
      | { access_token?: unknown; expires_in?: unknown }
      | null;
    accessToken = typeof token?.access_token === "string"
      ? token.access_token.trim()
      : "";
    if (!accessToken) {
      throw new MpesaStatusUnavailableError("M-Pesa token response invalid");
    }
    const lifetimeMs = Number(token?.expires_in) * 1000;
    if (Number.isFinite(lifetimeMs) && lifetimeMs > TOKEN_EXPIRY_MARGIN_MS) {
      cache.set(cacheKey, accessToken, lifetimeMs - TOKEN_EXPIRY_MARGIN_MS);
    }
  }

  const timestamp = darajaTimestamp(new Date(now()));
  const password = encodeCredential(`${shortcode}${passkey}${timestamp}`);
  let res: Response;
  try {
    res = await fetcher(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
      signal: signal(),
    });
  } catch (error) {
    if (error instanceof MpesaStatusUnavailableError) throw error;
    throw new MpesaStatusUnavailableError("M-Pesa status query unavailable");
  }
  if (isAuthRefusal(res.status)) {
    cache.delete(cacheKey); // a stale cached token must not be reused
    throw new MpesaQueryConfigError("M-Pesa status query refused");
  }
  // NO non-2xx answer is a verdict. Daraja answers 5xx (e.g. 500.001.1001
  // "being processed"), 408 and 429 while a transaction is in flight or it is
  // throttling. A 4xx other than 401/403 may be a genuinely unknown
  // CheckoutRequestID, but it may equally be OUR bad shortcode, passkey,
  // timestamp or base URL (which of these Daraja answers with which status is
  // not verified here). Treating it as definitive would permanently drop real
  // payments over our own misconfiguration, so it is a retryable non-credit
  // that is reported as an operator problem; a forged callback simply never
  // gets credited (docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md).
  if (!res.ok) {
    if (
      res.status >= 400 && res.status < 500 && res.status !== 408 &&
      res.status !== 429
    ) {
      throw new MpesaQueryConfigError(
        `M-Pesa status query rejected (HTTP ${res.status}); check shortcode, passkey and MPESA_ENVIRONMENT`,
      );
    }
    throw new MpesaStatusUnavailableError("M-Pesa status query unavailable");
  }
  return await readJson(res, "M-Pesa status");
}

/** Compare the provider's answer with the callback. Pure; no I/O. */
export function matchQueryToCallback(
  answer: unknown,
  facts: CallbackFacts,
): MpesaVerification {
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) {
    throw new MpesaStatusUnavailableError("M-Pesa status answer malformed");
  }
  const row = answer as Record<string, unknown>;
  // A result code is a finite safe integer, numeric or digit-string. A
  // fractional, non-finite or unsafe value is a malformed answer (retryable),
  // never a code that could be compared and turned into a permanent mismatch.
  const parsedCode = typeof row.ResultCode === "number"
    ? row.ResultCode
    : typeof row.ResultCode === "string" && /^-?\d+$/.test(row.ResultCode)
    ? Number(row.ResultCode)
    : null;
  const code = parsedCode !== null && Number.isSafeInteger(parsedCode)
    ? parsedCode
    : null;
  if (code === null || typeof row.CheckoutRequestID !== "string") {
    throw new MpesaStatusUnavailableError("M-Pesa status answer incomplete");
  }
  if (row.CheckoutRequestID !== facts.checkoutRequestId) {
    return { kind: "mismatch", reason: "checkout reference differs" };
  }
  // Still being processed is not a verdict either way: retry, never a 403.
  if (code === STILL_PROCESSING_RESULT_CODE) {
    throw new MpesaStatusUnavailableError(
      "M-Pesa transaction still processing",
    );
  }
  if (
    row.MerchantRequestID !== undefined &&
    row.MerchantRequestID !== facts.merchantRequestId
  ) {
    return { kind: "mismatch", reason: "merchant reference differs" };
  }
  if (code !== facts.resultCode) {
    return { kind: "mismatch", reason: "result code differs" };
  }
  if (row.Amount !== undefined) {
    const queried = canonicalAuthenticatedProviderAmount(row.Amount);
    if (!queried || !facts.amount || queried !== facts.amount) {
      return { kind: "mismatch", reason: "amount differs" };
    }
  }
  return { kind: "confirmed" };
}

/** Re-query Daraja and match; throws MpesaStatusUnavailableError on outage. */
export async function verifyMpesaCallback(
  facts: CallbackFacts,
  env: MpesaQueryEnv,
  fetcher: Fetcher = fetch,
  options: QueryOptions = {},
): Promise<MpesaVerification> {
  const answer = await queryDarajaStkStatus(
    facts.checkoutRequestId,
    env,
    fetcher,
    options,
  );
  return matchQueryToCallback(answer, facts);
}
