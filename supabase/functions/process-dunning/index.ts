import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

    const { daysOverdue = 7, sendReminders = true } = await req.json().catch(() => ({}));

    console.log(`Processing dunning for invoices ${daysOverdue}+ days overdue`);

    // Get overdue invoices
    const { data: overdueInvoices, error: fetchError } = await supabase
      .rpc('get_overdue_invoices', { days_overdue: daysOverdue });

    if (fetchError) {
      console.error("Error fetching overdue invoices:", fetchError);
      throw fetchError;
    }

    console.log(`Found ${overdueInvoices?.length || 0} overdue invoices`);

    const results = [];

    for (const invoice of overdueInvoices || []) {
      try {
        // Check if we should send reminder (not sent in last 3 days)
        const { data: invoiceData } = await supabase
          .from('invoices')
          .select('last_reminder_sent_at, reminder_count')
          .eq('id', invoice.invoice_id)
          .single();

        const shouldSend = !invoiceData?.last_reminder_sent_at || 
          (new Date().getTime() - new Date(invoiceData.last_reminder_sent_at).getTime()) > 3 * 24 * 60 * 60 * 1000;

        if (!shouldSend) {
          console.log(`Skipping invoice ${invoice.invoice_id} - reminder sent recently`);
          continue;
        }

        if (sendReminders) {
          // Send SMS if guardian has phone
          if (invoice.guardian_phone) {
            const message = `Dear Parent, this is a reminder that invoice #${invoice.invoice_id.substring(0, 8)} for ${invoice.student_name} is overdue by ${invoice.days_past_due} days. Balance: ${invoice.balance}. Please settle to avoid penalties. - SchoolHub`;
            
            await supabase.functions.invoke('send-sms', {
              body: {
                recipientId: invoice.student_id,
                variables: { message }
              }
            });
          }

          // Send email if guardian has email
          if (invoice.guardian_email) {
            await supabase.functions.invoke('send-email', {
              body: {
                recipientId: invoice.student_id,
                templateName: 'invoice_overdue_reminder',
                variables: {
                  student_name: invoice.student_name,
                  invoice_id: invoice.invoice_id.substring(0, 8),
                  days_past_due: invoice.days_past_due,
                  balance: invoice.balance
                }
              }
            });
          }

          // Update reminder tracking
          await supabase
            .from('invoices')
            .update({
              last_reminder_sent_at: new Date().toISOString(),
              reminder_count: (invoiceData?.reminder_count || 0) + 1
            })
            .eq('id', invoice.invoice_id);

          console.log(`Sent reminder for invoice ${invoice.invoice_id}`);
        }

        results.push({
          invoice_id: invoice.invoice_id,
          student_name: invoice.student_name,
          days_past_due: invoice.days_past_due,
          balance: invoice.balance,
          reminder_sent: sendReminders
        });

      } catch (error) {
        console.error(`Error processing invoice ${invoice.invoice_id}:`, error);
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        results.push({
          invoice_id: invoice.invoice_id,
          error: errorMessage
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: results.length,
        results
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in dunning processor:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
