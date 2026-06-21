// Edge Function: Bulk Import Execute
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { canInviteRole, getRoleLevel } from "../_shared/invitation-roles.ts";
import {
  validateFeeAmount,
  validateGradeScore,
} from "../_shared/import-bounds.ts";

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

    // Resolve the caller's tenant from `profiles`. The profiles table has NO
    // `role` column — the canonical role source is `user_roles` (mirrors the
    // sibling generate-subscription-invoice / bulk-create-users functions).
    // Selecting profiles.role errors in PostgREST and would 403 EVERY legitimate
    // caller, leaving this import permanently dead, so we select tenant_id only.
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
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
    const tenantId = profile.tenant_id as string;

    // Resolve the caller's highest-authority role from the canonical user_roles
    // table, scoped to their tenant. This function runs under the service-role
    // key (RLS bypassed), so this in-code check is the only authZ backstop.
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", tenantId);

    const callerRole = (callerRoles ?? []).reduce<string | null>(
      (best, current) => {
        const role = typeof current.role === "string" ? current.role : null;
        if (!role) return best;
        if (best === null) return role;
        return getRoleLevel(role) < getRoleLevel(best) ? role : best;
      },
      null,
    );

    // Caller-authority gate (R7-12): this function runs under the service-role
    // key (RLS bypassed) and mass-provisions auth accounts/roles, so the
    // in-code role check is the only authZ backstop. Only management-tier-or-
    // above accounts may run any import; end users (parent/student) and weaker
    // support staff are denied outright. We probe the lowest creatable role
    // (student) — if the caller cannot grant even that, they cannot import.
    const baselineGate = canInviteRole(callerRole, "student");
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

    // students/staff rows carry NOT-NULL organization_id (baseline). Resolve the
    // caller's tenant organization ONCE up front (not per row). Skipped on
    // dry_run (writes nothing) and for grade/fee imports (no org column).
    const organizationId =
      !options.dry_run && (type === "students" || type === "staff")
        ? await resolveOrganizationId(supabase, tenantId)
        : null;
    if (organizationId === null && !options.dry_run &&
      (type === "students" || type === "staff")) {
      return new Response(
        JSON.stringify({ error: "No organization for tenant" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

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
      : await resolveTenantRefs(supabase, tenantId, type, data);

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
            await importStudent(supabase, row, tenantId, organizationId!);
            results.created++;
            break;
          case "staff":
            await importStaff(
              supabase,
              row,
              tenantId,
              organizationId!,
              callerRole,
            );
            results.created++;
            break;
          case "parents":
            await importParent(supabase, row, tenantId, callerRole);
            results.created++;
            break;
          case "grades":
            await importGrade(supabase, row, tenantId, tenantRefs);
            results.created++;
            break;
          case "fees":
            await importFee(supabase, row, tenantId, tenantRefs);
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
        tenant_id: tenantId,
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

/**
 * Resolve the (single) organization for a tenant. students/staff both carry a
 * NOT-NULL organization_id (baseline), so every imported student/staff row must
 * be stamped with a real org. Returns null when the tenant has no organization,
 * which the caller turns into a 400 (an import with no org cannot succeed).
 */
async function resolveOrganizationId(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("organizations")
    .select("id")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.id as string) ?? null;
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

/** Coerce a row value to a non-empty trimmed string, or null. */
function str(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  return null;
}

async function importStudent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  organizationId: string,
) {
  // students carries NOT-NULL first_name/last_name/date_of_birth/gender/
  // admission_number/enrollment_date/organization_id and uses `current_status`
  // (there is NO `status` column — writing it errors every row). Fail closed on
  // a missing required value so the per-row catch records the failure rather
  // than hitting a DB constraint violation with an opaque message.
  const firstName = str(row.first_name);
  const lastName = str(row.last_name);
  const dateOfBirth = str(row.date_of_birth);
  const gender = str(row.gender);
  if (!firstName || !lastName) {
    throw new Error("first_name and last_name are required");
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
    enrollment_date: str(row.enrollment_date) ?? todayDate(),
    current_status: "active",
  };

  const { error } = await supabase.from("students").insert(studentData);
  if (error) throw new Error(error.message);
}

async function importStaff(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  organizationId: string,
  callerRole: string | null | undefined,
) {
  // Per-row role gate (R7-12): the caller may only mint a staff role whose
  // authority is <= their own. Fails closed (canInviteRole) on an unknown or
  // higher-authority target, blocking same-tenant vertical escalation.
  const targetRole = str(row.role) ?? "teacher";
  const roleGate = canInviteRole(callerRole, targetRole);
  if (!roleGate.ok) {
    throw new Error(roleGate.reason || "Not permitted to assign this role");
  }

  const email = str(row.email);
  if (!email) throw new Error("email is required");
  const firstName = str(row.first_name);
  const lastName = str(row.last_name);
  const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
  if (!fullName) throw new Error("first_name or last_name is required");

  // staff carries NOT-NULL date_of_birth/gender/phone/hire_date plus
  // staff_number/employee_type/designation/organization_id/user_id — validate
  // up front so a constraint violation does not leave an orphaned auth account.
  const dateOfBirth = str(row.date_of_birth);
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
  const { error: profileError } = await supabase.from("profiles").insert({
    id: authUser.user.id,
    tenant_id: tenantId,
    email,
    full_name: fullName,
    gender,
    phone,
    status: "active",
  });
  if (profileError) {
    await supabase.auth.admin.deleteUser(authUser.user.id);
    throw new Error(profileError.message);
  }

  // Role lives in the canonical user_roles table, not on profiles.
  const { error: roleError } = await supabase.from("user_roles").insert({
    user_id: authUser.user.id,
    tenant_id: tenantId,
    role: targetRole,
  });
  if (roleError) {
    await supabase.from("profiles").delete().eq("id", authUser.user.id);
    await supabase.auth.admin.deleteUser(authUser.user.id);
    throw new Error(roleError.message);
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
    department: str(row.department),
    date_of_birth: dateOfBirth,
    gender,
    phone,
    hire_date: str(row.hire_date) ?? todayDate(),
  });
  if (staffError) {
    await supabase.from("user_roles").delete().eq("user_id", authUser.user.id);
    await supabase.from("profiles").delete().eq("id", authUser.user.id);
    await supabase.auth.admin.deleteUser(authUser.user.id);
    throw new Error(staffError.message);
  }
}

async function importParent(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  tenantId: string,
  callerRole: string | null | undefined,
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

  const email = str(row.email);
  if (!email) throw new Error("email is required");
  const fullName = [str(row.first_name), str(row.last_name)]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (!fullName) throw new Error("first_name or last_name is required");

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
    email,
    full_name: fullName,
    phone: str(row.phone),
    status: "active",
  });
  if (parentProfileError) {
    await supabase.auth.admin.deleteUser(authUser.user.id);
    throw new Error(parentProfileError.message);
  }

  // Role lives in the canonical user_roles table, not on profiles.
  const { error: roleError } = await supabase.from("user_roles").insert({
    user_id: authUser.user.id,
    tenant_id: tenantId,
    role: "parent",
  });
  if (roleError) {
    await supabase.from("profiles").delete().eq("id", authUser.user.id);
    await supabase.auth.admin.deleteUser(authUser.user.id);
    throw new Error(roleError.message);
  }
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

  // Domain-bound the score before insert. This service-role path bypasses RLS
  // and is the only backstop, so it must enforce the SAME [0, 1000] band the
  // online GradeEntryDto (@Min(0)/@Max(1000)) rejects — otherwise a negative or
  // absurd score (e.g. 99999) would silently persist. Throws per-row on failure.
  const score = validateGradeScore(row.score);

  // R58: check { error } so a failed insert is not counted as a created row.
  const { error: gradeError } = await supabase.from("grades").insert({
    tenant_id: tenantId,
    student_id: row.student_id,
    subject_id: row.subject_id,
    exam_id: row.exam_id || null,
    score,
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

  // Domain-bound the amount before insert. This service-role path bypasses RLS
  // and is the only backstop, so it enforces the SAME strictly-positive,
  // <= MONEY_MAX, <= 2-decimal money rules the online @Min(0.01)/@Max(10_000_000)
  // path rejects — otherwise a negative or absurd fee would silently persist.
  // Throws per-row on failure.
  const amount = validateFeeAmount(row.amount);

  // R58: check { error } so a failed insert is not counted as a created row.
  const { error: feeError } = await supabase.from("fee_items").insert({
    tenant_id: tenantId,
    student_id: row.student_id,
    amount,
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

function generateStaffNumber(): string {
  return `STF${Date.now().toString(36).toUpperCase()}`;
}

/** Today's date as YYYY-MM-DD (students/staff date columns are @db.Date). */
function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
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
