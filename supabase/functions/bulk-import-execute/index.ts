// Edge Function: Bulk Import Execute
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canInviteRole } from "../_shared/invitation-roles.ts";

interface ImportRequest {
  data: Record<string, unknown>[];
  type: "students" | "staff" | "parents" | "grades" | "fees";
  options?: {
    skip_duplicates?: boolean;
    update_existing?: boolean;
    dry_run?: boolean;
  };
}

serve(async (req: Request) => {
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
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id, role")
      .eq("id", user.id)
      .single();
    if (!profile?.tenant_id) {
      return new Response(JSON.stringify({ error: "No tenant context" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Caller-authority gate (R7-12): this function runs under the service-role
    // key (RLS bypassed) and mass-provisions auth accounts/roles, so the
    // in-code role check is the only authZ backstop. Only management-tier-or-
    // above accounts may run any import; end users (parent/student) and weaker
    // support staff are denied outright. We probe the lowest creatable role
    // (student) — if the caller cannot grant even that, they cannot import.
    const baselineGate = canInviteRole(profile.role, "student");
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

    const body: ImportRequest = await req.json();
    const { data, type, options = {} } = body;

    if (!data || !Array.isArray(data) || !type) {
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

    const results = {
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      errors: [] as { row: number; error: string }[],
    };

    // Cross-tenant IDOR guard: grade/fee rows carry client-supplied FK ids
    // (student_id, subject_id, exam_id). This function runs under the
    // service-role key (RLS bypassed), so nothing else proves those ids belong
    // to the caller's tenant — a management-tier caller could otherwise stamp
    // their own tenant_id onto a grade/fee that references a FOREIGN student.
    // Mirror backend/src/grades/grades-tenant-guard.ts: resolve every distinct
    // FK against the caller's tenant in ONE batched lookup per table, build
    // in-tenant Sets, then reject any row that references a foreign id (the
    // per-row catch records the failure). Done once up front, not per row.
    // Skipped on dry_run, which only counts rows and writes nothing.
    const tenantRefs: TenantRefs = options.dry_run
      ? { studentIds: new Set(), subjectIds: new Set(), examIds: new Set() }
      : await resolveTenantRefs(supabase, profile.tenant_id, type, data);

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
            await importStudent(supabase, row, profile.tenant_id, options);
            results.created++;
            break;
          case "staff":
            await importStaff(
              supabase,
              row,
              profile.tenant_id,
              profile.role,
              options,
            );
            results.created++;
            break;
          case "parents":
            await importParent(
              supabase,
              row,
              profile.tenant_id,
              profile.role,
              options,
            );
            results.created++;
            break;
          case "grades":
            await importGrade(supabase, row, profile.tenant_id, tenantRefs);
            results.created++;
            break;
          case "fees":
            await importFee(supabase, row, profile.tenant_id, tenantRefs);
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
    // R58: the Supabase query builder has no `.catch` (it returns { error }, it
    // does not reject), so the prior `.catch(() => {})` was a type error and did
    // not actually swallow anything; await it and ignore the result instead.
    const { error: logError } = await supabase
      .from("import_logs")
      .insert({
        tenant_id: profile.tenant_id,
        user_id: user.id,
        type,
        total_rows: data.length,
        created: results.created,
        updated: results.updated,
        failed: results.failed,
        errors: results.errors,
      });
    if (logError) {
      console.warn(`import_logs write failed: ${logError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: results.failed === 0,
        ...results,
      }),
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

interface ImportOptions {
  skip_duplicates?: boolean;
  update_existing?: boolean;
  dry_run?: boolean;
}

/**
 * In-tenant FK allow-lists for the grade/fee import paths. Each Set holds only
 * the ids that were confirmed to belong to the caller's tenant; a referenced id
 * absent from the relevant Set is foreign and must be rejected before insert.
 */
interface TenantRefs {
  studentIds: Set<string>;
  subjectIds: Set<string>;
  examIds: Set<string>;
}

/** Distinct, defined string ids pulled from `field` across all rows. */
function distinctIds(
  rows: Record<string, unknown>[],
  field: string,
): string[] {
  const ids = new Set<string>();
  for (const row of rows) {
    const value = row[field];
    if (typeof value === "string" && value.length > 0) ids.add(value);
  }
  return [...ids];
}

/**
 * One tenant-scoped lookup per table: returns the subset of `ids` that exist in
 * `table` within `tenantId` (deleted_at null for user-facing rows). Built into
 * a Set so the per-row check is O(1) and no foreign id can slip through.
 */
async function inTenantIds(
  supabase: SupabaseClient,
  table: string,
  tenantId: string,
  ids: string[],
  filterDeleted: boolean,
): Promise<Set<string>> {
  if (ids.length === 0) return new Set<string>();
  let query = supabase
    .from(table)
    .select("id")
    .eq("tenant_id", tenantId)
    .in("id", ids);
  if (filterDeleted) query = query.is("deleted_at", null);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((r: { id: string }) => r.id));
}

/**
 * Batched, tenant-scoped resolution of every client-supplied FK referenced by a
 * grade/fee import. Returns empty Sets for non-grade/fee imports (no FK ids on
 * those rows). Mirrors the backend grades-tenant-guard batched-Set strategy.
 */
async function resolveTenantRefs(
  supabase: SupabaseClient,
  tenantId: string,
  type: ImportRequest["type"],
  data: Record<string, unknown>[],
): Promise<TenantRefs> {
  if (type === "grades") {
    return {
      studentIds: await inTenantIds(
        supabase,
        "students",
        tenantId,
        distinctIds(data, "student_id"),
        true,
      ),
      subjectIds: await inTenantIds(
        supabase,
        "subjects",
        tenantId,
        distinctIds(data, "subject_id"),
        false,
      ),
      examIds: await inTenantIds(
        supabase,
        "exams",
        tenantId,
        distinctIds(data, "exam_id"),
        false,
      ),
    };
  }
  if (type === "fees") {
    return {
      studentIds: await inTenantIds(
        supabase,
        "students",
        tenantId,
        distinctIds(data, "student_id"),
        true,
      ),
      subjectIds: new Set<string>(),
      examIds: new Set<string>(),
    };
  }
  return {
    studentIds: new Set<string>(),
    subjectIds: new Set<string>(),
    examIds: new Set<string>(),
  };
}

async function importStudent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  _options: ImportOptions,
) {
  const studentData = {
    tenant_id: tenantId,
    first_name: row.first_name,
    last_name: row.last_name,
    admission_number: row.admission_number || generateAdmissionNumber(),
    date_of_birth: row.date_of_birth || null,
    gender: row.gender || null,
    status: "active",
  };

  const { error } = await supabase.from("students").insert(studentData);
  if (error) throw new Error(error.message);
}

async function importStaff(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  callerRole: string | null | undefined,
  _options: ImportOptions,
) {
  // Per-row role gate (R7-12): the caller may only mint a staff role whose
  // authority is <= their own. Fails closed (canInviteRole) on an unknown or
  // higher-authority target, blocking same-tenant vertical escalation.
  const targetRole = (row.role as string) || "teacher";
  const roleGate = canInviteRole(callerRole, targetRole);
  if (!roleGate.ok) {
    throw new Error(roleGate.reason || "Not permitted to assign this role");
  }

  // Create auth user first
  const { data: authUser, error: authError } = await supabase.auth.admin
    .createUser({
      email: row.email as string,
      password: generateTempPassword(),
      email_confirm: false,
    });

  if (authError) throw new Error(authError.message);

  // Create profile. R58: the Supabase client returns { error } on a failed
  // insert instead of throwing, so an unchecked insert would leave the
  // already-created (loginable) auth account orphaned AND still be tallied as a
  // successful create. Check { error } and throw (mirrors importStudent + the
  // gdpr-delete-data R9-21 pattern) so the per-row catch records a failure.
  const { error: profileError } = await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email: row.email,
    first_name: row.first_name,
    last_name: row.last_name,
    role: targetRole,
    is_active: true,
  });
  if (profileError) throw new Error(profileError.message);

  // Create staff record
  const { error: staffError } = await supabase.from("staff").insert({
    profile_id: authUser.user.id,
    tenant_id: tenantId,
    employee_id: row.employee_id || null,
    department_id: row.department || null,
  });
  if (staffError) throw new Error(staffError.message);
}

async function importParent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  callerRole: string | null | undefined,
  _options: ImportOptions,
) {
  // Per-row role gate (R7-12): parents sit at the lowest creatable tier, but we
  // still verify the caller has the authority to provision accounts at all
  // (fails closed for non-management callers who somehow reach this path).
  const roleGate = canInviteRole(callerRole, "parent");
  if (!roleGate.ok) {
    throw new Error(
      roleGate.reason || "Not permitted to create parent accounts",
    );
  }

  const { data: authUser, error: authError } = await supabase.auth.admin
    .createUser({
      email: row.email as string,
      password: generateTempPassword(),
      email_confirm: false,
    });

  if (authError) throw new Error(authError.message);

  // R58: check { error } so a failed profile insert does not leave the
  // already-created auth account orphaned + falsely counted as a success.
  const { error: parentProfileError } = await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email: row.email,
    first_name: row.first_name,
    last_name: row.last_name,
    role: "parent",
    phone: row.phone || null,
    is_active: true,
  });
  if (parentProfileError) throw new Error(parentProfileError.message);
}

async function importGrade(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  refs: TenantRefs,
) {
  // Cross-tenant IDOR guard: every client-supplied FK must belong to the
  // caller's tenant (pre-resolved in resolveTenantRefs). Reject foreign ids so
  // the grade row cannot be stamped with the caller's tenant_id while pointing
  // at another tenant's student/subject/exam. Mirrors grades-tenant-guard.ts.
  assertInTenant(refs.studentIds, row.student_id, "student");
  assertInTenant(refs.subjectIds, row.subject_id, "subject");
  if (row.exam_id) assertInTenant(refs.examIds, row.exam_id, "exam");

  // R58: check { error } so a failed insert is not counted as a created row.
  const { error: gradeError } = await supabase.from("grades").insert({
    tenant_id: tenantId,
    student_id: row.student_id,
    subject_id: row.subject_id,
    exam_id: row.exam_id || null,
    score: row.score,
    grade: row.grade || null,
    remarks: row.remarks || null,
  });
  if (gradeError) throw new Error(gradeError.message);
}

async function importFee(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  refs: TenantRefs,
) {
  // Cross-tenant IDOR guard: the client-supplied student_id must belong to the
  // caller's tenant (pre-resolved in resolveTenantRefs) before a fee can be
  // raised against it. Mirrors grades-tenant-guard.ts.
  assertInTenant(refs.studentIds, row.student_id, "student");

  // R58: check { error } so a failed insert is not counted as a created row.
  const { error: feeError } = await supabase.from("fee_items").insert({
    tenant_id: tenantId,
    student_id: row.student_id,
    amount: row.amount,
    fee_type: row.fee_type,
    due_date: row.due_date || null,
    description: row.description || null,
    status: "pending",
  });
  if (feeError) throw new Error(feeError.message);
}

/**
 * Reject a client-supplied FK id that is not in the caller's tenant allow-list.
 * Throws so the per-row catch tallies a failure (never a silent skip). Also
 * rejects a missing/non-string id outright — a grade/fee with no student is
 * invalid and must not be inserted.
 */
function assertInTenant(
  allowed: Set<string>,
  id: unknown,
  label: string,
): void {
  if (typeof id !== "string" || !allowed.has(id)) {
    throw new Error(`${label} not in tenant`);
  }
}

function generateAdmissionNumber(): string {
  return `ADM${Date.now().toString(36).toUpperCase()}`;
}

// Generate an initial account password with a CSPRNG (R7-13). The old
// Math.random-based generator was V8's non-cryptographic xorshift128+ PRNG:
// its state is recoverable from a
// handful of outputs, so an attacker who saw one generated password (e.g. their
// own imported account) could predict others in the same batch and take them
// over (email_confirm:false makes the account immediately loginable). This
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
