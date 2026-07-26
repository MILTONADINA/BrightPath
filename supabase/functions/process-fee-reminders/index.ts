// Edge Function: Process Fee Reminders
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { timingSafeEqual } from "../_shared/constant-time.ts";
import {
  buildScheduledFeeReminderMessage,
  invoicesWithOutstandingAmount,
} from "../_shared/fee-reminder-content.ts";
import {
  aggregateInvoiceStatus,
  type DeliveryOutcome,
  deliveryOutcomeFromInvoke,
} from "./delivery-result.ts";
import { fetchAllReminderInvoiceCandidates } from "./invoice-pagination.ts";

interface ProcessRequest {
  tenant_id?: string;
  dry_run?: boolean;
}

const handleProcessFeeReminders = async (req: Request) => {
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
    if (!expectedCronSecret || !timingSafeEqual(cronSecret, expectedCronSecret)) {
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
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: ProcessRequest = await req.json().catch(() => ({}));
    const { tenant_id, dry_run = false } = body;

    // Get active reminder rules
    let query = supabase
      .from("fee_reminder_rules")
      .select("*")
      .eq("is_active", true);

    if (tenant_id) {
      query = query.eq("tenant_id", tenant_id);
    }

    const { data: rules, error: rulesError } = await query;

    if (rulesError) {
      throw new Error(`Failed to fetch rules: ${rulesError.message}`);
    }

    const results = {
      processed: 0,
      reminders_sent: 0,
      reminders_failed: 0,
      reminders_skipped: 0,
      errors: [] as string[],
    };

    const today = new Date();

    for (const rule of rules || []) {
      try {
        // Resolve the due_date this rule targets from the REAL schema columns
        // (fee_reminder_rules has days_before_due / days_after_due — there are
        // no trigger interval columns). A rule with neither set has no window
        // and is skipped.
        const targetDueDate = resolveRuleDueDate(rule, today);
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
        >((from, to) =>
          supabase
            .from("invoices")
            .select(
              `
              id,
              tenant_id,
              total_amount,
              amount_paid,
              currency,
              due_date,
              student_id,
              student:students(
                first_name,
                last_name,
                guardian_phone,
                guardian_email,
                profile:profiles(email, phone)
              )
            `,
            )
            .eq("tenant_id", rule.tenant_id)
            .is("deleted_at", null)
            .in("status", ["pending", "partial", "overdue"])
            .eq("due_date", targetDueDate)
            .order("id", { ascending: true })
            .range(from, to)
        );
        const invoices = invoicesWithOutstandingAmount(invoiceRows || []);

        // Start-of-today (UTC) — the idempotency window for the same-day re-fire
        // guard below. fee_reminder_logs has no unique constraint, so this is the
        // only dedup backstop.
        const todayStartIso = (() => {
          const d = new Date();
          d.setUTCHours(0, 0, 0, 0);
          return d.toISOString();
        })();

        for (const invoice of invoices || []) {
          if (dry_run) {
            results.reminders_sent++;
            continue;
          }

          // Idempotency: a second cron tick, an edge retry after a timeout, or a
          // manual re-trigger on the same day must NOT re-send the SMS/email. Skip
          // when this (rule, invoice) already has a SUCCESSFUL 'sent' log today. A
          // prior FAILED attempt is intentionally NOT skipped — a retry should
          // re-attempt delivery.
          const { data: priorSent } = await supabase
            .from("fee_reminder_logs")
            .select("id")
            .eq("tenant_id", rule.tenant_id)
            .eq("rule_id", rule.id)
            .eq("invoice_id", invoice.id)
            .eq("status", "sent")
            .gte("sent_at", todayStartIso)
            .limit(1)
            .maybeSingle();
          if (priorSent) {
            results.reminders_skipped++;
            continue;
          }

          // Send reminder via the configured channel, tracking the REAL
          // outcome of each attempt. A channel that threw or whose provider
          // reported failure must NOT be recorded as a delivered reminder
          // (R5-21). The real column is `reminder_type` (a single string,
          // 'email' | 'sms') — there is NO `channel` array on the rule.
          const channels = [rule.reminder_type || "email"];
          const outcomes: DeliveryOutcome[] = [];
          for (const channel of channels) {
            try {
              outcomes.push(
                await sendReminder(supabase, {
                  channel,
                  invoice,
                  rule,
                  tenant_id: rule.tenant_id,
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

          // Persist + count ONLY on a real delivery; record failures/skips
          // distinctly so compliance records reflect what actually happened.
          const { status, counts } = aggregateInvoiceStatus(outcomes);
          const now = new Date().toISOString();
          if (counts) {
            results.reminders_sent++;
          } else if (status === "failed") {
            results.reminders_failed++;
            results.errors.push(
              `No channel delivered the reminder for invoice ${invoice.id}`,
            );
          } else {
            results.reminders_skipped++;
          }

          // Skipped invoices had no send attempted (no contact on file); do
          // not fabricate a fee_reminder_logs row for them.
          if (status !== "skipped") {
            await persistReminderLog(supabase, {
              tenant_id: rule.tenant_id,
              rule_id: rule.id,
              invoice_id: invoice.id,
              student_id: invoice.student_id,
              channel: channels[0] || "sms",
              status,
              sent_at: status === "sent" ? now : null,
              created_at: now,
            }, results.errors);
          }
        }

        results.processed++;
      } catch (err) {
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

    return new Response(
      JSON.stringify({
        success: true,
        dry_run,
        rules_processed: results.processed,
        reminders_sent: results.reminders_sent,
        reminders_failed: results.reminders_failed,
        reminders_skipped: results.reminders_skipped,
        errors: results.errors,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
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

// Only bind the HTTP listener when run as the function entrypoint. Importing
// persistReminderLog in tests must not bind 0.0.0.0:8000: sibling test
// imports otherwise collide on that port, and restricted sandboxes reject it.
if (import.meta.main) {
  serve(handleProcessFeeReminders);
}

interface InvoiceWithStudent {
  id: string;
  total_amount: number | string;
  amount_paid?: number | string | null;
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

// Resolve the due_date (YYYY-MM-DD) a rule targets. A rule fires either N days
// BEFORE the due date (days_before_due) or N days AFTER it (days_after_due).
// days_before_due takes precedence if both are set. Returns null when neither
// is configured (no window — nothing to send).
function resolveRuleDueDate(rule: ReminderRule, today: Date): string | null {
  const target = new Date(today);
  if (rule.days_before_due != null) {
    // Reminder due in N days: due_date === today + days_before_due.
    target.setDate(target.getDate() + rule.days_before_due);
  } else if (rule.days_after_due != null) {
    // Overdue by N days: due_date === today - days_after_due.
    target.setDate(target.getDate() - rule.days_after_due);
  } else {
    return null;
  }
  return target.toISOString().split("T")[0];
}

// Persist the fee_reminder_logs row that the same-day dedup guard reads.
// supabase-js RESOLVES with { error } and never throws, so an unchecked
// insert silently vanishes — and this row is the ONLY dedup backstop
// (fee_reminder_logs has no unique constraint): a missing 'sent' row means
// the next cron tick re-sends the same SMS/email to the parent and the
// tenant is billed again for every repeat.
//
// Failure behaviour, justified: the send has ALREADY happened by the time we
// get here, so failing the run with a 5xx would be WORSE — a cron retry would
// re-send every reminder whose log row failed, i.e. cause the exact harm the
// row exists to prevent. Instead: retry the insert once (covers the common
// transient blip), and on persistent failure surface a CRITICAL entry in the
// run's errors (returned in the response payload and logged) so the
// duplicate-send risk is visible, never silent. Returns true only when the
// row is CONFIRMED persisted.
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
  },
): Promise<DeliveryOutcome> {
  const { channel, invoice, rule } = params;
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
    const phone = invoice.student?.guardian_phone ?? invoice.student?.profile?.phone;
    if (!phone) return "skipped";
    const result = await supabase.functions.invoke("send-sms", {
      body: { phone_number: phone, message, tenant_id: params.tenant_id },
    });
    return deliveryOutcomeFromInvoke(result);
  } else if (channel === "email") {
    // Prefer the guardian's email, fall back to the student's profile email.
    const email = invoice.student?.guardian_email ?? invoice.student?.profile?.email;
    if (!email) return "skipped";
    const result = await supabase.functions.invoke("send-email", {
      body: {
        to: email,
        subject: "Fee Reminder",
        text: message,
      },
    });
    return deliveryOutcomeFromInvoke(result);
  }
  return "skipped";
}
