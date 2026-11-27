import {
  AUDIT_CHAIN_ALGORITHM,
  AUDIT_GENESIS_HASH,
  canonicalJson,
  sha256Hex,
  type AuditCheckpointRef,
} from './graph-security-audit-chain-core.helper';

/**
 * FR-002 / FR-003 / FR-004 export manifest: fact count, first and last
 * sequence, chain head hash, checkpoint reference, redaction policy version,
 * completeness and a signature over the canonical digest. A capped cohort is
 * labelled PARTIAL with the declared total, never presented as complete.
 */
export interface AuditManifestInput {
  snapshot_id: string;
  chain_scope: string;
  tenant_id: string | null;
  organization_id: string | null;
  purpose: string;
  window_start: string;
  window_end: string;
  upper_sequence: number;
  policy_version: string;
  first_sequence: number | null;
  last_sequence: number | null;
  first_prev_hash: string | null;
  head_hash: string | null;
  fact_count: number;
  declared_total: number;
  checkpoint: Pick<
    AuditCheckpointRef,
    'id' | 'through_sequence' | 'head_hash'
  > | null;
  created_at: string;
}

export interface AuditExportManifest extends AuditManifestInput {
  algorithm: string;
  completeness: 'COMPLETE' | 'PARTIAL';
  client_telemetry: 'EXCLUDED';
  digest: string;
  signature: string;
}

export function auditManifestDigest(
  manifest: Omit<AuditExportManifest, 'digest' | 'signature'>,
): string {
  return sha256Hex(canonicalJson(manifest));
}

export function buildAuditExportManifest(
  input: AuditManifestInput,
  sign: (digest: string) => string,
): AuditExportManifest {
  const unsigned: Omit<AuditExportManifest, 'digest' | 'signature'> = {
    ...input,
    first_prev_hash:
      input.first_prev_hash ?? (input.fact_count ? null : AUDIT_GENESIS_HASH),
    algorithm: AUDIT_CHAIN_ALGORITHM,
    completeness:
      input.fact_count < input.declared_total ? 'PARTIAL' : 'COMPLETE',
    client_telemetry: 'EXCLUDED',
  };
  const digest = auditManifestDigest(unsigned);
  return { ...unsigned, digest, signature: sign(digest) };
}

/** True when the manifest body still matches its digest and signature. */
export function auditManifestIntact(
  manifest: AuditExportManifest,
  verifySignature: (digest: string, signature: string) => boolean,
): boolean {
  const { digest, signature, ...body } = manifest;
  return (
    auditManifestDigest(body) === digest && verifySignature(digest, signature)
  );
}
