/**
 * Feature 61 FR-003 / US-61.1 - capability-family route admission (pure decision).
 *
 * The institution-level admission (institution/institution-level-admission.helper.ts)
 * covers the four school levels. This helper covers the remaining route
 * families that own a whole URL namespace: `/university/*`, `/tvet/*` and
 * `/tertiary/*` (the feature 88 BP-TERTIARY-* operations mounted in the
 * university, exams and TVET modules) all belong to the register family
 * BP-TERTIARY. This middleware is applied per module; a module that mounts
 * `/tertiary/*` without applying it is not covered by this check.
 *
 * A family is admitted only when BOTH hold:
 *   1. its register state (full-platform-coverage-register.ts) is
 *      EVIDENCED or ENABLED_IN_PROFILE, and
 *   2. the SIGNED active release profile enables that family row
 *      (enabledProfileRowsOf returns no rows for an unsigned profile).
 * A signed profile row can never lift a LATER_TRANCHE or DISABLED_RUNTIME
 * family (FR-003, FR-006). Every other case is refused fail-closed, including
 * a first segment that is unknown, percent-encoded or otherwise not an exact
 * recognised namespace, so knowing or disguising a URL never bypasses the
 * check (BP-RELEASE-AC-001). The refusal is the same registered
 * disabled-operation response the level admission uses:
 * `404 RELEASE.OPERATION.DISABLED`, byte-identical for every method and path.
 *
 * One provisional exception (FR-009, supervisor ruling 2026-12-23, BM-036):
 * BP-TERTIARY, while LATER_TRANCHE, is admitted when the caller says the
 * runtime is not release-restricted. A caller that says nothing is restricted.
 *
 * Pure: no I/O, no clock, no environment, no request-chosen profile.
 */
import {
  enabledProfileRowsOf,
  type ActiveReleaseProfile,
} from './active-release-profile';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { FULL_PLATFORM_REGISTER_FAMILIES } from './full-platform-coverage-register';
import type { CoverageFamilyRow } from './graph-full-platform-coverage-policy-helper';
import { LEVEL_NOT_ADMITTED_MESSAGE } from '../institution/institution-level-admission.helper';

/** Exact first path segment (after /api/v<n>) -> register family id. */
export const FAMILY_ROUTE_SEGMENTS: Readonly<Record<string, string>> =
  Object.freeze({
    university: 'BP-TERTIARY',
    tvet: 'BP-TERTIARY',
    tertiary: 'BP-TERTIARY',
  });

/** FR-009: the one family the route check opens outside a restricted runtime. */
const OPEN_WHEN_UNRESTRICTED = 'BP-TERTIARY';

/** The only states that may carry a reachable success path (FR-001, FR-003). */
export const ADMISSIBLE_FAMILY_STATES: ReadonlySet<string> = new Set([
  'EVIDENCED',
  'ENABLED_IN_PROFILE',
]);

/**
 * Resolves the register family of a request path. Strips the query string and
 * the global `/api/v<n>` prefix. Returns null when the first remaining segment
 * is not an exact known namespace; a percent-encoded segment is never decoded
 * into a match (the caller refuses null).
 */
export function resolveRouteFamily(rawPath: string): string | null {
  const segments = String(rawPath ?? '')
    .split('?')[0]
    .split('#')[0]
    .split('/')
    .filter((s) => s.length > 0);
  let i = 0;
  if (segments[i]?.toLowerCase() === 'api') i += 1;
  if (segments[i] !== undefined && /^v\d+$/i.test(segments[i])) i += 1;
  const first = segments[i];
  if (first === undefined || !/^[A-Za-z]+$/.test(first)) return null;
  const key = first.toLowerCase();
  return Object.prototype.hasOwnProperty.call(FAMILY_ROUTE_SEGMENTS, key)
    ? FAMILY_ROUTE_SEGMENTS[key]
    : null;
}

/** The register state of a family, or null when the register does not know it. */
export function familyStateOf(
  familyId: string,
  families: readonly CoverageFamilyRow[] = FULL_PLATFORM_REGISTER_FAMILIES,
): string | null {
  const row = families.find((f) => f.familyId === familyId);
  return row ? String(row.state) : null;
}

/**
 * True only for a known family whose state is admissible AND whose row the
 * signed active profile enables, or for the FR-009 exception above. Also the
 * check any tertiary scheduled or queued job must call before doing work.
 */
export function isFamilyAdmitted(
  familyId: string | null,
  profile: ActiveReleaseProfile,
  families: readonly CoverageFamilyRow[] = FULL_PLATFORM_REGISTER_FAMILIES,
  releaseRestricted: unknown = true,
): boolean {
  if (familyId === null) return false;
  const state = familyStateOf(familyId, families);
  // Only the literal false opens it: any other value is a restricted runtime.
  if (
    releaseRestricted === false &&
    familyId === OPEN_WHEN_UNRESTRICTED &&
    state === 'LATER_TRANCHE'
  )
    return true;
  if (state === null || !ADMISSIBLE_FAMILY_STATES.has(state)) return false;
  return enabledProfileRowsOf(profile).some((row) => row.familyId === familyId);
}

/** Throws the registered disabled-operation refusal; no identifier or payload. */
export function assertFamilyRouteAdmitted(
  familyId: string | null,
  profile: ActiveReleaseProfile,
  families: readonly CoverageFamilyRow[] = FULL_PLATFORM_REGISTER_FAMILIES,
  releaseRestricted: unknown = true,
): void {
  if (!isFamilyAdmitted(familyId, profile, families, releaseRestricted)) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      LEVEL_NOT_ADMITTED_MESSAGE,
    );
  }
}
