/**
 * Import idempotency helpers
 * Prevents duplicate imports using natural keys
 */

import { backendApi } from '@/lib/api/backendApi';
import { downloadCsv } from '@/lib/exports/portal-export';
import { buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';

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
  const errorRows = errors.map((err): Record<string, unknown> => {
    const row = (rows[err.row] || {}) as Record<string, unknown>;
    return {
      ...row,
      __error: err.error,
    };
  });

  return buildCsv(
    [
      [...headers, 'Error Reason'],
      ...errorRows.map((row) => [...headers, '__error'].map((key) => row[key])),
    ],
    { lineEnding: '\n' }
  );
}

/**
 * Download errors-only CSV
 */
export function downloadErrorsCsv(csv: string, filename: string = 'import-errors.csv') {
  downloadCsv(parseCsvRows(csv), filename, { lineEnding: '\n' }, true);
}
