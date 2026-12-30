import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MessageVersionDto,
  MessageVersionsPageDto,
  MessageVersionsQueryDto,
} from './dto/conversation-message-versions.dto';
import { withheldWhileRestricted } from './message-restricted-view.helper';
import { mayAccessGroupMessage } from './conversation-group-window.helper';

const DEFAULT_PAGE = 50;

/**
 * Read path for retained message history (BP-COMMS-MESSAGE-LIFECYCLE-001).
 * Restricted projection: only the sender of a message can read its history,
 * including after retraction. Other participants and other tenants get no
 * version content; a foreign-tenant id is reported as not found.
 */
@Injectable()
export class ConversationMessageVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listVersions(
    messageId: string,
    userId: string,
    tenantId: string,
    query: MessageVersionsQueryDto,
  ): Promise<MessageVersionsPageDto> {
    const message = await this.prisma.conversation_messages.findFirst({
      where: { id: messageId, tenant_id: tenantId },
      select: { sender_id: true },
    });
    if (!message) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Message not found',
        { messageId },
      );
    }
    if (message.sender_id !== userId) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Only the sender can read this message history',
        { messageId },
      );
    }
    // FR-029 rule 3: authorship does not outlast group membership.
    if (
      !(await mayAccessGroupMessage(this.prisma, tenantId, userId, messageId))
    ) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'You are not a participant of this conversation',
        { messageId },
      );
    }
    const limit = query.limit ?? DEFAULT_PAGE;
    const rows = await this.prisma.conversation_message_versions.findMany({
      where: {
        tenant_id: tenantId,
        message_id: messageId,
        ...(query.before_version !== undefined
          ? { version_no: { lt: query.before_version } }
          : {}),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const items: MessageVersionDto[] = page.map((row) => ({
      id: row.id,
      version_no: row.version_no,
      kind: row.kind as MessageVersionDto['kind'],
      content_sanitized: row.content_sanitized,
      sanitizer_version: row.sanitizer_version,
      actor_id: row.actor_id,
      created_at: row.created_at.toISOString(),
    }));
    return {
      // FR-006: retained content is not read back while the message is restricted.
      items: await withheldWhileRestricted(
        this.prisma,
        tenantId,
        messageId,
        'content_sanitized',
        items,
      ),
      next_before_version: hasMore ? page[page.length - 1].version_no : null,
    };
  }
}
