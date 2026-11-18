import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isReleaseActivationState } from '../release-activation/release-activation-states';
import type { CohortAssignment } from './profile-selector.helper';
import { authorizeTransition } from './release-authority-widening.helper';
import type {
  BootPolicy,
  ReleaseAuthoritySnapshot,
  SelectableManifest,
} from './release-authority.types';
import {
  LIVE_ACTIVATION_CEILING,
  assertWithinLiveActivationCeiling,
} from './release-authority-snapshot-bound.helper';
import { readCohortAssignments } from './release-authority-cohort-read.helper';
import {
  TransitionRefused,
  decideTransition,
  isPreCommitFailure,
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionOutcome,
  type TransitionRequest,
} from './release-authority-transition.helper';

/**
 * ADR-007 sections 5 and 7 / RELEASE-AUTH-AC-003 (INV-AUTHZ-042): durable
 * release-authority state. A transition is one serializable transaction that
 * writes its append-only audit row, advances the target fence by exactly one
 * and CAS-updates the activation; the database triggers refuse anything else
 * (migration 20261118140000_release_authority_control_plane.sql). Reads are
 * never cached: every protected boundary calls `snapshot` afresh. Time comes
 * from the database clock (the authoritative clock), never the process.
 */
@Injectable()
export class ReleaseAuthorityStore {
  constructor(private readonly prisma: PrismaService) {}

  async snapshot(targetKey: string): Promise<ReleaseAuthoritySnapshot> {
    return this.prisma.$transaction(
      async (tx) => {
        const now = await databaseNow(tx);
        const fence = await tx.release_authority_fences.findUnique({
          where: { target_key: targetKey },
        });
        const activations = await tx.release_authority_activations.findMany({
          where: {
            target_key: targetKey,
            state: { in: ['STAGED', 'ENABLED'] },
          },
          orderBy: { manifest_digest: 'asc' },
          take: LIVE_ACTIVATION_CEILING + 1,
        });
        assertWithinLiveActivationCeiling(activations.length);
        const manifests = await tx.release_authority_manifests.findMany({
          where: {
            manifest_digest: { in: activations.map((a) => a.manifest_digest) },
            kind: 'PROFILE',
            effective_from: { lte: now },
            effective_to: { gt: now },
          },
          // manifest_digest is the primary key, so at most one row per activation.
          take: activations.length,
        });
        const byDigest = new Map(manifests.map((m) => [m.manifest_digest, m]));
        const selectable: SelectableManifest[] = [];
        for (const a of activations) {
          const m = byDigest.get(a.manifest_digest);
          if (
            !m ||
            !isReleaseActivationState(a.state) ||
            !m.effective_from ||
            !m.effective_to
          )
            continue;
          selectable.push({
            manifest_digest: a.manifest_digest,
            target_key: a.target_key,
            state: a.state,
            cohort:
              m.cohort_id !== null && m.cohort_revision !== null
                ? { cohort_id: m.cohort_id, revision: m.cohort_revision }
                : null,
            effective_from: m.effective_from,
            effective_to: m.effective_to,
            enabled_operations: m.enabled_operations,
            sequence: Number(m.sequence ?? 0n),
            policy_digest: m.policy_digest,
            artifact_manifest_digest: m.artifact_manifest_digest ?? '',
            manifest_bytes: m.manifest_bytes,
          });
        }
        return {
          target_key: targetKey,
          generation: fence?.generation ?? 0n,
          manifests: selectable,
          now,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * Review F8/F9: the newest assignment row per exact (tenant, school) scope
   * (rows are append-only; a NULL cohort is an unassignment).
   */
  cohortAssignments(
    targetKey: string,
    tenantId: string,
    schoolId: string | null,
  ): Promise<CohortAssignment[]> {
    return readCohortAssignments(this.prisma, targetKey, tenantId, schoolId);
  }

  /** Current durable generation only (the pre-first-byte recheck). */
  async generation(targetKey: string): Promise<bigint> {
    const fence = await this.prisma.release_authority_fences.findUnique({
      where: { target_key: targetKey },
    });
    return fence?.generation ?? 0n;
  }

  /** `policy` is the CURRENT verified boot policy (null: nothing widens). */
  async transition(
    req: TransitionRequest,
    policy: BootPolicy | null,
  ): Promise<TransitionOutcome> {
    const requestDigest = transitionRequestDigest(req);
    const prior = await this.lookup(req.intent_id, requestDigest);
    if (prior) return prior;
    try {
      return await this.prisma.$transaction(
        (tx) => this.commit(tx, req, requestDigest, policy),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      const preCommit = isPreCommitFailure(error);
      if (preCommit === 'INTENT_CONFLICT') {
        return (
          (await this.lookup(req.intent_id, requestDigest)) ?? {
            outcome: 'REFUSED',
            code: 'INTENT_CONFLICT',
          }
        );
      }
      if (preCommit === 'UNAVAILABLE') return { outcome: 'UNAVAILABLE' };
      if (preCommit) return { outcome: 'REFUSED', code: preCommit };
      try {
        const reconciled = await this.lookup(req.intent_id, requestDigest);
        if (reconciled) return reconciled;
      } catch {
        // Fall through: the outcome cannot be proven either way.
      }
      return { outcome: 'INDETERMINATE', intent_id: req.intent_id };
    }
  }

  private async commit(
    tx: Prisma.TransactionClient,
    req: TransitionRequest,
    requestDigest: string,
    policy: BootPolicy | null,
  ): Promise<TransitionOutcome> {
    const activation = await tx.release_authority_activations.findUnique({
      where: { manifest_digest: req.manifest_digest },
    });
    if (!activation || activation.target_key !== req.target_key)
      throw new TransitionRefused('NOT_ADMITTED');
    const refusal = decideTransition(req.from, req.to, activation.cohort_id);
    if (refusal) throw new TransitionRefused(refusal);
    if (
      activation.state !== req.from ||
      activation.row_version !== req.expected_row_version
    ) {
      throw new TransitionRefused('CAS_CONFLICT');
    }
    const fence = await tx.release_authority_fences.findUnique({
      where: { target_key: req.target_key },
    });
    if (!fence) throw new TransitionRefused('FENCE_MISSING');
    const now = await databaseNow(tx);
    if (now.getTime() < fence.last_transition_at.getTime())
      throw new TransitionRefused('CLOCK_ROLLBACK');
    const manifest = await tx.release_authority_manifests.findUnique({
      where: { manifest_digest: req.manifest_digest },
    });
    const authority = authorizeTransition(req, policy, {
      manifest_sequence: manifest?.sequence ?? null,
      max_enabled_sequence: fence.max_enabled_sequence,
      now,
    });
    const generation = fence.generation + 1n;
    const effectId = randomUUID();
    const audit = await tx.release_authority_audit.create({
      data: {
        target_key: req.target_key,
        manifest_digest: req.manifest_digest,
        action: 'TRANSITION',
        from_state: req.from,
        to_state: req.to,
        intent_id: req.intent_id,
        idempotency_key: transitionIdempotencyKey(req),
        request_id: req.request_id,
        effect_id: effectId,
        generation,
        actor_ref: req.actor_ref,
        request_digest: requestDigest,
        owner_receipt_digest: authority.owner_receipt_digest,
        anti_rollback_approved: authority.anti_rollback_approved,
      },
    });
    const fenced = await tx.release_authority_fences.updateMany({
      where: { target_key: req.target_key, generation: fence.generation },
      data: {
        generation,
        last_transition_at: now,
        max_enabled_sequence: authority.max_enabled_sequence,
      },
    });
    const moved = await tx.release_authority_activations.updateMany({
      where: {
        manifest_digest: req.manifest_digest,
        state: req.from,
        row_version: req.expected_row_version,
      },
      data: {
        state: req.to,
        row_version: { increment: 1 },
        last_audit_id: audit.id,
        updated_at: now,
      },
    });
    if (fenced.count !== 1 || moved.count !== 1)
      throw new TransitionRefused('CAS_CONFLICT');
    return {
      outcome: 'COMMITTED',
      state: req.to,
      generation,
      effect_id: effectId,
    };
  }

  /** A lost response is looked up by its intent, never repeated (ADR-007 section 5). */
  private async lookup(
    intentId: string,
    requestDigest: string,
  ): Promise<TransitionOutcome | null> {
    const audit = await this.prisma.release_authority_audit.findUnique({
      where: { intent_id: intentId },
    });
    if (!audit) return null;
    if (
      audit.request_digest !== requestDigest ||
      audit.action !== 'TRANSITION' ||
      !isReleaseActivationState(audit.to_state)
    ) {
      return { outcome: 'REFUSED', code: 'INTENT_CONFLICT' };
    }
    return {
      outcome: 'REPLAYED',
      state: audit.to_state,
      generation: audit.generation,
      effect_id: audit.effect_id,
    };
  }
}

async function databaseNow(tx: Prisma.TransactionClient): Promise<Date> {
  const rows = await tx.$queryRaw<{ now: Date }[]>`SELECT now() AS now`;
  return rows[0].now;
}
