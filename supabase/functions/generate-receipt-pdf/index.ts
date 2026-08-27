// Edge Function: Generate Receipt PDF
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { isGuardianLinkedToStudent } from "../_shared/guardian-link.ts";
import { isReceiptPrivilegedForOrganization } from "./receipt-authz.ts";
import type { DecimalMoneyString } from "../_shared/exact-money.ts";
import { formatReceiptMoney } from "./receipt-money.ts";
import {
  canonicalPaymentDate,
  directPaymentStudent,
} from "./receipt-identity.ts";
import {
  fetchFinanceReceiptPayment,
  type FinanceMaterializationClient,
} from "../_shared/finance-relation-materialization.ts";
import {
  isPendingSchemaUnavailable,
  pendingSchemaUnavailablePayload,
} from "../_shared/pending-schema.ts";

interface ReceiptRequest {
  payment_id: string;
}

interface ReceiptHandlerDependencies {
  createClient: typeof createClient;
  resolveCaller: typeof resolveCallerTenant;
}

export function createGenerateReceiptPdfHandler(
  overrides: Partial<ReceiptHandlerDependencies> = {},
) {
  const dependencies: ReceiptHandlerDependencies = {
    createClient,
    resolveCaller: resolveCallerTenant,
    ...overrides,
  };
  return async (req: Request) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders(req.headers.get("origin")),
      });
    }

    try {
      // SECURITY (R6-27 sibling): the previous code only checked for the PRESENCE
      // of an Authorization header and used the service-role key (which bypasses
      // RLS). Any caller could fetch any tenant's payment + student name by
      // enumerating payment_id. Validate the JWT, derive the caller's tenant, and
      // scope the payment lookup to that tenant.
      const caller = await dependencies.resolveCaller(req);
      if ("error" in caller) {
        return new Response(JSON.stringify({ error: caller.error }), {
          status: caller.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
      const tenantId = caller.tenantId;
      const callerUserId = caller.userId;

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = dependencies.createClient(
        supabaseUrl,
        supabaseServiceKey,
      );

      // Resolve the caller's role(s) for the authZ gate below. resolveCallerTenant
      // only verifies the tenant — this function runs under the service-role key
      // (RLS bypassed), so an in-code role/ownership gate is the only authZ
      // backstop preventing any tenant member from enumerating payment_id and
      // reading another student's payment + identity. The canonical role source is
      // the user_roles table (profiles has NO `role` column); a caller may hold
      // several roles, scoped to their tenant. Mirrors generate-pdf-report.
      const { data: callerRoles, error: callerRolesError } = await supabase
        .from("user_roles")
        .select("role, organization_id")
        .eq("user_id", callerUserId)
        .eq("tenant_id", tenantId);
      if (callerRolesError) throw callerRolesError;

      const body: ReceiptRequest = await req.json().catch(
        () => ({} as ReceiptRequest),
      );
      const { payment_id } = body;

      if (!payment_id) {
        return new Response(JSON.stringify({ error: "Missing payment_id" }), {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // Get payment details — tenant-scoped + honor soft-delete. A cross-tenant
      // payment_id resolves to no row → 404 (never leak existence/identity).
      // PII clamp: narrow the projection to ONLY the columns the receipt HTML
      // renders (+ student_id/profile_id used by the ownership branch). The raw
      // payments/invoices/students rows (which carry unrelated financial and PII
      // columns) are never selected and never echoed back to the caller.
      const payment = await fetchFinanceReceiptPayment(
        supabase as unknown as FinanceMaterializationClient,
        payment_id,
        tenantId,
      );
      if (!payment) {
        return new Response(JSON.stringify({ error: "Payment not found" }), {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
      const receiptStudent = directPaymentStudent(payment.student);
      const callerPrivileged = isReceiptPrivilegedForOrganization(
        callerRoles,
        receiptStudent?.organization_id,
      );

      // Fail-closed ownership gate for non-privileged callers (student/parent).
      // A student may pull only the receipt for THEIR OWN payment
      // (payment.student.profile_id === callerUserId); a parent only one for a
      // child they are verifiably linked to as a guardian. Anyone else
      // gets 404 (never leak existence/identity of a cross-account payment).
      if (!callerPrivileged) {
        let allowed = receiptStudent?.profile_id === callerUserId;
        if (!allowed && payment.student_id) {
          // INV-CONTRACT-006 (F1152): reading only the legacy
          // `parent_student_links` table denied every parent linked through
          // POST /guardians/link (which writes `student_guardians`) — and because
          // this branch answers 404, the parent was told their own child's
          // receipt does not exist. The shared helper checks the canonical
          // guardians -> student_guardians chain first and the legacy table
          // second; a failed read throws (INV-CONC-003) rather than becoming a
          // false 404.
          const link = await isGuardianLinkedToStudent(supabase, {
            userId: callerUserId,
            studentId: payment.student_id,
            tenantId,
          });
          if (!link.ok) throw link.error;
          allowed = link.linked;
        }
        if (!allowed) {
          return new Response(JSON.stringify({ error: "Payment not found" }), {
            status: 404,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          });
        }
      }

      // Get tenant info for branding
      const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .select("name, settings")
        .eq("id", payment.tenant_id)
        .single();
      if (tenantError || !tenant) {
        throw tenantError ?? new Error("Tenant not found");
      }

      // Generate receipt HTML (will be converted to PDF by client or separate service)
      const receiptHtml = generateReceiptHtml({
        receipt_number: payment.receipt_number,
        date: canonicalPaymentDate(payment.payment_date),
        school_name: tenant?.name || "School",
        student_name: `${receiptStudent?.first_name || ""} ${
          receiptStudent?.last_name || ""
        }`.trim(),
        admission_number: receiptStudent?.admission_number || "",
        amount: payment.amount,
        // 54-country platform: render the payment's OWN stored currency, not a
        // hardcoded 'KES'. Fall back to 'KES' only when the column is null.
        currency: payment.currency || "KES",
        payment_method: payment.payment_method,
        transaction_ref: payment.payment_reference || "",
        status: payment.status,
      });

      return new Response(
        // Return only whitelisted fields — never echo the raw payment row.
        JSON.stringify({
          success: true,
          receipt_html: receiptHtml,
          receipt_number: payment.receipt_number,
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
      if (isPendingSchemaUnavailable(error)) {
        return new Response(
          JSON.stringify(pendingSchemaUnavailablePayload(error)),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      console.error("Generate receipt error:", error);
      return new Response(
        JSON.stringify({
          error: "Failed to generate receipt",
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
  };
}

export const handleGenerateReceiptPdf = createGenerateReceiptPdfHandler();

if (import.meta.main) {
  serve(handleGenerateReceiptPdf);
}

// Stored-XSS guard: student_name/admission_number/transaction_ref/school_name
// are attacker-controllable and this HTML is rendered live in the privileged
// portal origin (ReceiptGenerator printWindow.document.write). Escape every
// dynamic value so crafted markup (e.g. <img onerror=…>) can't execute and
// steal the viewer's Supabase session token.
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function generateReceiptHtml(data: {
  receipt_number: string;
  date: string;
  school_name: string;
  student_name: string;
  admission_number: string;
  amount: DecimalMoneyString;
  currency: string;
  payment_method: string;
  transaction_ref: string;
  status: string;
}): string {
  const groupedAmount = formatReceiptMoney(data.amount) ?? "0.00";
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
    <h1>${escapeHtml(data.school_name)}</h1>
    <p>Payment Receipt</p>
  </div>

  <div class="receipt-info">
    <div class="row"><span>Receipt Number:</span><strong>${
    escapeHtml(
      data.receipt_number,
    )
  }</strong></div>
    <div class="row"><span>Date:</span><span>${
    escapeHtml(data.date)
  }</span></div>
    <div class="row"><span>Student:</span><span>${
    escapeHtml(
      data.student_name,
    )
  }</span></div>
    <div class="row"><span>Admission No:</span><span>${
    escapeHtml(
      data.admission_number,
    )
  }</span></div>
    <div class="row"><span>Payment Method:</span><span>${
    escapeHtml(
      data.payment_method,
    )
  }</span></div>
    <div class="row"><span>Transaction Ref:</span><span>${
    escapeHtml(
      data.transaction_ref,
    )
  }</span></div>
    <div class="row"><span>Status:</span><span class="status">${
    escapeHtml(
      data.status,
    )
  }</span></div>
  </div>
  
  <div class="amount">${escapeHtml(data.currency)} ${
    escapeHtml(groupedAmount)
  }</div>
  
  <div class="footer">
    <p>Thank you for your payment!</p>
    <p>This is a computer-generated receipt.</p>
  </div>
</body>
</html>
  `;
}
