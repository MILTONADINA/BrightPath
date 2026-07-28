import { createInvitation } from "@/lib/api/invitations";
import * as dataOps from "@/lib/api/data-ops";
import { safeLogger, sanitizeErrorMessage } from "@/lib/pii-safe-logger";
import { z } from "zod";
import { studentCSVSchema } from "./schemas";
import { normalizeStudentRow } from "./normalizers";
import type { StudentCSVRow, ImportResult, ImportContext } from "./types";

/**
 * Validate and import students in bulk
 */
export async function bulkImportStudents(
  data: Array<Record<string, unknown> & { _rowNumber?: number }>,
  context: ImportContext,
  onProgress?: (progress: number, current: number, total: number) => void
): Promise<ImportResult> {
  safeLogger.logMetrics({
    action: "bulk_student_import_start",
    totalRows: data.length,
  });

  const result: ImportResult = {
    success: 0,
    failed: 0,
    errors: [],
  };

  safeLogger.log("Auth check complete (context provided)");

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

  // Check student quota for the number of students being imported
  const studentQuotaCheck = await checkQuotaAvailable(
    context.tenantId,
    "max_students",
    data.length
  );
  if (!studentQuotaCheck.allowed) {
    throw new Error(
      studentQuotaCheck.reason ||
        `Cannot import ${data.length} students. Student limit reached. Please upgrade your plan.`
    );
  }

  for (let i = 0; i < data.length; i++) {
    const rawRow = data[i];
    const rowNum = rawRow._rowNumber || i + 2;

    // Normalize the row to handle different header variations
    const row = normalizeStudentRow(rawRow);

    safeLogger.logRow(rowNum, "processing");

    let validatedRow: z.infer<typeof studentCSVSchema> | null = null;

    try {
      // Validate with Zod schema
      const validationResult = studentCSVSchema.safeParse(row);
      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((e) => `${e.path.join(".")}: ${e.message}`)
          .join("; ");
        throw new Error(`Validation failed: ${errors}`);
      }
      validatedRow = validationResult.data;

      safeLogger.logRow(rowNum, "processing", "Creating profile");
      // Call RPC function via service layer
      try {
        await dataOps.createStudentWithProfile({
          p_full_name: validatedRow.full_name,
          p_email:
            (validatedRow.email && validatedRow.email.trim()) ||
            `${validatedRow.admission_number}@students.local`,
          p_phone: validatedRow.phone || "",
          p_date_of_birth: validatedRow.date_of_birth || null,
          p_gender: validatedRow.gender || "male",
          p_admission_number: validatedRow.admission_number,
          p_admission_date:
            validatedRow.admission_date ||
            new Date().toISOString().split("T")[0],
          p_guardian_name: validatedRow.guardian_name || "",
          p_guardian_phone: validatedRow.guardian_phone || "",
          p_guardian_email: validatedRow.guardian_email || "",
          p_guardian_relationship: validatedRow.guardian_relationship || "",
          p_medical_info: validatedRow.medical_info || null,
        });
      } catch (error: unknown) {
        safeLogger.logRow(rowNum, "error", "RPC failed");

        const errMessage = error instanceof Error ? error.message : String(error);

        // Provide user-friendly error messages
        if (
          errMessage.includes("foreign key") &&
          errMessage.includes("school_id")
        ) {
          throw new Error(
            "School context missing. Please ensure you have a school assigned."
          );
        } else if (
          errMessage.includes("duplicate key") &&
          errMessage.includes("admission_number")
        ) {
          throw new Error(`Admission number already exists.`);
        } else if (
          errMessage.includes("duplicate key") &&
          errMessage.includes("email")
        ) {
          throw new Error(`Email already exists.`);
        } else {
          throw new Error(sanitizeErrorMessage(error));
        }
      }

      safeLogger.logRow(rowNum, "success", "Profile created");

      // Step 2: Create an invitation only when it can be redeemed. A phone-only
      // row still imports the student, but Supabase password auth cannot activate
      // its invitation until the backend owns username-only identity creation.
      if (validatedRow.email) {
        const username = validatedRow.admission_number
          .toLowerCase()
          .replace(/\s+/g, ".");
        safeLogger.logRow(rowNum, "processing", "Creating invitation");

        const inviteResult = await createInvitation({
          username,
          display_name: validatedRow.full_name,
          email: validatedRow.email,
          phone: validatedRow.phone || undefined,
          role: "student",
          tenant_note: `Bulk imported on ${new Date().toLocaleDateString()}`,
        });

        if (!inviteResult.success) {
          safeLogger.logRow(rowNum, "error", "Invitation failed");
          // Log warning but don't fail the student import
        }
      } else if (validatedRow.phone) {
        safeLogger.logRow(
          rowNum,
          "error",
          "Invitation skipped: a valid email is required for account activation",
        );
      }

      result.success++;
      safeLogger.logRow(rowNum, "success");
    } catch (error: unknown) {
      safeLogger.logRow(rowNum, "error", sanitizeErrorMessage(error));
      result.failed++;
      result.errors.push({
        row: rowNum,
        error: sanitizeErrorMessage(error),
        data: { full_name: "[REDACTED]", admission_number: "[REDACTED]" } as unknown as Partial<StudentCSVRow>,
      });
    }

    // Report progress
    if (onProgress) {
      const progress = Math.round(((i + 1) / data.length) * 100);
      onProgress(progress, i + 1, data.length);
    }
  }

  safeLogger.logMetrics({
    action: "bulk_student_import_complete",
    success: result.success,
    failed: result.failed,
    errorCount: result.errors.length,
  });
  return result;
}
