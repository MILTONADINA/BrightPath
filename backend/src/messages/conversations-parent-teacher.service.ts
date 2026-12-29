import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { advanceConversationReadWatermark } from './conversation-write-concurrency.helper';
import { countUnreadConversationMessages } from './messages-conversation-list-page.helper';
import { listRelationshipConversationRecipients } from './conversation-recipient-directory.helper';
import { lastMessagePreviews } from './message-restricted-view.helper';

export interface ParentTeacherConversation {
  id: string;
  tenant_id: string;
  parent_id: string;
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  status: 'open' | 'closed' | 'archived';
  last_message_at: string;
  created_at: string;
  parent?: { id: string; first_name: string; last_name: string };
  teacher?: { id: string; first_name: string; last_name: string };
  student?: { id: string; first_name: string; last_name: string };
  subject?: { id: string; name: string };
  unread_count?: number;
  last_message?: unknown;
}

/**
 * Compatibility routes over the canonical generic conversation tables.
 * These methods must never acknowledge a read/archive state change without
 * actually changing the authenticated participant's row.
 */
@Injectable()
export class ConversationsParentTeacherService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not found or no tenant assigned');
    }
    return profile.tenant_id;
  }

  async listParentTeacher(
    userId: string,
  ): Promise<ParentTeacherConversation[]> {
    const tenantId = await this.resolveTenant(userId);
    const rows = await this.prisma.conversations.findMany({
      // prisma-scan-allow-unbounded: the legacy array contract has no cursor;
      // participation keeps this to the caller's own direct relationships.
      where: {
        tenant_id: tenantId,
        type: 'direct',
        conversation_participants: {
          some: { tenant_id: tenantId, user_id: userId, left_at: null },
        },
      },
      include: {
        conversation_participants: {
          where: { tenant_id: tenantId, left_at: null },
          select: { user_id: true },
        },
        conversation_messages: {
          where: {
            tenant_id: tenantId,
            is_deleted: false,
            suppressions: { none: { recipient_id: userId } },
          },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
      orderBy: { last_message_at: 'desc' },
    });
    // FR-006: a restricted last message has no body and no file identity.
    const previews = await lastMessagePreviews(
      this.prisma,
      tenantId,
      rows.flatMap((row) => row.conversation_messages.slice(0, 1)),
    );
    return rows.map((row) => {
      const other = row.conversation_participants.find(
        (participant) => participant.user_id !== userId,
      );
      const last = row.conversation_messages[0];
      return {
        id: row.id,
        tenant_id: row.tenant_id,
        parent_id: row.created_by ?? userId,
        teacher_id: other?.user_id ?? userId,
        subject_line: row.title ?? undefined,
        status: row.is_archived ? 'archived' : 'open',
        last_message_at: (
          row.last_message_at ??
          row.created_at ??
          new Date(0)
        ).toISOString(),
        created_at: (row.created_at ?? new Date(0)).toISOString(),
        last_message: last ? previews.get(last.id) : undefined,
      };
    });
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    const tenantId = await this.resolveTenant(userId);
    return countUnreadConversationMessages(this.prisma, userId, tenantId);
  }

  /** Parent/educator counterparts derived from exact live relationships. */
  async availableTeachers(
    userId: string,
  ): Promise<Array<{ id: string; first_name: string; last_name: string }>> {
    const tenantId = await this.resolveTenant(userId);
    return listRelationshipConversationRecipients(
      this.prisma,
      tenantId,
      userId,
    );
  }

  async markRead(
    userId: string,
    conversationId: string,
  ): Promise<{ success: boolean }> {
    const tenantId = await this.resolveTenant(userId);
    const participant = await this.prisma.conversation_participants.findFirst({
      where: {
        tenant_id: tenantId,
        conversation_id: conversationId,
        user_id: userId,
        left_at: null,
      },
      select: { id: true },
    });
    if (!participant) throw new NotFoundException('Conversation not found');
    await advanceConversationReadWatermark(
      this.prisma,
      conversationId,
      userId,
      tenantId,
      new Date(),
    );
    return { success: true };
  }

  async closeConversation(
    userId: string,
    conversationId: string,
  ): Promise<{ success: boolean }> {
    const tenantId = await this.resolveTenant(userId);
    const updated = await this.prisma.conversations.updateMany({
      where: {
        id: conversationId,
        tenant_id: tenantId,
        conversation_participants: {
          some: { tenant_id: tenantId, user_id: userId, left_at: null },
        },
      },
      data: { is_archived: true, updated_at: new Date() },
    });
    if (updated.count !== 1) {
      throw new NotFoundException('Conversation not found');
    }
    return { success: true };
  }
}
