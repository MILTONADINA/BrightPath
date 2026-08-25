// Dispatch decisions for send-payment-reminder.
//
// These four decisions used to live inline in index.ts, which meant their
// regression tests could only *re-implement* them (a stub asserting against a
// copy of the runtime chain still passes after the runtime chain is deleted).
// They are extracted here — pure, or taking an injected client — so the tests
// exercise the SAME code the handler runs, exactly like caller-authorization.ts
// / session-revocation_test.ts in this directory.
//
// The four decisions:
//   1. channel validation      — an unknown channel must 400, never fabricate a send
//   2. the invoice fetch       — MUST filter soft-deleted invoices
//   3. the fee_reminder_logs write — awaited (the builder has no `.catch`), real columns only
//   4. the per-channel provider body — send-whatsapp keys off `to`, not `phone_number`

import { invoiceOutstandingAmount } from "../_shared/fee-reminder-content.ts";
import {
  decimalMinorUnits,
  type DecimalMoneyString,
} from "../_shared/exact-money.ts";

/** The only channels this function can actually dispatch. */
export const ALLOWED_CHANNELS = ["sms", "email", "whatsapp"] as const;

export type ReminderChannel = (typeof ALLOWED_CHANNELS)[number];

/**
 * `req.json()` is untyped at runtime, so a client can pass e.g.
 * `channel: "push"`. Pre-fix that fell through every send branch, left `result`
 * undefined, and `deliveryOutcomeFromInvoke({ data: null, error: null })`
 * returned "delivered" — a fabricated "sent" fee_reminder_logs record and
 * `success: true` with nothing sent. Anything outside the set fails closed.
 *
 * Case-sensitive on purpose: the providers key off the exact value.
 */
export function isValidReminderChannel(
  channel: unknown,
): channel is ReminderChannel {
  return typeof channel === "string" &&
    (ALLOWED_CHANNELS as readonly string[]).includes(channel);
}

export interface ReminderInvoice {
  id: string;
  tenant_id: string;
  organization_id?: string | null;
  student_id?: string | null;
  total_amount: DecimalMoneyString;
  amount_paid?: DecimalMoneyString | null;
  status?: string | null;
  /** ISO-4217. A tenant's invoices may be KES, NGN, USD… — never assume one. */
  currency?: string | null;
  due_date: string;
  student?: {
    organization_id?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    profile?: { email?: string | null; phone?: string | null } | null;
  } | null;
}

/** The projection the reminder message + provider bodies need. */
export const REMINDER_INVOICE_SELECT = `
        id,
        tenant_id,
        organization_id,
        student_id,
        total_amount,
        amount_paid,
        status,
        currency,
        due_date,
        student:students!inner(
          organization_id,
          first_name,
          last_name,
          profile:profiles(email, phone)
        )
      `;

export interface PostgrestErrorLike {
  message?: string;
}

export interface InvoiceQueryBuilder {
  select(columns: string): InvoiceQueryBuilder;
  eq(column: string, value: unknown): InvoiceQueryBuilder;
  is(column: string, value: unknown): InvoiceQueryBuilder;
  maybeSingle(): PromiseLike<
    { data: ReminderInvoice | null; error: PostgrestErrorLike | null }
  >;
}

export interface InvoiceQueryClient {
  from(table: string): InvoiceQueryBuilder;
}

/**
 * Read the invoice a reminder is about.
 *
 * This function runs under the service-role key, so RLS is bypassed and the
 * `.is("deleted_at", null)` below is the ONLY thing keeping a voided/cancelled
 * invoice from triggering a real outbound SMS/email/WhatsApp to a parent plus a
 * fabricated fee_reminder_logs "sent" row. A soft-deleted invoice must resolve
 * to no row so the caller returns the existing 404 (mirrors
 * generate-student-report/index.ts).
 */
export async function fetchReminderInvoice(
  client: InvoiceQueryClient,
  invoiceId: string,
): Promise<{ data: ReminderInvoice | null; error: PostgrestErrorLike | null }> {
  return await client
    .from("invoices")
    .select(REMINDER_INVOICE_SELECT)
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();
}

export type ChannelInvocation =
  | { ok: true; functionName: string; body: Record<string, unknown> }
  | { ok: false; error: string };

/**
 * Build the downstream function name + request body for one channel.
 *
 * send-whatsapp expects SendWhatsAppRequest `{ tenant_id, to, message }`
 * (send-whatsapp/index.ts:26-34). The old `{ phone_number, message }` shape left
 * `to` undefined, so the WhatsApp channel never delivered — a silently dead
 * channel that still wrote a fee_reminder_logs row via
 * deliveryOutcomeFromInvoke.
 *
 * A missing recipient is a caller error (400), not a send: returning it here
 * keeps "which contact field does this channel need" in one place.
 */
export function buildChannelInvocation(params: {
  channel: ReminderChannel;
  tenantId: string;
  phone?: string | null;
  email?: string | null;
  message: string;
}): ChannelInvocation {
  const { channel, tenantId, phone, email, message } = params;

  if (channel === "email") {
    if (!email) return { ok: false, error: "No email available" };
    return {
      ok: true,
      functionName: "send-email",
      body: { to: email, subject: "School Fee Reminder", text: message },
    };
  }

  if (!phone) return { ok: false, error: "No phone number available" };

  if (channel === "whatsapp") {
    return {
      ok: true,
      functionName: "send-whatsapp",
      body: { tenant_id: tenantId, to: phone, message },
    };
  }

  return {
    ok: true,
    functionName: "send-sms",
    body: { phone_number: phone, message, tenant_id: tenantId },
  };
}

export const FEE_REMINDER_LOGS_TABLE = "fee_reminder_logs";

export interface FeeReminderLogRow {
  tenant_id: string;
  invoice_id: string;
  student_id: string | null;
  channel: ReminderChannel;
  status: "sent" | "failed" | "uncertain";
  sent_at: string | null;
  created_at: string;
}

/**
 * The audit row for one manual reminder.
 *
 * The payload MUST match the real fee_reminder_logs column set (tenant_id,
 * rule_id, invoice_id, student_id, guardian_id, channel, status, sent_at,
 * created_at). The table has NO `message` column, so including one made
 * PostgREST reject the whole row (42703) and every manual reminder silently
 * produced no audit record. Mirrors the sibling process-fee-reminders insert.
 */
export function buildReminderLogPayload(params: {
  tenantId: string;
  invoiceId: string;
  studentId?: string | null;
  channel: ReminderChannel;
  outcome: "delivered" | "failed" | "uncertain";
  nowIso?: string;
}): FeeReminderLogRow {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const status = params.outcome === "delivered" ? "sent" : params.outcome;
  return {
    tenant_id: params.tenantId,
    invoice_id: params.invoiceId,
    student_id: params.studentId ?? null,
    channel: params.channel,
    status,
    sent_at: params.outcome === "delivered" ? nowIso : null,
    created_at: nowIso,
  };
}

const OUTSTANDING_INVOICE_STATUSES = new Set([
  "pending",
  "partial",
  "overdue",
]);

/** A payment demand is valid only for a lifecycle-open, positive ledger debt. */
export function isPayableReminderInvoice(
  invoice: Pick<ReminderInvoice, "status" | "total_amount" | "amount_paid">,
): boolean {
  return OUTSTANDING_INVOICE_STATUSES.has(
    String(invoice.status ?? "").toLowerCase(),
  ) && (decimalMinorUnits(invoiceOutstandingAmount(invoice)) ?? 0n) > 0n;
}

export interface LogInsertClient {
  from(table: string): {
    insert(
      payload: FeeReminderLogRow,
    ): PromiseLike<{ error: PostgrestErrorLike | null }>;
  };
}

/**
 * Write the audit row, best-effort — it must never fail the send.
 *
 * R58: the Supabase query builder is a PromiseLike that defines ONLY `then`
 * (it resolves to `{ error }`, it never rejects). It has NO `.catch`, so the old
 * `.insert({...}).catch(() => {})` threw a synchronous TypeError BEFORE the
 * insert ever ran, which the handler's outer try/catch turned into an HTTP 500
 * on EVERY successful send (message already dispatched, log row never written,
 * caller retries -> duplicate billable message). Await the builder and read
 * `{ error }` instead — mirrors bulk-import-execute/index.ts.
 *
 * Returns the insert error (never throws) so the caller can log it.
 */
export async function writeReminderLog(
  client: LogInsertClient,
  payload: FeeReminderLogRow,
): Promise<PostgrestErrorLike | null> {
  const { error } = await client.from(FEE_REMINDER_LOGS_TABLE).insert(payload);
  return error ?? null;
}
