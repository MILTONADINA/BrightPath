import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  runExternalEffectOnce,
  type EffectDispatchOutcome,
  type EffectStatusProbe,
} from '../../audit/integrity/audit-preattempt.helper';
import type { AuditPrincipalType } from '../../audit/integrity/audit-fact.types';
import {
  blockLease,
  claimExpiredGeneration,
  completeLease,
  extendLease,
  releaseLease,
  revalidateLeaseAuthority,
} from './durable-lease.helper';
import {
  DEFAULT_LEASE_MS,
  INDETERMINATE_RETRY_MS,
  type ClaimedLease,
  type LeaseActorCheck,
  type LeasedEffectOutcome,
} from './durable-lease.types';

/** The external effect one leased job performs, bound to the lease's effect_id. */
export interface LeasedEffect {
  /** catalogue_operation_id of the effect. */
  operation: string;
  intentId: string;
  principalType: AuditPrincipalType;
  principalId: string | null;
  /** Provider call; MUST pass effectId as the provider idempotency key. */
  dispatch: (effectId: string) => Promise<EffectDispatchOutcome>;
  /** Authenticated provider status lookup by effectId. */
  probe: EffectStatusProbe;
}

/**
 * Durable lease runner (FR-005, US-15.2). After a worker dies, the next
 * instance claims only the EXPIRED generation, revalidates authority, and
 * reconciles the SAME effect_id through its durable pre-attempt (feature 15
 * FR-003) instead of re-dispatching. Every write by a worker is a CAS on
 * (id, lease_token), so a stale worker's late completion loses.
 *
 * Additive: JobDrainService still drains the legacy queues; a queue moves onto
 * this runner only by an explicit, reviewed handler registration.
 */
@Injectable()
export class DurableLeaseService {
  private readonly logger = new Logger(DurableLeaseService.name);

  constructor(private readonly prisma: PrismaService) {}

  claim(
    queue: string,
    workerId: string,
    leaseMs: number = DEFAULT_LEASE_MS,
  ): Promise<ClaimedLease | null> {
    return claimExpiredGeneration(this.prisma, queue, workerId, leaseMs);
  }

  extend(lease: ClaimedLease, leaseMs?: number): Promise<ClaimedLease> {
    return extendLease(this.prisma, lease, leaseMs);
  }

  complete(
    lease: ClaimedLease,
    status: 'completed' | 'failed',
    error?: string,
  ) {
    return completeLease(this.prisma, lease, status, error ?? null);
  }

  /**
   * Run one claimed lease end to end. Returns what happened to the job; a
   * stale-lease DomainException propagates (this worker lost its generation).
   */
  async runLeasedEffect(
    lease: ClaimedLease,
    effect: LeasedEffect,
    actorCheck?: LeaseActorCheck,
  ): Promise<LeasedEffectOutcome> {
    const verdict = await revalidateLeaseAuthority(
      this.prisma,
      lease,
      actorCheck,
    );
    if (verdict !== 'OK') {
      // Authority changed between generations: never resume the effect.
      this.logger.warn(
        JSON.stringify({ queue: lease.queue, authority: verdict }),
      );
      await blockLease(this.prisma, lease, `authority_revoked:${verdict}`);
      return 'blocked';
    }
    if (!lease.tenantId) return 'blocked'; // unreachable after the verdict check
    const result = await runExternalEffectOnce(
      this.prisma,
      {
        tenantId: lease.tenantId,
        organizationId: lease.organizationId,
        effectId: lease.effectId,
        intentId: effect.intentId,
        operation: effect.operation,
        principalType: effect.principalType,
        principalId: effect.principalId,
      },
      effect.dispatch,
      effect.probe,
    );
    if (result.state === 'SUCCEEDED') {
      await completeLease(this.prisma, lease, 'completed');
      return 'completed';
    }
    if (result.state === 'FAILED') {
      await completeLease(this.prisma, lease, 'failed', 'effect_failed');
      return 'failed';
    }
    // INDETERMINATE: a timeout is never success. Retry reconciliation later
    // while attempts remain, then park for operator reconciliation.
    if (lease.attempts < lease.maxAttempts) {
      await releaseLease(
        this.prisma,
        lease,
        INDETERMINATE_RETRY_MS,
        'effect_indeterminate',
      );
      return 'released';
    }
    await blockLease(
      this.prisma,
      lease,
      'effect_indeterminate_reconcile_manually',
    );
    return 'blocked';
  }
}
