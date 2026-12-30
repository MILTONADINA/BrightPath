import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../../school-standing/school-standing.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  recheckOutboxRow,
  type ClaimedOutboxRow,
} from './comm-outbox-recheck.helper';
import { OUTBOX_LEASED, OUTBOX_SUPPRESSED } from './comm-outbox-rules.helper';
import {
  claimOutboxRows,
  deferOutboxRow,
  finishOutboxRow,
  markDispatching,
  reclaimExpiredLeases,
} from './comm-outbox-transition.helper';
import { runOutboxEffect } from './comm-outbox-effect.helper';
import { currentDispatchAuthority } from './comm-dispatch-effect-authority.helper';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';

export const COMM_SMS_OUTBOX_ADAPTER = Symbol('COMM_SMS_OUTBOX_ADAPTER');

/** Resolves the provider adapter at run time; null when no provider is configured. */
export interface CommSmsOutboxAdapterSource {
  current(): SmsProviderAdapter | null;
  /**
   * FR-013 account provenance: the provider account the adapter sends from. Absent or
   * null records no account, so no authenticated status can resolve that row by
   * callback: it stays indeterminate for operator triage (fail closed).
   */
  accountRef?(): string | null;
}

export interface OutboxDrainResult {
  claimed: number;
  accepted: number;
  suppressed: number;
  deferred: number;
  failed: number;
  indeterminate: number;
  lostLease: number;
  providerConfigured: boolean;
}

const EMPTY: OutboxDrainResult = {
  claimed: 0,
  accepted: 0,
  suppressed: 0,
  deferred: 0,
  failed: 0,
  indeterminate: 0,
  lostLease: 0,
  providerConfigured: false,
};

type RowOutcome = Exclude<
  keyof OutboxDrainResult,
  'claimed' | 'providerConfigured'
>;

/**
 * features/feature-09 FR-013 + FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The dispatch
 * worker. It claims with a lease, rechecks every mutable gate, marks the effect with
 * the provider and account, calls the provider adapter once and completes by
 * compare-and-set. With no provider configured it claims nothing, so no row changes
 * state and nothing is simulated. Every retry is a new claim of the same row and
 * reaches the effect only through the full recheck; an indeterminate row is never
 * claimed again, so a lost response is never resent blind.
 */
@Injectable()
export class CommOutboxWorkerService {
  private readonly logger = new Logger(CommOutboxWorkerService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_SMS_OUTBOX_ADAPTER)
    private readonly adapters: CommSmsOutboxAdapterSource,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource = new DenyAllCommCapabilityGrants(),
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
  ) {}

  async drain(limit = 50): Promise<OutboxDrainResult> {
    const adapter = this.adapters.current();
    if (!adapter) return { ...EMPTY };
    const size = Math.min(Math.max(limit, 1), 100);
    await reclaimExpiredLeases(this.prisma, size, new Date());
    // INV-AUTHZ-563: a held school's rows stay queued, unselected.
    const held = (await this.standing?.writeBlockedTenants()) ?? [];
    const rows = await claimOutboxRows(this.prisma, size, new Date(), held);
    const result: OutboxDrainResult = {
      ...EMPTY,
      providerConfigured: true,
      claimed: rows.length,
    };
    for (const row of rows) {
      const outcome = await this.process(adapter, row);
      result[outcome] += 1;
    }
    return result;
  }

  private async process(
    adapter: SmsProviderAdapter,
    row: ClaimedOutboxRow,
  ): Promise<RowOutcome> {
    const leased = { state: OUTBOX_LEASED, generation: row.generation };
    try {
      const check = await recheckOutboxRow(this.prisma, row, new Date());
      if (
        check.ok &&
        !(await currentDispatchAuthority(this.prisma, this.grants, row))
      ) {
        const done = await finishOutboxRow(
          this.prisma,
          row,
          leased,
          {
            state: OUTBOX_SUPPRESSED,
            reason: 'AUTHORITY_NOT_CURRENT',
            releases: true,
          },
          new Date(),
        );
        return done ? 'suppressed' : 'lostLease';
      }
      if (!check.ok && check.deferUntil) {
        const moved = await deferOutboxRow(
          this.prisma,
          row,
          row.generation,
          check.deferUntil,
          check.reason,
          new Date(),
        );
        return moved ? 'deferred' : 'lostLease';
      }
      if (!check.ok) {
        const done = await finishOutboxRow(
          this.prisma,
          row,
          leased,
          { state: OUTBOX_SUPPRESSED, reason: check.reason, releases: true },
          new Date(),
        );
        return done ? 'suppressed' : 'lostLease';
      }
      const generation = await markDispatching(this.prisma, row, new Date(), {
        provider: adapter.provider,
        accountRef: this.accountRef(),
      });
      if (generation === null) return 'lostLease';
      return await runOutboxEffect(
        this.prisma,
        adapter,
        row,
        check.phone,
        generation,
        check.body,
      );
    } catch {
      // A gate or store error before the effect marker leaves the lease to expire
      // and be requeued; nothing was sent. After the marker, runOutboxEffect owns
      // every outcome and an expired dispatching lease becomes indeterminate.
      this.logger.warn('Outbox row not dispatched; lease left to expire');
      return 'lostLease';
    }
  }

  private accountRef(): string | null {
    try {
      const ref = this.adapters.accountRef?.() ?? null;
      return typeof ref === 'string' && ref.length > 0 ? ref : null;
    } catch {
      return null;
    }
  }
}
