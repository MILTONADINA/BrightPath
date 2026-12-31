import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertGroupManageGrant,
  assertMembersInSchool,
} from './conversation-group-authority.helper';
import {
  CONVERSATION_GROUP_MANAGE_GRANTS,
  type ConversationGroupManageGrantSource,
} from './conversation-group-manage-grants';
import { ConversationType } from './dto/conversation-crud.dto';
import { groupSchoolId } from './conversation-membership-record.helper';
import { ConversationSendPolicyService } from './conversation-send-policy.service';

/** Without the group-creation provider nobody starts a group. */
export const NO_GROUP_CREATION = {
  assertCanCreate: () =>
    Promise.reject(new ForbiddenException('Group creation is unavailable')),
};

/** A group asks the group grant; a direct conversation, the send policy. */
export function assertCanOpenConversation(
  opening: {
    type: ConversationType;
    memberIds: readonly string[];
    callerId: string;
    tenantId: string;
  },
  sendPolicy: Pick<ConversationSendPolicyService, 'assertCanStartConversation'>,
  groups: Pick<ConversationGroupCreationService, 'assertCanCreate'>,
): Promise<void> {
  const { type, memberIds, callerId, tenantId } = opening;
  return type === ConversationType.GROUP
    ? groups.assertCanCreate(memberIds, callerId, tenantId)
    : sendPolicy.assertCanStartConversation(memberIds, callerId, tenantId);
}

/**
 * features/feature-31 FR-029 rules 1 and 5: who may start a group. The group's
 * school is the creator's own; the grant is for that school and every member is
 * in it.
 */
@Injectable()
export class ConversationGroupCreationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sendPolicy: ConversationSendPolicyService,
    @Inject(CONVERSATION_GROUP_MANAGE_GRANTS)
    private readonly grants: ConversationGroupManageGrantSource,
  ) {}

  async assertCanCreate(
    memberIds: readonly string[],
    callerId: string,
    tenantId: string,
  ): Promise<void> {
    await assertGroupManageGrant({
      grants: this.grants,
      organizationId: await groupSchoolId(this.prisma, tenantId, callerId),
      callerId,
      tenantId,
    });
    await assertMembersInSchool(this.prisma, tenantId, callerId, memberIds);
    await this.sendPolicy.assertGroupAudience(memberIds, callerId, tenantId);
  }
}
