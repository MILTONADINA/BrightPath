import { serve } from "../_shared/release-contained-serve.ts";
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
    // SECURITY: replace the bare Authorization-header-presence check with the
    // shared fail-closed authorization control point used by the other send-*
    // functions. A header-presence check (or the public anon key, a structurally
    // valid JWT) is NOT authentication — without it a low-privilege user in
    // tenant A could POST {invitation_id:<victim>} and flip another tenant's
    // user_invitations delivery-status flags (cross-tenant write / IDOR). The
    // tenant is derived from the verified identity, never trusted from the body.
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
    const authHeader = req.headers.get("Authorization")!;
    const deliveryIdempotencyKey = req.headers.get("x-idempotency-key")?.trim();
    if (!deliveryIdempotencyKey) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "X-Idempotency-Key is required",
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

    const payload = await req.json().catch(() => null);
    const data = payload?.data;
    if (!data || typeof data !== "object") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Request body must be { data: {...} }",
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
    const { phone, message, tenant_id, invitation_id } = data;

    if (!phone || !message || !tenant_id) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing required fields: phone, message, tenant_id",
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

    // Resolve the tracking row BEFORE the billable effect. supabase-js returns
    // read failures as { error }; treating null data as an empty metadata bag
    // would either overwrite existing metadata or send an invitation that can
    // never be tracked. The downstream send is idempotent, so a later write
    // failure remains safely retryable.
    let invitationMetadata: Record<string, unknown> | null = null;
    if (invitation_id) {
      const { data: inviteRow, error: readError } = await supabase
        .from("user_invitations")
        .select("metadata")
        .eq("id", invitation_id)
        .eq("tenant_id", tenant_id)
        .maybeSingle();
      if (readError || !inviteRow) {
        throw new Error("Invitation tracking row could not be resolved");
      }
      invitationMetadata =
        (inviteRow.metadata as Record<string, unknown> | null) ?? {};
    }

    // Call the real send-sms function
    const { data: smsResult, error: smsError } = await supabase.functions
      .invoke(
        "send-sms",
        {
          body: {
            phone_number: phone,
            message: message,
            tenant_id: tenant_id,
          },
          headers: {
            Authorization: authHeader,
            "x-idempotency-key": deliveryIdempotencyKey,
          },
        },
      );

    if (smsError) {
      throw smsError;
    }

    // Update invitation record if provided. Scope the update to the caller's
    // OWN tenant so a user in tenant A can never flip tenant B's invitation
    // delivery-status flags (cross-tenant write / IDOR). Trusted service-role /
    // cron callers may update any tenant's invitation they are processing.
    // Persist SMS delivery tracking. `user_invitations` has NO top-level
    // sms_sent / sms_sent_at / sms_message_id columns — writing them was a
    // permanent no-op. Merge the tracking into the existing `metadata` jsonb bag
    // via read-modify-write. The read is tenant-scoped for user callers, so a
    // cross-tenant invitation_id returns no row and the write is skipped (IDOR
    // safe); trusted service-role / cron callers may update any tenant's row.
    if (invitation_id && smsResult?.success) {
      const metadata = {
        ...(invitationMetadata ?? {}),
        sms_sent: true,
        sms_sent_at: new Date().toISOString(),
        sms_message_id: smsResult.message_id,
      };

      const { data: updatedInvite, error: updateError } = await supabase
        .from("user_invitations")
        .update({ metadata })
        .eq("id", invitation_id)
        .eq("tenant_id", tenant_id)
        .select("id")
        .maybeSingle();
      if (updateError || !updatedInvite) {
        throw new Error("Invitation SMS delivery tracking was not persisted");
      }
    }

    return new Response(
      JSON.stringify({
        success: smsResult?.success || false,
        message: !smsResult?.success
          ? "SMS invitation not sent"
          : smsResult.simulation
          ? "SMS invitation simulated (no API key configured)"
          : "SMS invitation sent",
        data: {
          phone: phone,
          sent: smsResult?.success || false,
          message_id: smsResult?.message_id,
          simulation: smsResult?.simulation || false,
        },
      }),
      {
        status: smsResult?.success ? 200 : 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Send invitation SMS error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to send SMS invitation",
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
