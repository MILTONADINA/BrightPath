/**
 * ADR-007 D-CP-7 key revocation, run inside the caller's serializable
 * transaction. The server, not the document, chooses the time, the dependent
 * set and every identifier. Admission marks the key revoked for the target,
 * moves every non-terminal dependent profile to REVOKED (terminal: only a
 * D-CP-4 recovery to a successor manifest can serve again), advances the fence
 * by exactly one and appends the revocation receipt plus one audit row per
 * dependent. The database refuses any later admission, staging or enabling of
 * a dependent (migration 20261122200000_adr007_control_plane_completion.sql).
 */
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import {
  isTerminalReleaseActivationState,
  isReleaseActivationState,
} from '../release-activation/release-activation-states';
import type { AdmissionContext } from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  ControlWriteRace,
  KEY_REVOCATION_SCHEMA,
  parseKeyRevocation,
  revocationIntent,
  verifyControlSignature,
} from './release-authority-control-document.helper';
import { databaseNow } from './release-authority-store-transition.helper';
import { deploymentTargetKey } from './release-authority.types';

/** Largest dependent set one revocation transaction will move; over it, refuse. */
export const REVOCATION_DEPENDENT_CEILING = 1000;

export type RevocationOutcome =
  | {
      outcome: 'COMMITTED' | 'REPLAYED';
      effect_id: string;
      generation: bigint;
      revoked_profiles: string[];
      revoked_artifacts: string[];
    }
  | { outcome: 'REFUSED'; code: string; findings?: string[] };

type RevocationRow = {
  effect_id: string;
  generation: bigint;
  revoked_profile_digests: string[];
  revoked_artifact_digests: string[];
  document_digest: string;
};
export function replayRevocation(
  row: RevocationRow | null,
  digest: string,
): RevocationOutcome | null {
  if (!row) return null;
  if (row.document_digest !== digest)
    return { outcome: 'REFUSED', code: 'IDEMPOTENCY_CONFLICT' };
  return {
    outcome: 'REPLAYED',
    effect_id: row.effect_id,
    generation: row.generation,
    revoked_profiles: row.revoked_profile_digests,
    revoked_artifacts: row.revoked_artifact_digests,
  };
}

/**
 * Revocations per target are bounded by the boot policy's key list. A set past
 * this ceiling is never read partially (a missed revocation would accept a
 * revoked signer): the transaction aborts with REVOCATION_SET_TOO_LARGE.
 */
export const REVOKED_KEY_CEILING = 256;
export class RevocationSetTooLarge extends Error {
  readonly code = 'REVOCATION_SET_TOO_LARGE';
  constructor() {
    super('REVOCATION_SET_TOO_LARGE');
  }
}

export async function revokedKeyIds(
  tx: Pick<Prisma.TransactionClient, 'release_authority_key_revocations'>,
  targetKey: string,
): Promise<Set<string>> {
  const rows = await tx.release_authority_key_revocations.findMany({
    where: { target_key: targetKey },
    select: { key_id: true },
    orderBy: { key_id: 'asc' },
    take: REVOKED_KEY_CEILING + 1,
  });
  if (rows.length > REVOKED_KEY_CEILING) throw new RevocationSetTooLarge();
  return new Set(rows.map((r) => r.key_id));
}

export async function commitRevocation(
  tx: Prisma.TransactionClient,
  bytes: string,
  ctx: AdmissionContext,
  principal: string,
): Promise<RevocationOutcome> {
  const targetKey = deploymentTargetKey(ctx.target);
  const digest = sha256Digest(bytes);
  const doc = parseKeyRevocation(bytes, targetKey);
  if (!doc.ok)
    return {
      outcome: 'REFUSED',
      code: 'DOCUMENT_INVALID',
      findings: doc.findings,
    };
  const { revoked_key_id: keyId, idempotency_key: idempotencyKey } = doc.body;
  // A replay of the verified document answers before signature checks: its
  // signer may itself be the key it revoked.
  const prior = replayRevocation(
    await tx.release_authority_key_revocations.findUnique({
      where: { idempotency_key: idempotencyKey },
    }),
    digest,
  );
  if (prior) return prior;
  const revoked = await revokedKeyIds(tx, targetKey);
  if (revoked.has(keyId))
    return { outcome: 'REFUSED', code: 'KEY_ALREADY_REVOKED' };
  if (!ctx.policy.keys.some((k) => k.key_id === keyId))
    return { outcome: 'REFUSED', code: 'KEY_UNKNOWN' };
  const signed = verifyControlSignature(
    KEY_REVOCATION_SCHEMA,
    doc.raw,
    doc.signatures,
    ctx.policy,
    revoked,
    'ROOT',
  );
  if (!signed.ok)
    return {
      outcome: 'REFUSED',
      code: 'ROOT_SIGNATURE_REQUIRED',
      findings: signed.findings,
    };
  const fence = await tx.release_authority_fences.findUnique({
    where: { target_key: targetKey },
  });
  if (BigInt(doc.body.expected_fence) !== (fence?.generation ?? 0n))
    return { outcome: 'REFUSED', code: 'FENCE_STALE' };
  const now = await databaseNow(tx);
  if (fence && now.getTime() < fence.last_transition_at.getTime())
    return { outcome: 'REFUSED', code: 'CLOCK_ROLLBACK' };
  const signedBy = { path: ['signer_key_ids'], array_contains: [keyId] };
  const artifacts = (
    await tx.release_authority_manifests.findMany({
      where: { target_key: targetKey, kind: 'ARTIFACT', receipt: signedBy },
      select: { manifest_digest: true },
      orderBy: { manifest_digest: 'asc' },
      take: REVOCATION_DEPENDENT_CEILING + 1,
    })
  ).map((a) => a.manifest_digest);
  const profiles = (
    await tx.release_authority_manifests.findMany({
      where: {
        target_key: targetKey,
        kind: 'PROFILE',
        OR: [
          { receipt: signedBy },
          { artifact_manifest_digest: { in: artifacts } },
        ],
      },
      select: { manifest_digest: true },
      orderBy: { manifest_digest: 'asc' },
      take: REVOCATION_DEPENDENT_CEILING + 1,
    })
  ).map((p) => p.manifest_digest);
  if (
    artifacts.length > REVOCATION_DEPENDENT_CEILING ||
    profiles.length > REVOCATION_DEPENDENT_CEILING
  )
    return { outcome: 'REFUSED', code: 'REVOCATION_TOO_LARGE' };
  const activations = await tx.release_authority_activations.findMany({
    where: { target_key: targetKey, manifest_digest: { in: profiles } },
    orderBy: { manifest_digest: 'asc' },
    take: REVOCATION_DEPENDENT_CEILING + 1,
  });
  if (activations.length > REVOCATION_DEPENDENT_CEILING)
    return { outcome: 'REFUSED', code: 'REVOCATION_TOO_LARGE' };
  const live = activations.filter(
    (a) =>
      isReleaseActivationState(a.state) &&
      !isTerminalReleaseActivationState(a.state),
  );

  const current =
    fence ??
    (await tx.release_authority_fences.create({
      data: {
        target_key: targetKey,
        generation: 0n,
        last_transition_at: new Date(0),
      },
    }));
  const generation = current.generation + 1n;
  const fenced = await tx.release_authority_fences.updateMany({
    where: { target_key: targetKey, generation: current.generation },
    data: { generation, last_transition_at: now },
  });
  if (fenced.count !== 1) throw new ControlWriteRace();
  const effectId = randomUUID();
  const revokedProfiles = live.map((a) => a.manifest_digest);
  await tx.release_authority_key_revocations.create({
    data: {
      target_key: targetKey,
      key_id: keyId,
      reason: doc.body.reason,
      document_digest: digest,
      document_bytes: bytes,
      signer_key_ids: signed.signers,
      idempotency_key: idempotencyKey,
      actor_ref: principal,
      effect_id: effectId,
      generation,
      revoked_profile_digests: revokedProfiles,
      revoked_artifact_digests: artifacts,
      revoked_at: now,
    },
  });
  for (const a of live) {
    const audit = await tx.release_authority_audit.create({
      data: {
        target_key: targetKey,
        manifest_digest: a.manifest_digest,
        action: 'TRANSITION',
        from_state: a.state,
        to_state: 'REVOKED',
        intent_id: revocationIntent(
          'intent',
          idempotencyKey,
          a.manifest_digest,
        ),
        idempotency_key: revocationIntent(
          'idempotency',
          idempotencyKey,
          a.manifest_digest,
        ),
        request_id: effectId,
        effect_id: randomUUID(),
        generation,
        actor_ref: principal,
        request_digest: digest,
      },
    });
    const moved = await tx.release_authority_activations.updateMany({
      where: {
        manifest_digest: a.manifest_digest,
        state: a.state,
        row_version: a.row_version,
      },
      data: {
        state: 'REVOKED',
        row_version: { increment: 1 },
        last_audit_id: audit.id,
        updated_at: now,
      },
    });
    if (moved.count !== 1) throw new ControlWriteRace();
  }
  return {
    outcome: 'COMMITTED',
    effect_id: effectId,
    generation,
    revoked_profiles: revokedProfiles,
    revoked_artifacts: artifacts,
  };
}
