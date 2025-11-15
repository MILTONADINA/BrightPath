import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log("Processing subscription payment reminders...");

    // Get overdue invoices that haven't had a reminder in the last 24 hours
    const { data: overdueInvoices, error: fetchError } = await supabase
      .from("subscription_invoices")
      .select(`
        *,
        tenants!inner(name, currency),
        organizations!inner(name, billing_contact_email, billing_contact_phone)
      `)
      .eq("status", "pending")
      .lt("due_date", new Date().toISOString())
      .is("last_reminder_sent_at", null)
      .or(`last_reminder_sent_at.lt.${new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()}`);

    if (fetchError) {
      console.error("Error fetching overdue invoices:", fetchError);
      throw fetchError;
    }

    console.log(`Found ${overdueInvoices?.length || 0} invoices requiring reminders`);

    let processed = 0;
    let failed = 0;

    for (const invoice of overdueInvoices || []) {
      try {
        const daysOverdue = Math.floor(
          (Date.now() - new Date(invoice.due_date).getTime()) / (1000 * 60 * 60 * 24)
        );

        // Determine reminder type based on days overdue
        let reminderType = "friendly";
        if (daysOverdue >= 30) {
          reminderType = "final";
        } else if (daysOverdue >= 14) {
          reminderType = "urgent";
        }

        // Skip if too many reminders already sent
        if ((invoice.reminder_count || 0) >= 3) {
          console.log(`Skipping invoice ${invoice.invoice_number} - max reminders reached`);
          continue;
        }

        // Send email reminder
        if (invoice.organizations.billing_contact_email) {
          await supabase.functions.invoke("send-email", {
            body: {
              to: invoice.organizations.billing_contact_email,
              template: "subscription-invoice-reminder",
              data: {
                organizationName: invoice.organizations.name,
                invoiceNumber: invoice.invoice_number,
                totalAmount: invoice.total_amount,
                dueDate: invoice.due_date,
                daysOverdue,
                reminderType,
                currency: invoice.tenants.currency || "KES",
              },
            },
          });
        }

        // Send SMS reminder if phone available
        if (invoice.organizations.billing_contact_phone) {
          const message = `Reminder: Your SchoolHub subscription invoice ${invoice.invoice_number} for ${invoice.tenants.currency || "KES"} ${invoice.total_amount} is ${daysOverdue} days overdue. Please pay to avoid service interruption.`;

          await supabase.functions.invoke("send-sms", {
            body: {
              to: invoice.organizations.billing_contact_phone,
              message,
            },
          });
        }

        // Update invoice reminder tracking
        await supabase
          .from("subscription_invoices")
          .update({
            last_reminder_sent_at: new Date().toISOString(),
            reminder_count: (invoice.reminder_count || 0) + 1,
          })
          .eq("id", invoice.id);

        // Log to billing history
        await supabase.from("billing_history").insert({
          tenant_id: invoice.tenant_id,
          event_type: "reminder_sent",
          entity_type: "subscription_invoice",
          entity_id: invoice.id,
          description: `${reminderType} reminder sent for invoice ${invoice.invoice_number} (${daysOverdue} days overdue)`,
          metadata: {
            invoice_id: invoice.id,
            days_overdue: daysOverdue,
            reminder_type: reminderType,
            reminder_count: (invoice.reminder_count || 0) + 1,
          },
        });

        processed++;
        console.log(`Processed reminder for invoice ${invoice.invoice_number}`);
      } catch (error) {
        console.error(`Failed to process invoice ${invoice.id}:`, error);
        failed++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed,
        failed,
        total: overdueInvoices?.length || 0,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error in process-subscription-reminders:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
