import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../school-standing/school-standing.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSIONS_NOTIFICATION_CHANNELS,
  AdmissionsChannelOutcome,
  AdmissionsNotificationChannelAdapter,
} from './admissions-notification-channel.adapter';
import { AdmissionNotice } from './admissions-notice-composer.helper';
import {
  ChannelAttempt,
  composeNoticeFor,
  MAX_ATTEMPTS,
  NOTICE_EVENT_TYPES,
  overallOutcome,
  recordAttemptInTx,
  RELAY_BATCH,
  RelayRow,
  RETRYABLE_STATES,
} from './admissions-outbox-relay-helper';

export interface RelaySummary {
  examined: number;
  delivered: number;
  failed: number;
  indeterminate: number;
  skipped: number;
}

type RelayResult = AdmissionsChannelOutcome | 'SKIPPED';

/**
 * FR-021 / FR-004 notice relay. Consumes undelivered notice facts from
 * admission_outbox and delivers the composed notice through the bound channel
 * adapters (only the disabled channel is bound). Each attempt is claimed by a
 * compare-and-set on `attempts`, delivered outside any transaction (external
 * work), then recorded truthfully per channel. A failure is retried on a later
 * sweep with the same delivery key; the relay never creates, changes or reissues
 * a decision: it may set only the decision's notice_state. Logs carry counts
 * only, never identifiers of applicants, contacts or notice content (FR-020).
 */
@Injectable()
export class AdmissionsOutboxRelayService {
  private readonly logger = new Logger(AdmissionsOutboxRelayService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ADMISSIONS_NOTIFICATION_CHANNELS)
    private readonly channels: readonly AdmissionsNotificationChannelAdapter[],
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
  ) {}

  /**
   * One bounded sweep across tenants (internal cron, control-plane read). Every
   * write that follows predicates the fact's own tenant and school.
   */
  async sweep(
    now: Date = new Date(),
    limit = RELAY_BATCH,
  ): Promise<RelaySummary> {
    // INV-AUTHZ-563: excluded in the selection, so a held school never
    // fills the batch and its rows are not touched.
    const held = (await this.standing?.writeBlockedTenants()) ?? [];
    const rows = (await this.prisma.admission_outbox.findMany({
      where: {
        ...(held.length ? { tenant_id: { notIn: held } } : {}),
        delivery_state: { in: RETRYABLE_STATES },
        event_type: { in: NOTICE_EVENT_TYPES },
        attempts: { lt: MAX_ATTEMPTS },
      },
      orderBy: { created_at: 'asc' },
      take: Math.max(1, Math.min(limit, RELAY_BATCH)),
      select: {
        id: true,
        tenant_id: true,
        organization_id: true,
        event_type: true,
        aggregate_type: true,
        aggregate_id: true,
        attempts: true,
      },
    })) as RelayRow[];
    const summary: RelaySummary = {
      examined: rows.length,
      delivered: 0,
      failed: 0,
      indeterminate: 0,
      skipped: 0,
    };
    for (const row of rows) {
      const result = await this.relayOne(row, now);
      if (result === 'DELIVERED') summary.delivered += 1;
      else if (result === 'FAILED') summary.failed += 1;
      else if (result === 'INDETERMINATE') summary.indeterminate += 1;
      else summary.skipped += 1;
    }
    this.logger.log(
      `admissions notice relay: examined=${summary.examined} delivered=${summary.delivered} failed=${summary.failed} indeterminate=${summary.indeterminate} skipped=${summary.skipped}`,
    );
    return summary;
  }

  /** Attempt one fact once. SKIPPED when another relay claimed this attempt. */
  async relayOne(row: RelayRow, now: Date = new Date()): Promise<RelayResult> {
    const attemptNo = row.attempts + 1;
    const claimed = await this.prisma.admission_outbox.updateMany({
      where: {
        id: row.id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        attempts: row.attempts,
        delivery_state: { in: RETRYABLE_STATES },
      },
      data: { attempts: attemptNo },
    });
    if (claimed.count !== 1) return 'SKIPPED';

    const timezone = await resolveTenantTimezone(this.prisma, row.tenant_id);
    const notice = await composeNoticeFor(this.prisma, row, timezone);
    const attempts = notice
      ? await this.deliver(row, attemptNo, notice)
      : [
          {
            channel: 'NONE',
            outcome: 'FAILED',
            failure_code: 'SUBJECT_NOT_FOUND',
          } as ChannelAttempt,
        ];
    const overall = overallOutcome(attempts);
    await this.prisma.$transaction((tx) =>
      recordAttemptInTx(tx, row, attemptNo, attempts, overall, now),
    );
    return overall;
  }

  private async deliver(
    row: RelayRow,
    attemptNo: number,
    notice: AdmissionNotice,
  ): Promise<ChannelAttempt[]> {
    if (this.channels.length === 0) {
      return [
        {
          channel: 'NONE',
          outcome: 'FAILED',
          failure_code: 'NO_CHANNEL_BOUND',
        },
      ];
    }
    const done = await this.deliveredChannels(row);
    const attempts: ChannelAttempt[] = [];
    for (const adapter of this.channels) {
      if (done.has(adapter.channel)) continue;
      try {
        const result = await adapter.deliver({
          tenant_id: row.tenant_id,
          organization_id: row.organization_id,
          delivery_key: row.id,
          attempt_no: attemptNo,
          subject: {
            aggregate_type: row.aggregate_type,
            aggregate_id: row.aggregate_id,
          },
          notice,
        });
        attempts.push({ channel: adapter.channel, ...result });
      } catch {
        // No confirmation either way: never reported as delivered or as failed.
        attempts.push({
          channel: adapter.channel,
          outcome: 'INDETERMINATE',
          failure_code: 'ADAPTER_ERROR',
        });
      }
    }
    return attempts;
  }

  /** Channels that already delivered this fact on an earlier attempt. */
  private async deliveredChannels(row: RelayRow): Promise<Set<string>> {
    const rows = await this.prisma.admission_notice_delivery_attempts.findMany({
      where: {
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        outbox_id: row.id,
        outcome: 'DELIVERED',
      },
      select: { channel: true },
      take: 50,
    });
    return new Set(rows.map((entry) => entry.channel));
  }
}
