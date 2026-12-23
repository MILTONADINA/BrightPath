import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { MessagesConversationsService } from './messages-conversations.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { isDirectConversation } from './conversation-audience.helper';

/**
 * Add/remove conversation participants for the `/conversations/:id/participants`
 * surface. The caller must already be a participant of the conversation
 * (verified via the shared guard); tenant is the caller's JWT tenant. Membership
 * mutations additionally require the caller to be the conversation admin (the
 * creator is stamped role 'admin' — see conversations-crud.service.ts) — plain
 * members must not be able to add or evict anyone. Removal is a soft departure
 * (left_at set) so message history stays attributable.
 */
@Injectable()
export class ConversationParticipantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: MessagesConversationsService,
    private readonly sendPolicy: ConversationSendPolicyService,
  ) {}

  async addParticipants(
    conversationId: string,
    userIds: string[],
    callerId: string,
    tenantId: string,
  ): Promise<{ success: boolean; added: number }> {
    await this.conversations.verifyParticipant(
      conversationId,
      callerId,
      tenantId,
    );
    await this.assertConversationAdmin(conversationId, callerId, tenantId);
    if (await isDirectConversation(this.prisma, conversationId, tenantId)) {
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
    await this.sendPolicy.assertCanStartConversation(
      scoped,
      callerId,
      tenantId,
    );
    // A previously-departed member still has a row (with left_at set), so
    // createMany({ skipDuplicates }) would skip them and they could never
    // rejoin. Reactivate departed rows first (side-effect), then insert the
    // genuinely new. Both writes run in one $transaction so a failure between
    // them can never leave reactivations committed without the inserts.
    // `added` counts only the new inserts.
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.conversation_participants.updateMany({
        where: {
          conversation_id: conversationId,
          tenant_id: tenantId,
          user_id: { in: scoped },
          left_at: { not: null },
        },
        data: { left_at: null, role: 'member' },
      });
      return tx.conversation_participants.createMany({
        data: scoped.map((userId) => ({
          tenant_id: tenantId,
          conversation_id: conversationId,
          user_id: userId,
          role: 'member',
        })),
        skipDuplicates: true,
      });
    });
    return { success: true, added: result.count };
  }

  async removeParticipant(
    conversationId: string,
    userId: string,
    callerId: string,
    tenantId: string,
  ): Promise<{ success: boolean }> {
    await this.conversations.verifyParticipant(
      conversationId,
      callerId,
      tenantId,
    );
    // Anyone may leave a conversation themselves; evicting somebody ELSE is an
    // admin-only action (otherwise a member could kick the teacher who owns the
    // thread out of it).
    if (userId !== callerId) {
      await this.assertConversationAdmin(conversationId, callerId, tenantId);
    }
    await this.prisma.conversation_participants.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        tenant_id: tenantId,
        left_at: null,
      },
      data: { left_at: new Date() },
    });
    return { success: true };
  }

  /**
   * Membership authority check. The caller is already known to be an active
   * participant; here we require they hold the 'admin' participant role, or own
   * the conversation (`conversations.created_by`) — a fallback for threads
   * created before the role was stamped.
   */
  private async assertConversationAdmin(
    conversationId: string,
    callerId: string,
    tenantId: string,
  ): Promise<void> {
    const [participant, conversation] = await Promise.all([
      this.prisma.conversation_participants.findFirst({
        where: {
          conversation_id: conversationId,
          user_id: callerId,
          tenant_id: tenantId,
          left_at: null,
        },
        select: { role: true },
      }),
      this.prisma.conversations.findFirst({
        where: { id: conversationId, tenant_id: tenantId },
        select: { created_by: true },
      }),
    ]);
    if (
      participant?.role === 'admin' ||
      conversation?.created_by === callerId
    ) {
      return;
    }
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Only a conversation admin can change its membership',
      { conversationId },
    );
  }
}
