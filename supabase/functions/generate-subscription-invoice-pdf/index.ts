// Edge Function: Generate Subscription Invoice PDF
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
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

interface InvoiceRequest {
  invoiceId: string;
  email?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: InvoiceRequest = await req.json();
    const { invoiceId, email } = body;

    if (!invoiceId) {
      return new Response(JSON.stringify({ error: "Missing invoiceId" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get invoice details with tenant info
    const { data: invoice, error: invoiceError } = await supabase
      .from("subscription_invoices")
      .select(
        `
        *,
        tenant:tenants(name, settings),
        subscription:tenant_subscriptions(plan_id)
      `
      )
      .eq("id", invoiceId)
      .single();

    if (invoiceError || !invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Generate HTML invoice
    const invoiceHtml = generateInvoiceHtml(invoice);

    // In production, convert to PDF using a service like Puppeteer, PDFKit, etc.
    // For now, we return the HTML which can be printed to PDF

    if (email) {
      // Send email with invoice
      await supabase.functions.invoke("send-email", {
        body: {
          to: email,
          subject: `Invoice #${
            invoice.invoice_number || invoiceId.substring(0, 8)
          }`,
          html: invoiceHtml,
        },
      });

      return new Response(
        JSON.stringify({ success: true, message: "Invoice sent to email" }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        invoiceHtml,
        pdfUrl: null, // Would be actual PDF URL in production
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Invoice generation error:", error);
    return new Response(
      JSON.stringify({ error: "Generation failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

interface SubscriptionInvoice {
  id: string;
  invoice_number?: string;
  amount?: number;
  status?: string;
  due_date?: string;
  created_at: string;
  description?: string;
  billing_period?: string;
  tenant?: { name?: string; settings?: Record<string, unknown> } | null;
  subscription?: { plan_id?: string } | null;
}

function generateInvoiceHtml(invoice: SubscriptionInvoice): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; }
    .header h1 { margin: 0; color: #2563eb; }
    .details { display: flex; justify-content: space-between; margin: 30px 0; }
    .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    .table th, .table td { border: 1px solid #ddd; padding: 12px; text-align: left; }
    .table th { background: #f8f9fa; }
    .total { text-align: right; font-size: 1.2em; font-weight: bold; margin-top: 20px; }
    .footer { margin-top: 50px; text-align: center; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>INVOICE</h1>
    <p>BrightPath School Management</p>
  </div>
  
  <div class="details">
    <div>
      <strong>Bill To:</strong><br>
      ${invoice.tenant?.name || "Customer"}
    </div>
    <div style="text-align: right;">
      <strong>Invoice #:</strong> ${
        invoice.invoice_number || invoice.id.substring(0, 8)
      }<br>
      <strong>Date:</strong> ${new Date(
        invoice.created_at
      ).toLocaleDateString()}<br>
      <strong>Due Date:</strong> ${
        invoice.due_date
          ? new Date(invoice.due_date).toLocaleDateString()
          : "Upon Receipt"
      }
    </div>
  </div>
  
  <table class="table">
    <thead>
      <tr>
        <th>Description</th>
        <th>Period</th>
        <th style="text-align: right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Subscription - ${invoice.description || "Monthly Plan"}</td>
        <td>${invoice.billing_period || "Monthly"}</td>
        <td style="text-align: right;">$${(invoice.amount || 0).toFixed(2)}</td>
      </tr>
    </tbody>
  </table>
  
  <div class="total">
    <p>Total: $${(invoice.amount || 0).toFixed(2)}</p>
    <p style="color: ${invoice.status === "paid" ? "green" : "red"}">
      Status: ${(invoice.status || "pending").toUpperCase()}
    </p>
  </div>
  
  <div class="footer">
    <p>Thank you for your business!</p>
    <p>Questions? Contact support@brightpath.edu</p>
  </div>
</body>
</html>
  `;
}
