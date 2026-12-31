import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { MessagesConversationsService } from './messages-conversations.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { lockMembershipForRemoval } from './conversation-send-membership-lock.helper';
import {
  CONVERSATION_GROUP_MANAGE_GRANTS,
  DenyAllConversationGroupManageGrants,
  type ConversationGroupManageGrantSource,
} from './conversation-group-manage-grants';
import {
  assertMembersInSchool,
  assertMembershipManager,
  loadMembershipContext,
  type MembershipContext,
} from './conversation-group-authority.helper';
import {
  addMembers,
  removeMember,
} from './conversation-membership-change.helper';

/**
 * Add/remove conversation participants for the `/conversations/:id/participants`
 * surface; tenant is the caller's JWT tenant. FR-029 rule 1: only the creator or
 * a holder of the group-manage operation changes another member (a participant
 * may always leave). Removal is a soft departure (left_at set) so message
 * history stays attributable.
 */
@Injectable()
export class ConversationParticipantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: MessagesConversationsService,
    private readonly sendPolicy: ConversationSendPolicyService,
    @Optional()
    @Inject(CONVERSATION_GROUP_MANAGE_GRANTS)
    private readonly groupGrants: ConversationGroupManageGrantSource = new DenyAllConversationGroupManageGrants(),
  ) {}

  async addParticipants(
    conversationId: string,
    userIds: string[],
    callerId: string,
    tenantId: string,
  ): Promise<{ success: boolean; added: number }> {
    const context = await loadMembershipContext(
      this.prisma,
      conversationId,
      tenantId,
    );
    await this.assertManager(context, conversationId, callerId, tenantId);
    if (!context.isGroup) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'A direct conversation has exactly two participants',
        { conversationId },
      );
    }
    // IDOR guard: only add ids that resolve to a profile in the caller's
    // tenant. Foreign / non-existent ids are silently dropped so we never
    // stamp another tenant's user into this conversation.
    const scoped = await filterParticipantsToTenant(
      this.prisma,
      userIds,
      tenantId,
    );
    if (scoped.length === 0) {
      return { success: true, added: 0 };
    }
    await assertMembersInSchool(
      this.prisma,
      tenantId,
      context.createdBy,
      scoped,
    );
    await this.sendPolicy.assertGroupAudience(scoped, callerId, tenantId);
    // Membership writes and their record commit together. `added` counts only
    // the new participant rows.
    const change = {
      tenantId,
      conversationId,
      actorId: callerId,
      organizationId: context.organizationId,
    };
    const added = await this.prisma.$transaction((tx) =>
      addMembers(tx, change, scoped),
    );
    return { success: true, added };
  }

  async removeParticipant(
    conversationId: string,
    userId: string,
    callerId: string,
    tenantId: string,
  ): Promise<{ success: boolean }> {
    const context = await loadMembershipContext(
      this.prisma,
      conversationId,
      tenantId,
    );
    // Anyone may leave a conversation themselves; evicting somebody else is a
    // manager's action.
    if (userId === callerId) {
      // Leaving needs no shared school: a moved member may still go.
      await this.conversations.verifyParticipant(
        conversationId,
        callerId,
        tenantId,
        { leaving: true },
      );
    } else {
      await this.assertManager(context, conversationId, callerId, tenantId);
    }
    const change = {
      tenantId,
      conversationId,
      actorId: callerId,
      organizationId: context.organizationId,
      isGroup: context.isGroup,
    };
    await this.prisma.$transaction(async (tx) => {
      // FR-029: waits for open sends only; later sends queue behind this.
      await lockMembershipForRemoval(tx, { conversationId, tenantId });
      await removeMember(tx, change, userId);
    });
    return { success: true };
  }

  private assertManager(
    context: MembershipContext,
    conversationId: string,
    callerId: string,
    tenantId: string,
  ): Promise<void> {
    return assertMembershipManager({
      context,
      grants: this.groupGrants,
      assertCurrentMember: () =>
        this.conversations.verifyParticipant(
          conversationId,
          callerId,
          tenantId,
        ),
      conversationId,
      callerId,
      tenantId,
    });
  }
}
