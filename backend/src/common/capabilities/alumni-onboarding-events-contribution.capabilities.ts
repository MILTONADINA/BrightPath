/**
 * Feature 48 (BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION) capability catalogue.
 *
 * Data Ownership & Isolation: publisher, check-in operator, attendance
 * decider, media publisher, feedback collector, thank-you author and
 * dispatcher are DISTINCT capabilities; none is implied by another, by a role
 * label, by attendance, registration or by a participant's own consent.
 *
 * Grants are deny-by-default. The grant model (OWNER-GRANT-001) is undecided,
 * so the only resolver shipped in this build answers "no capability" for every
 * principal. Tests inject an explicit resolver; production cannot.
 */
export const ALUMNI_OEC_CAPABILITIES = [
  'alumni.invite',
  'alumni.field.publication.review',
  'finance.fund.allocate',
  'finance.fund.correct',
  'alumni.contribution.accept',
  'alumni.contribution.schedule',
  'alumni.contribution.verify',
  'alumni.event.publish',
  'alumni.event.operate',
  'alumni.event.attendance',
  'alumni.event.media.publish',
  'alumni.event.thanks.author',
  'alumni.event.thanks.dispatch',
] as const;

export type AlumniOecCapability = (typeof ALUMNI_OEC_CAPABILITIES)[number];

/** Server-evaluated feature flags (spec: Rollout, Migration & Feature Flags). */
export const ALUMNI_OEC_FLAGS = [
  'alumni.onboarding.enabled',
  'alumni.fundalloc.enabled',
  'alumni.eventops.enabled',
] as const;

export type AlumniOecFlag = (typeof ALUMNI_OEC_FLAGS)[number];

export interface AlumniOecGrantQuery {
  tenantId: string;
  organizationId: string;
  userId: string;
  /** This request's proof; only the second-factor doors use it. */
  secondFactorVerified?: boolean;
  /** The route itself proved it, so it opens that route's factor ids too. */
  routeSecondFactor?: boolean;
}

/** Resolves the exact capabilities a principal holds in one leaf school. */
export interface AlumniOecGrantResolver {
  capabilitiesFor(
    query: AlumniOecGrantQuery,
  ): Promise<ReadonlySet<AlumniOecCapability>>;
}

/** OWNER-GRANT-001 undecided: nobody holds any feature-48 capability. */
export const DENY_ALL_ALUMNI_OEC_GRANTS: AlumniOecGrantResolver = {
  capabilitiesFor: () => Promise.resolve(new Set<AlumniOecCapability>()),
};

/**
 * Flags are read from the signed release profile (ADR-007). No profile is
 * signed and FIRST_SCHOOL_PORTAL_V1 lists no alumni row, so every flag is off;
 * off means absent (the operation answers RELEASE.OPERATION.DISABLED).
 */
export interface AlumniOecFlagReader {
  isEnabled(flag: AlumniOecFlag): boolean;
}

export const UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS: AlumniOecFlagReader = {
  isEnabled: () => false,
};

export const ALUMNI_OEC_GRANT_RESOLVER = Symbol('ALUMNI_OEC_GRANT_RESOLVER');
export const ALUMNI_OEC_FLAG_READER = Symbol('ALUMNI_OEC_FLAG_READER');
