import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  WEBHOOK_RESOLVER,
  systemWebhookResolver,
  type WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';
import type {
  WebhookCreateSubscriptionDto,
  WebhookIntentDto,
  WebhookListQueryDto,
  WebhookSecretRevealDto,
  WebhookUpdateSubscriptionDto,
} from './dto/webhook-subscription.dto';
import {
  assertApprovedEventTypes,
  assertPublicDestination,
  withdrawnEvents,
} from './integrations-webhooks-ceremony.helper';
import {
  WEBHOOK_STATUS,
  assertMutable,
  auditWebhook,
  generateWebhookSecret,
  intentReuseConflict,
  requestDigest,
  toSubscriptionView,
  webhookNotFound,
} from './integrations-webhooks.helper';
import {
  updateSubscription,
  revokeSubscription,
} from './integrations-webhooks-mutations.helper';
import { assertWebhookSchool } from './integrations-webhooks-school.helper';

/**
 * Feature 76 tenant webhook subscriptions (FR-002, FR-003, FR-008, FR-013).
 * Every query predicates tenant_id AND organization_id (the backend bypasses
 * RLS); another tenant's or school's webhook answers 404. Unreachable while
 * WebhookAdmissionGuard denies (FR-001).
 */
@Injectable()
export class IntegrationsWebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    @Optional()
    @Inject(WEBHOOK_RESOLVER)
    private readonly resolver: WebhookResolver = systemWebhookResolver,
  ) {}

  /** Create in PENDING_VERIFICATION; the secret is returned exactly once. */
  async create(
    tenantId: string,
    actorId: string,
    dto: WebhookCreateSubscriptionDto,
  ): Promise<WebhookSecretRevealDto> {
    await assertWebhookSchool(this.prisma, tenantId, dto.organization_id);
    const digest = requestDigest('webhook.create', { ...dto });
    const prior = await this.prisma.webhook_subscriptions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
      include: {
        webhook_signing_keys: { where: { state: 'CURRENT' }, take: 1 },
      },
    });
    if (prior) {
      if (
        prior.request_digest !== digest ||
        prior.organization_id !== dto.organization_id
      ) {
        throw intentReuseConflict();
      }
      const key = prior.webhook_signing_keys[0] ?? null;
      return {
        subscription: toSubscriptionView(prior, key?.created_at ?? null),
        secret: null,
        key_id: key?.id ?? prior.current_key_id ?? '',
      };
    }
    await assertApprovedEventTypes(this.prisma, dto.events);
    await assertPublicDestination(dto.url, this.resolver);
    const secret = generateWebhookSecret();
    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.webhook_subscriptions.create({
        data: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          url: dto.url,
          events: dto.events,
          status: WEBHOOK_STATUS.PENDING,
          intent_id: dto.intent_id,
          request_digest: digest,
          created_by: actorId,
        },
      });
      const key = await tx.webhook_signing_keys.create({
        data: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          subscription_id: sub.id,
          secret_encrypted: this.encryption.encrypt(secret),
          state: 'CURRENT',
        },
      });
      const updated = await tx.webhook_subscriptions.update({
        where: { id: sub.id },
        data: { current_key_id: key.id },
      });
      await auditWebhook(tx, {
        tenantId,
        organizationId: dto.organization_id,
        actorUserId: actorId,
        event: 'webhook.created',
        subscriptionId: sub.id,
        outcome: 'success',
      });
      return {
        subscription: toSubscriptionView(updated, key.created_at),
        secret,
        key_id: key.id,
      };
    });
  }

  /** Keyset page (<= 100) of a school's webhooks, redacted (FR-013). */
  async list(tenantId: string, query: WebhookListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.webhook_subscriptions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: query.organization_id,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: {
        id: true,
        url: true,
        events: true,
        status: true,
        version: true,
        verified_at: true,
        webhook_signing_keys: {
          where: { state: 'CURRENT' },
          select: { created_at: true },
          take: 1,
        },
      },
    });
    const page = rows.slice(0, limit);
    const stopped = await withdrawnEvents(this.prisma, page);
    return {
      data: page.map((r) => ({
        ...toSubscriptionView(r, r.webhook_signing_keys[0]?.created_at ?? null),
        withdrawn_events: r.events.filter((event) => stopped.has(event)),
      })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  /** Enable, disable or change events under compare-and-set (FR-002). */
  async update(
    tenantId: string,
    actorId: string,
    id: string,
    dto: WebhookUpdateSubscriptionDto,
  ) {
    const sub = await this.find(tenantId, dto.organization_id, id);
    assertMutable(sub.status);
    if (dto.events) await assertApprovedEventTypes(this.prisma, dto.events);
    return updateSubscription(this.prisma, { tenantId, actorId, sub, dto });
  }

  /** Revoke: keys revoked and pending deliveries cancelled in one tx (FR-008). */
  async revoke(
    tenantId: string,
    actorId: string,
    id: string,
    dto: WebhookIntentDto,
  ) {
    const sub = await this.find(tenantId, dto.organization_id, id);
    return revokeSubscription(this.prisma, { tenantId, actorId, sub, dto });
  }

  async find(tenantId: string, organizationId: string, id: string) {
    const sub = await this.prisma.webhook_subscriptions.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!sub) throw webhookNotFound();
    return sub;
  }
}
