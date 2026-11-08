import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "npm:@supabase/supabase-js@2.108.1";

import { corsHeaders } from "../_shared/cors.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import { authorizeGroupOnboarding } from "./authz.ts";
import { dispatchPrincipalInvitation } from "./invitation-delivery.ts";
import {
  hashInvitationToken,
  INVITATION_EXPIRY_MS,
  issueInvitationToken,
} from "./invitation-token.ts";
import { provisionGroupOrganization } from "./organization-provisioning.ts";
import {
  deriveSchoolProvisioningId,
  evaluateGroupProvisioning,
  type GroupSchoolResult,
} from "./school-provisioning.ts";

interface GroupOrgRequest {
  action: "create-org" | "add-schools";
  name?: string;
  billing_email?: string;
  billing_phone?: string;
  currency?: string;
  region?: string;
  operation_id?: string;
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
      .select("tenant_id, status")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError || !profile?.tenant_id) {
      throw new Error("Profile not found");
    }
    if (isDisabledProfileStatus(profile.status)) {
      return new Response(JSON.stringify({ error: "Account is not active" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const { data: roleRows, error: roleError } = await serviceClient
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", user.id)
      .eq("tenant_id", profile.tenant_id);
    if (roleError) {
      throw new Error("Unable to authorize group onboarding");
    }
    const context = { userId: user.id, tenantId: profile.tenant_id };

    const body: GroupOrgRequest = await req.json();

    if (body.action === "create-org") {
      if (!authorizeGroupOnboarding(roleRows, null)) {
        return forbidden(req);
      }
      const org = await provisionGroupOrganization(
        serviceClient,
        context,
        body,
      );

      return new Response(
        JSON.stringify({
          success: true,
          organization_id: org.id,
          replayed: org.replayed,
        }),
        {
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    } else if (body.action === "add-schools") {
      if (!body.organization_id || !body.schools?.length) {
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
      if (!authorizeGroupOnboarding(roleRows, parentOrg.id)) {
        return forbidden(req);
      }

      // Create schools and invitations. The stable school UUID plus exact-row
      // recovery make a retry safe after either a duplicate-key response or a
      // committed insert whose response was lost.
      const results: GroupSchoolResult[] = [];
      for (const school of body.schools) {
        const schoolId = await deriveSchoolProvisioningId(
          context.tenantId,
          parentOrg.id,
          {
            name: school.name,
            countryCode: school.country_code,
            region: school.region,
            institutionLevel: school.institution_level,
          },
        );
        // Create school (organization record with type='school')
        // Same as above: country_code/region/institution_level are not real
        // columns on `organizations` — persist them under `settings` JSONB.
        const { data: newSchool, error: schoolError } = await serviceClient
          .from("organizations")
          .insert({
            id: schoolId,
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

        let provisionedSchool = newSchool;
        if (schoolError || !newSchool) {
          const { data: recoveredSchool, error: recoveryError } =
            await serviceClient
              .from("organizations")
              .select("id, tenant_id, parent_organization_id, type")
              .eq("id", schoolId)
              .eq("tenant_id", context.tenantId)
              .eq("parent_organization_id", parentOrg.id)
              .eq("type", "school")
              .maybeSingle();
          if (recoveryError || !recoveredSchool) {
            console.error(
              `Failed to create school ${school.name}:`,
              schoolError,
            );
            results.push({
              school_name: school.name,
              invitation_created: false,
              principal_invited: false,
              error: "School could not be provisioned",
            });
            continue;
          }
          provisionedSchool = recoveredSchool;
        }

        // Persist the token in the same v2 store consumed by the live NestJS
        // preview/acceptance endpoints. The retired `user_invitations` table is
        // intentionally no longer readable by that flow.
        // Only the keyed digest is persisted (NestJS hashes the presented token
        // with the same key before lookup); the raw token is emailed inside the
        // link only.
        let token = issueInvitationToken();
        const tokenDigest = await hashInvitationToken(token);
        const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_MS);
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
            organization_id: provisionedSchool.id,
            invited_by: context.userId,
            invitation_token: tokenDigest,
            username: `${usernameBase}-${tokenDigest.slice(0, 8)}`,
            display_name: "Principal",
            expires_at: expiresAt.toISOString(),
            status: "pending",
          });

        let invitationCreated = !inviteError;
        let invitationAlreadyAccepted = false;
        if (inviteError) {
          // A retry, concurrent request, or lost insert response reaches the
          // unique (tenant,email) constraint. Reuse only the exact target-school
          // invitation; never adopt an unrelated tenant invitation.
          const { data: existingInvitation, error: existingInviteError } =
            await serviceClient
              .from("user_invitations_v2")
              .select(
                "invitation_token, organization_id, status, expires_at",
              )
              .eq("tenant_id", context.tenantId)
              .eq("email", normalizedPrincipalEmail)
              .maybeSingle();
          const linkedSchoolId = existingInvitation?.organization_id;
          // Expiry does not gate re-issue, and neither does the migration's
          // status change: a legacy row expired by 20261108120000 is re-issued
          // with a fresh 72h token, exactly as NestJS resend does.
          const reissuable = existingInvitation?.status === "pending" ||
            existingInvitation?.status === "expired";
          invitationAlreadyAccepted = existingInvitation?.status === "accepted";
          if (
            !existingInviteError &&
            linkedSchoolId === provisionedSchool.id &&
            (reissuable || invitationAlreadyAccepted)
          ) {
            if (invitationAlreadyAccepted) {
              // Nothing is emailed for an accepted invitation.
              invitationCreated = true;
            } else {
              // The stored value is a keyed digest, so the previous token cannot
              // be re-sent. Re-issue (OWNER-INVITE-001): replace the digest, set
              // the row pending again and restart the 72h clock, then email the
              // new token. Only a row for this school that is still pending or
              // expired may be updated.
              token = issueInvitationToken();
              const reissuedDigest = await hashInvitationToken(token);
              const { data: reissued, error: reissueError } =
                await serviceClient
                  .from("user_invitations_v2")
                  .update({
                    invitation_token: reissuedDigest,
                    status: "pending",
                    expires_at: new Date(Date.now() + INVITATION_EXPIRY_MS)
                      .toISOString(),
                  })
                  .eq("tenant_id", context.tenantId)
                  .eq("email", normalizedPrincipalEmail)
                  .eq("organization_id", provisionedSchool.id)
                  .in("status", ["pending", "expired"])
                  // Compare-and-set on the digest read above, as the NestJS
                  // re-issue does: a concurrent retry that already rotated
                  // the token matches no row, so it cannot void the link the
                  // other call emailed.
                  .eq(
                    "invitation_token",
                    String(existingInvitation?.invitation_token),
                  )
                  .select("id");
              invitationCreated = !reissueError && Array.isArray(reissued) &&
                reissued.length === 1;
              if (!invitationCreated) {
                console.error(
                  `Failed to re-issue principal invitation for school ${provisionedSchool.id}`,
                  { code: databaseErrorCode(reissueError) },
                );
              }
            }
          } else {
            // INV-SEC-005: the principal's email address is PII and must never
            // be copied into the retained edge log — neither directly nor
            // through the raw PostgREST error, whose `details` on the
            // (tenant_id, email) unique violation quotes the conflicting key
            // values verbatim. The school id names the failure precisely and
            // identifies no person; the SQLSTATE is enough to tell a duplicate
            // from a genuine write failure.
            console.error(
              `Failed to create principal invitation for school ${provisionedSchool.id}`,
              { code: databaseErrorCode(inviteError) },
            );
          }
        }

        const delivery = invitationAlreadyAccepted
          ? { delivered: true }
          : invitationCreated
          ? await dispatchPrincipalInvitation(serviceClient, serviceKey, {
            tenantId: context.tenantId,
            email: school.principal_email,
            token,
            schoolName: school.name,
            frontendUrl: Deno.env.get("FRONTEND_URL") ||
              "https://app.brightpath.edu",
          })
          : { delivered: false, error: "Invitation was not persisted" };
        if (!delivery.delivered) {
          console.error(
            `Failed to deliver principal invitation for school ${provisionedSchool.id}`,
          );
        }

        results.push({
          school_name: school.name,
          school_id: provisionedSchool.id,
          invitation_created: invitationCreated,
          principal_invited: invitationCreated && delivery.delivered,
          ...(
            invitationCreated && delivery.delivered
              ? {}
              : { error: "Principal invitation was not completed" }
          ),
        });
      }

      const batchOutcome = evaluateGroupProvisioning({
        requestedSchoolCount: body.schools.length,
        results,
      });
      if (batchOutcome.complete) {
        const { error: completionError } = await serviceClient
          .from("profiles")
          .update({ onboarding_complete: true })
          .eq("id", context.userId)
          .eq("tenant_id", context.tenantId);
        if (completionError) {
          throw new Error("Failed to complete group onboarding");
        }
      }

      return new Response(
        JSON.stringify({
          success: batchOutcome.success,
          ...(batchOutcome.success ? {} : {
            error:
              "One or more schools or principal invitations were not completed",
          }),
          schools_created: results,
        }),
        {
          status: batchOutcome.success ? 200 : 502,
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

/**
 * The SQLSTATE / PostgREST code of a resolved supabase-js error, and nothing
 * else. `message`, `details` and `hint` all echo row values back — on a unique
 * violation `details` reads `Key (tenant_id, email)=(…, someone@example.com)
 * already exists` — so an operator gets the classification without the log
 * retaining anyone's address (INV-SEC-005).
 */
function databaseErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "unknown";
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code ? code : "unknown";
}

function forbidden(req: Request): Response {
  return new Response(JSON.stringify({ error: "Forbidden" }), {
    status: 403,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}
