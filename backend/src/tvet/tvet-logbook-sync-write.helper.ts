import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementLogSyncEntryDto,
  TvetPlacementLogSyncResultDto,
} from './dto/logbook-sync.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import {
  assertLogbookActivityOpen,
  LOG_ENTRY_ACTIVITY,
} from './tvet-logbook-activity-guard.helper';
import { PlacementOfflineBoundsSource } from './tvet-logbook-sync-bounds';
import { assertOfflineOriginAccepted } from './tvet-logbook-sync-offline.helper';
import {
  assertNoAttachmentIntake,
  LearnerSyncPlacement,
  loadLearnerSyncPlacement,
  placementLogSyncDigest,
  StoredSyncRecord,
  syncContentOf,
  syncResult,
} from './tvet-logbook-sync.helper';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';

type SyncDeps = {
  prisma: PrismaService;
  audit: AuditService;
  grants: PlacementGrantSource;
  bounds: PlacementOfflineBoundsSource;
};

type SyncArgs = {
  attachmentId: string;
  ctx: AttachmentOwnershipContext;
  input: TvetPlacementLogSyncEntryDto;
};

function scopeOf(ctx: AttachmentOwnershipContext, p: LearnerSyncPlacement) {
  return {
    tenant_id: ctx.tenantId,
    organization_id: p.organizationId,
    placement_id: p.id,
    author_id: ctx.userId,
  };
}

async function currentEntryState(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  p: LearnerSyncPlacement,
  logbookId: string,
) {
  const entry = await prisma.attachment_logbooks.findFirst({
    where: { id: logbookId, tenant_id: ctx.tenantId, attachment_id: p.id },
    select: {
      entry_version: true,
      superseding_entries: { select: { id: true }, take: 1 },
    },
  });
  return {
    entry_version: entry?.entry_version ?? 0,
    superseded: (entry?.superseding_entries.length ?? 0) > 0,
  };
}

/**
 * A stored record for the same stable identity: identical content returns the
 * stored version (no second work record); different content is the explicit,
 * typed PLACEMENT.SYNC.DIVERGENT conflict and nothing is written.
 */
async function resolveStoredIdentity(
  prisma: PrismaService,
  args: SyncArgs,
  p: LearnerSyncPlacement,
  stored: StoredSyncRecord,
  digest: string,
): Promise<TvetPlacementLogSyncResultDto> {
  if (stored.content_digest !== digest) {
    logPlacementDenial(
      'placement.log.sync',
      ErrorCode.PLACEMENT_SYNC_DIVERGENT,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_SYNC_DIVERGENT,
      'This entry identity is already stored with different content; correct the stored entry instead',
      {
        logbookId: stored.logbook_id,
        storedEntryVersion: stored.entry_version,
        storedDigest: stored.content_digest,
      },
    );
  }
  const current = await currentEntryState(
    prisma,
    args.ctx,
    p,
    stored.logbook_id,
  );
  return syncResult(stored, 'duplicate', current);
}

function outOfOrder(lastSeq: bigint): DomainException {
  logPlacementDenial(
    'placement.log.sync',
    ErrorCode.PLACEMENT_SYNC_OUT_OF_ORDER,
  );
  return new DomainException(
    ErrorCode.PLACEMENT_SYNC_OUT_OF_ORDER,
    'The device sequence is not after the last acknowledged sequence; the entry was not saved',
    { lastAcknowledgedSeq: Number(lastSeq) },
  );
}

async function lastDeviceSeq(
  prisma: PrismaService,
  scope: ReturnType<typeof scopeOf>,
  deviceId: string,
): Promise<bigint | null> {
  const last = await prisma.placement_log_sync_records.findFirst({
    where: { ...scope, device_id: deviceId },
    orderBy: { device_seq: 'desc' },
    select: { device_seq: true },
  });
  return last?.device_seq ?? null;
}

/**
 * feature-92 FR-014 / FR-015 / US-92.7: commit one learner log entry with
 * stable identity and device/sequence provenance. Order of checks: intent
 * replay, stable-identity duplicate or divergence, FR-017 stopped-placement
 * refusal, attachment refusal,
 * offline-origin gate, device-sequence order, then one transaction writing
 * the entry, its sync record and the audit row. The entry is a claim; a
 * timestamp never verifies it.
 */
export async function syncPlacementLogEntry(
  deps: SyncDeps,
  args: SyncArgs,
): Promise<TvetPlacementLogSyncResultDto> {
  const { prisma, audit } = deps;
  const { ctx, input } = args;
  const p = await loadLearnerSyncPlacement(prisma, ctx, args.attachmentId);
  const content = syncContentOf(input);
  const digest = placementLogSyncDigest(content);
  const scope = scopeOf(ctx, p);
  const seq = BigInt(input.device_seq);

  const byIntent = await prisma.placement_log_sync_records.findFirst({
    where: { ...scope, intent_id: input.intent_id },
  });
  if (byIntent) {
    replayOrIntentConflict(
      byIntent,
      byIntent.client_entry_id === input.client_entry_id &&
        byIntent.content_digest === digest,
    );
    return resolveStoredIdentity(prisma, args, p, byIntent, digest);
  }
  const findIdentity = () =>
    prisma.placement_log_sync_records.findFirst({
      where: { ...scope, client_entry_id: input.client_entry_id },
    });
  const byIdentity = await findIdentity();
  if (byIdentity)
    return resolveStoredIdentity(prisma, args, p, byIdentity, digest);

  // FR-017: a new entry on a suspended/terminated placement is stopped before
  // any write; the replays above return only what the server already holds.
  await assertLogbookActivityOpen(prisma, {
    tenantId: ctx.tenantId,
    placementId: p.id,
    operation: LOG_ENTRY_ACTIVITY.sync,
  });
  assertNoAttachmentIntake(input);
  await assertOfflineOriginAccepted(prisma, deps.grants, deps.bounds, {
    tenantId: ctx.tenantId,
    organizationId: p.organizationId,
    placementId: p.id,
    actorId: ctx.userId,
    input,
    content,
  });
  const last = await lastDeviceSeq(prisma, scope, input.device_id);
  if (last !== null && last >= seq) throw outOfOrder(last);

  try {
    const record = await prisma.$transaction(async (tx) => {
      const entry = await tx.attachment_logbooks.create({
        data: {
          tenant_id: ctx.tenantId,
          attachment_id: p.id,
          entry_date: new Date(content.entry_date),
          activities_description: content.activities_description,
          skills_learned: content.skills_learned,
          hours_worked: content.hours_worked,
          week_number: content.week_number,
        },
        select: { id: true, entry_version: true },
      });
      const row = await tx.placement_log_sync_records.create({
        data: {
          ...scope,
          logbook_id: entry.id,
          client_entry_id: input.client_entry_id,
          device_id: input.device_id,
          device_seq: seq,
          origin: input.origin,
          content_digest: digest,
          client_authored_at: input.client_authored_at
            ? new Date(input.client_authored_at)
            : null,
          entry_version: entry.entry_version,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId: ctx.tenantId,
          userId: ctx.userId,
          action: 'CREATE',
          resourceType: 'placement_log_sync_record',
          resourceId: row.id,
          changes: {
            placement_id: p.id,
            logbook_id: entry.id,
            entry_version: entry.entry_version,
            origin: input.origin,
            device_seq: input.device_seq,
            intent_id: input.intent_id,
            claim_status: 'claimed',
          },
        },
        { tx },
      );
      return row;
    });
    return syncResult(record, 'created', {
      entry_version: record.entry_version,
      superseded: false,
    });
  } catch (err) {
    // A concurrent submit of the same identity, intent or sequence committed first.
    const prior = await findIdentity();
    if (prior) return resolveStoredIdentity(prisma, args, p, prior, digest);
    const sameIntent = await prisma.placement_log_sync_records.findFirst({
      where: { ...scope, intent_id: input.intent_id },
    });
    if (sameIntent) replayOrIntentConflict(sameIntent, false);
    const raced = await lastDeviceSeq(prisma, scope, input.device_id);
    if (raced !== null && raced >= seq) throw outOfOrder(raced);
    throw err;
  }
}
