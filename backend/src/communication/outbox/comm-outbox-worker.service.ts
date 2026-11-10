import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  dispatchThroughAdapter,
  type SmsProviderAdapter,
} from '../sms/sms-provider-adapter';
import {
  recheckOutboxRow,
  type ClaimedOutboxRow,
} from './comm-outbox-recheck.helper';
import {
  FAIL_PROVIDER_REFUSED,
  INDETERMINATE_UNKNOWN,
  INDETERMINATE_UNRECORDED,
  OUTBOX_ACCEPTED,
  OUTBOX_DISPATCHING,
  OUTBOX_FAILED,
  OUTBOX_INDETERMINATE,
  OUTBOX_LEASED,
  OUTBOX_SUPPRESSED,
} from './comm-outbox-rules.helper';
import {
  claimOutboxRows,
  finishOutboxRow,
  markDispatching,
  reclaimExpiredLeases,
} from './comm-outbox-transition.helper';

export const COMM_SMS_OUTBOX_ADAPTER = Symbol('COMM_SMS_OUTBOX_ADAPTER');

/** Resolves the provider adapter at run time; null when no provider is configured. */
export interface CommSmsOutboxAdapterSource {
  current(): SmsProviderAdapter | null;
}

export interface OutboxDrainResult {
  claimed: number;
  accepted: number;
  suppressed: number;
  failed: number;
  indeterminate: number;
  lostLease: number;
  providerConfigured: boolean;
}

const EMPTY: OutboxDrainResult = {
  claimed: 0,
  accepted: 0,
  suppressed: 0,
  failed: 0,
  indeterminate: 0,
  lostLease: 0,
  providerConfigured: false,
};

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The dispatch worker.
 * It claims with a lease, rechecks every mutable gate, marks the effect, calls the
 * provider adapter and completes by compare-and-set. With no provider configured it
 * claims nothing, so no row changes state and nothing is simulated. A thrown provider
 * call or an accepted response whose evidence could not be committed leaves the row
 * indeterminate with its reservation held: it is never resent blind.
 */
@Injectable()
export class CommOutboxWorkerService {
  private readonly logger = new Logger(CommOutboxWorkerService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_SMS_OUTBOX_ADAPTER)
    private readonly adapters: CommSmsOutboxAdapterSource,
  ) {}

  async drain(limit = 50): Promise<OutboxDrainResult> {
    const adapter = this.adapters.current();
    if (!adapter) return { ...EMPTY };
    const size = Math.min(Math.max(limit, 1), 100);
    await reclaimExpiredLeases(this.prisma, size, new Date());
    const rows = await claimOutboxRows(this.prisma, size, new Date());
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
  ): Promise<
    'accepted' | 'suppressed' | 'failed' | 'indeterminate' | 'lostLease'
  > {
    const leased = { state: OUTBOX_LEASED, generation: row.generation };
    try {
      const check = await recheckOutboxRow(this.prisma, row, new Date());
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
      const generation = await markDispatching(this.prisma, row, new Date());
      if (generation === null) return 'lostLease';
      return await this.effect(adapter, row, check.phone, generation);
    } catch {
      // A gate or store error before the effect marker leaves the lease to expire
      // and be requeued; nothing was sent.
      this.logger.warn('Outbox row not dispatched; lease left to expire');
      return 'lostLease';
    }
  }

  private async effect(
    adapter: SmsProviderAdapter,
    row: ClaimedOutboxRow,
    phone: string,
    generation: number,
  ): Promise<'accepted' | 'failed' | 'indeterminate' | 'lostLease'> {
    const dispatching = { state: OUTBOX_DISPATCHING, generation };
    let outcome: Awaited<ReturnType<typeof dispatchThroughAdapter>>;
    try {
      outcome = await dispatchThroughAdapter(this.prisma, adapter, {
        tenantId: row.tenant_id,
        phone,
        message: row.body,
      });
    } catch {
      const kept = await this.finish(row, dispatching, {
        state: OUTBOX_INDETERMINATE,
        reason: INDETERMINATE_UNKNOWN,
        releases: false,
      });
      return kept ? 'indeterminate' : 'lostLease';
    }
    if (outcome.accepted && outcome.recorded) {
      const done = await this.finish(row, dispatching, {
        state: OUTBOX_ACCEPTED,
        providerReference: outcome.providerReference,
        releases: false,
      });
      return done ? 'accepted' : 'lostLease';
    }
    if (outcome.accepted) {
      const kept = await this.finish(row, dispatching, {
        state: OUTBOX_INDETERMINATE,
        reason: INDETERMINATE_UNRECORDED,
        providerReference: outcome.providerReference,
        releases: false,
      });
      return kept ? 'indeterminate' : 'lostLease';
    }
    const failed = await this.finish(row, dispatching, {
      state: OUTBOX_FAILED,
      reason: FAIL_PROVIDER_REFUSED,
      releases: true,
    });
    return failed ? 'failed' : 'lostLease';
  }

  private finish(
    row: ClaimedOutboxRow,
    from: { state: string; generation: number },
    to: Parameters<typeof finishOutboxRow>[3],
  ): Promise<boolean> {
    return finishOutboxRow(this.prisma, row, from, to, new Date());
  }
}
