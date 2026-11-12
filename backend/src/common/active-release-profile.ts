/**
 * Feature 61 (FR-003, FR-006, FR-007) - the server-derived active release
 * profile view the coverage reads and the institution-level admission use.
 *
 * ADR-007 is still Proposed and no profile is signed (PROFILE-R1 is an owner
 * act), so the only honest default is the EMPTY profile: no family row is
 * enabled and no institution level is admitted. Admission is therefore
 * fail-closed: every `/institution/<level>/*` route refuses until a signed
 * profile supplies its rows. There is deliberately no environment switch; the
 * value is injected through `ACTIVE_RELEASE_PROFILE` so tests can supply a
 * profile fixture and the future signed-manifest reader can replace it.
 * A request can never choose the profile (ADR-007 section 6).
 */
import type { InstitutionSchoolLevel } from './full-platform-coverage-census.catalogue';
import type { CoverageProfileRow } from './graph-full-platform-coverage-policy-helper';

export const ACTIVE_RELEASE_PROFILE = Symbol('ACTIVE_RELEASE_PROFILE');

export interface ActiveReleaseProfile {
  /** Null while no profile is signed. */
  readonly profileId: string | null;
  readonly signed: boolean;
  readonly rows: readonly CoverageProfileRow[];
  readonly admittedLevels: readonly InstitutionSchoolLevel[];
}

export const UNSIGNED_EMPTY_RELEASE_PROFILE: ActiveReleaseProfile = Object.freeze({
  profileId: null,
  signed: false,
  rows: Object.freeze([]) as readonly CoverageProfileRow[],
  admittedLevels: Object.freeze([]) as readonly InstitutionSchoolLevel[],
});

/** Only a signed profile can admit anything (INV-AUTHZ-028). */
export function admittedLevelsOf(
  profile: ActiveReleaseProfile,
): ReadonlySet<InstitutionSchoolLevel> {
  return new Set(profile.signed ? profile.admittedLevels : []);
}

export function enabledProfileRowsOf(profile: ActiveReleaseProfile): readonly CoverageProfileRow[] {
  return profile.signed ? profile.rows : [];
}

/** Provider binding the default (unsigned, empty) profile; tests override it. */
export const ACTIVE_RELEASE_PROFILE_PROVIDER = {
  provide: ACTIVE_RELEASE_PROFILE,
  useValue: UNSIGNED_EMPTY_RELEASE_PROFILE,
};
