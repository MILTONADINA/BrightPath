import type { Prisma } from '@prisma/client';

/** No method takes a time: the database clock decides (feature-30 FR-026).
 * A consumer that writes on the answer MUST pass its own transaction.
 */
export interface NamedApproverPort {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}
export interface NamedApproverRequest {
  user?: {
    tenant_id?: string | null;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}
export type ApproverDecision =
  'NAMED_APPROVER' | 'APPROVER_NOT_NAMED_YET' | 'APPROVER_NOT_NAMED';
