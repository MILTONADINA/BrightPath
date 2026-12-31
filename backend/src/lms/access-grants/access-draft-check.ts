import { Prisma } from '@prisma/client';
import { sha256Hex } from '../../common/graph-security-audit-chain-core.helper';
import {
  accessScope,
  canonical,
  unavailable,
  type AccessActor,
  type DecisionInput,
} from './access-governance';

/** Commits to the school, the operation and every field, the drafter included. */
export const draftDigest = (
  actor: AccessActor,
  operation: string,
  input: DecisionInput,
) => sha256Hex(canonical({ scope: accessScope(actor), operation, input }));

/**
 * The second person is the requester's own stored draft of exactly this
 * decision, never a name the approver typed. Call it under the school lock.
 */
export async function requireAccessDraft(
  tx: Prisma.TransactionClient,
  actor: AccessActor,
  operation: string,
  input: DecisionInput,
): Promise<void> {
  const draft = await tx.lms_access_decision_drafts.findFirst({
    where: {
      ...accessScope(actor),
      operation_id: operation,
      intent_id: input.intentId,
      drafter_id: input.requestedBy,
      request_digest: draftDigest(actor, operation, input),
    },
    select: { id: true },
  });
  if (!draft) unavailable('LMS.ACCESS.DRAFT_REQUIRED');
}
