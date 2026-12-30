import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import type { AdmissionVerdict } from './manifest-admission.helper';
import type { AdmissionReceipt } from './release-authority.types';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import { revokedKeyIds } from './release-authority-revocation.helper';

export interface AdmissionIntent {
  intent_id: string;
  request_id: string;
  actor_ref: string;
}

export type AdmissionOutcome =
  | { outcome: 'ADMITTED'; manifest_digest: string; receipt_digest: string }
  | { outcome: 'REPLAYED'; manifest_digest: string; effect_id: string }
  | { outcome: 'INDETERMINATE'; intent_id: string }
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
  evidenceDigest: string = r.manifest_digest,
) {
  return tx.release_authority_audit.create({
    data: {
      target_key: targetKey,
      manifest_digest: r.manifest_digest,
      action,
      from_state: null,
      to_state: toState,
      intent_id: intent.intent_id,
      idempotency_key: admissionIdempotencyKey(
        action,
        targetKey,
        evidenceDigest,
        intent,
      ),
      request_id: intent.request_id,
      effect_id: randomUUID(),
      generation,
      actor_ref: intent.actor_ref,
      request_digest: evidenceDigest,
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

/** The typed refusal for a manifest that depends on a key revoked for its target (D-CP-7). */
export const KEY_REVOKED_REFUSAL: AdmissionOutcome = {
  outcome: 'REFUSED',
  findings: ['KEY_REVOKED'],
};
/** The database guard's message (bp_release_authority_revoked_key_guard). */
export const KEY_REVOKED_DB_MESSAGE = 'release_authority.key_revoked';

function signerIds(receipt: Prisma.JsonValue | undefined): string[] {
  const ids =
    receipt && typeof receipt === 'object' && !Array.isArray(receipt)
      ? receipt.signer_key_ids
      : null;
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === 'string')
    : [];
}

/**
 * D-CP-7: a manifest signed by a key revoked for this target, or a profile
 * whose artifact manifest was signed by one, is refused with the typed
 * KEY_REVOKED finding before any write (the database trigger stays the backstop).
 */
export async function revokedKeyRefusal(
  tx: Pick<
    Prisma.TransactionClient,
    'release_authority_key_revocations' | 'release_authority_manifests'
  >,
  targetKey: string,
  r: AdmissionReceipt,
): Promise<AdmissionOutcome | null> {
  const revoked = await revokedKeyIds(tx, targetKey);
  if (revoked.size === 0) return null;
  const signers = [...r.signer_key_ids];
  if (r.artifact_manifest_digest) {
    const artifact = await tx.release_authority_manifests.findFirst({
      where: {
        manifest_digest: r.artifact_manifest_digest,
        target_key: targetKey,
      },
      select: { receipt: true },
    });
    signers.push(...signerIds(artifact?.receipt));
  }
  return signers.some((id) => revoked.has(id)) ? KEY_REVOKED_REFUSAL : null;
}

/** Lookup is scoped to the original immutable evidence and principal. */
export function admissionIdempotencyKey(
  action: 'ADMIT' | 'ADMIT_ARTIFACT',
  targetKey: string,
  evidenceDigest: string,
  intent: AdmissionIntent,
): string {
  return sha256Digest(
    canonicalJson({
      action,
      targetKey,
      actor: intent.actor_ref,
      intent: intent.intent_id,
      evidenceDigest,
    }),
  );
}

export async function replayAdmission(
  tx: Pick<Prisma.TransactionClient, 'release_authority_audit'>,
  targetKey: string,
  action: 'ADMIT' | 'ADMIT_ARTIFACT',
  bytes: string,
  intent: AdmissionIntent,
): Promise<AdmissionOutcome | null> {
  const audit = await tx.release_authority_audit.findUnique({
    where: { intent_id: intent.intent_id },
  });
  if (!audit) return null;
  if (
    audit.target_key !== targetKey ||
    audit.actor_ref !== intent.actor_ref ||
    audit.action !== action ||
    audit.request_digest !== sha256Digest(bytes)
  )
    return { outcome: 'REFUSED', findings: ['INTENT_CONFLICT'] };
  return {
    outcome: 'REPLAYED',
    manifest_digest: audit.manifest_digest,
    effect_id: audit.effect_id,
  };
}
