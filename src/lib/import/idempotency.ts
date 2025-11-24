/**
 * Import idempotency helpers
 * Prevents duplicate imports using natural keys
 */

import { supabase } from "@/integrations/supabase/client";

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
  _tenantId: string
): Promise<{ exists: boolean; id?: string }> {
  const { data, error } = await supabase
    .from("students")
    .select("id, profile_id")
    .eq("admission_number", admissionNumber)
    .single();

  if (error && error.code !== "PGRST116") {
    throw error;
  }

  return {
    exists: !!data,
    id: data?.id,
  };
}

/**
 * Check if staff exists by email or employee number (natural keys)
 */
export async function checkStaffExists(
  email: string,
  employeeNumber?: string
): Promise<{ exists: boolean; id?: string }> {
  let query = supabase
    .from("staff")
    .select("id, profile_id, employee_number, profiles!inner(email)")
    .limit(1);

  if (employeeNumber) {
    query = query.eq("employee_number", employeeNumber);
  } else if (email) {
    query = query.eq("profiles.email", email);
  } else {
    return { exists: false };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, staff!inner(id, employee_number)")
    .eq("email", email)
    .single();

  if (error && error.code !== "PGRST116") {
    throw error;
  }

  return {
    exists: !!data,
    id: data?.staff?.[0]?.id,
  };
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
      const rowData = row as Record<string, unknown>;
      return [...headers, "__error"]
        .map((key) => {
          const value = rowData[key] || "";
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
export function downloadErrorsCsv(csv: string, filename: string = "import-errors.csv") {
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
