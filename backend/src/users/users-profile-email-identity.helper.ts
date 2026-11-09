import { BadRequestException } from '@nestjs/common';

export const SIGN_IN_EMAIL_MANAGED_MESSAGE =
  'email is managed by the sign-in identity';

/** Canonical comparison form for an email address (case and edge spaces). */
export function normalizeEmailForIdentity(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * INV-TENANCY-026: a directory edit may keep the profile email but never
 * change it, because the profile email is the address the account signs in
 * with and the auth provider is not called from the directory. An absent field
 * is no change. An unchanged value returns the stored email (a no-op write).
 * Anything else, including null or a non-string, is refused with 400.
 */
export function assertUnchangedProfileEmail(
  storedEmail: string | null | undefined,
  requested: unknown,
): string | undefined {
  if (requested === undefined) return undefined;
  if (
    typeof requested === 'string' &&
    storedEmail &&
    normalizeEmailForIdentity(requested) ===
      normalizeEmailForIdentity(storedEmail)
  ) {
    return storedEmail;
  }
  throw new BadRequestException(SIGN_IN_EMAIL_MANAGED_MESSAGE);
}
