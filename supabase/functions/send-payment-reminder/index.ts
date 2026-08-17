// Edge Function: Send Payment Reminder
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { buildManualPaymentReminderMessage } from "../_shared/fee-reminder-content.ts";
import { deliveryOutcomeFromInvoke } from "../process-fee-reminders/delivery-result.ts";
import { authorizeReminderCaller } from "./caller-authorization.ts";

interface ReminderRequest {
  invoice_id: string;
  channel?: "sms" | "email" | "whatsapp";
  custom_message?: string;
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
    const deliveryIdempotencyKey = req.headers.get("x-idempotency-key")?.trim();
    if (!deliveryIdempotencyKey) {
      return new Response(
        JSON.stringify({ error: "X-Idempotency-Key is required" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
    const token = authHeader.replace('Bearer ', '');
    const authz = await authorizeReminderCaller({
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
          .from('profiles')
          .select('tenant_id, status')
          .eq('id', userId)
          .maybeSingle();
        return { data, error };
      },
      fetchSessions: async (userId: string, sessionTokens: string[]) => {
        const { data, error } = await supabase
          .from('user_sessions')
          .select('session_token, is_active, ended_at')
          .eq('user_id', userId)
          .in('session_token', sessionTokens);
        return { data, error };
      },
      fetchRoles: async (userId: string, tenantId: string) => {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .eq('tenant_id', tenantId);
        return { data, error };
      },
    });
    if (!authz.ok) {
      return new Response(
        JSON.stringify({ error: authz.error }),
        {
          status: authz.status,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }
    const userTenantId = authz.tenantId;

    const body: ReminderRequest = await req.json();
    const { invoice_id, channel = "sms", custom_message } = body;

    if (!invoice_id) {
      return new Response(JSON.stringify({ error: "Missing invoice_id" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Validate `channel` against the allowed set. `req.json()` is untyped at
    // runtime, so a client can pass e.g. `channel: "push"`. If it fell through
    // every if/else-if branch below, `result` stayed undefined and
    // deliveryOutcomeFromInvoke({ data: null, error: null }) returns "delivered"
    // — fabricating a "sent" fee_reminder_logs record and `success: true`
    // without sending anything. Fail closed with 400.
    const ALLOWED_CHANNELS = ["sms", "email", "whatsapp"];
    if (!ALLOWED_CHANNELS.includes(channel)) {
      return new Response(JSON.stringify({ error: "Invalid channel" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get invoice with student and parent info
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(
        `
        id,
        tenant_id,
        student_id,
        total_amount,
        amount_paid,
        currency,
        due_date,
        student:students(
          first_name,
          last_name,
          profile:profiles(email, phone)
        )
      `
      )
      .eq("id", invoice_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (invoiceError || !invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // --- Tenant verification: ensure user's tenant matches the invoice's tenant ---
    if (invoice.tenant_id !== userTenantId) {
      console.warn(
        '[Send Reminder] Tenant mismatch — user tenant:',
        userTenantId,
        'invoice tenant:',
        invoice.tenant_id,
        'user:',
        authz.userId
      );
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const studentName = `${invoice.student?.first_name || ""} ${
      invoice.student?.last_name || ""
    }`.trim();
    // 54-country platform: use the invoice's OWN stored currency, not a
    // hardcoded 'KES'. Fall back to 'KES' only when the column is null.
    const invoiceCurrency = invoice.currency || "KES";
    const message =
      custom_message ||
      buildManualPaymentReminderMessage({
        studentName,
        currency: invoiceCurrency,
        invoice,
        dueDate: new Date(invoice.due_date).toLocaleDateString(),
      });

    let result;

    if (channel === "sms") {
      const phone = invoice.student?.profile?.phone;
      if (!phone) {
        return new Response(
          JSON.stringify({ error: "No phone number available" }),
          {
            status: 400,
            headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
          }
        );
      }

      result = await supabase.functions.invoke("send-sms", {
        body: { phone_number: phone, message, tenant_id: invoice.tenant_id },
        headers: { "x-idempotency-key": deliveryIdempotencyKey },
      });
    } else if (channel === "email") {
      const email = invoice.student?.profile?.email;
      if (!email) {
        return new Response(JSON.stringify({ error: "No email available" }), {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        });
      }

      result = await supabase.functions.invoke("send-email", {
        body: {
          to: email,
          subject: "School Fee Reminder",
          text: message,
        },
        headers: { "x-idempotency-key": deliveryIdempotencyKey },
      });
    } else if (channel === "whatsapp") {
      const phone = invoice.student?.profile?.phone;
      if (!phone) {
        return new Response(
          JSON.stringify({ error: "No phone number available" }),
          {
            status: 400,
            headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
          }
        );
      }

      // send-whatsapp expects SendWhatsAppRequest { tenant_id, to, message }
      // (send-whatsapp/index.ts:26-34). It derives the tenant from the caller
      // for user JWTs but requires the body shape to match; passing the old
      // { phone_number, message } left `to` undefined so the WhatsApp channel
      // never delivered. tenant_id is already validated == userTenantId above.
      result = await supabase.functions.invoke("send-whatsapp", {
        body: { tenant_id: invoice.tenant_id, to: phone, message },
        headers: { "x-idempotency-key": deliveryIdempotencyKey },
      });
    }

    // R8-33: Determine delivery from the PROVIDER outcome, not just the invoke
    // transport error. send-sms / send-email return HTTP 200 with
    // `{ success: false }` when the provider rejects the recipient (unverified
    // sender, bad number, Africa's Talking status != "Success", Infobip non-OK),
    // and supabase.functions.invoke() does NOT set `.error` on a 2xx body. The
    // old `result?.error ? "failed" : "sent"` therefore logged provider
    // rejections as "sent" — a fabricated delivery/compliance record. Route
    // through the canonical delivery-result helper instead (same fix as R5-21
    // process-fee-reminders).
    const delivered = deliveryOutcomeFromInvoke({
      data: result?.data ?? null,
      error: result?.error ?? null,
    }) === "delivered";

    // Log the reminder (best-effort — the audit write must never fail the send).
    // R58: the Supabase query builder has no `.catch` (it returns { error }, it
    // does not reject), so a `.catch(() => {})` is a synchronous TypeError that
    // would short-circuit the success path into a 500 (and the insert would
    // never fire). Await it and check { error } instead — mirrors the fix in
    // bulk-import-execute/index.ts.
    // The insert MUST match the real fee_reminder_logs column set
    // (tenant_id, rule_id, invoice_id, student_id, guardian_id, channel,
    // status, sent_at, created_at) — the table has NO `message` column, so
    // including one made PostgREST reject the whole row (42703) and every
    // manual reminder silently produced no audit record. Mirror the sibling
    // process-fee-reminders insert shape.
    const nowIso = new Date().toISOString();
    const { error: logErr } = await supabase
      .from("fee_reminder_logs")
      .insert({
        tenant_id: invoice.tenant_id,
        invoice_id: invoice.id,
        student_id: invoice.student_id,
        channel,
        status: delivered ? "sent" : "failed",
        sent_at: delivered ? nowIso : null,
        created_at: nowIso,
      });
    if (logErr) {
      console.warn("fee_reminder_logs insert failed:", logErr.message);
    }

    return new Response(
      JSON.stringify({
        success: delivered,
        channel,
        message: delivered
          ? "Reminder sent successfully"
          : "Failed to send reminder",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Send reminder error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to send reminder",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
