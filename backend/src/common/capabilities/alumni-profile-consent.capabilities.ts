import { ForbiddenException, NotFoundException } from '@nestjs/common';

/**
 * BPB-ALUMNI-PROFILE-CONSENT capability vocabulary (feature 50).
 *
 * Staff capabilities are deny-by-default: OWNER-GRANT-001 (which role holds
 * which capability) is undecided, so the role grant table below is empty and
 * every staff consent operation is refused. Role labels and rank never create
 * authority. Subject operations (an alumnus acting on their own grants) are
 * authorized by subject identity, not by a staff capability.
 */
export const ALUMNI_PROFILE_CONSENT_CAPABILITIES = {
  /** View grant states and field visibility of one alumnus (no values). */
  GRANT_STATUS_READ: 'alumni.profile_consent.grant_status.read',
  /** Read the attributable version history of one alumnus. */
  HISTORY_READ: 'alumni.profile_consent.history.read',
  /** Link an immutable award reference (FR-006). */
  AWARD_LINK: 'alumni.profile_consent.award.link',
  /** Mark a profile ELIGIBLE, SUSPEND or CORRECT it (FR-011). */
  DIRECTORY_ADMINISTER: 'alumni.profile_consent.directory.administer',
  /** Record a staff correction of free text (FR-013). */
  FREE_TEXT_CORRECT: 'alumni.profile_consent.free_text.correct',
} as const;

export type AlumniProfileConsentCapability =
  (typeof ALUMNI_PROFILE_CONSENT_CAPABILITIES)[keyof typeof ALUMNI_PROFILE_CONSENT_CAPABILITIES];

/** OWNER-GRANT-001 undecided: no role holds any capability yet. */
export const ALUMNI_PROFILE_CONSENT_ROLE_GRANTS: Readonly<
  Record<string, readonly AlumniProfileConsentCapability[]>
> = Object.freeze({});

export function hasAlumniProfileConsentCapability(
  roles: readonly string[] | undefined,
  capability: AlumniProfileConsentCapability,
  grants: Readonly<
    Record<string, readonly AlumniProfileConsentCapability[]>
  > = ALUMNI_PROFILE_CONSENT_ROLE_GRANTS,
): boolean {
  return (roles ?? []).some((role) =>
    (grants[role] ?? []).includes(capability),
  );
}

/**
 * Subject (alumnus self-service, `/alumni/me/*`) surface switch. The spec
 * approves no endpoint for the first-school profile and places alumni logins
 * in a later profile (LB-08), so the surface is closed in this build. Closed
 * answers the same 404 as "no alumnus is bound to this login", before any
 * domain read, so nothing about a person leaks. Opening it is an owner and
 * release-profile decision (OWNER-GRANT-001, ADR-007), never a code default.
 */
export const ALUMNI_PROFILE_CONSENT_SUBJECT_SURFACE_ENABLED: boolean = false;

export function assertAlumniSubjectSurfaceEnabled(
  enabled: boolean = ALUMNI_PROFILE_CONSENT_SUBJECT_SURFACE_ENABLED,
): void {
  if (!enabled) throw new NotFoundException('Alumni not found');
}

export function assertAlumniProfileConsentCapability(
  roles: readonly string[] | undefined,
  capability: AlumniProfileConsentCapability,
  grants?: Readonly<Record<string, readonly AlumniProfileConsentCapability[]>>,
): void {
  if (!hasAlumniProfileConsentCapability(roles, capability, grants)) {
    // Denials log route and reason only; no identifiers or payload.
    throw new ForbiddenException('Capability not granted');
  }
}
