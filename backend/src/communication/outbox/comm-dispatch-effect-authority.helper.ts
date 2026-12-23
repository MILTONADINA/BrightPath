import type { PrismaService } from '../../prisma/prisma.service';
import type { ClaimedOutboxRow } from './comm-outbox-recheck.helper';
import { resolveDispatchContext } from './comm-dispatch-context.helper';
import {
  isSentInWindow,
  memberAccess,
} from '../../messages/conversation-group-window.helper';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';

/** Reference queues carry no content; read only the scoped accepted snapshot. */
export async function resolveOutboxBody(
  prisma: Pick<PrismaService, 'comm_messages'>,
  row: ClaimedOutboxRow,
): Promise<string | null> {
  if (!row.recipient_operation_id) return row.body ?? null;
  const accepted = await prisma.comm_messages.findFirst({
    where: {
      id: row.message_id ?? '',
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      sender_principal_id: row.enqueued_by,
      purpose: row.purpose,
      state: 'accepted',
    },
    select: { body_sanitized: true },
  });
  return accepted?.body_sanitized ?? null;
}

/** FR-023/FR-024: a queued conversation effect never inherits an acceptance-time grant. */
export async function currentDispatchAuthority(
  prisma: PrismaService,
  grants: CommCapabilityGrantSource,
  row: ClaimedOutboxRow,
): Promise<boolean> {
  if (!row.recipient_operation_id) return true; // legacy raw SMS has its own contract
  try {
    const accepted = await prisma.comm_messages.findFirst({
      where: {
        id: row.message_id ?? '',
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        sender_principal_id: row.enqueued_by,
        purpose: row.purpose,
        state: 'accepted',
      },
    });
    if (!accepted?.audience_ref) return false;
    const { audience, body, sentAt } = await resolveDispatchContext(
      prisma,
      row.tenant_id,
      row.enqueued_by,
      {
        message_ref: accepted.id,
        audience_ref: accepted.audience_ref,
        channels: ['sms'],
        intent_id: accepted.intent_id,
      },
    );
    if (
      audience.organization_id !== row.organization_id ||
      audience.purpose !== row.purpose ||
      body !== accepted.body_sanitized
    )
      return false;
    await requireCommCapability(grants, {
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      actorId: row.enqueued_by,
      capability: 'communication.dispatch',
      resourceRef: audience.id,
      purpose: audience.purpose,
      channel: 'sms',
    });
    const link = await prisma.comm_recipient_relationships.findFirst({
      where: {
        id: row.recipient_relationship_id,
        tenant_id: row.tenant_id,
        purpose: row.purpose,
      },
      select: { person_ref: true },
    });
    if (!link) return false;
    const guardian = await prisma.guardians.findFirst({
      where: { id: link.person_ref, tenant_id: row.tenant_id },
      select: { user_id: true },
    });
    if (!guardian?.user_id) return false;
    const operation = await prisma.comm_recipient_operations.findFirst({
      where: {
        id: row.recipient_operation_id,
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        message_id: accepted.id,
        recipient_relationship_id: row.recipient_relationship_id,
        recipient_principal_id: guardian.user_id,
      },
      select: { id: true },
    });
    if (!operation) return false;
    const member = await prisma.conversation_participants.findFirst({
      where: {
        tenant_id: row.tenant_id,
        conversation_id: audience.conversation_id,
        user_id: guardian.user_id,
        left_at: null,
      },
      select: {
        joined_at: true,
        created_at: true,
        conversations: { select: { type: true } },
      },
    });
    if (!member) return false;
    // FR-029: no group message reaches someone who joined after it was sent.
    return (
      member.conversations?.type !== 'group' ||
      isSentInWindow(memberAccess(member), sentAt)
    );
  } catch {
    return false;
  }
}
