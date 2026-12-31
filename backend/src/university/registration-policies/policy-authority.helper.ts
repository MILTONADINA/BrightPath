import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { lockApproverSchool } from '../../approver-grants/approver-grants-clock.helper';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import type { PolicyFamily } from './policy-contract';

/** The verified session's person in its own leaf school. */
export interface PolicyActor {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly secondFactorVerified: boolean;
  readonly impersonated: boolean;
}
export type PolicyApprovers = Pick<
  NamedApproverService,
  'isNamedApprover' | 'requireNamedApprover'
>;
/** The stored school grant that lets a person draft without being named. */
export const POLICY_DRAFT_CAPABILITY = 'tertiary.policy.publish';
export const POLICY_APPROVER_FAMILIES: Readonly<
  Record<PolicyFamily, ApproverFamily>
> = {
  workload: 'tertiary.policy.workload',
  section: 'tertiary.policy.section',
  browse: 'tertiary.policy.browse',
  waitlist: 'tertiary.policy.waitlist',
  registration: 'tertiary.policy.registration',
  late_transition: 'tertiary.policy.late_transition',
};
const logger = new Logger('TertiaryPolicyAuthority');
export function policyAuthorityRefused(): never {
  logger.warn('TERTIARY_POLICY_AUTHORITY_REFUSED');
  throw new ForbiddenException({ code: 'TERTIARY_POLICY_AUTHORITY_REFUSED' });
}

/**
 * Stored grants only; a role label admits nobody. Drafting and reading: the
 * school named the person for the family, or granted the drafting capability.
 * Publishing and withdrawing: the school named the person for the family.
 * Every caller takes the school grant lock before it reads the ledger.
 */
export async function requirePolicyAuthority(
  tx: Prisma.TransactionClient,
  actor: PolicyActor,
  family: PolicyFamily,
  action: 'draft' | 'publish' | 'withdraw' | 'read',
  approvers: PolicyApprovers,
): Promise<void> {
  if (actor.impersonated) policyAuthorityRefused();
  const { tenantId, organizationId, userId } = actor;
  await assertLeafSchool(tx, tenantId, organizationId);
  const named = POLICY_APPROVER_FAMILIES[family];
  if (action === 'publish' || action === 'withdraw') {
    await approvers.requireNamedApprover(organizationId, named, userId, tx);
    return;
  }
  await lockApproverSchool(tx, tenantId, organizationId);
  if (await approvers.isNamedApprover(organizationId, named, userId, tx))
    return;
  if (
    !(await holdsCapability(
      tenantId,
      organizationId,
      POLICY_DRAFT_CAPABILITY,
      userId,
      new Date(),
      tx,
      actor.secondFactorVerified,
    ))
  )
    policyAuthorityRefused();
}
