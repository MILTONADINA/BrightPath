import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { JourneyEvidence } from '../alumni-journey-claims.helper';
import type { AlumniOutcomeField } from '../alumni-outcome-grants.port';

export type EvidenceFamily = 'METRIC_VALUES' | 'GEOGRAPHY' | 'JOURNEY';
export type CoarseLevel = 'COUNTRY' | 'REGION';
/**
 * Every family a school names approvers for and a release admits. The four join
 * the closed list of nomination families with approver-grants round 4.
 */
export type EvidenceApproverFamily = EvidenceFamily | 'WIRE_PREREQUISITE';

/** Supplied only by an authenticated, scope-bound receipt reader, never a DTO. */
export interface EvidencePolicy {
  versionRef: string;
  sourceInventoryRef: string;
  purpose: string;
  audience: string;
  legalBasisRef: string;
  retentionRef: string;
  correctionRef: string;
  methodologyRef: string;
  publishedBy: string;
  authoredBy: string;
  effectiveFrom: Date;
  effectiveUntil: Date;
  minCohort: number;
}

export interface SourceGrant {
  field: AlumniOutcomeField;
  purpose: string;
  audience: string;
  effectiveFrom: Date;
  effectiveUntil: Date;
  withdrawn: boolean;
  evidenceRef: string;
}

export interface SourceMember {
  subjectId: string;
  sourceRef: string;
  grants: readonly SourceGrant[];
  /** Result of the policy's approved source predicate, not an editable total. */
  matches: boolean | null;
  country: string | null;
  region: string | null;
}

interface ReceiptBasis {
  id: string;
  tenantId: string;
  organizationId: string;
  family: EvidenceFamily;
  policy: EvidencePolicy;
  snapshotAt: Date;
  expiresAt: Date;
  sourceEvidenceRef: string;
  reason: string;
  /** Submission id of the version in force that this one corrects, else null. */
  supersedesRef: string | null;
}

export interface MetricReceipt extends ReceiptBasis {
  family: 'METRIC_VALUES';
  metricId: string;
  definitionVersion: number;
  field: AlumniOutcomeField;
  reducer: 'COUNT_MATCHES';
  denominatorRule: 'GRANTED_POPULATION';
  nonresponseEvidenceRef: string;
  cohortDigest: string;
  members: readonly SourceMember[];
}

export interface GeographyReceipt extends ReceiptBasis {
  family: 'GEOGRAPHY';
  level: CoarseLevel;
  filterKey: string;
  members: readonly SourceMember[];
}

export interface JourneyReceipt extends ReceiptBasis {
  family: 'JOURNEY';
  evidence: JourneyEvidence;
  /** Independently verified cache admission, not just a signature reference. */
  cacheVerifiedUntil: Date | null;
}

export type VerifiedEvidence =
  MetricReceipt | GeographyReceipt | JourneyReceipt;

/** What a picker needs of one verified receipt: no member, total or value. */
export interface VerifiedReceiptSummary {
  id: string;
  snapshotAt: Date;
  expiresAt: Date;
  policyVersionRef: string;
  reason: string;
}

export interface EvidenceReceiptReader {
  /**
   * The verified receipts of the caller's school and family, ascending by id,
   * after the given id. Optional: a reader that cannot list is answered as
   * unavailable, never as an empty list.
   */
  listVerified?(
    db: Prisma.TransactionClient,
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    page: { after?: string; take: number },
  ): Promise<VerifiedReceiptSummary[]>;

  /**
   * Authenticate original receipts and resolve immutable published policy,
   * exact source inventory/predicate, profile admission and live grants inside
   * this transaction. Return null for unknown/revoked/unverified authority.
   * Never accept caller totals, booleans asserting verification, or old rows
   * mapped/imported into a new authority. The only input is a receipt identity.
   */
  loadVerified(
    db: Prisma.TransactionClient,
    ctx: AlumniOutcomesContext,
    family: EvidenceFamily,
    receiptId: string,
  ): Promise<VerifiedEvidence | null>;
}

/** A caller that writes on the answer passes its own transaction (FR-026). */
export interface NamedEvidenceApprover {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: ApproverFamily | EvidenceApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /**
   * Present where the answer needs a transaction of its own: runs `write` with
   * the approver to ask, while no nomination of the school can be withdrawn.
   */
  whileHeld?<T>(write: (held: NamedEvidenceApprover) => Promise<T>): Promise<T>;
}

/** Runs a publication against the approver its binding can hold, if it can. */
export function withHeldApprover<T>(
  approvers: NamedEvidenceApprover,
  write: (held: NamedEvidenceApprover) => Promise<T>,
): Promise<T> {
  return approvers.whileHeld ? approvers.whileHeld(write) : write(approvers);
}

export interface EvidenceReleaseAdmission {
  isAdmitted(
    ctx: AlumniOutcomesContext,
    family: EvidenceApproverFamily,
  ): Promise<boolean>;
}

/** Module tokens: the three bindings a real activation replaces. */
export const EVIDENCE_RECEIPT_READER = Symbol('EVIDENCE_RECEIPT_READER');
export const NAMED_EVIDENCE_APPROVER = Symbol('NAMED_EVIDENCE_APPROVER');
export const EVIDENCE_RELEASE_ADMISSION = Symbol('EVIDENCE_RELEASE_ADMISSION');

export class NoEvidenceReleaseAdmission implements EvidenceReleaseAdmission {
  isAdmitted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** No implied approval or synthetic receipt when a shared binding is absent. */
export class UnavailableEvidenceReceipts implements EvidenceReceiptReader {
  loadVerified(): Promise<null> {
    return Promise.resolve(null);
  }
}

export class NoNamedEvidenceApprover implements NamedEvidenceApprover {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
