/**
 * Feature 83 D2 - specific, versioned, authorised consent (pure).
 *
 * FR-007 / FR-008, US-83.5 (BP-BLUEPRINT-0434-CONSENT-001).
 *
 * A grant covers one exact purpose, an explicit field set and one audience,
 * under one notice version, given by the right authority. Age thresholds come
 * from the jurisdiction matrix (LB-08), so callers pass the resolved age basis;
 * UNKNOWN is never treated as adult. No consent or legal basis is invented.
 */

export type ConsentAuthority = 'SUBJECT' | 'REPRESENTATIVE';
export type AgeBasis = 'ADULT' | 'MINOR' | 'UNKNOWN';

export interface ScopedConsentGrant {
  readonly subjectRef: string;
  readonly grantorRef: string;
  readonly authority: ConsentAuthority;
  /** True only while the representative relationship is current. */
  readonly representativeRelationshipCurrent: boolean;
  readonly ageBasis: AgeBasis;
  readonly purpose: string;
  readonly fields: readonly string[];
  readonly audience: string;
  readonly noticeVersion: string;
  readonly grantedAt: Date;
  readonly withdrawnAt: Date | null;
}

export interface ConsentRequirement {
  readonly purpose: string;
  readonly fields: readonly string[];
  readonly audience: string;
  /** The notice version currently in force for this purpose. */
  readonly noticeVersion: string;
}

export type ConsentDefect =
  | 'CONSENT.GRANT.ABSENT'
  | 'CONSENT.GRANT.WITHDRAWN'
  | 'CONSENT.PURPOSE.MISMATCH'
  | 'CONSENT.FIELD.OUT_OF_SCOPE'
  | 'CONSENT.AUDIENCE.MISMATCH'
  | 'CONSENT.NOTICE.STALE'
  | 'CONSENT.AUTHORITY.INVALID'
  | 'CONSENT.AGE_BASIS.UNKNOWN'
  | 'CONSENT.GRANT.FUTURE';

export type ConsentVerdict =
  | { readonly valid: true }
  | { readonly valid: false; readonly code: ConsentDefect };

function authorityDefect(grant: ScopedConsentGrant): ConsentDefect | null {
  if (grant.ageBasis === 'UNKNOWN') return 'CONSENT.AGE_BASIS.UNKNOWN';
  if (grant.authority === 'REPRESENTATIVE') {
    return grant.representativeRelationshipCurrent
      ? null
      : 'CONSENT.AUTHORITY.INVALID';
  }
  // A minor's own grant is not the representative authority this spec needs.
  if (grant.ageBasis === 'MINOR') return 'CONSENT.AUTHORITY.INVALID';
  return grant.grantorRef === grant.subjectRef
    ? null
    : 'CONSENT.AUTHORITY.INVALID';
}

/** FR-007: the grant must match purpose, fields, audience and notice exactly. */
export function consentValid(
  grant: ScopedConsentGrant | null,
  required: ConsentRequirement,
  now: Date,
): ConsentVerdict {
  if (!grant) return { valid: false, code: 'CONSENT.GRANT.ABSENT' };
  if (grant.withdrawnAt && grant.withdrawnAt.getTime() <= now.getTime()) {
    return { valid: false, code: 'CONSENT.GRANT.WITHDRAWN' };
  }
  if (grant.grantedAt.getTime() > now.getTime()) {
    return { valid: false, code: 'CONSENT.GRANT.FUTURE' };
  }
  if (grant.purpose !== required.purpose) {
    return { valid: false, code: 'CONSENT.PURPOSE.MISMATCH' };
  }
  if (grant.audience !== required.audience) {
    return { valid: false, code: 'CONSENT.AUDIENCE.MISMATCH' };
  }
  if (!required.fields.every((f) => grant.fields.includes(f))) {
    return { valid: false, code: 'CONSENT.FIELD.OUT_OF_SCOPE' };
  }
  if (grant.noticeVersion !== required.noticeVersion) {
    return { valid: false, code: 'CONSENT.NOTICE.STALE' };
  }
  const authority = authorityDefect(grant);
  if (authority) return { valid: false, code: authority };
  return { valid: true };
}

/** An independently authorised lawful exception (never inferred). */
export interface LawfulException {
  readonly ref: string;
  readonly purpose: string;
  readonly authorisedBy: string;
}

export interface QueuedProcessing {
  readonly purpose: string;
  readonly fields: readonly string[];
  readonly audience: string;
  /** Notice version and grantor captured when the work was queued. */
  readonly noticeVersionAtEnqueue: string;
  readonly grantorRefAtEnqueue: string;
  readonly lawfulException: LawfulException | null;
}

export type QueuedVerdict =
  | {
      readonly run: true;
      readonly basis: 'CONSENT' | 'LAWFUL_EXCEPTION';
      readonly exceptionRef?: string;
    }
  | {
      readonly run: false;
      readonly code: ConsentDefect | 'CONSENT.QUEUE.SCOPE_CHANGED';
    };

/**
 * FR-008: queued work is re-checked at the boundary. A changed purpose,
 * notice or grantor admits only the scope captured at enqueue; a withdrawal
 * stops it unless a separately authorised exception for that purpose exists.
 */
export function queuedProcessingAdmitted(
  current: ScopedConsentGrant | null,
  queued: QueuedProcessing,
  now: Date,
): QueuedVerdict {
  const exception = queued.lawfulException;
  const exceptionApplies =
    exception !== null &&
    exception.purpose === queued.purpose &&
    exception.authorisedBy.length > 0;
  const verdict = consentValid(
    current,
    {
      purpose: queued.purpose,
      fields: queued.fields,
      audience: queued.audience,
      noticeVersion: queued.noticeVersionAtEnqueue,
    },
    now,
  );
  if (!verdict.valid) {
    return exceptionApplies
      ? { run: true, basis: 'LAWFUL_EXCEPTION', exceptionRef: exception.ref }
      : { run: false, code: verdict.code };
  }
  if (current && current.grantorRef !== queued.grantorRefAtEnqueue) {
    return exceptionApplies
      ? { run: true, basis: 'LAWFUL_EXCEPTION', exceptionRef: exception.ref }
      : { run: false, code: 'CONSENT.QUEUE.SCOPE_CHANGED' };
  }
  return { run: true, basis: 'CONSENT' };
}
