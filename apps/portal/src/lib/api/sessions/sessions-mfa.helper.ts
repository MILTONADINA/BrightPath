/**
 * Sessions & Security API — MFA concern
 *
 * Extracted from ./core.ts (portal 300-line cap); re-exported from there so the
 * public surface of `@/lib/api/sessions` is unchanged.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from '../backendApi';
import { getCurrentUser } from '../user-context';

// ============================================
// MFA
// ============================================

export async function getMFAStatus(
  _userId: string
): Promise<{ enabled: boolean; method?: string; verified?: boolean }> {
  const { data } = await backendApi.get<{
    enabled: boolean;
    method?: string;
    verified?: boolean;
  }>('/security/2fa/status');
  return data;
}

export async function enableMFA(
  userId: string,
  method: 'totp' | 'sms' | 'email'
): Promise<{ secret?: string; qrCode?: string; backupCodes?: string[] }> {
  const { data } = await backendApi.post<{ secret?: string; qrCode?: string; backupCodes?: string[] }>(
    `/security/mfa/${userId}/enable`,
    { method }
  );
  return data;
}

export async function disableMFA(userId: string): Promise<void> {
  await backendApi.post(`/security/mfa/${userId}/disable`);
}

// ============================================
// MFA Methods
// ============================================

export interface MFAMethod {
  id: string;
  user_id: string;
  method: 'totp' | 'sms' | 'email';
  secret?: string;
  qrCode?: string;
  backupCodes?: string[];
  is_verified: boolean;
  created_at: string;
  verified_at?: string;
  last_used_at?: string;
}

// MFA is modelled per user (one enrollment); there is no GET .../methods route
// (it always 404'd — R20). Derive the zero-or-one method from /status.
export async function fetchMFAMethods(userId: string): Promise<MFAMethod[]> {
  const status = await getMFAStatus(userId);
  if (!status.enabled) return [];
  return [{
    id: userId,
    user_id: userId,
    method: (status.method as MFAMethod['method']) ?? 'totp',
    is_verified: status.verified ?? false,
    created_at: new Date().toISOString(),
  }];
}

// Enroll a method. The TOTP secret + QR are minted SERVER-SIDE by .../enable
// (otplib); the browser never generates the secret. POST .../methods never existed.
export async function setupMFAMethod(
  userId: string,
  method: 'totp' | 'sms' | 'email'
): Promise<MFAMethod> {
  const { secret, qrCode, backupCodes } = await enableMFA(userId, method);
  return { id: userId, user_id: userId, method, secret, qrCode, backupCodes, is_verified: false, created_at: new Date().toISOString() };
}

export async function verifyMFAMethod(mfaId: string): Promise<void> {
  await backendApi.post(`/security/mfa/methods/${mfaId}/verify`);
}

export async function removeMFAMethod(mfaId: string): Promise<void> {
  await backendApi.delete(`/security/mfa/methods/${mfaId}`);
}

// Hardened server-side verifier: POST /security/mfa/:userId/verify (otplib +
// single-use backup codes). The secret is held server-side and NOT shipped from
// the browser, so `secret` is accepted for back-compat but unused. The old
// /security/mfa/verify-totp route never existed (always 404'd) — R9-32.
export async function verifyTOTPCode(
  code: string,
  _secret?: string
): Promise<{ valid: boolean; message?: string }> {
  const user = await getCurrentUser();
  if (!user?.id) return { valid: false, message: 'Not authenticated' };
  const { data } = await backendApi.post<{ valid: boolean; message?: string }>(
    `/security/mfa/${user.id}/verify`,
    { code }
  );
  return data;
}
