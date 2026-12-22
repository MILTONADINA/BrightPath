import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import type { PolicyFamily } from './policy-contract';
import { requirePolicyProposer } from '../university-governance-roles';
import { requireSchoolNamedApprover } from '../../approver-grants/named-approver-check.helper';

export interface PolicyActor extends UniversityAuthorizationContext {
  readonly mfaVerified: boolean;
  readonly impersonated: boolean;
}
const logger = new Logger('TertiaryPolicyAuthority');
export function policyAuthorityRefused(): never {
  logger.warn('TERTIARY_POLICY_AUTHORITY_REFUSED');
  throw new ForbiddenException({ code: 'TERTIARY_POLICY_AUTHORITY_REFUSED' });
}
/** A school-named grant, not an office or rank. No issuer is invented here.
 * The shared issuer must catalogue these operations before issuing them.
 */
export async function requirePolicyAuthority(
  tx: Prisma.TransactionClient,
  actor: PolicyActor,
  organizationId: string,
  family: PolicyFamily,
  action: 'draft' | 'publish' | 'withdraw',
  at: Date,
): Promise<void> {
  if (
    actor.impersonated ||
    !scopeCoversOrganization(actor.organizationScope, organizationId)
  )
    policyAuthorityRefused();
  await assertLeafSchool(tx, actor.tenantId, organizationId);
  // Drafting needs a proposing role here, not approval; publication still
  // rejects its author and requires the school-named approver.
  if (action === 'draft') return requirePolicyProposer(actor, organizationId);
  await requireSchoolNamedApprover(tx, {
    tenantId: actor.tenantId,
    organizationId,
    personId: actor.userId,
    family: `tertiary.policy.${family}`,
    at,
  });
}
