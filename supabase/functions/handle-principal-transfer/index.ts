// Edge Function: Handle Principal Transfer
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface TransferRequest {
  requestId: string;
  decision: "APPROVED" | "REJECTED";
  retirePrevious?: boolean;
}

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

    const body: TransferRequest = await req.json();
    const { requestId, decision, retirePrevious } = body;

    // Get the transfer request
    const { data: request, error: reqError } = await supabase
      .from("principal_transfer_requests")
      .select("*")
      .eq("id", requestId)
      .eq("status", "PENDING")
      .single();

    if (reqError || !request) {
      return new Response(
        JSON.stringify({ error: "Request not found or not pending" }),
        {
          status: 404,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Update request status
    await supabase
      .from("principal_transfer_requests")
      .update({
        status: decision,
        decided_by: user.id,
        decided_at: new Date().toISOString(),
      })
      .eq("id", requestId);

    if (decision === "APPROVED") {
      // Get current principal
      const { data: currentPrincipal } = await supabase
        .from("profiles")
        .select("id")
        .eq("tenant_id", request.tenant_id)
        .eq("role", "principal")
        .single();

      // Retire current principal if requested
      if (retirePrevious && currentPrincipal) {
        await supabase
          .from("profiles")
          .update({ role: "teacher", is_active: true })
          .eq("id", currentPrincipal.id);
      }

      // Find or create new principal user
      let newPrincipalId: string | null = null;

      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", request.new_email.toLowerCase())
        .single();

      if (existingUser) {
        newPrincipalId = existingUser.id;
        // Update to principal role
        await supabase
          .from("profiles")
          .update({ role: "principal", tenant_id: request.tenant_id })
          .eq("id", newPrincipalId);
      } else {
        // Create invitation for new principal
        const token =
          crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
        await supabase.from("invitations").insert({
          email: request.new_email.toLowerCase(),
          role: "principal",
          tenant_id: request.tenant_id,
          invited_by: user.id,
          token,
          status: "pending",
          expires_at: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
        });

        // Send invitation email
        await supabase.functions.invoke("send-invitation-email", {
          body: {
            email: request.new_email,
            invitation_url: `${Deno.env.get(
              "FRONTEND_URL"
            )}/accept-invitation?token=${token}`,
            role: "principal",
          },
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        decision,
        message: `Transfer request ${decision.toLowerCase()}`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Principal transfer error:", error);
    return new Response(
      JSON.stringify({ error: "Transfer failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
