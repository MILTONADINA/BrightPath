// Edge Function: Bulk Create Users
// Securely creates user accounts with proper authentication via service role
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  batchTooLargeMessage,
  MAX_BULK_ACCOUNTS,
} from "../_shared/batch-limits.ts";
import {
  CanonicalProvisioningReconciliationRequired,
  invokeCanonicalProvisioning,
} from "../_shared/canonical-provisioning.ts";
import { batchRecordRef, redactPii } from "../_shared/log-redaction.ts";
import { resolveProvisioningPrincipal } from "../_shared/provisioning-entitlement.ts";
import {
  beginProvisioningAttempt,
  compensateProvisioningAttempt,
  completeProvisioningWithDelivery,
  provisionAuthIdentity,
  type ProvisioningAttempt,
  ProvisioningReconciliationRequired,
} from "../_shared/provisioning-attempt.ts";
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

interface BulkCreateUsersDependencies {
  createClient: typeof createClient;
  resolveProvisioningPrincipal: typeof resolveProvisioningPrincipal;
}

export function createBulkCreateUsersHandler(
  overrides: Partial<BulkCreateUsersDependencies> = {},
) {
  const dependencies: BulkCreateUsersDependencies = {
    createClient,
    resolveProvisioningPrincipal,
    ...overrides,
  };

  return async (req: Request) => {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        headers: corsHeaders(req.headers.get("origin")),
      });
    }

    try {
      const caller = await dependencies.resolveProvisioningPrincipal(req);
      if ("error" in caller) {
        return new Response(JSON.stringify({ error: caller.error }), {
          status: caller.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // Create Supabase client with service role for user creation
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = dependencies.createClient(
        supabaseUrl,
        supabaseServiceKey,
      );

      // The shared principal gate has already proved the account/session/tenant and
      // subscription lifecycle. Read only the caller's organization scope here.
      //
      // INV-CONTRACT-008: it has no `school_id` column either. The applied DDL
      // drops it (`backend/prisma/applied-ddl.sql`: ALTER TABLE public.profiles
      // DROP COLUMN IF EXISTS school_id), so asking for it errored the whole
      // PostgREST query with 42703 and this function answered 503 "Unable to
      // verify user profile" for EVERY import. organization_id is the canonical
      // FK and carries the same organizations.id the transition column held.
      const { data: organizationProfile, error: profileError } = await supabase
        .from("profiles")
        .select("organization_id")
        .eq("id", caller.userId)
        .eq("tenant_id", caller.tenantId)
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

      if (!organizationProfile) {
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

      const profile = {
        tenant_id: caller.tenantId,
        organization_id: organizationProfile.organization_id ?? null,
      };

      const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .select("timezone")
        .eq("id", caller.tenantId)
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

      const targetOrganizationId = organizationProfile.organization_id ?? null;

      // Resolve the caller's role(s) from the canonical user_roles table, scoped to
      // their tenant. This function runs under the service-role key (RLS bypassed),
      // so this in-code check is the only authZ backstop. Without it any tenant
      // member (student/parent) could mass-create users and grant arbitrary roles
      // — a same-tenant vertical privilege escalation (R7-11). Fail closed when the
      // caller holds no recognised role in this tenant.
      const { data: callerRoles, error: callerRolesError } = await supabase
        .from("user_roles")
        .select("role, organization_id")
        .eq("user_id", caller.userId)
        .eq("tenant_id", caller.tenantId);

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
      const operationId = (
        req.headers.get("idempotency-key") ??
          req.headers.get("x-idempotency-key") ??
          ""
      ).trim();

      if (!operationId) {
        return new Response(
          JSON.stringify({
            error: "Idempotency-Key is required for account provisioning",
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
      const validatedUsers = validateBulkUserBatch(
        users,
        tenantCalendarDay,
        targetOrganizationId,
      );
      const results = {
        success: [] as string[],
        errors: [...validatedUsers.errors],
        reconciliation_required: [] as {
          email: string;
          reconciliation_id: string;
          stage: string;
        }[],
        // Kept for response compatibility. Secure setup failures are now rolled
        // back and counted in `errors`, so this collection remains empty.
        email_warnings: [] as { email: string; error: string }[],
      };

      const frontendUrl = Deno.env.get("FRONTEND_URL") ?? "";
      const authorization = req.headers.get("Authorization") ?? "";
      const backendUrl = Deno.env.get("BACKEND_URL") ?? "";
      if (
        validatedUsers.valid.some((record) =>
          record.role === "student" && record.admission_number
        ) && (!authorization || !backendUrl)
      ) {
        return new Response(
          JSON.stringify({ error: "Canonical provisioning unavailable" }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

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
        let attempt: ProvisioningAttempt | null = null;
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

          const attemptResult = await beginProvisioningAttempt(supabase, {
            tenantId: profile.tenant_id,
            operationId,
            rowKey: String(recordIndex),
            email: userRecord.email,
            role: userRecord.role,
            organizationId: targetOrganizationId,
            source: "bulk-create-users",
            frontendUrl,
            expectedResources: userRecord.role === "student"
              ? ["profile", "role", "student"]
              : ["profile", "role"],
            effect: userRecord,
          });
          if (attemptResult.status === "completed") {
            results.success.push(userRecord.email);
            continue;
          }
          attempt = attemptResult.attempt;

          // Generate a temporary password (user will be prompted to change on first login)
          const tempPassword = generateSecurePassword();

          // The deterministic saga row exists before this remote effect. Its ID
          // is also written atomically into Auth metadata so a lost response can
          // be reconciled without adopting somebody else's matching email.
          const authUser = await provisionAuthIdentity(
            supabase,
            supabase,
            attempt,
            () =>
              supabase.auth.admin.createUser({
                email: userRecord.email,
                password: tempPassword,
                email_confirm: false,
                user_metadata: {
                  full_name: userRecord.full_name,
                  role: userRecord.role,
                  provisioning_attempt_id: attempt!.id,
                },
              }),
          );
          const authData = { user: authUser };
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
            await compensateProvisioningAttempt(
              supabase,
              attempt,
              () =>
                rollbackProvisionedUserWithStudent(supabase, {
                  userId: authData.user.id,
                  tenantId: profile.tenant_id,
                }),
            );
            provisioned = null;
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
            await compensateProvisioningAttempt(
              supabase,
              attempt,
              () =>
                rollbackProvisionedUserWithStudent(supabase, {
                  userId: authData.user.id,
                  tenantId: profile.tenant_id,
                  profile: true,
                }),
            );
            provisioned = null;
            results.errors.push({
              email: userRecord.email,
              error: "Failed to create user record",
            });
            continue;
          }
          provisioned.role = true;

          // Create the role-specific admitted-student record. Teacher/staff input
          // is rejected by batch validation before Auth; those roles require the
          // canonical HR path that creates their mandatory staff identity.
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
              await compensateProvisioningAttempt(
                supabase,
                attempt,
                () =>
                  rollbackProvisionedUserWithStudent(supabase, {
                    userId: authData.user.id,
                    tenantId: profile.tenant_id,
                    role: true,
                    profile: true,
                  }),
              );
              provisioned = null;
              results.errors.push({
                email: userRecord.email,
                error: validationError,
              });
              continue;
            }

            await invokeCanonicalProvisioning(
              "students/provisioned-account",
              {
                profile_id: authData.user.id,
                admission_number: userRecord.admission_number,
                first_name: firstName,
                last_name: lastName,
                date_of_birth: dateOfBirth,
                gender,
                // enrollment_date is @db.Date: it is the tenant's calendar day,
                // not UTC's date at the instant this edge isolate runs.
                enrollment_date: tenantCalendarDay,
                organization_id: organizationId,
              },
              {
                backendUrl,
                authorization,
                operationKey: `bulk-create-student:${attempt.id}`,
              },
            );
            studentCreated = true;
            provisioned.student = true;
          }

          // A generated random password is never exposed. Provisioning therefore
          // succeeds only after Supabase generates a supported recovery action
          // link and the service-only mailer acknowledges real delivery. Any link
          // or send failure compensates every row created for this account before
          // it can enter results.success.
          try {
            await completeProvisioningWithDelivery(
              supabase,
              supabase,
              attempt,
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
            if (setupError instanceof ProvisioningReconciliationRequired) {
              results.reconciliation_required.push({
                email: userRecord.email,
                reconciliation_id: setupError.reconciliationId,
                stage: setupError.stage,
              });
            } else {
              results.errors.push({
                email: userRecord.email,
                error: "Failed to deliver account setup email",
              });
            }
            continue;
          }

          provisioned = null;
          results.success.push(userRecord.email);
        } catch (error: unknown) {
          console.error(
            `Failed to create user ${recordRef}:`,
            redactPii(error),
          );
          if (error instanceof ProvisioningReconciliationRequired) {
            results.reconciliation_required.push({
              email: userRecord.email,
              reconciliation_id: error.reconciliationId,
              stage: error.stage,
            });
            continue;
          }
          if (
            error instanceof CanonicalProvisioningReconciliationRequired &&
            attempt
          ) {
            // The canonical student transaction may have committed even though
            // its HTTP acknowledgement was lost. Keep the account attempt open;
            // the stale reconciler will make Auth non-loginable before cleanup.
            results.reconciliation_required.push({
              email: userRecord.email,
              reconciliation_id: attempt.id,
              stage: attempt.metadata.stage,
            });
            continue;
          }
          if (provisioned && attempt) {
            try {
              await compensateProvisioningAttempt(
                supabase,
                attempt,
                () =>
                  rollbackProvisionedUserWithStudent(supabase, {
                    ...provisioned!,
                    student: provisioned!.student === true,
                    role: true,
                    profile: true,
                  }),
              );
            } catch (cleanupError) {
              if (
                cleanupError instanceof ProvisioningReconciliationRequired
              ) {
                results.reconciliation_required.push({
                  email: userRecord.email,
                  reconciliation_id: cleanupError.reconciliationId,
                  stage: cleanupError.stage,
                });
                continue;
              }
              throw cleanupError;
            }
          }
          results.errors.push({
            email: userRecord.email || "unknown",
            error: "User creation failed",
          });
        }
      }

      return new Response(
        JSON.stringify({
          success: results.reconciliation_required.length === 0 &&
            results.errors.length === 0,
          results: {
            created: results.success.length,
            failed: results.errors.length,
            pending_reconciliation: results.reconciliation_required.length,
            email_warnings: results.email_warnings.length,
            details: {
              success: results.success,
              errors: results.errors,
              email_warnings: results.email_warnings,
              reconciliation_required: results.reconciliation_required,
            },
          },
        }),
        {
          status: results.reconciliation_required.length > 0 ? 202 : 200,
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
  };
}

export const handleBulkCreateUsers = createBulkCreateUsersHandler();

if (import.meta.main) {
  serve(handleBulkCreateUsers);
}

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
