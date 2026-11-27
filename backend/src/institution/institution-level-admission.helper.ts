/**
 * Feature 61 FR-003 - institution-level profile admission (pure decision).
 *
 * Maps a request path served by InstitutionModule to its school level and
 * decides admission against the active profile. Fail-closed: a level the
 * profile has not admitted is refused, and a path whose first segment is not a
 * recognised level is refused too, so a documented-but-undeclared route or an
 * alias cannot bypass the check by URL (BP-RELEASE-AC-001). The refusal is the
 * single registered disabled-operation response (decision O-53-4 / DC-5):
 * `404 RELEASE.OPERATION.DISABLED`, byte-identical for every level and method.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { InstitutionSchoolLevel } from '../common/full-platform-coverage-census.catalogue';

/** Path segment aliases used by the institution and portal-compat routes. */
export const INSTITUTION_LEVEL_SEGMENTS: Readonly<
  Record<string, InstitutionSchoolLevel>
> = Object.freeze({
  'pre-primary': 'PRE_PRIMARY',
  preprimary: 'PRE_PRIMARY',
  primary: 'PRIMARY',
  'junior-secondary': 'JUNIOR_SECONDARY',
  jss: 'JUNIOR_SECONDARY',
  secondary: 'SECONDARY',
});

export const LEVEL_NOT_ADMITTED_MESSAGE =
  'This operation is not available in this release.';

/**
 * Resolves the level of a request path. Strips the query string, the global
 * `/api/v<n>` prefix and an optional `institution` segment. Returns null when
 * the first remaining segment is not a known level (which the caller refuses).
 */
export function resolveInstitutionLevel(
  rawPath: string,
): InstitutionSchoolLevel | null {
  const segments = rawPath
    .split('?')[0]
    .split('/')
    .filter((s) => s.length > 0)
    .map((s) => decodeSegment(s).toLowerCase());
  let i = 0;
  if (segments[i] === 'api') i += 1;
  if (segments[i] !== undefined && /^v\d+$/.test(segments[i])) i += 1;
  if (segments[i] === 'institution') i += 1;
  const level = segments[i];
  if (level === undefined) return null;
  return Object.prototype.hasOwnProperty.call(INSTITUTION_LEVEL_SEGMENTS, level)
    ? INSTITUTION_LEVEL_SEGMENTS[level]
    : null;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function isLevelAdmitted(
  level: InstitutionSchoolLevel | null,
  admitted: ReadonlySet<InstitutionSchoolLevel>,
): boolean {
  return level !== null && admitted.has(level);
}

/** Throws the registered disabled-operation refusal; no identifier or payload. */
export function assertInstitutionLevelAdmitted(
  level: InstitutionSchoolLevel | null,
  admitted: ReadonlySet<InstitutionSchoolLevel>,
): void {
  if (!isLevelAdmitted(level, admitted)) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      LEVEL_NOT_ADMITTED_MESSAGE,
    );
  }
}
