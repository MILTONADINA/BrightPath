import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.58.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const today = new Date().toISOString().split('T')[0];

    // Find overdue invoices
    const { data: overdueInvoices, error: invoicesError } = await supabase
      .from('subscription_invoices')
      .select(`
        *,
        organizations:organization_id (
          name,
          billing_contact_email,
          billing_contact_phone
        )
      `)
      .eq('status', 'pending')
      .lt('due_date', today);

    if (invoicesError) {
      throw invoicesError;
    }

    console.log(`Found ${overdueInvoices?.length || 0} overdue invoices`);

    const processedInvoices = [];

    for (const invoice of overdueInvoices || []) {
      const daysPastDue = Math.floor(
        (new Date().getTime() - new Date(invoice.due_date).getTime()) / (1000 * 60 * 60 * 24)
      );

      let shouldSendReminder = false;
      let reminderType = '';

      // Escalating reminder schedule
      if (daysPastDue === 1 && invoice.reminder_count === 0) {
        shouldSendReminder = true;
        reminderType = 'first_reminder';
      } else if (daysPastDue === 7 && invoice.reminder_count === 1) {
        shouldSendReminder = true;
        reminderType = 'second_reminder';
      } else if (daysPastDue === 14 && invoice.reminder_count === 2) {
        shouldSendReminder = true;
        reminderType = 'final_notice';
      } else if (daysPastDue >= 30) {
        // Mark as overdue and potentially suspend service
        await supabase
          .from('subscription_invoices')
          .update({ status: 'overdue' })
          .eq('id', invoice.id);

        await supabase.from('billing_history').insert({
          tenant_id: invoice.tenant_id,
          organization_id: invoice.organization_id,
          event_type: 'invoice_overdue',
          entity_type: 'subscription_invoice',
          entity_id: invoice.id,
          description: `Invoice ${invoice.invoice_number} marked as overdue (${daysPastDue} days past due)`,
          metadata: { days_past_due: daysPastDue, invoice_id: invoice.id },
        });

        continue;
      }

      if (shouldSendReminder && invoice.organizations) {
        // Send reminder notification
        interface Organization {
          name: string;
          billing_contact_email?: string | null;
          billing_contact_phone?: string | null;
        }

        const org = invoice.organizations as Organization;

        if (org.billing_contact_email) {
          // Send email reminder with proper template
          await supabase.functions.invoke('send-email', {
            body: {
              to: org.billing_contact_email,
              template: 'invoice-reminder',
              data: {
                organizationName: org.name,
                invoiceNumber: invoice.invoice_number,
                totalAmount: invoice.total_amount - (invoice.paid_amount || 0),
                dueDate: invoice.due_date,
                daysPastDue: daysPastDue,
                invoiceUrl: `${Deno.env.get('SUPABASE_URL')}/invoices/${invoice.id}`,
                currency: 'KES',
              },
            },
          });
        }

        // Update reminder count
        await supabase
          .from('subscription_invoices')
          .update({
            reminder_count: invoice.reminder_count + 1,
            last_reminder_sent_at: new Date().toISOString(),
          })
          .eq('id', invoice.id);

        // Log reminder
        await supabase.from('billing_history').insert({
          tenant_id: invoice.tenant_id,
          organization_id: invoice.organization_id,
          event_type: 'reminder_sent',
          entity_type: 'subscription_invoice',
          entity_id: invoice.id,
          description: `${reminderType} sent for invoice ${invoice.invoice_number}`,
          metadata: {
            reminder_type: reminderType,
            days_past_due: daysPastDue,
            invoice_id: invoice.id
          },
        });

        processedInvoices.push({
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          action: 'reminder_sent',
          reminder_type: reminderType,
        });

        console.log(`Sent ${reminderType} for invoice ${invoice.invoice_number}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: processedInvoices.length,
        invoices: processedInvoices
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error processing dunning:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
