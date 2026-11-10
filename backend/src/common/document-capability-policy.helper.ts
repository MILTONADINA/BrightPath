/**
 * Feature 52 (BPB-API-COHORT-EXPORT) FR-012, pure and non-activating. A direct
 * byte capability for a stored document is short-lived and bounded by an
 * accepted expiry; a proxy stops at its next declared boundary once access is
 * revoked. Nothing here claims that bytes already delivered can be recalled.
 */

/** Accepted lifetime of one direct download URL (provisional, LB-33). */
export const DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS = 3600;

export interface DirectDocumentCapability {
  purpose: 'DOCUMENT_DOWNLOAD';
  singlePurpose: true;
  ttlSeconds: number;
  cutoff: 'EXPIRY';
}

/**
 * Describes the one-purpose direct capability that a download mint may issue.
 * Refuses a lifetime that is not positive or exceeds the accepted bound, so no
 * caller can request a standing link.
 */
export function directDocumentCapability(
  ttlSeconds: number = DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS,
): DirectDocumentCapability {
  if (
    !Number.isInteger(ttlSeconds) ||
    ttlSeconds <= 0 ||
    ttlSeconds > DIRECT_DOCUMENT_CAPABILITY_TTL_SECONDS
  ) {
    throw new Error(
      'Document capability lifetime is outside the accepted bound',
    );
  }
  return {
    purpose: 'DOCUMENT_DOWNLOAD',
    singlePurpose: true,
    ttlSeconds,
    cutoff: 'EXPIRY',
  };
}
