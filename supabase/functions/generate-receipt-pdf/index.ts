// Edge Function: Generate Receipt PDF
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { isReportPrivileged } from "../generate-pdf-report/report-projection.ts";

// Finance/management allowlist — matches the finance controllers. Privileged
// staff may pull any tenant-scoped receipt; everyone else is restricted to
// receipts for their own / a linked child's payment via the ownership branch.
const FINANCE_ALLOWLIST = [
  "admin",
  "school_admin",
  "principal",
  "owner",
  "finance",
  "bursar",
];

interface ReceiptRequest {
  payment_id: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // SECURITY (R6-27 sibling): the previous code only checked for the PRESENCE
    // of an Authorization header and used the service-role key (which bypasses
    // RLS). Any caller could fetch any tenant's payment + student name by
    // enumerating payment_id. Validate the JWT, derive the caller's tenant, and
    // scope the payment lookup to that tenant.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;
    const callerUserId = caller.userId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Resolve the caller's role for the authZ gate below. resolveCallerTenant
    // only verifies the tenant — this function runs under the service-role key
    // (RLS bypassed), so an in-code role/ownership gate is the only authZ
    // backstop preventing any tenant member from enumerating payment_id and
    // reading another student's payment + identity.
    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", callerUserId)
      .maybeSingle();
    const callerRole = callerProfile?.role ?? null;
    const callerPrivileged =
      isReportPrivileged(callerRole) ||
      (typeof callerRole === "string" &&
        FINANCE_ALLOWLIST.includes(callerRole));

    const body: ReceiptRequest = await req.json().catch(() => ({} as ReceiptRequest));
    const { payment_id } = body;

    if (!payment_id) {
      return new Response(JSON.stringify({ error: "Missing payment_id" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get payment details — tenant-scoped + honor soft-delete. A cross-tenant
    // payment_id resolves to no row → 404 (never leak existence/identity).
    // PII clamp: narrow the projection to ONLY the columns the receipt HTML
    // renders (+ student_id/profile_id used by the ownership branch). The raw
    // payments/invoices/students rows (which carry unrelated financial and PII
    // columns) are never selected and never echoed back to the caller.
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select(
        `
        id,
        tenant_id,
        amount,
        payment_method,
        payment_reference,
        status,
        created_at,
        invoice:invoices(
          student_id,
          student:students(
            first_name,
            last_name,
            admission_number,
            profile_id
          )
        )
      `
      )
      .eq("id", payment_id)
      .eq("tenant_id", tenantId)
      .is("deleted_at", null)
      .maybeSingle();

    if (paymentError || !payment) {
      return new Response(JSON.stringify({ error: "Payment not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Fail-closed ownership gate for non-privileged callers (student/parent).
    // A student may pull only the receipt for THEIR OWN payment
    // (invoice.student.profile_id === callerUserId); a parent only one for a
    // child they are verifiably linked to via parent_student_links. Anyone else
    // gets 404 (never leak existence/identity of a cross-account payment).
    if (!callerPrivileged) {
      const studentRef = (payment.invoice as {
        student_id?: string;
        student?: { profile_id?: string } | null;
      } | null) ?? null;
      let allowed = studentRef?.student?.profile_id === callerUserId;
      if (!allowed && studentRef?.student_id) {
        const { data: link } = await supabase
          .from("parent_student_links")
          .select("id")
          .eq("parent_id", callerUserId)
          .eq("student_id", studentRef.student_id)
          .eq("tenant_id", tenantId)
          .maybeSingle();
        allowed = !!link;
      }
      if (!allowed) {
        return new Response(JSON.stringify({ error: "Payment not found" }), {
          status: 404,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        });
      }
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
      transaction_ref: payment.payment_reference || "",
      status: payment.status,
    });

    return new Response(
      // Return only whitelisted fields — never echo the raw payment row.
      JSON.stringify({
        success: true,
        receipt_html: receiptHtml,
        receipt_number: `RCP-${payment_id.substring(0, 8).toUpperCase()}`,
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
