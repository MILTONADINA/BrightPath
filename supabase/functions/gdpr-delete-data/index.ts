// Edge Function: GDPR Delete Data
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const { confirmDelete } = await req.json();
    if (!confirmDelete) {
      return new Response(JSON.stringify({ error: "Deletion not confirmed" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Mark for deletion (GDPR allows 30 days for processing).
    // FAIL-CLOSED (R9-21): this is a legally-mandated right-to-erasure path, so
    // we must NOT report success unless the request was durably recorded. The
    // client is built with the caller's own JWT (RLS-enforced), so a rejected
    // write returns { error } silently instead of throwing — we therefore check
    // every { error } and surface a 5xx (which fires the portal's onError) when
    // any step fails. A swallowed failure would falsely tell the user their data
    // will be deleted while no record exists for the 30-day batch job to act on.
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        deletion_requested_at: new Date().toISOString(),
        is_active: false,
      })
      .eq("id", user.id);

    if (profileError) {
      console.error("GDPR delete: profiles update failed:", profileError);
      return new Response(
        JSON.stringify({
          error:
            "Could not record your deletion request. Please try again or contact support.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Log deletion request — the ONLY durable artifact the 30-day batch erasure
    // keys on. If this insert fails the request is effectively lost, so fail closed.
    const { error: requestError } = await supabase
      .from("gdpr_requests")
      .insert({
        user_id: user.id,
        request_type: "delete",
        status: "pending",
      });

    if (requestError) {
      console.error("GDPR delete: gdpr_requests insert failed:", requestError);
      return new Response(
        JSON.stringify({
          error:
            "Could not record your deletion request. Please try again or contact support.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message:
          "Deletion request received. Your data will be deleted within 30 days.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("GDPR delete error:", error);
    return new Response(
      JSON.stringify({
        error: "Deletion request failed",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
