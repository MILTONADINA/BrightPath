import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import type { PolicyFamily } from './policy-contract';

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
  const grant = await tx.access_grants.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      principal_id: actor.userId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      granted_by: { not: actor.userId },
      operations: { has: `tertiary.policy.${family}.${action}` },
      effective_from: { lte: at },
      AND: [
        { OR: [{ effective_to: null }, { effective_to: { gt: at } }] },
        {
          mfa_condition: {
            in: actor.mfaVerified ? ['NONE', 'REQUIRED'] : ['NONE'],
          },
        },
      ],
    },
    orderBy: { id: 'asc' },
  });
  if (!grant) policyAuthorityRefused();
  const revoked = await tx.access_grant_revocations.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      grant_id: grant.id,
      revoked_at: { lte: at },
    },
    select: { id: true },
  });
  // Multiple grants never rescue a revoked one; safe refusal is retryable after
  // the authority issuer resolves the duplicate grant history.
  if (revoked) policyAuthorityRefused();
}
