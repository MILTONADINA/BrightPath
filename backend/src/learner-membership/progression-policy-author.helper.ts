import type { Prisma } from '@prisma/client';
import type { NamedApproverPort } from '../approver-grants/named-approver.service';
import {
  POLICY_APPROVE,
  POLICY_APPROVER_FAMILY,
  type ProgressionPolicyActor,
} from './progression-policy-contract';
import { requirePolicyGrant } from './progression-policy-grants.helper';

/**
 * FR-012 policy publication (c): who may draft, list and read. A person the
 * school named for `progression.policy`, or the holder of the school-issued
 * operation grant. Approval is not decided here.
 */
export async function requirePolicyAuthor(
  tx: Prisma.TransactionClient,
  actor: ProgressionPolicyActor,
  approvers: NamedApproverPort,
): Promise<void> {
  const named = await approvers.isNamedApprover(
    actor.organizationId,
    POLICY_APPROVER_FAMILY,
    actor.actorId,
    tx,
  );
  if (!named) await requirePolicyGrant(tx, actor, POLICY_APPROVE);
}
