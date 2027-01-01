import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';

export type GovernanceFamily =
  | 'lms_capability_profile'
  | 'lms_external_resource_registry'
  | 'lms_transfer_limits';

export interface GovernanceActor {
  tenantId: string;
  schoolId: string;
  personId: string;
  scope: ActorOrganizationScope;
  /** The request's session, for the second factor read under the lock. */
  sessionId?: string | null;
}

export interface GovernanceCommand {
  family: GovernanceFamily;
  intentId: string;
  baseVersion: number;
  sourceRef: string;
  reason: string;
}

/** Immutable, server-resolved evidence; callers provide a reference, not values. */
export interface GovernanceSource {
  tenantId: string;
  schoolId: string;
  family: GovernanceFamily;
  profileVersion: string;
  artifactRef: string;
  subjectId: string;
  effectiveFrom: Date;
  effectiveTo: Date;
  provenance: string;
  state: 'published' | 'withdrawn';
  values: Prisma.InputJsonObject;
}

export interface AdmittedLmsProfile {
  version: string;
  artifactRef: string;
  operationIds: ReadonlySet<string>;
}

export interface GovernanceAdmissionPort {
  current(
    tenantId: string,
    schoolId: string,
  ): Promise<AdmittedLmsProfile | null>;
}

export interface GovernanceSourcePort {
  load(
    tenantId: string,
    schoolId: string,
    sourceRef: string,
  ): Promise<GovernanceSource | null>;
  isCurrent(
    tenantId: string,
    schoolId: string,
    sourceRef: string,
  ): Promise<boolean>;
  /** In the writing transaction, after the school lock; it throws to refuse. */
  assertApprovable(
    transaction: Prisma.TransactionClient,
    approval: GovernanceApproval,
  ): Promise<void>;
}

export interface GovernanceApproval {
  tenantId: string;
  schoolId: string;
  family: GovernanceFamily;
  sourceRef: string;
  personId: string;
  sessionId?: string | null;
  baseVersion: number;
}

/** Issuer and real family bindings are owned by bld-approver-grants-1222. */
export interface NamedLmsApproverPort {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: ApproverFamily,
    personId: string,
    /** With a transaction, revalidate and lock the grant in THAT transaction. */
    transaction?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

export interface TransferPolicyPort {
  maxBytesFor(
    tenantId: string,
    schoolId: string,
    profileVersion: string,
    category: string,
  ): Promise<number | null>;
}

export const LMS_GOVERNANCE_ADMISSION = Symbol('LMS_GOVERNANCE_ADMISSION');
export const LMS_GOVERNANCE_SOURCE = Symbol('LMS_GOVERNANCE_SOURCE');
export const LMS_GOVERNANCE_APPROVERS = Symbol('LMS_GOVERNANCE_APPROVERS');
export const LMS_GOVERNANCE_STORAGE = Symbol('LMS_GOVERNANCE_STORAGE');

export const noGovernanceAdmission: GovernanceAdmissionPort = {
  current: () => Promise.resolve(null),
};
export const noGovernanceSource: GovernanceSourcePort = {
  load: () => Promise.resolve(null),
  isCurrent: () => Promise.resolve(false),
  assertApprovable: () => Promise.reject(new Error('no governance source')),
};
export const noNamedLmsApprovers: NamedLmsApproverPort = {
  isNamedApprover: () => Promise.resolve(false),
};
export const noGovernanceStorage: TransferPolicyPort = {
  maxBytesFor: () => Promise.resolve(null),
};

export function governanceOperation(
  family: GovernanceFamily,
  action: 'publish' | 'read',
): string {
  return `lms.governance.${family}.${action}`;
}
