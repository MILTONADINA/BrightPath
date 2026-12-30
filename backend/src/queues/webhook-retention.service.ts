import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  WEBHOOK_TERMINAL_STATES,
  currentRetentionPolicy,
} from './webhook-retention.helper';

/**
 * Feature 76 FR-008: explicit payload retention, tenant-deletion purge and
 * revocation stop. Revocation itself lives in the subscription mutation
 * (pending deliveries cancelled in the same transaction); this service owns
 * age-based purge (policy-row driven) and the immediate tenant purge.
 */
@Injectable()
export class WebhookRetentionService {
  private readonly logger = new Logger(WebhookRetentionService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tenant deletion purges immediately: pending deliveries, history, outbox
   * payloads, challenges and keys. Each statement is tenant-predicated.
   *
   * OPEN QUESTION (FR-008): no caller. No tenant-deletion flow exists yet, so
   * which authorized control-plane operation triggers this is undecided. It is
   * deliberately not exposed on any HTTP route (see WebhookCronController).
   */
  async purgeTenant(
    tenantId: string,
  ): Promise<{ deliveries: number; events: number }> {
    return this.prisma.$transaction(async (tx) => {
      const deliveries = await tx.webhook_deliveries.deleteMany({
        where: { tenant_id: tenantId },
      });
      const events = await tx.webhook_outbox.deleteMany({
        where: { tenant_id: tenantId },
      });
      await tx.webhook_verification_challenges.deleteMany({
        where: { tenant_id: tenantId },
      });
      await tx.webhook_signing_keys.updateMany({
        where: { tenant_id: tenantId },
        data: {
          state: 'REVOKED',
          secret_encrypted: '',
          valid_until: new Date(),
        },
      });
      await tx.webhook_subscriptions.updateMany({
        where: { tenant_id: tenantId },
        data: { status: 'REVOKED', updated_at: new Date() },
      });
      this.logger.log(
        `webhook tenant purge deliveries=${deliveries.count} events=${events.count}`,
      );
      return { deliveries: deliveries.count, events: events.count };
    });
  }

  /**
   * Age-based purge. Refuses (purges nothing) when no approved policy row
   * exists. Terminal history rows older than the history period are removed;
   * outbox payloads past `expires_at` are nulled (the event id and digest stay
   * while history references them) and rows with no delivery left are deleted.
   */
  async purgeExpired(now: Date = new Date(), batch = 500) {
    const policy = await currentRetentionPolicy(this.prisma);
    if (!policy)
      return { purged: false as const, reason: 'no_retention_policy' };
    const historyCutoff = new Date(
      now.getTime() - policy.history_retention_days * 86_400_000,
    );
    const old = await this.prisma.webhook_deliveries.findMany({
      where: {
        status: { in: WEBHOOK_TERMINAL_STATES },
        updated_at: { lt: historyCutoff },
      },
      select: { id: true, tenant_id: true },
      take: batch,
    });
    let deliveries = 0;
    for (const row of old) {
      const res = await this.prisma.webhook_deliveries.deleteMany({
        where: {
          id: row.id,
          tenant_id: row.tenant_id,
          status: { in: WEBHOOK_TERMINAL_STATES },
        },
      });
      deliveries += res.count;
    }
    const nulled = await this.prisma.webhook_outbox.updateMany({
      where: { expires_at: { lt: now }, payload_purged_at: null },
      data: { payload: {}, payload_purged_at: now },
    });
    const orphaned = await this.prisma.webhook_outbox.deleteMany({
      where: {
        payload_purged_at: { not: null },
        webhook_deliveries: { none: {} },
      },
    });
    return {
      purged: true as const,
      policy_version: policy.version,
      deliveries,
      payloads_nulled: nulled.count,
      events_deleted: orphaned.count,
    };
  }
}
