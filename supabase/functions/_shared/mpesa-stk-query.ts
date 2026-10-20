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
 * Match rules: CheckoutRequestID equal; MerchantRequestID equal when returned;
 * the queried ResultCode equals the callback ResultCode; and, because the
 * documented query response carries no amount, an `Amount` field is compared
 * to the callback amount only if the provider returned one. Binding the amount
 * to the locally stored payment stays with the canonical settlement RPC.
 *
 * Outcomes: "confirmed" (proceed), "mismatch" (forged or contradictory: no
 * state change, 403), or a thrown MpesaStatusUnavailableError (outage, bad
 * config, malformed or still-processing answer: no state change, retryable
 * 503). An outage is never confused with a silent drop.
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

export type Fetcher = typeof fetch;

const TIMEOUT_MS = 15_000;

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

/** Raw Daraja STK Push Query with server-held credentials. */
export async function queryDarajaStkStatus(
  checkoutRequestId: string,
  env: MpesaQueryEnv,
  fetcher: Fetcher = fetch,
): Promise<unknown> {
  const key = env.MPESA_CONSUMER_KEY?.trim();
  const secret = env.MPESA_CONSUMER_SECRET?.trim();
  const passkey = env.MPESA_PASSKEY?.trim();
  const shortcode = env.MPESA_SHORTCODE?.trim();
  if (!key || !secret || !passkey || !shortcode) {
    throw new MpesaStatusUnavailableError(
      "M-Pesa query credentials incomplete",
    );
  }
  const baseUrl = env.MPESA_ENVIRONMENT === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
  let tokenRes: Response;
  try {
    tokenRes = await fetcher(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: { Authorization: `Basic ${btoa(`${key}:${secret}`)}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
  } catch {
    throw new MpesaStatusUnavailableError("M-Pesa token request unavailable");
  }
  if (!tokenRes.ok) {
    throw new MpesaStatusUnavailableError("M-Pesa token request rejected");
  }
  const token = await readJson(tokenRes, "M-Pesa token") as
    | { access_token?: unknown }
    | null;
  const accessToken = typeof token?.access_token === "string"
    ? token.access_token.trim()
    : "";
  if (!accessToken) {
    throw new MpesaStatusUnavailableError("M-Pesa token response invalid");
  }
  const timestamp = darajaTimestamp();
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
        Password: btoa(`${shortcode}${passkey}${timestamp}`),
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new MpesaStatusUnavailableError("M-Pesa status query unavailable");
  }
  // Daraja answers 4xx/5xx while a transaction is still being processed or
  // unknown; neither is proof, so both are retryable non-credits.
  if (!res.ok) {
    throw new MpesaStatusUnavailableError("M-Pesa status query rejected");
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
  const code = typeof row.ResultCode === "number"
    ? row.ResultCode
    : typeof row.ResultCode === "string" && /^-?\d+$/.test(row.ResultCode)
    ? Number(row.ResultCode)
    : null;
  if (code === null || typeof row.CheckoutRequestID !== "string") {
    throw new MpesaStatusUnavailableError("M-Pesa status answer incomplete");
  }
  if (row.CheckoutRequestID !== facts.checkoutRequestId) {
    return { kind: "mismatch", reason: "checkout reference differs" };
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
): Promise<MpesaVerification> {
  return matchQueryToCallback(
    await queryDarajaStkStatus(facts.checkoutRequestId, env, fetcher),
    facts,
  );
}
