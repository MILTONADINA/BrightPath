import { serve } from 'https://deno.land/std@0.220.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { timingSafeEqual } from '../_shared/constant-time.ts'
import {
    hasAuthenticatedAmountMismatch,
    quarantineAuthenticatedAmountMismatch,
} from '../_shared/mobile-money-payment-state.ts'
import {
    type MobileMoneySettlementClient,
    settleMobileMoneyFeePayment,
    settleMobileMoneySubscriptionPayment,
} from '../_shared/mobile-money-settlement.ts'
import {
    MPESA_HANDOFF_ALIAS_PROVIDER,
    readMpesaReservationHint,
    repairMpesaReferenceForCallback,
} from '../_shared/mpesa-reference-handoff.ts'

/**
 * M-Pesa Webhook Endpoint (Supabase Edge Function)
 *
 * Receives STK Push payment callbacks from the M-Pesa Daraja API.
 * This is a server-to-server call — no browser is involved, so CORS headers
 * are intentionally absent.
 *
 * Deploy: supabase functions deploy mpesa-webhook
 *
 * Security:
 * - Mandatory IP allowlist (Safaricom IPs only — request rejected if IP is absent or unknown)
 * - All requests logged with their source IP for audit
 * - Structural validation of the callback payload before any DB writes
 * - Idempotency guard: duplicate CheckoutRequestID is accepted but not re-processed
 */

// Safaricom M-Pesa IP addresses (production + sandbox).
// Sourced from Safaricom Daraja portal — review after each Safaricom network update.
const SAFARICOM_IPS = new Set([
    '196.201.214.200',
    '196.201.214.206',
    '196.201.213.114',
    '196.201.214.207',
    '196.201.214.208',
    '196.201.213.44',
    '196.201.212.127',
    '196.201.212.128',
    '196.201.212.129',
    '196.201.212.132',
    '196.201.212.136',
    '196.201.212.138',
])

// JSON content-type header used on all responses (no CORS headers — this is server-to-server).
const JSON_HEADERS = { 'Content-Type': 'application/json' }

interface MpesaCallbackItem {
    Name: string
    Value: string | number
}

interface MpesaCallback {
    Body: {
        stkCallback: {
            MerchantRequestID: string
            CheckoutRequestID: string
            ResultCode: number
            ResultDesc: string
            CallbackMetadata?: {
                Item: MpesaCallbackItem[]
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Testable settlement seam (R8-14)
// ---------------------------------------------------------------------------
// The student-fee settlement must apply cash EXACTLY ONCE per real payment even
// when Safaricom retries / concurrently delivers the same STK callback. A
// tenant-scoped receipt pre-write leaves the row pending; the canonical RPC
// then claims it, locks the invoice, and either credits it or quarantines late
// cash in one transaction. Replays cannot repeat either outcome. This mirrors
// MTN/Airtel/Stripe and is extracted for focused unit tests.

/** Minimal pending-payment shape needed to claim + credit. */
export type PendingFeePayment = {
    id: string
    status: string
    tenant_id: string | null
    invoice_id: string | null
    amount: number | string | null
    metadata?: Record<string, unknown> | null
}

/** Narrow client surface the settlement helper depends on (real or fake). */
interface FeeSettlementWrite {
    eq(column: string, value: unknown): FeeSettlementWrite
    select(columns: string): FeeSettlementWrite
    maybeSingle(): Promise<{ data: { id: string } | null; error: unknown }>
}

interface FeeSettlementRead {
    eq(column: string, value: unknown): FeeSettlementRead
    maybeSingle(): Promise<{ data: { status: string } | null; error: unknown }>
}

export interface FeeSettlementClient extends MobileMoneySettlementClient {
    from(table: string): {
        update(values: Record<string, unknown>): FeeSettlementWrite
        select(columns: string): FeeSettlementRead
    }
}

/** Narrow client surface used to undo a completed claim after credit fails. */
export interface FeeClaimRevertClient {
    from(table: string): {
        update(values: Record<string, unknown>): {
            eq(column: string, value: unknown): {
                eq(
                    column: string,
                    value: unknown,
                ): PromiseLike<{ error: unknown }>
            }
        }
    }
}

/** Outcome of a settlement attempt — drives logging + the caller's no-op path. */
export type SettlementResult =
    | 'claimed-and-credited'
    | 'claimed'
    | 'deferred-non-creditable'
    | 'already-processed'

export type PendingSubscriptionPayment = {
    id: string
    tenant_id: string
    invoice_id: string | null
    amount?: number | string | null
    payment_reference?: string | null
}

export class RetryableMpesaSettlementError extends Error {}

function errorText(error: unknown): string {
    if (error instanceof Error) return error.message
    if (typeof error === 'object' && error !== null && 'message' in error) {
        return String(error.message)
    }
    return String(error)
}

/**
 * Confirm and settle an owner-subscription callback.
 *
 * Completed callbacks use the provider-neutral transactional RPC so payment
 * and invoice lifecycle changes share one lock. Non-completed callbacks only
 * compare-and-set the payment row and never mutate the invoice.
 */
export async function settleSubscriptionPayment(
    client: MobileMoneySettlementClient & { from(table: string): any },
    pending: PendingSubscriptionPayment,
    status: string,
): Promise<boolean> {
    if (status === 'completed') {
        const settlement = await settleMobileMoneySubscriptionPayment(client, {
            paymentId: pending.id,
            tenantId: pending.tenant_id,
            processedAt: new Date().toISOString(),
        })
        if (settlement.state === 'retryable-error') {
            const detail = settlement.error instanceof Error
                ? settlement.error.message
                : typeof settlement.error === 'object' &&
                        settlement.error !== null &&
                        'message' in settlement.error
                    ? String(settlement.error.message)
                    : String(settlement.error)
            throw new RetryableMpesaSettlementError(
                `subscription payment settlement failed for ${pending.id}: ${detail}`,
            )
        }
        return settlement.state === 'settled'
    }

    const { data: claimed, error: claimError } = await client
        .from('subscription_payments')
        .update({ status, processed_at: new Date().toISOString() })
        .eq('id', pending.id)
        .eq('tenant_id', pending.tenant_id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()

    if (claimError) {
        throw new RetryableMpesaSettlementError(
            `subscription_payments ${status}-flip failed for ${pending.id}: ${
                claimError.message ?? 'unknown'
            }`,
        )
    }
    if (!claimed) return false
    return true
}

/**
 * Settle a still-pending fee payment exactly once. Successful callbacks first
 * persist the provider receipt while the row is pending, then use one database
 * transaction for the payment claim, terminal-invoice decision, invoice
 * credit, and allocation. Returns:
 *  - 'already-processed' when the compare-and-set claim transitioned no row
 *    (a concurrent/replayed callback won) — NO credit is issued;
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
): Promise<SettlementResult> {
    // ResultCode 0 without CallbackMetadata is not safe to settle: there is no
    // provider amount/receipt to validate and therefore no invoice credit can
    // follow. Crucially, do this BEFORE the pending->completed compare-and-set.
    // Leaving the row pending keeps it visible to stale-payment reconciliation;
    // the caller also writes a checked, durable webhook_logs anomaly while
    // still ACKing Daraja so provider retries remain stopped.
    if (status === 'completed' && (!isCreditableCompletion || !receiptNumber)) {
        return 'deferred-non-creditable'
    }

    if (!pendingPayment.tenant_id) {
        throw new RetryableMpesaSettlementError(`payment ${pendingPayment.id} has no tenant`)
    }

    const processedAt = new Date().toISOString()

    if (status === 'completed') {
        let receiptWrite: { data: { id: string } | null; error: unknown }
        try {
            receiptWrite = await client
                .from('payments')
                .update({ receipt_number: receiptNumber, updated_at: processedAt })
                .eq('id', pendingPayment.id)
                .eq('tenant_id', pendingPayment.tenant_id)
                .eq('status', 'pending')
                .select('id')
                .maybeSingle()
        } catch (error) {
            throw new RetryableMpesaSettlementError(
                `payments receipt write failed for ${pendingPayment.id}: ${errorText(error)}`,
            )
        }

        if (receiptWrite.error) {
            throw new RetryableMpesaSettlementError(
                `payments receipt write failed for ${pendingPayment.id}: ${
                    errorText(receiptWrite.error)
                }`,
            )
        }
        if (!receiptWrite.data) return 'already-processed'

        const priorMetadata = pendingPayment.metadata && !Array.isArray(pendingPayment.metadata)
            ? pendingPayment.metadata
            : {}
        let settlement: Awaited<ReturnType<typeof settleMobileMoneyFeePayment>>
        try {
            settlement = await settleMobileMoneyFeePayment(client, {
                paymentId: pendingPayment.id,
                tenantId: pendingPayment.tenant_id,
                metadata: priorMetadata,
                processedAt,
            })
        } catch (error) {
            throw new RetryableMpesaSettlementError(
                `atomic fee settlement failed for ${pendingPayment.id}: ${errorText(error)}`,
            )
        }
        if (settlement.state === 'retryable-error') {
            throw new RetryableMpesaSettlementError(
                `atomic fee settlement failed for ${pendingPayment.id}: ${
                    errorText(settlement.error)
                }`,
            )
        }
        if (settlement.state === 'unchanged') {
            let latest: { data: { status: string } | null; error: unknown }
            try {
                latest = await client
                    .from('payments')
                    .select('status')
                    .eq('id', pendingPayment.id)
                    .eq('tenant_id', pendingPayment.tenant_id)
                    .maybeSingle()
            } catch (error) {
                throw new RetryableMpesaSettlementError(
                    `payment settlement confirmation failed for ${pendingPayment.id}: ${
                        errorText(error)
                    }`,
                )
            }
            if (latest.error) {
                throw new RetryableMpesaSettlementError(
                    `payment settlement confirmation failed for ${pendingPayment.id}: ${
                        errorText(latest.error)
                    }`,
                )
            }
            if (latest.data?.status === 'completed' || latest.data?.status === 'refunded') {
                return 'already-processed'
            }
            throw new RetryableMpesaSettlementError(
                `atomic fee settlement left payment ${pendingPayment.id} ${
                    latest.data?.status ?? 'missing'
                }`,
            )
        }
        return pendingPayment.invoice_id ? 'claimed-and-credited' : 'claimed'
    }

    const { data: claimedPayment, error: claimError } = await client
        .from('payments')
        .update({
            status,
            ...(receiptNumber ? { receipt_number: receiptNumber } : {}),
            updated_at: processedAt,
        })
        .eq('id', pendingPayment.id)
        .eq('tenant_id', pendingPayment.tenant_id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()

    if (claimError) {
        throw new RetryableMpesaSettlementError(
            `payments ${status}-flip failed for ${pendingPayment.id}: ${
                claimError instanceof Error ? claimError.message : String(claimError)
            }`,
        )
    }

    // No row transitioned -> a concurrent/replayed callback already settled
    // this payment. Crediting here would double-count the invoice.
    if (!claimedPayment) {
        return 'already-processed'
    }

    return 'claimed'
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
        .from('payments')
        .update({ status: 'pending', updated_at: new Date().toISOString() })
        .eq('id', paymentId)
        .eq('status', 'completed')

    if (error) {
        throw new Error(
            `Payment claim revert failed for ${paymentId}: ${
                error instanceof Error ? error.message : String(error)
            }`,
        )
    }
}

// ---------------------------------------------------------------------------
// Payload structural validation
// ---------------------------------------------------------------------------

function isValidMpesaCallback(value: unknown): value is MpesaCallback {
    if (typeof value !== 'object' || value === null) return false
    const v = value as Record<string, unknown>

    if (typeof v.Body !== 'object' || v.Body === null) return false
    const body = v.Body as Record<string, unknown>

    if (typeof body.stkCallback !== 'object' || body.stkCallback === null) return false
    const stk = body.stkCallback as Record<string, unknown>

    return (
        typeof stk.MerchantRequestID === 'string' && stk.MerchantRequestID.length > 0 &&
        typeof stk.CheckoutRequestID === 'string' && stk.CheckoutRequestID.length > 0 &&
        typeof stk.ResultCode === 'number' &&
        typeof stk.ResultDesc === 'string'
    )
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

const handleMpesaWebhook = async (req: Request) => {
    // --- Defense-in-depth layer 1: out-of-band shared secret ----------------
    // Daraja does not cryptographically sign its callbacks, so the IP allowlist
    // below is not sufficient on its own (x-forwarded-for can be spoofed when
    // the upstream proxy does not normalise it). We additionally require a
    // shared secret that only Safaricom config knows, embedded in the callback
    // URL path/query (e.g. .../mpesa-webhook?s=<random-32B>, or as the trailing
    // path segment). The secret is read from MPESA_WEBHOOK_SECRET. If the env
    // var is unset we fail closed — never accept an unverified callback.
    //
    // LAUNCH GATE: the Supabase project network IP allowlist (dashboard ->
    // Edge Functions network restrictions) MUST ALSO be enabled for this
    // function so x-forwarded-for is set by the trusted platform proxy only.
    const webhookSecret = Deno.env.get('MPESA_WEBHOOK_SECRET')
    if (!webhookSecret) {
        console.error('[M-Pesa Webhook] MPESA_WEBHOOK_SECRET not configured — rejecting all requests')
        return new Response(
            JSON.stringify({ error: 'Webhook secret not configured' }),
            { status: 503, headers: JSON_HEADERS }
        )
    }
    const url = new URL(req.url)
    // Accept the secret either as a query param (?s= / ?secret=) or as the last
    // path segment, so Safaricom can be configured with whichever URL shape.
    const pathSegments = url.pathname.split('/').filter(Boolean)
    const presentedSecret =
        url.searchParams.get('s') ??
        url.searchParams.get('secret') ??
        (pathSegments.length > 1 ? pathSegments[pathSegments.length - 1] : '')
    if (!timingSafeEqual(presentedSecret, webhookSecret)) {
        console.warn('[M-Pesa Webhook] REJECTED — missing/invalid webhook path secret')
        return new Response(
            JSON.stringify({ error: 'Forbidden' }),
            { status: 403, headers: JSON_HEADERS }
        )
    }

    // --- Defense-in-depth layer 2: source-IP allowlist ----------------------
    // Resolve the caller's IP from the first entry in x-forwarded-for, falling
    // back to x-real-ip.  Both headers can be spoofed in isolation, but
    // Supabase Edge Functions run behind their own proxy which prepends the
    // real origin IP — so the first token is the most reliable value available
    // at this layer.  This MUST be paired with the Supabase project network IP
    // allowlist (see launch gate above) so the platform proxy is the only
    // writer of x-forwarded-for.
    const rawForwardedFor = req.headers.get('x-forwarded-for')
    const clientIP = rawForwardedFor
        ? rawForwardedFor.split(',')[0].trim()
        : (req.headers.get('x-real-ip') ?? '')

    // --- Mandatory IP validation -------------------------------------------
    // An absent or unrecognised IP is always rejected.  We log before
    // returning so every probe attempt is auditable.
    if (!clientIP || !SAFARICOM_IPS.has(clientIP)) {
        console.warn(
            `[M-Pesa Webhook] REJECTED — unauthorized source IP: "${clientIP || '(none)'}"`
        )
        return new Response(
            JSON.stringify({ error: 'Forbidden' }),
            { status: 403, headers: JSON_HEADERS }
        )
    }

    // Audit log: every accepted request is recorded with its source IP.
    console.log(`[M-Pesa Webhook] Accepted request from IP: ${clientIP}`)

    // Webhooks are POST-only — reject anything else early.
    if (req.method !== 'POST') {
        console.warn(`[M-Pesa Webhook] Rejected non-POST method: ${req.method} from ${clientIP}`)
        return new Response(
            JSON.stringify({ error: 'Method Not Allowed' }),
            { status: 405, headers: JSON_HEADERS }
        )
    }

    // Hoisted above the try so the top-level catch can still persist a durable
    // webhook_logs record even when processing fails mid-way.
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Capture the raw body up-front so it is available for error logging even
    // if a later step throws.
    let rawForErrorLog: unknown = null

    try {
        // --- Parse and structurally validate the payload --------------------
        let rawBody: unknown
        try {
            rawBody = await req.json()
            rawForErrorLog = rawBody
        } catch {
            console.warn(`[M-Pesa Webhook] Invalid JSON body from IP: ${clientIP}`)
            return new Response(
                JSON.stringify({ error: 'Bad Request' }),
                { status: 400, headers: JSON_HEADERS }
            )
        }

        if (!isValidMpesaCallback(rawBody)) {
            console.warn(
                `[M-Pesa Webhook] Payload failed structural validation from IP: ${clientIP}`,
                JSON.stringify(rawBody)
            )
            return new Response(
                JSON.stringify({ error: 'Bad Request' }),
                { status: 400, headers: JSON_HEADERS }
            )
        }

        const callback = rawBody
        const { MerchantRequestID, CheckoutRequestID, ResultCode } = callback.Body.stkCallback

        console.log('[M-Pesa Webhook] Callback received:', {
            merchantRequestId: MerchantRequestID,
            checkoutRequestId: CheckoutRequestID,
            resultCode: ResultCode,
            sourceIP: clientIP,
        })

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
                        .from('webhook_logs')
                        .select('id, provider, event_id, payload')
                        .eq('provider', MPESA_HANDOFF_ALIAS_PROVIDER)
                        .eq('event_id', CheckoutRequestID)
                        .limit(2),
                readMappedReservation: () =>
                    supabase
                        .from('subscription_payments')
                        .select('id, tenant_id, invoice_id, payment_reference, status')
                        .eq('payment_reference', CheckoutRequestID)
                        .limit(2),
                readLocalReservation: (identity) =>
                    supabase
                        .from('subscription_payments')
                        .select('id, tenant_id, invoice_id, payment_reference, status')
                        .eq('id', identity.reservationId)
                        .eq('tenant_id', identity.tenantId)
                        .eq('invoice_id', identity.invoiceId)
                        .eq('payment_method', 'mpesa')
                        .eq('payment_reference', identity.localReference)
                        .eq('status', 'pending')
                        .limit(2),
                updateLocalReservation: (identity) =>
                    supabase
                        .from('subscription_payments')
                        .update({ payment_reference: CheckoutRequestID })
                        .eq('id', identity.reservationId)
                        .eq('tenant_id', identity.tenantId)
                        .eq('invoice_id', identity.invoiceId)
                        .eq('payment_method', 'mpesa')
                        .eq('payment_reference', identity.localReference)
                        .eq('status', 'pending')
                        .select('id'),
            })
            if (repair === 'repaired') {
                console.info(
                    '[M-Pesa Webhook] Repaired interrupted reference handoff:',
                    CheckoutRequestID,
                )
            }
        } catch (error) {
            throw new RetryableMpesaSettlementError(
                `M-Pesa reference handoff repair failed for ${CheckoutRequestID}: ${
                    errorText(error)
                }`,
            )
        }

        // --- Idempotency check ----------------------------------------------
        // If a payment for this CheckoutRequestID already exists in a
        // non-pending state it has already been processed (possibly on a
        // previous retry from Safaricom).  Acknowledge the callback without
        // re-processing to avoid double-crediting. Checks BOTH the student-fee
        // `payments` table and the owner-subscription `subscription_payments`
        // table, since this endpoint reconciles both flows.
        const { data: existingPayment, error: existingPaymentError } = await supabase
            .from('payments')
            .select('id, status')
            .eq('payment_reference', CheckoutRequestID)
            .neq('status', 'pending')
            .maybeSingle()
        if (existingPaymentError) {
            throw new RetryableMpesaSettlementError(
                `payments idempotency lookup failed for ${CheckoutRequestID}: ${
                    existingPaymentError.message ?? String(existingPaymentError)
                }`,
            )
        }

        const { data: existingSub, error: existingSubError } = existingPayment
            ? { data: null, error: null }
            : await supabase
                .from('subscription_payments')
                .select('id, status')
                .eq('payment_reference', CheckoutRequestID)
                .neq('status', 'pending')
                .maybeSingle()
        if (existingSubError) {
            throw new RetryableMpesaSettlementError(
                `subscription_payments idempotency lookup failed for ${CheckoutRequestID}: ${
                    existingSubError.message ?? String(existingSubError)
                }`,
            )
        }

        if (existingPayment || existingSub) {
            console.log(
                `[M-Pesa Webhook] Idempotent duplicate — CheckoutRequestID already processed:`,
                {
                    checkoutRequestId: CheckoutRequestID,
                    existingStatus: (existingPayment ?? existingSub)?.status,
                }
            )
            return new Response(
                JSON.stringify({ ResultCode: 0, ResultDesc: 'Already processed' }),
                { status: 200, headers: JSON_HEADERS }
            )
        }

        // --- Process the callback ------------------------------------------
        await processCallback(supabase, callback, clientIP)

        return new Response(
            JSON.stringify({ ResultCode: 0, ResultDesc: 'Success' }),
            { status: 200, headers: JSON_HEADERS }
        )
    } catch (error) {
        console.error('[M-Pesa Webhook] Unhandled error:', error)

        // Safaricom STOPS retrying once we return ResultCode 0, so a callback
        // that fails here would otherwise be lost forever (money received, the
        // invoice never credited, unrecoverable). Persist the raw callback to
        // webhook_logs with status 'error' BEFORE returning so it is always
        // recoverable for manual reconciliation — matching the MTN/Airtel
        // webhooks' durable-record guarantee.
        const persisted = await logError(supabase, rawForErrorLog, clientIP, error)

        // This class is emitted only while the payment is still pending: its
        // completed flip never landed, or a checked compensation restored it.
        // No subscription reconciliation job exists, so a ResultCode-0 ACK
        // here would stop Safaricom and let a later initiation charge again.
        if (error instanceof RetryableMpesaSettlementError) {
            return new Response(
                JSON.stringify({ ResultCode: 1, ResultDesc: 'Retry settlement' }),
                { status: 500, headers: JSON_HEADERS },
            )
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
                JSON.stringify({ ResultCode: 1, ResultDesc: 'Server error' }),
                { status: 500, headers: JSON_HEADERS }
            )
        }

        // Return success to M-Pesa so it does not schedule further retries for
        // errors that are on our side (e.g. DB temporarily unavailable). The
        // durable webhook_logs row above is the recovery path, not a retry.
        return new Response(
            JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }),
            { status: 200, headers: JSON_HEADERS }
        )
    }
}

// Only bind the HTTP listener when run as the function entrypoint. Importing
// settleFeePayment or logError in tests must not bind 0.0.0.0:8000: sibling
// test imports otherwise collide on that port, and restricted sandboxes reject it.
if (import.meta.main) {
    serve(handleMpesaWebhook)
}

// ---------------------------------------------------------------------------
// Payment processing
// ---------------------------------------------------------------------------

export async function processCallback(supabase: any, callback: MpesaCallback, sourceIP: string) {
    const { stkCallback } = callback.Body
    const { CheckoutRequestID, ResultCode } = stkCallback

    const status = parsePaymentStatus(ResultCode)
    const details = ResultCode === 0 ? extractMetadata(callback) : null

    // This callback may settle EITHER a student-fee payment (`payments`,
    // created by the backend /finance gateway path) OR an owner-subscription
    // payment (`subscription_payments`, created by initiate-mpesa-payment).
    // The CheckoutRequestID is globally unique, so reconcile the student-fee
    // row first and fall back to the subscription row only if none exists.
    const { data: pendingPayment, error: pendingPaymentError } = await supabase
        .from('payments')
        .select('*')
        .eq('payment_reference', CheckoutRequestID)
        .eq('status', 'pending')
        .maybeSingle()
    if (pendingPaymentError) {
        throw new RetryableMpesaSettlementError(
            `payments pending lookup failed for ${CheckoutRequestID}: ${
                pendingPaymentError.message ?? String(pendingPaymentError)
            }`,
        )
    }

    if (pendingPayment) {
        // --- Student-fee flow -------------------------------------------------
        const hasUsableMetadata = hasUsableSuccessMetadata(details)
        if (status === 'completed' && !hasUsableMetadata) {
            const anomaly = new Error(
                `ResultCode 0 without usable CallbackMetadata for pending payment ${pendingPayment.id} ` +
                `(CheckoutRequestID ${CheckoutRequestID}); left pending for reconciliation`,
            )
            // Check usability before amount mismatch handling: an amount with
            // no receipt previously marked the payment failed instead of
            // leaving the unverified success pending for reconciliation.
            console.error('[M-Pesa Webhook] SUCCESS CALLBACK NOT CREDITABLE:', anomaly.message)
            const persisted = await logError(supabase, callback, sourceIP, anomaly)
            if (!persisted) {
                console.error(
                    '[M-Pesa Webhook] Anomaly log persistence failed; payment remains pending:',
                    pendingPayment.id,
                )
            }
            return
        }

        // --- Amount validation (defence-in-depth) ----------------------------
        // The callback reports its own amount; never trust it to credit the
        // invoice. Verify it matches the stored pending amount (within 0.01
        // tolerance) exactly like the MTN/Airtel webhooks. On mismatch,
        // quarantine the captured cash for review and do NOT credit anything.
        if (
            status === 'completed' &&
            details &&
            details.amount !== undefined && details.amount !== null &&
            hasAuthenticatedAmountMismatch(pendingPayment.amount, details.amount)
        ) {
            console.error(
                '[M-Pesa Webhook] Amount mismatch! Expected:',
                pendingPayment.amount,
                'Received:',
                details.amount,
                'CheckoutRequestID:',
                CheckoutRequestID,
            )
            const mismatch = await quarantineAuthenticatedAmountMismatch(supabase, {
                table: 'payments',
                paymentId: pendingPayment.id,
                tenantId: pendingPayment.tenant_id,
                invoiceId: pendingPayment.invoice_id,
                provider: 'mpesa',
                eventReference: CheckoutRequestID,
                providerReference: details.mpesaReceiptNumber,
                expectedAmount: pendingPayment.amount,
                callbackAmount: details.amount,
                existingMetadata: pendingPayment.metadata,
            })
            if (mismatch.state === 'retryable-error') {
                throw new RetryableMpesaSettlementError(
                    `Failed to mark amount-mismatched payment ${pendingPayment.id}: ${
                        mismatch.error instanceof Error
                            ? mismatch.error.message
                            : String(mismatch.error)
                    }`,
                )
            }

            await logCallback(supabase, callback, sourceIP)
            return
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
        let settlement: SettlementResult
        try {
            settlement = await settleFeePayment(
                supabase,
                pendingPayment as PendingFeePayment,
                status,
                details?.mpesaReceiptNumber,
                hasUsableMetadata,
            )
        } catch (creditErr) {
            // A failed compare-and-set never claimed the row, so there is
            // nothing to compensate. Preserve the retryable classification.
            if (creditErr instanceof RetryableMpesaSettlementError) {
                throw creditErr
            }
            // The credit failed AFTER the claim flipped the row to 'completed'.
            // REVERT it to 'pending' (guarded by status='completed' so only this
            // invocation's flip is undone) so the stale-payment reconciliation
            // cron re-processes it and the idempotency guard no longer suppresses
            // a Safaricom retry. Re-throw so the top-level catch ALSO persists a
            // durable webhook_logs 'error' record for manual reconciliation.
            console.error(
                '[M-Pesa Webhook] Invoice credit failed; reverting completed->pending for',
                pendingPayment.id,
                creditErr,
            )
            try {
                await revertClaimedFeePayment(supabase, pendingPayment.id)
            } catch (revertError) {
                console.error(
                    '[M-Pesa Webhook] CRITICAL: failed to revert completed->pending for',
                    pendingPayment.id,
                    revertError,
                )
                throw new Error(
                    `Invoice credit failed and payment claim revert failed for ${pendingPayment.id}: ${
                        revertError instanceof Error
                            ? revertError.message
                            : String(revertError)
                    }`,
                )
            }
            throw new RetryableMpesaSettlementError(
                `Invoice credit failed for payment ${pendingPayment.id}: ${
                    creditErr instanceof Error ? creditErr.message : String(creditErr)
                }`,
            )
        }

        if (settlement === 'already-processed') {
            console.info(
                '[M-Pesa Webhook] Concurrent processing detected — payment already claimed:',
                CheckoutRequestID,
            )
        }

        await logCallback(supabase, callback, sourceIP)
        return
    }

    // --- Owner-subscription flow ---------------------------------------------
    const { data: pendingSub, error: pendingSubError } = await supabase
        .from('subscription_payments')
        .select('id, tenant_id, invoice_id, status, amount')
        .eq('payment_reference', CheckoutRequestID)
        .eq('status', 'pending')
        .maybeSingle()
    if (pendingSubError) {
        throw new RetryableMpesaSettlementError(
            `subscription_payments pending lookup failed for ${CheckoutRequestID}: ${
                pendingSubError.message ?? String(pendingSubError)
            }`,
        )
    }

    if (pendingSub) {
        const hasUsableMetadata = hasUsableSuccessMetadata(details)
        if (status === 'completed' && !hasUsableMetadata) {
            const anomaly = new Error(
                `ResultCode 0 without usable CallbackMetadata for pending subscription payment ${pendingSub.id} ` +
                `(CheckoutRequestID ${CheckoutRequestID}); left pending for reconciliation`,
            )
            console.error(
                '[M-Pesa Webhook] SUBSCRIPTION SUCCESS CALLBACK NOT CREDITABLE:',
                anomaly.message,
            )
            const persisted = await logError(supabase, callback, sourceIP, anomaly)
            if (!persisted) {
                console.error(
                    '[M-Pesa Webhook] Subscription anomaly log persistence failed; payment remains pending:',
                    pendingSub.id,
                )
            }
            return
        }

        // --- Amount validation (defence-in-depth) ----------------------------
        // Never trust the callback-reported amount to mark the subscription
        // invoice paid. Verify it matches the stored pending amount (within
        // 0.01) exactly like the student-fee branch above and the MTN/Airtel
        // webhooks. On mismatch, queue a refund and credit nothing.
        if (
            status === 'completed' &&
            details &&
            details.amount !== undefined && details.amount !== null &&
            hasAuthenticatedAmountMismatch(pendingSub.amount, details.amount)
        ) {
            console.error(
                '[M-Pesa Webhook] Subscription amount mismatch! Expected:',
                pendingSub.amount,
                'Received:',
                details.amount,
                'CheckoutRequestID:',
                CheckoutRequestID,
            )
            const mismatch = await quarantineAuthenticatedAmountMismatch(supabase, {
                table: 'subscription_payments',
                paymentId: pendingSub.id,
                tenantId: pendingSub.tenant_id,
                invoiceId: pendingSub.invoice_id,
                provider: 'mpesa',
                eventReference: CheckoutRequestID,
                providerReference: details.mpesaReceiptNumber,
                expectedAmount: pendingSub.amount,
                callbackAmount: details.amount,
            })
            if (mismatch.state === 'retryable-error') {
                throw new RetryableMpesaSettlementError(
                    `Failed to quarantine amount-mismatched subscription payment ${pendingSub.id}: ${
                        errorText(mismatch.error)
                    }`,
                )
            }

            await logCallback(supabase, callback, sourceIP)
            return
        }

        await settleSubscriptionPayment(supabase, pendingSub, status)

        await logCallback(supabase, callback, sourceIP)
        return
    }

    console.warn('[M-Pesa Webhook] No pending payment found for CheckoutRequestID:', CheckoutRequestID)
    await logCallback(supabase, callback, sourceIP)
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parsePaymentStatus(resultCode: number): string {
    switch (resultCode) {
        case 0:
            return 'completed'
        case 1032:
        case 1037:
            return 'cancelled'
        case 1:
        case 2001:
            return 'failed'
        default:
            return 'pending'
    }
}

function hasUsableSuccessMetadata(details: ReturnType<typeof extractMetadata>): boolean {
    if (!details) return false

    const amount = details.amount
    const receipt = details.mpesaReceiptNumber

    // A present-but-empty metadata envelope is no safer than a missing one:
    // without a finite provider amount and receipt, marking the fee completed
    // would show money as settled even though no captured amount was verified.
    return (
        (typeof amount === 'number' || typeof amount === 'string') &&
        String(amount).trim().length > 0 &&
        Number.isFinite(Number(amount)) &&
        Number(amount) > 0 &&
        typeof receipt === 'string' &&
        receipt.trim().length > 0
    )
}

function extractMetadata(callback: MpesaCallback) {
    const metadata = callback.Body.stkCallback.CallbackMetadata
    if (!metadata || !Array.isArray(metadata.Item)) return null

    const getValue = (name: string) => {
        const item = metadata.Item.find(i => i.Name === name)
        return item?.Value
    }

    return {
        amount: getValue('Amount') as number,
        mpesaReceiptNumber: getValue('MpesaReceiptNumber') as string,
        transactionDate: getValue('TransactionDate') as string,
        phoneNumber: getValue('PhoneNumber') as string,
    }
}

export async function logCallback(supabase: any, callback: MpesaCallback, sourceIP: string) {
    // Resolve the tenant from the pending payment's tenant_id rather than
    // doing a blind first-row query.  Fall back to the first tenant only as a
    // last resort so the log row is never silently dropped.
    const checkoutRequestId = callback.Body.stkCallback.CheckoutRequestID

    // Resolve tenant from the student-fee payment first, then the
    // owner-subscription payment, since this endpoint reconciles both flows.
    const { data: payment, error: paymentError } = await supabase
        .from('payments')
        .select('tenant_id')
        .eq('payment_reference', checkoutRequestId)
        .maybeSingle()
    if (paymentError) {
        throw new RetryableMpesaSettlementError(
            `payments callback-log lookup failed for ${checkoutRequestId}: ${
                paymentError.message ?? String(paymentError)
            }`,
        )
    }

    let tenantId = payment?.tenant_id ?? null
    if (!tenantId) {
        const { data: subPayment, error: subPaymentError } = await supabase
            .from('subscription_payments')
            .select('tenant_id')
            .eq('payment_reference', checkoutRequestId)
            .maybeSingle()
        if (subPaymentError) {
            throw new RetryableMpesaSettlementError(
                `subscription_payments callback-log lookup failed for ${checkoutRequestId}: ${
                    subPaymentError.message ?? String(subPaymentError)
                }`,
            )
        }
        tenantId = subPayment?.tenant_id ?? null
    }

    if (!tenantId) {
        // webhook_logs.tenant_id is nullable. Persist the unmatched event for
        // investigation without attributing it to an arbitrary tenant.
        console.warn(
            '[M-Pesa Webhook] Cannot log callback — no tenant found for CheckoutRequestID:',
            checkoutRequestId
        )
    }

    // Log to webhook_logs (dedicated table with correct schema)
    const { error: insertError } = await supabase.from('webhook_logs').insert({
        tenant_id: tenantId,
        provider: 'mpesa',
        event_type: 'stk_callback',
        event_id: checkoutRequestId,
        payload: { ...callback, _meta: { sourceIP } },
        status: 'received',
        processed_at: new Date().toISOString(),
    })
    if (insertError) {
        throw new RetryableMpesaSettlementError(
            `webhook_logs insert failed for ${checkoutRequestId}: ${
                insertError.message ?? String(insertError)
            }`,
        )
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
    supabase: any,
    rawBody: unknown,
    sourceIP: string,
    error: unknown,
): Promise<boolean> {
    try {
        let checkoutRequestId: string | null = null
        if (isValidMpesaCallback(rawBody)) {
            checkoutRequestId = rawBody.Body.stkCallback.CheckoutRequestID
        }

        // Best-effort tenant resolution; tenant_id is nullable on webhook_logs
        // so an unresolved tenant must NOT block the durable record.
        let tenantId: string | null = null
        if (checkoutRequestId) {
            const { data: payment } = await supabase
                .from('payments')
                .select('tenant_id')
                .eq('payment_reference', checkoutRequestId)
                .maybeSingle()
            tenantId = payment?.tenant_id ?? null
            if (!tenantId) {
                const { data: subPayment } = await supabase
                    .from('subscription_payments')
                    .select('tenant_id')
                    .eq('payment_reference', checkoutRequestId)
                    .maybeSingle()
                tenantId = subPayment?.tenant_id ?? null
            }
        }

        const errorMessage = error instanceof Error ? error.message : String(error)

        const { error: insertError } = await supabase.from('webhook_logs').insert({
            tenant_id: tenantId,
            provider: 'mpesa',
            event_type: 'stk_callback',
            event_id: null,
            payload: { raw: rawBody ?? null, _meta: { sourceIP, checkoutRequestId } },
            status: 'error',
            error_message: errorMessage,
            processed_at: new Date().toISOString(),
        })
        if (insertError) {
            console.error('[M-Pesa Webhook] FAILED to persist error webhook_log:', insertError)
            return false
        }
        return true
    } catch (logErr) {
        // Last-resort: never let logging failure mask the original error.
        console.error('[M-Pesa Webhook] FAILED to persist error webhook_log:', logErr)
        return false
    }
}
