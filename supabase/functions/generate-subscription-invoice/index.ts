import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.58.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PlanInstance {
  id: string;
  tenant_id: string;
  organization_id: string;
  monthly_price: number;
  annual_price: number | null;
  cadence: 'monthly' | 'annual';
  template_snapshot: {
    name: string;
    features: Record<string, boolean>;
    parameters: Record<string, number>;
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { planInstanceId, billingPeriodStart, billingPeriodEnd } = await req.json();

    // Fetch plan instance
    const { data: planInstance, error: planError } = await supabase
      .from('plan_instances')
      .select('*')
      .eq('id', planInstanceId)
      .single();

    if (planError || !planInstance) {
      throw new Error('Plan instance not found');
    }

    const plan = planInstance as unknown as PlanInstance;

    // Fetch usage snapshot for the billing period
    const { data: usageData } = await supabase
      .from('usage_snapshots_daily')
      .select('*')
      .eq('tenant_id', plan.tenant_id)
      .gte('snapshot_date', billingPeriodStart)
      .lte('snapshot_date', billingPeriodEnd)
      .order('snapshot_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    // Calculate line items
    const lineItems = [];
    const basePrice = plan.cadence === 'annual' ? (plan.annual_price || plan.monthly_price * 12) : plan.monthly_price;
    
    lineItems.push({
      description: `${plan.template_snapshot.name} - ${plan.cadence} subscription`,
      quantity: 1,
      unit_price: basePrice,
      amount: basePrice,
    });

    // Add usage-based charges if applicable
    if (usageData) {
      const params = plan.template_snapshot.parameters;
      
      // Overage charges for seats
      if (params.max_seats && usageData.seats_used > params.max_seats) {
        const overageSeats = usageData.seats_used - params.max_seats;
        lineItems.push({
          description: `Additional student seats (${overageSeats})`,
          quantity: overageSeats,
          unit_price: 50, // KES per seat
          amount: overageSeats * 50,
        });
      }

      // Overage charges for SMS
      if (params.sms_quota && usageData.sms_sent > params.sms_quota) {
        const overageSMS = usageData.sms_sent - params.sms_quota;
        lineItems.push({
          description: `Additional SMS messages (${overageSMS})`,
          quantity: overageSMS,
          unit_price: 1, // KES per SMS
          amount: overageSMS * 1,
        });
      }
    }

    const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const taxAmount = subtotal * 0.16; // 16% VAT
    const totalAmount = subtotal + taxAmount;

    // Generate invoice number
    const invoiceNumber = `SUB-${Date.now()}-${plan.organization_id.substring(0, 8)}`;

    // Calculate due date (14 days from billing period end)
    const dueDate = new Date(billingPeriodEnd);
    dueDate.setDate(dueDate.getDate() + 14);

    // Create invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from('subscription_invoices')
      .insert({
        tenant_id: plan.tenant_id,
        organization_id: plan.organization_id,
        plan_instance_id: planInstanceId,
        invoice_number: invoiceNumber,
        billing_period_start: billingPeriodStart,
        billing_period_end: billingPeriodEnd,
        subtotal,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        status: 'pending',
        due_date: dueDate.toISOString().split('T')[0],
        issued_at: new Date().toISOString(),
        line_items: lineItems,
        usage_snapshot: usageData,
      })
      .select()
      .single();

    if (invoiceError) {
      throw invoiceError;
    }

    // Log billing history
    await supabase.from('billing_history').insert({
      tenant_id: plan.tenant_id,
      organization_id: plan.organization_id,
      event_type: 'invoice_generated',
      entity_type: 'subscription_invoice',
      entity_id: invoice.id,
      description: `Subscription invoice ${invoiceNumber} generated for ${billingPeriodStart} to ${billingPeriodEnd}`,
      metadata: { invoice_id: invoice.id, total_amount: totalAmount },
    });

    console.log(`Invoice ${invoiceNumber} generated successfully`);

    // Fetch organization for email
    const { data: org } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', plan.organization_id)
      .single();

    // Send invoice notification email
    if (org?.billing_contact_email) {
      try {
        await supabase.functions.invoke('send-email', {
          body: {
            to: org.billing_contact_email,
            template: 'subscription-invoice',
            data: {
              organizationName: org.name,
              invoiceNumber: invoiceNumber,
              totalAmount: totalAmount,
              dueDate: dueDate.toISOString().split('T')[0],
              invoiceUrl: `${Deno.env.get('SUPABASE_URL')}/invoices/${invoice.id}`,
              currency: org.currency || 'KES',
            },
          },
        });
      } catch (emailError) {
        console.error('Failed to send invoice notification:', emailError);
      }
    }

    return new Response(
      JSON.stringify({ success: true, invoice }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error generating invoice:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
