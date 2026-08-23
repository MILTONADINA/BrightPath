// Edge Function: Generate Subscription Invoice PDF
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { authorizeBillingCaller } from "./billing-authorization.ts";
import { classifyInvoiceEmailDelivery } from "./email-delivery-result.ts";
import {
  formatInvoiceMoney,
  formatInvoiceTotal,
  toInvoiceAmount,
} from "./invoice-amounts.ts";
import { formatCalendarDay } from "../_shared/tenant-calendar.ts";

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
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // SECURITY (R7-03 + R85-xx): the original code only checked for the PRESENCE
    // of an Authorization header and then read subscription_invoices by the BODY
    // id under the service-role key (which bypasses RLS), so any caller with any
    // non-empty Authorization value could enumerate invoiceIds to read — and,
    // via the `email` body field, mail out — any tenant's billing data. Adding
    // JWT validation fixed the identity half; it left NO role check, so any
    // authenticated tenant member (student/parent/teacher) still reached the
    // same data. authorizeBillingCaller performs the whole decision — verified
    // identity, profile status, tenant, then the BILLING_ROLES gate over the
    // canonical `user_roles` table — BEFORE the invoice lookup below, and fails
    // closed (503) when the role read cannot be evaluated at all.
    const authz = await authorizeBillingCaller({
      resolveCaller: () => resolveCallerTenant(req),
      fetchRoles: async (userId: string, callerTenantId: string) => {
        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .eq("tenant_id", callerTenantId)
          // SECURITY: this reads and may email a tenant-wide SaaS invoice. A
          // role scoped to one organization must not expose the tenant's bill.
          .is("organization_id", null);
        return { data, error };
      },
    });
    if (!authz.ok) {
      return new Response(JSON.stringify({ error: authz.error }), {
        status: authz.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const tenantId = authz.tenantId;

    const body: InvoiceRequest = await req.json();
    const { invoiceId, email } = body;

    if (!invoiceId) {
      return new Response(JSON.stringify({ error: "Missing invoiceId" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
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
      `,
      )
      .eq("id", invoiceId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (invoiceError || !invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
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
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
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
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Invoice generation error:", error);
    return new Response(
      JSON.stringify({ error: "Generation failed" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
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
  // 54-country platform: bill in the invoice's OWN ISO-4217 currency, never a
  // hardcoded "$". Nullable in the schema with a 'USD' column default.
  currency?: string | null;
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
      <strong>Date:</strong> ${
    new Date(
      invoice.created_at,
    ).toLocaleDateString()
  }<br>
      <strong>Due Date:</strong> ${
    invoice.due_date ? formatCalendarDay(invoice.due_date) : "Upon Receipt"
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
        <td>Subscription - ${
    escapeHtml(invoice.description || "Monthly Plan")
  }</td>
        <td>${escapeHtml(invoice.billing_period || "Monthly")}</td>
        <td style="text-align: right;">${
    formatInvoiceMoney(invoice.amount, invoice.currency)
  }</td>
      </tr>
    </tbody>
  </table>

  <div class="total">
    <p>Subtotal: ${formatInvoiceMoney(invoice.amount, invoice.currency)}</p>
    ${
    toInvoiceAmount(invoice.tax_amount) > 0
      ? `<p>Tax: ${
        formatInvoiceMoney(invoice.tax_amount, invoice.currency)
      }</p>`
      : ""
  }
    <p>Total: ${
    formatInvoiceTotal(invoice.total_amount, invoice.amount, invoice.currency)
  }</p>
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
