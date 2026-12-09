import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  WEBHOOK_ATTEMPT_TIMEOUT_MS,
  WEBHOOK_RESOLVER,
  resolveAndVet,
  systemWebhookResolver,
  type WebhookResolver,
} from './provider-webhook-delivery.helper';
import type {
  WebhookDeliveryHistoryQueryDto,
  WebhookDeliveryHistoryRowDto,
  WebhookReplayDeliveriesDto,
} from './dto/provider-webhook-delivery.dto';
import {
  auditWebhook,
  priorIntentResult,
  recordIntent,
  requestDigest,
  webhookNotFound,
} from '../integrations/integrations-webhooks.helper';

/**
 * Feature 76 FR-006 / FR-013 delivery history and operator replay. History is
 * tenant- and school-scoped, keyset-paged at <= 100 and redacted (no payload,
 * secret or URL). Replay re-enqueues FAILED deliveries under their ORIGINAL
 * event and delivery identity after re-checking subscription and destination;
 * it never mints an event id.
 */
@Injectable()
export class ProviderWebhookDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(WEBHOOK_RESOLVER)
    private readonly resolver: WebhookResolver = systemWebhookResolver,
  ) {}

  async history(
    tenantId: string,
    subscriptionId: string,
    q: WebhookDeliveryHistoryQueryDto,
  ) {
    await this.subscription(tenantId, q.organization_id, subscriptionId);
    const limit = Math.min(q.limit ?? 25, 100);
    const rows = await this.prisma.webhook_deliveries.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: q.organization_id,
        subscription_id: subscriptionId,
        ...(q.cursor ? { id: { gt: q.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: {
        id: true,
        outbox_id: true,
        attempt: true,
        status: true,
        last_status_class: true,
        indeterminate: true,
        latency_ms: true,
        next_attempt_at: true,
        signing_key_id: true,
        webhook_outbox: { select: { event_type: true } },
      },
    });
    const page = rows.slice(0, limit);
    const data: WebhookDeliveryHistoryRowDto[] = page.map((r) => ({
      delivery_id: r.id,
      event_id: r.outbox_id,
      event_type: r.webhook_outbox.event_type,
      attempt: r.attempt,
      status: r.status,
      status_class: r.last_status_class,
      indeterminate: r.indeterminate,
      latency_ms: r.latency_ms,
      next_attempt_at: r.next_attempt_at
        ? r.next_attempt_at.toISOString()
        : null,
      signing_key_id: r.signing_key_id,
    }));
    return {
      data,
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async replay(
    tenantId: string,
    actorId: string,
    subscriptionId: string,
    dto: WebhookReplayDeliveriesDto,
  ) {
    const sub = await this.subscription(
      tenantId,
      dto.organization_id,
      subscriptionId,
    );
    if (sub.status !== 'ACTIVE') {
      throw new DomainException(
        ErrorCode.WEBHOOK_DISABLED,
        'This webhook is not active',
      );
    }
    const decision = await resolveAndVet(
      sub.url,
      this.resolver,
      sub.verified_at !== null,
      Date.now() + WEBHOOK_ATTEMPT_TIMEOUT_MS,
    );
    if (!decision.allow) {
      throw new DomainException(
        ErrorCode.WEBHOOK_DESTINATION_NOT_PUBLIC,
        'We could not reach this address. Check that it is a public HTTPS endpoint.',
      );
    }
    const digest = requestDigest('webhook.replay', {
      subscriptionId,
      ...dto,
      delivery_ids: [...dto.delivery_ids].sort(),
    });
    const scope = { tenant_id: tenantId, organization_id: dto.organization_id };
    return this.prisma.$transaction(async (tx) => {
      const prior = await priorIntentResult(
        tx,
        tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return prior as { replayed: number };
      const res = await tx.webhook_deliveries.updateMany({
        where: {
          id: { in: dto.delivery_ids },
          subscription_id: subscriptionId,
          ...scope,
          status: 'FAILED',
        },
        data: {
          status: 'PENDING',
          attempt: 0,
          replay_count: { increment: 1 },
          next_attempt_at: new Date(),
          updated_at: new Date(),
        },
      });
      const result = { replayed: res.count };
      await recordIntent(tx, {
        tenantId,
        organizationId: dto.organization_id,
        intentId: dto.intent_id,
        operation: 'webhook.replay',
        digest,
        subscriptionId,
        result,
      });
      await auditWebhook(tx, {
        tenantId,
        organizationId: dto.organization_id,
        actorUserId: actorId,
        event: 'webhook.replayed',
        subscriptionId,
        outcome: 'success',
      });
      return result;
    });
  }

  private async subscription(
    tenantId: string,
    organizationId: string,
    id: string,
  ) {
    const sub = await this.prisma.webhook_subscriptions.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
      select: { id: true, status: true, url: true, verified_at: true },
    });
    if (!sub) throw webhookNotFound();
    return sub;
  }
}
