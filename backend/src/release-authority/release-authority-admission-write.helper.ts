import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import type { AdmissionVerdict } from './manifest-admission.helper';
import type { AdmissionReceipt } from './release-authority.types';

export interface AdmissionIntent {
  intent_id: string;
  request_id: string;
  actor_ref: string;
}

export type AdmissionOutcome =
  | { outcome: 'ADMITTED'; manifest_digest: string; receipt_digest: string }
  | { outcome: 'REFUSED'; findings: string[] }
  | { outcome: 'UNAVAILABLE' };

/**
 * Manifest and audit row writes for `ReleaseAuthorityAdmissionStore`; both run
 * inside its serializable admission transaction (review F5/F9).
 */
export function insertManifest(
  tx: Prisma.TransactionClient,
  targetKey: string,
  bytes: string,
  verdict: Extract<AdmissionVerdict<unknown>, { ok: true }>,
  profile: {
    cohort: { cohort_id: string; revision: number } | null;
    effective_from: string;
    effective_to: string;
    enabled_operations: string[];
  } | null,
) {
  const r = verdict.receipt;
  return tx.release_authority_manifests.create({
    data: {
      manifest_digest: r.manifest_digest,
      kind: r.kind,
      target_key: targetKey,
      artifact_manifest_digest: r.artifact_manifest_digest,
      sequence: r.sequence === null ? null : BigInt(r.sequence),
      cohort_id: profile?.cohort?.cohort_id ?? null,
      cohort_revision: profile?.cohort?.revision ?? null,
      effective_from: profile ? new Date(profile.effective_from) : null,
      effective_to: profile ? new Date(profile.effective_to) : null,
      enabled_operations: profile ? [...profile.enabled_operations] : [],
      manifest_bytes: bytes,
      receipt: JSON.parse(JSON.stringify(r)) as Prisma.InputJsonValue,
      receipt_digest: r.receipt_digest,
      policy_digest: r.policy_digest,
    },
  });
}

export function auditAdmission(
  tx: Prisma.TransactionClient,
  targetKey: string,
  r: AdmissionReceipt,
  action: 'ADMIT' | 'ADMIT_ARTIFACT',
  toState: 'DISABLED' | 'ADMITTED',
  generation: bigint,
  intent: AdmissionIntent,
) {
  return tx.release_authority_audit.create({
    data: {
      target_key: targetKey,
      manifest_digest: r.manifest_digest,
      action,
      from_state: null,
      to_state: toState,
      intent_id: intent.intent_id,
      idempotency_key: `${action}:${r.receipt_digest}`,
      request_id: intent.request_id,
      effect_id: randomUUID(),
      generation,
      actor_ref: intent.actor_ref,
      request_digest: r.manifest_digest,
    },
  });
}

export function admitted(r: AdmissionReceipt): AdmissionOutcome {
  return {
    outcome: 'ADMITTED',
    manifest_digest: r.manifest_digest,
    receipt_digest: r.receipt_digest,
  };
}
