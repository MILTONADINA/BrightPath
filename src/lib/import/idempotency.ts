/**
 * Import idempotency helpers
 * Prevents duplicate imports using natural keys
 */

import { backendApi } from "@/lib/api/backendApi";

export interface ImportResult {
  created: number;
  updated: number;
  duplicates: number;
  failed: number;
  errors: Array<{ row: number; error: string; data?: Record<string, unknown> }>;
}

/**
 * Check if student exists by admission number (natural key)
 */
export async function checkStudentExists(
  admissionNumber: string,
  tenantId: string
): Promise<{ exists: boolean; id?: string }> {
  try {
    // TODO: Create backend endpoint GET /import/check-student?admissionNumber=...&tenantId=...
    const { data } = await backendApi.get<{ exists: boolean; id?: string }>("/import/check-student", {
      params: { admissionNumber, tenantId },
    });

    return data || { exists: false };
  } catch (error) {
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      return { exists: false };
    }
    throw error;
  }
}

/**
 * Check if staff exists by email or employee number (natural keys)
 */
export async function checkStaffExists(
  email: string,
  employeeNumber?: string
): Promise<{ exists: boolean; id?: string }> {
  if (!email && !employeeNumber) {
    return { exists: false };
  }

  try {
    // TODO: Create backend endpoint GET /import/check-staff?email=...&employeeNumber=...
    const { data } = await backendApi.get<{ exists: boolean; id?: string }>("/import/check-staff", {
      params: { email, employeeNumber },
    });

    return data || { exists: false };
  } catch (error) {
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      return { exists: false };
    }
    throw error;
  }
}

/**
 * Generate errors-only CSV from import results
 */
export function generateErrorsCsv(
  headers: string[],
  rows: unknown[],
  errors: Array<{ row: number; error: string; data?: Record<string, unknown> }>
): string {
  const errorRows = errors.map((err) => {
    const row = (rows[err.row] || {}) as Record<string, unknown>;
    return {
      ...row,
      __error: err.error,
    };
  });

  const csvHeaders = [...headers, "Error Reason"].join(",");
  const csvRows = errorRows
    .map((row) => {
      return [...headers, "__error"]
        .map((key) => {
          const value = row[key] || "";
          // Escape quotes and wrap in quotes if contains comma
          return value.toString().includes(",")
            ? `"${value.toString().replace(/"/g, '""')}"`
            : value;
        })
        .join(",");
    })
    .join("\n");

  return `${csvHeaders}\n${csvRows}`;
}

/**
 * Download errors-only CSV
 */
export function downloadErrorsCsv(
  csv: string,
  filename: string = "import-errors.csv"
) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);

  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
