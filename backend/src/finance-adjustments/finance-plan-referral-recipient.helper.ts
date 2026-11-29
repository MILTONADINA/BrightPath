import type { Prisma } from '@prisma/client';
import { liveSchoolGrantRows } from '../auth/role-grants/school-capability-grants.helper';
import { SCHOOL_ROLES } from '../auth/role-grants/first-school-role.catalogue';
import {
  FINANCE_ADJUSTMENTS_GRANTS,
  financeAdjustmentsCapabilitiesForRole,
} from '../common/capabilities/finance-adjustments.capabilities';

/** The capability a referral recipient must hold (FR-026). */
export const REFERRAL_READ_CAPABILITY = 'finance.plan.referral.read';

/** Optional injection token for a role mapping (tests); the default is the vocabulary's. */
export const REFERRAL_ROLE_GRANTS = 'FINANCE_REFERRAL_ROLE_GRANTS';

export type ReferralRoleGrants = Parameters<
  typeof financeAdjustmentsCapabilitiesForRole
>[1];

type GrantClient = Pick<
  Prisma.TransactionClient,
  'access_grants' | 'access_grant_revocations' | 'organizations'
>;

/**
 * Does `recipientId` hold, NOW, a live SCHOOL grant at `organizationId` of
 * `tenantId` whose role carries `finance.plan.referral.read`?
 *
 * The role-grant store's current-grant read (`liveSchoolGrantRows`: status
 * ACTIVE, inside its interval, no revocation fact, active leaf school of the
 * tenant) answers which roles the principal holds; the finance vocabulary's
 * own role mapping (`financeAdjustmentsCapabilitiesForRole`) answers which of
 * those roles carry the capability. `schoolCapabilityGrants` is not used: its
 * capability type is the closed list A catalogue, which this capability is not
 * part of. No role is mapped today, so the answer is false for everyone.
 */
export async function recipientHoldsReferralCapability(
  client: GrantClient,
  scope: { tenantId: string; organizationId: string },
  recipientId: string,
  grants: ReferralRoleGrants = FINANCE_ADJUSTMENTS_GRANTS,
): Promise<boolean> {
  const roles = SCHOOL_ROLES.filter((role) =>
    financeAdjustmentsCapabilitiesForRole(role, grants).includes(
      REFERRAL_READ_CAPABILITY,
    ),
  );
  if (roles.length === 0) return false;
  const read = await liveSchoolGrantRows(client, {
    tenantId: scope.tenantId,
    principalId: recipientId,
    roles,
  });
  return (
    read.complete &&
    read.rows.some((row) => row.organizationId === scope.organizationId)
  );
}
