import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withCors } from "../_shared/cors-guard.ts";

interface BulkInvitationUser {
  email: string;
  full_name: string;
  phone?: string;
  role: string;
  username: string;
  temp_password: string;
}

interface BulkInvitationRequest {
  users: BulkInvitationUser[];
  tenant_id: string;
  school_id: string;
  invited_by: string;
}

const handler = async (req: Request): Promise<Response> => {
  try {
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    // Verify authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const { users, tenant_id, school_id, invited_by }: BulkInvitationRequest = await req.json();

    if (!users || !Array.isArray(users) || users.length === 0) {
      return new Response(
        JSON.stringify({ error: "Users array is required and must not be empty" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!tenant_id || !school_id || !invited_by) {
      return new Response(
        JSON.stringify({ error: "tenant_id, school_id, and invited_by are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Verify user has permission to create invitations
    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("tenant_id, school_id")
      .eq("id", user.id)
      .single();

    if (!profile || profile.tenant_id !== tenant_id) {
      return new Response(
        JSON.stringify({ error: "Unauthorized to create invitations for this tenant" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    const results: Array<{
      success: boolean;
      email: string;
      invitation_id?: string;
      error?: string;
      credentials?: { email: string; name: string; username: string; temporaryPassword: string };
    }> = [];

    // Process each user
    for (const userData of users) {
      try {
        // Validate required fields
        if (!userData.email || !userData.full_name || !userData.role || !userData.username || !userData.temp_password) {
          results.push({
            success: false,
            email: userData.email || "unknown",
            error: "Missing required fields",
          });
          continue;
        }

        // Generate invitation token
        const invitationToken = crypto.randomUUID();
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7 days

        // Hash temporary password using bcrypt (consistent with accept-invitation)
        const bcrypt = await import("https://deno.land/x/bcrypt@v0.4.1/mod.ts");
        const salt = await bcrypt.genSalt(10);
        const temp_password_hash = await bcrypt.hash(userData.temp_password, salt);

        // Create invitation
        const { data: invitation, error: inviteError } = await supabaseClient
          .from("user_invitations_v2")
          .insert({
            tenant_id,
            school_id,
            username: userData.username,
            display_name: userData.full_name,
            email: userData.email.toLowerCase().trim(),
            phone: userData.phone || null,
            role: userData.role as unknown,
            temp_password_hash, // Hashed password
            temp_password: userData.temp_password, // Plaintext for display (will be cleared on acceptance)
            invitation_token: invitationToken,
            expires_at: expiresAt,
            invited_by,
            status: "pending",
          })
          .select()
          .single();

        if (inviteError) {
          // Check if it's a duplicate
          if (inviteError.code === "23505") {
            results.push({
              success: false,
              email: userData.email,
              error: `Email already invited: ${userData.email}`,
            });
          } else {
            const errorMessage = inviteError instanceof Error ? inviteError.message : "Unknown error";
            results.push({
              success: false,
              email: userData.email,
              error: errorMessage,
            });
          }
        } else {
          results.push({
            success: true,
            email: userData.email,
            invitation_id: invitation.id,
            credentials: {
              email: userData.email,
              name: userData.full_name,
              username: userData.username,
              temporaryPassword: userData.temp_password,
            },
          });
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        results.push({
          success: false,
          email: userData.email || "unknown",
          error: errorMessage,
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success).length;

    return new Response(
      JSON.stringify({
        success: true,
        total: users.length,
        created: successCount,
        failed: failedCount,
        results,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in create-bulk-invitations:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
};

serve(withCors(handler));
