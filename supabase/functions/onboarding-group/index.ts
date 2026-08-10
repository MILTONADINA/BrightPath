import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeGroupOnboarding } from "./authz.ts";
import { dispatchPrincipalInvitation } from "./invitation-delivery.ts";

interface GroupOrgRequest {
  action: "create-org" | "add-schools";
  name?: string;
  billing_email?: string;
  billing_phone?: string;
  currency?: string;
  region?: string;
  organization_id?: string;
  schools?: Array<{
    name: string;
    country_code: string;
    region: string;
    institution_level: string;
    principal_email: string;
  }>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !anonKey || !serviceKey) {
      throw new Error("Onboarding service is not configured");
    }

    // Keep caller authentication and privileged writes on separate clients.
    // The organizations RLS policy invokes helpers whose EXECUTE privilege is
    // revoked from authenticated, so caller-bound PostgREST writes fail 42501.
    // Service role is safe here only after the explicit identity, tenant and
    // durable role checks below.
    const authClient = createClient(
      supabaseUrl,
      anonKey,
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      },
    );
    const serviceClient = createClient(supabaseUrl, serviceKey);

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      throw new Error("Not authenticated");
    }

    const { data: profile, error: profileError } = await serviceClient
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError || !profile?.tenant_id) {
      throw new Error("Profile not found");
    }

    const { data: roleRows, error: roleError } = await serviceClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", profile.tenant_id);
    if (roleError) {
      throw new Error("Unable to authorize group onboarding");
    }
    if (!authorizeGroupOnboarding(roleRows)) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const context = { userId: user.id, tenantId: profile.tenant_id };

    const body: GroupOrgRequest = await req.json();

    if (body.action === "create-org") {
      // Create organization
      // NOTE: `organizations` has no currency/region/billing_*/country_code
      // columns — those live in the `settings` JSONB. Sending them as top-level
      // columns returned PGRST204 (400) on every call.
      const { data: org, error: orgError } = await serviceClient
        .from("organizations")
        .insert({
          tenant_id: context.tenantId,
          name: body.name || "My Organization",
          type: "group",
          settings: {
            country_code: "KE",
            currency: body.currency || "KES",
            region: body.region,
            billing_email: body.billing_email,
            billing_phone: body.billing_phone,
          },
        })
        .select()
        .single();

      if (orgError) {
        throw new Error(`Failed to create organization: ${orgError.message}`);
      }

      return new Response(
        JSON.stringify({
          success: true,
          organization_id: org.id,
        }),
        {
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    } else if (body.action === "add-schools") {
      if (!body.organization_id || !body.schools) {
        throw new Error("Missing organization_id or schools");
      }

      // Validate the supplied parent organization belongs to the caller's
      // tenant and is a group. Without this, a crafted request could point a
      // new school at a FOREIGN tenant's organization (dangling cross-tenant
      // FK). The SELECT is itself RLS-scoped, so a foreign id returns no row
      // and fails closed — the explicit tenant_id/type check makes intent
      // unambiguous and robust if the SELECT policy ever changes.
      const { data: parentOrg, error: parentErr } = await serviceClient
        .from("organizations")
        .select("id, tenant_id, type")
        .eq("id", body.organization_id)
        .eq("tenant_id", context.tenantId)
        .maybeSingle();

      if (
        parentErr ||
        !parentOrg ||
        parentOrg.tenant_id !== context.tenantId ||
        parentOrg.type !== "group"
      ) {
        throw new Error("Invalid organization_id");
      }

      // Create schools and invitations
      const results = [];
      for (const school of body.schools) {
        // Create school (organization record with type='school')
        // Same as above: country_code/region/institution_level are not real
        // columns on `organizations` — persist them under `settings` JSONB.
        const { data: newSchool, error: schoolError } = await serviceClient
          .from("organizations")
          .insert({
            tenant_id: context.tenantId,
            parent_organization_id: parentOrg.id,
            name: school.name,
            type: "school",
            settings: {
              country_code: school.country_code,
              region: school.region,
              institution_level: school.institution_level,
            },
          })
          .select()
          .single();

        if (schoolError) {
          console.error(`Failed to create school ${school.name}:`, schoolError);
          continue;
        }

        // Persist the token in the same v2 store consumed by the live NestJS
        // preview/acceptance endpoints. The retired `user_invitations` table is
        // intentionally no longer readable by that flow.
        const token = crypto.randomUUID() +
          crypto.randomUUID().replace(/-/g, "");
        const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
        const normalizedPrincipalEmail = school.principal_email.trim()
          .toLowerCase();
        const usernameBase = normalizedPrincipalEmail.split("@", 1)[0]
          .replace(/[^a-z0-9._-]+/g, ".")
          .replace(/^[.]+|[.]+$/g, "")
          .slice(0, 86) || "principal";
        const { error: inviteError } = await serviceClient
          .from("user_invitations_v2")
          .insert({
            email: normalizedPrincipalEmail,
            role: "principal",
            tenant_id: context.tenantId,
            school_id: newSchool.id,
            organization_id: newSchool.id,
            invited_by: context.userId,
            invitation_token: token,
            username: `${usernameBase}-${token.slice(0, 8)}`,
            display_name: "Principal",
            expires_at: expiresAt.toISOString(),
            status: "pending",
          });

        const invitationCreated = !inviteError;
        if (inviteError) {
          console.error(
            `Failed to create invitation for ${school.principal_email}:`,
            inviteError,
          );
        }

        const delivery = invitationCreated
          ? await dispatchPrincipalInvitation(serviceClient, serviceKey, {
            email: school.principal_email,
            token,
            schoolName: school.name,
            frontendUrl: Deno.env.get("FRONTEND_URL") ||
              "https://app.brightpath.edu",
          })
          : { delivered: false, error: "Invitation was not persisted" };
        if (!delivery.delivered) {
          console.error(
            `Failed to deliver principal invitation for school ${newSchool.id}`,
          );
        }

        results.push({
          school_id: newSchool.id,
          invitation_created: invitationCreated,
          principal_invited: invitationCreated && delivery.delivered,
        });
      }

      // Mark onboarding complete
      const { error: completionError } = await serviceClient
        .from("profiles")
        .update({ onboarding_complete: true })
        .eq("id", context.userId)
        .eq("tenant_id", context.tenantId);
      if (completionError) {
        throw new Error("Failed to complete group onboarding");
      }

      const allInvitationsDelivered = results.every((result) =>
        result.principal_invited
      );
      return new Response(
        JSON.stringify({
          success: allInvitationsDelivered,
          ...(allInvitationsDelivered ? {} : {
            error: "One or more principal invitations were not delivered",
          }),
          schools_created: results,
        }),
        {
          status: allInvitationsDelivered ? 200 : 502,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    } else {
      throw new Error("Invalid action");
    }
  } catch (error) {
    console.error("Error in onboarding-group:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: 400,
      },
    );
  }
});
