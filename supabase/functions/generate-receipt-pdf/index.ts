// Edge Function: Generate Receipt PDF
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

interface ReceiptRequest {
  payment_id: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const body: ReceiptRequest = await req.json();
    const { payment_id } = body;

    if (!payment_id) {
      return new Response(JSON.stringify({ error: "Missing payment_id" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get payment details
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select(
        `
        *,
        invoice:invoices(
          *,
          student:students(
            first_name,
            last_name,
            admission_number
          )
        )
      `
      )
      .eq("id", payment_id)
      .single();

    if (paymentError || !payment) {
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get tenant info for branding
    const { data: tenant } = await supabase
      .from("tenants")
      .select("name, settings")
      .eq("id", payment.tenant_id)
      .single();

    // Generate receipt HTML (will be converted to PDF by client or separate service)
    const receiptHtml = generateReceiptHtml({
      receipt_number: `RCP-${payment_id.substring(0, 8).toUpperCase()}`,
      date: new Date(payment.created_at).toLocaleDateString(),
      school_name: tenant?.name || "School",
      student_name: `${payment.invoice?.student?.first_name || ""} ${
        payment.invoice?.student?.last_name || ""
      }`.trim(),
      admission_number: payment.invoice?.student?.admission_number || "",
      amount: payment.amount,
      payment_method: payment.payment_method,
      transaction_ref: payment.transaction_reference || "",
      status: payment.status,
    });

    return new Response(
      JSON.stringify({
        success: true,
        receipt_html: receiptHtml,
        receipt_number: `RCP-${payment_id.substring(0, 8).toUpperCase()}`,
        payment,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Generate receipt error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate receipt",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function generateReceiptHtml(data: {
  receipt_number: string;
  date: string;
  school_name: string;
  student_name: string;
  admission_number: string;
  amount: number;
  payment_method: string;
  transaction_ref: string;
  status: string;
}): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; }
    .header h1 { margin: 0; color: #2563eb; }
    .receipt-info { margin: 20px 0; }
    .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
    .amount { font-size: 24px; font-weight: bold; color: #16a34a; text-align: center; margin: 20px 0; }
    .status { display: inline-block; padding: 4px 12px; border-radius: 4px; background: #16a34a; color: white; }
    .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${data.school_name}</h1>
    <p>Payment Receipt</p>
  </div>
  
  <div class="receipt-info">
    <div class="row"><span>Receipt Number:</span><strong>${
      data.receipt_number
    }</strong></div>
    <div class="row"><span>Date:</span><span>${data.date}</span></div>
    <div class="row"><span>Student:</span><span>${
      data.student_name
    }</span></div>
    <div class="row"><span>Admission No:</span><span>${
      data.admission_number
    }</span></div>
    <div class="row"><span>Payment Method:</span><span>${
      data.payment_method
    }</span></div>
    <div class="row"><span>Transaction Ref:</span><span>${
      data.transaction_ref
    }</span></div>
    <div class="row"><span>Status:</span><span class="status">${
      data.status
    }</span></div>
  </div>
  
  <div class="amount">KES ${data.amount.toLocaleString()}</div>
  
  <div class="footer">
    <p>Thank you for your payment!</p>
    <p>This is a computer-generated receipt.</p>
  </div>
</body>
</html>
  `;
}
