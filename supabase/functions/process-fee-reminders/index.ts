// Edge Function: Process Fee Reminders
import { serve } from "../_shared/release-contained-serve.ts";
import {
  createClient,
  SupabaseClient,
} from "npm:@supabase/supabase-js@2.108.1";

import { corsHeaders } from "../_shared/cors.ts";
import { timingSafeEqual } from "../_shared/constant-time.ts";
import {
  buildScheduledFeeReminderMessage,
  invoicesWithOutstandingAmount,
} from "../_shared/fee-reminder-content.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";
import {
  aggregateInvoiceStatus,
  type DeliveryOutcome,
  deliveryOutcomeWithUncertainty,
} from "./delivery-result.ts";
import { fetchAllReminderInvoiceCandidates } from "./invoice-pagination.ts";
import {
  claimReminderDelivery,
  finalizeReminderClaim,
  releaseReminderClaim,
} from "./reminder-claim.ts";
import { feeReminderRunOutcome } from "./run-result.ts";
import {
  calendarDayInTimeZone,
  resolveRuleDueDate,
} from "./reminder-calendar.ts";
import { fetchAllActiveReminderRules } from "./rule-pagination.ts";
import {
  fetchAllTenantTimeZoneRows,
  requireTenantTimeZones,
} from "./tenant-timezone-pagination.ts";
import {
  type FinanceMaterializationClient,
  financeReminderPageLoader,
} from "../_shared/finance-relation-materialization.ts";
import {
  isPendingSchemaUnavailable,
  pendingSchemaUnavailablePayload,
} from "../_shared/pending-schema.ts";
import { withoutHeldGuardianContacts } from "./guardian-hold.ts";

interface ProcessRequest {
  tenant_id?: string;
  dry_run?: boolean;
}

export function createProcessFeeRemindersHandler(
  overrides: Partial<{ createClient: typeof createClient }> = {},
) {
  const makeClient = overrides.createClient ?? createClient;
  return async (req: Request) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders(req.headers.get("origin")),
      });
    }

    try {
      // --- Cron secret check ---
      // R73: constant-time compare (matches the sibling mpesa/airtel/mtn/whatsapp
      // secret gates) — a `!==` short-circuits on the first mismatching byte and
      // leaks per-byte match progress via response timing. Also fail closed when
      // CRON_SECRET is unset (never accept an empty secret).
      const cronSecret = req.headers.get("X-Cron-Secret") ?? "";
      const expectedCronSecret = Deno.env.get("CRON_SECRET") ?? "";
      if (
        !expectedCronSecret || !timingSafeEqual(cronSecret, expectedCronSecret)
      ) {
        return new Response("Unauthorized", {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = makeClient(supabaseUrl, supabaseServiceKey);

      const body: ProcessRequest = await req.json().catch(() => ({}));
      const { tenant_id, dry_run = false } = body;

      // A platform cron can span every tenant. Read until a short ordered page
      // proves completeness; a single select is capped by PostgREST max_rows and
      // would silently omit later tenants (INV-TRUTH-004).
      const rules = await fetchAllActiveReminderRules<ReminderRule>(
        (from, to) => {
          let query = supabase
            .from("fee_reminder_rules")
            .select("*")
            .eq("is_active", true)
            .order("id", { ascending: true })
            .range(from, to);
          if (tenant_id) query = query.eq("tenant_id", tenant_id);
          return query;
        },
      );

      // A due_date is a calendar day, not an instant. Resolve each rule tenant's
      // authoritative IANA timezone once; a failed SELECT or missing tenant is an
      // outage, never permission to silently use the function host's UTC day.
      const tenantIds = [
        ...new Set((rules ?? []).map((rule) => rule.tenant_id)),
      ];
      const tenantRows = await fetchAllTenantTimeZoneRows(
        tenantIds,
        (batchIds, from, to) =>
          supabase
            .from("tenants")
            .select("id, timezone")
            .in("id", batchIds)
            .order("id", { ascending: true })
            .range(from, to),
      );
      const tenantTimeZones = requireTenantTimeZones(tenantIds, tenantRows);

      const results = {
        processed: 0,
        reminders_sent: 0,
        reminders_failed: 0,
        reminders_skipped: 0,
        errors: [] as string[],
      };

      const runInstant = new Date();

      for (const rule of rules || []) {
        try {
          // Resolve the due_date this rule targets from the REAL schema columns
          // (fee_reminder_rules has days_before_due / days_after_due — there are
          // no trigger interval columns). A rule with neither set has no window
          // and is skipped.
          const timeZone = tenantTimeZones.get(rule.tenant_id);
          if (!timeZone) {
            throw new Error("Tenant timezone could not be resolved");
          }
          const tenantToday = calendarDayInTimeZone(runInstant, timeZone);
          const targetDueDate = resolveRuleDueDate(rule, tenantToday);
          if (!targetDueDate) {
            results.processed++;
            continue;
          }

          // Find unpaid invoices for this rule's due_date window. The canonical
          // outstanding set is status IN ('pending','partial','overdue') (NOT
          // 'draft'/'paid'; 'sent' is a fee_reminder_logs status, never an
          // invoice status). The live database does NOT generate or maintain the
          // nullable `balance` column, so filtering it with `balance > 0` silently
          // drops real debtors whose stored value is NULL. Fetch the maintained
          // ledger columns and apply total_amount - COALESCE(amount_paid, 0)
          // below instead.
          // Page in stable id order: PostgREST caps one response at max_rows=1000,
          // and derived filtering must not let zero-debt rows consume that cap and
          // hide a later real debtor. The helper uses 100-row pages and surfaces
          // resolved `{ error }` values.
          const invoiceRows = await fetchAllReminderInvoiceCandidates<
            InvoiceWithStudent
          >(financeReminderPageLoader(
            supabase as unknown as FinanceMaterializationClient,
            rule.tenant_id,
            targetDueDate,
          ));
          const invoices = invoicesWithOutstandingAmount(invoiceRows || []);

          const claimDate = tenantToday;

          for (const invoice of invoices || []) {
            if (dry_run) {
              results.reminders_sent++;
              continue;
            }

            // Reserve BEFORE provider dispatch. The claim id is deterministic for
            // this tenant/rule/invoice/day, so the existing primary key is an
            // atomic lock: overlapping cron/manual runs cannot both send.
            const channel = rule.reminder_type || "email";
            const claim = await claimReminderDelivery(supabase, {
              tenant_id: rule.tenant_id,
              rule_id: rule.id,
              invoice_id: invoice.id,
              student_id: invoice.student_id,
              channel,
              claim_date: claimDate,
            });
            if (!claim.claimed) {
              results.reminders_skipped++;
              continue;
            }

            // Send reminder via the configured channel, tracking the REAL
            // outcome of each attempt. A channel that threw or whose provider
            // reported failure must NOT be recorded as a delivered reminder
            // (R5-21). The real column is `reminder_type` (a single string,
            // 'email' | 'sms') — there is NO `channel` array on the rule.
            const channels = [channel];
            const outcomes: DeliveryOutcome[] = [];
            for (const channel of channels) {
              try {
                outcomes.push(
                  await sendReminder(supabase, {
                    channel,
                    invoice,
                    rule,
                    tenant_id: rule.tenant_id,
                    idempotency_key: claim.delivery_key,
                  }),
                );
              } catch (err) {
                outcomes.push("failed");
                results.errors.push(
                  `Failed to send ${channel} for invoice ${invoice.id}: ${
                    err instanceof Error ? err.message : String(err)
                  }`,
                );
              }
            }

            // Finalize the atomic pre-send claim with the real provider outcome.
            const { status, counts } = aggregateInvoiceStatus(outcomes);
            if (counts) {
              results.reminders_sent++;
            } else if (status === "failed" || status === "uncertain") {
              results.reminders_failed++;
              results.errors.push(
                status === "uncertain"
                  ? `Delivery outcome is uncertain for invoice ${invoice.id}; manual reconciliation is required`
                  : `No channel delivered the reminder for invoice ${invoice.id}`,
              );
            } else {
              results.reminders_skipped++;
            }

            if (status === "skipped") {
              await releaseReminderClaim(
                supabase,
                claim.id,
                rule.tenant_id,
                claim.lease_token,
              );
            } else {
              await finalizeReminderClaim(
                supabase,
                claim.id,
                rule.tenant_id,
                status,
                claim.lease_token,
                claim.delivery_key,
              );
            }
          }

          results.processed++;
        } catch (err) {
          if (isPendingSchemaUnavailable(err)) throw err;
          results.errors.push(
            `Rule ${rule.id} failed: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
      }

      // NOTE: fee_reminder_rules has no run-timestamp column — do not write a
      // phantom column. The run is recorded via the fee_reminder_logs rows
      // inserted above and the response payload below; log a run marker only.
      if (!dry_run && rules?.length) {
        console.log(
          `process-fee-reminders run: ${rules.length} rule(s), ` +
            `${results.reminders_sent} sent, ${results.reminders_failed} failed`,
        );
      }

      const runOutcome = feeReminderRunOutcome({
        selectedRules: rules?.length ?? 0,
        processedRules: results.processed,
        remindersSent: results.reminders_sent,
        remindersFailed: results.reminders_failed,
        errors: results.errors.length,
      });

      return new Response(
        JSON.stringify({
          success: runOutcome.success,
          dry_run,
          rules_processed: results.processed,
          reminders_sent: results.reminders_sent,
          reminders_failed: results.reminders_failed,
          reminders_skipped: results.reminders_skipped,
          errors: results.errors,
        }),
        {
          status: runOutcome.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    } catch (error) {
      if (isPendingSchemaUnavailable(error)) {
        return new Response(
          JSON.stringify(pendingSchemaUnavailablePayload(error)),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      console.error("Process fee reminders error:", error);
      return new Response(
        JSON.stringify({ error: "Processing failed" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
  };
}

export const handleProcessFeeReminders = createProcessFeeRemindersHandler();

// Only bind the HTTP listener when run as the function entrypoint. Importing
// helpers in tests must not bind 0.0.0.0:8000: sibling test
// imports otherwise collide on that port, and restricted sandboxes reject it.
if (import.meta.main) {
  serve(handleProcessFeeReminders);
}

interface InvoiceWithStudent {
  id: string;
  total_amount: DecimalMoneyString;
  amount_paid?: DecimalMoneyString | null;
  currency?: string | null;
  due_date?: string | null;
  student_id: string;
  student?: {
    first_name?: string;
    last_name?: string;
    guardian_phone?: string | null;
    guardian_email?: string | null;
    profile?: { email?: string; phone?: string } | null;
  } | null;
}

// Mirrors the REAL fee_reminder_rules columns (backend/prisma/schema.prisma):
// days_before_due / days_after_due drive the window; reminder_type is the
// single channel. No trigger/channel-array/min-amount columns exist on it.
interface ReminderRule {
  id: string;
  tenant_id: string;
  days_before_due?: number | null;
  days_after_due?: number | null;
  reminder_type?: string | null;
}

// Checked insert retained for direct/manual callers. Scheduled dispatch now
// reserves a deterministic primary key before delivery via reminder-claim.ts;
// this helper must still never mistake a resolved Supabase error for success.
//
// Failure behaviour, justified: the send has ALREADY happened by the time we
// get here, so failing the run with a 5xx would be WORSE — a cron retry would
// re-send every reminder whose log row failed, i.e. cause the exact harm the
// row exists to prevent. Instead: retry the insert once (covers the common
// transient blip), and on persistent failure surface a CRITICAL entry in the
// caller's errors. Returns true only when the row is CONFIRMED persisted.
export async function persistReminderLog(
  client: SupabaseClient,
  row: {
    tenant_id: string;
    rule_id: string;
    invoice_id: string;
    student_id: string | null;
    channel: string;
    status: string;
    sent_at: string | null;
    created_at: string;
  },
  errors: string[],
): Promise<boolean> {
  let { error } = await client.from("fee_reminder_logs").insert(row);
  if (error) {
    // One immediate retry: this row is the only same-day dedup guard, so a
    // transient write blip is worth absorbing in-process.
    ({ error } = await client.from("fee_reminder_logs").insert(row));
  }
  if (error) {
    console.error(
      "[process-fee-reminders] fee_reminder_logs insert FAILED for invoice",
      row.invoice_id,
      error,
    );
    errors.push(
      `CRITICAL: fee_reminder_logs insert failed for invoice ${row.invoice_id} ` +
        `(status '${row.status}'): ${error.message ?? String(error)}. ` +
        `This row is the only same-day dedup guard — the next run may re-send this reminder.`,
    );
    return false;
  }
  return true;
}

// Returns the real delivery outcome for ONE channel. "skipped" means no
// send was attempted (no phone/email on file). "failed"/"delivered" reflect
// what the downstream send-sms/send-email function actually reported — we do
// NOT assume success just because invoke() resolved.
async function sendReminder(
  supabase: SupabaseClient,
  params: {
    channel: string;
    invoice: InvoiceWithStudent;
    rule: ReminderRule;
    tenant_id: string;
    idempotency_key: string;
  },
): Promise<DeliveryOutcome> {
  const { channel, rule } = params;
  // Feature 21 P3-34: a held person's address typed on the learner is not used.
  const invoice = params.invoice.student
    ? {
      ...params.invoice,
      student: await withoutHeldGuardianContacts(supabase, params.tenant_id, {
        ...params.invoice.student,
        id: params.invoice.student_id,
      }),
    }
    : params.invoice;
  const studentName = `${invoice.student?.first_name || ""} ${
    invoice.student?.last_name || ""
  }`.trim();
  // Overdue when the rule fires AFTER the due date (days_after_due is set and
  // no days_before_due). The real remaining amount comes from the maintained
  // total_amount/amount_paid ledger fields; the nullable stored balance is not
  // generated or updated in the live database.
  const isOverdue = rule.days_after_due != null && rule.days_before_due == null;
  // 54-country platform: use the invoice's OWN stored currency, not a hardcoded
  // 'KES'. Fall back to 'KES' only when the column is null.
  const currency = invoice.currency || "KES";
  const message = buildScheduledFeeReminderMessage({
    studentName,
    currency,
    invoice,
    isOverdue,
  });

  if (channel === "sms") {
    // Fee reminders are for the fee-payer: prefer the guardian's phone and
    // fall back to the student's own profile phone. "skipped" only when
    // neither exists.
    const phone = invoice.student?.guardian_phone ??
      invoice.student?.profile?.phone;
    if (!phone) return "skipped";
    const result = await supabase.functions.invoke("send-sms", {
      body: { phone_number: phone, message, tenant_id: params.tenant_id },
      headers: { "x-idempotency-key": params.idempotency_key },
    });
    return await deliveryOutcomeWithUncertainty(result);
  } else if (channel === "whatsapp") {
    const phone = invoice.student?.guardian_phone ??
      invoice.student?.profile?.phone;
    if (!phone) return "skipped";
    const result = await supabase.functions.invoke("send-whatsapp", {
      body: { tenant_id: params.tenant_id, to: phone, message },
      headers: { "x-idempotency-key": params.idempotency_key },
    });
    return await deliveryOutcomeWithUncertainty(result);
  } else if (channel === "email") {
    // Prefer the guardian's email, fall back to the student's profile email.
    const email = invoice.student?.guardian_email ??
      invoice.student?.profile?.email;
    if (!email) return "skipped";
    const result = await supabase.functions.invoke("send-email", {
      body: {
        to: email,
        subject: "Fee Reminder",
        text: message,
      },
      headers: { "x-idempotency-key": params.idempotency_key },
    });
    return await deliveryOutcomeWithUncertainty(result);
  }
  return "skipped";
}
