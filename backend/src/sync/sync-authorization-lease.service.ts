import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SERIALIZABLE_TX } from '../common/joined-transaction.helper';
import type { PreloadLeaseSummary } from '../offline/offline-preload.types';
import {
  DEFAULT_SYNC_LEASE_POLICY,
  SYNC_LEASE_POLICY,
  type SyncLeasePartition,
  type SyncLeasePolicy,
  type SyncLeaseRow,
  isLeaseDurationSet,
  issuedExpiry,
  leaseSummary,
  renewedExpiry,
} from './sync-authorization-lease.policy';
import {
  LEASE_SELECT,
  type LeaseEnding,
  type LeaseRenewRefusal,
  type LeaseTx,
  endLeaseIfInvalid,
  leaseRenewRefusal,
  partitionWhere,
  writeLeaseAudit,
} from './sync-authorization-lease.helper';
import { SyncLeaseTokenService } from './sync-lease-token.service';

export interface SyncLeaseObservation {
  summary: PreloadLeaseSummary;
  /** A lease this observation ended (expired or revoked), if any. */
  ended: LeaseEnding | null;
}

type RenewOutcome =
  | { kind: 'RENEWED'; lease: SyncLeaseRow }
  | { kind: LeaseRenewRefusal };

/**
 * Server-issued authorization lease (FR-003, US-57.1). Issue, observe and
 * renew use the server clock only; every query is predicated on tenant AND
 * school AND principal AND dataset. A lease is monotonic: renewal never
 * shortens it and a revoked or expired lease is terminal. Every change writes
 * its sync.lease.* audit row in the same transaction.
 */
@Injectable()
export class SyncAuthorizationLeaseService {
  private readonly policy: SyncLeasePolicy;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: SyncLeaseTokenService,
    @Optional() @Inject(SYNC_LEASE_POLICY) policy?: SyncLeasePolicy,
  ) {
    this.policy = policy ?? DEFAULT_SYNC_LEASE_POLICY;
  }

  /**
   * Observes the partition's lease on an authenticated request: ends it when
   * scope, expiry or relationship says so; issues a fresh one only when
   * `issue` is set (a first page), the scope is current, the duration is
   * decided and a signing key exists. Otherwise the lease is UNAVAILABLE, or
   * the ended lease is reported so the device locks what it holds.
   */
  observe(
    partition: SyncLeasePartition,
    currentVersion: string | null,
    now: Date,
    issue: boolean,
  ): Promise<SyncLeaseObservation> {
    return this.prisma.$transaction(async (tx) => {
      const latest = await this.latest(tx, partition);
      const ended = latest
        ? await endLeaseIfInvalid(tx, partition, latest, currentVersion, now)
        : null;
      const live =
        latest && !ended && !latest.revoked_at && !latest.expiry_recorded_at
          ? latest
          : null;
      if (live) return { summary: this.summarize(live, partition, now), ended };
      const hours = this.policy.leaseHours;
      if (
        issue &&
        currentVersion !== null &&
        isLeaseDurationSet(hours) &&
        this.tokens.canSign()
      ) {
        const created = await tx.sync_authorization_leases.create({
          data: {
            ...partitionWhere(partition),
            relationship_version: currentVersion,
            issued_at: now,
            expires_at: issuedExpiry(now, hours),
            created_at: now,
            updated_at: now,
          },
          select: LEASE_SELECT,
        });
        await writeLeaseAudit(tx, partition, 'sync.lease.issued', created.id, {
          kind: 'ISSUE',
          expires_at: created.expires_at.toISOString(),
        });
        return { summary: this.summarize(created, partition, now), ended };
      }
      const prior = ended?.lease ?? (issue ? null : latest);
      return { summary: leaseSummary(prior, now, null), ended };
    }, SERIALIZABLE_TX);
  }

  /** Online-only monotonic renewal; refuses revoked, expired or unset leases. */
  async renew(
    leaseId: string,
    partition: SyncLeasePartition,
    currentVersion: string | null,
    now: Date,
  ): Promise<PreloadLeaseSummary> {
    const outcome = await this.prisma.$transaction(
      async (tx): Promise<RenewOutcome> => {
        const lease = await tx.sync_authorization_leases.findFirst({
          where: { id: leaseId, ...partitionWhere(partition) },
          select: LEASE_SELECT,
        });
        if (!lease) return { kind: 'MISSING' };
        const ended = await endLeaseIfInvalid(
          tx,
          partition,
          lease,
          currentVersion,
          now,
        );
        if (ended) return { kind: ended.state };
        if (lease.revoked_at) return { kind: 'REVOKED' };
        if (lease.expiry_recorded_at) return { kind: 'EXPIRED' };
        const hours = this.policy.leaseHours;
        if (!isLeaseDurationSet(hours) || !this.tokens.canSign()) {
          return { kind: 'UNAVAILABLE' };
        }
        const next = renewedExpiry(lease, now, hours);
        if (!next) return { kind: 'EXPIRED' };
        const done = await tx.sync_authorization_leases.updateMany({
          where: {
            id: lease.id,
            ...partitionWhere(partition),
            revoked_at: null,
            expiry_recorded_at: null,
            expires_at: { gt: now },
          },
          data: { expires_at: next, updated_at: now },
        });
        if (done.count !== 1) return { kind: 'EXPIRED' };
        await writeLeaseAudit(tx, partition, 'sync.lease.issued', lease.id, {
          kind: 'RENEWAL',
          expires_at: next.toISOString(),
        });
        return { kind: 'RENEWED', lease: { ...lease, expires_at: next } };
      },
      SERIALIZABLE_TX,
    );
    // Refusals are thrown after the commit so an observed ending persists.
    if (outcome.kind !== 'RENEWED') throw leaseRenewRefusal(outcome.kind);
    return this.summarize(outcome.lease, partition, now);
  }

  private latest(
    tx: LeaseTx,
    partition: SyncLeasePartition,
  ): Promise<SyncLeaseRow | null> {
    return tx.sync_authorization_leases.findFirst({
      where: partitionWhere(partition),
      orderBy: { issued_at: 'desc' },
      select: LEASE_SELECT,
    });
  }

  private summarize(
    lease: SyncLeaseRow,
    partition: SyncLeasePartition,
    now: Date,
  ): PreloadLeaseSummary {
    const token = this.tokens.sign({
      lease_id: lease.id,
      partition_key: partitionWhere(partition).partition_key,
      issued_at: lease.issued_at,
      expires_at: lease.expires_at,
    });
    return leaseSummary(lease, now, token);
  }
}
