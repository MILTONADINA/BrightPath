/**
 * BPB-PROVIDER-DATA-EXCHANGE D2 - pure fail-closed policy helper.
 *
 * Verdict functions for regulator/accounting exchange, external disclosures
 * (manual exports) and third-party diagnostics. No I/O: no Prisma, no Nest, no
 * clock (callers pass `now`). Grants no authority by itself; services gather
 * tenant- and school-scoped facts and ask this module for the verdict.
 *
 * Spec: features/feature-74-provider-data-exchange.md (FR-001..FR-010).
 */
import { ErrorCode } from './errors/error-codes';

export type ExchangeVerdict<T = undefined> =
  | { allowed: true; value: T }
  | {
      allowed: false;
      code: ErrorCode;
      reason: string;
      correction?: { field: string; reason: string; schemaVersion?: string };
    };

export function exchangeAllow<T>(value: T): ExchangeVerdict<T> {
  return { allowed: true, value };
}

export function exchangeDeny(
  code: ErrorCode,
  reason: string,
  correction?: { field: string; reason: string; schemaVersion?: string },
): ExchangeVerdict<never> {
  return correction
    ? { allowed: false, code, reason, correction }
    : { allowed: false, code, reason };
}

// --------------------------------------------------------- identity mapping

export type IdentityMatchBasis =
  'verified_identifier' | 'name' | 'text_reference';

export interface IdentifierMappingFact {
  internalId: string;
  externalId: string;
  connection: string;
  /** ISO date (school-local), inclusive. */
  effectiveFrom: string;
  /** ISO date (school-local), inclusive; null = open ended. */
  effectiveTo: string | null;
  provenance: string | null;
}

export interface IdentityResolutionInput {
  connection: string;
  basis: IdentityMatchBasis;
  /** The external identifier presented (required for verified_identifier). */
  externalId?: string;
  /** How many learners a name/text match would select. */
  nameMatchCount?: number;
  mappings: readonly IdentifierMappingFact[];
}

/**
 * FR-005: an authoritative exam/identity result or an external ledger entry
 * is only ever attached through a verified identifier mapping. A name or text
 * reference never selects a learner; several same-name learners are refused
 * with a typed ambiguity.
 */
export function resolveAuthoritativeIdentity(
  input: IdentityResolutionInput,
): ExchangeVerdict<{ internalId: string }> {
  if (input.basis !== 'verified_identifier') {
    if ((input.nameMatchCount ?? 0) > 1) {
      return exchangeDeny(
        ErrorCode.AMBIGUOUS_IDENTITY,
        'Several learners share this name; a name never selects a learner.',
      );
    }
    return exchangeDeny(
      ErrorCode.IDENTITY_MAPPING_REQUIRED,
      'Authoritative results require a verified identifier mapping, not a name or text reference.',
    );
  }
  const matches = input.mappings.filter(
    (m) =>
      m.connection === input.connection &&
      m.externalId === input.externalId &&
      m.provenance !== null &&
      m.provenance.trim() !== '',
  );
  const internalIds = new Set(matches.map((m) => m.internalId));
  if (internalIds.size > 1) {
    return exchangeDeny(
      ErrorCode.AMBIGUOUS_IDENTITY,
      'The external identifier maps to more than one learner.',
    );
  }
  if (internalIds.size === 0) {
    return exchangeDeny(
      ErrorCode.IDENTITY_MAPPING_REQUIRED,
      'No provenance-bearing mapping exists for this external identifier.',
    );
  }
  return exchangeAllow({ internalId: [...internalIds][0] });
}

// ------------------------------------------------- connection admission (FR-001)

export const EXCHANGE_EVIDENCE_KEYS = [
  'authoritative_schema_version',
  'effective_date',
  'legal_owner',
  'identifier_provenance_mapping',
  'correction_rejection_semantics',
  'minimum_disclosure',
  'signing_encryption',
  'sandbox_certification',
  'mixed_version_migration',
  'reconciliation',
] as const;
export type ExchangeEvidenceKey = (typeof EXCHANGE_EVIDENCE_KEYS)[number];

export type ExchangeConnectionKind =
  | 'government_exam'
  | 'government_tax'
  | 'accounting_gl'
  | 'lms_lti_scorm'
  | 'identity_registry';

export interface ExchangeConnectionFact {
  /** Stable catalogue id, e.g. `knec-results`. */
  connection: string;
  kind: ExchangeConnectionKind;
  /** Evidence key -> retained evidence reference (blank/absent = missing). */
  evidence: Partial<Record<ExchangeEvidenceKey, string>>;
}

export interface ExchangeConnectionState {
  /** `candidate` until every evidence key is present; never self-promoting. */
  status: 'candidate' | 'supported';
  missingEvidence: ExchangeEvidenceKey[];
}

/**
 * FR-001: a connection stays a BP-INT-REG-001 candidate until all ten evidence
 * items exist. Naming a partner in a document never makes it supported.
 */
export function classifyExchangeConnection(
  fact: ExchangeConnectionFact,
): ExchangeConnectionState {
  const missingEvidence = EXCHANGE_EVIDENCE_KEYS.filter(
    (k) => (fact.evidence[k] ?? '').trim() === '',
  );
  return {
    status: missingEvidence.length === 0 ? 'supported' : 'candidate',
    missingEvidence,
  };
}

/** Refuses any exchange against a connection that is still a candidate. */
export function admitExchangeConnection(
  fact: ExchangeConnectionFact | null,
): ExchangeVerdict<ExchangeConnectionState> {
  if (!fact) {
    return exchangeDeny(
      ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
      'The connection is not in the catalogue.',
    );
  }
  const state = classifyExchangeConnection(fact);
  if (state.status !== 'supported') {
    return exchangeDeny(
      ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
      `Connection ${fact.connection} is a candidate; missing evidence: ${state.missingEvidence.join(', ')}.`,
    );
  }
  return exchangeAllow(state);
}
