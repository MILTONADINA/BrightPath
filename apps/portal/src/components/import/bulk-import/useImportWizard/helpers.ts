/**
 * Import wizard - pure helpers (no React hooks)
 */

import { downloadBlob } from "@/lib/utils/download";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import type {
  EntityType,
  FieldMapping,
  ValidationResult,
} from "../importTypes";
import {
  REQUIRED_FIELDS,
  OPTIONAL_FIELDS,
  FIELD_ALIASES,
} from "../importTypes";

export function buildAutoMapping(
  entityType: EntityType,
  detectedHeaders: string[]
): FieldMapping {
  const autoMapping: FieldMapping = {};

  const allFields = [
    ...REQUIRED_FIELDS[entityType],
    ...OPTIONAL_FIELDS[entityType],
  ];
  allFields.forEach((field) => {
    const normalized = field.toLowerCase().replace(/_/g, " ");
    const match = detectedHeaders.find((h) => {
      const hNorm = h.toLowerCase();
      if (hNorm === normalized || hNorm.replace(/\s+/g, "_") === field) return true;
      return FIELD_ALIASES[field]?.some((alias) => hNorm === alias.toLowerCase());
    });
    if (match) autoMapping[field] = match;
  });

  return autoMapping;
}

export function mapRowsWithFieldMapping(
  rows: Record<string, unknown>[],
  mapping: FieldMapping
): Record<string, unknown>[] {
  return rows.map((row) => {
    const mapped: Record<string, unknown> = {};
    Object.entries(mapping).forEach(([target, source]) => {
      mapped[target] = row[source];
    });
    return mapped;
  });
}

export function downloadImportTemplate(
  entityType: EntityType,
  onToast: (title: string, description: string) => void
) {
  const templates = {
    students:
      "full_name,admission_number,email,phone,date_of_birth,gender,guardian_name,guardian_phone,guardian_email,guardian_relationship\nJohn Doe,STU2025001,john@example.com,+254712345678,2010-01-15,male,Jane Doe,+254723456789,jane@example.com,Mother",
    staff:
      "full_name,role,email,phone,date_of_birth,gender,department_name,hire_date\nJohn Smith,teacher,john@school.com,+254712345678,1990-05-14,male,Mathematics,2025-01-01",
  };

  const blob = new Blob([templates[entityType]], { type: "text/csv" });
  downloadBlob(blob, `${entityType}_import_template.csv`);
  onToast("Template downloaded", `${entityType} template ready to use`);
}

export function buildErrorsCSV(
  validationResult: ValidationResult,
  rows: Record<string, unknown>[]
): string | null {
  if (!validationResult || validationResult.errors.length === 0) return null;

  const errorRowNums = new Set(validationResult.errors.map((e) => e.row));
  const failedRows = rows.filter((_, idx) => errorRowNums.has(idx + 2));

  const errorMap = new Map<number, typeof validationResult.errors>();
  validationResult.errors.forEach((err) => {
    if (!errorMap.has(err.row)) errorMap.set(err.row, []);
    errorMap.get(err.row)!.push(err);
  });

  const csvRows = failedRows.map((row, idx) => {
    const rowNum = Array.from(errorRowNums)[idx];
    const errors = errorMap.get(rowNum) || [];
    const errorDesc = errors.map((e) => `${e.field}: ${e.message}`).join("; ");
    return { _ERROR: errorDesc, ...row };
  });

  const csvHeaders = Object.keys(csvRows[0])
    .map((k) => `"${String(neutralizeSpreadsheetValue(k)).replace(/"/g, '""')}"`)
    .join(",");
  const csvData = csvRows
    .map((r) =>
      Object.values(r)
        .map(
          (v) =>
            `"${String(neutralizeSpreadsheetValue(v)).replace(/"/g, '""')}"`
        )
        .join(",")
    )
    .join("\n");
  return `${csvHeaders}\n${csvData}`;
}

/**
 * Release an import lock (used in error recovery after handleCommit fails).
 */
export async function safeReleaseLock(
  entityType: string,
  logError: (err: unknown) => void
) {
  try {
    const { getCurrentUserForImport, getTenantIdForUser, releaseImportLock } =
      await import("@/lib/api/imports");
    const user = await getCurrentUserForImport();
    if (user) {
      const tenantId = await getTenantIdForUser(user.id);
      if (tenantId) {
        await releaseImportLock(tenantId, entityType, user.id);
      }
    }
  } catch (error) {
    logError(error);
  }
}
