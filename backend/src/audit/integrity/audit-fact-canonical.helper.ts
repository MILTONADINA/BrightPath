import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../../common/errors';
import type { AuditFactInput, AuditFactRow } from './audit-fact.types';

/**
 * Canonical, order-fixed field list the chain hash covers. Every field that a
 * reader relies on is bound: changing ANY of them (or the sequence, time or
 * previous hash) changes the hash, so mutation, reorder and insertion are
 * detectable. Adding a field is a chain-format change and needs a new version.
 */
export const AUDIT_CHAIN_FORMAT = 'bp-audit-chain/v1';

export const AUDIT_CHAIN_FIELDS = [
  'audit_event_id',
  'tenant_id',
  'organization_id',
  'sequence',
  'fact_class',
  'catalogue_operation_id',
  'intent_id',
  'outcome_version',
  'principal_type',
  'principal_id',
  'decision',
  'reason_category',
  'purpose',
  'policy_version',
  'target_ref',
  'corrects_id',
  'occurred_at',
  'prev_hash',
] as const satisfies readonly (keyof AuditFactRow)[];

export type AuditChainHashable = Pick<
  AuditFactRow,
  (typeof AUDIT_CHAIN_FIELDS)[number]
>;

/**
 * Exact, lossless value conversion: bigint and Decimal as their exact decimal
 * string (never Number — 2^53 and 0.1-style precision loss would collide two
 * distinct facts), Date as the full ISO instant (never a date-only or local
 * rendering, which would collide two facts on one day).
 */
export function canonicalAuditValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Prisma.Decimal.isDecimal(value)) return value.toFixed();
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new DomainException(
        ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED,
        'Audit fact numbers must be safe integers',
      );
    }
    return String(value);
  }
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return String(value);
  // An object, symbol or function has no lossless canonical text; String()
  // would collide every object on '[object Object]'.
  throw new DomainException(
    ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED,
    'Audit fact values must be scalars',
  );
}

export type AuditValueCanonicalizer = (value: unknown) => string | null;

export function computeAuditFactHash(
  fact: AuditChainHashable,
  canonicalize: AuditValueCanonicalizer = canonicalAuditValue,
): string {
  const ordered = AUDIT_CHAIN_FIELDS.map((field) => [
    field,
    canonicalize(fact[field]),
  ]);
  return createHash('sha256')
    .update(JSON.stringify([AUDIT_CHAIN_FORMAT, ordered]))
    .digest('hex');
}

// Shapes that must never be stored in a fact (FR-002: no credentials or raw
// tokens). Facts hold ids and categories; these patterns catch a caller that
// passes a header, token or secret by mistake.
const CREDENTIAL_SHAPES: readonly RegExp[] = [
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/, // JWT / JWS
  /\bbearer\s+\S+/i,
  /\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}/i, // provider API keys
  /\b(password|passwd|secret|api[_-]?key|token|otp)\s*[:=]/i,
  /https?:\/\/\S*[?&](token|signature|x-amz-signature|sig)=/i, // signed URLs
];

// Long opaque blobs (base64 tokens). Not applied to intent_id, which is an
// identifier and may legitimately be a 64-hex digest.
const LONG_OPAQUE_BLOB = /[A-Za-z0-9+/_-]{48,}={0,2}/;

const BOUNDED_TEXT: Record<string, number> = {
  catalogue_operation_id: 128,
  intent_id: 128,
  principal_id: 128,
  reason_category: 64,
  purpose: 64,
  policy_version: 64,
  target_ref: 256,
};

/** Throws when any text field looks like a credential or exceeds its bound. */
export function assertAuditFactIsMetadataOnly(input: AuditFactInput): void {
  const fields: Record<string, string | null | undefined> = {
    catalogue_operation_id: input.catalogueOperationId,
    intent_id: input.intentId,
    principal_id: input.principalId,
    reason_category: input.reasonCategory,
    purpose: input.purpose,
    policy_version: input.policyVersion,
    target_ref: input.targetRef,
  };
  for (const [name, value] of Object.entries(fields)) {
    if (value === null || value === undefined) continue;
    const tooLong = value.length > BOUNDED_TEXT[name];
    const blob = name !== 'intent_id' && LONG_OPAQUE_BLOB.test(value);
    if (tooLong || blob || CREDENTIAL_SHAPES.some((s) => s.test(value))) {
      // The value itself is never echoed: it may be the very secret refused.
      throw new DomainException(
        ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED,
        'Audit fact field is not metadata-only',
        { field: name },
      );
    }
  }
  if (!input.catalogueOperationId || !input.reasonCategory) {
    throw new DomainException(
      ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED,
      'Audit fact requires an operation and a reason category',
    );
  }
  if (input.factClass === 'CORRECTION' && !input.correctsId) {
    throw new DomainException(
      ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED,
      'A correction must link the fact it corrects',
    );
  }
}
