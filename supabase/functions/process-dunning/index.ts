import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DunningConfig {
  days_7: { channels: string[]; priority: string };
  days_14: { channels: string[]; priority: string };
  days_30: { channels: string[]; priority: string };
}

const DEFAULT_DUNNING_CONFIG: DunningConfig = {
  days_7: { channels: ["email"], priority: "normal" },
  days_14: { channels: ["email", "sms"], priority: "high" },
  days_30: { channels: ["email", "sms"], priority: "urgent" },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("Starting dunning process...");

    const { data: tenants } = await supabase
      .from("tenants")
      .select("id")
      .eq("communication_sandbox_mode", false);

    if (!tenants || tenants.length === 0) {
      console.log("No tenants with sandbox mode disabled");
      return new Response(
        JSON.stringify({ message: "No tenants to process" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const tenantIds = tenants.map(t => t.id);
    const processed = { days_7: 0, days_14: 0, days_30: 0 };

    for (const [stage, days] of [["days_7", 7], ["days_14", 14], ["days_30", 30]]) {
      const { data: overdueInvoices, error } = await supabase.rpc(
        "get_overdue_invoices",
        { days_overdue: days }
      );

      if (error) {
        console.error(`Error fetching ${stage} invoices:`, error);
        continue;
      }

      if (!overdueInvoices || overdueInvoices.length === 0) {
        console.log(`No invoices for ${stage}`);
        continue;
      }

      // Type for overdue invoice from RPC
      interface OverdueInvoice {
        invoice_id: string;
        tenant_id: string;
        student_id: string;
        total_amount: number;
        paid_amount: number;
        balance: number;
        due_date: string;
        days_past_due: number;
        student_name: string;
        guardian_phone: string | null;
        guardian_email: string | null;
        reminder_count?: number;
        last_reminder_sent_at?: string;
      }

      const filteredInvoices = (overdueInvoices as OverdueInvoice[]).filter((inv) =>
        tenantIds.includes(inv.tenant_id)
      );

      console.log(`Processing ${filteredInvoices.length} invoices for ${stage}`);

      const config = DEFAULT_DUNNING_CONFIG[stage as keyof DunningConfig];

      for (const invoice of filteredInvoices) {
        if (invoice.last_reminder_sent_at) {
          const lastSent = new Date(invoice.last_reminder_sent_at);
          const hoursSinceLastReminder = (Date.now() - lastSent.getTime()) / (1000 * 60 * 60);

          if (hoursSinceLastReminder < 24) {
            console.log(`Skipping invoice ${invoice.invoice_id} - reminder sent recently`);
            continue;
          }
        }

        for (const channel of config.channels) {
          const body = `Payment reminder: Invoice #${invoice.invoice_id} is ${invoice.days_past_due} days overdue. Amount due: ${invoice.balance}. Please settle your account.`;

          await supabase.from("notifications").insert({
            tenant_id: invoice.tenant_id,
            recipient_id: invoice.student_id,
            channel,
            subject: `Payment Overdue - ${invoice.days_past_due} Days`,
            body,
            priority: config.priority,
            metadata: {
              invoice_id: invoice.invoice_id,
              amount: invoice.balance,
              days_overdue: invoice.days_past_due,
              dunning_stage: stage,
            },
          });
        }

        await supabase
          .from("invoices")
          .update({
            reminder_count: (invoice.reminder_count || 0) + 1,
            last_reminder_sent_at: new Date().toISOString(),
          })
          .eq("id", invoice.invoice_id);

        processed[stage as keyof typeof processed]++;
      }
    }

    console.log("Dunning process complete:", processed);

    return new Response(
      JSON.stringify({
        success: true,
        processed,
        message: "Dunning process completed successfully",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in dunning process:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
