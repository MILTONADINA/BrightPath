/**
 * Feature 26 FR-011 (BP-FILE-REVOCATION-BOUNDARY-001).
 *
 * The release profile declares the maximum byte/time exposure per proxy
 * boundary. Neither a direct capability nor the proxy can recall bytes that
 * were already delivered, buffered or in flight; every product, audit and
 * incident statement built here says so and never claims immediate revocation.
 *
 * Values are the LB-33 provisional planning target (1 MiB or 30 s per
 * boundary, whichever is first). They are NOT a claim: a release profile must
 * supply its own measured declaration, and an absent or out-of-range
 * declaration is refused.
 */

export const FILE_PROXY_PROVISIONAL_BOUNDARY = Object.freeze({
  maxBytes: 1024 * 1024,
  maxMillis: 30_000,
  status: 'PROVISIONAL_PLANNING_TARGET' as const,
  source: 'LB-33 (feature 26 open question 3)',
});

export interface FileExposureBoundaryDeclaration {
  profileId: string;
  maxBytes: number;
  maxMillis: number;
}

export type BoundaryDeclarationVerdict =
  | { ok: true; declaration: FileExposureBoundaryDeclaration }
  | { ok: false; reason: 'MISSING' | 'NON_POSITIVE' | 'NOT_INTEGER' };

/** Fail closed: no declaration means no file read may be enabled. */
export function validateBoundaryDeclaration(
  declaration: FileExposureBoundaryDeclaration | null | undefined,
): BoundaryDeclarationVerdict {
  if (!declaration || !declaration.profileId) {
    return { ok: false, reason: 'MISSING' };
  }
  const { maxBytes, maxMillis } = declaration;
  if (!Number.isInteger(maxBytes) || !Number.isInteger(maxMillis)) {
    return { ok: false, reason: 'NOT_INTEGER' };
  }
  if (maxBytes <= 0 || maxMillis <= 0) {
    return { ok: false, reason: 'NON_POSITIVE' };
  }
  return { ok: true, declaration };
}

/**
 * A proxy must revalidate authority before the next boundary once either
 * budget since the last revalidation is reached.
 */
export function boundaryReached(
  declaration: FileExposureBoundaryDeclaration,
  bytesSinceRevalidation: number,
  millisSinceRevalidation: number,
): boolean {
  return (
    bytesSinceRevalidation >= declaration.maxBytes ||
    millisSinceRevalidation >= declaration.maxMillis
  );
}

/** The worst-case exposure that can never be recalled after a revocation. */
export function irrecoverableExposure(
  declaration: FileExposureBoundaryDeclaration,
): { maxBytes: number; maxMillis: number; recallable: false } {
  return {
    maxBytes: declaration.maxBytes,
    maxMillis: declaration.maxMillis,
    recallable: false,
  };
}

/** Product copy (feature 26 "Copy"); never claims recall. */
export function deliveredBytesNotice(sharedAtLocalTime: string): string {
  return `This file was shared at ${sharedAtLocalTime}; copies already downloaded cannot be recalled.`;
}

/**
 * Audit / incident wording for a revocation. The fact records what was
 * stopped, never that delivered bytes were withdrawn.
 */
export const REVOCATION_BOUNDARY_STATEMENT = Object.freeze({
  audit:
    'Authority revoked; new capability renewal denied and the proxy stops before its next boundary. Bytes already delivered, buffered or in flight were not recalled.',
  incident:
    'Containment stops further transfer only. Treat every byte delivered before the boundary cutoff as disclosed; rights handling and notifications must assume the recipient retains a copy.',
  claimsImmediateRevocation: false as const,
});
