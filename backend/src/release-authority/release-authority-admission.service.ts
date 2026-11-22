import { readCompleteSet } from '../common/complete-read.helper';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  admitArtifactManifest,
  admitProfileManifest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { deploymentTargetKey } from './release-authority.types';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  admitted,
  auditAdmission,
  insertManifest,
  KEY_REVOKED_DB_MESSAGE,
  KEY_REVOKED_REFUSAL,
  replayAdmission,
  revokedKeyRefusal,
  type AdmissionIntent,
  type AdmissionOutcome,
} from './release-authority-admission-write.helper';

export type {
  AdmissionIntent,
  AdmissionOutcome,
} from './release-authority-admission-write.helper';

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
    return this.run(ctx, bytes, intent, 'ADMIT_ARTIFACT', async (tx) => {
      const verdict = admitArtifactManifest(bytes, ctx);
      if (!verdict.ok)
        return { outcome: 'REFUSED', findings: verdict.findings };
      const targetKey = deploymentTargetKey(ctx.target);
      const revoked = await revokedKeyRefusal(tx, targetKey, verdict.receipt);
      if (revoked) return revoked;
      const fence = await tx.release_authority_fences.findUnique({
        where: { target_key: targetKey },
      });
      await insertManifest(tx, targetKey, bytes, verdict, null);
      await auditAdmission(
        tx,
        targetKey,
        verdict.receipt,
        'ADMIT_ARTIFACT',
        'ADMITTED',
        fence?.generation ?? 0n,
        intent,
        sha256Digest(bytes),
      );
      return admitted(verdict.receipt);
    });
  }

  async admitProfile(
    bytes: string,
    ctx: AdmissionContext,
    intent: AdmissionIntent,
  ): Promise<AdmissionOutcome> {
    return this.run(ctx, bytes, intent, 'ADMIT', async (tx) => {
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
      const revoked = await revokedKeyRefusal(tx, targetKey, verdict.receipt);
      if (revoked) return revoked;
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
      await insertManifest(tx, targetKey, bytes, verdict, verdict.body);
      const audit = await auditAdmission(
        tx,
        targetKey,
        verdict.receipt,
        'ADMIT',
        'DISABLED',
        fence.generation,
        intent,
        sha256Digest(bytes),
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
    ctx: AdmissionContext, bytes: string, intent: AdmissionIntent, action: 'ADMIT' | 'ADMIT_ARTIFACT',
    fn: (tx: Prisma.TransactionClient) => Promise<AdmissionOutcome>,
  ): Promise<AdmissionOutcome> {
    let completed = false;
    const targetKey = deploymentTargetKey(ctx.target);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const prior = await replayAdmission(tx, targetKey, action, bytes, intent);
        if (prior) return prior;
        const outcome = await fn(tx);
        completed = outcome.outcome === 'ADMITTED';
        return outcome;
      }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (completed) {
        try {
          const prior = await replayAdmission(this.prisma, targetKey, action, bytes, intent);
          if (prior) return prior;
        } catch { /* Reconcile only the original identity; never re-admit. */ }
        if (!(error instanceof Prisma.PrismaClientKnownRequestError))
          return { outcome: 'INDETERMINATE', intent_id: intent.intent_id };
      }
      // A revocation committed between our read and the insert: the database
      // trigger refuses the dependent, and the outcome stays typed.
      if (error instanceof Error && error.message.includes(KEY_REVOKED_DB_MESSAGE)) return KEY_REVOKED_REFUSAL;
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
}
