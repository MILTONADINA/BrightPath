import { ConflictException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TENANT_WEBHOOK_SECRET_PREFIX,
  canonicalJson,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import { redactedDestination } from '../queues/provider-webhook-delivery.helper';
import type { WebhookSubscriptionViewDto } from './dto/webhook-subscription.dto';

/**
 * Feature 76 pure-ish helpers for the subscription service: secret custody
 * (FR-003), the redacted view (FR-013), the durable intent rule and the
 * in-transaction audit. Nothing here returns or logs a secret except the
 * one-time reveal built by the service from a freshly generated value.
 */

/**
 * Provisional rotation overlap during which the previous key still signs
 * (FR-007). The published value is an open engineering decision (O-76-2
 * evidence); this constant is the planning value until that evidence exists.
 */
export const WEBHOOK_KEY_OVERLAP_MS = 24 * 60 * 60 * 1000;

/** Provisional single-use challenge lifetime for the verification ceremony. */
export const WEBHOOK_CHALLENGE_TTL_MS = 10 * 60 * 1000;

export const WEBHOOK_STATUS = {
  PENDING: 'PENDING_VERIFICATION',
  ACTIVE: 'ACTIVE',
  DISABLED: 'DISABLED',
  REVOKED: 'REVOKED',
} as const;

/** CSPRNG secret in the tenant namespace (never in a provider namespace). */
export function generateWebhookSecret(): string {
  return `${TENANT_WEBHOOK_SECRET_PREFIX}${randomBytes(32).toString('base64')}`;
}

/** Single-use verification challenge; only its digest is stored. */
export function generateChallenge(): { token: string; digest: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, digest: sha256Hex(token) };
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Semantic digest of a mutation request, bound to its operation. */
export function requestDigest(
  operation: string,
  body: Record<string, unknown>,
): string {
  return sha256Hex(canonicalJson({ operation, body }));
}

type SubscriptionRow = {
  id: string;
  url: string;
  events: string[];
  status: string;
  version: number;
  verified_at: Date | null;
};

export function toSubscriptionView(
  row: SubscriptionRow,
  keyCreatedAt: Date | null,
): WebhookSubscriptionViewDto {
  return {
    id: row.id,
    destination_host: redactedDestination(row.url),
    events: row.events,
    status: row.status,
    version: row.version,
    verified_at: row.verified_at ? row.verified_at.toISOString() : null,
    key_created_at: keyCreatedAt ? keyCreatedAt.toISOString() : null,
  };
}

/** A reused intent with a different request is refused, never re-applied. */
export function intentReuseConflict(): ConflictException {
  return new ConflictException({
    statusCode: 409,
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent was already used for a different request',
  });
}

export function webhookNotFound(): DomainException {
  return new DomainException(ErrorCode.WEBHOOK_NOT_FOUND, 'Webhook not found');
}

/**
 * Durable intent for verify/rotate/patch/revoke. Returns the stored result of
 * an identical earlier request (replay) or null when the intent is new; a
 * reused intent with a different digest is a conflict.
 */
export async function priorIntentResult(
  tx: Pick<Prisma.TransactionClient, 'webhook_mutation_intents'>,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<Prisma.JsonValue | null> {
  const prior = await tx.webhook_mutation_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: { request_digest: true, result: true },
  });
  if (!prior) return null;
  if (prior.request_digest !== digest) throw intentReuseConflict();
  return prior.result;
}

export async function recordIntent(
  tx: Pick<Prisma.TransactionClient, 'webhook_mutation_intents'>,
  entry: {
    tenantId: string;
    organizationId: string;
    intentId: string;
    operation: string;
    digest: string;
    subscriptionId: string;
    result: Prisma.InputJsonValue;
  },
): Promise<void> {
  await tx.webhook_mutation_intents.create({
    data: {
      tenant_id: entry.tenantId,
      organization_id: entry.organizationId,
      intent_id: entry.intentId,
      operation: entry.operation,
      request_digest: entry.digest,
      subscription_id: entry.subscriptionId,
      result: entry.result,
    },
  });
}

/** Feature-76 audit event names (Security, Privacy & Offline). */
export type WebhookAuditEvent =
  | 'webhook.created'
  | 'webhook.verified'
  | 'webhook.verification.failed'
  | 'webhook.updated'
  | 'webhook.secret.rotated'
  | 'webhook.revoked'
  | 'webhook.delivery.denied'
  | 'webhook.delivery.indeterminate'
  | 'webhook.replayed';

/**
 * Audit row in the caller's transaction. Only opaque ids, the event name and
 * an outcome are recorded: never a URL, secret, challenge or payload.
 */
export async function auditWebhook(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  entry: {
    tenantId: string;
    organizationId: string;
    actorUserId: string | null;
    event: WebhookAuditEvent;
    subscriptionId: string;
    outcome: 'success' | 'failure';
    reasonClass?: string;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.tenantId,
      user_id: entry.actorUserId,
      action: entry.event === 'webhook.created' ? 'CREATE' : 'UPDATE',
      resource_type: 'WebhookSubscription',
      resource_id: entry.subscriptionId,
      school_id: entry.organizationId,
      changes: {
        event: entry.event,
        outcome: entry.outcome,
        ...(entry.reasonClass ? { reason_class: entry.reasonClass } : {}),
      },
      status: entry.outcome,
    },
  });
}

export function assertMutable(status: string): void {
  if (status === WEBHOOK_STATUS.REVOKED) {
    throw new DomainException(
      ErrorCode.WEBHOOK_DISABLED,
      'This webhook is revoked',
    );
  }
}
