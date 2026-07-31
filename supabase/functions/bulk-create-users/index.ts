// Edge Function: Bulk Create Users
// Securely creates user accounts with proper authentication via service role
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canInviteRole, getRoleLevel } from "../_shared/invitation-roles.ts";
import {
  batchTooLargeMessage,
  MAX_BULK_ACCOUNTS,
} from "../_shared/batch-limits.ts";
import { rollbackProvisionedUser } from "../_shared/provisioning-rollback.ts";

interface UserRecord {
  email: string;
  username: string;
  full_name: string;
  role: "student" | "teacher" | "parent" | "staff";
  phone?: string;
  admission_number?: string;
  date_of_birth?: string;
  gender?: string;
  metadata?: Record<string, unknown>;
}

interface BulkCreateRequest {
  users: UserRecord[];
  send_invitation_email?: boolean;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Create Supabase client with service role for user creation
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the requesting user has permission
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(
      token,
    );

    if (userError || !userData.user) {
      return new Response(
        JSON.stringify({ error: "Invalid authentication" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get the caller's profile for tenant/school scoping. The profiles table has
    // NO `role` column — the canonical role source is the user_roles table (see
    // get-integration-credentials / sync-bank-account). We resolve tenant first
    // from the profile, then the caller's role(s) from user_roles below.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id, school_id, organization_id")
      .eq("id", userData.user.id)
      .single();

    if (profileError || !profile || !profile.tenant_id) {
      return new Response(
        JSON.stringify({ error: "User profile not found" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Resolve the caller's role(s) from the canonical user_roles table, scoped to
    // their tenant. This function runs under the service-role key (RLS bypassed),
    // so this in-code check is the only authZ backstop. Without it any tenant
    // member (student/parent) could mass-create users and grant arbitrary roles
    // — a same-tenant vertical privilege escalation (R7-11). Fail closed when the
    // caller holds no recognised role in this tenant.
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("tenant_id", profile.tenant_id);

    if (!callerRoles || callerRoles.length === 0) {
      return new Response(
        JSON.stringify({ error: "Insufficient privilege to create users" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Pick the caller's highest-authority role (lowest hierarchy level) so the
    // strongest privilege they hold governs what they may grant.
    const callerRole = callerRoles.reduce<string | null>((best, current) => {
      const role = typeof current.role === "string" ? current.role : null;
      if (!role) return best;
      if (best === null) return role;
      return getRoleLevel(role) < getRoleLevel(best) ? role : best;
    }, null);

    // Gate the caller's authority before any privileged work. Only
    // management-tier-or-above accounts may bulk-create users at all; end users
    // (parent/student) and weaker support staff are denied outright. We probe
    // the lowest-authority creatable role (student) against the caller — if they
    // cannot even grant that, they cannot use this endpoint.
    const baselineGate = canInviteRole(callerRole, "student");
    if (!baselineGate.ok) {
      return new Response(
        JSON.stringify({ error: "Insufficient privilege to create users" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Parse request body
    const body: BulkCreateRequest = await req.json();
    const { users, send_invitation_email = false } = body;

    // The loop below is SEQUENTIAL and each iteration is an Auth Admin
    // createUser round-trip plus (optionally) an invitation email. With no
    // upper bound a large array does not fail cleanly: it exceeds the edge
    // function's wall clock PART WAY THROUGH, leaving some accounts created,
    // some not, and no report of where it stopped. The sibling
    // bulk-import-execute got this cap in R48; this function has the same
    // unbounded loop and was missed.
    if (Array.isArray(users) && users.length > MAX_BULK_ACCOUNTS) {
      return new Response(
        JSON.stringify({
          error: batchTooLargeMessage(MAX_BULK_ACCOUNTS, "account"),
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!users || !Array.isArray(users) || users.length === 0) {
      return new Response(
        JSON.stringify({ error: "No users provided" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const results = {
      success: [] as string[],
      errors: [] as { email: string; error: string }[],
      // Account WAS created but its invitation email could not be delivered —
      // surfaced separately so the `created` count stays accurate while admins
      // still learn the invite never sent (and can re-invite). See the
      // send-invitation block below for why these are not silently swallowed.
      email_warnings: [] as { email: string; error: string }[],
    };

    const frontendUrl = Deno.env.get("FRONTEND_URL") || "http://localhost:5173";

    // Process each user
    for (const userRecord of users) {
      try {
        // Validate required fields
        if (
          !userRecord.email || !userRecord.username || !userRecord.full_name ||
          !userRecord.role
        ) {
          results.errors.push({
            email: userRecord.email || "unknown",
            error: "Missing required fields: email, username, full_name, role",
          });
          continue;
        }

        // Per-user role gate (R7-11): the caller may only mint a role whose
        // authority is <= their own. This blocks a same-tenant vertical
        // escalation where an admin tries to create an owner, or an unknown
        // target role slips through. Fails closed per canInviteRole.
        const roleGate = canInviteRole(callerRole, userRecord.role);
        if (!roleGate.ok) {
          results.errors.push({
            email: userRecord.email,
            error: roleGate.reason || "Not permitted to assign this role",
          });
          continue;
        }

        // Generate a temporary password (user will be prompted to change on first login)
        const tempPassword = generateSecurePassword();

        // Create auth user
        const { data: authData, error: authError } = await supabase.auth.admin
          .createUser({
            email: userRecord.email,
            password: tempPassword,
            email_confirm: !send_invitation_email, // Auto-confirm if not sending email
            user_metadata: {
              full_name: userRecord.full_name,
              username: userRecord.username,
              role: userRecord.role,
            },
          });

        if (authError) {
          console.error(
            `Auth user creation failed for ${userRecord.email}:`,
            authError.message,
          );
          results.errors.push({
            email: userRecord.email,
            error: "Failed to create user record",
          });
          continue;
        }

        if (!authData.user) {
          results.errors.push({
            email: userRecord.email,
            error: "User creation failed - no user returned",
          });
          continue;
        }

        // Create profile
        const { error: profileInsertError } = await supabase
          .from("profiles")
          .insert({
            id: authData.user.id,
            email: userRecord.email,
            // NOTE: profiles has NO `username` column (verified against
            // schema.prisma model profiles). The username lives in the auth
            // user_metadata (set above) — the canonical store. Inserting it
            // here made EVERY account creation fail with an unknown-column
            // error, triggering the rollback path. Mirror the accept-invitation
            // sibling, which writes only real profiles columns.
            full_name: userRecord.full_name,
            phone: userRecord.phone || null,
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
            organization_id: profile.organization_id ?? profile.school_id,
          });

        if (profileInsertError) {
          // The profile insert itself did not commit, so only Auth exists.
          // Confirm the compensation: supabase-js resolves delete failures as
          // `{ error }`, which the previous bare await silently ignored.
          console.error(
            `Profile creation failed for ${userRecord.email}:`,
            profileInsertError.message,
          );
          await rollbackProvisionedUser(supabase, {
            userId: authData.user.id,
            tenantId: profile.tenant_id,
          });
          results.errors.push({
            email: userRecord.email,
            error: "Failed to create user record",
          });
          continue;
        }

        // Assign role
        const { error: roleError } = await supabase
          .from("user_roles")
          .insert({
            user_id: authData.user.id,
            role: userRecord.role,
            tenant_id: profile.tenant_id,
          });

        if (roleError) {
          console.error(
            `Role assignment failed for ${userRecord.email}:`,
            roleError.message,
          );
          await rollbackProvisionedUser(supabase, {
            userId: authData.user.id,
            tenantId: profile.tenant_id,
            profile: true,
          });
          results.errors.push({
            email: userRecord.email,
            error: "Failed to create user record",
          });
          continue;
        }

        // Create role-specific record. Only `students` is a real table here.
        // staff/teacher provisioning is the dedicated HR onboarding path
        // (bulk-import-execute / staff-onboarding) — it requires NOT NULL
        // columns (staff_number, employee_type, designation, hire_date, phone,
        // …) this endpoint does not collect, so we do NOT insert a staff row
        // here. (There is no `teachers` table in the schema at all.)
        if (userRecord.role === "student" && userRecord.admission_number) {
          // `students` carries NOT NULL organization_id/first_name/last_name/
          // date_of_birth/gender/enrollment_date (and NO school_id column).
          // organization_id is the canonical FK; school_id is the transition
          // fallback (same organizations.id). Fail the record with a clear
          // message instead of coercing to null and hitting an opaque DB
          // constraint violation.
          const organizationId = profile.organization_id ?? profile.school_id;
          const { firstName, lastName } = splitFullName(userRecord.full_name);
          const dateOfBirth = (userRecord.date_of_birth || "").trim();
          const gender = (userRecord.gender || "").trim();

          let validationError: string | null = null;
          if (!organizationId) {
            validationError = "No organization for tenant";
          } else if (!firstName || !lastName) {
            validationError =
              "Student full_name must include first and last name";
          } else if (!dateOfBirth) {
            validationError = "Student date_of_birth is required";
          } else if (!gender) {
            validationError = "Student gender is required";
          }

          if (validationError) {
            await rollbackProvisionedUser(supabase, {
              userId: authData.user.id,
              tenantId: profile.tenant_id,
              role: true,
              profile: true,
            });
            results.errors.push({
              email: userRecord.email,
              error: validationError,
            });
            continue;
          }

          const { error: studentError } = await supabase
            .from("students")
            .insert({
              profile_id: authData.user.id,
              admission_number: userRecord.admission_number,
              first_name: firstName,
              last_name: lastName,
              date_of_birth: dateOfBirth,
              gender,
              enrollment_date: new Date().toISOString().slice(0, 10),
              current_status: "active",
              tenant_id: profile.tenant_id,
              organization_id: organizationId,
            });

          if (studentError) {
            console.error(
              `Student record creation failed for ${userRecord.email}:`,
              studentError.message,
            );
            await rollbackProvisionedUser(supabase, {
              userId: authData.user.id,
              tenantId: profile.tenant_id,
              role: true,
              profile: true,
            });
            results.errors.push({
              email: userRecord.email,
              error: "Failed to create user record",
            });
            continue;
          }
        }

        // Send invitation email if requested. The account is created
        // UNCONFIRMED (email_confirm:false above), so the invitation LINK — not
        // the temp password — is the credential-delivery path. We mirror the
        // canonical callers (create-bulk-invitations / handle-principal-transfer):
        // mint + persist a pending invitation token, then call
        // send-invitation-email with its REQUIRED contract shape
        // { email, invitation_url, role }.
        //
        // The pre-fix body { full_name, temporary_password } violated that
        // contract — send-invitation-email rejects a missing invitation_url with
        // 400 ("Missing required fields") and ignores full_name/temporary_password
        // entirely — so the invoke ALWAYS failed, the failure was swallowed, and
        // the invitee got NO email while the temp password was lost: a silently
        // stranded, login-impossible account counted as success.
        if (send_invitation_email) {
          const token = crypto.randomUUID() +
            crypto.randomUUID().replace(/-/g, "");

          const { error: inviteInsertError } = await supabase
            .from("user_invitations")
            .insert({
              tenant_id: profile.tenant_id,
              email: userRecord.email.toLowerCase(),
              role: userRecord.role,
              token,
              invited_by: userData.user.id,
              status: "pending",
              expires_at: new Date(
                Date.now() + 7 * 24 * 60 * 60 * 1000,
              ).toISOString(),
            });

          let inviteError: string | undefined = inviteInsertError?.message;

          if (!inviteError) {
            // supabase-js `invoke` RESOLVES (does not throw) with a non-null
            // `error` on a non-2xx response, and send-invitation-email returns
            // { success: true } on a real send — so a delivered email is
            // `error == null && data?.success === true`. Anything else is a
            // genuine delivery failure.
            const { data, error } = await supabase.functions.invoke(
              "send-invitation-email",
              {
                body: {
                  email: userRecord.email,
                  invitation_url:
                    `${frontendUrl}/accept-invitation?token=${token}`,
                  role: userRecord.role,
                },
              },
            );
            if (error) {
              inviteError = error.message ?? "send failed";
            } else if (!(data as { success?: boolean } | null)?.success) {
              inviteError = (data as { error?: string } | null)?.error ??
                "send failed";
            }
          }

          if (inviteError) {
            // Do NOT swallow: the account exists but is unconfirmed with no
            // delivered credential link. Surface it so an admin can re-invite.
            console.error(
              `Invitation email failed for ${userRecord.email}:`,
              inviteError,
            );
            results.email_warnings.push({
              email: userRecord.email,
              error: "User created but invitation email failed to send",
            });
          }
        }

        results.success.push(userRecord.email);
      } catch (error: unknown) {
        console.error(`Failed to create user ${userRecord.email}:`, error);
        results.errors.push({
          email: userRecord.email || "unknown",
          error: "User creation failed",
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        results: {
          created: results.success.length,
          failed: results.errors.length,
          email_warnings: results.email_warnings.length,
          details: {
            success: results.success,
            errors: results.errors,
            email_warnings: results.email_warnings,
          },
        },
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error: unknown) {
    console.error("Bulk user creation error:", error);
    return new Response(
      JSON.stringify({
        error: "Bulk user creation failed",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});

// Split a full_name into first/last for the students table's NOT NULL
// first_name/last_name columns: first token is first_name, the remainder is
// last_name. A single-token name yields an empty last_name (caller rejects it).
function splitFullName(
  fullName: string,
): { firstName: string; lastName: string } {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

// Helper function to generate secure random password
function generateSecurePassword(): string {
  const length = 16;
  const charset =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  let password = "";
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    password += charset[array[i] % charset.length];
  }
  return password;
}
