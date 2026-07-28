// Edge Function: Create Bulk Invitations
//
// RESILIENCE (R19-05 fix)
// -----------------------
// The previous loop swallowed every send-invitation-email failure with
// `.catch(() => {})` and then ran `results.emails_sent++` UNCONDITIONALLY on the
// next line, so a failed send (provider outage, function 500, or supabase-js
// `invoke` resolving with a non-null `error` — which it does NOT throw on) was
// counted as a delivered invitation. The admin saw `{ emails_sent: N }` and
// believed all N invitees got their accept-invitation link when some never did.
//
// Now the invocation result is INSPECTED: emails_sent only increments on a real
// provider success (no `error` and a truthy `data.success`), and every failure
// is collected and surfaced per-item as { email, ok:false, error }. Mirrors the
// sibling safe patterns: process-fee-reminders increments only on real delivery,
// create-invitation records `notification_sent: sendResult.success`.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canAnyRoleInvite } from "../_shared/invitation-authz.ts";

interface InvitationRequest {
  email: string;
  role: string;
  metadata?: Record<string, unknown>;
}

interface InvitationOutcome {
  email: string;
  ok: boolean;
  error?: string;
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

    // Resolve the tenant from the inviter's profile. Select ONLY tenant_id — the
    // `profiles` table has NO `role` column (the canonical role source is
    // `user_roles`); selecting it errors 42703 and made `profile` null, so the
    // function used to return 400 'No tenant context' for EVERY request. Inspect
    // the PostgREST error so a genuine query failure is a 500, not a misleading
    // 'No tenant context'.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return new Response(JSON.stringify({ error: "Failed to resolve tenant" }), {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Resolve the inviter's role(s) from the canonical `user_roles` table scoped
    // to (user, tenant) — mirrors get-attendance-report. A caller may hold
    // several roles; canAnyRoleInvite allows the invite if ANY held role passes
    // the hierarchy gate. Fails closed when this query errored.
    const { data: callerRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", profile.tenant_id);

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

    const results = {
      created: 0,
      failed: 0,
      skipped: 0,
      emails_sent: 0,
      emails_failed: 0,
    };
    const emailOutcomes: InvitationOutcome[] = [];
    const frontendUrl = Deno.env.get("FRONTEND_URL") || "http://localhost:5173";

    for (const inv of invitations) {
      try {
        // Gate the invitable role against the inviter's role hierarchy (R6-10).
        // Fails closed: an inviter cannot grant a role with authority higher
        // than their own, and only management-tier-or-above accounts may invite.
        const inviteGate = canAnyRoleInvite(callerRoles, inv.role, !!rolesError);
        if (!inviteGate.ok) {
          results.failed++;
          continue;
        }

        // Enforce the create-path invariant `one pending invitation per
        // (email, tenant)` — the same guard the single-invite function
        // create-invitation/index.ts applies. Without it a re-submitted bulk
        // batch (double-click, retry, overlapping admin actions) would create
        // duplicate pending rows and fire duplicate billable email sends.
        // `.maybeSingle()` (not `.single()`) returns null without erroring when
        // zero rows match.
        const { data: existing } = await supabase
          .from("user_invitations")
          .select("id")
          .eq("email", inv.email.toLowerCase())
          .eq("tenant_id", profile.tenant_id)
          .eq("status", "pending")
          .maybeSingle();

        if (existing) {
          results.skipped++;
          emailOutcomes.push({
            email: inv.email,
            ok: false,
            error: "already invited",
          });
          continue;
        }

        const token =
          crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");

        // R19-05: supabase-js `.insert()` resolves (does not throw) with a
        // non-null `error` on a DB failure (NOT-NULL/CHECK/enum on role|status,
        // FK on tenant_id/invited_by, transient). Check it BEFORE counting the
        // invite as created or emailing a token that was never persisted —
        // otherwise a failed insert is miscounted and the recipient gets a
        // billable email whose token accept-invitation cannot find.
        const { error: insErr } = await supabase.from("user_invitations").insert({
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

        if (insErr) {
          results.failed++;
          emailOutcomes.push({
            email: inv.email,
            ok: false,
            error: insErr.message ?? "invitation insert failed",
          });
          continue;
        }

        results.created++;

        if (sendEmails) {
          // Count emails_sent ONLY on a real provider success. supabase-js
          // `invoke` resolves (does not throw) with a non-null `error` when the
          // invoked function returns a non-2xx status, and send-invitation-email
          // returns { success: true } on a real send — so a delivered email is
          // `error == null && data?.success === true`. Anything else is a
          // genuine failure that we record instead of silently counting as sent.
          let sendError: string | undefined;
          try {
            const { data, error } = await supabase.functions.invoke(
              "send-invitation-email",
              {
                // send-invitation-email intentionally rejects ordinary user
                // JWTs because its recipient and URL are body-supplied. Override
                // this client's caller JWT only for the internal dispatch;
                // otherwise every legitimate bulk invitation records a false
                // delivery failure after the service-only boundary is enforced.
                headers: {
                  Authorization: `Bearer ${supabaseServiceKey}`,
                },
                body: {
                  email: inv.email,
                  invitation_url: `${frontendUrl}/accept-invitation?token=${token}`,
                  role: inv.role,
                },
              }
            );
            if (error) {
              sendError = error.message ?? "send failed";
            } else if (!(data as { success?: boolean } | null)?.success) {
              sendError =
                (data as { error?: string } | null)?.error ?? "send failed";
            }
          } catch (sendEx) {
            sendError = sendEx instanceof Error ? sendEx.message : "send failed";
          }

          if (sendError) {
            results.emails_failed++;
            emailOutcomes.push({ email: inv.email, ok: false, error: sendError });
          } else {
            results.emails_sent++;
            emailOutcomes.push({ email: inv.email, ok: true });
          }
        }
      } catch (e) {
        results.failed++;
        emailOutcomes.push({
          email: inv.email,
          ok: false,
          error: e instanceof Error ? e.message : "invitation failed",
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, results, emails: emailOutcomes }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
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
