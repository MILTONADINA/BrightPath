import type { Prisma } from '@prisma/client';
import type {
  CommModerationRemedyDto,
  CommModerationRemedyResult,
} from '../dto/comm-moderation.dto';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import type { ModerationCase } from './comm-moderation-case.helper';

type CheckClient = Pick<
  Prisma.TransactionClient,
  | 'conversation_participants'
  | 'comm_user_blocks'
  | 'comm_recipient_relationships'
  | 'guardians'
  | 'conversation_messages'
  | 'conversation_message_versions'
  | 'file_records'
>;

/**
 * features/feature-09 FR-009 (BP-COMMS-MODERATION-RESTORE-001,
 * BP-COMMS-MODERATION-RESTORE-AC-001). Rechecks one remedy against current data before
 * it is recorded. A remedy is restored only while the underlying access is still
 * current; access that was revoked meanwhile (participant left, a block is active, the
 * relationship ended or the file was deleted) is recorded as not restored and is never
 * recreated: nothing here writes a participant, block, relationship or file row. A
 * target the case does not involve is recorded as not in case. Every query carries the
 * tenant predicate (the communication tables carry no school column; open question).
 */
export async function recheckRemedy(
  tx: CheckClient,
  tenantId: string,
  found: ModerationCase,
  remedy: CommModerationRemedyDto,
  now: Date,
): Promise<CommModerationRemedyResult> {
  switch (remedy.kind) {
    case 'participant_access':
      return recheckParticipant(tx, tenantId, found, remedy.target_ref);
    case 'message_visibility':
      return recheckRecipient(tx, tenantId, found, remedy.target_ref);
    case 'file_access':
      return recheckFile(tx, tenantId, found, remedy.target_ref);
    case 'recipient_relationship':
      return recheckRelationship(tx, tenantId, found, remedy, now);
    case 'message_version':
      return recheckVersion(tx, tenantId, found, remedy.target_ref);
    default:
      return 'not_restored_not_in_case';
  }
}

async function participantState(
  tx: CheckClient,
  tenantId: string,
  conversationId: string,
  userId: string,
): Promise<'current' | 'left' | 'none'> {
  const row = await tx.conversation_participants.findFirst({
    where: {
      tenant_id: tenantId,
      conversation_id: conversationId,
      user_id: userId,
    },
    select: { left_at: true },
  });
  if (!row) return 'none';
  return row.left_at === null ? 'current' : 'left';
}

/** The restricted party's own participation: only the case subject qualifies. */
async function recheckParticipant(
  tx: CheckClient,
  tenantId: string,
  found: ModerationCase,
  userId: string,
): Promise<CommModerationRemedyResult> {
  if (userId !== found.parties.senderId) return 'not_restored_not_in_case';
  const state = await participantState(
    tx,
    tenantId,
    found.target.conversationId,
    userId,
  );
  if (state === 'none') return 'not_restored_not_in_case';
  return state === 'current' ? 'restored' : 'not_restored_access_revoked';
}

/** Visibility of the reported message to one recipient: current member, no block. */
async function recheckRecipient(
  tx: CheckClient,
  tenantId: string,
  found: ModerationCase,
  userId: string,
): Promise<CommModerationRemedyResult> {
  const senderId = found.parties.senderId;
  if (userId === senderId) return 'not_restored_not_in_case';
  const state = await participantState(
    tx,
    tenantId,
    found.target.conversationId,
    userId,
  );
  if (state === 'none') return 'not_restored_not_in_case';
  if (state === 'left') return 'not_restored_access_revoked';
  const block = await tx.comm_user_blocks.findFirst({
    where: {
      tenant_id: tenantId,
      state: 'active',
      OR: [
        { blocker_id: senderId, blockee_id: userId },
        { blocker_id: userId, blockee_id: senderId },
      ],
    },
    select: { id: true },
  });
  return block ? 'not_restored_access_revoked' : 'restored';
}

/** A file attached to the reported message, only while its record is not deleted. */
async function recheckFile(
  tx: CheckClient,
  tenantId: string,
  found: ModerationCase,
  fileId: string,
): Promise<CommModerationRemedyResult> {
  const message = await tx.conversation_messages.findFirst({
    where: { id: found.target.messageId, tenant_id: tenantId },
    select: { attachments: true },
  });
  if (!message || !attachedFileIds(message.attachments).has(fileId)) {
    return 'not_restored_not_in_case';
  }
  const file = await tx.file_records.findFirst({
    where: { id: fileId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return file ? 'restored' : 'not_restored_access_revoked';
}

/**
 * A recipient relationship for its fixed purpose: it must belong to a guardian who is
 * (or was) in the case's conversation, and is restored only while it is still current
 * for that purpose and inside its effective interval.
 */
async function recheckRelationship(
  tx: CheckClient,
  tenantId: string,
  found: ModerationCase,
  remedy: CommModerationRemedyDto,
  now: Date,
): Promise<CommModerationRemedyResult> {
  const link = await tx.comm_recipient_relationships.findFirst({
    where: { id: remedy.target_ref, tenant_id: tenantId },
    select: {
      person_ref: true,
      purpose: true,
      state: true,
      effective_from: true,
      effective_to: true,
    },
  });
  if (!link || link.purpose !== remedy.purpose)
    return 'not_restored_not_in_case';
  const guardian = await tx.guardians.findFirst({
    where: { id: link.person_ref, tenant_id: tenantId },
    select: { user_id: true },
  });
  if (!guardian?.user_id) return 'not_restored_not_in_case';
  const state = await participantState(
    tx,
    tenantId,
    found.target.conversationId,
    guardian.user_id,
  );
  if (state === 'none') return 'not_restored_not_in_case';
  const current =
    ACTIVE_STATES.includes(link.state) &&
    link.effective_from <= now &&
    (link.effective_to === null || link.effective_to > now);
  return current && state === 'current'
    ? 'restored'
    : 'not_restored_access_revoked';
}

/** File ids referenced by a message's attachments (an object or an array of objects). */
export function attachedFileIds(attachments: unknown): Set<string> {
  const ids = new Set<string>();
  const items = Array.isArray(attachments) ? attachments : [attachments];
  for (const item of items) {
    if (item && typeof item === 'object') {
      const fileId = (item as Record<string, unknown>).fileId;
      if (typeof fileId === 'string') ids.add(fileId);
    }
  }
  return ids;
}

/**
 * BP-BLUEPRINT-0296-R02-AC-001: "the appropriate version" is the most recent message
 * version that the upheld appeal outcome names. A version of another message is not in
 * the case; a version the outcome does not name, or an older one superseded by a more
 * recent named version, is not restored. Audience rules are applied per recipient by the
 * message_visibility remedy, so an excluded audience is never restored with it. Nothing
 * here writes a version row.
 */
async function recheckVersion(
  tx: CheckClient,
  tenantId: string,
  found: ModerationCase,
  versionId: string,
): Promise<CommModerationRemedyResult> {
  const upheld = [...found.steps]
    .filter((step) => step.kind === 'OUTCOME' && step.outcome === 'upheld')
    .sort((a, b) => a.seq - b.seq)
    .pop();
  const named = upheld?.named_version_ids ?? [];
  const versions = await tx.conversation_message_versions.findMany({
    where: {
      tenant_id: tenantId,
      message_id: found.target.messageId,
      id: { in: [...named, versionId] },
    },
    select: { id: true, version_no: true },
    take: 21,
  });
  const target = versions.find((version) => version.id === versionId);
  if (!target) return 'not_restored_not_in_case';
  const namedVersions = versions.filter((version) =>
    named.includes(version.id),
  );
  if (!named.includes(versionId) || namedVersions.length === 0) {
    return 'not_restored_version_not_named';
  }
  const latest = Math.max(
    ...namedVersions.map((version) => version.version_no),
  );
  if (target.version_no !== latest) return 'not_restored_version_not_named';
  // Readers project the live message row, which carries the message's newest
  // version. Restoring an older named version would therefore lift the
  // restriction over content the outcome never named, so it is refused until a
  // version-projecting read path exists (deny by default).
  const newest = await tx.conversation_message_versions.findFirst({
    where: { tenant_id: tenantId, message_id: found.target.messageId },
    orderBy: { version_no: 'desc' },
    select: { id: true },
  });
  return newest?.id === target.id
    ? 'restored'
    : 'not_restored_version_not_named';
}
