// Edge Function: Create User Invitation
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface CreateInvitationRequest {
  email: string;
  role: string;
  tenant_id?: string;
  metadata?: Record<string, unknown>;
  expires_in_hours?: number;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get inviter's profile
    const { data: inviterProfile } = await supabase
      .from("profiles")
      .select("tenant_id, role")
      .eq("id", user.id)
      .single();

    const body: CreateInvitationRequest = await req.json();
    const { email, role, tenant_id, metadata, expires_in_hours = 72 } = body;

    if (!email || !role) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: email, role" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const targetTenantId = tenant_id || inviterProfile?.tenant_id;
    if (!targetTenantId) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check for existing pending invitation
    const { data: existing } = await supabase
      .from("invitations")
      .select("id")
      .eq("email", email.toLowerCase())
      .eq("tenant_id", targetTenantId)
      .eq("status", "pending")
      .single();

    if (existing) {
      return new Response(
        JSON.stringify({ error: "Invitation already exists for this email" }),
        {
          status: 409,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Generate invitation token
    const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + expires_in_hours * 60 * 60 * 1000);

    // Create invitation
    const { data: invitation, error: inviteError } = await supabase
      .from("invitations")
      .insert({
        email: email.toLowerCase(),
        role,
        tenant_id: targetTenantId,
        invited_by: user.id,
        token,
        expires_at: expiresAt.toISOString(),
        status: "pending",
        metadata,
      })
      .select()
      .single();

    if (inviteError) {
      throw new Error(`Failed to create invitation: ${inviteError.message}`);
    }

    const invitationUrl = `${
      Deno.env.get("FRONTEND_URL") || "https://app.brightpath.edu"
    }/accept-invitation?token=${token}`;

    return new Response(
      JSON.stringify({
        success: true,
        invitation_id: invitation.id,
        invitation_url: invitationUrl,
        expires_at: expiresAt.toISOString(),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Create invitation error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to create invitation",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
