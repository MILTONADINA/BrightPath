import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertGroupManageGrant,
  assertMembersInSchool,
} from './conversation-group-authority.helper';
import {
  CONVERSATION_GROUP_MANAGE_GRANTS,
  type ConversationGroupManageGrantSource,
} from './conversation-group-manage-grants';
import { groupSchoolId } from './conversation-membership-record.helper';
import { ConversationSendPolicyService } from './conversation-send-policy.service';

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
