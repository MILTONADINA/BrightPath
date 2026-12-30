import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { ConversationGroupManageGrantSource } from './conversation-group-manage-grants';
import { groupSchoolId } from './conversation-membership-record.helper';

export interface MembershipContext {
  isGroup: boolean;
  createdBy: string | null;
  /** The group's school, for the staff grant and the record. */
  organizationId: string | null;
}

export async function loadMembershipContext(
  prisma: PrismaService,
  conversationId: string,
  tenantId: string,
): Promise<MembershipContext> {
  const conversation = await prisma.conversations.findFirst({
    where: { id: conversationId, tenant_id: tenantId },
    select: { created_by: true, type: true },
  });
  const isGroup = conversation?.type === 'group';
  const createdBy = conversation?.created_by ?? null;
  return {
    isGroup,
    createdBy,
    organizationId:
      isGroup && createdBy
        ? await groupSchoolId(prisma, tenantId, createdBy)
        : null,
  };
}

/**
 * features/feature-31 FR-029 rule 1: another member is added or removed only by
 * the creator, while a current member, or by a holder of the group-manage
 * operation for the group's school. A role name on a participant or account row
 * grants nothing. An unknown school or a failing grant source refuses.
 */
export async function assertMembershipManager(args: {
  context: MembershipContext;
  grants: ConversationGroupManageGrantSource;
  assertCurrentMember: () => Promise<void>;
  conversationId: string;
  callerId: string;
  tenantId: string;
}): Promise<void> {
  const { context, grants, callerId, tenantId, conversationId } = args;
  if (context.createdBy === callerId) {
    await args.assertCurrentMember();
    return;
  }
  if (context.organizationId) {
    const granted = await grants
      .isGranted({
        tenantId,
        organizationId: context.organizationId,
        actorId: callerId,
      })
      .catch(() => false);
    if (granted === true) return;
  }
  throw new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'Only the creator or a group manager can change this membership',
    { conversationId },
  );
}
