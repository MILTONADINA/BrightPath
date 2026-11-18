import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { listAuthorizedRelationshipConversationRecipientIds } from '../../messages/conversation-recipient-directory.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  MESSAGE_SEND_OPERATION,
  resolveMessageSenderScope,
} from './message-audience-access.helper';
import {
  currentClassRecipientIds,
  isSenderAssignedToClass,
} from './message-class-audience.helper';
import type { MessageAudienceKind } from './record-boundaries-messages.constants';

/**
 * Effect-time and read-time revalidation (FR-026, FR-028, FR-029;
 * BLUEPRINT 17.7 "each operation revalidates current relationship ... at effect
 * time"). Membership of the snapshot is history, never current authority.
 */

export interface RevalidationTarget {
  tenant_id: string;
  organization_id: string;
  kind: string;
  sender_user_id: string;
  target_class_id: string | null;
}

/** Recipients of `snapshot` among `userIds` who are still entitled to it now. */
export async function currentRecipients(
  prisma: PrismaService,
  snapshot: RevalidationTarget,
  userIds: readonly string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  if (snapshot.kind === 'class' && snapshot.target_class_id) {
    return currentClassRecipientIds(
      prisma,
      {
        tenantId: snapshot.tenant_id,
        organizationId: snapshot.organization_id,
        classId: snapshot.target_class_id,
      },
      userIds,
    );
  }
  if (snapshot.kind === 'direct') {
    const related = await listAuthorizedRelationshipConversationRecipientIds(
      prisma,
      snapshot.tenant_id,
      snapshot.sender_user_id,
      userIds,
    );
    return directRecipientsInSchool(prisma, snapshot, related);
  }
  // No group rules exist (MESSAGE_GROUP_RULES_UNDEFINED): nobody is current.
  return new Set();
}

/** Keep only parties holding a role row in the snapshot's school (or tenant-wide). */
async function directRecipientsInSchool(
  prisma: PrismaService,
  snapshot: RevalidationTarget,
  userIds: readonly string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const rows = await prisma.user_roles.findMany({
    where: {
      tenant_id: snapshot.tenant_id,
      user_id: { in: [...userIds] },
      OR: [
        { organization_id: snapshot.organization_id },
        { organization_id: null },
      ],
    },
    select: { user_id: true },
    distinct: ['user_id'],
    take: userIds.length,
  });
  return new Set(rows.map((row) => row.user_id));
}

/** The sender still holds the send grant in the school and, for a class, the assignment. */
export async function senderStillAuthorized(
  prisma: PrismaService,
  snapshot: RevalidationTarget,
): Promise<boolean> {
  const kind = snapshot.kind as MessageAudienceKind;
  const operation = MESSAGE_SEND_OPERATION[kind];
  if (!operation) return false;
  const scope = await resolveMessageSenderScope(
    prisma,
    snapshot.tenant_id,
    snapshot.sender_user_id,
    operation,
  );
  if (!scopeCoversOrganization(scope, snapshot.organization_id)) return false;
  if (kind !== 'class') return kind === 'direct';
  if (!snapshot.target_class_id) return false;
  return isSenderAssignedToClass(
    prisma,
    {
      tenantId: snapshot.tenant_id,
      organizationId: snapshot.organization_id,
      classId: snapshot.target_class_id,
    },
    snapshot.sender_user_id,
  );
}
