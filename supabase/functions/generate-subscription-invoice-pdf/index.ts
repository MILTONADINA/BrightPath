// Edge Function: Generate Subscription Invoice PDF
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { authorizeBillingCaller } from "./billing-authorization.ts";
import { classifyInvoiceEmailDelivery } from "./email-delivery-result.ts";
import {
  invoiceEmailIdempotencyKey,
  requireInvoiceEmailOperationId,
} from "./invoice-email-operation.ts";
import {
  generateInvoiceHtml,
  InvalidInvoiceBreakdownError,
  type SubscriptionInvoice,
} from "./invoice-rendering.ts";

interface InvoiceRequest {
  invoiceId: string;
  email?: string;
  sendOperationId?: string;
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
        tenant:tenants(name, timezone, settings)
      `,
      )
      .eq("id", invoiceId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (invoiceError) {
      console.error("Invoice lookup failed", invoiceError);
      return new Response(JSON.stringify({ error: "Unable to read invoice" }), {
        status: 503,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    let invoiceHtml: string;
    try {
      invoiceHtml = generateInvoiceHtml(invoice as SubscriptionInvoice);
    } catch (error) {
      if (!(error instanceof InvalidInvoiceBreakdownError)) throw error;
      console.error("Invalid invoice breakdown", error.message);
      return new Response(
        JSON.stringify({ error: "Invoice billing breakdown is invalid" }),
        {
          status: 422,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // In production, convert to PDF using a service like Puppeteer, PDFKit, etc.
    // For now, we return the HTML which can be printed to PDF

    if (email) {
      let operationId: string;
      try {
        operationId = requireInvoiceEmailOperationId(body.sendOperationId);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return new Response(JSON.stringify({ error: message }), {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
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
          "x-idempotency-key": invoiceEmailIdempotencyKey(
            tenantId,
            invoiceId,
            operationId,
          ),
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
