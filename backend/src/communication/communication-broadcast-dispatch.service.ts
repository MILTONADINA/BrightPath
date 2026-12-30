import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import {
  audienceKey,
  batchRecipients,
} from './communication-broadcast-dispatch.util';
import { resolveBroadcastRecipients } from './communication-broadcast-recipient.helper';
import {
  claimBroadcastLog,
  findRecentBroadcast,
  type BroadcastClaimKey,
} from './communication-broadcast-claim.helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';

interface BroadcastInput {
  tenant_id: string;
  sender_id: string;
  /** Route capabilities used to derive the sender's authorizing role row. */
  capability_roles: readonly string[];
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
    const organizationId = data.capability_roles?.length
      ? await resolveActorCapabilityOrganizationId(
          this.prisma,
          tenantId,
          data.sender_id,
          data.capability_roles,
        )
      : null;
    // An omitted/ambiguous school must never fall back to tenant-wide fan-out.
    if (!organizationId) {
      return { id: null, status: 'failed', recipientCount: 0 };
    }

    // Idempotency: a double-click would otherwise re-fan-out to the whole tenant
    // audience and write a 2nd log row. Dedup BEFORE resolving the
    // audience on a recent (60s) natural match — same tenant, type, content,
    // initiator AND audience — and return the existing log without a 2nd
    // createBulkNotifications. The audience fingerprint (persisted on `subject`)
    // MUST be part of the key: all_parents and all_staff both arrive as type
    // 'role' distinguished only by filter_ids, so keying without it would
    // suppress a staff broadcast sent right after an identical-text parent one.
    const message = sanitizeStoredRichContent(data.message);
    const key: BroadcastClaimKey = {
      tenantId,
      organizationId,
      broadcastType: data.recipient_type || 'all',
      audience: audienceKey(
        data.recipient_type || 'all',
        data.filter_ids ?? [],
      ),
      // feature-09 FR-025: the log, the replay key and the fan-out all carry
      // the sanitized body, never the submitted markup.
      content: message,
      initiatedBy: data.sender_id || null,
    };
    const existing = await findRecentBroadcast(this.prisma, key);
    if (existing) {
      return {
        id: existing.id,
        status: 'queued',
        recipientCount: existing.recipientCount,
      };
    }

    const recipientIds = await resolveBroadcastRecipients(
      this.prisma,
      tenantId,
      organizationId,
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
    //
    // INV-CONC-001: the lookup above is unsynchronised, and broadcast_logs has
    // NO unique constraint, so it cannot decide a race on its own. The claim
    // re-checks under a transaction-scoped advisory lock on the natural key;
    // only the winner fans out, the loser returns the winner's log.
    const claim = await claimBroadcastLog(
      this.prisma,
      key,
      recipientIds.length,
    );
    if (claim.duplicate) {
      return {
        id: claim.id,
        status: 'queued',
        recipientCount: claim.recipientCount,
      };
    }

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
          message,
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
      id: claim.id,
      status: 'queued',
      recipientCount: recipientIds.length,
    };
  }
}
