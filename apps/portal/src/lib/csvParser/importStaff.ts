import { createInvitation } from "@/lib/api/invitations";
import * as dataOps from "@/lib/api/data-ops";
import { safeLogger, sanitizeErrorMessage } from "@/lib/pii-safe-logger";
import { z } from "zod";
import { staffCSVSchema } from "./schemas";
import { normalizeStaffRow } from "./normalizers";
import type { StaffCSVRow, ImportResult, ImportContext } from "./types";

/**
 * Validate and import staff in bulk using new invitation system
 */
export async function bulkImportStaff(
  data: Array<Record<string, unknown> & { _rowNumber?: number }>,
  context: ImportContext,
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: [],
    credentials: [],
  };

  // Valid roles - must match app_role enum and AddStaffDialog
  const validRoles = [
    "admin",
    "principal",
    "teacher",
    "finance",
    "exam_officer",
    "hod",
  ];

  safeLogger.logMetrics({
    action: "bulk_staff_import_start",
    totalRows: data.length,
  });

  // Check bulk import quota before processing
  const { checkQuotaAvailable } = await import(
    "@/lib/entitlements/quotaService"
  );
  const bulkQuotaCheck = await checkQuotaAvailable(
    context.tenantId,
    "bulk_imports",
    1
  );
  if (!bulkQuotaCheck.allowed) {
    throw new Error(
      bulkQuotaCheck.reason ||
        "Bulk import quota exceeded. Please upgrade your plan."
    );
  }

  // Check staff quota for the number of staff being imported
  const staffQuotaCheck = await checkQuotaAvailable(
    context.tenantId,
    "max_staff",
    data.length
  );
  if (!staffQuotaCheck.allowed) {
    throw new Error(
      staffQuotaCheck.reason ||
        `Cannot import ${data.length} staff members. Staff limit reached. Please upgrade your plan.`
    );
  }

  // Build department cache and auto-create missing departments
  const deptCache: Record<string, string> = {};
  const uniqueDeptNames = Array.from(
    new Set(
      data
        .map((r) => (r.department_name || "").toString().trim())
        .filter(Boolean)
        .flatMap((name: string) =>
          name
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean)
        )
    )
  );

  for (const name of uniqueDeptNames) {
    // key is lower case name, value is ID
    const key = name.toLowerCase();

    // Check if we already have it in cache (unlikely unless duplicates in uniqueDeptNames due to case)
    if (deptCache[key]) continue;

    const deptId = await dataOps.ensureDepartmentExists(context.schoolId, name);
    if (deptId) {
      deptCache[key] = deptId;
    }
  }

  // Enforce single principal per school (existing roles or pending invites)
  const principalTaken = await dataOps.isPrincipalRoleTaken(context.tenantId, context.schoolId);
  let principalAssignedInThisImport = false;

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;

    // Normalize the row to handle different header variations
    const row = normalizeStaffRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    let validatedRow: z.infer<typeof staffCSVSchema> | null = null;

    try {
      // Validate with Zod schema
      const validationResult = staffCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      validatedRow = validationResult.data;

      // Validate role
      const normalizedRole = validatedRow.role.toLowerCase().trim();
      if (!validRoles.includes(normalizedRole)) {
        throw new Error(
          `Invalid role: ${
            validatedRow.role
          }. Must be one of: ${validRoles.join(", ")}`
        );
      }

      // Get department ID if specified
      let departmentId: string | null = null;
      const rawDept = (validatedRow.department_name || "").toString().trim();
      if (rawDept) {
        const names = rawDept
          .split(",")
          .map((s: string) => s.trim())
          .filter(Boolean);
        if (normalizedRole === "hod") {
          if (names.length !== 1) {
            throw new Error(
              `HOD must have exactly one department (got: ${rawDept})`
            );
          }
        }
        const first = names[0];
        if (first) {
          const key = first.toLowerCase();
          if (deptCache[key]) {
            departmentId = deptCache[key];
          } else {
            // Last resort lookup
            const deptId = await dataOps.ensureDepartmentExists(context.schoolId, first);
            departmentId = deptId;
          }
        }
      }

      // Enforce single principal
      if (normalizedRole === "principal") {
        if (principalTaken || principalAssignedInThisImport) {
          throw new Error(
            "A principal already exists or is pending for this school/tenant."
          );
        }
        principalAssignedInThisImport = true;
      }

      // Step 1: Create staff in DB first (DB-first approach)
      try {
        const result = await dataOps.createStaffMemberAtomic({
          p_full_name: validatedRow.full_name,
          p_email:
            validatedRow.email ||
            `${validatedRow.full_name
              .toLowerCase()
              .replace(/\s+/g, ".")}@temp.local`,
          p_phone: validatedRow.phone || "",
          p_role: normalizedRole,
          p_department_id: departmentId,
          p_hire_date:
            validatedRow.hire_date || new Date().toISOString().split("T")[0],
        });

        if (!result?.success) {
           throw new Error(result?.error || "Failed to create staff in database");
        }
      } catch (dbError: unknown) {
        safeLogger.logRow(rowNum, "error", "DB creation failed");
        throw new Error(sanitizeErrorMessage(dbError));
      }

      safeLogger.logRow(rowNum, "success", "Staff created");

      // Step 2: Optionally create invitation
      const username =
        validatedRow.username ||
        validatedRow.full_name
          .toLowerCase()
          .replace(/\s+/g, ".")
          .replace(/[^a-z0-9._-]/g, "");

      try {
        safeLogger.logRow(rowNum, "processing", "Creating invitation");
        const inviteResult = await createInvitation({
          username,
          display_name: validatedRow.full_name,
          email: validatedRow.email || undefined,
          phone: validatedRow.phone || undefined,
          role: normalizedRole,
          department_id: departmentId || undefined,
          tenant_note: `Imported from CSV on ${new Date().toLocaleDateString()}`,
        });

        if (inviteResult.success) {
          result.credentials!.push({
            email: validatedRow.email || username,
            name: validatedRow.full_name,
            temporaryPassword: inviteResult.tempPassword || "N/A",
          });
        } else {
          safeLogger.logRow(rowNum, "error", "Invitation failed");
        }
      } catch {
        safeLogger.logRow(rowNum, "error", "Invitation failed");
      }

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: {
          full_name: "[REDACTED]",
          email: "[REDACTED]",
          role: validatedRow?.role || "[REDACTED]",
        } as unknown as Partial<StaffCSVRow>,
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_staff_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}
