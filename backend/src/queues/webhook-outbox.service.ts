import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildEventBody,
  minimizePayload,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import { isWebhookFeatureAdmitted } from '../integrations/webhook-admission.guard';
import { sha256Hex } from '../integrations/integrations-webhooks.helper';
import { currentRetentionPolicy } from './webhook-retention.helper';

/** Design ceiling per tenant (NFR: 50 subscriptions); fan-out is bounded. */
const MAX_FANOUT = 100;

type OutboxTx = Pick<
  Prisma.TransactionClient,
  | 'webhook_event_types'
  | 'webhook_outbox'
  | 'webhook_deliveries'
  | 'webhook_subscriptions'
  | 'webhook_retention_policies'
>;

/**
 * Feature 76 FR-005 / FR-006 enqueue. Called INSIDE the originating business
 * transaction so the outbox row is durable before the business action is
 * acknowledged. The event id is minted here, once; every later attempt,
 * reclaim, rotation and replay reuses it. Unadmitted: refuses (FR-001).
 */
@Injectable()
export class WebhookOutboxService {
  async enqueue(
    tx: OutboxTx,
    input: {
      tenantId: string;
      organizationId: string;
      eventType: string;
      data: Record<string, unknown>;
      now?: Date;
    },
  ): Promise<{ eventId: string; deliveries: number }> {
    if (!isWebhookFeatureAdmitted()) {
      throw new DomainException(
        ErrorCode.WEBHOOK_NOT_ADMITTED,
        'Webhooks are not admitted',
      );
    }
    const now = input.now ?? new Date();
    const type = await tx.webhook_event_types.findFirst({
      where: {
        event_type: input.eventType,
        approved_at: { not: null },
        withdrawn_at: null,
      },
    });
    if (!type || type.max_payload_bytes === null) {
      throw new DomainException(
        ErrorCode.WEBHOOK_EVENT_TYPE_NOT_APPROVED,
        'Event type is not approved',
      );
    }
    const payload = minimizePayload(input.data, type.allowed_fields);
    const eventId = randomUUID();
    const body = buildEventBody({
      eventId,
      eventType: type.event_type,
      schemaVersion: type.schema_version,
      occurredAt: now.toISOString(),
      data: payload,
    });
    if (Buffer.byteLength(body) > type.max_payload_bytes) {
      // Rejected with a typed error, never truncated (Edge Cases).
      throw new DomainException(
        ErrorCode.WEBHOOK_PAYLOAD_TOO_LARGE,
        'Event payload exceeds the size cap',
      );
    }
    const policy = await currentRetentionPolicy(tx);
    await tx.webhook_outbox.create({
      data: {
        id: eventId,
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        event_type: type.event_type,
        schema_version: type.schema_version,
        payload: payload as Prisma.InputJsonValue,
        payload_digest: sha256Hex(body),
        occurred_at: now,
        expires_at: policy
          ? new Date(now.getTime() + policy.outbox_retention_days * 86_400_000)
          : null,
      },
    });
    const subs = await tx.webhook_subscriptions.findMany({
      where: {
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        status: 'ACTIVE',
        events: { has: type.event_type },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: MAX_FANOUT,
    });
    if (subs.length === 0) return { eventId, deliveries: 0 };
    const created = await tx.webhook_deliveries.createMany({
      data: subs.map((s) => ({
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        outbox_id: eventId,
        subscription_id: s.id,
        status: 'PENDING',
        next_attempt_at: now,
      })),
      skipDuplicates: true, // unique (outbox_id, subscription_id): one logical delivery
    });
    return { eventId, deliveries: created.count };
  }
}
