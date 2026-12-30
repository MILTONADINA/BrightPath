import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertMessageSender,
  ensureOriginalMessageVersion,
  isVersionRace,
  loadVersionedMessage,
  messageContentDigest,
  resolveMessageOrganization,
  type MessageVersionRow,
} from './message-version-snapshot.helper';
import { mayAccessGroupMessage } from '../conversation-group-window.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

type Tx = Prisma.TransactionClient;

/** FR-029 rule 3: a removed member retracts nothing from the remaining ones. */
async function assertStillInGroup(
  tx: Tx,
  input: MessageRetractInput,
): Promise<void> {
  const allowed = await mayAccessGroupMessage(
    tx,
    input.tenantId,
    input.actorId,
    input.messageId,
  );
  if (!allowed) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You are not a participant of this conversation',
    );
  }
}

export interface MessageRetractInput {
  messageId: string;
  tenantId: string;
  actorId: string;
  intentId: string | undefined;
}

export interface MessageRetractResult {
  version: MessageVersionRow;
  evidenceHeld: boolean;
  replayed: boolean;
}

/**
 * Is safeguarding/legal evidence held for this message or its conversation?
 * A tenant-wide hold (organization_id NULL) also applies here: for a hold,
 * honouring the wider scope can only PRESERVE more evidence, never grant
 * access, so it is the fail-safe reading.
 */
export async function hasActiveEvidenceHold(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  messageId: string,
  conversationId: string,
  now: Date,
): Promise<boolean> {
  const hold = await tx.evidence_holds.findFirst({
    where: {
      tenant_id: tenantId,
      AND: [
        {
          OR: [{ organization_id: organizationId }, { organization_id: null }],
        },
        {
          OR: [
            { target_type: 'conversation_message', target_id: messageId },
            { target_type: 'conversation', target_id: conversationId },
          ],
        },
        // A legal hold never lapses by time; any other hold is active until expiry.
        {
          OR: [
            { legal_hold: true },
            { expires_at: null },
            { expires_at: { gt: now } },
          ],
        },
      ],
    },
    select: { id: true },
  });
  return hold !== null;
}

/**
 * BP-MESSAGE-RETRACT-001: retract the sender's current message projection for
 * every permitted view, idempotently. The projection is hidden
 * (is_deleted = true); no content, version, attachment, participant row,
 * receipt or notification is deleted, so held safeguarding evidence survives.
 * No provider cancellation is attempted or claimed.
 */
export async function retractMessage(
  prisma: PrismaService,
  input: MessageRetractInput,
): Promise<MessageRetractResult> {
  const attempt = () =>
    prisma.$transaction(
      async (tx) => {
        // Feature 55 GR-12: the row lock a hold publication also takes, before
        // anything is read, so no hold lands between a read and the write.
        await tx.$queryRaw`
          SELECT id FROM public.conversation_messages
           WHERE id = ${input.messageId}::uuid
             AND tenant_id = ${input.tenantId}::uuid
           FOR UPDATE`;
        const now = new Date();
        const message = await loadVersionedMessage(
          tx,
          input.messageId,
          input.tenantId,
        );
        assertMessageSender(message.sender_id, input.actorId);
        await assertStillInGroup(tx, input);
        const organizationId = await resolveMessageOrganization(
          tx,
          input.tenantId,
          message.sender_id,
        );
        const evidenceHeld = await hasActiveEvidenceHold(
          tx,
          input.tenantId,
          organizationId,
          message.id,
          message.conversation_id,
          now,
        );
        const latest = await ensureOriginalMessageVersion(
          tx,
          message,
          organizationId,
        );
        if (latest.kind === 'RETRACTION') {
          return { version: latest, evidenceHeld, replayed: true };
        }
        const version = await tx.message_versions.create({
          data: {
            tenant_id: input.tenantId,
            organization_id: organizationId,
            message_id: message.id,
            conversation_id: message.conversation_id,
            version_no: latest.version_no + 1,
            kind: 'RETRACTION',
            content: null,
            content_digest: messageContentDigest('RETRACTION', null),
            attachments: latest.attachments ?? [],
            audience_user_ids: latest.audience_user_ids,
            editor_id: input.actorId,
            intent_id: input.intentId ?? null,
            evidence_held: evidenceHeld,
          },
        });
        await tx.conversation_messages.updateMany({
          where: {
            id: message.id,
            tenant_id: input.tenantId,
            sender_id: input.actorId,
          },
          data: { is_deleted: true, updated_at: now },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: input.tenantId,
            school_id: organizationId,
            user_id: input.actorId,
            action: 'message.retract',
            resource_type: 'conversation_message',
            resource_id: message.id,
            status: 'success',
            changes: {
              version: version.version_no,
              version_id: version.id,
              evidence_held: evidenceHeld,
            },
          },
        });
        return { version, evidenceHeld, replayed: false };
      },
      // Read committed, deliberately: each read after the lock sees what was
      // committed while waiting for it. A serializable snapshot is taken before
      // the wait and would hide that hold. The row lock serialises retractions
      // and the version key still refuses a second one.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  try {
    return await attempt();
  } catch (error) {
    // A concurrent duplicate retraction lost the version race: re-read the
    // committed retraction instead of reporting a second effect.
    if (isVersionRace(error)) return attempt();
    throw error;
  }
}
