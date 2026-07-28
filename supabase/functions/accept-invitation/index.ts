// Edge Function: Accept User Invitation
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { callerOwnsExistingAccount } from "./ownership.ts";
import { findUserByEmail } from "./find-user-by-email.ts";
import { deleteCreatedAuthUser } from "./rollback-auth-user.ts";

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

  // Tracks a brand-new auth user we created in THIS request so we can delete it
  // if a later provisioning write fails — otherwise we leave an orphaned,
  // loginable account with no profile/role/tenant. Hoisted above the try so the
  // outer catch can also roll it back.
  let createdNewUserId: string | null = null;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Roll back a just-created orphan auth user and confirm Auth accepted the
    // deletion. Keep the id set until success so the outer catch retries once
    // with a fresh admin client if this first compensation fails.
    const rollbackOrphanUser = async () => {
      if (!createdNewUserId) return;
      await deleteCreatedAuthUser(supabase, createdNewUserId);
      createdNewUserId = null;
    };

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
      .from("user_invitations")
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
        .from("user_invitations")
        .update({ status: "expired" })
        .eq("id", invitation.id);

      return new Response(JSON.stringify({ error: "Invitation has expired" }), {
        status: 410,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Check if user already exists. supabase-js v2 has NO admin.getUserByEmail
    // — resolve the email via the supported admin.listUsers() pagination.
    const existingAccount = await findUserByEmail(
      (params) => supabase.auth.admin.listUsers(params),
      invitation.email
    );

    let userId: string;

    if (existingAccount) {
      // R8-22: An account already exists for this invited email. Re-homing it
      // into the inviter's tenant (overwriting tenant_id/role below) is a
      // privileged mutation — so we MUST prove the caller IS that account,
      // exactly as the hardened backend path does
      // (onboarding-invitation-acceptance.service.ts: email-match against the
      // authenticated caller). Merely holding the invitation token (which the
      // inviting admin also possesses) is NOT sufficient. Require a verified
      // JWT whose email matches the invitation, OR a fresh password to prove
      // ownership of the existing account.
      const supabaseAnonKey =
        Deno.env.get("SUPABASE_ANON_KEY") ??
        Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;

      const authHeader = req.headers.get("Authorization");
      let caller: { id?: string | null; email?: string | null } | null = null;
      if (authHeader) {
        const authClient = createClient(supabaseUrl, supabaseAnonKey, {
          global: { headers: { Authorization: authHeader } },
        });
        const {
          data: { user: jwtUser },
        } = await authClient.auth.getUser();
        if (jwtUser) {
          caller = { id: jwtUser.id, email: jwtUser.email };
        }
      }

      // Fallback proof-of-ownership: the caller can re-state the existing
      // account's password. We verify it by signing in against the anon
      // client; a wrong password leaves the branch unproven.
      let passwordVerifiedAsUserId: string | null = null;
      if (
        !callerOwnsExistingAccount({
          invitationEmail: invitation.email,
          existingUserId: existingAccount.id,
          caller,
        }) &&
        password
      ) {
        const pwClient = createClient(supabaseUrl, supabaseAnonKey);
        const { data: signIn } = await pwClient.auth.signInWithPassword({
          email: invitation.email,
          password,
        });
        passwordVerifiedAsUserId = signIn?.user?.id ?? null;
      }

      const authenticatedAsInvitee = callerOwnsExistingAccount({
        invitationEmail: invitation.email,
        existingUserId: existingAccount.id,
        caller,
        passwordVerifiedAsUserId,
      });

      if (!authenticatedAsInvitee) {
        // Do NOT silently re-home an existing account. The invitee must accept
        // while signed in as themselves (or prove the password).
        return new Response(
          JSON.stringify({
            error:
              "This email already has an account. Sign in as that user to accept the invitation.",
          }),
          {
            status: 409,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          }
        );
      }

      // Proven: the caller owns this account.
      userId = existingAccount.id;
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
      createdNewUserId = newUser.user.id;
    }

    // Create or update profile using the REAL profiles columns. The profiles
    // table has NO first_name/last_name/role/is_active — it has full_name and
    // status, and roles live in the canonical user_roles table. Fail closed if
    // the write fails so we never mark the invitation accepted without a profile.
    const fullName =
      [
        first_name || invitation.metadata?.first_name,
        last_name || invitation.metadata?.last_name,
      ]
        .filter(Boolean)
        .join(" ")
        .trim() || invitation.email;

    const { error: profileError } = await supabase.from("profiles").upsert({
      id: userId,
      tenant_id: invitation.tenant_id,
      email: invitation.email,
      full_name: fullName,
      status: "active",
    });

    if (profileError) {
      await rollbackOrphanUser();
      return new Response(
        JSON.stringify({ error: "Failed to provision profile" }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Create user role (canonical source of truth for roles).
    const { error: roleError } = await supabase.from("user_roles").upsert({
      user_id: userId,
      tenant_id: invitation.tenant_id,
      role: invitation.role,
    });

    if (roleError) {
      await rollbackOrphanUser();
      return new Response(
        JSON.stringify({ error: "Failed to assign role" }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Mark invitation as accepted — only after the profile + role writes succeeded.
    const { error: acceptError } = await supabase
      .from("user_invitations")
      .update({
        status: "accepted",
        accepted_at: new Date().toISOString(),
        accepted_by: userId,
      })
      .eq("id", invitation.id);

    if (acceptError) {
      await rollbackOrphanUser();
      return new Response(
        JSON.stringify({ error: "Failed to finalize invitation" }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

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
    // An unexpected throw after we created the auth user would otherwise leave an
    // orphaned loginable account — roll it back with a fresh admin client since
    // the try-scoped one is out of scope here.
    if (createdNewUserId) {
      try {
        const cleanupClient = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        );
        await deleteCreatedAuthUser(cleanupClient, createdNewUserId);
      } catch (cleanupError) {
        // The response must preserve the original provisioning failure, but the
        // failed compensation is loud rather than falsely treated as complete.
        console.error("Accept invitation auth rollback failed:", cleanupError);
      }
    }
    return new Response(
      JSON.stringify({
        error: "Failed to accept invitation",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
