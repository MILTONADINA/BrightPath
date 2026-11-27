import { createHash } from 'crypto';

/**
 * Feature 78 (BPB-SECURITY-AUDIT) D2 pure, fail-closed policy helper.
 *
 * Threat model (recorded per the spec's D2 decision): an insider with database
 * write access edits, deletes, inserts, reorders or truncates audit facts, or
 * restores an older backup. The defence is a per-chain-scope hash chain
 * (`chain_scope` = tenant id, or `platform` for null-tenant facts) whose
 * periodic checkpoints are signed and mirrored to a write-once store outside
 * the primary database (O-78-6). Every fact hash covers only minimized data
 * (IP prefix, user-agent class, a digest of `changes`), so a redacted export
 * can be verified without disclosing the payload (FR-003, FR-004, FR-006).
 *
 * No I/O here: signature checks are injected so key custody stays with
 * feature 80. Every decision is explicit and fails closed.
 */

export const AUDIT_GENESIS_HASH = '0'.repeat(64);
export const AUDIT_PLATFORM_CHAIN_SCOPE = 'platform';
/** FR-003: version recorded in every manifest; bump on any rule change. */
export const AUDIT_REDACTION_POLICY_VERSION = 'AUDIT-REDACTION-2026-11-10.v1';
/** FR-004: hash-input canonicalization version. */
export const AUDIT_CHAIN_ALGORITHM = 'sha256-canonical-json.v1';

/** O-78-5 provisional bounds (DECIDED-PENDING-EVIDENCE); never a retention period. */
export const AUDIT_EXPORT_LIMITS = Object.freeze({
  maxFactsPerSnapshot: 1_000_000,
  maxBytesPerSnapshot: 500 * 1024 * 1024,
  snapshotTtlMs: 7 * 24 * 60 * 60 * 1000,
  downloadCapabilityTtlMs: 15 * 60 * 1000,
  maxConcurrentExportsPerTenant: 3,
  interactivePageSize: 100,
});

export const AUDIT_FACT_CLASSES = [
  'AUTHORITATIVE',
  'CLIENT_TELEMETRY',
] as const;
export type AuditFactClass = (typeof AUDIT_FACT_CLASSES)[number];

export const AUDIT_BREAK_CLASSES = [
  'MUTATION',
  'INSERTION',
  'DELETION',
  'REORDER',
  'TRUNCATION_TAIL',
  'TRUNCATION_HEAD',
  'ROLLBACK',
  'CHECKPOINT_INVALID',
  'MANIFEST_MISMATCH',
] as const;
export type AuditBreakClass = (typeof AUDIT_BREAK_CLASSES)[number];

/** The exact, minimized fields a fact hash commits to (FR-007 binding). */
export interface AuditFactHashInput {
  id: string;
  chain_scope: string;
  sequence: number;
  tenant_id: string | null;
  school_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: string;
  fact_class: AuditFactClass;
  catalogue_operation_id: string | null;
  intent_id: string | null;
  outcome_version: number | null;
  correction_of: string | null;
  ip_pseudonym: string | null;
  ua_class: string | null;
  changes_digest: string;
  created_at: string;
}

export interface ChainedAuditFact extends AuditFactHashInput {
  prev_hash: string;
  event_hash: string;
}

/** A fact inside the cohort range but outside the requester's scope. */
export interface WithheldAuditFact {
  withheld: true;
  sequence: number;
  prev_hash: string;
  event_hash: string;
}

export type ExportedAuditEntry = ChainedAuditFact | WithheldAuditFact;

export interface AuditCheckpointRef {
  id: string;
  chain_scope: string;
  through_sequence: number;
  head_hash: string;
  created_at: string;
  signature: string;
}

export interface AuditTombstoneRef {
  from_sequence: number;
  to_sequence: number;
  /** event_hash of the last purged fact, so the chain re-links (Edge Cases). */
  last_hash: string;
  signature: string;
}

export type AuditVerification =
  | { status: 'VERIFIED'; fact_count: number; head_hash: string }
  | {
      status: 'BROKEN';
      break_class: AuditBreakClass;
      sequence: number | null;
      index: number | null;
    };

/** Deterministic JSON: sorted keys, no whitespace, undefined dropped. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`)
    .join(',')}}`;
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/** Digest of the payload: commits to `changes` without disclosing it. */
export function changesDigest(factId: string, changes: unknown): string {
  return sha256Hex(`${factId}\n${canonicalJson(changes ?? {})}`);
}

export function computeAuditEventHash(
  prevHash: string,
  input: AuditFactHashInput,
): string {
  const fields: AuditFactHashInput = {
    id: input.id,
    chain_scope: input.chain_scope,
    sequence: input.sequence,
    tenant_id: input.tenant_id,
    school_id: input.school_id,
    user_id: input.user_id,
    action: input.action,
    resource_type: input.resource_type,
    resource_id: input.resource_id,
    status: input.status,
    fact_class: input.fact_class,
    catalogue_operation_id: input.catalogue_operation_id,
    intent_id: input.intent_id,
    outcome_version: input.outcome_version,
    correction_of: input.correction_of,
    ip_pseudonym: input.ip_pseudonym,
    ua_class: input.ua_class,
    changes_digest: input.changes_digest,
    created_at: input.created_at,
  };
  return sha256Hex(`${prevHash}\n${canonicalJson(fields)}`);
}

/** Chain scope for a fact: tenant id, or the fixed platform scope. */
export function auditChainScope(tenantId: string | null | undefined): string {
  return tenantId ? tenantId : AUDIT_PLATFORM_CHAIN_SCOPE;
}

/** Only authoritative facts are ever hash-chained (FR-011). */
export function isChainableFactClass(factClass: string | null): boolean {
  return factClass === 'AUTHORITATIVE';
}

export function checkpointSigningPayload(
  checkpoint: Omit<AuditCheckpointRef, 'id' | 'signature'>,
): string {
  return canonicalJson({
    algorithm: AUDIT_CHAIN_ALGORITHM,
    chain_scope: checkpoint.chain_scope,
    through_sequence: checkpoint.through_sequence,
    head_hash: checkpoint.head_hash,
    created_at: checkpoint.created_at,
  });
}

export function tombstoneSigningPayload(
  chainScope: string,
  tombstone: Omit<AuditTombstoneRef, 'signature'>,
): string {
  return canonicalJson({ chain_scope: chainScope, ...tombstone });
}
