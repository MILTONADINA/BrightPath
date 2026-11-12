import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import {
  evaluateCommSendPermission,
  type CommSendVerdict,
} from '../communication/comm-send-permission.guard';
import { communicationMatrixRowsForChannel } from '../communication/comm-send-permission-channel.helper';
import { resolveBlockSuppression } from '../communication/user-block-rules.helper';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../communication/outbox/comm-capability-grants';
import { assertConversationSendNotRestricted } from '../communication/moderation/comm-moderation-restriction-enforce.helper';
import { loadConversationRecipientIds } from './messages-participant-read.helper';
import { listAuthorizedRelationshipConversationRecipientIds } from './conversation-recipient-directory.helper';
import {
  assertConversationMatrixAllows,
  assertConversationTenantPolicy,
  claimConversationDailySlot,
  classifyConversationRelationshipTargets,
  conversationRelationshipsNeedPolicy,
} from './conversation-send-policy.helper';

@Injectable()
export class ConversationSendPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: CommunicationSettingsService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  /**
   * Resolves whether the sender may send. The returned set is the recipients whose
   * delivery is suppressed by a block (US-09.1); the caller records and honours it.
   */
  async assertCanSend(
    conversationId: string,
    senderId: string,
    tenantId: string,
  ): Promise<ReadonlySet<string>> {
    // FR-024: the capability is asked before any read (moderation, participants).
    await this.requireSendCapability(senderId, tenantId);
    // FR-010/FR-023: a conversation_send restriction in force refuses the send.
    await assertConversationSendNotRestricted(
      this.prisma,
      tenantId,
      senderId,
      conversationId,
    );
    const recipientIds = await loadConversationRecipientIds(
      this.prisma,
      conversationId,
      senderId,
      tenantId,
    );
    return this.assertCanAddressRecipients(
      recipientIds,
      senderId,
      tenantId,
      true,
    );
  }

  async assertCanStartConversation(
    recipientIds: readonly string[],
    senderId: string,
    tenantId: string,
  ): Promise<void> {
    await this.requireSendCapability(senderId, tenantId);
    await this.assertCanAddressRecipients(
      recipientIds,
      senderId,
      tenantId,
      false,
    );
  }

  private async assertCanAddressRecipients(
    recipientIds: readonly string[],
    senderId: string,
    tenantId: string,
    claimDailySlot: boolean,
  ): Promise<ReadonlySet<string>> {
    // FR-024: capability already required by the caller; the checks below still apply.
    const targets = [...new Set(recipientIds.filter((id) => id !== senderId))];
    // FR-001: a block suppresses delivery per recipient; the send is refused only
    // when nobody addressed remains deliverable. Nothing is written before this.
    const suppressed = await resolveBlockSuppression(
      this.prisma,
      tenantId,
      senderId,
      targets,
    );
    const senderRows = await resolveActorRoleRows(
      this.prisma,
      tenantId,
      senderId,
    );
    const senderRoles = senderRows.map((row) => row.role);
    const verdict = await this.matrixVerdict(tenantId, senderRoles);
    assertConversationMatrixAllows(verdict);

    const recipientRows = targets.length
      ? await this.prisma.user_roles.findMany({
          // prisma-scan-allow-unbounded: the bounded active audience's complete
          // role set is required; a cap could hide the relationship-bearing row.
          where: { tenant_id: tenantId, user_id: { in: targets } },
          select: { user_id: true, role: true },
          distinct: ['user_id', 'role'],
        })
      : [];
    const relationships = classifyConversationRelationshipTargets(
      senderRows,
      recipientRows,
    );
    if (conversationRelationshipsNeedPolicy(relationships)) {
      assertConversationTenantPolicy(
        await this.settings.getSettings(tenantId),
        relationships,
      );
    }

    const relationshipTargets = [
      ...new Set([
        ...relationships.parentToEducator,
        ...relationships.educatorToParent,
      ]),
    ];
    if (relationshipTargets.length) {
      const authorized = new Set(
        await listAuthorizedRelationshipConversationRecipientIds(
          this.prisma,
          tenantId,
          senderId,
          relationshipTargets,
        ),
      );
      if (relationshipTargets.some((id) => !authorized.has(id))) {
        throw new ForbiddenException(
          'The conversation includes a recipient outside your authorized school relationship',
        );
      }
    }

    if (claimDailySlot && verdict.dailyLimit != null) {
      await claimConversationDailySlot(
        this.prisma,
        tenantId,
        senderId,
        verdict.dailyLimit,
      );
    }
    return suppressed;
  }

  /** FR-024: capability, never a role label or matrix; tenant-wide (no school id). */
  private requireSendCapability(senderId: string, tenantId: string): Promise<void> {
    return requireCommCapability(this.grants, {
      tenantId,
      organizationId: null,
      actorId: senderId,
      capability: 'communication.message.send',
    });
  }

  /**
   * FR-024: the legacy matrix only narrows a granted send (a configured deny,
   * requires_approval, daily_limit). Its unconfigured-role allowance is not a grant:
   * the capability check above has already decided whether the send is authorized.
   */
  private async matrixVerdict(
    tenantId: string,
    senderRoles: string[],
  ): Promise<CommSendVerdict> {
    const tenantRows =
      await this.prisma.communication_role_permissions.findMany({
        where: { tenant_id: tenantId },
        select: {
          role: true,
          channel: true,
          can_send: true,
          can_broadcast: true,
          requires_approval: true,
          daily_limit: true,
        },
        // prisma-scan-allow-unbounded: every tenant row is needed because legacy
        // channel spelling is canonicalized after the read.
      });
    return evaluateCommSendPermission(
      communicationMatrixRowsForChannel(tenantRows, 'in_app'),
      senderRoles,
      'send',
    );
  }
}
