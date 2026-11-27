/**
 * Feature 15 audit facts (FR-002 BP-AUDIT-INTEGRITY-001, FR-003
 * BP-AUDIT-WRITE-001). An audit fact is server-authored only, append-only,
 * per-tenant sequenced and hash-chained. It carries ids, categories and
 * versions — never a payload body, credential or raw token.
 */

/** Which protected class the fact records (FR-003 "mutation, read, disclosure or effect"). */
export const AUDIT_FACT_CLASSES = [
  'MUTATION',
  'READ',
  'DISCLOSURE',
  'EFFECT_PREATTEMPT',
  'EFFECT_OUTCOME',
  'ACCESS_AUDIT',
  'CORRECTION',
] as const;
export type AuditFactClass = (typeof AUDIT_FACT_CLASSES)[number];

/** Allowed and denied operations are both audited (BP-BLUEPRINT-0140). */
export const AUDIT_FACT_DECISIONS = ['ALLOWED', 'DENIED'] as const;
export type AuditFactDecision = (typeof AUDIT_FACT_DECISIONS)[number];

export const AUDIT_PRINCIPAL_TYPES = [
  'USER',
  'SERVICE',
  'OPERATOR',
  'SYSTEM',
] as const;
export type AuditPrincipalType = (typeof AUDIT_PRINCIPAL_TYPES)[number];

/** Caller-supplied content of one fact; sequence, hashes and time are server-assigned. */
export interface AuditFactInput {
  tenantId: string;
  /** ADR-006 leaf school; null only for a tenant-level fact (never a wildcard). */
  organizationId: string | null;
  factClass: AuditFactClass;
  catalogueOperationId: string;
  intentId?: string | null;
  /** Version of the outcome the fact attests (starts at 1). */
  outcomeVersion?: number;
  principalType: AuditPrincipalType;
  principalId: string | null;
  decision: AuditFactDecision;
  /** Language-neutral decision-reason category, e.g. `granted`, `scope_mismatch`. */
  reasonCategory: string;
  purpose?: string | null;
  policyVersion?: string | null;
  /** Opaque `type:id` reference to the target record. Never a value or body. */
  targetRef?: string | null;
  /** Set only on a CORRECTION: the fact this one corrects (same tenant, earlier). */
  correctsId?: string | null;
}

/** The persisted shape (mirrors the audit_facts Prisma model). */
export interface AuditFactRow {
  audit_event_id: string;
  tenant_id: string;
  organization_id: string | null;
  sequence: bigint;
  fact_class: string;
  catalogue_operation_id: string;
  intent_id: string | null;
  outcome_version: number;
  principal_type: string;
  principal_id: string | null;
  decision: string;
  reason_category: string;
  purpose: string | null;
  policy_version: string | null;
  target_ref: string | null;
  corrects_id: string | null;
  occurred_at: Date;
  prev_hash: string;
  hash: string;
}

/** Hash of the (virtual) fact before sequence 1 of every tenant chain. */
export const AUDIT_CHAIN_GENESIS_HASH = '0'.repeat(64);

/** Bounded verification window per request (rows scanned). */
export const AUDIT_INTEGRITY_MAX_RANGE = 50_000;
export const AUDIT_INTEGRITY_BATCH = 1_000;

export type AuditDivergenceKind =
  | 'ANCHOR_MISSING'
  | 'MISSING_SEQUENCE'
  | 'PREV_HASH_MISMATCH'
  | 'HASH_MISMATCH'
  | 'BROKEN_CORRECTION_LINK'
  | 'CHECKPOINT_MISMATCH'
  | 'SCOPE_MISMATCH';

export interface AuditDivergence {
  kind: AuditDivergenceKind;
  /** The sequence at which the chain first stops verifying. */
  sequence: string;
  audit_event_id: string | null;
}

export interface AuditIntegrityResult {
  verified: boolean;
  tenant_id: string;
  from_sequence: string;
  to_sequence: string;
  facts_checked: number;
  head_hash: string | null;
  first_divergence?: AuditDivergence;
}

/** Externally retained checkpoint (export manifest, backup receipt). */
export interface AuditChainCheckpoint {
  sequence: bigint;
  hash: string;
}
