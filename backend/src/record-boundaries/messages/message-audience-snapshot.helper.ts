import type { Prisma } from '@prisma/client';
import { writeRecordAudit } from '../record-boundary-common.helper';
import { sanitizeStoredRichContent } from '../../common/rich-content-allowlist.helper';
import { linkAcceptedAttachments } from './message-attachment-accept.helper';
import type {
  RecordBoundariesMessageRecipientOperationDto,
  RecordBoundariesMessageSnapshotDto,
} from './dto/record-boundaries-messages-response.dto';
import {
  MESSAGE_AUDIENCE_CHANNEL,
  MESSAGE_AUDIT,
  type MessageAudienceKind,
  type MessageExclusionReason,
} from './record-boundaries-messages.constants';

/**
 * Durable acceptance (FR-026, BP-BLUEPRINT-0478-*; BLUEPRINT 10.7/17.7): the
 * snapshot, every committed recipient operation and the audit row commit in ONE
 * transaction before any dispatch. A crash after this point leaves pending
 * operations that a duplicate send (same intent) or a resume dispatches.
 */

export const SNAPSHOT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  kind: true,
  purpose: true,
  sender_user_id: true,
  target_class_id: true,
  target_user_id: true,
  attachment_file_ids: true,
  estimated_count: true,
  excluded_count: true,
  committed_count: true,
  exclusion_counts: true,
  dispatch_state: true,
  intent_id: true,
  intent_digest: true,
  accepted_at: true,
} as const;

export type SnapshotRow = Prisma.message_audience_snapshotsGetPayload<{
  select: typeof SNAPSHOT_SELECT;
}>;

export const OPERATION_SELECT = {
  id: true,
  recipient_user_id: true,
  channel: true,
  authorization_outcome: true,
  dispatch_state: true,
  withheld_reason: true,
  dispatched_at: true,
  provider_state: true,
  read_state: true,
  read_at: true,
} as const;

export type OperationRow = Prisma.message_recipient_operationsGetPayload<{
  select: typeof OPERATION_SELECT;
}>;

export interface NewSnapshot {
  tenantId: string;
  organizationId: string;
  kind: MessageAudienceKind;
  purpose: string;
  senderId: string;
  classId: string | null;
  targetUserId: string | null;
  body: string;
  attachmentFileIds: string[];
  audienceDigest: string;
  recipientUserIds: string[];
  basis: string;
  excludedCount: number;
  exclusionCounts: Record<MessageExclusionReason, number>;
  intentId: string;
  intentDigest: string;
}

/** Insert snapshot + recipient operations + audit with the caller's transaction. */
export async function insertSnapshot(
  tx: Prisma.TransactionClient,
  input: NewSnapshot,
): Promise<SnapshotRow> {
  const snapshot = await tx.message_audience_snapshots.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      kind: input.kind,
      purpose: input.purpose,
      sender_user_id: input.senderId,
      target_class_id: input.classId,
      target_user_id: input.targetUserId,
      // feature-09 FR-025: the shared allowlisted versioned sanitizer.
      body: sanitizeStoredRichContent(input.body),
      attachment_file_ids: input.attachmentFileIds,
      audience_digest: input.audienceDigest,
      estimated_count: input.recipientUserIds.length + input.excludedCount,
      excluded_count: input.excludedCount,
      committed_count: input.recipientUserIds.length,
      exclusion_counts: input.exclusionCounts,
      intent_id: input.intentId,
      intent_digest: input.intentDigest,
    },
    select: SNAPSHOT_SELECT,
  });
  await linkAcceptedAttachments(
    tx,
    {
      tenantId: input.tenantId,
      organizationId: input.organizationId,
      senderId: input.senderId,
      fileIds: input.attachmentFileIds,
    },
    'message_audience_snapshot',
    snapshot.id,
  );
  await tx.message_recipient_operations.createMany({
    data: input.recipientUserIds.map((recipientUserId) => ({
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      snapshot_id: snapshot.id,
      recipient_user_id: recipientUserId,
      channel: MESSAGE_AUDIENCE_CHANNEL,
      authorization_basis: input.basis,
      authorization_outcome: 'authorized',
    })),
  });
  await writeRecordAudit(tx, {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    actorId: input.senderId,
    action: MESSAGE_AUDIT.ACCEPT,
    resourceType: MESSAGE_AUDIT.RESOURCE,
    resourceId: snapshot.id,
    changes: {
      kind: input.kind,
      intent_id: input.intentId,
      committed_count: input.recipientUserIds.length,
      excluded_count: input.excludedCount,
      audience_digest: input.audienceDigest,
    },
  });
  return snapshot;
}

/** The accepted snapshot of an intent in this tenant and school, if any. */
export function findSnapshotByIntent(
  db: Pick<Prisma.TransactionClient, 'message_audience_snapshots'>,
  tenantId: string,
  organizationId: string,
  intentId: string,
): Promise<SnapshotRow | null> {
  return db.message_audience_snapshots.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: intentId,
    },
    select: SNAPSHOT_SELECT,
  });
}

const iso = (value: Date | null): string | null =>
  value ? value.toISOString() : null;

export function toSnapshotView(
  row: SnapshotRow,
): RecordBoundariesMessageSnapshotDto {
  const counts = (row.exclusion_counts ?? {}) as unknown as Record<
    string,
    number
  >;
  return {
    id: row.id,
    kind: row.kind,
    intent_id: row.intent_id,
    organization_id: row.organization_id,
    class_id: row.target_class_id ?? null,
    purpose: row.purpose,
    dispatch_state: row.dispatch_state,
    estimated_count: row.estimated_count,
    excluded_count: row.excluded_count,
    committed_count: row.committed_count,
    exclusion_counts: {
      no_account: counts.no_account ?? 0,
      no_parent_role_in_school: counts.no_parent_role_in_school ?? 0,
      cross_school_learner: counts.cross_school_learner ?? 0,
    },
    attachment_file_ids: row.attachment_file_ids,
    accepted_at: row.accepted_at.toISOString(),
  };
}

export function toOperationView(
  row: OperationRow,
): RecordBoundariesMessageRecipientOperationDto {
  return {
    id: row.id,
    recipient_user_id: row.recipient_user_id,
    channel: row.channel,
    authorization_outcome: row.authorization_outcome,
    dispatch_state: row.dispatch_state,
    withheld_reason: row.withheld_reason ?? null,
    dispatched_at: iso(row.dispatched_at ?? null),
    provider_state: row.provider_state,
    read_state: row.read_state,
    read_at: iso(row.read_at ?? null),
  };
}
