import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isReleaseActivationState } from '../release-activation/release-activation-states';
import type { CohortAssignment } from './profile-selector.helper';
import type {
  BootPolicy,
  ProfileAdmissionContract,
  ReleaseAuthoritySnapshot,
  SelectableManifest,
} from './release-authority.types';
import {
  LIVE_ACTIVATION_CEILING,
  assertWithinLiveActivationCeiling,
} from './release-authority-snapshot-bound.helper';
import { readCohortAssignments } from './release-authority-cohort-read.helper';
import {
  commitTransition,
  databaseNow,
  lookupTransition,
} from './release-authority-store-transition.helper';
import {
  isPreCommitFailure,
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

  /** D-CP-6: opaque intent possession is never lookup authority. */
  async lookupIntent(targetKey: string, intentId: string, principal: string) {
    try {
      const row = await this.prisma.release_authority_audit.findUnique({
        where: { intent_id: intentId },
      });
      if (!row || row.target_key !== targetKey || row.actor_ref !== principal)
        return { outcome: 'REFUSED' as const, code: 'INTENT_NOT_ACCESSIBLE' };
      return {
        outcome: 'REPLAYED' as const,
        effect_id: row.effect_id,
        generation: row.generation,
        state: row.to_state,
      };
    } catch {
      return { outcome: 'UNAVAILABLE' as const };
    }
  }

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
    contract?: ProfileAdmissionContract,
  ): Promise<TransitionOutcome> {
    const requestDigest = transitionRequestDigest(req);
    const prior = await lookupTransition(
      this.prisma,
      req.intent_id,
      requestDigest,
    );
    if (prior) return prior;
    try {
      return await this.prisma.$transaction(
        (tx) => commitTransition(tx, req, requestDigest, policy, contract),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      const preCommit = isPreCommitFailure(error);
      if (preCommit === 'INTENT_CONFLICT') {
        return (
          (await lookupTransition(
            this.prisma,
            req.intent_id,
            requestDigest,
          )) ?? {
            outcome: 'REFUSED',
            code: 'INTENT_CONFLICT',
          }
        );
      }
      if (preCommit === 'UNAVAILABLE') return { outcome: 'UNAVAILABLE' };
      if (preCommit) return { outcome: 'REFUSED', code: preCommit };
      try {
        const reconciled = await lookupTransition(
          this.prisma,
          req.intent_id,
          requestDigest,
        );
        if (reconciled) return reconciled;
      } catch {
        // Fall through: the outcome cannot be proven either way.
      }
      return { outcome: 'INDETERMINATE', intent_id: req.intent_id };
    }
  }
}
