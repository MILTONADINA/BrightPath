/** Platform read-capability ceiling, shared with the published request DTO. */
export const SIGNED_URL_MAX_TTL_SECONDS = 300;

/** INV-STORAGE-055: every provider read capability uses the platform ceiling. */
export function signedReadLifetime(
  requested = SIGNED_URL_MAX_TTL_SECONDS,
): number {
  return Number.isFinite(requested)
    ? Math.min(SIGNED_URL_MAX_TTL_SECONDS, Math.max(1, Math.trunc(requested)))
    : SIGNED_URL_MAX_TTL_SECONDS;
}
