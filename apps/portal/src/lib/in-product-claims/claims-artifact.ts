/**
 * Reviewed profile-claims artifact for in-product copy (feature 08 FR-007,
 * INV-TRUTH-028, INV-TRUTH-042, LB-08-PUBLIC-TEXT).
 *
 * Same artifact shape the marketing build consumes; the type and strict parser
 * are copied from apps/marketing/src/lib/profile-claims-artifact.ts (apps never
 * import across each other). The artifact is a reviewed JSON snapshot of the
 * claims projection (GET /api/v1/profile/claims, cells EVIDENCED /
 * UNAVAILABLE) of an ACTIVE, signed release profile.
 *
 * Deny by default: no reviewed artifact exists yet, so the constant is null
 * and every country, locale or provider claim in portal copy is unsupported.
 * A malformed artifact is treated exactly like a missing one.
 */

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
 * The reviewed snapshot for portal copy. Null until an owner-reviewed
 * snapshot of an ACTIVE, signed release profile is committed (O-08-3).
 */
export const REVIEWED_PROFILE_CLAIMS_ARTIFACT: unknown = null;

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
