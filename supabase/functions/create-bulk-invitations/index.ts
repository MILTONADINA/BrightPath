// Edge Function: Create Bulk Invitations
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canInviteRole } from "../_shared/invitation-roles.ts";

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
      .select("tenant_id, role")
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
        // Gate the invitable role against the inviter's role hierarchy (R6-10).
        // Fails closed: an inviter cannot grant a role with authority higher
        // than their own, and only management-tier-or-above accounts may invite.
        const inviteGate = canInviteRole(profile.role, inv.role);
        if (!inviteGate.ok) {
          results.failed++;
          continue;
        }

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
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
