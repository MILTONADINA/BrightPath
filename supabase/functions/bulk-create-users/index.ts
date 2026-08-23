// Edge Function: Bulk Create Users
// Securely creates user accounts with proper authentication via service role
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { deliverAccountSetupOrRollback } from "../_shared/account-setup-delivery.ts";
import {
  batchTooLargeMessage,
  MAX_BULK_ACCOUNTS,
} from "../_shared/batch-limits.ts";
import { batchRecordRef, redactPii } from "../_shared/log-redaction.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import { type ProvisionedUserResources } from "../_shared/provisioning-rollback.ts";
import { canProvisionRoleInOrganization } from "../_shared/scoped-provisioning-authz.ts";
import { calendarDayInTimeZone } from "../_shared/tenant-calendar.ts";
// F1142: every compensation goes through this wrapper, never
// rollbackProvisionedUser directly. The shared helper deletes the Auth identity
// first, and `students.profile_id -> profiles.id ON DELETE NO ACTION` makes
// Postgres reject that cascade while an admitted-student row exists, so the
// student row must come out before the auth gate.
import { rollbackProvisionedUserWithStudent } from "./student-rollback.ts";
import { validateBulkUserBatch } from "./user-validation.ts";

interface BulkCreateRequest {
  users: unknown[];
  // Retained for wire compatibility only. Account-setup delivery is mandatory;
  // false can no longer create an account with no usable credential path.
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

    // Get the caller's profile for tenant/organization scoping. The profiles
    // table has NO `role` column — the canonical role source is the user_roles
    // table (see get-integration-credentials / sync-bank-account). We resolve
    // tenant first from the profile, then the caller's role(s) from user_roles
    // below.
    //
    // INV-CONTRACT-008: it has no `school_id` column either. The applied DDL
    // drops it (`backend/prisma/applied-ddl.sql`: ALTER TABLE public.profiles
    // DROP COLUMN IF EXISTS school_id), so asking for it errored the whole
    // PostgREST query with 42703 and this function answered 503 "Unable to
    // verify user profile" for EVERY import. organization_id is the canonical
    // FK and carries the same organizations.id the transition column held.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id, organization_id, status")
      .eq("id", userData.user.id)
      .maybeSingle();

    // A failed SELECT is not "profile missing": supabase-js resolves database
    // failures through { error }. Surface the outage and never authorize from
    // null data returned by a failed query.
    if (profileError) {
      return new Response(
        JSON.stringify({ error: "Unable to verify user profile" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!profile || !profile.tenant_id) {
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

    // Direct Edge Function calls bypass the NestJS SupabaseStrategy. Merely
    // validating an unexpired Supabase JWT therefore did not enforce the
    // public profile status, and suspended/archived admins retained this
    // service-role account-creation path.
    if (isDisabledProfileStatus(profile.status)) {
      return new Response(
        JSON.stringify({ error: "Account is not active" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("timezone")
      .eq("id", profile.tenant_id)
      .maybeSingle();
    if (tenantError || !tenant) {
      return new Response(
        JSON.stringify({ error: "Unable to resolve tenant calendar" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const tenantCalendarDay = calendarDayInTimeZone(
      new Date(),
      tenant.timezone || "UTC",
    );

    const targetOrganizationId = profile.organization_id ?? null;

    // Resolve the caller's role(s) from the canonical user_roles table, scoped to
    // their tenant. This function runs under the service-role key (RLS bypassed),
    // so this in-code check is the only authZ backstop. Without it any tenant
    // member (student/parent) could mass-create users and grant arbitrary roles
    // — a same-tenant vertical privilege escalation (R7-11). Fail closed when the
    // caller holds no recognised role in this tenant.
    const { data: callerRoles, error: callerRolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", userData.user.id)
      .eq("tenant_id", profile.tenant_id);

    if (callerRolesError) {
      return new Response(
        JSON.stringify({ error: "Unable to verify user permissions" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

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

    // Do NOT collapse the caller's roles to one. The gate is a CAPABILITY set,
    // not a monotone function of hierarchy level, so picking the numerically
    // strongest role can hide the role that actually carries the capability:
    // a tenant admin who also holds games_master/senior_master/discipline_master
    // (routine in a school) would be judged as the sports role and denied, and a
    // tie at the same level made the outcome depend on PostgREST row order.
    // The organization-aware gate evaluates EVERY held role and lets a row win
    // only when that same row carries both capability and target scope.

    // Gate the caller's authority before any privileged work. Only
    // management-tier-or-above accounts may bulk-create users at all; end users
    // (parent/student) and weaker support staff are denied outright. We probe
    // the lowest-authority creatable role (student) against the caller — if they
    // cannot even grant that, they cannot use this endpoint.
    const baselineGate = canProvisionRoleInOrganization(
      callerRoles,
      "student",
      targetOrganizationId,
    );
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
    const { users } = body;

    // The loop below is SEQUENTIAL and each iteration is an Auth Admin
    // createUser round-trip plus mandatory account-setup delivery. With no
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

    // Normalize the complete runtime payload before the first Auth or database
    // write. TypeScript interfaces do not validate JSON; a numeric spreadsheet
    // date previously reached `.trim()` only after Auth/profile/role committed.
    const validatedUsers = validateBulkUserBatch(users);
    const results = {
      success: [] as string[],
      errors: [...validatedUsers.errors],
      // Kept for response compatibility. Secure setup failures are now rolled
      // back and counted in `errors`, so this collection remains empty.
      email_warnings: [] as { email: string; error: string }[],
    };

    const frontendUrl = Deno.env.get("FRONTEND_URL") ?? "";

    // Process each user
    //
    // INV-SEC-005: the per-record log lines below MUST NOT name the account.
    // Supabase edge logs are retained and queryable in the dashboard, so
    // `console.error(`… failed for ${userRecord.email}`)` published every
    // failing importee's address to everyone with dashboard access — while the
    // RESPONSE in the same branch was already generic. `batchRecordRef` gives
    // ops the row that failed; `redactPii` strips the address a provider or
    // Postgres error can embed (`Key (email)=(…) already exists`).
    for (const [recordIndex, userRecord] of validatedUsers.valid.entries()) {
      const recordRef = batchRecordRef(recordIndex);
      let provisioned: ProvisionedUserResources | null = null;
      try {
        // Per-user role gate (R7-11): the caller may only mint a role whose
        // authority is <= their own. This blocks a same-tenant vertical
        // escalation where an admin tries to create an owner, or an unknown
        // target role slips through. Fails closed per canInviteRole.
        const roleGate = canProvisionRoleInOrganization(
          callerRoles,
          userRecord.role,
          targetOrganizationId,
        );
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
            email_confirm: false,
            user_metadata: {
              full_name: userRecord.full_name,
              username: userRecord.username,
              role: userRecord.role,
            },
          });

        if (authError) {
          console.error(
            `Auth user creation failed for ${recordRef}:`,
            redactPii(authError.message),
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
        provisioned = {
          userId: authData.user.id,
          tenantId: profile.tenant_id,
        };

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
            // INV-CONTRACT-008: NO `school_id` either — the applied DDL dropped
            // that column, so writing it failed every insert with 42703/PGRST204
            // and sent each just-created auth user straight down the rollback
            // path. organization_id is the canonical FK.
            organization_id: targetOrganizationId,
          });

        if (profileInsertError) {
          // The profile insert itself did not commit, so only Auth exists.
          // Confirm the compensation: supabase-js resolves delete failures as
          // `{ error }`, which the previous bare await silently ignored.
          console.error(
            `Profile creation failed for ${recordRef}:`,
            redactPii(profileInsertError.message),
          );
          await rollbackProvisionedUserWithStudent(supabase, {
            userId: authData.user.id,
            tenantId: profile.tenant_id,
          });
          results.errors.push({
            email: userRecord.email,
            error: "Failed to create user record",
          });
          continue;
        }
        provisioned.profile = true;

        // Assign role
        const { error: roleError } = await supabase
          .from("user_roles")
          .insert({
            user_id: authData.user.id,
            role: userRecord.role,
            tenant_id: profile.tenant_id,
            // A nullable user_roles.organization_id is tenant-wide authority.
            // Omitting this field promoted every school-scoped account created
            // here into a tenant-wide role across sibling schools.
            organization_id: targetOrganizationId,
          });

        if (roleError) {
          console.error(
            `Role assignment failed for ${recordRef}:`,
            redactPii(roleError.message),
          );
          await rollbackProvisionedUserWithStudent(supabase, {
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
        provisioned.role = true;

        // Create role-specific record. Only `students` is a real table here.
        // staff/teacher provisioning is the dedicated HR onboarding path
        // (bulk-import-execute / staff-onboarding) — it requires NOT NULL
        // columns (staff_number, employee_type, designation, hire_date, phone,
        // …) this endpoint does not collect, so we do NOT insert a staff row
        // here. (There is no `teachers` table in the schema at all.)
        let studentCreated = false;
        if (userRecord.role === "student" && userRecord.admission_number) {
          // `students` carries NOT NULL organization_id/first_name/last_name/
          // date_of_birth/gender/enrollment_date (and NO school_id column).
          // organization_id is the canonical FK; school_id is the transition
          // fallback (same organizations.id). Fail the record with a clear
          // message instead of coercing to null and hitting an opaque DB
          // constraint violation.
          const organizationId = targetOrganizationId;
          const { firstName, lastName } = splitFullName(userRecord.full_name);
          const dateOfBirth = userRecord.date_of_birth ?? "";
          const gender = userRecord.gender ?? "";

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
            await rollbackProvisionedUserWithStudent(supabase, {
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
              // enrollment_date is @db.Date: it is the tenant's calendar day,
              // not UTC's date at the instant this edge isolate runs.
              enrollment_date: tenantCalendarDay,
              current_status: "active",
              tenant_id: profile.tenant_id,
              organization_id: organizationId,
            });

          if (studentError) {
            console.error(
              `Student record creation failed for ${recordRef}:`,
              redactPii(studentError.message),
            );
            await rollbackProvisionedUserWithStudent(supabase, {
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
          studentCreated = true;
          provisioned.student = true;
        }

        // A generated random password is never exposed. Provisioning therefore
        // succeeds only after Supabase generates a supported recovery action
        // link and the service-only mailer acknowledges real delivery. Any link
        // or send failure compensates every row created for this account before
        // it can enter results.success.
        try {
          await deliverAccountSetupOrRollback(
            supabase,
            {
              accountId: authData.user.id,
              tenantId: profile.tenant_id,
              email: userRecord.email,
              role: userRecord.role,
              frontendUrl,
              serviceKey: supabaseServiceKey,
            },
            () =>
              rollbackProvisionedUserWithStudent(supabase, {
                userId: authData.user.id,
                tenantId: profile.tenant_id,
                student: studentCreated,
                role: true,
                profile: true,
              }),
          );
        } catch (setupError) {
          console.error(
            `Account setup delivery failed for ${recordRef}:`,
            redactPii(setupError),
          );
          results.errors.push({
            email: userRecord.email,
            error: "Failed to deliver account setup email",
          });
          continue;
        }

        provisioned = null;
        results.success.push(userRecord.email);
      } catch (error: unknown) {
        console.error(`Failed to create user ${recordRef}:`, redactPii(error));
        if (provisioned) {
          await rollbackProvisionedUserWithStudent(supabase, provisioned);
        }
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
