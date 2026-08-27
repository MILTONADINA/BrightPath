// Edge Function: Send Payment Reminder
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { buildManualPaymentReminderMessage } from "../_shared/fee-reminder-content.ts";
import { formatCalendarDay } from "../_shared/tenant-calendar.ts";
import {
  isPendingSchemaUnavailable,
  pendingSchemaUnavailablePayload,
} from "../_shared/pending-schema.ts";
import { deliveryOutcomeWithUncertainty } from "../process-fee-reminders/delivery-result.ts";
import {
  authorizeReminderCaller,
  hasFinanceRoleForOrganization,
} from "./caller-authorization.ts";
import {
  buildChannelInvocation,
  buildReminderLogPayload,
  fetchReminderInvoice,
  type InvoiceQueryClient,
  isPayableReminderInvoice,
  isValidReminderChannel,
  type LogInsertClient,
  writeReminderLog,
} from "./reminder-dispatch.ts";

interface ReminderRequest {
  invoice_id: string;
  channel?: "sms" | "email" | "whatsapp";
  custom_message?: string;
}

interface ReminderHandlerDependencies {
  createClient: typeof createClient;
  authorizeCaller: typeof authorizeReminderCaller;
}

export function createSendPaymentReminderHandler(
  overrides: Partial<ReminderHandlerDependencies> = {},
) {
  const dependencies: ReminderHandlerDependencies = {
    createClient,
    authorizeCaller: authorizeReminderCaller,
    ...overrides,
  };
  return async (req: Request) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders(req.headers.get("origin")),
      });
    }

    try {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: "Missing authorization header" }),
          {
            status: 401,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      const deliveryIdempotencyKey = req.headers.get("x-idempotency-key")
        ?.trim();
      if (!deliveryIdempotencyKey) {
        return new Response(
          JSON.stringify({ error: "X-Idempotency-Key is required" }),
          {
            status: 400,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = dependencies.createClient(
        supabaseUrl,
        supabaseServiceKey,
      );

      // --- Verify JWT, then gate on profile status, SESSION REVOCATION and role.
      // F1222: `supabase.auth.getUser()` proves the token is unexpired and
      // correctly signed — it says NOTHING about whether the session behind it was
      // signed out. "Sign out everywhere", staff offboarding, de-provisioning and
      // the lockout path all write terminal `user_sessions` rows, and the Nest
      // strategy refuses those tokens; this edge URL bypasses Nest entirely, so a
      // revoked finance token kept dispatching billable reminders (and writing
      // fee_reminder_logs delivery rows) until it expired. authorizeReminderCaller
      // performs the whole decision — identity, profile status, tenant, session
      // revocation, then the FIN_ROLES gate — before ANY invoice read or provider
      // invocation, and fails closed (503) when a check cannot be evaluated. ---
      const token = authHeader.replace("Bearer ", "");
      const authz = await dependencies.authorizeCaller({
        token,
        getUser: async (bearer: string) => {
          const { data, error } = await supabase.auth.getUser(bearer);
          return {
            data: { user: data?.user ? { id: data.user.id } : null },
            error,
          };
        },
        // The profiles table has NO `role` column — the canonical role source is
        // `user_roles` (mirrors the sibling bulk-import-execute function).
        // Selecting profiles.role errors in PostgREST (42703) and would 403 EVERY
        // legitimate caller, leaving this function permanently dead.
        fetchProfile: async (userId: string) => {
          const { data, error } = await supabase
            .from("profiles")
            .select("tenant_id, status")
            .eq("id", userId)
            .maybeSingle();
          return { data, error };
        },
        fetchSessions: async (userId: string, sessionTokens: string[]) => {
          const { data, error } = await supabase
            .from("user_sessions")
            .select("session_token, is_active, ended_at")
            .eq("user_id", userId)
            .in("session_token", sessionTokens);
          return { data, error };
        },
        fetchRoles: async (userId: string, tenantId: string) => {
          const { data, error } = await supabase
            .from("user_roles")
            .select("role, organization_id")
            .eq("user_id", userId)
            .eq("tenant_id", tenantId);
          return { data, error };
        },
      });
      if (!authz.ok) {
        return new Response(
          JSON.stringify({ error: authz.error }),
          {
            status: authz.status,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      const userTenantId = authz.tenantId;

      const body: ReminderRequest = await req.json();
      const { invoice_id, channel = "sms", custom_message } = body;

      if (!invoice_id) {
        return new Response(JSON.stringify({ error: "Missing invoice_id" }), {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // Validate `channel` against the allowed set (reminder-dispatch.ts). Fails
      // closed with 400 so an unknown channel can never fall through every send
      // branch and get logged as "delivered" without sending anything.
      if (!isValidReminderChannel(channel)) {
        return new Response(JSON.stringify({ error: "Invalid channel" }), {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // Get invoice with student and parent info. The lookup filters soft-deleted
      // invoices (reminder-dispatch.ts) — service-role bypasses RLS, so that
      // filter is the only thing stopping a voided invoice from sending.
      const { data: invoice, error: invoiceError } = await fetchReminderInvoice(
        supabase as unknown as InvoiceQueryClient,
        invoice_id,
        userTenantId,
      );

      if (invoiceError) throw invoiceError;
      if (!invoice) {
        return new Response(JSON.stringify({ error: "Invoice not found" }), {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // --- Tenant verification: ensure user's tenant matches the invoice's tenant ---
      if (invoice.tenant_id !== userTenantId) {
        console.warn(
          "[Send Reminder] Tenant mismatch — user tenant:",
          userTenantId,
          "invoice tenant:",
          invoice.tenant_id,
          "user:",
          authz.userId,
        );
        return new Response(JSON.stringify({ error: "Invoice not found" }), {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // Tenant equality is not school equality: a tenant may contain many
      // organizations. Because this service-role client bypasses RLS, a finance
      // role for school A must never dispatch a billable reminder for school B.
      if (
        !hasFinanceRoleForOrganization(
          authz.roles,
          invoice.student?.organization_id,
        )
      ) {
        return new Response(JSON.stringify({ error: "Invoice not found" }), {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // A reminder is a payment demand. Never send one for a draft/settled row
      // or a non-positive derived balance, even when the operator acted on a
      // stale screen (INV-TRUTH-009).
      if (!isPayableReminderInvoice(invoice)) {
        return new Response(
          JSON.stringify({
            error: "Invoice is not payable",
            code: "INVOICE_NOT_PAYABLE",
          }),
          {
            status: 409,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      const studentName = `${invoice.student?.first_name || ""} ${
        invoice.student?.last_name || ""
      }`.trim();
      // 54-country platform: use the invoice's OWN stored currency, not a
      // hardcoded 'KES'. Fall back to 'KES' only when the column is null.
      const invoiceCurrency = invoice.currency || "KES";
      const message = custom_message ||
        buildManualPaymentReminderMessage({
          studentName,
          currency: invoiceCurrency,
          invoice,
          dueDate: formatCalendarDay(invoice.due_date),
        });

      // Resolve the downstream function + request body for this channel
      // (reminder-dispatch.ts). It owns the per-channel contact requirement and
      // the exact provider body shapes — notably send-whatsapp's
      // SendWhatsAppRequest { tenant_id, to, message }; the old
      // { phone_number, message } left `to` undefined so WhatsApp never
      // delivered. tenant_id is already validated == userTenantId above.
      const invocation = buildChannelInvocation({
        channel,
        tenantId: invoice.tenant_id,
        phone: invoice.student?.profile?.phone,
        email: invoice.student?.profile?.email,
        message,
      });
      if (!invocation.ok) {
        return new Response(JSON.stringify({ error: invocation.error }), {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      const result = await supabase.functions.invoke(invocation.functionName, {
        body: invocation.body,
        headers: { "x-idempotency-key": deliveryIdempotencyKey },
      });

      // R8-33: Determine delivery from the PROVIDER outcome, not just the invoke
      // transport error. send-sms / send-email return HTTP 200 with
      // `{ success: false }` when the provider rejects the recipient (unverified
      // sender, bad number, Africa's Talking status != "Success", Infobip non-OK),
      // and supabase.functions.invoke() does NOT set `.error` on a 2xx body. The
      // old `result?.error ? "failed" : "sent"` therefore logged provider
      // rejections as "sent" — a fabricated delivery/compliance record. Route
      // through the canonical delivery-result helper instead (same fix as R5-21
      // process-fee-reminders).
      const deliveryOutcome = await deliveryOutcomeWithUncertainty({
        data: result?.data ?? null,
        error: result?.error ?? null,
      });
      const delivered = deliveryOutcome === "delivered";

      // Log the reminder before acknowledging success. Downstream delivery is
      // protected by the caller's idempotency key, so a retry after this write
      // failure replays the provider result without duplicating a billable send
      // and gets another chance to persist the authoritative audit row.
      // Payload shape and the awaited-builder write both live in
      // reminder-dispatch.ts: the fee_reminder_logs table has no `message` column
      // (a phantom key makes PostgREST reject the whole row, 42703), and the
      // builder has no `.catch` (calling one is a synchronous TypeError that
      // would turn every successful send into a 500).
      const logErr = await writeReminderLog(
        supabase as unknown as LogInsertClient,
        buildReminderLogPayload({
          tenantId: invoice.tenant_id,
          invoiceId: invoice.id,
          studentId: invoice.student_id,
          channel,
          outcome: deliveryOutcome === "skipped" ? "failed" : deliveryOutcome,
        }),
      );
      if (logErr) {
        console.error("fee_reminder_logs insert failed:", logErr.message);
        return new Response(
          JSON.stringify({ error: "Reminder delivery could not be recorded" }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      return new Response(
        JSON.stringify({
          success: delivered,
          ...(deliveryOutcome === "uncertain" ? { in_doubt: true } : {}),
          channel,
          message: deliveryOutcome === "uncertain"
            ? "Reminder delivery outcome is unresolved"
            : delivered
            ? "Reminder sent successfully"
            : "Failed to send reminder",
        }),
        {
          status: deliveryOutcome === "uncertain" ? 409 : 200,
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
      console.error("Send reminder error:", error);
      return new Response(
        JSON.stringify({
          error: "Failed to send reminder",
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

export const handleSendPaymentReminder = createSendPaymentReminderHandler();

if (import.meta.main) {
  serve(handleSendPaymentReminder);
}
