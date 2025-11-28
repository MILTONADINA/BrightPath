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
  externalSystemId?: string,
  tenantId?: string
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
  externalSystemId?: string,
  tenantId?: string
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
 * Guardian table exists in schema - deduplication enabled
 */
export async function checkGuardianDuplicate(
  email?: string,
  phone?: string,
  tenantId?: string
): Promise<DedupResult> {
  if (!tenantId) {
    return {
      action: 'create',
      confidence: 'high'
    };
  }

  // Check by email first (case-insensitive, normalized)
  // Guardians table references profiles, so we check profiles first
  if (email) {
    const normalizedEmail = email.toLowerCase().trim();

    // Check profiles table for parent/guardian role with matching email
    const { data: profileByEmail } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('email', normalizedEmail)
      .eq('tenant_id', tenantId)
      .in('role', ['parent', 'guardian'])
      .maybeSingle();

    if (profileByEmail) {
      // Check if guardian record exists for this profile
      const { data: guardian } = await supabase
        .from('guardians')
        .select('id, profile_id')
        .eq('profile_id', profileByEmail.id)
        .eq('tenant_id', tenantId)
        .maybeSingle();

      if (guardian) {
        return {
          action: 'update',
          matchedId: profileByEmail.id,
          matchReason: 'guardian profile email match',
          confidence: 'high'
        };
      }
    }
  }

  // Check by phone (normalized)
  // Guardians table references profiles, so we check profiles first
  if (phone) {
    const normalizedPhone = normalizePhone(phone);

    // Check profiles table for parent/guardian role with matching phone
    const { data: profileByPhone } = await supabase
      .from('profiles')
      .select('id, phone, role')
      .eq('phone', normalizedPhone)
      .eq('tenant_id', tenantId)
      .in('role', ['parent', 'guardian'])
      .maybeSingle();

    if (profileByPhone) {
      // Check if guardian record exists for this profile
      const { data: guardian } = await supabase
        .from('guardians')
        .select('id, profile_id')
        .eq('profile_id', profileByPhone.id)
        .eq('tenant_id', tenantId)
        .maybeSingle();

      if (guardian) {
        return {
          action: 'update',
          matchedId: profileByPhone.id,
          matchReason: 'guardian profile phone match',
          confidence: 'high'
        };
      }
    }
  }

  return {
    action: 'create',
    confidence: 'high'
  };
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
    const row = rows[i];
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
