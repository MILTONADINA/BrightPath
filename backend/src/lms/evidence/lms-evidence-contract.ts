import type { Prisma } from '@prisma/client';
import type { AuditLogWithFactTx } from '../../audit/integrity/audit-legacy-with-fact.helper';

export const LMS_EVIDENCE_OPERATIONS = {
  measurement: 'lms.measurement.evidence.record',
} as const;
export type EvidenceFamily = keyof typeof LMS_EVIDENCE_OPERATIONS;
export type EvidenceTx = AuditLogWithFactTx &
  Pick<
    Prisma.TransactionClient,
    | 'audit_logs'
    | 'access_grants'
    | 'access_grant_revocations'
    | '$executeRaw'
    | '$queryRaw'
    | 'organizations'
    | 'profiles'
    | 'lms_measurement_evidence'
  >;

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
    family: EvidenceFamily,
    personId: string,
    tenantId: string,
    /** The writing or reading transaction itself: the grant is read under it. */
    tx: Prisma.TransactionClient,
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
