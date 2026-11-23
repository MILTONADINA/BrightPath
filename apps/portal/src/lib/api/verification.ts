/**
 * Verification API
 *
 * Centralized API for email verification operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface GenerateCodeResult {
  success: boolean;
  challengeId: string;
  code?: string;
  error?: string;
  message?: string;
}

export interface VerifyCodeResult {
  success: boolean;
  error?: string;
  message?: string;
  attempts_remaining?: number;
}

export interface ResendCodeResult {
  success: boolean;
  challengeId?: string;
  error?: string;
  message?: string;
  retry_after_seconds?: number;
}

// ============================================================================
// VERIFICATION CODE OPERATIONS
// ============================================================================

/**
 * Generate a verification code for email verification
 */
export async function generateVerificationCode(
  userId: string,
  email: string
): Promise<GenerateCodeResult> {
  const { data } = await backendApi.post<GenerateCodeResult>(
    '/auth/verification/generate',
    { userId, email }
  );
  return data;
}

/**
 * Verify an email verification code
 */
export async function verifyEmailCode(
  userId: string,
  email: string,
  code: string,
  challengeId: string
): Promise<VerifyCodeResult> {
  const { data } = await backendApi.post<VerifyCodeResult>(
    '/auth/verification/verify',
    { userId, email, code, challengeId }
  );
  return data;
}

/**
 * Resend a verification code
 */
export async function resendVerificationCode(
  userId: string,
  email: string,
  challengeId: string
): Promise<ResendCodeResult> {
  const { data } = await backendApi.post<ResendCodeResult>(
    '/auth/verification/resend',
    { userId, email, challengeId }
  );
  return data;
}
