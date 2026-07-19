import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';

/**
 * Add/remove conversation participants for the `/conversations/:id/participants`
 * surface. The caller must already be a participant of the conversation
 * (verified via the shared guard); tenant is the caller's JWT tenant. Removal is
 * a soft departure (left_at set) so message history stays attributable.
 */
@Injectable()
export class ConversationParticipantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: MessagesConversationsService,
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
}
