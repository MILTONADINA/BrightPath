import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/encryption.service';
import {
  attemptPrecondition,
  buildEventBody,
  buildSignedHeaders,
  classifyAttempt,
  nextAttemptAt,
  statusClass,
  type WebhookAttemptResult,
} from '../../common/graph-provider-webhook-delivery-policy-helper';
import { isWebhookFeatureAdmitted } from '../../integrations/webhook-admission.guard';
import {
  WEBHOOK_ATTEMPT_TIMEOUT_MS,
  WEBHOOK_PINNED_POST,
  WEBHOOK_RESOLVER,
  pinnedHttpsPost,
  resolveAndVet,
  systemWebhookResolver,
  type PinnedPost,
  type WebhookResolver,
} from '../provider-webhook-delivery.helper';

/** Lease length; an attempt is bounded by the 5 s destination timeout. */
export const WEBHOOK_LEASE_MS = 60_000;

type ClaimedDelivery = {
  id: string;
  tenant_id: string;
  organization_id: string;
  outbox_id: string;
  subscription_id: string;
  attempt: number;
};

/**
 * Feature 76 FR-004 / FR-006 / FR-007 lease worker over `webhook_deliveries`.
 *
 * Claim is a conditional update (PENDING and due, or IN_FLIGHT with an expired
 * lease), so two workers never hold one delivery and an expired lease is
 * reclaimed without creating a second event or delivery identity. Before each
 * attempt the subscription, admission and destination are re-checked; the
 * connection goes only to the address vetted for THIS attempt; the body is
 * signed with the key current at attempt time (plus the previous key inside
 * its overlap window). A timeout is INDETERMINATE and retries with the same
 * identity. Results are written only while this worker still owns the lease.
 */
@Injectable()
export class WebhookProcessor {
  private readonly logger = new Logger(WebhookProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    @Optional()
    @Inject(WEBHOOK_RESOLVER)
    private readonly resolver: WebhookResolver = systemWebhookResolver,
    @Optional()
    @Inject(WEBHOOK_PINNED_POST)
    private readonly post: PinnedPost = pinnedHttpsPost,
  ) {}

  /** Claim up to `batch` due or lease-expired deliveries and attempt each. */
  async drain(
    workerId: string = randomUUID(),
    batch = 10,
    now: Date = new Date(),
  ): Promise<number> {
    if (!isWebhookFeatureAdmitted()) return 0; // kill switch: FR-001
    const candidates = await this.prisma.webhook_deliveries.findMany({
      where: {
        OR: [
          { status: 'PENDING', next_attempt_at: { lte: now } },
          { status: 'IN_FLIGHT', lease_expires_at: { lte: now } },
        ],
      },
      select: { id: true, tenant_id: true, status: true },
      orderBy: { next_attempt_at: 'asc' },
      take: batch,
    });
    let attempted = 0;
    for (const c of candidates) {
      const claimed = await this.claim(c, workerId, now);
      if (!claimed) continue;
      if (c.status === 'IN_FLIGHT')
        this.logger.warn('webhook_lease_reclaimed_total +1');
      await this.attempt(claimed, workerId);
      attempted += 1;
    }
    return attempted;
  }

  /** Conditional claim; returns the row only when this worker won it. */
  async claim(
    c: { id: string; tenant_id: string; status: string },
    workerId: string,
    now: Date,
  ): Promise<ClaimedDelivery | null> {
    const due =
      c.status === 'PENDING'
        ? { status: 'PENDING', next_attempt_at: { lte: now } }
        : { status: 'IN_FLIGHT', lease_expires_at: { lte: now } };
    const res = await this.prisma.webhook_deliveries.updateMany({
      where: { id: c.id, tenant_id: c.tenant_id, ...due },
      data: {
        status: 'IN_FLIGHT',
        lease_owner: workerId,
        lease_expires_at: new Date(now.getTime() + WEBHOOK_LEASE_MS),
        attempt: { increment: 1 },
      },
    });
    if (res.count !== 1) return null;
    return this.prisma.webhook_deliveries.findFirst({
      where: { id: c.id, tenant_id: c.tenant_id, lease_owner: workerId },
      select: {
        id: true,
        tenant_id: true,
        organization_id: true,
        outbox_id: true,
        subscription_id: true,
        attempt: true,
      },
    });
  }

  async attempt(d: ClaimedDelivery, workerId: string): Promise<void> {
    const scope = {
      tenant_id: d.tenant_id,
      organization_id: d.organization_id,
    };
    const sub = await this.prisma.webhook_subscriptions.findFirst({
      where: { id: d.subscription_id, ...scope },
      select: { status: true, url: true, verified_at: true },
    });
    const pre = attemptPrecondition({
      subscriptionStatus: sub?.status ?? 'REVOKED',
      featureAdmitted: isWebhookFeatureAdmitted(),
    });
    if (!pre.proceed || !sub) {
      // Revoked or disabled between enqueue and attempt: skipped and recorded.
      await this.finish(d, workerId, {
        status: 'CANCELLED',
        last_status_class: `denied:${pre.proceed ? 'revoked' : pre.reason}`,
      });
      return;
    }
    const deadlineAt = Date.now() + WEBHOOK_ATTEMPT_TIMEOUT_MS;
    const decision = await resolveAndVet(
      sub.url,
      this.resolver,
      sub.verified_at !== null,
      deadlineAt,
    );
    if (!decision.allow) {
      this.logger.warn(
        `webhook_delivery_denied_total reason=${decision.reason}`,
      );
      await this.record(
        d,
        workerId,
        { kind: 'denied', reason: decision.reason },
        null,
        0,
      );
      return;
    }
    const event = await this.prisma.webhook_outbox.findFirst({
      where: { id: d.outbox_id, ...scope },
      select: {
        id: true,
        event_type: true,
        schema_version: true,
        occurred_at: true,
        payload: true,
      },
    });
    const now = new Date();
    const keys = await this.prisma.webhook_signing_keys.findMany({
      where: {
        subscription_id: d.subscription_id,
        ...scope,
        OR: [
          { state: 'CURRENT' },
          { state: 'PREVIOUS', valid_until: { gt: now } },
        ],
      },
      orderBy: { created_at: 'desc' },
      select: { id: true, state: true, secret_encrypted: true },
      take: 2,
    });
    const current = keys.find((k) => k.state === 'CURRENT');
    if (!event || !current) {
      await this.finish(d, workerId, {
        status: 'FAILED',
        last_status_class: 'denied:disabled',
      });
      return;
    }
    const body = buildEventBody({
      eventId: event.id,
      eventType: event.event_type,
      schemaVersion: event.schema_version,
      occurredAt: event.occurred_at.toISOString(),
      data: (event.payload ?? {}) as Record<string, unknown>,
    });
    const ordered = [current, ...keys.filter((k) => k.state === 'PREVIOUS')];
    const headers = buildSignedHeaders(
      event.id,
      Math.floor(now.getTime() / 1000),
      body,
      ordered.map((k) => this.encryption.decrypt(k.secret_encrypted)),
    );
    const started = Date.now();
    const result = await this.post({
      url: new URL(sub.url),
      vettedAddress: decision.vettedAddress,
      family: decision.family,
      headers,
      body,
      timeoutMs: WEBHOOK_ATTEMPT_TIMEOUT_MS,
      deadlineAt,
    });
    await this.record(
      d,
      workerId,
      result,
      current.id,
      Date.now() - started,
      decision.family === 6 ? 'public_v6' : 'public_v4',
    );
  }

  private async record(
    d: ClaimedDelivery,
    workerId: string,
    result: WebhookAttemptResult,
    keyId: string | null,
    latencyMs: number,
    addrClass: string | null = null,
  ): Promise<void> {
    const cls = classifyAttempt(result);
    const next =
      cls === 'RETRY' || cls === 'INDETERMINATE'
        ? nextAttemptAt(d.attempt, new Date())
        : null;
    const status =
      cls === 'DELIVERED' ? 'DELIVERED' : next ? 'PENDING' : 'FAILED';
    if (cls === 'INDETERMINATE')
      this.logger.warn('webhook_indeterminate_total +1');
    await this.finish(d, workerId, {
      status,
      last_status_class: statusClass(result),
      indeterminate: cls === 'INDETERMINATE',
      next_attempt_at: next,
      signing_key_id: keyId,
      latency_ms: latencyMs,
      resolved_addr_class: addrClass,
      last_attempt_at: new Date(),
    });
  }

  /** Write the outcome only while this worker still holds the lease. */
  private async finish(
    d: ClaimedDelivery,
    workerId: string,
    data: Prisma.webhook_deliveriesUncheckedUpdateManyInput,
  ): Promise<void> {
    await this.prisma.webhook_deliveries.updateMany({
      where: {
        id: d.id,
        tenant_id: d.tenant_id,
        organization_id: d.organization_id,
        lease_owner: workerId,
      },
      data: {
        ...data,
        lease_owner: null,
        lease_expires_at: null,
        updated_at: new Date(),
      },
    });
  }
}
