/**
 * Reviewed build-time profile-claims artifact (feature 08 US-08.1, FR-001,
 * FR-007, INV-TRUTH-028, O-08-3).
 *
 * The marketing site never calls the backend at runtime and there is no
 * anonymous claims route. The claims projection (GET /api/v1/profile/claims,
 * cells EVIDENCED / UNAVAILABLE) reaches marketing only as a reviewed JSON
 * snapshot committed with the build and assigned to
 * REVIEWED_PROFILE_CLAIMS_ARTIFACT below.
 *
 * Deny by default: no reviewed artifact exists yet, so the constant is null
 * and every availability claim the public-claims vocabulary detects stays
 * unsupported. A malformed artifact is treated exactly like a missing one.
 * Only a cell whose status is EVIDENCED and whose label equals the claimed
 * name can support a country or provider claim; no other claim class (price,
 * trial, time promise, ...) has a profile dimension, so none is ever
 * supported here.
 */
import type { ClaimClass, ClaimMatch } from './public-claims';

export type ProfileClaimCellStatus = 'EVIDENCED' | 'UNAVAILABLE';

export interface ProfileClaimsArtifactCell {
  dimension: string;
  subject: string;
  label: string;
  status: ProfileClaimCellStatus;
}

export interface ProfileClaimsArtifact {
  schema_version: 1;
  profile_key: string;
  profile_version: number;
  /** Reviewer role and instant that approved this exact snapshot. */
  reviewed_by: string;
  reviewed_at: string;
  cells: ProfileClaimsArtifactCell[];
}

/**
 * The reviewed snapshot. Null until an owner-reviewed snapshot of an ACTIVE,
 * signed release profile is committed (open question O-08-3 / US-08.1).
 */
export const REVIEWED_PROFILE_CLAIMS_ARTIFACT: unknown = null;

/** Claim classes whose availability a profile dimension can evidence. */
const CLASS_DIMENSION: Partial<Record<ClaimClass, string>> = {
  country: 'country',
  provider: 'provider',
};

const MAX_CELLS = 2000;

function isText(value: unknown, max = 256): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

function parseCell(raw: unknown): ProfileClaimsArtifactCell | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const c = raw as Record<string, unknown>;
  if (!isText(c.dimension, 64) || !isText(c.subject, 64) || !isText(c.label)) {
    return null;
  }
  if (c.status !== 'EVIDENCED' && c.status !== 'UNAVAILABLE') return null;
  return {
    dimension: c.dimension,
    subject: c.subject,
    label: c.label,
    status: c.status,
  };
}

/** Strict parse; any defect answers null (no artifact, nothing supported). */
export function parseProfileClaimsArtifact(
  raw: unknown,
): ProfileClaimsArtifact | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const a = raw as Record<string, unknown>;
  if (a.schema_version !== 1 || !isText(a.profile_key, 64)) return null;
  if (
    typeof a.profile_version !== 'number' ||
    !Number.isSafeInteger(a.profile_version) ||
    a.profile_version < 1
  ) {
    return null;
  }
  if (!isText(a.reviewed_by, 128) || !isText(a.reviewed_at, 64)) return null;
  if (Number.isNaN(Date.parse(a.reviewed_at))) return null;
  if (!Array.isArray(a.cells) || a.cells.length > MAX_CELLS) return null;
  const cells: ProfileClaimsArtifactCell[] = [];
  for (const entry of a.cells) {
    const cell = parseCell(entry);
    if (!cell) return null;
    cells.push(cell);
  }
  return {
    schema_version: 1,
    profile_key: a.profile_key,
    profile_version: a.profile_version,
    reviewed_by: a.reviewed_by,
    reviewed_at: a.reviewed_at,
    cells,
  };
}

function fold(text: string): string {
  return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}

/** True only when an EVIDENCED cell of the claim's dimension names it exactly. */
export function isClaimEvidenced(
  claim: ClaimMatch,
  artifact: ProfileClaimsArtifact | null,
): boolean {
  const dimension = CLASS_DIMENSION[claim.claimClass];
  if (!artifact || !dimension) return false;
  const name = fold(claim.match);
  return artifact.cells.some(
    (cell) =>
      cell.dimension === dimension &&
      cell.status === 'EVIDENCED' &&
      fold(cell.label) === name,
  );
}

/**
 * Keeps every claim no EVIDENCED cell supports. With no (or a malformed)
 * artifact, every detected claim is returned unchanged.
 */
export function withoutEvidencedClaims(
  claims: readonly ClaimMatch[],
  rawArtifact: unknown = REVIEWED_PROFILE_CLAIMS_ARTIFACT,
): ClaimMatch[] {
  const artifact = parseProfileClaimsArtifact(rawArtifact);
  return claims.filter((claim) => !isClaimEvidenced(claim, artifact));
}
