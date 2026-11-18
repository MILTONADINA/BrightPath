import { readCompleteSet } from '../common/complete-read.helper';
import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  admitArtifactManifest,
  admitProfileManifest,
  type AdmissionContext,
  type AdmissionVerdict,
} from './manifest-admission.helper';
import {
  deploymentTargetKey,
  type AdmissionReceipt,
} from './release-authority.types';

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
 * Review F5/F9 (INV-AUTHZ-041/042): durable manifest admission. Everything
 * admission depends on is read from the database inside one serializable
 * transaction, never from the caller: the set of admitted artifact manifests
 * for the target, and the highest-sequence admitted profile (the predecessor
 * and anti-rollback floor). Each admission writes its manifest row and its
 * audit row together; the database refuses a manifest without its audit
 * (bp_release_authority_manifest_audited) and a profile that does not begin
 * DISABLED. The verified receipt, not a caller field, is what is stored.
 */
@Injectable()
export class ReleaseAuthorityAdmissionStore {
  constructor(private readonly prisma: PrismaService) {}

  async admitArtifact(
    bytes: string,
    ctx: AdmissionContext,
    intent: AdmissionIntent,
  ): Promise<AdmissionOutcome> {
    return this.run(async (tx) => {
      const verdict = admitArtifactManifest(bytes, ctx);
      if (!verdict.ok)
        return { outcome: 'REFUSED', findings: verdict.findings };
      const targetKey = deploymentTargetKey(ctx.target);
      const fence = await tx.release_authority_fences.findUnique({
        where: { target_key: targetKey },
      });
      await this.insertManifest(tx, targetKey, bytes, verdict, null);
      await this.audit(
        tx,
        targetKey,
        verdict.receipt,
        'ADMIT_ARTIFACT',
        'ADMITTED',
        fence?.generation ?? 0n,
        intent,
      );
      return admitted(verdict.receipt);
    });
  }

  async admitProfile(
    bytes: string,
    ctx: AdmissionContext,
    intent: AdmissionIntent,
  ): Promise<AdmissionOutcome> {
    return this.run(async (tx) => {
      const targetKey = deploymentTargetKey(ctx.target);
      // Every admitted artifact of this target, read completely in pages (a
      // truncated set would refuse a genuinely admitted artifact); past the
      // ceiling the admission refuses rather than guess.
      const artifacts = await readCompleteSet(
        'the admitted artifact manifests of this deployment target',
        async (take, cursorId) =>
          (
            await tx.release_authority_manifests.findMany({
              where: { target_key: targetKey, kind: 'ARTIFACT' },
              select: { manifest_digest: true },
              orderBy: { manifest_digest: 'asc' },
              take,
              ...(cursorId
                ? { cursor: { manifest_digest: cursorId }, skip: 1 }
                : {}),
            })
          ).map((a) => ({
            id: a.manifest_digest,
            manifest_digest: a.manifest_digest,
          })),
        { pageSize: 500, ceiling: 100_000 },
      );
      const prior = await tx.release_authority_manifests.findFirst({
        where: { target_key: targetKey, kind: 'PROFILE' },
        orderBy: { sequence: 'desc' },
        select: { manifest_digest: true, sequence: true },
      });
      const verdict = admitProfileManifest(
        bytes,
        ctx,
        new Set(artifacts.map((a) => a.manifest_digest)),
        prior
          ? {
              manifest_digest: prior.manifest_digest,
              sequence: Number(prior.sequence),
            }
          : null,
      );
      if (!verdict.ok)
        return { outcome: 'REFUSED', findings: verdict.findings };
      let fence = await tx.release_authority_fences.findUnique({
        where: { target_key: targetKey },
      });
      fence ??= await tx.release_authority_fences.create({
        data: {
          target_key: targetKey,
          generation: 0n,
          last_transition_at: new Date(0),
        },
      });
      await this.insertManifest(tx, targetKey, bytes, verdict, verdict.body);
      const audit = await this.audit(
        tx,
        targetKey,
        verdict.receipt,
        'ADMIT',
        'DISABLED',
        fence.generation,
        intent,
      );
      await tx.release_authority_activations.create({
        data: {
          manifest_digest: verdict.receipt.manifest_digest,
          target_key: targetKey,
          cohort_id: verdict.body.cohort?.cohort_id ?? null,
          state: 'DISABLED',
          row_version: 1,
          last_audit_id: audit.id,
        },
      });
      return admitted(verdict.receipt);
    });
  }

  private async run(
    fn: (tx: Prisma.TransactionClient) => Promise<AdmissionOutcome>,
  ): Promise<AdmissionOutcome> {
    try {
      return await this.prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return {
          outcome: 'REFUSED',
          findings: ['ALREADY_ADMITTED_OR_SEQUENCE_TAKEN'],
        };
      }
      return { outcome: 'UNAVAILABLE' };
    }
  }

  private insertManifest(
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

  private audit(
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
}

function admitted(r: AdmissionReceipt): AdmissionOutcome {
  return {
    outcome: 'ADMITTED',
    manifest_digest: r.manifest_digest,
    receipt_digest: r.receipt_digest,
  };
}
