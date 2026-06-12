// Edge Function: Process Fee Reminders
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  aggregateInvoiceStatus,
  deliveryOutcomeFromInvoke,
  type DeliveryOutcome,
} from "./delivery-result.ts";

interface ProcessRequest {
  tenant_id?: string;
  dry_run?: boolean;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // --- Cron secret check ---
    const cronSecret = req.headers.get('X-Cron-Secret');
    if (cronSecret !== Deno.env.get('CRON_SECRET')) {
      return new Response('Unauthorized', {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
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
        // Find invoices matching rule criteria
        let invoiceQuery = supabase
          .from("invoices")
          .select(
            `
            *,
            student:students(
              first_name,
              last_name,
              profile:profiles(email, phone)
            )
          `
          )
          .eq("tenant_id", rule.tenant_id)
          .eq("status", "unpaid")
          .gte("balance_due", rule.min_amount_due || 0);

        // Apply trigger logic
        if (rule.trigger_type === "days_before_due") {
          const targetDate = new Date(today);
          targetDate.setDate(targetDate.getDate() + rule.trigger_days);
          invoiceQuery = invoiceQuery.eq(
            "due_date",
            targetDate.toISOString().split("T")[0]
          );
        } else if (rule.trigger_type === "days_after_due") {
          const targetDate = new Date(today);
          targetDate.setDate(targetDate.getDate() - rule.trigger_days);
          invoiceQuery = invoiceQuery.eq(
            "due_date",
            targetDate.toISOString().split("T")[0]
          );
        } else if (rule.trigger_type === "on_due_date") {
          invoiceQuery = invoiceQuery.eq(
            "due_date",
            today.toISOString().split("T")[0]
          );
        }

        const { data: invoices } = await invoiceQuery;

        for (const invoice of invoices || []) {
          if (dry_run) {
            results.reminders_sent++;
            continue;
          }

          // Send reminder via configured channels, tracking the REAL outcome
          // of each attempt. A channel that threw or whose provider reported
          // failure must NOT be recorded as a delivered reminder (R5-21).
          const channels = rule.channel || ["sms"];
          const outcomes: DeliveryOutcome[] = [];
          for (const channel of channels) {
            try {
              outcomes.push(
                await sendReminder(supabase, {
                  channel,
                  invoice,
                  rule,
                  tenant_id: rule.tenant_id,
                })
              );
            } catch (err) {
              outcomes.push("failed");
              results.errors.push(
                `Failed to send ${channel} for invoice ${invoice.id}: ${err instanceof Error ? err.message : String(err)}`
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
              `No channel delivered the reminder for invoice ${invoice.id}`
            );
          } else {
            results.reminders_skipped++;
          }

          // Skipped invoices had no send attempted (no contact on file); do
          // not fabricate a fee_reminder_logs row for them.
          if (status !== "skipped") {
            await supabase.from("fee_reminder_logs").insert({
              tenant_id: rule.tenant_id,
              rule_id: rule.id,
              invoice_id: invoice.id,
              student_id: invoice.student_id,
              channel: channels[0] || "sms",
              status,
              sent_at: status === "sent" ? now : null,
              created_at: now,
            });
          }
        }

        results.processed++;
      } catch (err) {
        results.errors.push(
          `Rule ${rule.id} failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    // Update last run time
    if (!dry_run && rules?.length) {
      const ruleIds = rules.map((r) => r.id);
      await supabase
        .from("fee_reminder_rules")
        .update({ last_run_at: new Date().toISOString() })
        .in("id", ruleIds);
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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Process fee reminders error:", error);
    return new Response(
      JSON.stringify({ error: "Processing failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

interface InvoiceWithStudent {
  id: string;
  balance_due: number;
  student_id: string;
  student?: {
    first_name?: string;
    last_name?: string;
    profile?: { email?: string; phone?: string } | null;
  } | null;
}

interface ReminderRule {
  id: string;
  tenant_id: string;
  trigger_type: string;
  trigger_days: number;
  channel?: string[];
  min_amount_due?: number;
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
  }
): Promise<DeliveryOutcome> {
  const { channel, invoice, rule } = params;
  const studentName = `${invoice.student?.first_name || ""} ${
    invoice.student?.last_name || ""
  }`.trim();
  const message = `Dear Parent, this is a reminder that ${studentName}'s school fee of KES ${
    invoice.balance_due
  } is ${
    rule.trigger_type === "days_after_due" ? "overdue" : "due"
  }. Please make payment to avoid any inconvenience.`;

  if (channel === "sms") {
    const phone = invoice.student?.profile?.phone;
    if (!phone) return "skipped";
    const result = await supabase.functions.invoke("send-sms", {
      body: { phone_number: phone, message, tenant_id: params.tenant_id },
    });
    return deliveryOutcomeFromInvoke(result);
  } else if (channel === "email") {
    const email = invoice.student?.profile?.email;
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
