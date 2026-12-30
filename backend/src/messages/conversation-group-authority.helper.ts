import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { ConversationGroupManageGrantSource } from './conversation-group-manage-grants';
import { groupSchoolId } from './conversation-membership-record.helper';
import { usersOutsideSchool } from './conversation-group-school.helper';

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

/** FR-029 rule 5: nobody outside the group's school becomes a member. */
export async function assertMembersInSchool(
  prisma: PrismaService,
  tenantId: string,
  creatorId: string | null,
  userIds: readonly string[],
): Promise<void> {
  const outside = await usersOutsideSchool(
    prisma,
    tenantId,
    creatorId,
    userIds,
  );
  if (outside.size > 0) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Every member of a group must belong to its school',
    );
  }
}

const refuse = (conversationId?: string) =>
  new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'Only a group manager can change this group',
    conversationId ? { conversationId } : {},
  );

/** An unknown school or a failing grant source refuses. */
export async function assertGroupManageGrant(args: {
  grants: ConversationGroupManageGrantSource;
  organizationId: string | null;
  callerId: string;
  tenantId: string;
  conversationId?: string;
}): Promise<void> {
  const { grants, organizationId, callerId, tenantId } = args;
  const granted = organizationId
    ? await grants
        .isGranted({ tenantId, organizationId, actorId: callerId })
        .catch(() => false)
    : false;
  if (granted !== true) throw refuse(args.conversationId);
}

/**
 * features/feature-31 FR-029 rule 1: in a group, only a holder of the group's
 * school grant adds or removes another member; being its creator or a role name
 * grants nothing. Outside a group, the creator while a current participant.
 */
export async function assertMembershipManager(args: {
  context: MembershipContext;
  grants: ConversationGroupManageGrantSource;
  assertCurrentMember: () => Promise<void>;
  conversationId: string;
  callerId: string;
  tenantId: string;
}): Promise<void> {
  const { context, callerId } = args;
  if (context.isGroup) {
    await assertGroupManageGrant({
      grants: args.grants,
      organizationId: context.organizationId,
      callerId,
      tenantId: args.tenantId,
      conversationId: args.conversationId,
    });
    return;
  }
  if (context.createdBy !== callerId) throw refuse(args.conversationId);
  await args.assertCurrentMember();
}
