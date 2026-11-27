import { PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS } from './lifecycle/file-lifecycle-policy';

/**
 * INV-STORAGE-010: the REAL expiry of a Supabase signed upload capability.
 *
 * `createSignedUploadUrl` accepts no expiry; the provider signs a token whose
 * `exp` claim it alone chooses (2 h by default). Only the token's own claim is
 * read here (never logged, never verified — the provider verifies it); when
 * the token is not a readable JWT the documented provider lifetime from the
 * issue time is disclosed instead. A shorter application window (reservation,
 * intent) MUST NOT be reported as the capability expiry.
 */
export function signedUploadExpiresAt(
  token: string | undefined,
  issuedAt: Date,
): Date {
  const fallback = new Date(
    issuedAt.getTime() + PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS * 1000,
  );
  const payload = token?.split('.')[1];
  if (!payload) return fallback;
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    );
    const exp =
      claims !== null && typeof claims === 'object'
        ? (claims as { exp?: unknown }).exp
        : undefined;
    return typeof exp === 'number' &&
      Number.isFinite(exp) &&
      exp * 1000 > issuedAt.getTime()
      ? new Date(exp * 1000)
      : fallback;
  } catch {
    return fallback;
  }
}

/** Seconds from `issuedAt` until the capability really expires (never negative). */
export function signedUploadLifetimeSeconds(
  token: string | undefined,
  issuedAt: Date,
): number {
  return Math.max(
    0,
    Math.floor(
      (signedUploadExpiresAt(token, issuedAt).getTime() - issuedAt.getTime()) /
        1000,
    ),
  );
}
