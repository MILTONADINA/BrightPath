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
    const { paymentId, email } = await req.json();
    console.log("Generating receipt PDF for payment:", paymentId);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch payment details with invoice and organization info
    const { data: payment, error: fetchError } = await supabase
      .from("subscription_payments")
      .select(`
        *,
        subscription_invoices!inner(
          *,
          organizations!inner(name, billing_contact_email),
          tenants!inner(name, currency)
        )
      `)
      .eq("id", paymentId)
      .single();

    if (fetchError || !payment) {
      throw new Error("Payment not found");
    }

    const invoice = payment.subscription_invoices;
    const organization = invoice.organizations;
    const tenant = invoice.tenants;

    // Generate receipt number if not exists
    let receiptNumber = payment.receipt_number;
    if (!receiptNumber) {
      // Format: RCP-YYYYMMDD-XXXXX
      const date = new Date().toISOString().split("T")[0].replace(/-/g, "");
      const random = Math.floor(Math.random() * 100000).toString().padStart(5, "0");
      receiptNumber = `RCP-${date}-${random}`;

      // Update payment with receipt number
      await supabase
        .from("subscription_payments")
        .update({ receipt_number: receiptNumber })
        .eq("id", paymentId);
    }

    // Generate PDF content (simplified - in production use proper PDF library)
    const receiptData = {
      receipt_number: receiptNumber,
      date: new Date().toISOString(),
      organization_name: organization.name,
      tenant_name: tenant.name,
      invoice_number: invoice.invoice_number,
      billing_period: `${invoice.billing_period_start} to ${invoice.billing_period_end}`,
      payment_method: payment.payment_method,
      transaction_ref: payment.transaction_ref,
      amount: payment.amount,
      currency: tenant.currency || "KES",
      payment_date: payment.paid_at || payment.created_at,
    };

    console.log("Receipt data generated:", receiptData);

    // In production, use a PDF generation library to create actual PDF
    // For now, return receipt data
    const response = {
      success: true,
      receipt: receiptData,
      download_url: `${supabaseUrl}/receipts/${receiptNumber}.pdf`,
    };

    // If email specified, send receipt via email
    if (email || organization.billing_contact_email) {
      const recipientEmail = email || organization.billing_contact_email;
      
      await supabase.functions.invoke("send-email", {
        body: {
          to: recipientEmail,
          template: "payment-receipt",
          data: receiptData,
        },
      });

      console.log("Receipt email sent to:", recipientEmail);
    }

    // Log receipt generation
    await supabase.from("billing_history").insert({
      tenant_id: invoice.tenant_id,
      event_type: "receipt_generated",
      entity_type: "subscription_payment",
      entity_id: paymentId,
      description: `Receipt ${receiptNumber} generated for payment ${payment.payment_reference}`,
      metadata: receiptData,
    });

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error in generate-receipt-pdf:", error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
