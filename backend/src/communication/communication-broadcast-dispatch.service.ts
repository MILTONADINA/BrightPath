import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import {
  audienceKey,
  batchRecipients,
  BROADCAST_EXCLUDED_STATUSES,
  collectPagedIds,
} from './communication-broadcast-dispatch.util';

interface BroadcastInput {
  tenant_id: string;
  sender_id: string;
  message: string;
  recipient_type: string;
  filter_ids?: string[];
}

/**
 * Resolves a broadcast's audience to tenant-member user ids, enqueues an
 * in-app notification to each (tenant-validated by NotificationService), and
 * records a tenant-scoped broadcast_logs row. Replaces the former placeholder
 * stub with real, tenant-safe delivery. SMS/email fan-out is gated on provider
 * config and handled downstream; in-app delivery always runs.
 *
 * Delivery is QUEUED here, not confirmed: createBulkNotifications returns void
 * and swallows per-recipient failures (Promise.allSettled internally), so this
 * service has no truthful per-recipient success count. We therefore record the
 * resolved audience as recipient_count but leave sent_count at 0 — the actual
 * sent/delivered counters are reconciled downstream by the delivery tracker —
 * and report status 'queued' rather than claiming a confirmed send (R7-18).
 */
@Injectable()
export class CommunicationBroadcastDispatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  async dispatch(data: BroadcastInput) {
    const tenantId = data.tenant_id;
    if (!tenantId) return { id: null, status: 'failed', recipientCount: 0 };

    // Idempotency: a double-click would otherwise re-fan-out to the whole tenant
    // audience and write a 2nd log row. Dedup BEFORE resolving the
    // audience on a recent (60s) natural match — same tenant, type, content,
    // initiator AND audience — and return the existing log without a 2nd
    // createBulkNotifications. The audience fingerprint (persisted on `subject`)
    // MUST be part of the key: all_parents and all_staff both arrive as type
    // 'role' distinguished only by filter_ids, so keying without it would
    // suppress a staff broadcast sent right after an identical-text parent one.
    const audience = audienceKey(data.recipient_type || 'all', data.filter_ids ?? []);
    const existing = await this.prisma.broadcast_logs.findFirst({
      where: {
        tenant_id: tenantId,
        broadcast_type: data.recipient_type || 'all',
        subject: audience,
        content: data.message,
        initiated_by: data.sender_id || null,
        created_at: { gte: new Date(Date.now() - 60_000) },
      },
      select: { id: true, recipient_count: true },
    });
    if (existing) {
      return {
        id: existing.id,
        status: 'queued',
        recipientCount: existing.recipient_count ?? 0,
      };
    }

    const recipientIds = await this.resolveRecipients(
      tenantId,
      data.recipient_type,
      data.filter_ids ?? [],
    );

    // R70: persist the idempotency log BEFORE the fan-out. The dedup guard above
    // keys ONLY on a recent broadcast_logs row, so if the fan-out (tens of
    // thousands of rows) partially committed and THEN the log write failed, a
    // client retry within 60s would find no log, pass dedup, and re-blast the
    // whole tenant (duplicate delivery). Writing the log first makes it the
    // idempotency record; partial delivery on failure is reconciled by the
    // delivery tracker — duplicate mass-delivery is the worse outcome.
    const log = await this.prisma.broadcast_logs.create({
      data: {
        tenant_id: tenantId,
        broadcast_type: data.recipient_type || 'all',
        subject: audience,
        content: data.message,
        channels: ['push'],
        recipient_count: recipientIds.length,
        // Delivery is fan-out-and-forget here (no per-recipient confirmation),
        // so do NOT claim sent_count = audience size before anything is sent —
        // it stays 0 (queued) and is reconciled by the delivery tracker (R7-18).
        sent_count: 0,
        initiated_by: data.sender_id || null,
        sent_at: null,
      },
    });

    // Deliver in bounded batches: resolveRecipients now yields the FULL audience
    // (possibly tens of thousands), so a single fan-out would be an unbounded
    // synchronous Promise.allSettled that could time out. Chunk the send so peak
    // concurrency stays bounded while every resolved recipient is still delivered.
    for (const batch of batchRecipients(recipientIds)) {
      await this.notifications.createBulkNotifications(
        batch.map((uid) => ({
          tenant_id: tenantId,
          user_id: uid,
          title: 'Announcement',
          message: data.message,
          type: 'info' as const,
          // Carry the category so a recipient who set announcement_notifications
          // = false is honored — without it applyPreferences never consults the
          // toggle and the opt-out is silently bypassed.
          category: 'announcement' as const,
        })),
        tenantId,
      );
    }

    return {
      id: log.id,
      status: 'queued',
      recipientCount: recipientIds.length,
    };
  }

  /**
   * Resolve the audience to a de-duplicated set of tenant-scoped user ids.
   *
   * A broadcast targets the WHOLE tenant, so we cursor-page the full result set
   * (no audience-wide `take` cap) — otherwise every recipient past the cap is
   * silently dropped from both recipient_count AND actual delivery. Each page is
   * itself a bounded findMany, so there is no unbounded scan.
   */
  private async resolveRecipients(
    tenantId: string,
    type: string,
    filterIds: string[],
  ): Promise<string[]> {
    if (type === 'all') {
      return collectPagedIds(
        (cursor, take) =>
          this.prisma.profiles.findMany({
            // Exclude deactivated/suspended/archived accounts — a disabled
            // user must not be notified. `status` defaults to 'active';
            // archived_at scopes out soft-archived rows.
            // R76: KEYSET (id > cursor) — profiles are HARD-deleted, so a
            // Prisma `cursor` pointing at a deleted boundary row returns []
            // and silently truncates the broadcast audience mid-run.
            where: {
              tenant_id: tenantId,
              status: { notIn: BROADCAST_EXCLUDED_STATUSES },
              archived_at: null,
              ...(cursor ? { id: { gt: cursor } } : {}),
            },
            select: { id: true },
            orderBy: { id: 'asc' },
            take,
          }),
        (r) => r.id,
      );
    }
    if (type === 'role' && filterIds.length) {
      const ids = await collectPagedIds(
        (cursor, take) =>
          this.prisma.user_roles.findMany({
            where: {
              tenant_id: tenantId,
              role: { in: filterIds },
              ...(cursor ? { id: { gt: cursor } } : {}),
            },
            select: { id: true, user_id: true },
            orderBy: { id: 'asc' },
            take,
          }),
        (r) => r.user_id,
      );
      // R69: user_roles has no status; exclude suspended/archived recipients so
      // a deactivated parent/student doesn't still receive the broadcast — the
      // sibling type==='all' branch applies the same profiles-status filter.
      const active = await this.prisma.profiles.findMany({
        // prisma-scan-allow-unbounded: bounded by the already-resolved id in-list
        // (the role audience) — the status/archived filter must visit them all.
        where: {
          id: { in: [...new Set(ids)] },
          status: { notIn: BROADCAST_EXCLUDED_STATUSES },
          archived_at: null,
        },
        select: { id: true },
      });
      return active.map((p) => p.id);
    }
    // individual / explicit ids — re-validated against the tenant downstream.
    return [...new Set(filterIds)];
  }
}
