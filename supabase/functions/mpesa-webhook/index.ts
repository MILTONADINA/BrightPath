import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { timingSafeEqual } from "../_shared/constant-time.ts";
import {
  CLIENT_IP_HEADER,
  decideSourceIp,
  safeLogValue,
  startupReport,
  TRUSTED_HOPS_ENV,
} from "../_shared/source-ip-allowlist.ts";
import {
  type CallbackFacts,
  MpesaQueryConfigError,
  MpesaStatusUnavailableError,
  type MpesaVerification,
  verifyMpesaCallback,
} from "../_shared/mpesa-stk-query.ts";
import {
  bindCallbackToLocalPayment,
  MpesaLocalLookupError,
} from "../_shared/mpesa-local-binding.ts";
import {
  canonicalAuthenticatedProviderAmount,
} from "../_shared/mobile-money-payment-state.ts";
import {
  type MobileMoneySettlementClient,
  settleMobileMoneyFeePayment,
  settleMobileMoneySubscriptionPayment,
} from "../_shared/mobile-money-settlement.ts";
import { createCanonicalMobileMoneySettlementClient } from "../_shared/canonical-mobile-money-settlement.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";
import {
  MPESA_HANDOFF_ALIAS_PROVIDER,
  readMpesaReservationHint,
  repairMpesaReferenceForCallback,
} from "../_shared/mpesa-reference-handoff.ts";

/**
 * M-Pesa Webhook Endpoint (Supabase Edge Function)
 *
 * Receives STK Push payment callbacks from the M-Pesa Daraja API.
 * This is a server-to-server call — no browser is involved, so CORS headers
 * are intentionally absent.
 *
 * Deploy: supabase functions deploy mpesa-webhook
 *
 * Security (INV-SEC-036):
 * - AUTHENTICATION is the server-side Daraja STK Push Query re-query of the
 *   CheckoutRequestID with server-held credentials, run before ANY state
 *   change; a callback the provider does not confirm is never credited
 * - MPESA_WEBHOOK_SECRET (URL secret) is a MANDATORY additional check: unset
 *   answers 503, a wrong or missing value answers 403, compared in constant
 *   time, and it runs before the allowlist and everything else
 * - After the provider confirms, the callback is bound to the STORED local
 *   payment (amount, currency, tenant; mpesa-local-binding.ts) before any
 *   write: the query response carries no amount or receipt of its own
 * - The config-driven CIDR allowlist (MPESA_CALLBACK_ALLOWED_CIDRS) on
 *   x-forwarded-for is DEFENCE IN DEPTH ONLY and is NOT authentication: no
 *   Supabase document guarantees that header is unforgeable
 * - All requests logged with their (bounded) source IP for audit
 * - Structural validation of the callback payload before any DB writes
 * - Idempotency guard: duplicate CheckoutRequestID is accepted but not re-processed
 */

// Allowlist source: MPESA_CALLBACK_ALLOWED_CIDRS (INV-SEC-036), defence in
// depth only, never authentication. There is no
// in-source default: the prior literal list cited only "Safaricom Daraja
// portal" with no document, URL or date, so it is not a verifiable source.
// Unset, empty or malformed config rejects every callback (fail closed).
const ALLOWLIST_ENV = "MPESA_CALLBACK_ALLOWED_CIDRS";

// JSON content-type header used on all responses (no CORS headers — this is server-to-server).
const JSON_HEADERS = { "Content-Type": "application/json" };

interface MpesaCallbackItem {
  Name: string;
  Value: string | number;
}

interface MpesaCallback {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: MpesaCallbackItem[];
      };
    };
  };
}

// ---------------------------------------------------------------------------
// Testable settlement seam (R8-14)
// ---------------------------------------------------------------------------
// The student-fee settlement must apply cash EXACTLY ONCE per real payment even
// when Safaricom retries / concurrently delivers the same STK callback. A
// tenant-scoped receipt pre-write leaves the row pending; the canonical backend
// transaction then claims it, locks the invoice, and either credits it or quarantines late
// cash in one transaction. Replays cannot repeat either outcome. This mirrors
// MTN/Airtel/Stripe and is extracted for focused unit tests.

/** Minimal pending-payment shape needed to claim + credit. */
export type PendingFeePayment = {
  id: string;
  status: string;
  tenant_id: string | null;
  invoice_id: string | null;
  amount: DecimalMoneyString | null;
  payment_reference?: string | null;
  metadata?: Record<string, unknown> | null;
};

/** Narrow client surface the settlement helper depends on (real or fake). */
interface FeeSettlementWrite {
  eq(column: string, value: unknown): FeeSettlementWrite;
  select(columns: string): FeeSettlementWrite;
  maybeSingle(): Promise<{ data: { id: string } | null; error: unknown }>;
}

interface FeeSettlementRead {
  eq(column: string, value: unknown): FeeSettlementRead;
  maybeSingle(): Promise<{ data: { status: string } | null; error: unknown }>;
}

export interface FeeSettlementClient extends MobileMoneySettlementClient {
  from(table: string): {
    update(values: Record<string, unknown>): FeeSettlementWrite;
    select(columns: string): FeeSettlementRead;
  };
}

/** Narrow client surface used to undo a completed claim after credit fails. */
export interface FeeClaimRevertClient {
  from(table: string): {
    update(values: Record<string, unknown>): {
      eq(column: string, value: unknown): {
        eq(
          column: string,
          value: unknown,
        ): PromiseLike<{ error: unknown }>;
      };
    };
  };
}

/** Outcome of a settlement attempt — drives logging + the caller's no-op path. */
export type SettlementResult =
  | "claimed-and-credited"
  | "claimed"
  | "deferred-non-creditable"
  | "already-processed";

export type PendingSubscriptionPayment = {
  id: string;
  tenant_id: string;
  invoice_id: string | null;
  amount?: DecimalMoneyString | null;
  payment_reference?: string | null;
};

export type MpesaSubscriptionSettlement =
  | "settled"
  | "quarantined"
  | "updated"
  | "unchanged";

export class RetryableMpesaSettlementError extends Error {}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}

/**
 * Confirm and settle an owner-subscription callback.
 *
 * Completed callbacks use the provider-neutral backend transaction so payment
 * and invoice lifecycle changes share one lock. Non-completed callbacks only
 * compare-and-set the payment row and never mutate the invoice.
 */
export async function settleSubscriptionPayment(
  client: { from(table: string): any },
  pending: PendingSubscriptionPayment,
  status: string,
  providerAmount: string | null,
  settlementClient: MobileMoneySettlementClient =
    client as unknown as MobileMoneySettlementClient,
  explicitReference?: string,
): Promise<MpesaSubscriptionSettlement> {
  // No empty-string coercion: a payment with no reference cannot be matched.
  const providerReference = explicitReference ?? pending.payment_reference;
  if (!providerReference) {
    throw new RetryableMpesaSettlementError(
      `subscription payment ${pending.id} has no provider reference`,
    );
  }
  if (status === "completed") {
    if (!providerAmount) {
      throw new RetryableMpesaSettlementError(
        `subscription payment ${pending.id} has no exact provider amount`,
      );
    }
    const settlement = await settleMobileMoneySubscriptionPayment(
      settlementClient,
      {
        paymentId: pending.id,
        tenantId: pending.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference,
        provider: "mpesa",
        processedAt: new Date().toISOString(),
      },
    );
    if (settlement.state === "retryable-error") {
      const detail = settlement.error instanceof Error
        ? settlement.error.message
        : typeof settlement.error === "object" &&
            settlement.error !== null &&
            "message" in settlement.error
        ? String(settlement.error.message)
        : String(settlement.error);
      throw new RetryableMpesaSettlementError(
        `subscription payment settlement failed for ${pending.id}: ${detail}`,
      );
    }
    if (settlement.state === "unchanged") {
      throw new RetryableMpesaSettlementError(
        `subscription payment ${pending.id} had no canonical settlement claim`,
      );
    }
    return settlement.state;
  }

  const { data: claimed, error: claimError } = await client
    .from("subscription_payments")
    .update({ status, processed_at: new Date().toISOString() })
    .eq("id", pending.id)
    .eq("tenant_id", pending.tenant_id)
    .eq("payment_reference", providerReference)
    .eq("payment_method", "mpesa")
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw new RetryableMpesaSettlementError(
      `subscription_payments ${status}-flip failed for ${pending.id}: ${
        claimError.message ?? "unknown"
      }`,
    );
  }
  return claimed ? "updated" : "unchanged";
}

/**
 * Settle a still-pending fee payment exactly once. Successful callbacks use
 * one database transaction for the payment claim, terminal-invoice decision,
 * invoice credit, and allocation (the unauthenticated callback receipt is never
 * written to the row; see below). Returns:
 *  - 'already-processed' only for a non-success state whose compare-and-set
 *    transitioned no row; captured-success replays require canonical proof;
 *  - 'deferred-non-creditable' when Daraja reports success without the
 *    CallbackMetadata needed to validate/credit it — the row stays pending for
 *    stale-payment reconciliation and the caller records a durable anomaly;
 *  - 'claimed' when this invocation won the claim but the payment is not a
 *    creditable completion (non-completed status / no invoice / no tenant);
 *  - 'claimed-and-credited' when this invocation won the transactional success
 *    path (late cash can instead be unlinked for review by that transaction).
 */
export async function settleFeePayment(
  client: FeeSettlementClient,
  pendingPayment: PendingFeePayment,
  status: string,
  receiptNumber: string | undefined,
  isCreditableCompletion: boolean,
  providerAmount: string | null,
  settlementClient: MobileMoneySettlementClient =
    client as MobileMoneySettlementClient,
  explicitReference?: string,
): Promise<SettlementResult> {
  // ResultCode 0 without CallbackMetadata is not safe to settle: there is no
  // provider amount/receipt to validate and therefore no invoice credit can
  // follow. Crucially, do this BEFORE the pending->completed compare-and-set.
  // Leaving the row pending keeps it visible to stale-payment reconciliation;
  // the caller also writes a checked, durable webhook_logs anomaly while
  // still ACKing Daraja so provider retries remain stopped.
  if (
    status === "completed" &&
    (!isCreditableCompletion || !receiptNumber || !providerAmount)
  ) {
    return "deferred-non-creditable";
  }

  if (!pendingPayment.tenant_id) {
    throw new RetryableMpesaSettlementError(
      `payment ${pendingPayment.id} has no tenant`,
    );
  }

  const providerReference = explicitReference ?? pendingPayment.payment_reference;
  if (!providerReference) {
    throw new RetryableMpesaSettlementError(
      `payment ${pendingPayment.id} has no provider reference`,
    );
  }

  const processedAt = new Date().toISOString();

  if (status === "completed") {
    // The callback's MpesaReceiptNumber is NOT written to the row here: the
    // Daraja query returns no receipt, so nothing authenticates it, and a
    // pre-settlement write would leave a forged value on a pending row (and
    // could collide with the (tenant_id, receipt_number) unique index) if the
    // settlement then failed. The payment keeps its own generated
    // receipt_number; the provider receipt is retained in webhook_logs.
    const priorMetadata =
      pendingPayment.metadata && !Array.isArray(pendingPayment.metadata)
        ? pendingPayment.metadata
        : {};
    let settlement: Awaited<ReturnType<typeof settleMobileMoneyFeePayment>>;
    try {
      settlement = await settleMobileMoneyFeePayment(settlementClient, {
        paymentId: pendingPayment.id,
        tenantId: pendingPayment.tenant_id,
        providerAmount,
        providerCurrency: "KES",
        providerReference,
        provider: "mpesa",
        metadata: priorMetadata,
        processedAt,
      });
    } catch (error) {
      throw new RetryableMpesaSettlementError(
        `atomic fee settlement failed for ${pendingPayment.id}: ${
          errorText(error)
        }`,
      );
    }
    if (settlement.state === "retryable-error") {
      throw new RetryableMpesaSettlementError(
        `atomic fee settlement failed for ${pendingPayment.id}: ${
          errorText(settlement.error)
        }`,
      );
    }
    if (settlement.state === "quarantined") {
      return "deferred-non-creditable";
    }
    if (settlement.state === "unchanged") {
      throw new RetryableMpesaSettlementError(
        `captured payment ${pendingPayment.id} had no canonical settlement claim`,
      );
    }
    return pendingPayment.invoice_id ? "claimed-and-credited" : "claimed";
  }

  const { data: claimedPayment, error: claimError } = await client
    .from("payments")
    .update({
      status,
      updated_at: processedAt,
    })
    .eq("id", pendingPayment.id)
    .eq("tenant_id", pendingPayment.tenant_id)
    .eq("payment_reference", providerReference)
    .eq("payment_method", "mpesa")
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError) {
    throw new RetryableMpesaSettlementError(
      `payments ${status}-flip failed for ${pendingPayment.id}: ${
        claimError instanceof Error ? claimError.message : String(claimError)
      }`,
    );
  }

  // No row transitioned -> a concurrent/replayed callback already settled
  // this payment. Crediting here would double-count the invoice.
  if (!claimedPayment) {
    return "already-processed";
  }

  return "claimed";
}

/**
 * Re-arm reconciliation after the invoice credit RPC fails. Supabase writes
 * resolve with `{ error }`, so awaiting this update without inspecting the
 * result would silently leave the payment completed and suppress every retry.
 */
export async function revertClaimedFeePayment(
  client: FeeClaimRevertClient,
  paymentId: string,
): Promise<void> {
  const { error } = await client
    .from("payments")
    .update({ status: "pending", updated_at: new Date().toISOString() })
    .eq("id", paymentId)
    .eq("status", "completed");

  if (error) {
    throw new Error(
      `Payment claim revert failed for ${paymentId}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Require the canonical locked relation/allocation proof for a cash replay. */
export async function confirmMpesaCapturedFeeReplay(
  settlementClient: MobileMoneySettlementClient,
  payment: {
    id: string;
    tenant_id: unknown;
    payment_reference?: unknown;
    metadata?: unknown;
  },
  providerAmount: string,
  explicitReference?: string,
): Promise<"settled" | "quarantined"> {
  const providerReference = explicitReference ??
    (typeof payment.payment_reference === "string"
      ? payment.payment_reference
      : undefined);
  if (!providerReference) {
    throw new RetryableMpesaSettlementError(
      `existing payment ${payment.id} has no provider reference`,
    );
  }
  if (typeof payment.tenant_id !== "string" || !payment.tenant_id) {
    throw new RetryableMpesaSettlementError(
      `existing payment ${payment.id} has no tenant`,
    );
  }
  const replay = await settleMobileMoneyFeePayment(settlementClient, {
    paymentId: payment.id,
    tenantId: payment.tenant_id,
    providerAmount,
    providerCurrency: "KES",
    providerReference,
    provider: "mpesa",
    metadata: payment.metadata && typeof payment.metadata === "object" &&
        !Array.isArray(payment.metadata)
      ? payment.metadata as Record<string, unknown>
      : {},
    processedAt: new Date().toISOString(),
  });
  if (replay.state === "settled" || replay.state === "quarantined") {
    return replay.state;
  }
  throw new RetryableMpesaSettlementError(
    `captured payment ${payment.id} had no canonical replay proof`,
  );
}

// ---------------------------------------------------------------------------
// Payload structural validation
// ---------------------------------------------------------------------------

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const keys = Object.keys(value);
  return required.every((key) => keys.includes(key)) &&
    keys.every((key) => required.includes(key) || optional.includes(key));
}

/** Daraja ids are ~30 characters; anything longer is not a Daraja id. */
export const MAX_REFERENCE_LENGTH = 128;

export function isValidMpesaCallback(value: unknown): value is MpesaCallback {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const v = value as Record<string, unknown>;
  if (!exactKeys(v, ["Body"])) return false;

  if (typeof v.Body !== "object" || v.Body === null || Array.isArray(v.Body)) {
    return false;
  }
  const body = v.Body as Record<string, unknown>;
  if (!exactKeys(body, ["stkCallback"])) return false;

  if (
    typeof body.stkCallback !== "object" || body.stkCallback === null ||
    Array.isArray(body.stkCallback)
  ) {
    return false;
  }
  const stk = body.stkCallback as Record<string, unknown>;
  if (
    !exactKeys(stk, [
      "MerchantRequestID",
      "CheckoutRequestID",
      "ResultCode",
      "ResultDesc",
    ], ["CallbackMetadata"])
  ) return false;
  if (stk.CallbackMetadata !== undefined) {
    if (
      !stk.CallbackMetadata || typeof stk.CallbackMetadata !== "object" ||
      Array.isArray(stk.CallbackMetadata)
    ) return false;
    const metadata = stk.CallbackMetadata as Record<string, unknown>;
    if (!exactKeys(metadata, ["Item"]) || !Array.isArray(metadata.Item)) {
      return false;
    }
    for (const item of metadata.Item) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return false;
      }
      const row = item as Record<string, unknown>;
      if (
        !exactKeys(row, ["Name", "Value"]) ||
        typeof row.Name !== "string" || !row.Name.trim() ||
        !((typeof row.Value === "string" && row.Value.trim()) ||
          (typeof row.Value === "number" && Number.isFinite(row.Value)))
      ) {
        return false;
      }
    }
  }

  return (
    typeof stk.MerchantRequestID === "string" &&
    stk.MerchantRequestID.length > 0 &&
    stk.MerchantRequestID.length <= MAX_REFERENCE_LENGTH &&
    typeof stk.CheckoutRequestID === "string" &&
    stk.CheckoutRequestID.length > 0 &&
    stk.CheckoutRequestID.length <= MAX_REFERENCE_LENGTH &&
    typeof stk.ResultCode === "number" &&
    Number.isSafeInteger(stk.ResultCode) &&
    typeof stk.ResultDesc === "string"
  );
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

export type EnvReader = (name: string) => string | undefined;
const defaultEnv: EnvReader = (name) => Deno.env.get(name);

/** The rows this handler reads; every column is validated where it is used. */
export interface WebhookDbRow {
  id: string;
  tenant_id: string;
  status: string;
  amount: DecimalMoneyString | null;
  currency: string | null;
  invoice_id: string | null;
  payment_reference: string;
  metadata: Record<string, unknown> | null;
  provider?: string;
  event_id?: string | null;
  payload?: unknown;
}
interface WebhookDbError {
  message?: string;
  code?: string;
}
type WebhookDbResult<T> = PromiseLike<{
  data: T | null;
  error: WebhookDbError | null;
}>;
/** Narrow fluent surface of the Supabase client used by this handler. */
export interface WebhookDbQuery extends WebhookDbResult<WebhookDbRow[]> {
  select(columns: string): WebhookDbQuery;
  eq(column: string, value: unknown): WebhookDbQuery;
  neq(column: string, value: unknown): WebhookDbQuery;
  limit(count: number): WebhookDbQuery;
  maybeSingle(): WebhookDbResult<WebhookDbRow>;
}
export interface WebhookDb {
  from(table: string): {
    select(columns: string): WebhookDbQuery;
    update(values: Record<string, unknown>): WebhookDbQuery;
    insert(row: Record<string, unknown>): WebhookDbResult<null>;
  };
}

/** Test seams; serve() never passes these, so production uses the defaults. */
export interface MpesaWebhookDependencies {
  supabase?: WebhookDb;
  settlementClient?: MobileMoneySettlementClient;
  /** Constant-time secret comparison; tests inject a spy. */
  secretEquals?: (presented: string, expected: string) => boolean;
  verify?: (
    facts: Parameters<typeof verifyMpesaCallback>[0],
  ) => Promise<MpesaVerification>;
}

/** Safaricom stops on a 4xx; when its durable record could not land, retry. */
function recordUnavailableResponse(): Response {
  return new Response(
    JSON.stringify({
      ResultCode: 1,
      ResultDesc: "Rejection could not be recorded; retry",
    }),
    { status: 503, headers: JSON_HEADERS },
  );
}

const QUERY_ENV_NAMES = [
  "MPESA_CONSUMER_KEY",
  "MPESA_CONSUMER_SECRET",
  "MPESA_PASSKEY",
  "MPESA_SHORTCODE",
  "MPESA_ENVIRONMENT",
] as const;

/**
 * Fail closed on missing platform configuration: no `!` assertions, no `as`
 * casts and no empty-string fallbacks that would build a client against
 * nothing. Injected test clients bypass the platform environment entirely.
 */
function resolveClients(
  readEnv: EnvReader,
  dependencies: MpesaWebhookDependencies,
): { supabase: WebhookDb; settlementClient: MobileMoneySettlementClient } | null {
  if (dependencies.supabase && dependencies.settlementClient) {
    return {
      supabase: dependencies.supabase,
      settlementClient: dependencies.settlementClient,
    };
  }
  const supabaseUrl = readEnv("SUPABASE_URL");
  const supabaseKey = readEnv("SUPABASE_SERVICE_ROLE_KEY");
  const backendUrl = readEnv("BACKEND_URL");
  if (!supabaseUrl || !supabaseKey || !backendUrl) return null;
  return {
    supabase: dependencies.supabase ?? createClient(supabaseUrl, supabaseKey),
    settlementClient: dependencies.settlementClient ??
      createCanonicalMobileMoneySettlementClient({
        backendUrl,
        serviceRoleKey: supabaseKey,
      }),
  };
}

// `readEnv` is injectable so the gates are testable without env permissions;
// serve() below never passes it, so production always reads Deno.env.
export const handleMpesaWebhook = async (
  req: Request,
  readEnv: EnvReader = defaultEnv,
  dependencies: MpesaWebhookDependencies = {},
) => {
  // --- Defense-in-depth layer 1: out-of-band shared secret ----------------
  // Daraja does not cryptographically sign its callbacks, so the IP allowlist
  // below is not sufficient on its own (there is no signature to verify). We additionally require a
  // shared secret that only Safaricom config knows, embedded in the callback
  // URL path/query (e.g. .../mpesa-webhook?s=<random-32B>, or as the trailing
  // path segment). The secret is read from MPESA_WEBHOOK_SECRET. If the env
  // var is unset we fail closed — never accept an unverified callback.
  //
  // The real authenticity control is the Daraja STK Push Query re-query below
  // (before any state change); this secret and the IP allowlist are extra
  // layers.
  //
  // LAUNCH GATE: the Supabase project network IP allowlist (dashboard ->
  // Edge Functions network restrictions) MUST ALSO be enabled for this
  // function.
  const webhookSecret = readEnv("MPESA_WEBHOOK_SECRET");
  if (!webhookSecret) {
    console.error(
      "[M-Pesa Webhook] MPESA_WEBHOOK_SECRET not configured — rejecting all requests",
    );
    return new Response(
      JSON.stringify({ error: "Webhook secret not configured" }),
      { status: 503, headers: JSON_HEADERS },
    );
  }
  const url = new URL(req.url);
  // Accept the secret either as a query param (?s= / ?secret=) or as the last
  // path segment, so Safaricom can be configured with whichever URL shape.
  // An empty `?s=` must not shadow a later source, so take the first
  // NON-EMPTY candidate rather than the first present one.
  const pathSegments = url.pathname.split("/").filter(Boolean);
  const presentedSecret = [
    url.searchParams.get("s"),
    url.searchParams.get("secret"),
    pathSegments.length > 1 ? pathSegments[pathSegments.length - 1] : null,
  ].find((candidate) => candidate) ?? "";
  const secretEquals = dependencies.secretEquals ?? timingSafeEqual;
  if (!secretEquals(presentedSecret, webhookSecret)) {
    console.warn(
      "[M-Pesa Webhook] REJECTED — missing/invalid webhook path secret",
    );
    return new Response(
      JSON.stringify({ error: "Forbidden" }),
      { status: 403, headers: JSON_HEADERS },
    );
  }

  // --- Defense-in-depth layer 2: source-IP allowlist ----------------------
  // DEFENCE IN DEPTH ONLY, NOT AUTHENTICATION. The client IP is read from
  // x-forwarded-for under the explicit hop rules in source-ip-allowlist.ts
  // (rightmost-trusted-hop; left-hand entries are client-supplied and ignored).
  // No Supabase document guarantees that header is unforgeable, so a spoofed
  // chain may pass this layer; the STK Push Query re-query below is what
  // stops forged callbacks. Config is re-validated per request so a bad
  // value can never fail open.
  const decision = decideSourceIp(
    req.headers,
    readEnv(ALLOWLIST_ENV),
    readEnv(TRUSTED_HOPS_ENV),
  );
  if (decision.kind === "misconfigured") {
    console.error(
      `[M-Pesa Webhook] ${ALLOWLIST_ENV} unusable (${decision.reason}) — rejecting all requests`,
    );
    return new Response(
      JSON.stringify({
        error: "Source allowlist not configured",
        code: "MPESA_ALLOWLIST_NOT_CONFIGURED",
      }),
      { status: 503, headers: JSON_HEADERS },
    );
  }
  const clientIP = decision.ip;
  if (decision.kind === "denied") {
    console.warn(
      `[M-Pesa Webhook] REJECTED — unauthorized source IP (${CLIENT_IP_HEADER}): "${
        safeLogValue(req.headers.get(CLIENT_IP_HEADER) ?? "") || "(none)"
      }"`,
    );
    return new Response(
      JSON.stringify({ error: "Forbidden" }),
      { status: 403, headers: JSON_HEADERS },
    );
  }

  // Audit log: every accepted request is recorded with its source IP.
  console.log(`[M-Pesa Webhook] Accepted request from IP: ${clientIP}`);

  // Webhooks are POST-only — reject anything else early.
  if (req.method !== "POST") {
    console.warn(
      `[M-Pesa Webhook] Rejected non-POST method: ${req.method} from ${clientIP}`,
    );
    return new Response(
      JSON.stringify({ error: "Method Not Allowed" }),
      { status: 405, headers: JSON_HEADERS },
    );
  }

  // Hoisted above the try so the top-level catch can still persist a durable
  // webhook_logs record even when processing fails mid-way.
  // Fail closed on missing platform configuration: no `!` assertions and no
  // empty-string fallbacks that would build a client against nothing.
  const clients = resolveClients(readEnv, dependencies);
  if (!clients) {
    console.error(
      "[M-Pesa Webhook] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / BACKEND_URL not configured — rejecting request",
    );
    return new Response(
      JSON.stringify({ ResultCode: 1, ResultDesc: "Server not configured" }),
      { status: 503, headers: JSON_HEADERS },
    );
  }
  const { supabase, settlementClient } = clients;

  // The raw body is captured for the durable error record ONLY after the
  // provider has confirmed the callback, and the tenant only from the stored
  // payment row it was bound to: nothing attacker-supplied is stored or used
  // as a lookup key before that.
  let rawForErrorLog: unknown = null;
  let boundTenantId: string | null = null;
  let confirmedFacts: CallbackFacts | null = null;
  let unconfirmedFacts: CallbackFacts | null = null;

  try {
    // --- Parse and structurally validate the payload --------------------
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      console.warn(`[M-Pesa Webhook] Invalid JSON body from IP: ${clientIP}`);
      return new Response(
        JSON.stringify({ error: "Bad Request" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    if (!isValidMpesaCallback(rawBody)) {
      console.warn(
        `[M-Pesa Webhook] Payload failed structural validation from IP: ${clientIP}`,
      );
      return new Response(
        JSON.stringify({ error: "Bad Request" }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const callback = rawBody;
    const { MerchantRequestID, CheckoutRequestID, ResultCode } =
      callback.Body.stkCallback;
    const successDetails = ResultCode === 0 ? extractMetadata(callback) : null;

    console.log("[M-Pesa Webhook] Callback received:", {
      merchantRequestId: MerchantRequestID,
      checkoutRequestId: CheckoutRequestID,
      resultCode: ResultCode,
      sourceIP: clientIP,
    });

    // --- Authenticity: server-side re-query BEFORE any state change --------
    // Daraja callbacks are unsigned, so nothing below (reference repair,
    // idempotency replay re-settlement, receipt write, failure flips, credit)
    // may run until the provider itself confirms this transaction. A
    // contradicting answer is a forged callback (403, no state change); an
    // outage / unverifiable answer is retryable (503, no state change).
    const facts: CallbackFacts = {
      checkoutRequestId: CheckoutRequestID,
      merchantRequestId: MerchantRequestID,
      resultCode: ResultCode,
      amount: successDetails?.amount ?? null,
    };
    unconfirmedFacts = facts;
    let verification: MpesaVerification;
    try {
      verification = await (dependencies.verify
        ? dependencies.verify(facts)
        : verifyMpesaCallback(
          facts,
          Object.fromEntries(
            QUERY_ENV_NAMES.map((name) => [name, readEnv(name)]),
          ),
        ));
    } catch (error) {
      if (!(error instanceof MpesaStatusUnavailableError)) throw error;
      console.error(
        error instanceof MpesaQueryConfigError
          ? "[M-Pesa Webhook] Authoritative status query NOT CONFIGURED/REFUSED (operator action):"
          : "[M-Pesa Webhook] Authoritative status query unavailable:",
        error.message,
      );
      // Nothing is authenticated yet: log with a null tenant and no raw body.
      await logUnverifiedCallback(
        supabase,
        facts,
        clientIP,
        "verification_unavailable",
        error.message,
        null,
      );
      return new Response(
        JSON.stringify({
          ResultCode: 1,
          ResultDesc: "Payment status could not be verified; retry",
        }),
        { status: 503, headers: JSON_HEADERS },
      );
    }
    if (verification.kind !== "confirmed") {
      console.warn(
        `[M-Pesa Webhook] REJECTED — provider did not confirm callback (${verification.reason})`,
      );
      // 4xx tells Safaricom to stop, so the durable (tenant-less) record must
      // land first; if it cannot, answer a retryable 503 instead.
      const recorded = await logUnverifiedCallback(
        supabase,
        facts,
        clientIP,
        "verification_rejected",
        verification.reason,
        null,
      );
      if (!recorded) return recordUnavailableResponse();
      return new Response(
        JSON.stringify({ error: "Callback not confirmed by provider" }),
        { status: 403, headers: JSON_HEADERS },
      );
    }

    // From here the provider has confirmed the CheckoutRequestID and result
    // code, so the body may be kept for the durable error record.
    rawForErrorLog = rawBody;
    confirmedFacts = facts;

    // The initiator first stores an opaque local reservation, then learns
    // Daraja's CheckoutRequestID. Repair an interrupted handoff before
    // idempotency or settlement looks up the provider identity. The
    // database alias survives a lost initiator response; the exact URL
    // hint covers a callback racing that alias write.
    try {
      const repair = await repairMpesaReferenceForCallback({
        checkoutRequestId: CheckoutRequestID,
        reservationHint: readMpesaReservationHint(url),
        readAlias: () =>
          supabase
            .from("webhook_logs")
            .select("id, provider, event_id, payload")
            .eq("provider", MPESA_HANDOFF_ALIAS_PROVIDER)
            .eq("event_id", CheckoutRequestID)
            .limit(2),
        readMappedReservation: () =>
          supabase
            .from("subscription_payments")
            .select("id, tenant_id, invoice_id, payment_reference, status")
            .eq("payment_reference", CheckoutRequestID)
            .eq("payment_method", "mpesa")
            .limit(2),
        readLocalReservation: (identity) =>
          supabase
            .from("subscription_payments")
            .select("id, tenant_id, invoice_id, payment_reference, status")
            .eq("id", identity.reservationId)
            .eq("tenant_id", identity.tenantId)
            .eq("invoice_id", identity.invoiceId)
            .eq("payment_method", "mpesa")
            .eq("payment_reference", identity.localReference)
            .eq("status", "pending")
            .limit(2),
        updateLocalReservation: (identity) =>
          supabase
            .from("subscription_payments")
            .update({ payment_reference: CheckoutRequestID })
            .eq("id", identity.reservationId)
            .eq("tenant_id", identity.tenantId)
            .eq("invoice_id", identity.invoiceId)
            .eq("payment_method", "mpesa")
            .eq("payment_reference", identity.localReference)
            .eq("status", "pending")
            .select("id"),
      });
      if (repair === "repaired") {
        console.info(
          "[M-Pesa Webhook] Repaired interrupted reference handoff:",
          CheckoutRequestID,
        );
      }
    } catch (error) {
      throw new RetryableMpesaSettlementError(
        `M-Pesa reference handoff repair failed for ${CheckoutRequestID}: ${
          errorText(error)
        }`,
      );
    }

    // --- Local binding: callback vs the STORED payment --------------------
    // The provider re-query carries no amount/account/receipt, so the
    // callback's own amount is compared with the stored payment before any
    // write below (receipt, failure flip, replay re-settle, credit). A
    // mismatch is rejected with no state change and a durable record scoped
    // to the stored row's tenant.
    const binding = await bindCallbackToLocalPayment(supabase, facts)
      .catch((error: unknown) => {
        if (error instanceof MpesaLocalLookupError) {
          throw new RetryableMpesaSettlementError(error.message);
        }
        throw error;
      });
    if (binding.kind === "mismatch") {
      console.warn(
        `[M-Pesa Webhook] REJECTED — callback does not match the stored payment (${binding.reason})`,
      );
      // Same rule as the provider 403: Safaricom stops on a 4xx, so the record
      // must be durable before it is returned.
      const recorded = await logUnverifiedCallback(
        supabase,
        facts,
        clientIP,
        "local_binding_mismatch",
        binding.reason,
        binding.tenantId,
      );
      if (!recorded) return recordUnavailableResponse();
      return new Response(
        JSON.stringify({ error: "Callback does not match the stored payment" }),
        { status: 403, headers: JSON_HEADERS },
      );
    }

    boundTenantId = binding.tenantId;

    // --- Idempotency check ----------------------------------------------
    // If a payment for this CheckoutRequestID already exists in a
    // non-pending state it has already been processed (possibly on a
    // previous retry from Safaricom).  Acknowledge the callback without
    // re-processing to avoid double-crediting. Checks BOTH the student-fee
    // `payments` table and the owner-subscription `subscription_payments`
    // table, since this endpoint reconciles both flows.
    const { data: existingPayment, error: existingPaymentError } =
      await supabase
        .from("payments")
        .select("id, tenant_id, status, amount, currency, invoice_id, metadata")
        .eq("payment_reference", CheckoutRequestID)
        .eq("payment_method", "mpesa")
        .neq("status", "pending")
        .maybeSingle();
    if (existingPaymentError) {
      throw new RetryableMpesaSettlementError(
        `payments idempotency lookup failed for ${CheckoutRequestID}: ${
          existingPaymentError.message ?? String(existingPaymentError)
        }`,
      );
    }

    const { data: existingSub, error: existingSubError } = existingPayment
      ? { data: null, error: null }
      : await supabase
        .from("subscription_payments")
        .select(
          "id, tenant_id, status, amount, currency, invoice_id, payment_reference",
        )
        .eq("payment_reference", CheckoutRequestID)
        .eq("payment_method", "mpesa")
        .neq("status", "pending")
        .maybeSingle();
    if (existingSubError) {
      throw new RetryableMpesaSettlementError(
        `subscription_payments idempotency lookup failed for ${CheckoutRequestID}: ${
          existingSubError.message ?? String(existingSubError)
        }`,
      );
    }

    if (existingPayment && ResultCode === 0) {
      if (!successDetails) {
        throw new RetryableMpesaSettlementError(
          `captured payment ${existingPayment.id} replay had malformed CallbackMetadata`,
        );
      }
      // Settle with the STORED row's amount (binding refuses a reference
      // present in both tables), never the callback's own figure.
      if (binding.flow !== "fee" || !binding.storedAmount) {
        throw new RetryableMpesaSettlementError(
          `captured payment ${existingPayment.id} replay has no stored amount`,
        );
      }
      await confirmMpesaCapturedFeeReplay(
        settlementClient,
        existingPayment,
        binding.storedAmount,
        CheckoutRequestID,
      );
    }

    if (existingSub && ResultCode === 0) {
      if (!successDetails) {
        throw new RetryableMpesaSettlementError(
          `captured subscription ${existingSub.id} replay had malformed CallbackMetadata`,
        );
      }
      if (binding.flow !== "subscription" || !binding.storedAmount) {
        throw new RetryableMpesaSettlementError(
          `captured subscription ${existingSub.id} replay has no stored amount`,
        );
      }
      const replay = await settleSubscriptionPayment(
        supabase,
        existingSub,
        "completed",
        binding.storedAmount,
        settlementClient,
        CheckoutRequestID,
      );
      if (replay !== "settled" && replay !== "quarantined") {
        throw new RetryableMpesaSettlementError(
          `captured subscription ${existingSub.id} replay was not canonical`,
        );
      }
      return new Response(
        JSON.stringify({
          ResultCode: 0,
          ResultDesc: replay === "settled"
            ? "Already processed"
            : "Review required",
          ...(replay === "quarantined" ? { needs_review: true } : {}),
        }),
        { status: 200, headers: JSON_HEADERS },
      );
    }

    if (existingPayment || existingSub) {
      console.log(
        `[M-Pesa Webhook] Idempotent duplicate — CheckoutRequestID already processed:`,
        {
          checkoutRequestId: CheckoutRequestID,
          existingStatus: (existingPayment ?? existingSub)?.status,
        },
      );
      return new Response(
        JSON.stringify({ ResultCode: 0, ResultDesc: "Already processed" }),
        { status: 200, headers: JSON_HEADERS },
      );
    }

    // --- Process the callback ------------------------------------------
    await processCallback(
      supabase,
      callback,
      clientIP,
      settlementClient,
      binding.tenantId,
    );

    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: "Success" }),
      { status: 200, headers: JSON_HEADERS },
    );
  } catch (error) {
    console.error("[M-Pesa Webhook] Unhandled error:", error);

    // Before the provider confirmed the callback nothing about it is trusted:
    // no body is stored and no ACK is given (an ACK stops Safaricom's retries).
    if (!confirmedFacts) {
      if (unconfirmedFacts) {
        await logUnverifiedCallback(
          supabase,
          unconfirmedFacts,
          clientIP,
          "unverified_error",
          errorText(error),
          null,
        );
      }
      return new Response(
        JSON.stringify({
          ResultCode: 1,
          ResultDesc: "Payment status could not be verified; retry",
        }),
        { status: 503, headers: JSON_HEADERS },
      );
    }

    // Safaricom STOPS retrying once we return ResultCode 0, so a callback
    // that fails here would otherwise be lost forever (money received, the
    // invoice never credited, unrecoverable). Persist the raw callback to
    // webhook_logs with status 'error' BEFORE returning so it is always
    // recoverable for manual reconciliation — matching the MTN/Airtel
    // webhooks' durable-record guarantee.
    const persisted = await logError(
      supabase,
      rawForErrorLog,
      clientIP,
      error,
      boundTenantId,
    );

    // This class is emitted only while the payment is still pending: its
    // completed flip never landed, or a checked compensation restored it.
    // No subscription reconciliation job exists, so a ResultCode-0 ACK
    // here would stop Safaricom and let a later initiation charge again.
    if (error instanceof RetryableMpesaSettlementError) {
      return new Response(
        JSON.stringify({ ResultCode: 1, ResultDesc: "Retry settlement" }),
        { status: 500, headers: JSON_HEADERS },
      );
    }

    if (!persisted) {
      // The durable recovery row did NOT land (supabase-js RESOLVES with
      // { error } instead of throwing, so an unchecked insert used to
      // pass for success here). ACKing now would combine a lost callback
      // with a stopped retry schedule — the payment would be permanently
      // unrecoverable. Return a NON-ACK so Safaricom retries. Redelivery
      // is safe on every path that can reach this catch:
      //  - fee path: settleFeePayment's compare-and-set claim credits
      //    exactly once, and a failed credit reverts the flip to
      //    'pending' before re-throwing, so the retry re-drives cleanly;
      //  - subscription path: the top-of-handler idempotency guard sees
      //    the non-pending row and ACKs without re-crediting.
      return new Response(
        JSON.stringify({ ResultCode: 1, ResultDesc: "Server error" }),
        { status: 500, headers: JSON_HEADERS },
      );
    }

    // Return success to M-Pesa so it does not schedule further retries for
    // errors that are on our side (e.g. DB temporarily unavailable). The
    // durable webhook_logs row above is the recovery path, not a retry.
    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: "Accepted" }),
      { status: 200, headers: JSON_HEADERS },
    );
  }
};

// Only bind the HTTP listener when run as the function entrypoint. Importing
// settleFeePayment or logError in tests must not bind 0.0.0.0:8000: sibling
// test imports otherwise collide on that port, and restricted sandboxes reject it.
if (import.meta.main) {
  // Startup validation is REPORT-ONLY by design (INV-SEC-036): an unusable
  // allowlist is logged loudly, then the function keeps serving. A boot crash
  // cannot answer callers and a crash loop would hide the cause; the
  // per-request gate in handleMpesaWebhook answers 503 while the value is
  // unusable, so it can never fail open.
  const startupProblem = startupReport(
    Deno.env.get(ALLOWLIST_ENV),
    Deno.env.get(TRUSTED_HOPS_ENV),
  );
  if (startupProblem) console.error(startupProblem);
  serve((req) => handleMpesaWebhook(req));
}

// ---------------------------------------------------------------------------
// Payment processing
// ---------------------------------------------------------------------------

export async function processCallback(
  supabase: any,
  callback: MpesaCallback,
  sourceIP: string,
  settlementClient: MobileMoneySettlementClient =
    supabase as MobileMoneySettlementClient,
  /** Tenant of the stored payment the callback was bound to, if any. */
  boundTenantId: string | null = null,
) {
  const { stkCallback } = callback.Body;
  const { CheckoutRequestID, ResultCode } = stkCallback;

  const status = parsePaymentStatus(ResultCode);
  const details = ResultCode === 0 ? extractMetadata(callback) : null;

  // This callback may settle EITHER a student-fee payment (`payments`,
  // created by the backend /finance gateway path) OR an owner-subscription
  // payment (`subscription_payments`, created by initiate-mpesa-payment).
  // The CheckoutRequestID is globally unique, so reconcile the student-fee
  // row first and fall back to the subscription row only if none exists.
  const { data: pendingPayment, error: pendingPaymentError } = await supabase
    .from("payments")
    .select("*")
    .eq("payment_reference", CheckoutRequestID)
    .eq("payment_method", "mpesa")
    .eq("status", "pending")
    .maybeSingle();
  if (pendingPaymentError) {
    throw new RetryableMpesaSettlementError(
      `payments pending lookup failed for ${CheckoutRequestID}: ${
        pendingPaymentError.message ?? String(pendingPaymentError)
      }`,
    );
  }

  if (pendingPayment) {
    // --- Student-fee flow -------------------------------------------------
    const hasUsableMetadata = hasUsableSuccessMetadata(details);
    if (status === "completed" && !hasUsableMetadata) {
      const anomaly = new Error(
        `ResultCode 0 without usable CallbackMetadata for pending payment ${pendingPayment.id} ` +
          `(CheckoutRequestID ${CheckoutRequestID}); left pending for reconciliation`,
      );
      // Check usability before amount mismatch handling: an amount with
      // no receipt previously marked the payment failed instead of
      // leaving the unverified success pending for reconciliation.
      console.error(
        "[M-Pesa Webhook] SUCCESS CALLBACK NOT CREDITABLE:",
        anomaly.message,
      );
      const persisted = await logError(
        supabase,
        callback,
        sourceIP,
        anomaly,
        pendingPayment.tenant_id ?? boundTenantId,
      );
      if (!persisted) {
        console.error(
          "[M-Pesa Webhook] Anomaly log persistence failed; payment remains pending:",
          pendingPayment.id,
        );
        // Returning normally makes the outer handler ACK ResultCode 0,
        // after which Safaricom stops retrying. With neither settlement
        // nor a recovery row, the captured payment is permanently lost.
        throw new RetryableMpesaSettlementError(
          `Unable to persist uncreditable success callback for payment ${pendingPayment.id}`,
        );
      }
      throw new RetryableMpesaSettlementError(
        `Captured payment ${pendingPayment.id} lacks exact CallbackMetadata`,
      );
    }

    // payment_reference stays the CheckoutRequestID for the row's lifetime:
    // it is the key the backend status endpoints poll
    // (/finance/mpesa/status/:id) and the key this webhook's own duplicate
    // guard looks up. The M-Pesa receipt goes to receipt_number instead
    // (PR #161 review P2 — the old reference rewrite made completed
    // payments unfindable by their checkout id).
    //
    // Settle through the same transactional fee RPC as MTN/Airtel/Stripe.
    // Concurrent callbacks can both pre-write the identical Daraja receipt,
    // but exactly one transaction claims the pending row, locks the invoice,
    // and either credits it or quarantines late cash for review. The loser
    // confirms the winner's terminal state before acknowledging the replay.
    let settlement: SettlementResult;
    try {
      settlement = await settleFeePayment(
        supabase,
        pendingPayment as PendingFeePayment,
        status,
        details?.mpesaReceiptNumber,
        hasUsableMetadata,
        details?.amount ?? null,
        settlementClient,
        CheckoutRequestID,
      );
    } catch (creditErr) {
      // A failed compare-and-set never claimed the row, so there is
      // nothing to compensate. Preserve the retryable classification.
      if (creditErr instanceof RetryableMpesaSettlementError) {
        throw creditErr;
      }
      // The credit failed AFTER the claim flipped the row to 'completed'.
      // REVERT it to 'pending' (guarded by status='completed' so only this
      // invocation's flip is undone) so the stale-payment reconciliation
      // cron re-processes it and the idempotency guard no longer suppresses
      // a Safaricom retry. Re-throw so the top-level catch ALSO persists a
      // durable webhook_logs 'error' record for manual reconciliation.
      console.error(
        "[M-Pesa Webhook] Invoice credit failed; reverting completed->pending for",
        pendingPayment.id,
        creditErr,
      );
      try {
        await revertClaimedFeePayment(supabase, pendingPayment.id);
      } catch (revertError) {
        console.error(
          "[M-Pesa Webhook] CRITICAL: failed to revert completed->pending for",
          pendingPayment.id,
          revertError,
        );
        throw new Error(
          `Invoice credit failed and payment claim revert failed for ${pendingPayment.id}: ${
            revertError instanceof Error
              ? revertError.message
              : String(revertError)
          }`,
        );
      }
      throw new RetryableMpesaSettlementError(
        `Invoice credit failed for payment ${pendingPayment.id}: ${
          creditErr instanceof Error ? creditErr.message : String(creditErr)
        }`,
      );
    }

    if (settlement === "already-processed") {
      console.info(
        "[M-Pesa Webhook] Concurrent processing detected — payment already claimed:",
        CheckoutRequestID,
      );
    }

    await logCallback(
      supabase,
      callback,
      sourceIP,
      pendingPayment.tenant_id ?? boundTenantId,
    );
    return;
  }

  // --- Owner-subscription flow ---------------------------------------------
  const { data: pendingSub, error: pendingSubError } = await supabase
    .from("subscription_payments")
    .select(
      "id, tenant_id, invoice_id, status, amount, currency, payment_reference",
    )
    .eq("payment_reference", CheckoutRequestID)
    .eq("payment_method", "mpesa")
    .eq("status", "pending")
    .maybeSingle();
  if (pendingSubError) {
    throw new RetryableMpesaSettlementError(
      `subscription_payments pending lookup failed for ${CheckoutRequestID}: ${
        pendingSubError.message ?? String(pendingSubError)
      }`,
    );
  }

  if (pendingSub) {
    const hasUsableMetadata = hasUsableSuccessMetadata(details);
    if (status === "completed" && !hasUsableMetadata) {
      const anomaly = new Error(
        `ResultCode 0 without usable CallbackMetadata for pending subscription payment ${pendingSub.id} ` +
          `(CheckoutRequestID ${CheckoutRequestID}); left pending for reconciliation`,
      );
      console.error(
        "[M-Pesa Webhook] SUBSCRIPTION SUCCESS CALLBACK NOT CREDITABLE:",
        anomaly.message,
      );
      const persisted = await logError(
        supabase,
        callback,
        sourceIP,
        anomaly,
        pendingSub.tenant_id ?? boundTenantId,
      );
      if (!persisted) {
        console.error(
          "[M-Pesa Webhook] Subscription anomaly log persistence failed; payment remains pending:",
          pendingSub.id,
        );
        // Subscription payments have no stale reconciliation job. A
        // failed anomaly write must propagate to the non-ACK handler so
        // Daraja redelivers instead of losing captured money forever.
        throw new RetryableMpesaSettlementError(
          `Unable to persist uncreditable success callback for subscription payment ${pendingSub.id}`,
        );
      }
      throw new RetryableMpesaSettlementError(
        `Captured subscription payment ${pendingSub.id} lacks exact CallbackMetadata`,
      );
    }

    const subscriptionSettlement = await settleSubscriptionPayment(
      supabase,
      pendingSub,
      status,
      details?.amount ?? null,
      settlementClient,
      CheckoutRequestID,
    );
    if (
      status === "completed" &&
      subscriptionSettlement !== "settled" &&
      subscriptionSettlement !== "quarantined"
    ) {
      throw new RetryableMpesaSettlementError(
        `subscription payment ${pendingSub.id} completion was not proven`,
      );
    }

    await logCallback(
      supabase,
      callback,
      sourceIP,
      pendingSub.tenant_id ?? boundTenantId,
    );
    return;
  }

  console.warn(
    "[M-Pesa Webhook] No pending payment found for CheckoutRequestID:",
    CheckoutRequestID,
  );
  if (status === "completed") {
    throw new RetryableMpesaSettlementError(
      `Captured M-Pesa payment ${CheckoutRequestID} has no owned local settlement target`,
    );
  }
  await logCallback(supabase, callback, sourceIP, boundTenantId);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parsePaymentStatus(resultCode: number): string {
  switch (resultCode) {
    case 0:
      return "completed";
    case 1032:
    case 1037:
      return "cancelled";
    case 1:
    case 2001:
      return "failed";
    default:
      return "pending";
  }
}

function hasUsableSuccessMetadata(
  details: ReturnType<typeof extractMetadata>,
): boolean {
  return details !== null;
}

export function extractMetadata(callback: MpesaCallback) {
  const metadata = callback.Body.stkCallback.CallbackMetadata;
  if (!metadata || !Array.isArray(metadata.Item)) return null;

  const required = new Set([
    "Amount",
    "MpesaReceiptNumber",
    "TransactionDate",
    "PhoneNumber",
  ]);
  if (metadata.Item.length !== required.size) return null;
  const values = new Map<string, string | number>();
  for (const item of metadata.Item) {
    if (!required.has(item.Name) || values.has(item.Name)) return null;
    values.set(item.Name, item.Value);
  }
  const amount = canonicalAuthenticatedProviderAmount(values.get("Amount"));
  const receipt = values.get("MpesaReceiptNumber");
  const transactionDate = values.get("TransactionDate");
  const phoneNumber = values.get("PhoneNumber");
  if (
    !amount || typeof receipt !== "string" || !receipt.trim() ||
    (typeof transactionDate !== "string" &&
      typeof transactionDate !== "number") ||
    !String(transactionDate).trim() ||
    (typeof phoneNumber !== "string" && typeof phoneNumber !== "number") ||
    !String(phoneNumber).trim()
  ) {
    return null;
  }

  return {
    amount,
    mpesaReceiptNumber: receipt.trim(),
    transactionDate: String(transactionDate),
    phoneNumber: String(phoneNumber),
  };
}

export async function logCallback(
  supabase: Pick<WebhookDb, "from">,
  callback: MpesaCallback,
  sourceIP: string,
  /**
   * Tenant of the stored payment the confirmed callback was bound to. It is
   * passed in, never looked up here by the callback's own CheckoutRequestID.
   */
  tenantId: string | null,
) {
  const checkoutRequestId = callback.Body.stkCallback.CheckoutRequestID;

  if (!tenantId) {
    // webhook_logs.tenant_id is nullable. Persist the unmatched event for
    // investigation without attributing it to an arbitrary tenant.
    console.warn(
      "[M-Pesa Webhook] Cannot attribute callback — no stored payment tenant for CheckoutRequestID:",
      checkoutRequestId,
    );
  }

  // Log to webhook_logs (dedicated table with correct schema)
  const { error: insertError } = await supabase.from("webhook_logs").insert({
    tenant_id: tenantId,
    provider: "mpesa",
    event_type: "stk_callback",
    event_id: checkoutRequestId,
    payload: { ...callback, _meta: { sourceIP } },
    status: "received",
    processed_at: new Date().toISOString(),
  });
  if (insertError && insertError.code !== "23505") {
    throw new RetryableMpesaSettlementError(
      `webhook_logs insert failed for ${checkoutRequestId}: ${
        insertError.message ?? String(insertError)
      }`,
    );
  }
}

// Durable error record. Called from the top-level catch to guarantee a
// recoverable webhook_logs row on EVERY failure path — without this the
// callback is silently dropped (money received, invoice never credited) once
// we return ResultCode 0 and Safaricom stops retrying.
//
// Returns TRUE only when the webhook_logs row is CONFIRMED persisted.
// supabase-js RESOLVES with { error } and never throws, so the insert result
// MUST be inspected — an unchecked insert here silently "succeeded" while the
// recovery row never existed, and the caller then ACKed ResultCode 0 over a
// permanently lost payment. The caller gates its ACK on this flag and returns
// a non-ACK (so Safaricom retries) when the durable record did not land.
//
// event_id is left null here to avoid colliding with the unique
// (provider, event_id) index when a success-path row may already exist; the
// CheckoutRequestID is still preserved in error_message and payload._meta so
// the row remains findable for reconciliation. Wrapped in its own try/catch so
// a logging failure can never escape the caller's catch.
export async function logError(
  supabase: Pick<WebhookDb, "from">,
  rawBody: unknown,
  sourceIP: string,
  error: unknown,
  /**
   * Tenant of the stored payment a confirmed callback was bound to, or null.
   * Never resolved here from the body's attacker-supplied CheckoutRequestID.
   */
  tenantId: string | null,
): Promise<boolean> {
  try {
    const checkoutRequestId = isValidMpesaCallback(rawBody)
      ? rawBody.Body.stkCallback.CheckoutRequestID
      : null;

    const errorMessage = error instanceof Error ? error.message : String(error);

    const { error: insertError } = await supabase.from("webhook_logs").insert({
      tenant_id: tenantId,
      provider: "mpesa",
      event_type: "stk_callback",
      event_id: null,
      payload: { raw: rawBody ?? null, _meta: { sourceIP, checkoutRequestId } },
      status: "error",
      error_message: errorMessage,
      processed_at: new Date().toISOString(),
    });
    if (insertError) {
      console.error(
        "[M-Pesa Webhook] FAILED to persist error webhook_log:",
        insertError,
      );
      return false;
    }
    return true;
  } catch (logErr) {
    // Last-resort: never let logging failure mask the original error.
    console.error(
      "[M-Pesa Webhook] FAILED to persist error webhook_log:",
      logErr,
    );
    return false;
  }
}

// Durable record for a callback the provider did not (or could not) confirm,
// or that does not match the stored payment. Nothing here is authenticated, so
// the raw body is NEVER stored; only the structural facts (references and
// result code) that identify the event for reconciliation. `tenantId` is null
// unless it comes from the STORED payment row of a confirmed CheckoutRequestID
// (never from an unscoped lookup keyed on attacker-supplied input). Best
// effort: the caller's response does not depend on whether this lands.
export async function logUnverifiedCallback(
  supabase: Pick<WebhookDb, "from">,
  facts: {
    checkoutRequestId: string;
    merchantRequestId: string;
    resultCode: number;
  },
  sourceIP: string,
  outcome: string,
  detail: string,
  tenantId: string | null,
): Promise<boolean> {
  try {
    const { error } = await supabase.from("webhook_logs").insert({
      tenant_id: tenantId,
      provider: "mpesa",
      event_type: "stk_callback",
      event_id: null,
      payload: {
        facts: {
          checkoutRequestId: facts.checkoutRequestId,
          merchantRequestId: facts.merchantRequestId,
          resultCode: facts.resultCode,
        },
        _meta: { sourceIP, outcome },
      },
      status: "error",
      error_message: `${outcome}: ${detail}`,
      processed_at: new Date().toISOString(),
    });
    if (error) {
      console.error(
        "[M-Pesa Webhook] FAILED to persist unverified log:",
        error,
      );
      return false;
    }
    return true;
  } catch (logErr) {
    console.error("[M-Pesa Webhook] FAILED to persist unverified log:", logErr);
    return false;
  }
}
