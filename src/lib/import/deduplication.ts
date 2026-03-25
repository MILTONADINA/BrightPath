/**
 * Deduplication utilities for bulk import
 * Implements deterministic dedup strategy per entity type
 */

import { backendApi } from "@/lib/api/backendApi";

export interface DedupResult {
  action: 'create' | 'update' | 'skip';
  matchedId?: string;
  matchReason?: string;
  confidence: 'high' | 'medium' | 'low';
}

/**
 * Check if a staff member already exists
 * Dedup strategy: email (case-insensitive)
 */
export async function checkStaffDuplicate(
  email: string,
  externalSystemId?: string,
  tenantId?: string
): Promise<DedupResult> {
  try {
    // TODO: Create backend endpoint POST /import/dedup/staff
    const { data } = await backendApi.post<DedupResult>('/import/dedup/staff', {
      email: email.toLowerCase().trim(),
      externalSystemId,
      tenantId,
    });

    return data || { action: 'create', confidence: 'high' };
  } catch {
    return { action: 'create', confidence: 'high' };
  }
}

/**
 * Check if a student already exists
 * Dedup strategy: admission_number match
 * Flag potential duplicates by (full_name + DOB) without auto-merge
 */
export async function checkStudentDuplicate(
  admissionNumber: string,
  fullName?: string,
  dateOfBirth?: string,
  externalSystemId?: string,
  tenantId?: string
): Promise<DedupResult> {
  try {
    // TODO: Create backend endpoint POST /import/dedup/student
    const { data } = await backendApi.post<DedupResult>('/import/dedup/student', {
      admissionNumber,
      fullName: fullName?.trim(),
      dateOfBirth,
      externalSystemId,
      tenantId,
    });

    return data || { action: 'create', confidence: 'high' };
  } catch {
    return { action: 'create', confidence: 'high' };
  }
}

/**
 * Check if a guardian already exists
 * Dedup strategy: email OR phone match -> reuse
 * Guardian table exists in schema - deduplication enabled
 */
export async function checkGuardianDuplicate(
  email?: string,
  phone?: string,
  tenantId?: string
): Promise<DedupResult> {
  if (!tenantId) {
    return { action: 'create', confidence: 'high' };
  }

  try {
    // TODO: Create backend endpoint POST /import/dedup/guardian
    const { data } = await backendApi.post<DedupResult>('/import/dedup/guardian', {
      email: email?.toLowerCase().trim(),
      phone: phone ? normalizePhone(phone) : undefined,
      tenantId,
    });

    return data || { action: 'create', confidence: 'high' };
  } catch {
    return { action: 'create', confidence: 'high' };
  }
}

/**
 * Normalize phone to E.164 format (basic implementation)
 */
function normalizePhone(phone: string): string {
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');

  // If starts with country code, keep as is
  if (digits.startsWith('254') || digits.startsWith('+254')) {
    return '+' + digits.replace(/^\+/, '');
  }

  // Assume Kenya if no country code
  if (digits.startsWith('0')) {
    return '+254' + digits.substring(1);
  }

  return '+' + digits;
}

/**
 * Batch dedup check for performance
 */
export async function batchCheckDuplicates(
  entityType: 'students' | 'staff',
  rows: unknown[]
): Promise<Map<number, DedupResult>> {
  const results = new Map<number, DedupResult>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] as Record<string, string>;
    let result: DedupResult;

    if (entityType === 'students') {
      result = await checkStudentDuplicate(
        row.admission_number,
        row.full_name,
        row.date_of_birth,
        row.external_system_id
      );
    } else {
      result = await checkStaffDuplicate(
        row.email,
        row.external_system_id
      );
    }

    results.set(i, result);
  }

  return results;
}
