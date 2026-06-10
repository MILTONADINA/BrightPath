import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';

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
    const unique = [...new Set(userIds)];
    const result = await this.prisma.conversation_participants.createMany({
      data: unique.map((userId) => ({
        tenant_id: tenantId,
        conversation_id: conversationId,
        user_id: userId,
        role: 'member',
      })),
      skipDuplicates: true,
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
