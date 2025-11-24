/**
 * Deduplication utilities for bulk import
 * Implements deterministic dedup strategy per entity type
 */

import { supabase } from "@/integrations/supabase/client";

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
  _externalSystemId?: string,
  _tenantId?: string
): Promise<DedupResult> {
  // Check by email first (normalized)
  const { data: byEmail } = await supabase
    .from('profiles')
    .select('id, email')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle();

  if (byEmail) {
    return {
      action: 'update',
      matchedId: byEmail.id,
      matchReason: 'email match',
      confidence: 'high'
    };
  }

  // External system ID support requires schema migration
  // Skipped for now to avoid type errors

  return {
    action: 'create',
    confidence: 'high'
  };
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
  _externalSystemId?: string,
  _tenantId?: string
): Promise<DedupResult> {
  // Check by admission number (tenant-unique)
  const { data: byAdmission } = await supabase
    .from('students')
    .select('id, profile_id, admission_number')
    .eq('admission_number', admissionNumber)
    .maybeSingle();

  if (byAdmission) {
    return {
      action: 'update',
      matchedId: byAdmission.profile_id,
      matchReason: 'admission_number match',
      confidence: 'high'
    };
  }

  // External system ID support requires schema migration
  // Skipped for now to avoid type errors

  // Check for potential duplicate by name + DOB (flag, don't auto-merge)
  if (fullName && dateOfBirth) {
    const { data: potentialDupes } = await supabase
      .from('profiles')
      .select('id, full_name, date_of_birth')
      .eq('full_name', fullName.trim())
      .eq('date_of_birth', dateOfBirth);

    if (potentialDupes && potentialDupes.length > 0) {
      return {
        action: 'skip',
        matchedId: potentialDupes[0].id,
        matchReason: 'potential duplicate by name+DOB (manual review required)',
        confidence: 'low'
      };
    }
  }

  return {
    action: 'create',
    confidence: 'high'
  };
}

/**
 * Check if a guardian already exists
 * Dedup strategy: email OR phone match → reuse
 * Note: Guardian table support requires schema migration
 */
export async function checkGuardianDuplicate(
  _email?: string,
  _phone?: string,
  _tenantId?: string
): Promise<DedupResult> {
  // Guardian table not yet in schema - skip dedup for now
  // Will be enabled after guardian migration
  
  return {
    action: 'create',
    confidence: 'high'
  };
}

/**
 * Normalize phone to E.164 format (basic implementation)
 */
export function normalizePhone(phone: string): string {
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
    const row = rows[i] as any;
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
