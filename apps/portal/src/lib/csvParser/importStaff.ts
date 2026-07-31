import * as dataOps from "@/lib/api/data-ops";
import { safeLogger, sanitizeErrorMessage } from "@/lib/pii-safe-logger";
import { z } from "zod";
import { staffCSVSchema } from "./schemas";
import { normalizeStaffRow } from "./normalizers";
import type { StaffCSVRow, ImportResult, ImportContext } from "./types";
import { isStaffRole } from "@/lib/constants/roles";

/**
 * Validate and import staff in bulk. POST /staff performs the complete
 * server-side provisioning transaction and sends the identity-service invite.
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
  };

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

  type PreparedRow = {
    rowNum: number;
    value: z.infer<typeof staffCSVSchema>;
    role: string;
    departmentName: string | null;
  };
  const preparedRows: PreparedRow[] = [];

  // Validate the whole file before any durable write. A malformed row must not
  // leave behind departments or a partially imported prefix of the file.
  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;
    const row = normalizeStaffRow(rawRow);
    try {
      const validationResult = staffCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.issues
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      const value = validationResult.data;
      const role = value.role.toLowerCase().trim();
      if (!isStaffRole(role)) {
        throw new Error(`Invalid staff role: ${value.role}`);
      }
      const rawDepartment = value.department_name?.trim() || "";
      const departmentNames = rawDepartment
        ? rawDepartment
          .split(",")
            .map((name) => name.trim())
            .filter(Boolean)
        : [];
      if (departmentNames.length > 1) {
        throw new Error(
          `Staff rows accept exactly one department (got: ${rawDepartment})`,
        );
      }
      preparedRows.push({
        rowNum,
        value,
        role,
        departmentName: departmentNames[0] ?? null,
      });
    } catch (error: unknown) {
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: {
          full_name: "[REDACTED]",
          email: "[REDACTED]",
          role: row.role || "[REDACTED]",
        } as Partial<StaffCSVRow>,
      });
    }
  }

  if (result.failed > 0) {
    safeLogger.logMetrics({
      action: "bulk_staff_import_complete",
      success: result.success,
      failed: result.failed,
      errorCount: result.errors.length,
    });
    return result;
  }

  const departmentIds = new Map<string, string>();
  const referencedDepartments = preparedRows
    .map((row) => row.departmentName)
    .filter((name): name is string => name !== null);
  for (const name of new Set(referencedDepartments)) {
    const department = await dataOps.findDepartmentByName(context.schoolId, name);
    if (!department) {
      for (const row of preparedRows.filter(
        (candidate) => candidate.departmentName?.toLowerCase() === name.toLowerCase(),
      )) {
        result.failed++;
        result.errors.push({
          row: row.rowNum,
          error: `Department not found: ${name}`,
          data: {
            full_name: "[REDACTED]",
            email: "[REDACTED]",
            role: row.role,
          } as Partial<StaffCSVRow>,
        });
      }
    } else {
      departmentIds.set(name.toLowerCase(), department.id);
    }
  }

  // A missing reference is also a whole-file preflight failure. No staff have
  // been provisioned yet, so correcting the CSV and retrying is safe.
  if (result.failed > 0) {
    safeLogger.logMetrics({
      action: "bulk_staff_import_complete",
      success: result.success,
      failed: result.failed,
      errorCount: result.errors.length,
    });
    return result;
  }

  for (let i = 0; i < preparedRows.length; i++) {
    const { rowNum, value, role, departmentName } = preparedRows[i];
    safeLogger.logRow(rowNum, "processing");
    try {
      const departmentId = departmentName
        ? departmentIds.get(departmentName.toLowerCase()) ?? null
        : null;
      try {
        const creation = await dataOps.createStaffMemberAtomic({
          p_full_name: value.full_name,
          p_email: value.email,
          p_phone: value.phone || "",
          p_role: role,
          p_department_id: departmentId,
          p_hire_date: value.hire_date,
        });
        if (!creation.success) {
          throw new Error(creation.error || "Failed to create staff");
        }
      } catch (dbError: unknown) {
        safeLogger.logRow(rowNum, "error", "Staff creation failed");
        throw new Error(sanitizeErrorMessage(dbError));
      }
      result.success++;
      safeLogger.logRow(rowNum, "success", "Staff created and invited");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: {
          full_name: "[REDACTED]",
          email: "[REDACTED]",
          role,
        } as Partial<StaffCSVRow>,
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / preparedRows.length) * 100);
      onProgress(progress, i + 1, preparedRows.length);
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
