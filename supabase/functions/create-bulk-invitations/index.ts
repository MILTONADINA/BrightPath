// Edge Function: Create Bulk Invitations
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

interface InvitationRequest {
  email: string;
  role: string;
  metadata?: Record<string, unknown>;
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

    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const {
      invitations,
      sendEmails = true,
    }: { invitations: InvitationRequest[]; sendEmails: boolean } =
      await req.json();

    if (
      !invitations ||
      !Array.isArray(invitations) ||
      invitations.length === 0
    ) {
      return new Response(
        JSON.stringify({ error: "No invitations provided" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const results = { created: 0, failed: 0, emails_sent: 0 };
    const frontendUrl = Deno.env.get("FRONTEND_URL") || "http://localhost:5173";

    for (const inv of invitations) {
      try {
        const token =
          crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");

        await supabase.from("invitations").insert({
          tenant_id: profile.tenant_id,
          email: inv.email.toLowerCase(),
          role: inv.role,
          token,
          invited_by: user.id,
          metadata: inv.metadata,
          status: "pending",
          expires_at: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
        });

        results.created++;

        if (sendEmails) {
          await supabase.functions
            .invoke("send-invitation-email", {
              body: {
                email: inv.email,
                invitation_url: `${frontendUrl}/accept-invitation?token=${token}`,
                role: inv.role,
              },
            })
            .catch(() => {});
          results.emails_sent++;
        }
      } catch (e) {
        results.failed++;
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Bulk invitations error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to create invitations",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
