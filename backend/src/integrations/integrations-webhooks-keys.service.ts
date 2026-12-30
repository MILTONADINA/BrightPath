import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  WEBHOOK_PINNED_POST,
  WEBHOOK_RESOLVER,
  pinnedHttpsPost,
  systemWebhookResolver,
  type PinnedPost,
  type WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';
import type {
  WebhookIntentDto,
  WebhookSecretRevealDto,
} from './dto/webhook-subscription.dto';
import {
  WEBHOOK_KEY_OVERLAP_MS,
  assertMutable,
  auditWebhook,
  generateWebhookSecret,
  priorIntentResult,
  recordIntent,
  requestDigest,
  toSubscriptionView,
} from './integrations-webhooks.helper';
import { verifyWebhookDestination } from './integrations-webhooks-verify.helper';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';

/**
 * Feature 76 verification ceremony (FR-002, US-76.1) and secret rotation
 * (FR-003, FR-007). The rotated secret is returned once; the previous key
 * keeps signing only until `valid_until` (overlap window), and rotation never
 * touches an event or delivery identity.
 */
@Injectable()
export class IntegrationsWebhooksKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly subscriptions: IntegrationsWebhooksService,
    @Optional()
    @Inject(WEBHOOK_RESOLVER)
    private readonly resolver: WebhookResolver = systemWebhookResolver,
    @Optional()
    @Inject(WEBHOOK_PINNED_POST)
    private readonly post: PinnedPost = pinnedHttpsPost,
  ) {}

  async verify(
    tenantId: string,
    actorId: string,
    id: string,
    dto: WebhookIntentDto,
  ) {
    return verifyWebhookDestination(
      {
        prisma: this.prisma,
        encryption: this.encryption,
        subscriptions: this.subscriptions,
        resolver: this.resolver,
        post: this.post,
      },
      tenantId,
      actorId,
      id,
      dto,
    );
  }

  /** Rotate: new CURRENT key shown once; the old key becomes PREVIOUS. */
  async rotate(
    tenantId: string,
    actorId: string,
    id: string,
    dto: WebhookIntentDto,
  ): Promise<WebhookSecretRevealDto> {
    const sub = await this.subscriptions.find(
      tenantId,
      dto.organization_id,
      id,
    );
    assertMutable(sub.status);
    const digest = requestDigest('webhook.rotate', { id, ...dto });
    const scope = { tenant_id: tenantId, organization_id: sub.organization_id };
    const secret = generateWebhookSecret();
    return this.prisma.$transaction(async (tx) => {
      const prior = await priorIntentResult(
        tx,
        tenantId,
        dto.intent_id,
        digest,
      );
      if (prior)
        return {
          ...(prior as unknown as WebhookSecretRevealDto),
          secret: null,
        };
      const now = new Date();
      await tx.webhook_signing_keys.updateMany({
        where: { subscription_id: sub.id, ...scope, state: 'PREVIOUS' },
        data: { state: 'REVOKED', valid_until: now },
      });
      await tx.webhook_signing_keys.updateMany({
        where: { subscription_id: sub.id, ...scope, state: 'CURRENT' },
        data: {
          state: 'PREVIOUS',
          rotated_at: now,
          valid_until: new Date(now.getTime() + WEBHOOK_KEY_OVERLAP_MS),
        },
      });
      const key = await tx.webhook_signing_keys.create({
        data: {
          ...scope,
          subscription_id: sub.id,
          secret_encrypted: this.encryption.encrypt(secret),
          state: 'CURRENT',
        },
      });
      await tx.webhook_subscriptions.updateMany({
        where: { id: sub.id, ...scope },
        data: {
          current_key_id: key.id,
          version: { increment: 1 },
          updated_at: now,
        },
      });
      const view = toSubscriptionView(
        { ...sub, version: sub.version + 1 },
        key.created_at,
      );
      const stored = { subscription: view, secret: null, key_id: key.id };
      await recordIntent(tx, {
        tenantId,
        organizationId: sub.organization_id,
        intentId: dto.intent_id,
        operation: 'webhook.rotate',
        digest,
        subscriptionId: sub.id,
        result: stored as unknown as Prisma.InputJsonValue,
      });
      await auditWebhook(tx, {
        tenantId,
        organizationId: sub.organization_id,
        actorUserId: actorId,
        event: 'webhook.secret.rotated',
        subscriptionId: sub.id,
        outcome: 'success',
      });
      return { ...stored, secret };
    });
  }
}
