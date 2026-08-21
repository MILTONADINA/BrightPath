// Edge Function: Bulk Import Execute
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { deliverAccountSetupOrRollback } from "../_shared/account-setup-delivery.ts";
import { canAnyRoleInvite } from "../_shared/invitation-authz.ts";
import {
  normalizeImportEnvelope,
  resolveDisplayName,
  resolvePersonName,
} from "../_shared/import-contract.ts";
import { MAX_IMPORT_ROWS } from "../_shared/batch-limits.ts";
import {
  buildIdempotencyKey,
  IDEMPOTENCY_TTL_MS,
  IN_DOUBT_EXPIRES_AT,
  releaseIdempotency,
  reserveIdempotency,
} from "../_shared/import-idempotency.ts";
// Any rollback that carries `staff: true` MUST use the FK-ordered wrapper:
// staff.profile_id -> profiles.id is ON DELETE NO ACTION, so the plain helper's
// auth-first delete is rejected by Postgres while the fresh staff row exists.
import {
  rollbackProvisionedUser,
  rollbackProvisionedUserWithStaff,
} from "../_shared/provisioning-rollback.ts";
import { resolveOptionalImportDate } from "../_shared/import-date.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import {
  canProvisionRoleInOrganization,
  type ScopedProvisioningRoleRow,
} from "../_shared/scoped-provisioning-authz.ts";
import { calendarDayInTimeZone } from "../_shared/tenant-calendar.ts";
import {
  importedStaffDepartment,
  importedStudentGuardianFields,
} from "./import-row-fields.ts";
import {
  buildGuardianRow,
  buildStudentGuardianRow,
  requireParentLinkInput,
} from "./parent-linking.ts";
import {
  type OrganizationResolution,
  readRequestedOrganizationId,
  resolveImportOrganization,
} from "./organization-scope.ts";

// R48: server-side batch cap (parity with the backend @ArrayMaxSize(500)) — an
// unbounded roster times the edge function out mid-loop and wedges the key.
// Now shared: the identical loop in bulk-create-users was left uncapped because
// this limit lived here as a local constant. See _shared/batch-limits.ts.

serve(async (req: Request) => {
  // A reservation may be released only while no row effect can have happened.
  // Once the loop can start, response=null means outcome unknown—not safe to
  // replay—and the claim remains for explicit reconciliation.
  let releaseReservation: (() => Promise<boolean>) | null = null;
  let reservationCanBeReleased = true;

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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Resolve the caller's tenant from `profiles`. The profiles table has NO
    // `role` column — the canonical role source is `user_roles` (mirrors the
    // sibling generate-subscription-invoice / bulk-create-users functions).
    // Selecting profiles.role errors in PostgREST and would 403 EVERY legitimate
    // caller, leaving this import permanently dead. Status is also required:
    // direct Edge Function calls bypass the NestJS profile-status guard.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("tenant_id, status")
      .eq("id", user.id)
      .maybeSingle();
    // supabase-js resolves SELECT failures as { error }; null data from an
    // outage must never be interpreted as an account with no tenant context.
    if (profileError) {
      return new Response(
        JSON.stringify({ error: "Unable to verify account context" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    if (isDisabledProfileStatus(profile?.status)) {
      return new Response(JSON.stringify({ error: "Account is not active" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const tenantId = profile.tenant_id as string;

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("timezone")
      .eq("id", tenantId)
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

    // Resolve the caller's highest-authority role from the canonical user_roles
    // table, scoped to their tenant. This function runs under the service-role
    // key (RLS bypassed), so this in-code check is the only authZ backstop.
    // `organization_id` is selected alongside the role because it is the caller's
    // organization scope: a row with organization_id IS NULL is a tenant-wide
    // role, any other value confines the caller to that organization (F1147).
    const { data: callerRoles, error: callerRolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", user.id)
      .eq("tenant_id", tenantId);

    // A roles-query outage is not an empty role set. Fail as unavailable before
    // any idempotency marker or account write, rather than misreporting a 403.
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

    // Do NOT collapse the caller's roles to one. The gate is a CAPABILITY set,
    // not a monotone function of hierarchy level, so the numerically strongest
    // role can hide the one that actually carries the capability: an admin who
    // also holds games_master/senior_master/discipline_master (routine in a
    // school) was judged as the sports role and denied, and a same-level tie
    // made the outcome depend on PostgREST row order. canAnyRoleInvite
    // evaluates EVERY held role and lets the permitting one win.
    const callerRoleRows = callerRoles ?? [];

    // Caller-authority gate (R7-12): this function runs under the service-role
    // key (RLS bypassed) and mass-provisions auth accounts/roles, so the
    // in-code role check is the only authZ backstop. Only management-tier-or-
    // above accounts may run any import; end users (parent/student) and weaker
    // support staff are denied outright. We probe the lowest creatable role
    // (student) — if the caller cannot grant even that, they cannot import.
    const baselineGate = canAnyRoleInvite(callerRoleRows, "student", false);
    if (!baselineGate.ok) {
      return new Response(
        JSON.stringify({ error: "Insufficient privilege to import records" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Accept the portal envelope { entityType, rows, idempotencyKey, isDryRun }
    // (with the legacy { type, data, options } shape as a fallback). Reading the
    // wrong keys is what made every import 400 "Missing required fields".
    const body = (await req.json()) as Record<string, unknown>;
    const { type, data, options, idempotencyKey, mapping } =
      normalizeImportEnvelope(body);

    // R48: cap the batch (parity with the backend @ArrayMaxSize) — an unbounded
    // array runs thousands of sequential account-creates, exceeds the edge
    // function's wall-clock limit mid-loop, partially commits, and wedges the
    // idempotency key (response persisted only AFTER the loop) for the 24h TTL.
    if (Array.isArray(data) && data.length > MAX_IMPORT_ROWS) {
      return new Response(
        JSON.stringify({
          error:
            `Import exceeds the ${MAX_IMPORT_ROWS}-row limit; split it into smaller files.`,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    if (!data || !Array.isArray(data) || data.length === 0 || !type) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // A write import without a durable key is not retry-safe: generated
    // admission numbers differ on every attempt, so a 3G retry creates a second
    // student instead of colliding with a uniqueness constraint. Dry runs have
    // no effects and deliberately do not consume a key.
    if (!options.dry_run && !idempotencyKey) {
      return new Response(
        JSON.stringify({
          error: "idempotencyKey is required for write imports",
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

    // The grades/fees import paths previously wrote to columns/tables that do
    // not exist (grades has no exam_id/score/grade column and requires
    // assessment_id/class_section_id/term_id/marks_obtained/max_marks/entered_by;
    // `fee_items` is not a real table) — every such row silently failed. The
    // import contract carries no assessment/term/section context or fee-structure
    // mapping, so these types cannot be supported here. Reject them outright
    // rather than tallying every row as a failure. (The portal wizard only ever
    // imports students/staff; parents remain supported.)
    if (type === "grades" || type === "fees") {
      return new Response(
        JSON.stringify({
          error: `Import type "${type}" is not supported via bulk import`,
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

    // Idempotency short-circuit (finding-16). A double-submit / 3G retry with the
    // SAME idempotencyKey must NOT reprocess the batch: auto-generated admission
    // numbers differ per attempt, so the students unique index does not catch it
    // and the retry silently duplicates enrollments. Reserve the key in
    // public.idempotency_keys (the service-role client bypasses its deny-all RLS)
    // BEFORE any write. A completed key replays its stored response verbatim (the
    // portal's `secondResult.toEqual(firstResult)` contract); a concurrent
    // in-flight key returns 409 so the client backs off. Dry runs write nothing,
    // so they never consume a key. `scopedKey` (non-null iff we reserved) also
    // gates the response-store step after the loop.
    let scopedKey: string | null = null;
    if (idempotencyKey && !options.dry_run) {
      // entityType + mapping are part of the key: the portal passes the raw
      // FILE hash, so re-importing the same file as a different entity, or
      // after CORRECTING a wrong column mapping, replayed the earlier
      // response and silently skipped the work.
      const candidate = buildIdempotencyKey(
        tenantId,
        idempotencyKey,
        type,
        mapping,
      );
      const outcome = await reserveIdempotency(
        {
          insert: async (r) => ({
            error: (await supabase.from("idempotency_keys").insert(r)).error,
          }),
          select: async (k) =>
            await supabase
              .from("idempotency_keys")
              .select("response, status_code, created_at")
              .eq("key", k)
              .maybeSingle(),
          deleteInFlight: deleteInFlightKey(supabase),
        },
        {
          key: candidate,
          method: req.method,
          path: new URL(req.url).pathname,
          tenant_id: tenantId,
          expires_at: IN_DOUBT_EXPIRES_AT,
        },
      );
      if (outcome.status === "cached") {
        return new Response(JSON.stringify(outcome.response), {
          status: outcome.statusCode,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
      if (outcome.status === "in_flight") {
        return new Response(
          JSON.stringify({ error: "Import already in progress" }),
          {
            status: 409,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      if (outcome.status === "in_doubt") {
        return new Response(
          JSON.stringify({
            error:
              "A previous import may have committed rows and requires reconciliation before retrying",
            code: "IMPORT_OUTCOME_IN_DOUBT",
          }),
          {
            status: 409,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
      scopedKey = candidate;
      releaseReservation = () =>
        releaseIdempotency(
          { deleteInFlight: deleteInFlightKey(supabase) },
          candidate,
        );
    }

    const results = {
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      errors: [] as { row: number; error: string }[],
    };
    const accountSetup = {
      frontendUrl: Deno.env.get("FRONTEND_URL") ?? "",
      serviceKey: supabaseServiceKey,
    };

    // students/staff rows carry NOT-NULL organization_id (baseline). Resolve the
    // target organization ONCE up front (not per row). Skipped on dry_run
    // (writes nothing) and for parent imports (no org column on that path).
    //
    // F1147: this used to be "the tenant's oldest organization", which silently
    // filed a whole roster under the wrong school in any multi-school tenant.
    // The caller now names the organization (or it is derived only when
    // unambiguous), it must live in their tenant, be active, and be inside their
    // own organization scope.
    let organizationId: string | null = null;
    if (!options.dry_run && (type === "students" || type === "staff")) {
      const resolution = await resolveImportOrganization(supabase, {
        tenantId,
        requestedOrganizationId: readRequestedOrganizationId(body),
        callerRoles: callerRoles ?? [],
      });
      organizationId = resolution.ok ? resolution.organizationId : null;
      if (organizationId === null) {
        const refusal = organizationRefusal(resolution);
        // This is a handled failure rather than an exception, so release here as
        // well: retaining the open key would turn a configuration error into 24
        // hours of misleading "Import already in progress" responses.
        if (releaseReservation) {
          await releaseReservation();
          releaseReservation = null;
        }
        return new Response(JSON.stringify(refusal.body), {
          status: refusal.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // INV-TENANCY-002 (F1152): re-prove the BASELINE provisioning capability
      // against the organization we just resolved, on the SAME role row.
      // `baselineGate` above is organization-blind and the resolver's scope
      // check is capability-blind, so between them a caller holding {admin,
      // school A} + {teacher, school B} passed both while holding NO row that
      // may provision into school B (a teacher is not in
      // ACCOUNT_PROVISIONING_ROLES). Probing the weakest creatable role here
      // means a caller with no provisioning authority in the TARGET school is
      // refused before the first row is written, for students as well as staff.
      const scopedBaseline = canProvisionRoleInOrganization(
        callerRoleRows,
        "student",
        organizationId,
      );
      if (!scopedBaseline.ok) {
        if (releaseReservation) {
          await releaseReservation();
          releaseReservation = null;
        }
        return new Response(
          JSON.stringify({
            error: scopedBaseline.reason ||
              "Not permitted to import into this organization",
          }),
          {
            status: 403,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
    }

    // From this point onward, an exception or runtime kill may follow a
    // committed row. Never delete the response-null claim automatically.
    reservationCanBeReleased = false;

    // Process based on type
    for (let i = 0; i < data.length; i++) {
      const row = data[i];

      try {
        if (options.dry_run) {
          results.created++;
          continue;
        }

        switch (type) {
          case "students":
            await importStudent(
              supabase,
              row,
              tenantId,
              organizationId!,
              tenantCalendarDay,
            );
            results.created++;
            break;
          case "staff":
            await importStaff(
              supabase,
              row,
              tenantId,
              organizationId!,
              tenantCalendarDay,
              callerRoleRows,
              accountSetup,
            );
            results.created++;
            break;
          case "parents":
            await importParent(
              supabase,
              row,
              tenantId,
              callerRoleRows,
              accountSetup,
            );
            results.created++;
            break;
        }
      } catch (error) {
        results.failed++;
        console.error(`Import row ${i + 1} failed:`, error);
        results.errors.push({
          row: i + 1,
          error: "Import failed for this row",
        });
      }
    }

    // Log import (best-effort — the audit write must never fail the import).
    // Writes to the canonical `audit_logs` table (there is no `import_logs`
    // table; the prior target silently dropped every write). The per-import
    // tally is carried in the NOT-NULL-safe `changes` JSON column; NOT-NULL
    // action/resource_type/status are always supplied.
    // R58: the Supabase query builder has no `.catch` (it returns { error }, it
    // does not reject), so await it and ignore the result instead.
    const { error: logError } = await supabase
      .from("audit_logs")
      .insert({
        tenant_id: tenantId,
        user_id: user.id,
        action: "bulk_import",
        resource_type: type,
        status: results.failed === 0 ? "success" : "partial",
        changes: {
          idempotency_key: idempotencyKey,
          total_rows: data.length,
          created: results.created,
          updated: results.updated,
          failed: results.failed,
          errors: results.errors,
        },
      });
    if (logError) {
      console.warn(`audit_logs write failed: ${logError.message}`);
    }

    const responseBody = { success: results.failed === 0, ...results };

    // Persist the tallied result onto the reserved idempotency row so a later
    // retry with the same key replays it verbatim instead of reprocessing.
    // A failed store must not make the already-committed batch replayable. Open
    // claims were reserved with a non-reaping expiry; successful completion
    // replaces it with the normal 24-hour replay TTL.
    if (scopedKey) {
      const { data: storedResponse, error: idemStoreError } = await supabase
        .from("idempotency_keys")
        .update({
          response: responseBody,
          status_code: 200,
          expires_at: new Date(Date.now() + IDEMPOTENCY_TTL_MS).toISOString(),
        })
        .eq("key", scopedKey)
        .eq("tenant_id", tenantId)
        .is("response", null)
        .select("key").maybeSingle();
      if (idemStoreError || !storedResponse) {
        console.warn(
          `idempotency response store failed: ${
            idemStoreError?.message ?? "reserved row was not updated"
          }`,
        );
      } else {
        releaseReservation = null;
      }
    }

    return new Response(
      JSON.stringify(responseBody),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Import error:", error);
    if (releaseReservation && reservationCanBeReleased) {
      try {
        await releaseReservation();
      } catch (releaseError) {
        // Cleanup failure must be visible to operators. supabase-js resolves
        // DELETE failures via { error }, which releaseIdempotency checks.
        console.error("Idempotency reservation release failed:", releaseError);
      }
    }
    return new Response(
      JSON.stringify({ error: "Import failed" }),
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

/**
 * Build the only allowed reservation DELETE.
 *
 * `response IS NULL` is the critical guard: a completed row is the durable
 * replay result, and deleting it would let a retry duplicate already-imported
 * students. The optional timestamp makes stale reclamation compare-and-delete,
 * so it cannot remove a newer invocation's live reservation.
 */
function deleteInFlightKey(supabase: SupabaseClient) {
  return async (key: string, expectedCreatedAt?: string) => {
    const openRow = supabase
      .from("idempotency_keys")
      .delete()
      .eq("key", key)
      .is("response", null);
    const exactRow = expectedCreatedAt
      ? openRow.eq("created_at", expectedCreatedAt)
      : openRow;
    const { data, error } = await exactRow.select("key").maybeSingle();
    return { data, error };
  };
}

/**
 * Render a refused organization resolution. Only reached from the
 * `organizationId === null` branch, which is why the ok variant is inert.
 */
function organizationRefusal(
  resolution: OrganizationResolution,
): { status: number; body: Record<string, unknown> } {
  if (resolution.ok) {
    return { status: 400, body: { error: "No organization for tenant" } };
  }
  return {
    status: resolution.status,
    body: resolution.code
      ? { error: resolution.error, code: resolution.code }
      : { error: resolution.error },
  };
}

/** Coerce a row value to a non-empty trimmed string, or null. */
function str(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  return null;
}

/**
 * R48: coerce a value to a strict ISO YYYY-MM-DD date, or null. Postgres parses
 * a bare string into a @db.Date using its default MDY DateStyle, so an
 * African-locale DD/MM date (e.g. '05/06/2010') is SILENTLY reinterpreted (→ May
 * 6) rather than rejected. Reject anything not ISO so a mis-locale date becomes
 * a visible null instead of silently-wrong data.
 */
function isoDate(value: unknown): string | null {
  const s = str(value);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

async function importStudent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  organizationId: string,
  tenantCalendarDay: string,
) {
  // students carries NOT-NULL first_name/last_name/date_of_birth/gender/
  // admission_number/enrollment_date/organization_id and uses `current_status`
  // (there is NO `status` column — writing it errors every row). The portal
  // field mapping emits a single `full_name`, so split it into first/last here
  // (resolvePersonName also honours explicit first_name/last_name). Fail closed
  // on a missing required value so the per-row catch records the failure rather
  // than hitting a DB constraint violation with an opaque message.
  const { firstName, lastName } = resolvePersonName(row);
  const dateOfBirth = isoDate(row.date_of_birth);
  const gender = str(row.gender);
  if (!firstName) {
    throw new Error("full_name (or first_name) is required");
  }
  if (!dateOfBirth) throw new Error("date_of_birth is required");
  if (!gender) throw new Error("gender is required");

  const studentData = {
    tenant_id: tenantId,
    organization_id: organizationId,
    first_name: firstName,
    last_name: lastName,
    admission_number: str(row.admission_number) ?? generateAdmissionNumber(),
    date_of_birth: dateOfBirth,
    gender,
    enrollment_date: isoDate(row.enrollment_date) ?? tenantCalendarDay,
    current_status: "active",
    ...importedStudentGuardianFields(row),
  };

  const { error } = await supabase.from("students").insert(studentData);
  if (error) throw new Error(error.message);
}

async function importStaff(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  organizationId: string,
  tenantCalendarDay: string,
  callerRoleRows: ReadonlyArray<ScopedProvisioningRoleRow>,
  accountSetup: { frontendUrl: string; serviceKey: string },
) {
  // Per-row role gate (R7-12): the caller may only mint a staff role whose
  // authority is <= their own. Fails closed (canInviteRole) on an unknown or
  // higher-authority target, blocking same-tenant vertical escalation.
  //
  // INV-TENANCY-002 (F1152): this used to be `canAnyRoleInvite(callerRoleRows,
  // targetRole, false)` — a capability check with NO organization in it. The
  // organization resolver above independently accepts any organization named by
  // ANY of the caller's role rows, so the two checks could be satisfied by
  // DIFFERENT rows: a caller holding {admin, school A} + {teacher, school B}
  // borrowed the admin row's capability and the teacher row's membership and
  // minted an `admin` account inside school B. `user_roles` rows are
  // school-scoped; capability and the organization it applies to MUST come from
  // the SAME durable row (only organization_id IS NULL is tenant-wide). The
  // parent path already used this helper — the staff path did not.
  const targetRole = str(row.role) ?? "teacher";
  const roleGate = canProvisionRoleInOrganization(
    callerRoleRows,
    targetRole,
    organizationId,
  );
  if (!roleGate.ok) {
    throw new Error(roleGate.reason || "Not permitted to assign this role");
  }

  const email = str(row.email);
  if (!email) throw new Error("email is required");
  // The portal field mapping emits a single `full_name`; resolveDisplayName also
  // falls back to first_name/last_name when those are supplied explicitly.
  const fullName = resolveDisplayName(row);
  if (!fullName) throw new Error("full_name (or first_name) is required");

  // staff carries NOT-NULL date_of_birth/gender/phone/hire_date plus
  // staff_number/employee_type/designation/organization_id/user_id — validate
  // up front so a constraint violation does not leave an orphaned auth account.
  const dateOfBirth = isoDate(row.date_of_birth);
  const gender = str(row.gender);
  const phone = str(row.phone);
  if (!dateOfBirth) throw new Error("date_of_birth is required");
  if (!gender) throw new Error("gender is required");
  if (!phone) throw new Error("phone is required");

  // Create auth user first
  const { data: authUser, error: authError } = await supabase.auth.admin
    .createUser({
      email,
      password: generateTempPassword(),
      email_confirm: false,
    });

  if (authError) throw new Error(authError.message);

  // Create profile using REAL profiles columns. profiles has NO first_name/
  // last_name/role/is_active — it has full_name/status/gender/phone. R58: check
  // { error } and roll back the already-created (loginable) auth account so a
  // failed insert is not left orphaned NOR tallied as a successful create.
  // F1147: the profile and the role row must carry the SAME organization the
  // staff row is filed under. Omitting it left every imported account
  // organization-less, so organization-scoped portal reads could not see them.
  const { error: profileError } = await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    organization_id: organizationId,
    email,
    full_name: fullName,
    gender,
    phone,
    status: "active",
  });
  if (profileError) {
    console.error("Staff profile creation failed:", profileError.message);
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
    });
    throw new Error(profileError.message);
  }

  // Role lives in the canonical user_roles table, not on profiles.
  const { error: roleError } = await supabase.from("user_roles").insert({
    user_id: authUser.user.id,
    tenant_id: tenantId,
    organization_id: organizationId,
    role: targetRole,
  });
  if (roleError) {
    console.error("Staff role assignment failed:", roleError.message);
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      profile: true,
    });
    throw new Error(roleError.message);
  }

  // Mirror the account into public.users BEFORE the staff insert. staff.user_id
  // is a NOT-NULL, @unique FK to public.users(id) (onDelete Cascade); that table
  // is separate from auth.users/profiles and was never populated here, so EVERY
  // staff insert violated the FK and the whole staff import was silently dead
  // (created stayed 0). public.users requires NOT-NULL email/first_name/last_name
  // — split the name (firstName falls back to the display name for the
  // last-name-only edge case; lastName may be an empty string, which the
  // NOT-NULL VarChar accepts). Roll this row back alongside profiles/user_roles/
  // auth if it — or the staff insert below — fails.
  const { firstName, lastName } = resolvePersonName(row);
  const { error: userError } = await supabase.from("users").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email,
    first_name: firstName ?? fullName,
    last_name: lastName,
    status: "active",
  });
  if (userError) {
    console.error("Staff public user creation failed:", userError.message);
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      role: true,
      profile: true,
    });
    throw new Error(userError.message);
  }

  // Create staff record with every NOT-NULL column supplied.
  const { error: staffError } = await supabase.from("staff").insert({
    tenant_id: tenantId,
    organization_id: organizationId,
    user_id: authUser.user.id,
    profile_id: authUser.user.id,
    staff_number: str(row.staff_number) ?? str(row.employee_id) ??
      generateStaffNumber(),
    employee_type: str(row.employee_type) ?? "permanent",
    designation: str(row.designation) ?? targetRole,
    department: importedStaffDepartment(row),
    date_of_birth: dateOfBirth,
    gender,
    phone,
    hire_date: resolveOptionalImportDate(
      row.hire_date,
      tenantCalendarDay,
      "hire_date",
    ),
  });
  if (staffError) {
    console.error("Staff record creation failed:", staffError.message);
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      publicUser: true,
      role: true,
      profile: true,
    });
    throw new Error(staffError.message);
  }

  await deliverAccountSetupOrRollback(
    supabase,
    {
      accountId: authUser.user.id,
      tenantId,
      email,
      role: targetRole,
      frontendUrl: accountSetup.frontendUrl,
      serviceKey: accountSetup.serviceKey,
    },
    () =>
      // The staff row exists here, and it references the profile the auth delete
      // cascades into — it must go first or the whole compensation is rejected.
      rollbackProvisionedUserWithStaff(supabase, {
        userId: authUser.user.id,
        tenantId,
        staff: true,
        publicUser: true,
        role: true,
        profile: true,
      }),
  );
}

async function importParent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  callerRoleRows: ReadonlyArray<ScopedProvisioningRoleRow>,
  accountSetup: { frontendUrl: string; serviceKey: string },
) {
  // Per-row role gate (R7-12): parents sit at the lowest creatable tier, but we
  // still verify the caller has the authority to provision accounts at all
  // (fails closed for non-management callers who somehow reach this path).
  const roleGate = canAnyRoleInvite(callerRoleRows, "parent", false);
  if (!roleGate.ok) {
    throw new Error(
      roleGate.reason || "Not permitted to create parent accounts",
    );
  }

  const email = str(row.email);
  if (!email) throw new Error("email is required");
  const fullName = resolveDisplayName(row);
  if (!fullName) throw new Error("full_name (or first_name) is required");
  const linkInput = requireParentLinkInput(row);

  // Resolve the child before provisioning any identity. The service-role
  // client bypasses RLS, so both tenant and soft-delete filters are mandatory.
  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("id, organization_id")
    .eq("tenant_id", tenantId)
    .eq("admission_number", linkInput.admissionNumber)
    .is("deleted_at", null)
    .maybeSingle();
  if (studentError) throw new Error(studentError.message);
  if (!student) {
    throw new Error(
      `No active student found for admission number ${linkInput.admissionNumber}`,
    );
  }

  // Capability and organization scope must come from the SAME user_roles row.
  // The old tenant-only lookup let a school-A administrator name a school-B
  // admission number, link a parent to that child, and mint a tenant-wide role.
  const organizationGate = canProvisionRoleInOrganization(
    callerRoleRows,
    "parent",
    student.organization_id,
  );
  if (!organizationGate.ok) {
    throw new Error(
      organizationGate.reason ||
        "Not permitted to create parent accounts in this organization",
    );
  }

  const { data: authUser, error: authError } = await supabase.auth.admin
    .createUser({
      email,
      password: generateTempPassword(),
      email_confirm: false,
    });

  if (authError) throw new Error(authError.message);

  // Use REAL profiles columns (full_name/status/phone — NO first_name/last_name/
  // role/is_active). R58: check { error } and roll back so a failed insert does
  // not leave the already-created auth account orphaned + falsely counted.
  const { error: parentProfileError } = await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    organization_id: student.organization_id,
    email,
    full_name: fullName,
    phone: str(row.phone),
    status: "active",
  });
  if (parentProfileError) {
    console.error(
      "Parent profile creation failed:",
      parentProfileError.message,
    );
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
    });
    throw new Error(parentProfileError.message);
  }

  // Role lives in the canonical user_roles table, not on profiles.
  const { error: roleError } = await supabase.from("user_roles").insert({
    user_id: authUser.user.id,
    tenant_id: tenantId,
    organization_id: student.organization_id,
    role: "parent",
  });
  if (roleError) {
    console.error("Parent role assignment failed:", roleError.message);
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      profile: true,
    });
    throw new Error(roleError.message);
  }

  // guardians.user_id references public.users, not auth.users. Mirror the new
  // identity before creating the guardian so parent-child queries can join the
  // authenticated parent through guardians.user_id.
  const { error: publicUserError } = await supabase.from("users").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email,
    first_name: linkInput.firstName,
    last_name: linkInput.lastName,
    status: "active",
  });
  if (publicUserError) {
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      role: true,
      profile: true,
    });
    throw new Error(publicUserError.message);
  }

  const { data: guardian, error: guardianError } = await supabase
    .from("guardians")
    .insert(buildGuardianRow(linkInput, {
      tenantId,
      userId: authUser.user.id,
      email,
    }))
    .select("id")
    .single();
  if (guardianError || !guardian) {
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      guardian: true,
      publicUser: true,
      role: true,
      profile: true,
    });
    throw new Error(guardianError?.message ?? "Guardian creation failed");
  }

  const { error: linkError } = await supabase
    .from("student_guardians")
    .insert(buildStudentGuardianRow(linkInput, {
      tenantId,
      studentId: student.id,
      guardianId: guardian.id,
    }));
  if (linkError) {
    await rollbackProvisionedUser(supabase, {
      userId: authUser.user.id,
      tenantId,
      guardian: true,
      publicUser: true,
      role: true,
      profile: true,
    });
    throw new Error(linkError.message);
  }

  await deliverAccountSetupOrRollback(
    supabase,
    {
      accountId: authUser.user.id,
      tenantId,
      email,
      role: "parent",
      frontendUrl: accountSetup.frontendUrl,
      serviceKey: accountSetup.serviceKey,
    },
    () =>
      rollbackProvisionedUser(supabase, {
        userId: authUser.user.id,
        tenantId,
        guardian: true,
        publicUser: true,
        role: true,
        profile: true,
      }),
  );
}

function generateAdmissionNumber(): string {
  return `ADM${Date.now().toString(36).toUpperCase()}`;
}

function generateStaffNumber(): string {
  return `STF${Date.now().toString(36).toUpperCase()}`;
}

// Generate an initial account password with a CSPRNG (R7-13). The old
// Math.random-based generator was V8's non-cryptographic xorshift128+ PRNG:
// its state is recoverable from a
// handful of outputs, so an attacker who learned one generated password could
// predict others in the same batch. The password remains undisclosed; the
// supported recovery link above is the mandatory account-setup path. This
// mirrors generateSecurePassword in bulk-create-users/index.ts.
function generateTempPassword(): string {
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
