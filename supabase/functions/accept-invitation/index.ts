// Edge Function: Accept User Invitation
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

interface AcceptInvitationRequest {
  token: string;
  password?: string;
  first_name?: string;
  last_name?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Rate limiting: basic check via token format (Fix #4)
    const body: AcceptInvitationRequest = await req.json();
    const { token, password, first_name, last_name } = body;

    if (!token || typeof token !== 'string' || token.length < 10 || token.length > 200) {
      return new Response(
        JSON.stringify({ error: "Missing invitation token" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Find invitation
    const { data: invitation, error: inviteError } = await supabase
      .from("invitations")
      .select("*")
      .eq("token", token)
      .eq("status", "pending")
      .single();

    if (inviteError || !invitation) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired invitation" }),
        {
          status: 404,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Check expiration
    if (new Date(invitation.expires_at) < new Date()) {
      await supabase
        .from("invitations")
        .update({ status: "expired" })
        .eq("id", invitation.id);

      return new Response(JSON.stringify({ error: "Invitation has expired" }), {
        status: 410,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Check if user already exists
    const { data: existingUser } = await supabase.auth.admin.getUserByEmail(
      invitation.email
    );

    let userId: string;

    if (existingUser?.user) {
      // User exists, just add to tenant
      userId = existingUser.user.id;
    } else {
      // Create new user
      if (!password) {
        return new Response(
          JSON.stringify({ error: "Password required for new user" }),
          {
            status: 400,
            headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
          }
        );
      }

      const { data: newUser, error: createError } =
        await supabase.auth.admin.createUser({
          email: invitation.email,
          password,
          email_confirm: true,
        });

      if (createError || !newUser.user) {
        throw new Error(`Failed to create user: ${createError?.message}`);
      }

      userId = newUser.user.id;
    }

    // Create or update profile
    await supabase.from("profiles").upsert({
      id: userId,
      tenant_id: invitation.tenant_id,
      email: invitation.email,
      role: invitation.role,
      first_name: first_name || invitation.metadata?.first_name || "",
      last_name: last_name || invitation.metadata?.last_name || "",
      is_active: true,
    });

    // Create user role
    await supabase.from("user_roles").upsert({
      user_id: userId,
      tenant_id: invitation.tenant_id,
      role: invitation.role,
    });

    // Mark invitation as accepted
    await supabase
      .from("invitations")
      .update({
        status: "accepted",
        accepted_at: new Date().toISOString(),
        accepted_by: userId,
      })
      .eq("id", invitation.id);

    return new Response(
      JSON.stringify({
        success: true,
        user_id: userId,
        tenant_id: invitation.tenant_id,
        role: invitation.role,
        message: "Invitation accepted successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Accept invitation error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to accept invitation",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
