/** Browser-safe projections of the BFF MFA enrolment and verification DTOs. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MfaEnrolment {
  factorRef: string;
  otpauthUri: string;
  /** Base32 secret for manual entry, parsed from the otpauth URI. */
  secret: string;
  expiresAt: string;
}

/** Allowlist projection of WebCeremonyMfaEnrolmentDto. */
export function parseMfaEnrolment(body: unknown): MfaEnrolment | null {
  if (typeof body !== 'object' || body === null) return null;
  const { factor_ref, otpauth_uri, expires_at } = body as Record<string, unknown>;
  if (typeof factor_ref !== 'string' || !UUID.test(factor_ref)) return null;
  if (typeof otpauth_uri !== 'string' || otpauth_uri.length > 2048) return null;
  if (!otpauth_uri.startsWith('otpauth://totp/')) return null;
  if (typeof expires_at !== 'string' || !Number.isFinite(Date.parse(expires_at))) return null;
  let secret: string | null = null;
  try {
    secret = new URL(otpauth_uri).searchParams.get('secret');
  } catch {
    secret = null;
  }
  if (!secret || !/^[A-Z2-7]+=*$/i.test(secret)) return null;
  return {
    factorRef: factor_ref,
    otpauthUri: otpauth_uri,
    secret: secret.toUpperCase(),
    expiresAt: expires_at,
  };
}

export interface MfaVerifyResult {
  status: 'ACTIVATED' | 'REPLACED';
  sessionsRevoked: boolean;
}

export function parseMfaVerify(body: unknown): MfaVerifyResult | null {
  if (typeof body !== 'object' || body === null) return null;
  const { status, sessions_revoked } = body as Record<string, unknown>;
  if (status !== 'ACTIVATED' && status !== 'REPLACED') return null;
  if (typeof sessions_revoked !== 'boolean') return null;
  return { status, sessionsRevoked: sessions_revoked };
}
