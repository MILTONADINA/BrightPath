/**
 * Feature 83 D2 - rights case intake, identity, clock and closure (pure).
 *
 * FR-012 / FR-013 / FR-014, US-83.7, US-83.11 (BP-PRIVACY-RIGHTS-001).
 *
 * Intake is identity-opaque: duplicate, impostor, guardian/agent,
 * cross-tenant and inaccessible-channel requests all yield one case identity
 * and an indistinguishable acknowledgement. Deadlines come only from the
 * active jurisdiction policy version; there is no built-in number of days.
 */
import { createHash } from 'crypto';

export const RIGHTS_CASE_TYPES = [
  'ACCESS',
  'PORTABILITY',
  'CORRECTION',
  'RESTRICTION',
  'OBJECTION',
  'ERASURE',
] as const;
export type RightsCaseType = (typeof RIGHTS_CASE_TYPES)[number];

export const RIGHTS_CASE_STATUSES = [
  'RECEIVED',
  'IDENTITY_VERIFIED',
  'DECIDED',
  'FULFILLING',
  'CLOSED',
  'APPEALED',
] as const;
export type RightsCaseStatus = (typeof RIGHTS_CASE_STATUSES)[number];

export const RIGHTS_STORES = [
  'DATABASE',
  'AUTH',
  'STORAGE',
  'SEARCH',
  'CACHE',
  'DEVICE',
  'PROVIDER',
  'BACKUP',
  'TOMBSTONE',
] as const;
export type RightsStore = (typeof RIGHTS_STORES)[number];

export type WorkItemState = 'PENDING' | 'DONE' | 'FAILED' | 'EXCEPTED';

export const REQUESTER_AUTHORITIES = [
  'SUBJECT',
  'REPRESENTATIVE',
  'CONTROLLER_INSTRUCTION',
  'UNRELATED',
  'UNVERIFIED',
] as const;
export type RequesterAuthority = (typeof REQUESTER_AUTHORITIES)[number];

/** Canonicalises a claimed subject identifier before hashing (no raw storage). */
export function subjectDigest(
  tenantId: string,
  claimedSubject: string,
): string {
  return createHash('sha256')
    .update(`${tenantId}\u0000${claimedSubject.trim().toLowerCase()}`)
    .digest('hex');
}

/**
 * One case identity per (tenant, claimed subject, type) while a case is open.
 * The claimed identifier is hashed, so the key reveals nothing and exists
 * whether or not the subject does.
 */
export function rightsCaseDedupeKey(
  tenantId: string,
  claimedSubject: string,
  type: RightsCaseType,
): string {
  return createHash('sha256')
    .update(`${subjectDigest(tenantId, claimedSubject)}\u0000${type}`)
    .digest('hex');
}

export interface ExistingCaseRef {
  readonly id: string;
  readonly dedupeKey: string;
  readonly status: RightsCaseStatus;
}

export type CaseIdentityVerdict =
  | { readonly action: 'REUSE'; readonly caseId: string }
  | { readonly action: 'OPEN'; readonly dedupeKey: string };

/** US-83.7: duplicates reconcile into the open case; closed cases do not. */
export function rightsCaseIdentity(
  dedupeKey: string,
  existing: readonly ExistingCaseRef[],
): CaseIdentityVerdict {
  const open = existing.find(
    (c) => c.dedupeKey === dedupeKey && c.status !== 'CLOSED',
  );
  return open
    ? { action: 'REUSE', caseId: open.id }
    : { action: 'OPEN', dedupeKey };
}

/** The only acknowledgement intake ever returns (no existence signal). */
export interface RightsIntakeAcknowledgement {
  readonly caseRef: string;
  readonly status: 'RECEIVED';
}

export function intakeAcknowledgement(
  caseId: string,
): RightsIntakeAcknowledgement {
  return { caseRef: caseId, status: 'RECEIVED' };
}

export interface JurisdictionClockPolicy {
  readonly policyVersion: string;
  readonly clockOrigin: 'INTAKE' | 'IDENTITY_VERIFIED';
  /** Supplied only by counsel's matrix; null means not yet supplied. */
  readonly responseDays: number | null;
}

export type DeadlineVerdict =
  | {
      readonly state: 'RUNNING';
      readonly origin: Date;
      readonly deadline: Date;
      readonly policyVersion: string;
    }
  | { readonly state: 'NOT_STARTED'; readonly reason: 'IDENTITY_PENDING' }
  | { readonly state: 'UNDEFINED'; readonly reason: 'POLICY_MISSING' };

/** FR-014: clock origin and duration come from the policy row, never a default. */
export function rightsDeadline(
  policy: JurisdictionClockPolicy | null,
  intakeAt: Date,
  identityVerifiedAt: Date | null,
): DeadlineVerdict {
  if (!policy || policy.responseDays === null || policy.responseDays <= 0) {
    return { state: 'UNDEFINED', reason: 'POLICY_MISSING' };
  }
  const origin =
    policy.clockOrigin === 'INTAKE' ? intakeAt : identityVerifiedAt;
  if (!origin) return { state: 'NOT_STARTED', reason: 'IDENTITY_PENDING' };
  return {
    state: 'RUNNING',
    origin,
    deadline: new Date(origin.getTime() + policy.responseDays * 86_400_000),
    policyVersion: policy.policyVersion,
  };
}

export type AuthorityVerdict =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly code: 'RIGHTS.SUBJECT.UNRESOLVED' };

/**
 * FR-014 / US-83.8: an unrelated or unverified requester is refused with the
 * same code as an absent subject, so the refusal reveals nothing.
 */
export function requesterAuthorityAllowed(
  authority: RequesterAuthority,
  evidenceRef: string | null,
): AuthorityVerdict {
  if (authority === 'UNRELATED' || authority === 'UNVERIFIED') {
    return { allowed: false, code: 'RIGHTS.SUBJECT.UNRESOLVED' };
  }
  if (!evidenceRef)
    return { allowed: false, code: 'RIGHTS.SUBJECT.UNRESOLVED' };
  return { allowed: true };
}

const TRANSITIONS: Readonly<
  Record<RightsCaseStatus, readonly RightsCaseStatus[]>
> = {
  RECEIVED: ['IDENTITY_VERIFIED', 'DECIDED'],
  IDENTITY_VERIFIED: ['DECIDED'],
  DECIDED: ['FULFILLING', 'CLOSED', 'APPEALED'],
  FULFILLING: ['CLOSED'],
  CLOSED: ['APPEALED'],
  APPEALED: ['DECIDED'],
};

export function rightsTransitionAllowed(
  from: RightsCaseStatus,
  to: RightsCaseStatus,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export interface WorkItemView {
  readonly store: RightsStore;
  readonly state: WorkItemState;
  readonly lawfulExceptionRef: string | null;
}

export type ClosableVerdict =
  | { readonly closable: true }
  | { readonly closable: false; readonly openStores: RightsStore[] };

/** US-83.11: a case closes only when every item is DONE or lawfully EXCEPTED. */
export function rightsClosable(
  items: readonly WorkItemView[],
): ClosableVerdict {
  const open = items
    .filter(
      (i) =>
        !(
          i.state === 'DONE' ||
          (i.state === 'EXCEPTED' && !!i.lawfulExceptionRef)
        ),
    )
    .map((i) => i.store);
  return open.length === 0
    ? { closable: true }
    : { closable: false, openStores: open };
}
