import * as dataOps from "@/lib/api/data-ops";
import {
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
} from "@/lib/exact-money";
import { safeLogger, sanitizeErrorMessage } from "@/lib/pii-safe-logger";
import { courseCSVSchema } from "./schemas";
import { normalizeCourseRow, normalizeFeeStructureRow } from "./normalizers";
import type { CourseCSVRow, ImportResult, ImportContext } from "./types";

/**
 * Validate and import courses in bulk
 */
export async function bulkImportCourses(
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
    action: "bulk_course_import_start",
    totalRows: data.length,
  });

  // Get or create programs and departments cache
  const programCache: Record<string, string> = {};
  const departmentCache: Record<string, string> = {};

  // Fetch existing programs
  const programs = await dataOps.getProgramsForSchool(context.schoolId);
  (programs as { id: string; name: string }[])?.forEach((p) => {
    programCache[p.name.toLowerCase()] = p.id;
  });

  // Fetch existing departments
  const departments = await dataOps.getDepartmentsForSchool(context.schoolId);
  (departments as { id: string; name: string }[])?.forEach((d) => {
    departmentCache[d.name.toLowerCase()] = d.id;
  });

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;
    const row = normalizeCourseRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    let validatedRow: ReturnType<typeof courseCSVSchema.safeParse>["data"] | null = null;

    try {
      // Validate with Zod schema
      const validationResult = courseCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.issues
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      validatedRow = validationResult.data;

      // Get or create program
      let programId: string | null = null;
      if (validatedRow.program) {
        const programKey = validatedRow.program.toLowerCase().trim();
        if (programCache[programKey]) {
          programId = programCache[programKey];
        } else {
          const newProgramId = await dataOps.ensureProgramExists(context.schoolId, validatedRow.program);
          if (newProgramId) {
            programId = newProgramId;
            programCache[programKey] = programId;
          }
        }
      }

      // Get or create department
      let departmentId: string | null = null;
      if (validatedRow.department) {
        const deptKey = validatedRow.department.toLowerCase().trim();
        if (departmentCache[deptKey]) {
          departmentId = departmentCache[deptKey];
        } else {
           const newDeptId = await dataOps.ensureDepartmentExists(context.schoolId, validatedRow.department);
           if (newDeptId) {
             departmentId = newDeptId;
             departmentCache[deptKey] = departmentId;
           }
        }
      }

      // Check if course already exists
      const exists = await dataOps.checkCourseExists(validatedRow.code.trim().toUpperCase());
      if (exists) {
        throw new Error(`Course with code ${validatedRow.code} already exists`);
      }

      // Create course
      await dataOps.createCourse({
        code: validatedRow.code.trim().toUpperCase(),
        name: validatedRow.name.trim(),
        program_id: programId,
        department_id: departmentId,
        credits: validatedRow.credits || null,
      });

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: {
          code: validatedRow?.code || "[REDACTED]",
          name: validatedRow?.name || "[REDACTED]",
        } as unknown as Partial<CourseCSVRow>,
      });
    }

    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100); // justified: row-count progress percentage; unrelated to course or fee money
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_course_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}

/**
 * Validate and import fee structures in bulk
 */
export async function bulkImportFeeStructures(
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
    action: "bulk_fee_structure_import_start",
    totalRows: data.length,
  });

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;
    const row = normalizeFeeStructureRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    try {
      if (!row.name || !row.amount) {
        throw new Error("Missing required fields: name, amount");
      }

      // The CSV cell is already text and CreateFeeProfileDto.amount is
      // @IsExactMoney, so it is never routed through a float: a cell the
      // ledger cannot hold exactly (a third decimal, an exponent, a negative)
      // fails the row instead of being silently rounded on the server.
      const amountMinorUnits = exactMoneyMinorUnits(row.amount);
      if (amountMinorUnits === null || amountMinorUnits <= 0n) {
        throw new Error(`Invalid amount: ${row.amount}`);
      }
      const amount = formatExactMoneyMinorUnits(amountMinorUnits);

      // Create fee profile (fee structure)
      await dataOps.createFeeProfile({
        tenant_id: context.tenantId,
        school_id: context.schoolId,
        name: row.name.trim(),
        description: row.description?.trim() || null,
        amount: amount,
        is_mandatory: row.is_mandatory ?? true,
      });

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: { name: row.name, amount: row.amount } as unknown as Partial<CourseCSVRow>,
      });
    }

    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100); // justified: row-count progress percentage; no monetary arithmetic follows
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_fee_structure_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}
