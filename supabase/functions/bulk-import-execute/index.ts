// Edge Function: Bulk Import Execute
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canAnyRoleInvite } from "../_shared/invitation-authz.ts";
import {
  normalizeImportEnvelope,
  resolveDisplayName,
  resolvePersonName,
} from "../_shared/import-contract.ts";
import { bulkImportRowLimit } from "../_shared/batch-limits.ts";
import {
  buildIdempotencyFingerprint,
  buildIdempotencyKey,
  IDEMPOTENCY_TTL_MS,
  idempotencyEffectPath,
  IN_DOUBT_EXPIRES_AT,
  releaseIdempotency,
  reserveIdempotency,
} from "../_shared/import-idempotency.ts";
import { validateImportRows } from "../_shared/import-row-validation.ts";
import {
  isStrictIsoDate,
  resolveOptionalImportDate,
} from "../_shared/import-date.ts";
import { resolveProvisioningPrincipal } from "../_shared/provisioning-entitlement.ts";
import {
  type CanonicalProvisioningContext,
  CanonicalProvisioningReconciliationRequired,
  invokeCanonicalProvisioning,
} from "../_shared/canonical-provisioning.ts";
import {
  canProvisionRoleInOrganization,
  type ScopedProvisioningRoleRow,
} from "../_shared/scoped-provisioning-authz.ts";
import { calendarDayInTimeZone } from "../_shared/tenant-calendar.ts";
import {
  importedStaffDepartment,
  importedStudentGuardianFields,
} from "./import-row-fields.ts";
import { requireParentLinkInput } from "./parent-linking.ts";
import {
  type OrganizationResolution,
  readRequestedOrganizationId,
  resolveImportOrganization,
} from "./organization-scope.ts";
import { importCompletionFailure } from "./import-completion.ts";

// R48: server-side batch cap (parity with the backend @ArrayMaxSize(500)) — an
// unbounded roster times the edge function out mid-loop and wedges the key.
// Now shared: the identical loop in bulk-create-users was left uncapped because
// this limit lived here as a local constant. See _shared/batch-limits.ts.

interface BulkImportExecuteDependencies {
  createClient: typeof createClient;
  resolveProvisioningPrincipal: typeof resolveProvisioningPrincipal;
}

export function createBulkImportExecuteHandler(
  overrides: Partial<BulkImportExecuteDependencies> = {},
) {
  const dependencies: BulkImportExecuteDependencies = {
    createClient,
    resolveProvisioningPrincipal,
    ...overrides,
  };

  return async (req: Request) => {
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

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = dependencies.createClient(
        supabaseUrl,
        supabaseServiceKey,
      );

      const user = { id: caller.userId };
      const tenantId = caller.tenantId;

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
      const { type, data, options, idempotencyKey, mapping, contractError } =
        normalizeImportEnvelope(body);

      if (contractError) {
        return new Response(JSON.stringify({ error: contractError }), {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      // R48: cap the batch (parity with the backend @ArrayMaxSize) — an unbounded
      // array runs thousands of sequential account-creates, exceeds the edge
      // function's wall-clock limit mid-loop, partially commits, and wedges the
      // idempotency key (response persisted only AFTER the loop) for the 24h TTL.
      const rowLimit = bulkImportRowLimit(type);
      if (Array.isArray(data) && data.length > rowLimit) {
        return new Response(
          JSON.stringify({
            error:
              `Import exceeds the ${rowLimit}-row limit; split it into smaller files.`,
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

      // Execute does not trust a prior call to the optional validator. Validate the
      // complete batch before reserving or creating the first remote Auth identity,
      // so a malformed later row cannot strand effects from earlier rows.
      const validation = validateImportRows(type, data, tenantCalendarDay, {
        skipDuplicates: options.skip_duplicates,
      });
      if (!options.dry_run && validation.errors.length > 0) {
        return new Response(
          JSON.stringify({
            error: "Import validation failed",
            totalRows: data.length,
            ...validation,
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

      let scopedKey: string | null = null;

      const results = {
        created: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        errors: [] as { row: number; error: string }[],
        reconciliation_required: [] as {
          row: number;
          reconciliation_id: string;
          stage: string;
        }[],
      };
      // students/staff rows carry NOT-NULL organization_id (baseline). Resolve the
      // target organization ONCE up front (not per row), including dry-run: a
      // simulation may not claim a row is creatable in an absent/unauthorized org.
      //
      // F1147: this used to be "the tenant's oldest organization", which silently
      // filed a whole roster under the wrong school in any multi-school tenant.
      // The caller now names the organization (or it is derived only when
      // unambiguous), it must live in their tenant, be active, and be inside their
      // own organization scope.
      let organizationId: string | null = null;
      if (type === "students" || type === "staff") {
        const resolution = await resolveImportOrganization(supabase, {
          tenantId,
          requestedOrganizationId: readRequestedOrganizationId(body),
          callerRoles: callerRoles ?? [],
        });
        organizationId = resolution.ok ? resolution.organizationId : null;
        if (organizationId === null) {
          const refusal = organizationRefusal(resolution);
          // The durable key is reserved only after this deterministic refusal,
          // so there is no in-flight claim to release here.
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

      if (options.dry_run) {
        return new Response(
          JSON.stringify({
            success: validation.errors.length === 0,
            dryRun: true,
            totalRows: data.length,
            wouldCreate: validation.validRows,
            wouldFail: validation.invalidRows,
            errors: validation.errors,
            warnings: validation.warnings,
          }),
          {
            status: 200,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      // INV-CONTRACT-020: Edge owns batching and transport only. Require the
      // canonical API before reserving a write or starting any Auth/domain
      // effect, then forward the already-verified caller JWT to NestJS.
      const authorization = req.headers.get("Authorization") ?? "";
      const backendUrl = Deno.env.get("BACKEND_URL") ?? "";
      if (!authorization || !backendUrl) {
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

      // Reserve only after every deterministic refusal and destination check, but
      // before the first row effect. The digest binds the complete effect: tenant,
      // type, mapping, resolved organization, and normalized row payload.
      if (idempotencyKey) {
        const candidate = await buildIdempotencyKey(
          tenantId,
          idempotencyKey,
          type,
          mapping,
          organizationId,
        );
        const effectFingerprint = await buildIdempotencyFingerprint(
          type,
          mapping,
          organizationId,
          {
            rows: data,
            options: {
              skip_duplicates: options.skip_duplicates,
              update_existing: options.update_existing,
            },
          },
        );
        const effectPath = idempotencyEffectPath(
          new URL(req.url).pathname,
          effectFingerprint,
        );
        const outcome = await reserveIdempotency(
          {
            insert: async (record) => ({
              error:
                (await supabase.from("idempotency_keys").insert(record)).error,
            }),
            select: async (key) =>
              await supabase
                .from("idempotency_keys")
                .select("path, response, status_code, created_at")
                .eq("key", key)
                .maybeSingle(),
            deleteInFlight: deleteInFlightKey(supabase),
          },
          {
            key: candidate,
            method: req.method,
            path: effectPath,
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
        if (outcome.status === "conflict") {
          return new Response(
            JSON.stringify({
              error: "Idempotency key was already used for a different import",
              code: "IDEMPOTENCY_KEY_REUSED",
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
              reconciliation_id: candidate,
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

      // From this point onward, an exception or runtime kill may follow a
      // committed row. Never delete the response-null claim automatically.
      reservationCanBeReleased = false;

      // Process based on type
      for (let i = 0; i < data.length; i++) {
        const row = data[i];

        try {
          switch (type) {
            case "students":
              await importStudent(
                row,
                organizationId!,
                tenantCalendarDay,
                {
                  backendUrl,
                  authorization,
                  operationKey: `${scopedKey}:students:${i}`,
                },
              );
              results.created++;
              break;
            case "staff":
              await importStaff(
                row,
                organizationId!,
                tenantCalendarDay,
                callerRoleRows,
                {
                  backendUrl,
                  authorization,
                  operationKey: `${scopedKey}:staff:${i}`,
                },
              );
              results.created++;
              break;
            case "parents":
              await importParent(
                row,
                callerRoleRows,
                {
                  backendUrl,
                  authorization,
                  operationKey: `${scopedKey}:parents:${i}`,
                },
              );
              results.created++;
              break;
          }
        } catch (error) {
          if (
            error instanceof CanonicalProvisioningReconciliationRequired
          ) {
            results.reconciliation_required.push({
              row: i + 2,
              reconciliation_id: error.reconciliationId,
              stage: error.stage,
            });
            continue;
          }
          results.failed++;
          console.error(`Import row ${i + 2} failed:`, error);
          results.errors.push({
            row: i + 2,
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
          status: results.reconciliation_required.length > 0
            ? "pending_reconciliation"
            : results.failed === 0
            ? "success"
            : "partial",
          changes: {
            idempotency_key: idempotencyKey,
            total_rows: data.length,
            created: results.created,
            updated: results.updated,
            failed: results.failed,
            errors: results.errors,
            reconciliation_required: results.reconciliation_required,
          },
        });
      if (logError) {
        console.warn(`audit_logs write failed: ${logError.message}`);
      }

      const responseStatus = results.reconciliation_required.length > 0
        ? 202
        : 200;
      const responseBody = {
        success: results.failed === 0 &&
          results.reconciliation_required.length === 0,
        provisioning_status: results.reconciliation_required.length > 0
          ? "pending_reconciliation"
          : "completed",
        ...results,
      };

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
            status_code: responseStatus,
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
          const failure = importCompletionFailure(responseBody);
          return new Response(
            JSON.stringify(failure.body),
            {
              status: failure.status,
              headers: {
                ...corsHeaders(req.headers.get("origin")),
                "Content-Type": "application/json",
              },
            },
          );
        } else {
          releaseReservation = null;
        }
      }

      return new Response(
        JSON.stringify(responseBody),
        {
          status: responseStatus,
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
          console.error(
            "Idempotency reservation release failed:",
            releaseError,
          );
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
  };
}

export const handleBulkImportExecute = createBulkImportExecuteHandler();

if (import.meta.main) {
  serve(handleBulkImportExecute);
}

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
  return s && isStrictIsoDate(s) ? s : null;
}

async function importStudent(
  row: Record<string, unknown>,
  organizationId: string,
  tenantCalendarDay: string,
  canonical: CanonicalProvisioningContext,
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
  if (dateOfBirth > tenantCalendarDay) {
    throw new Error("date_of_birth cannot be in the future");
  }
  if (!gender) throw new Error("gender is required");

  const guardian = importedStudentGuardianFields(row);
  const guardianName = resolvePersonName({
    full_name: guardian.guardian_name,
  });
  const studentData: Record<string, unknown> = {
    first_name: firstName,
    last_name: lastName,
    admission_number: str(row.admission_number) ?? generateAdmissionNumber(),
    date_of_birth: dateOfBirth,
    gender,
    enrollment_date: resolveOptionalImportDate(
      row.enrollment_date,
      tenantCalendarDay,
      "enrollment_date",
    ),
    organization_id: organizationId,
    ...(guardianName.firstName
      ? {
        guardian_first_name: guardianName.firstName,
        guardian_last_name: guardianName.lastName || guardianName.firstName,
      }
      : {}),
    ...(guardian.guardian_phone
      ? { guardian_phone: guardian.guardian_phone }
      : {}),
    ...(guardian.guardian_email
      ? { guardian_email: guardian.guardian_email }
      : {}),
    ...(guardian.guardian_relationship
      ? { guardian_relationship: guardian.guardian_relationship }
      : {}),
  };
  await invokeCanonicalProvisioning(
    "students/import-row",
    studentData,
    canonical,
  );
}

async function importStaff(
  row: Record<string, unknown>,
  organizationId: string,
  tenantCalendarDay: string,
  callerRoleRows: ReadonlyArray<ScopedProvisioningRoleRow>,
  canonical: CanonicalProvisioningContext,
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

  const dateOfBirth = isoDate(row.date_of_birth);
  const gender = str(row.gender);
  const phone = str(row.phone);
  if (!dateOfBirth) throw new Error("date_of_birth is required");
  if (!gender) throw new Error("gender is required");
  if (!phone) throw new Error("phone is required");
  // Resolve every deterministic field before the first remote Auth effect.
  const hireDate = resolveOptionalImportDate(
    row.hire_date,
    tenantCalendarDay,
    "hire_date",
  );
  const employeeType = str(row.employee_type);
  await invokeCanonicalProvisioning(
    "staff",
    {
      fullName,
      email,
      role: targetRole,
      organizationId,
      phone,
      staffNumber: str(row.staff_number) ?? str(row.employee_id) ?? undefined,
      hireDate,
      designation: str(row.designation) ?? targetRole,
      department: importedStaffDepartment(row) ?? undefined,
      employeeType: employeeType === "permanent"
        ? "full_time"
        : employeeType ?? "full_time",
      dateOfBirth,
      gender,
    },
    canonical,
  );
}

async function importParent(
  row: Record<string, unknown>,
  callerRoleRows: ReadonlyArray<ScopedProvisioningRoleRow>,
  canonical: CanonicalProvisioningContext,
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
  const linkInput = requireParentLinkInput(row);
  await invokeCanonicalProvisioning(
    "guardians/import-link",
    {
      email,
      first_name: linkInput.firstName,
      last_name: linkInput.lastName || linkInput.firstName,
      phone: linkInput.phone,
      admission_number: linkInput.admissionNumber,
      relationship: linkInput.relationship,
    },
    canonical,
  );
}

function generateAdmissionNumber(): string {
  return `ADM${Date.now().toString(36).toUpperCase()}`;
}
