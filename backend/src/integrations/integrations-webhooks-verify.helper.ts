import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import type {
  PinnedPost,
  WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';
import type { WebhookIntentDto } from './dto/webhook-subscription.dto';
import {
  runVerificationCeremony,
  verificationFailed,
} from './integrations-webhooks-ceremony.helper';
import {
  WEBHOOK_CHALLENGE_TTL_MS,
  WEBHOOK_STATUS,
  assertMutable,
  auditWebhook,
  generateChallenge,
  priorIntentResult,
  recordIntent,
  requestDigest,
} from './integrations-webhooks.helper';
import type { IntegrationsWebhooksService } from './integrations-webhooks.service';

export interface WebhookVerifyDeps {
  readonly prisma: PrismaService;
  readonly encryption: EncryptionService;
  readonly subscriptions: IntegrationsWebhooksService;
  readonly resolver: WebhookResolver;
  readonly post: PinnedPost;
}

/**
 * Feature 76 verification ceremony (FR-002, US-76.1). The body of
 * IntegrationsWebhooksKeysService.verify, moved unchanged apart from the
 * receiver: tenant + school scope, challenge, ceremony, then the single
 * compare-and-set consumption, audit and activation in one transaction.
 */
export async function verifyWebhookDestination(
  deps: WebhookVerifyDeps,
  tenantId: string,
  actorId: string,
  id: string,
  dto: WebhookIntentDto,
) {
  const sub = await deps.subscriptions.find(tenantId, dto.organization_id, id);
  assertMutable(sub.status);
  const digest = requestDigest('webhook.verify', { id, ...dto });
  const prior = await priorIntentResult(
    deps.prisma,
    tenantId,
    dto.intent_id,
    digest,
  );
  if (prior) return prior;
  const scope = { tenant_id: tenantId, organization_id: sub.organization_id };
  const key = await deps.prisma.webhook_signing_keys.findFirst({
    where: { subscription_id: sub.id, ...scope, state: 'CURRENT' },
  });
  if (!key) throw verificationFailed();
  const now = new Date();
  const challenge = generateChallenge();
  const row = await deps.prisma.webhook_verification_challenges.create({
    data: {
      ...scope,
      subscription_id: sub.id,
      challenge_digest: challenge.digest,
      expires_at: new Date(now.getTime() + WEBHOOK_CHALLENGE_TTL_MS),
    },
  });
  const outcome = await runVerificationCeremony({
    url: sub.url,
    subscriptionId: sub.id,
    challengeToken: challenge.token,
    secret: deps.encryption.decrypt(key.secret_encrypted),
    resolver: deps.resolver,
    post: deps.post,
    now,
  });
  const res = await deps.prisma.$transaction(async (tx) => {
    const consumed = await tx.webhook_verification_challenges.updateMany({
      where: {
        id: row.id,
        ...scope,
        consumed_at: null,
        expires_at: { gt: new Date() },
      },
      data: { consumed_at: new Date() },
    });
    const verified = outcome.verified && consumed.count === 1;
    await auditWebhook(tx, {
      tenantId,
      organizationId: sub.organization_id,
      actorUserId: actorId,
      event: verified ? 'webhook.verified' : 'webhook.verification.failed',
      subscriptionId: sub.id,
      outcome: verified ? 'success' : 'failure',
      reasonClass: outcome.reasonClass,
    });
    if (!verified) return { verified: false as const };
    const verifiedAt = new Date();
    await tx.webhook_subscriptions.updateMany({
      where: { id: sub.id, ...scope, status: { not: WEBHOOK_STATUS.REVOKED } },
      data: {
        verified_at: verifiedAt,
        status: WEBHOOK_STATUS.ACTIVE,
        version: { increment: 1 },
        updated_at: verifiedAt,
      },
    });
    const result = {
      verified: true as const,
      verified_at: verifiedAt.toISOString(),
    };
    await recordIntent(tx, {
      tenantId,
      organizationId: sub.organization_id,
      intentId: dto.intent_id,
      operation: 'webhook.verify',
      digest,
      subscriptionId: sub.id,
      result,
    });
    return result;
  });
  // The failure audit committed above; the caller sees the generic 422.
  if (!res.verified) throw verificationFailed();
  return res;
}
