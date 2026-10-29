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
    // SECURITY: authorizeServiceSendCaller is the shared fail-closed control
    // point used by the other send-* functions. A header-presence check (or the
    // public anon key, a structurally valid JWT) is NOT authentication. It
    // admits the internal service-role caller only, so a tenant user's JWT is
    // rejected before any user_invitations row is read or written. Because the
    // caller is trusted infrastructure, tenant_id is taken from the request
    // body and is not derived from a user identity; every query below is still
    // scoped by it.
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

    const isNonBlank = (value: unknown): value is string =>
      typeof value === "string" && value.trim() !== "";
    if (!isNonBlank(phone) || !isNonBlank(message) || !isNonBlank(tenant_id)) {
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

    // invitation_id is optional, but when supplied it must be a usable id: a
    // falsy or non-string value must not silently skip the tracking read and
    // update while the billable SMS still goes out.
    if (invitation_id != null && !isNonBlank(invitation_id)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "invitation_id must be a non-empty string when supplied",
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
    const tracked = invitation_id != null;
    // Validation trims, so the values used in queries and the send must be the
    // trimmed ones too: a padded id would otherwise match no row.
    const tenantId = tenant_id.trim();
    const invitationId: string | null = tracked ? invitation_id.trim() : null;
    const phoneNumber = phone.trim();
    // Only a literal boolean true is a delivered send: a truthy "false" or 1
    // must not be recorded as sms_sent or answered with 200.
    const sent = (r: { success?: unknown } | null | undefined) =>
      r?.success === true;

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
    if (tracked) {
      const { data: inviteRow, error: readError } = await supabase
        .from("user_invitations")
        .select("metadata")
        .eq("id", invitationId)
        .eq("tenant_id", tenantId)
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
            phone_number: phoneNumber,
            message: message,
            tenant_id: tenantId,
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

    // Persist SMS delivery tracking. `user_invitations` has NO top-level
    // sms_sent / sms_sent_at / sms_message_id columns, so those are merged into
    // the existing `metadata` jsonb bag via read-modify-write. Both the read
    // (above) and the update are filtered by invitation id AND the body's
    // tenant_id; the caller is service-role only (see the authorization note),
    // and a row that does not match both is an error, never a silent skip.
    if (tracked && sent(smsResult)) {
      const metadata = {
        ...(invitationMetadata ?? {}),
        sms_sent: true,
        sms_sent_at: new Date().toISOString(),
        sms_message_id: smsResult.message_id,
        sms_simulated: smsResult.simulation === true,
      };

      const { data: updatedInvite, error: updateError } = await supabase
        .from("user_invitations")
        .update({ metadata })
        .eq("id", invitationId)
        .eq("tenant_id", tenantId)
        .select("id")
        .maybeSingle();
      if (updateError || !updatedInvite) {
        throw new Error("Invitation SMS delivery tracking was not persisted");
      }
    }

    return new Response(
      JSON.stringify({
        success: sent(smsResult),
        message: !sent(smsResult)
          ? "SMS invitation not sent"
          : smsResult.simulation
          ? "SMS invitation simulated (no API key configured)"
          : "SMS invitation sent",
        data: {
          phone: phoneNumber,
          sent: sent(smsResult),
          message_id: smsResult?.message_id,
          simulation: smsResult?.simulation || false,
          tracked,
        },
      }),
      {
        status: sent(smsResult) ? 200 : 500,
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
