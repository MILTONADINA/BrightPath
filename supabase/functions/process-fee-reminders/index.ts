// Edge Function: Process Fee Reminders
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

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

          // Send reminder via configured channels
          for (const channel of rule.channel || ["sms"]) {
            try {
              await sendReminder(supabase, {
                channel,
                invoice,
                rule,
                tenant_id: rule.tenant_id,
              });
              results.reminders_sent++;
            } catch (err) {
              results.errors.push(
                `Failed to send ${channel} for invoice ${invoice.id}: ${err.message}`
              );
            }
          }

          // Log the reminder
          await supabase.from("fee_reminder_logs").insert({
            tenant_id: rule.tenant_id,
            rule_id: rule.id,
            invoice_id: invoice.id,
            student_id: invoice.student_id,
            channel: rule.channel?.[0] || "sms",
            status: "sent",
            created_at: new Date().toISOString(),
          });
        }

        results.processed++;
      } catch (err) {
        results.errors.push(`Rule ${rule.id} failed: ${err.message}`);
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

async function sendReminder(
  supabase: SupabaseClient,
  params: {
    channel: string;
    invoice: InvoiceWithStudent;
    rule: ReminderRule;
    tenant_id: string;
  }
) {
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
    if (phone) {
      await supabase.functions.invoke("send-sms", {
        body: { phone_number: phone, message, tenant_id: params.tenant_id },
      });
    }
  } else if (channel === "email") {
    const email = invoice.student?.profile?.email;
    if (email) {
      await supabase.functions.invoke("send-email", {
        body: {
          to: email,
          subject: "Fee Reminder",
          text: message,
        },
      });
    }
  }
}
