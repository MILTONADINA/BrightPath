import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeSendCaller } from "../_shared/send-auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // SECURITY: replace the bare Authorization-header-presence check with the
    // shared fail-closed authorization control point used by the other send-*
    // functions. A header-presence check (or the public anon key, a structurally
    // valid JWT) is NOT authentication — without it a low-privilege user in
    // tenant A could POST {invitation_id:<victim>} and flip another tenant's
    // user_invitations delivery-status flags (cross-tenant write / IDOR). The
    // tenant is derived from the verified identity, never trusted from the body.
    const auth = await authorizeSendCaller(req);
    if (auth.kind === "error") {
      return new Response(
        JSON.stringify({ success: false, error: auth.error }),
        {
          status: auth.status,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }
    const authHeader = req.headers.get("Authorization")!;

    const { data } = await req.json();
    const { phone, message, tenant_id, invitation_id } = data;

    if (!phone || !message) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing required fields: phone, message",
        }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Call the real send-sms function
    const { data: smsResult, error: smsError } = await supabase.functions.invoke(
      "send-sms",
      {
        body: {
          phone_number: phone,
          message: message,
          tenant_id: tenant_id,
        },
        headers: {
          Authorization: authHeader,
        },
      }
    );

    if (smsError) {
      throw smsError;
    }

    // Update invitation record if provided. Scope the update to the caller's
    // OWN tenant so a user in tenant A can never flip tenant B's invitation
    // delivery-status flags (cross-tenant write / IDOR). Trusted service-role /
    // cron callers may update any tenant's invitation they are processing.
    if (invitation_id && smsResult?.success) {
      let updateQuery = supabase
        .from("user_invitations")
        .update({
          sms_sent: true,
          sms_sent_at: new Date().toISOString(),
          sms_message_id: smsResult.message_id,
        })
        .eq("id", invitation_id);

      if (auth.kind === "user") {
        updateQuery = updateQuery.eq("tenant_id", auth.tenantId);
      }

      // R: the Supabase query builder is a PromiseLike with no `.catch` (it
      // resolves to { error }, it does not reject), so chaining `.catch(...)` on
      // it threw `TypeError: ... is not a function` on the happy path — bubbling
      // to the outer catch and returning 500 even though the SMS was already
      // sent. Await the builder and inspect the returned `{ error }` instead,
      // matching the already-applied bulk-import-execute fix.
      const { error: updateError } = await updateQuery;
      if (updateError) {
        console.error("Failed to update invitation record:", updateError);
      }
    }

    return new Response(
      JSON.stringify({
        success: smsResult?.success || false,
        message: smsResult?.simulation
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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
