// Edge Function: Generate Subscription Invoice PDF
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { classifyInvoiceEmailDelivery } from "./email-delivery-result.ts";

/**
 * Escape HTML metacharacters before interpolating stored, admin-settable values
 * (tenant name, invoice description, billing period) into the invoice HTML. This
 * HTML is emailed to a request-supplied recipient AND rendered for PDF/browser,
 * so an org whose stored name contains markup would otherwise inject arbitrary
 * HTML into another party's inbox (matches sibling generate-receipt-pdf).
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface InvoiceRequest {
  invoiceId: string;
  email?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // SECURITY (R7-03): the previous code only checked for the PRESENCE of an
    // Authorization header and then read subscription_invoices by the BODY id
    // under the service-role key (which bypasses RLS). Any caller with any
    // non-empty Authorization value could enumerate invoiceIds to read — and,
    // via the `email` body field, mail out — any tenant's billing data
    // (name, plan, amount, status). Validate the JWT, derive the caller's
    // tenant, and scope the invoice lookup so a cross-tenant id 404s.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // SECURITY (R85-xx): resolveCallerTenant authenticates the JWT and scopes
    // to the caller's OWN tenant, but performs NO role check. Reading and
    // (worse) EMAILING OUT subscription-invoice billing data (amount, plan,
    // status, tenant name/settings) is a platform-billing operation — the
    // canonical REST read GET /finance/subscription-invoices is gated to
    // @Roles(ADMIN, FINANCE, PLATFORM_ADMIN) and owner-billing to OWNER. Since
    // this service-role function is deployed by directory (reachable regardless
    // of portal wiring) and bypasses RLS, the role gate MUST be enforced here,
    // BEFORE the invoice lookup. Fail closed: any plain tenant member
    // (student/parent/teacher) gets 403. Roles live in the canonical
    // `user_roles` table (profiles has NO `role` column), keyed by the JWT
    // user.id + caller tenant — never trusted from the body.
    const BILLING_ROLES = [
      "admin",
      "school_admin",
      "principal",
      "owner",
      "finance",
      "bursar",
      "platform_admin",
    ];
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);
    const hasBillingRole = (callerRoles ?? []).some((r) =>
      BILLING_ROLES.includes(String(r.role).toLowerCase())
    );
    if (!hasBillingRole) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: InvoiceRequest = await req.json();
    const { invoiceId, email } = body;

    if (!invoiceId) {
      return new Response(JSON.stringify({ error: "Missing invoiceId" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get invoice details with tenant info — tenant-scoped. A cross-tenant
    // invoiceId resolves to no row → 404 (never leak existence/identity or
    // permit exfiltration to a body-supplied email).
    const { data: invoice, error: invoiceError } = await supabase
      .from("subscription_invoices")
      .select(
        `
        *,
        tenant:tenants(name, settings)
      `
      )
      .eq("id", invoiceId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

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
      const invocation = await supabase.functions.invoke("send-email", {
        body: {
          to: email,
          subject: `Invoice #${
            invoice.invoice_number || invoiceId.substring(0, 8)
          }`,
          html: invoiceHtml,
        },
        headers: {
          "x-idempotency-key":
            `subscription-invoice:${tenantId}:${invoiceId}:${email}`,
        },
      });
      const delivery = classifyInvoiceEmailDelivery(invocation);

      return new Response(
        JSON.stringify(delivery.body),
        {
          status: delivery.status,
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
      JSON.stringify({ error: "Generation failed" }),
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
  // DECIMAL(10,2) columns arrive from PostgREST as JSON strings, not numbers.
  amount?: number | string;
  tax_amount?: number | string;
  total_amount?: number | string;
  status?: string;
  due_date?: string;
  created_at: string;
  description?: string;
  billing_period?: string;
  tenant?: { name?: string; settings?: Record<string, unknown> } | null;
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
      ${escapeHtml(invoice.tenant?.name || "Customer")}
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
        <td>Subscription - ${escapeHtml(invoice.description || "Monthly Plan")}</td>
        <td>${escapeHtml(invoice.billing_period || "Monthly")}</td>
        <td style="text-align: right;">$${Number(invoice.amount || 0).toFixed(2)}</td>
      </tr>
    </tbody>
  </table>
  
  <div class="total">
    <p>Subtotal: $${Number(invoice.amount || 0).toFixed(2)}</p>
    ${
      Number(invoice.tax_amount || 0) > 0
        ? `<p>Tax: $${Number(invoice.tax_amount).toFixed(2)}</p>`
        : ""
    }
    <p>Total: $${Number(invoice.total_amount ?? invoice.amount ?? 0).toFixed(2)}</p>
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
