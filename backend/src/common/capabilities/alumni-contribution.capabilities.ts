import { SetMetadata } from '@nestjs/common';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - operation capability vocabulary
 * (features/feature-44-alumni-contribution-model.md, API Requirements).
 *
 * Each contribution operation names exactly one capability. The names are
 * vocabulary only: no role, rank or wildcard grants any of them. Grants are
 * DENY BY DEFAULT because the owner grant decision (OWNER-GRANT-001) is not
 * made; until it is, routes stay behind their existing Roles gate and the
 * release-admission guard, and this file grants nothing new.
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
 * Names the capability an operation requires, for the operation catalogue and
 * a future enforcing guard. It does not grant or enforce anything by itself.
 */
export const RequiresAlumniContributionCapability = (
  capability: AlumniContributionCapability,
) => SetMetadata(ALUMNI_CONTRIBUTION_CAPABILITY_METADATA, capability);
