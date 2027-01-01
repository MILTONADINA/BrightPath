import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { Prisma } from '@prisma/client';
import type { AuditLogWithFactTx } from '../../audit/integrity/audit-legacy-with-fact.helper';

export const LMS_EVIDENCE_OPERATIONS = {
  discussion: 'lms.discussion.policy.publish',
  completion: 'lms.completion.evidence.record',
  measurement: 'lms.measurement.evidence.record',
  media: 'lms.media.representation.record',
} as const;
export type EvidenceFamily = keyof typeof LMS_EVIDENCE_OPERATIONS;
// The whole transaction client: the named-approver check takes it as is.
export type EvidenceTx = AuditLogWithFactTx & Prisma.TransactionClient;

export interface EvidenceActor {
  tenantId: string;
  personId: string;
  organizationIds: readonly string[];
}
export interface EvidenceCommand {
  organizationId: string;
  intentId: string;
  baseVersion: number;
  preparedBy: string;
  reason: string;
  evidenceRef: string;
}
export interface EvidenceReceipt {
  id: string;
  version: number;
  supersedesId: string | null;
}

/** A2: binding supplied by the school-named grant owner, never by a role label. */
export interface LmsEvidenceAuthority {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: ApproverFamily,
    personId: string,
    tenantId: string,
    tx: EvidenceTx,
  ): Promise<boolean>;
  isOperationAdmitted(
    operation: string,
    actor: EvidenceActor,
    organizationId: string,
  ): Promise<boolean>;
}
export const noLmsEvidenceAuthority: LmsEvidenceAuthority = {
  isNamedApprover: () => Promise.resolve(false),
  isOperationAdmitted: () => Promise.resolve(false),
};
