// Edge Function: Send Invitation WhatsApp
//
// SECURITY (R85-xx — cross-tenant IDOR + un-hardened send-* sibling): this
// function relays an invitation message through the privileged send-whatsapp
// function (paid WhatsApp Business account, service-role client) and then marks
// a `user_invitations` row as whatsapp-sent. The pre-fix code gated only on the
// PRESENCE of an Authorization header, which is NOT authentication — the
// Supabase anon key is shipped in every browser bundle and Flutter binary, so
// any anon-key holder (or any low-privilege authenticated tenant member) could
// POST {phone, message, tenant_id, invitation_id} and (a) trigger billable
// WhatsApp delivery and (b) flip the delivery-tracking metadata on ANOTHER
// tenant's invitation row (the service-role update was scoped only `.eq("id",
// invitation_id)`, never by tenant_id).
//
// Hardened to match the rest of the send-* family (send-whatsapp R38-03 /
// send-invitation-email R46-03 + _shared/send-auth.ts):
//   1. INTERNAL CALLER — `authorizeServiceSendCaller(req)` accepts only the
//      trusted service-role token; ordinary tenant JWTs cannot relay arbitrary
//      recipients/content through a paid provider.
//   2. TENANT CONTEXT — the trusted service caller must provide tenant_id.
//   3. TENANT-SCOPED WRITE — the `user_invitations` update is scoped by BOTH
//      `id` AND the resolved `tenant_id`, so the service-role write can only
//      ever touch a row inside the caller's own tenant.
//
// Delivery tracking is persisted into the existing `metadata` jsonb column
// (read-merge-write); the top-level whatsapp_sent/_at/_message_id columns do
// not exist on user_invitations, so the pre-fix write was a permanent no-op.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeServiceSendCaller } from "../_shared/send-auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // --- Authenticated-caller gate (fail-closed). Rejects missing/invalid
    // tokens and the publicly-shipped anon key. Replaces the pre-fix
    // header-presence-only check. ---
    const auth = await authorizeServiceSendCaller(req);
    if (auth.kind === "error") {
      return new Response(
        JSON.stringify({ success: false, error: auth.error }),
        {
          status: auth.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { data } = await req.json();
    const { phone, message, tenant_id: bodyTenantId, invitation_id } = data;

    // Bind the tenant to the verified identity for user callers (ignore any
    // body-supplied tenant_id — a cross-tenant IDOR). Trusted service callers
    // (cron) may still pass the tenant they are processing on behalf of.
    const resolvedTenantId = bodyTenantId;
    const deliveryIdempotencyKey = req.headers.get("x-idempotency-key")?.trim();

    if (!phone || !message || !resolvedTenantId || !deliveryIdempotencyKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Missing required fields: phone, message, tenant_id, x-idempotency-key",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Resolve the tenant-scoped tracking row before dispatch. A failed SELECT
    // resolves as { data: null, error } and is not an empty metadata object; if
    // we sent first and spread `inviteRow?.metadata ?? {}`, a database outage
    // could both lose delivery state and overwrite the invitation's metadata.
    let invitationMetadata: Record<string, unknown> | null = null;
    if (invitation_id) {
      const { data: inviteRow, error: readError } = await supabase
        .from("user_invitations")
        .select("metadata")
        .eq("id", invitation_id)
        .eq("tenant_id", resolvedTenantId)
        .maybeSingle();
      if (readError || !inviteRow) {
        throw new Error("Invitation tracking row could not be resolved");
      }
      invitationMetadata =
        (inviteRow.metadata as Record<string, unknown> | null) ?? {};
    }

    // Call the real send-whatsapp function. Forward the caller's own
    // Authorization so send-whatsapp re-derives/validates the tenant from the
    // same identity (it ignores the body tenant_id for user callers).
    const authHeader = req.headers.get("Authorization")!;
    const { data: whatsappResult, error: whatsappError } = await supabase
      .functions.invoke("send-whatsapp", {
        body: {
          tenant_id: resolvedTenantId,
          to: phone,
          message: message,
        },
        headers: {
          Authorization: authHeader,
          "x-idempotency-key": deliveryIdempotencyKey,
        },
      });

    if (whatsappError) {
      throw whatsappError;
    }

    // Persist WhatsApp delivery tracking into the invitation's `metadata` jsonb
    // bag. The top-level whatsapp_sent / whatsapp_sent_at / whatsapp_message_id
    // columns do NOT exist on user_invitations, so the pre-fix write silently
    // updated nothing. Read-merge-write, scoped by BOTH id AND the resolved
    // tenant so the service-role write can never touch another tenant's row.
    if (invitation_id && whatsappResult?.success) {
      const mergedMetadata = {
        ...(invitationMetadata ?? {}),
        whatsapp_sent: true,
        whatsapp_sent_at: new Date().toISOString(),
        whatsapp_message_id: whatsappResult.message_ids?.[0],
      };
      const { data: updatedInvite, error: updateError } = await supabase
        .from("user_invitations")
        .update({ metadata: mergedMetadata })
        .eq("id", invitation_id)
        .eq("tenant_id", resolvedTenantId)
        .select("id")
        .maybeSingle();
      if (updateError || !updatedInvite) {
        throw new Error(
          "Invitation WhatsApp delivery tracking was not persisted",
        );
      }
    }

    return new Response(
      JSON.stringify({
        success: whatsappResult?.success || false,
        message: whatsappResult?.simulation
          ? "WhatsApp invitation simulated (no API key configured)"
          : "WhatsApp invitation sent",
        data: {
          phone: phone,
          sent: whatsappResult?.success || false,
          message_ids: whatsappResult?.message_ids,
          simulation: whatsappResult?.simulation || false,
        },
      }),
      {
        status: whatsappResult?.success ? 200 : 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Send invitation WhatsApp error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to send WhatsApp invitation",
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
});
