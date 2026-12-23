/**
 * Feature 30 FR-072: the one answer to "does person P hold capability C at
 * school S of tenant T at `now`". Grant store only; backend Prisma bypasses
 * RLS, so every condition is written here. Nothing is cached.
 *
 * Not the authority for a tenant owner, a platform operator or a per-record
 * right (assigned course, guardian relationship, record ownership). Duty
 * pairs are refused at issue.
 */
import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  activePerson,
  schoolMember,
} from '../../approver-grants/approver-grants-read.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { rolesHolding } from './first-school-role.catalogue';
import { afterId, readLiveGrantPages } from './live-grant-pages.helper';
import { activeLeafSchools } from './school-capability-grants.helper';

export type CapabilityHoldingClient = Pick<
  Prisma.TransactionClient,
  | 'access_grants'
  | 'access_grant_revocations'
  | 'profiles'
  | 'organizations'
  | 'user_roles'
>;

const PAGE = 200;

/**
 * `principalId` is the REAL actor: the caller refuses impersonation first
 * (requireSchoolCapability does), because this reader cannot see it.
 *
 * True only when a grant holds the capability under the factors the caller has
 * proved. A grant that needs a second factor, without `secondFactorVerified`,
 * never answers true: when only such grants hold it, the call throws
 * SECURITY.STEP_UP.REQUIRED so the caller can demand step-up.
 */
export async function holdsCapability(
  tenantId: string,
  organizationId: string,
  capability: string,
  principalId: string,
  now: Date,
  tx: CapabilityHoldingClient,
  secondFactorVerified = false,
): Promise<boolean> {
  // An empty id must never widen a predicate.
  if (!tenantId || !organizationId || !capability || !principalId) return false;
  const leaves = await activeLeafSchools(tx, tenantId, [organizationId]);
  if (!leaves.has(organizationId)) return false;
  // Live in THIS school: an active profile and a membership row there.
  if (!(await activePerson(tx, tenantId, principalId))) return false;
  if (!(await schoolMember(tx, tenantId, organizationId, principalId)))
    return false;
  const roles = rolesHolding(capability).filter(
    (role) => role !== 'platform_operator',
  );
  const { rows } = await readLiveGrantPages({
    cap: PAGE,
    readPage: (after) =>
      tx.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          scope_kind: 'SCHOOL',
          principal_id: principalId,
          status: 'ACTIVE',
          effective_from: { lte: now },
          // The reader is given no purpose.
          purposes: { isEmpty: true },
          AND: [
            { OR: [{ effective_to: null }, { effective_to: { gt: now } }] },
            {
              OR: [
                { role: { in: roles } },
                { role: null, operations: { has: capability } },
              ],
            },
          ],
          ...afterId(after),
        },
        select: { id: true, mfa_condition: true },
        orderBy: { id: 'asc' },
        take: PAGE,
      }),
    keepLive: async (page) => {
      if (page.length === 0) return page;
      const revoked = await tx.access_grant_revocations.findMany({
        where: {
          tenant_id: tenantId,
          grant_id: { in: page.map((row) => row.id) },
        },
        select: { grant_id: true },
        take: PAGE,
      });
      const gone = new Set(revoked.map((row) => row.grant_id));
      return page.filter((row) => !gone.has(row.id));
    },
  });
  // A read cut short can only hide a live row, so no row found answers no.
  if (rows.length === 0) return false;
  if (secondFactorVerified || rows.some((row) => row.mfa_condition === 'NONE'))
    return true;
  throw new DomainException(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'A second factor is required for this action',
  );
}

type CapabilityRequest = Parameters<typeof requestGrantPrincipalId>[0] &
  Parameters<typeof requestTenantId>[0];

/**
 * The route guard form: tenant and actor come from the authenticated request,
 * an impersonated request is refused before any read, and a person who does
 * not hold the capability is refused.
 */
export async function requireSchoolCapability(
  request: CapabilityRequest,
  organizationId: string,
  capability: string,
  tx: CapabilityHoldingClient,
  secondFactorVerified = false,
): Promise<void> {
  const actor = requestGrantPrincipalId(request);
  const held = await holdsCapability(
    requestTenantId(request),
    organizationId,
    capability,
    actor,
    new Date(),
    tx,
    secondFactorVerified,
  );
  if (held) return;
  // Closed words only: no person, tenant or school.
  new Logger('SchoolCapability').warn(
    `school_capability_denied_total{capability=${capability}}`,
  );
  throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}
