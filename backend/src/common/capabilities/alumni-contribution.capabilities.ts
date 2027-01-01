import { SetMetadata } from '@nestjs/common';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - operation capability vocabulary
 * (features/feature-44-alumni-contribution-model.md, API Requirements).
 *
 * Each contribution operation names exactly one capability. The names are
 * vocabulary only: no role, rank or wildcard grants any of them. Grants are
 * DENY BY DEFAULT because the owner grant decision (OWNER-GRANT-001) is not
 * made. AlumniContributionCapabilityGuard (alumni-contribution-capability.guard.ts)
 * ENFORCES the capability on every contribution controller (model, custody,
 * read, index and the deprecated legacy reads), after the Roles gate; with the
 * grant table empty, every such request is refused with 403.
 *
 * One exception (J175, PROVISIONAL): LINK_FINANCE is also a named school
 * capability (feature 30). Its routes are on their own controller and are
 * admitted by a stored grant at the contribution's school
 * (alumni-finance-link-access.guard.ts); the empty row below stays unread.
 */
export const ALUMNI_CONTRIBUTION_CAPABILITIES = {
  READ: 'alumni.contribution.read',
  OFFER: 'alumni.contribution.offer',
  ACCEPT: 'alumni.contribution.accept',
  COMPLETE: 'alumni.contribution.complete',
  LINK_FINANCE: 'alumni.contribution.link-finance',
  CORRECT: 'alumni.contribution.correct',
} as const;

export type AlumniContributionCapability =
  (typeof ALUMNI_CONTRIBUTION_CAPABILITIES)[keyof typeof ALUMNI_CONTRIBUTION_CAPABILITIES];

export const ALUMNI_CONTRIBUTION_CAPABILITY_LIST: readonly AlumniContributionCapability[] =
  Object.values(ALUMNI_CONTRIBUTION_CAPABILITIES);

/**
 * Approved grants per capability. Empty on purpose (OWNER-GRANT-001 open):
 * an approved grant table replaces this record only through an owner decision.
 */
export const ALUMNI_CONTRIBUTION_CAPABILITY_GRANTS: Readonly<
  Record<AlumniContributionCapability, readonly string[]>
> = Object.freeze({
  'alumni.contribution.read': [],
  'alumni.contribution.offer': [],
  'alumni.contribution.accept': [],
  'alumni.contribution.complete': [],
  'alumni.contribution.link-finance': [],
  'alumni.contribution.correct': [],
});

/**
 * Deny-by-default grant check. A capability is granted only when an approved
 * grant names one of the principal's grant keys; an unknown capability, an
 * empty grant list or a principal with no keys is refused. Role labels are
 * never matched by rank or wildcard.
 */
export function alumniContributionCapabilityGranted(
  capability: string,
  principalGrantKeys: readonly string[] | undefined,
): boolean {
  if (!ALUMNI_CONTRIBUTION_CAPABILITY_LIST.includes(capability as never)) {
    return false;
  }
  const grants =
    ALUMNI_CONTRIBUTION_CAPABILITY_GRANTS[
      capability as AlumniContributionCapability
    ];
  if (!principalGrantKeys || principalGrantKeys.length === 0) return false;
  return grants.some((grant) => principalGrantKeys.includes(grant));
}

export const ALUMNI_CONTRIBUTION_CAPABILITY_METADATA =
  'alumni_contribution_capability';

/**
 * Names the capability an operation requires. The operation catalogue reads
 * it, and AlumniContributionCapabilityGuard enforces it; a route on a guarded
 * controller without this decorator is refused (fail closed).
 */
export const RequiresAlumniContributionCapability = (
  capability: AlumniContributionCapability,
) => SetMetadata(ALUMNI_CONTRIBUTION_CAPABILITY_METADATA, capability);
