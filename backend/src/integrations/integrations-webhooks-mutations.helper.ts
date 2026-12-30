import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  WebhookIntentDto,
  WebhookSubscriptionViewDto,
  WebhookUpdateSubscriptionDto,
} from './dto/webhook-subscription.dto';
import {
  WEBHOOK_STATUS,
  auditWebhook,
  priorIntentResult,
  recordIntent,
  requestDigest,
  toSubscriptionView,
} from './integrations-webhooks.helper';

type Sub = {
  id: string;
  tenant_id: string;
  organization_id: string;
  url: string;
  events: string[];
  status: string;
  version: number;
  verified_at: Date | null;
};

/** Delivery states a revocation stops before the next attempt (FR-008). */
export const WEBHOOK_STOPPABLE_DELIVERY_STATES = ['PENDING', 'IN_FLIGHT'];

function changedElsewhere(): DomainException {
  return new DomainException(
    ErrorCode.WEBHOOK_VERSION_CONFLICT,
    'Changed elsewhere; reload and try again',
  );
}

function nextStatus(sub: Sub, enabled: boolean | undefined): string {
  if (enabled === undefined) return sub.status;
  if (!enabled) return WEBHOOK_STATUS.DISABLED;
  if (!sub.verified_at) {
    throw new DomainException(
      ErrorCode.WEBHOOK_VERIFICATION_FAILED,
      'Verify this webhook before enabling it',
    );
  }
  return WEBHOOK_STATUS.ACTIVE;
}

/** PATCH under compare-and-set on `version`, idempotent by intent. */
export async function updateSubscription(
  prisma: PrismaService,
  input: {
    tenantId: string;
    actorId: string;
    sub: Sub;
    dto: WebhookUpdateSubscriptionDto;
  },
): Promise<WebhookSubscriptionViewDto> {
  const { tenantId, actorId, sub, dto } = input;
  const digest = requestDigest('webhook.update', { id: sub.id, ...dto });
  return prisma.$transaction(async (tx) => {
    const prior = await priorIntentResult(tx, tenantId, dto.intent_id, digest);
    if (prior) return prior as unknown as WebhookSubscriptionViewDto;
    const status = nextStatus(sub, dto.enabled);
    const res = await tx.webhook_subscriptions.updateMany({
      where: {
        id: sub.id,
        tenant_id: tenantId,
        organization_id: sub.organization_id,
        version: dto.version,
        status: { not: WEBHOOK_STATUS.REVOKED },
      },
      data: {
        status,
        ...(dto.events ? { events: dto.events } : {}),
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (res.count !== 1) throw changedElsewhere();
    const view = toSubscriptionView(
      {
        ...sub,
        status,
        events: dto.events ?? sub.events,
        version: dto.version + 1,
      },
      null,
    );
    await recordIntent(tx, {
      tenantId,
      organizationId: sub.organization_id,
      intentId: dto.intent_id,
      operation: 'webhook.update',
      digest,
      subscriptionId: sub.id,
      result: view as unknown as Prisma.InputJsonValue,
    });
    await auditWebhook(tx, {
      tenantId,
      organizationId: sub.organization_id,
      actorUserId: actorId,
      event: 'webhook.updated',
      subscriptionId: sub.id,
      outcome: 'success',
    });
    return view;
  });
}

/**
 * Revoke: status REVOKED, every key REVOKED, and every PENDING or IN_FLIGHT
 * delivery CANCELLED with its lease cleared, in one transaction, so no
 * further attempt starts (the worker also re-checks before each attempt).
 */
export async function revokeSubscription(
  prisma: PrismaService,
  input: { tenantId: string; actorId: string; sub: Sub; dto: WebhookIntentDto },
): Promise<{ id: string; status: string; cancelled_deliveries: number }> {
  const { tenantId, actorId, sub, dto } = input;
  const digest = requestDigest('webhook.revoke', { id: sub.id, ...dto });
  const scope = { tenant_id: tenantId, organization_id: sub.organization_id };
  return prisma.$transaction(async (tx) => {
    const prior = await priorIntentResult(tx, tenantId, dto.intent_id, digest);
    if (prior)
      return prior as unknown as {
        id: string;
        status: string;
        cancelled_deliveries: number;
      };
    await tx.webhook_subscriptions.updateMany({
      where: { id: sub.id, ...scope },
      data: {
        status: WEBHOOK_STATUS.REVOKED,
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    await tx.webhook_signing_keys.updateMany({
      where: { subscription_id: sub.id, ...scope, state: { not: 'REVOKED' } },
      data: { state: 'REVOKED', valid_until: new Date() },
    });
    const cancelled = await tx.webhook_deliveries.updateMany({
      where: {
        subscription_id: sub.id,
        ...scope,
        status: { in: WEBHOOK_STOPPABLE_DELIVERY_STATES },
      },
      data: {
        status: 'CANCELLED',
        last_status_class: 'denied:revoked',
        lease_owner: null,
        lease_expires_at: null,
        updated_at: new Date(),
      },
    });
    const result = {
      id: sub.id,
      status: WEBHOOK_STATUS.REVOKED,
      cancelled_deliveries: cancelled.count,
    };
    await recordIntent(tx, {
      tenantId,
      organizationId: sub.organization_id,
      intentId: dto.intent_id,
      operation: 'webhook.revoke',
      digest,
      subscriptionId: sub.id,
      result,
    });
    await auditWebhook(tx, {
      tenantId,
      organizationId: sub.organization_id,
      actorUserId: actorId,
      event: 'webhook.revoked',
      subscriptionId: sub.id,
      outcome: 'success',
    });
    return result;
  });
}
