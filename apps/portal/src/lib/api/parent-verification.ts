/**
 * Parent Verification API
 *
 * Handles OTP generation and parent verification.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { getUser } from '@/lib/auth/authService';

// ============================================================================
// TYPES
// ============================================================================

export interface OtpRecord {
  id: string;
  code: string;
  expires_at: string;
  used: boolean;
  verification_method: 'phone' | 'email';
  created_at: string;
}

// ============================================================================
// OTP OPERATIONS
// ============================================================================

/**
 * Request an OTP code for parent verification.
 *
 * The backend mints the code and delivers it OUT-OF-BAND (email/SMS) to the
 * guardian's contact on file; the code is never returned to the client, so this
 * resolves to void on success (the dialog only branches on success/failure).
 */
export async function createOtpCode(
  parentId: string,
  studentId: string,
  method: 'phone' | 'email'
): Promise<void> {
  await backendApi.post<{ success: boolean }>('/guardians/verify/otp', {
    parent_id: parentId,
    student_id: studentId,
    method,
  });
}

/**
 * Verify OTP code.
 */
export async function verifyOtpCode(
  parentId: string,
  studentId: string,
  code: string
): Promise<OtpRecord> {
  const { data } = await backendApi.post<OtpRecord>(
    '/guardians/verify/otp/validate',
    { parent_id: parentId, student_id: studentId, code }
  );
  return data;
}

// ============================================================================
// PARENT VERIFICATION
// ============================================================================

/**
 * Create parent verification record.
 */
export async function createParentVerification(
  parentId: string,
  studentId: string,
  method: 'phone' | 'email'
): Promise<void> {
  await backendApi.post('/guardians/verify', {
    parent_id: parentId,
    student_id: studentId,
    verification_method: method,
  });
}

/**
 * Get current user for parent operations.
 */
export async function getCurrentParentUser() {
  return getUser();
}
