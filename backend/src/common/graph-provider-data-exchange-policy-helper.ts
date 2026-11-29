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
import { displayText } from './scalar-text.helper';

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

// ------------------------------------------- schema currency / mapping (FR-002)

export interface ExchangeSchemaVersionFact {
  connection: string;
  version: string;
  /** ISO date, inclusive. */
  effectiveFrom: string;
  /** ISO date, inclusive; null = open ended. */
  effectiveTo: string | null;
  status: 'active' | 'withdrawn' | 'draft';
}

const isoDay = (d: string): string => d.slice(0, 10);

/**
 * FR-002: refuse before transmission when the schema version is unknown,
 * withdrawn, not yet effective or expired on the submission day. The refusal
 * carries a typed correction (schema version, field, reason); it never yields
 * a success receipt.
 */
export function checkSchemaCurrency(
  schema: ExchangeSchemaVersionFact | null,
  requested: { connection: string; version: string },
  submissionDate: string,
): ExchangeVerdict<ExchangeSchemaVersionFact> {
  const day = isoDay(submissionDate);
  const correction = (reason: string) => ({
    field: 'schema_version',
    reason,
    schemaVersion: requested.version,
  });
  if (
    !schema ||
    schema.connection !== requested.connection ||
    schema.version !== requested.version ||
    schema.status !== 'active'
  ) {
    return exchangeDeny(
      ErrorCode.SCHEMA_VERSION_EXPIRED,
      `Schema version ${requested.version} is unsupported.`,
      correction('unsupported'),
    );
  }
  if (day < isoDay(schema.effectiveFrom)) {
    return exchangeDeny(
      ErrorCode.SCHEMA_VERSION_EXPIRED,
      `Schema version ${schema.version} is not effective until ${schema.effectiveFrom}.`,
      correction('not_yet_effective'),
    );
  }
  if (schema.effectiveTo !== null && day > isoDay(schema.effectiveTo)) {
    return exchangeDeny(
      ErrorCode.SCHEMA_VERSION_EXPIRED,
      `Schema version ${schema.version} expired on ${schema.effectiveTo}.`,
      correction('expired'),
    );
  }
  return exchangeAllow(schema);
}

/** FR-002 edge case: a mixed-version batch is partitioned, never coerced. */
export function partitionByVersion<T extends { schemaVersion: string }>(
  rows: readonly T[],
): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const bucket = out.get(row.schemaVersion);
    if (bucket) bucket.push(row);
    else out.set(row.schemaVersion, [row]);
  }
  return out;
}

/**
 * FR-002: the mapping effective on the RECORD's date is the only one used; a
 * mapping whose period does not cover that date (mid-term transfer) refuses
 * that record with a typed correction.
 */
export function checkMappingEffective(
  mappings: readonly IdentifierMappingFact[],
  query: { connection: string; internalId: string; recordDate: string },
): ExchangeVerdict<IdentifierMappingFact> {
  const day = isoDay(query.recordDate);
  const own = mappings.filter(
    (m) =>
      m.connection === query.connection && m.internalId === query.internalId,
  );
  const covering = own.filter(
    (m) =>
      day >= isoDay(m.effectiveFrom) &&
      (m.effectiveTo === null || day <= isoDay(m.effectiveTo)),
  );
  if (covering.length === 1) return exchangeAllow(covering[0]);
  return exchangeDeny(
    covering.length > 1
      ? ErrorCode.AMBIGUOUS_IDENTITY
      : ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE,
    covering.length > 1
      ? 'More than one mapping covers the record date.'
      : 'No identifier mapping is effective on the record date.',
    { field: 'external_identifier', reason: 'mapping_not_effective' },
  );
}

/** Batch form: valid records pass, refused records are reported, result is partial. */
export function evaluateBatchMappings(
  mappings: readonly IdentifierMappingFact[],
  records: ReadonlyArray<{ internalId: string; recordDate: string }>,
  connection: string,
): {
  accepted: Array<{ internalId: string; externalId: string }>;
  refused: Array<{ internalId: string; code: ErrorCode }>;
  isPartial: boolean;
} {
  const accepted: Array<{ internalId: string; externalId: string }> = [];
  const refused: Array<{ internalId: string; code: ErrorCode }> = [];
  for (const r of records) {
    const v = checkMappingEffective(mappings, { connection, ...r });
    if (v.allowed) {
      accepted.push({
        internalId: r.internalId,
        externalId: v.value.externalId,
      });
    } else {
      refused.push({ internalId: r.internalId, code: v.code });
    }
  }
  return { accepted, refused, isPartial: refused.length > 0 };
}

// ------------------------------------------- export content and completeness (FR-006)

/** Rows cap proposed by BP-EXPORT-001; reaching it must be declared as partial. */
export const EXPORT_ROW_CEILING = 200_000;

export interface ExportAllowlistInput {
  purpose: string;
  /** purpose -> explicit allowed column names (derived from catalogue capability). */
  allowlistByPurpose: Readonly<Record<string, readonly string[]>>;
  requestedColumns: readonly string[];
}

/**
 * FR-006: columns derive from the stated purpose, never from the caller's
 * wish. An unknown purpose or any column outside the allowlist is refused;
 * there is no implicit "all columns" default.
 */
export function deriveExportColumns(
  input: ExportAllowlistInput,
): ExchangeVerdict<string[]> {
  const allowed = input.allowlistByPurpose[input.purpose];
  if (!allowed || allowed.length === 0) {
    return exchangeDeny(
      ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
      'The purpose has no approved column allowlist.',
    );
  }
  if (input.requestedColumns.length === 0) {
    return exchangeAllow([...allowed]);
  }
  const extra = input.requestedColumns.filter((c) => !allowed.includes(c));
  if (extra.length > 0) {
    return exchangeDeny(
      ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
      `Columns outside the purpose allowlist: ${extra.join(', ')}.`,
      { field: 'columns', reason: 'outside_allowlist' },
    );
  }
  return exchangeAllow([...input.requestedColumns]);
}

export interface ExportCompleteness {
  rowCount: number;
  isPartial: boolean;
  /** Present only when partial: why the export stopped. */
  partialReason?: 'row_ceiling' | 'authority_scope' | 'mapping_gap';
  /** Typed code a client switches on when partial. */
  code?: ErrorCode.EXPORT_PARTIAL;
}

/** FR-006: an export declares partial instead of truncating silently. */
export function declareExportCompleteness(input: {
  rowCount: number;
  totalAvailable: number | null;
  ceiling?: number;
  refusedRecords?: number;
}): ExportCompleteness {
  const ceiling = input.ceiling ?? EXPORT_ROW_CEILING;
  const hitCeiling =
    input.rowCount >= ceiling ||
    (input.totalAvailable !== null && input.totalAvailable > input.rowCount);
  if (hitCeiling) {
    return {
      rowCount: input.rowCount,
      isPartial: true,
      partialReason: 'row_ceiling',
      code: ErrorCode.EXPORT_PARTIAL,
    };
  }
  if ((input.refusedRecords ?? 0) > 0) {
    return {
      rowCount: input.rowCount,
      isPartial: true,
      partialReason: 'mapping_gap',
      code: ErrorCode.EXPORT_PARTIAL,
    };
  }
  return { rowCount: input.rowCount, isPartial: false };
}

/**
 * Neutralize a spreadsheet cell: formula triggers (= + - @ TAB CR) get a
 * leading quote; embedded CR/LF are collapsed to a space so a cell cannot
 * break its row; the result is always quoted for CSV.
 */
export function neutralizeExportCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  let text = displayText(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  text = text.replace(/\r\n|\r|\n/g, ' ').replace(/"/g, '""');
  return `"${text}"`;
}
