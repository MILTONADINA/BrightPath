import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "npm:@supabase/supabase-js@2.108.1";
import { timingSafeEqual } from "../_shared/constant-time.ts";
import {
  ALLOWLIST_SETTING,
  CLIENT_IP_HEADER,
  decideSourceIp,
  safeLogTail,
  safeLogValue,
  startupReport,
  TRUSTED_HOPS_ENV,
} from "../_shared/source-ip-allowlist.ts";
import {
  type CallbackFacts,
  type Fetcher,
  MpesaQueryConfigError,
  MpesaStatusUnavailableError,
  type MpesaVerification,
  type TokenCache,
  verifyMpesaCallback,
} from "../_shared/mpesa-stk-query.ts";
import { resolveMpesaQueryEnv } from "../_shared/mpesa-query-credentials.ts";
import {
  bindCallbackToLocalPayment,
  MpesaLocalLookupError,
  nonEmptyTenantId,
} from "../_shared/mpesa-local-binding.ts";
import { authenticatedAmountVerdict } from "../_shared/mobile-money-payment-state.ts";
import type { MobileMoneySettlementClient } from "../_shared/mobile-money-settlement.ts";
import { createCanonicalMobileMoneySettlementClient } from "../_shared/canonical-mobile-money-settlement.ts";
import {
  MPESA_HANDOFF_ALIAS_PROVIDER,
  readMpesaReservationHint,
  repairMpesaReferenceForCallback,
} from "../_shared/mpesa-reference-handoff.ts";
import {
  meetsWebhookSecretFloor,
  MIN_WEBHOOK_SECRET_LENGTH,
  normalizeWebhookSecret,
} from "../_shared/mpesa-webhook-secret.ts";
import {
  extractMetadata,
  hasUsableSuccessMetadata,
  isValidMpesaCallback,
  type MpesaCallback,
  parsePaymentStatus,
} from "./payload.ts";
import {
  confirmMpesaCapturedFeeReplay,
  errorText,
  type PendingFeePayment,
  RetryableMpesaSettlementError,
  revertClaimedFeePayment,
  settleFeePayment,
  type SettlementResult,
  settleSubscriptionPayment,
  storeProviderReceiptReference,
} from "./settlement.ts";
import {
  logCallback,
  logError,
  logUnverifiedCallback,
  type WebhookDb,
} from "./webhook-log.ts";

// Public surface kept stable for the sibling tests and other importers.
export {
  extractMetadata,
  isValidMpesaCallback,
  MAX_REFERENCE_LENGTH,
  type MpesaCallback,
  type MpesaCallbackItem,
} from "./payload.ts";
export {
  confirmMpesaCapturedFeeReplay,
  type FeeClaimRevertClient,
  type FeeSettlementClient,
  type MpesaSubscriptionSettlement,
  type PendingFeePayment,
  type PendingSubscriptionPayment,
  RetryableMpesaSettlementError,
  revertClaimedFeePayment,
  settleFeePayment,
  type SettlementResult,
  settleSubscriptionPayment,
  storeProviderReceiptReference,
} from "./settlement.ts";
export {
  logCallback,
  logError,
  logUnverifiedCallback,
  type WebhookDb,
  type WebhookDbQuery,
  type WebhookDbRow,
} from "./webhook-log.ts";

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
// Unset, empty or malformed config rejects every callback (fail closed). The
// setting name lives in source-ip-allowlist.ts (ALLOWLIST_SETTING) only.

// JSON content-type header used on all responses (no CORS headers — this is server-to-server).
const JSON_HEADERS = { "Content-Type": "application/json" };

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

export type EnvReader = (name: string) => string | undefined;
const defaultEnv: EnvReader = (name) => Deno.env.get(name);

/** Test seams; serve() never passes these, so production uses the defaults. */
export interface MpesaWebhookDependencies {
  supabase?: WebhookDb;
  settlementClient?: MobileMoneySettlementClient;
  /** Constant-time secret comparison; tests inject a spy. */
  secretEquals?: (presented: string, expected: string) => boolean;
  /**
   * Replaces the whole verification, including credential resolution; when
   * set, the resolver is not consulted.
   */
  verify?: (
    facts: Parameters<typeof verifyMpesaCallback>[0],
  ) => Promise<MpesaVerification>;
  /** Outbound transport and token cache for the Daraja re-query; tests inject. */
  queryFetcher?: Fetcher;
  queryTokenCache?: TokenCache;
}

/**
 * A 4xx is assumed to end the provider's delivery attempts (retry behaviour is
 * not verified, docs/api/WEBHOOKS.md); when the durable record could not land,
 * answer a retryable 503 so the callback is not lost.
 */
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
):
  | { supabase: WebhookDb; settlementClient: MobileMoneySettlementClient }
  | null {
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
export { MIN_WEBHOOK_SECRET_LENGTH };

export const handleMpesaWebhook = async (
  req: Request,
  readEnv: EnvReader = defaultEnv,
  dependencies: MpesaWebhookDependencies = {},
) => {
  // --- Defense-in-depth layer 1: out-of-band shared secret ----------------
  // Daraja does not cryptographically sign its callbacks, so the IP allowlist
  // below is not sufficient on its own (there is no signature to verify). We additionally require a
  // shared secret that only Safaricom config knows, embedded in the callback
  // URL path/query (e.g. .../mpesa-webhook?s=<random-32+ chars>, or as the trailing
  // path segment). The secret is read from MPESA_WEBHOOK_SECRET. If the env
  // var is unset we fail closed — never accept an unverified callback.
  //
  // The real authenticity control is the Daraja STK Push Query re-query below
  // (before any state change); this secret and the IP allowlist are extra
  // layers.
  //
  // Nothing in this repository relies on a platform-level network restriction
  // for this function; do not assume one exists.
  // CTO ruling R-M1: the secret must be at least MIN_WEBHOOK_SECRET_LENGTH
  // characters. A shorter or unset secret answers 503 before any processing.
  const webhookSecret = normalizeWebhookSecret(
    readEnv("MPESA_WEBHOOK_SECRET"),
  );
  if (!meetsWebhookSecretFloor(webhookSecret)) {
    console.error(
      `[M-Pesa Webhook] MPESA_WEBHOOK_SECRET unset or shorter than ${MIN_WEBHOOK_SECRET_LENGTH} characters — rejecting all requests`,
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
  ].find((candidate) => candidate);
  // Explicit refusal before the comparator: no secret presented is never
  // coerced into an empty string and compared.
  if (!presentedSecret) {
    console.warn(
      "[M-Pesa Webhook] REJECTED — missing/invalid webhook path secret",
    );
    return new Response(
      JSON.stringify({ error: "Forbidden" }),
      { status: 403, headers: JSON_HEADERS },
    );
  }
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
    readEnv(ALLOWLIST_SETTING),
    readEnv(TRUSTED_HOPS_ENV),
  );
  if (decision.kind === "misconfigured") {
    console.error(
      `[M-Pesa Webhook] ${decision.setting} unusable (${decision.reason}) — rejecting all requests`,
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
      `[M-Pesa Webhook] REJECTED — unauthorized source IP: evaluated entry "${
        safeLogValue(decision.evaluated) || "(none)"
      }" of ${decision.entries} in ${CLIENT_IP_HEADER}; chain tail "${
        safeLogTail(req.headers.get(CLIENT_IP_HEADER) ?? "") || "(none)"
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
  // Tenant of the alias-proven local reservation the reference repair read,
  // set before any repair write, so a repair failure's durable error record is
  // still attributed to it instead of being written with a null tenant.
  let reservationTenantId: string | null = null;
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
          await resolveMpesaQueryEnv({
            db: supabase,
            checkoutRequestId: CheckoutRequestID,
            merchantRequestId: MerchantRequestID,
            platformEnv: Object.fromEntries(
              QUERY_ENV_NAMES.map((name) => [name, readEnv(name)]),
            ),
            encryptionKey: readEnv("ENCRYPTION_KEY"),
          }),
          dependencies.queryFetcher,
          { tokenCache: dependencies.queryTokenCache },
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
      // Safaricom's handling of a 4xx is not documented here (it may never
      // redeliver), so the durable (tenant-less) record must land first; if it cannot, answer a retryable 503 instead.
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
    // A success callback with no usable amount cannot agree with any stored
    // reservation, so it never triggers the repair write (the binding below
    // then treats the unrepaired reference as unowned and records it durably).
    const amountlessSuccess = ResultCode === 0 && facts.amount === null;
    // Tenant of the exact local reservation a rejected repair was checked
    // against; the durable alias already proved it, so the rejection record
    // is attributed to it instead of being written with a null tenant.
    let rejectedReservationTenantId: string | null = null;
    try {
      const repair = amountlessSuccess
        ? "skipped"
        : await repairMpesaReferenceForCallback({
          checkoutRequestId: CheckoutRequestID,
          reservationHint: readMpesaReservationHint(url),
          // The repair write runs before the local binding below, so the same
          // amount/currency rule is applied to the reservation row first: a
          // confirmed callback with the wrong amount repairs nothing.
          acceptLocalReservation: (row) => {
            reservationTenantId = nonEmptyTenantId(row.tenant_id);
            const accepted = row.currency === "KES"
              ? !(ResultCode === 0 && facts.amount !== null) ||
                authenticatedAmountVerdict(row.amount, facts.amount) === "match"
              : false;
            if (!accepted) {
              rejectedReservationTenantId = nonEmptyTenantId(row.tenant_id);
            }
            return accepted;
          },
          readAlias: () =>
            supabase
              .from("webhook_logs")
              .select("id, provider, event_id, payload")
              .eq("provider", MPESA_HANDOFF_ALIAS_PROVIDER)
              .eq("event_id", CheckoutRequestID)
              .limit(2),
          // Tenant- AND reservation-scoped by the alias identity:
          // payment_reference is unique only per tenant, and a manual record
          // may share it, so a reference-only lookup could match another
          // row and loop the callback on a permanent retry. A different row
          // holding the reference is the conflict guard's job below.
          readMappedReservation: (identity) =>
            supabase
              .from("subscription_payments")
              .select("id, tenant_id, invoice_id, payment_reference, status")
              .eq("id", identity.reservationId)
              .eq("tenant_id", identity.tenantId)
              .eq("payment_reference", CheckoutRequestID)
              .eq("payment_method", "mpesa")
              .limit(2),
          // Read-only guard run before the repair write: the reference must
          // not already belong to ANY stored M-Pesa payment, of any tenant and
          // in either table. A foreign row holding it would make the repaired
          // reservation ambiguous and permanently refused AFTER the write, so
          // the conflict is decided first and nothing is written.
          readFeePaymentWithReference: async () => {
            const held = (table: "payments" | "subscription_payments") =>
              supabase
                .from(table)
                .select("id")
                .eq("payment_reference", CheckoutRequestID)
                .eq("payment_method", "mpesa")
                .limit(1);
            const fees = await held("payments");
            if (fees.error || fees.data?.length) return fees;
            return await held("subscription_payments");
          },
          readLocalReservation: (identity) =>
            supabase
              .from("subscription_payments")
              .select(
                "id, tenant_id, invoice_id, payment_reference, status, amount, currency",
              )
              .eq("id", identity.reservationId)
              .eq("tenant_id", identity.tenantId)
              .eq("invoice_id", identity.invoiceId)
              .eq("payment_method", "mpesa")
              .eq("payment_reference", identity.localReference)
              .eq("status", "pending")
              .limit(2),
          updateLocalReservation: (identity) => {
            // The caller (repairMpesaReferenceForCallback) checks error and the returned id.
            return supabase
              .from("subscription_payments")
              .update({ payment_reference: CheckoutRequestID })
              .eq("id", identity.reservationId)
              .eq("tenant_id", identity.tenantId)
              .eq("invoice_id", identity.invoiceId)
              .eq("payment_method", "mpesa")
              .eq("payment_reference", identity.localReference)
              .eq("status", "pending")
              .select("id");
          },
        });
      if (repair === "rejected" || repair === "reference-conflict") {
        const reason = repair === "rejected"
          ? "callback amount or currency differs from the reservation"
          : "reference already belongs to another stored payment";
        console.warn(
          `[M-Pesa Webhook] REJECTED — callback does not match the stored payment (${reason})`,
        );
        const recorded = await logUnverifiedCallback(
          supabase,
          facts,
          clientIP,
          "local_binding_mismatch",
          reason,
          rejectedReservationTenantId ?? reservationTenantId,
        );
        if (!recorded) return recordUnavailableResponse();
        return new Response(
          JSON.stringify({
            error: "Callback does not match the stored payment",
          }),
          { status: 403, headers: JSON_HEADERS },
        );
      }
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
      // Same rule as the provider 403: a 4xx may never be redelivered (the
      // schedule is not documented here), so the record must be durable
      // before it is returned.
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

    // No stored payment matched this confirmed reference. Nothing may be
    // looked up by reference alone from here (a row inserted after the
    // binding read was never amount-checked), so the unowned outcome is
    // decided without any further payment lookup.
    if (binding.tenantId === null) {
      await recordUnownedCallback(
        supabase,
        callback,
        clientIP,
        CheckoutRequestID,
        ResultCode,
      );
      return new Response(
        JSON.stringify({ ResultCode: 0, ResultDesc: "Success" }),
        { status: 200, headers: JSON_HEADERS },
      );
    }
    boundTenantId = binding.tenantId;
    // The binding gives every owned row an id; refuse (retryably) rather than
    // ever fall back to a reference-only lookup.
    const boundPaymentId = binding.paymentId;
    if (!boundPaymentId) {
      throw new RetryableMpesaSettlementError(
        `binding returned no payment id for ${CheckoutRequestID}`,
      );
    }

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
        .select(
          "id, tenant_id, status, amount, currency, invoice_id, metadata",
        )
        .eq("payment_reference", CheckoutRequestID)
        .eq("payment_method", "mpesa")
        .eq("tenant_id", binding.tenantId)
        // The exact row the binding chose, never a fresh reference lookup.
        .eq("id", binding.paymentId)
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
        .eq("tenant_id", binding.tenantId)
        .eq("id", binding.paymentId)
        .neq("status", "pending")
        .maybeSingle();
    if (existingSubError) {
      throw new RetryableMpesaSettlementError(
        `subscription_payments idempotency lookup failed for ${CheckoutRequestID}: ${
          existingSubError.message ?? String(existingSubError)
        }`,
      );
    }

    const closedRow = [existingPayment, existingSub].find((row) =>
      row && (row.status === "failed" || row.status === "cancelled")
    );
    if (closedRow && ResultCode === 0) {
      // A re-query-confirmed capture on a fee OR subscription row already
      // closed as failed or cancelled (R-24.5): the canonical settlement
      // only moves PENDING rows, so a replay could never succeed and
      // Safaricom would retry forever. Leave the row untouched, keep a
      // durable recovery record, and ACK.
      const anomaly = new Error(
        `Confirmed capture for ${closedRow.status} payment ${closedRow.id} ` +
          `(CheckoutRequestID ${CheckoutRequestID}); manual reconciliation required`,
      );
      const persisted = await logError(
        supabase,
        callback,
        clientIP,
        anomaly,
        binding.tenantId,
      );
      if (!persisted) {
        throw new RetryableMpesaSettlementError(
          `Unable to persist recovery record for ${closedRow.status} payment ${closedRow.id}`,
        );
      }
      return new Response(
        JSON.stringify({
          ResultCode: 0,
          ResultDesc: "Review required",
          needs_review: true,
        }),
        { status: 200, headers: JSON_HEADERS },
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
      const feeReplay = await confirmMpesaCapturedFeeReplay(
        settlementClient,
        existingPayment,
        binding.storedAmount,
        CheckoutRequestID,
      );
      if (feeReplay === "quarantined") {
        return new Response(
          JSON.stringify({
            ResultCode: 0,
            ResultDesc: "Review required",
            needs_review: true,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      }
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
      { id: boundPaymentId, flow: binding.flow },
    );

    return new Response(
      JSON.stringify({ ResultCode: 0, ResultDesc: "Success" }),
      { status: 200, headers: JSON_HEADERS },
    );
  } catch (error) {
    console.error("[M-Pesa Webhook] Unhandled error:", error);

    // Before the provider confirmed the callback nothing about it is trusted:
    // no body is stored and no ACK is given (an ACK may end delivery; the
    // schedule is not documented here).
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

    // A ResultCode 0 ACK is assumed to end delivery attempts (Safaricom's
    // retry behaviour is not verified), so a callback that fails here would
    // otherwise be lost (money received, the
    // invoice never credited, unrecoverable). Persist the raw callback to
    // webhook_logs with status 'error' BEFORE returning so it is always
    // recoverable for manual reconciliation — matching the MTN/Airtel
    // webhooks' durable-record guarantee.
    const persisted = await logError(
      supabase,
      rawForErrorLog,
      clientIP,
      error,
      boundTenantId ?? reservationTenantId,
    );

    // This class is emitted only while the payment is still pending: its
    // completed flip never landed, or a checked compensation restored it.
    // No subscription reconciliation job exists, so a ResultCode-0 ACK
    // here may end delivery and let a later initiation charge again.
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
      // with possibly ended delivery — the payment could be permanently
      // unrecoverable. Return a NON-ACK so Safaricom may retry. Redelivery
      // is safe on every path that can reach this catch:
      //  - fee path: the canonical settlement transaction claims the
      //    pending row and credits exactly once, and a failed credit
      //    reverts the flip to 'pending' before re-throwing, so the retry
      //    re-drives cleanly;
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
    Deno.env.get(ALLOWLIST_SETTING),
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
  /** Tenant of the stored payment the callback was bound to (required). */
  boundTenantId: string,
  /**
   * The exact stored row the binding chose. When given, only that row (and
   * only in its own table) is looked up, so a second row sharing the
   * reference can never be settled instead.
   */
  boundPayment: { id: string; flow: "fee" | "subscription" | "none" } | null =
    null,
) {
  // Every lookup below is tenant-scoped. An absent or empty tenant is a caller
  // defect, never a licence to query by reference alone (INV-SEC-036).
  if (typeof boundTenantId !== "string" || boundTenantId.length === 0) {
    throw new RetryableMpesaSettlementError(
      "processCallback requires the tenant bound by the local binding",
    );
  }
  const { stkCallback } = callback.Body;
  const { CheckoutRequestID, ResultCode } = stkCallback;

  const status = parsePaymentStatus(ResultCode);
  const details = ResultCode === 0 ? extractMetadata(callback) : null;

  // This callback may settle EITHER a student-fee payment (`payments`,
  // created by the backend /finance gateway path) OR an owner-subscription
  // payment (`subscription_payments`, created by initiate-mpesa-payment).
  // The CheckoutRequestID is globally unique, so reconcile the student-fee
  // row first and fall back to the subscription row only if none exists.
  // With a bound tenant every lookup is scoped to it, so a row that appears
  // after the binding read can never be settled under another tenant.
  const scoped = <Q extends { eq(column: string, value: unknown): Q }>(
    query: Q,
  ): Q => query.eq("tenant_id", boundTenantId);
  const onlyBound = <Q extends { eq(column: string, value: unknown): Q }>(
    query: Q,
    flow: "fee" | "subscription",
  ): Q =>
    boundPayment && boundPayment.flow === flow
      ? query.eq("id", boundPayment.id)
      : query;
  const skipFee = boundPayment !== null && boundPayment.flow === "subscription";
  const skipSub = boundPayment !== null && boundPayment.flow === "fee";
  const { data: pendingPayment, error: pendingPaymentError } = skipFee
    ? { data: null, error: null }
    : await scoped(
      onlyBound(
        supabase
          .from("payments")
          .select("*")
          .eq("payment_reference", CheckoutRequestID)
          .eq("payment_method", "mpesa")
          .eq("status", "pending"),
        "fee",
      ),
    ).maybeSingle();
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
        boundTenantId,
      );
      if (!persisted) {
        console.error(
          "[M-Pesa Webhook] Anomaly log persistence failed; payment remains pending:",
          pendingPayment.id,
        );
        // Returning normally makes the outer handler ACK ResultCode 0,
        // after which Safaricom may stop retrying. With neither settlement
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
    // No receipt is written before settlement. Concurrent callbacks race in
    // the canonical transaction: exactly one claims the pending row, locks the
    // invoice, and either credits it or quarantines late cash for review. The
    // loser confirms the winner's terminal state before acknowledging the
    // replay.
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
        await revertClaimedFeePayment(
          supabase,
          pendingPayment.id,
          boundTenantId,
        );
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
    } else if (
      status === "completed" && settlement !== "deferred-non-creditable"
    ) {
      // Reference data only, after the re-query-gated settlement.
      await storeProviderReceiptReference(
        supabase,
        pendingPayment as PendingFeePayment,
        details?.mpesaReceiptNumber,
      );
    }

    await logCallback(
      supabase,
      callback,
      sourceIP,
      boundTenantId,
    );
    return;
  }

  // --- Owner-subscription flow ---------------------------------------------
  const { data: pendingSub, error: pendingSubError } = skipSub
    ? { data: null, error: null }
    : await scoped(
      onlyBound(
        supabase
          .from("subscription_payments")
          .select(
            "id, tenant_id, invoice_id, status, amount, currency, payment_reference",
          )
          .eq("payment_reference", CheckoutRequestID)
          .eq("payment_method", "mpesa")
          .eq("status", "pending"),
        "subscription",
      ),
    ).maybeSingle();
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
        boundTenantId,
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
      boundTenantId,
    );
    return;
  }

  await recordUnownedCallback(
    supabase,
    callback,
    sourceIP,
    CheckoutRequestID,
    ResultCode,
    boundTenantId,
  );
}

/**
 * A confirmed callback with no pending stored payment to settle: a success is
 * retryable (never dropped), anything else is only recorded.
 */
async function recordUnownedCallback(
  supabase: Pick<WebhookDb, "from">,
  callback: MpesaCallback,
  sourceIP: string,
  checkoutRequestId: string,
  resultCode: number,
  tenantId: string | null = null,
): Promise<void> {
  console.warn(
    "[M-Pesa Webhook] No pending payment found for CheckoutRequestID:",
    checkoutRequestId,
  );
  if (parsePaymentStatus(resultCode) === "completed") {
    throw new RetryableMpesaSettlementError(
      `Captured M-Pesa payment ${checkoutRequestId} has no owned local settlement target`,
    );
  }
  await logCallback(supabase, callback, sourceIP, tenantId);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
