/**
 * Feature 83 FR-007 (BP-BLUEPRINT-0434-CONSENT-001): the server-side catalogue
 * of consent-dependent operations. A grant or a check is evaluated against the
 * purpose, fields, audience and notice version recorded HERE, never against
 * values the client sends.
 *
 * DENY BY DEFAULT: no purpose, notice text or notice version has been approved
 * (LB-08 legal matrix; counsel-supplied notices; BP-BLUEPRINT-0434-CONSENT-001
 * is FULL_SCOPE_PROPOSAL_UNAPPROVED with no consent flow in the staff-only
 * FIRST_SCHOOL_PORTAL_V1 profile). The approved list is therefore EMPTY, and
 * every grant or check answers RELEASE.OPERATION.DISABLED until an entry is
 * recorded through review. No consent or legal basis is invented.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ConsentRequirement } from '../privacy-rights/consent-scope.helper';

export interface ConsentPurposeEntry {
  /** Catalogue id of the consent-dependent operation. */
  readonly operation: string;
  readonly purpose: string;
  /** The minimum field set the operation processes. */
  readonly fields: readonly string[];
  readonly audience: string;
  /** The notice version currently in force for this purpose and audience. */
  readonly noticeVersion: string;
}

export const CONSENT_PURPOSE_REGISTRY = Symbol('CONSENT_PURPOSE_REGISTRY');

/** Reviewed entries only. Empty until the owner and counsel approve one. */
export const APPROVED_CONSENT_PURPOSES: readonly ConsentPurposeEntry[] =
  Object.freeze([]);

function disabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This consent-dependent operation is not enabled',
  );
}

/** The exact requirement a consent-dependent operation must satisfy. */
export function requirementForOperation(
  registry: readonly ConsentPurposeEntry[],
  operation: string,
): ConsentRequirement {
  const entry = registry.find((e) => e.operation === operation);
  if (!entry) throw disabled();
  return {
    purpose: entry.purpose,
    fields: [...entry.fields],
    audience: entry.audience,
    noticeVersion: entry.noticeVersion,
  };
}

export interface NoticeInForce {
  readonly noticeVersion: string;
  /** Every field any registered operation of this purpose may process. */
  readonly fields: readonly string[];
}

/**
 * The notice in force for one purpose and audience. Entries that disagree on
 * the notice version fail closed: the subject cannot have been informed of
 * one exact notice.
 */
export function noticeInForce(
  registry: readonly ConsentPurposeEntry[],
  purpose: string,
  audience: string,
): NoticeInForce {
  const entries = registry.filter(
    (e) => e.purpose === purpose && e.audience === audience,
  );
  if (entries.length === 0) throw disabled();
  const versions = new Set(entries.map((e) => e.noticeVersion));
  if (versions.size !== 1) throw disabled();
  const fields = new Set<string>();
  for (const e of entries) for (const f of e.fields) fields.add(f);
  return { noticeVersion: entries[0].noticeVersion, fields: [...fields] };
}
