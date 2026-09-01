import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * MessagesThreadService — read/delete/thread operations split from MessagesService.
 *
 * Every lookup is participation-scoped (SEC-1): the caller must be the sender
 * or a recipient. Tenant scoping alone let any tenant member read another
 * user's private message (or detect its existence) by enumerating UUIDs.
 * Non-participants get 404, never 403, so existence is not confirmed.
 */
@Injectable()
export class MessagesThreadService {
  constructor(private prisma: PrismaService) {}

  /** Prisma filter limiting a message lookup to the caller's own messages. */
  private participantWhere(userId: string, tenantId: string) {
    return {
      OR: [
        { sender_id: userId },
        // A deleted delivery no longer makes the caller a participant.
        {
          message_recipients: {
            some: {
              recipient_id: userId,
              tenant_id: tenantId,
              deleted_at: null,
            },
          },
        },
      ],
    };
  }

  async markAsRead(messageId: string, userId: string, tenantId: string) {
    const message = await this.prisma.messages.findFirst({
      where: {
        id: messageId,
        tenant_id: tenantId,
        ...this.participantWhere(userId, tenantId),
      },
    });
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }

    const result = await this.prisma.message_recipients.updateMany({
      where: {
        message_id: messageId,
        recipient_id: userId,
        tenant_id: tenantId,
        read_at: null,
      },
      data: { read_at: new Date() },
    });

    return {
      success: true,
      alreadyRead: result.count === 0,
      readAt: new Date().toISOString(),
    };
  }

  async markAsUnread(messageId: string, userId: string, tenantId: string) {
    const message = await this.prisma.messages.findFirst({
      where: {
        id: messageId,
        tenant_id: tenantId,
        ...this.participantWhere(userId, tenantId),
      },
    });
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }

    const result = await this.prisma.message_recipients.updateMany({
      where: {
        message_id: messageId,
        recipient_id: userId,
        tenant_id: tenantId,
        read_at: { not: null },
      },
      data: { read_at: null },
    });

    return {
      success: true,
      alreadyUnread: result.count === 0,
    };
  }

  async delete(messageId: string, userId: string, tenantId: string) {
    const message = await this.prisma.messages.findFirst({
      where: {
        id: messageId,
        tenant_id: tenantId,
        ...this.participantWhere(userId, tenantId),
      },
    });
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }

    const now = new Date();

    if (message.sender_id === userId) {
      await this.prisma.message_recipients.updateMany({
        where: {
          message_id: messageId,
          tenant_id: tenantId,
          deleted_at: null,
        },
        data: { deleted_at: now },
      });
      return { success: true, deletedFor: 'all' };
    }

    const result = await this.prisma.message_recipients.updateMany({
      where: {
        message_id: messageId,
        recipient_id: userId,
        tenant_id: tenantId,
        deleted_at: null,
      },
      data: { deleted_at: now },
    });

    if (result.count === 0) {
      throw new NotFoundException(
        'Message not found or already deleted for this user',
      );
    }

    return { success: true, deletedFor: 'self' };
  }

  async getThread(parentMessageId: string, userId: string, tenantId: string) {
    const rootMessage = await this.prisma.messages.findFirst({
      where: {
        id: parentMessageId,
        tenant_id: tenantId,
        ...this.participantWhere(userId, tenantId),
        users: { tenant_id: tenantId },
      },
      include: {
        users: { select: { first_name: true, last_name: true, email: true } },
        message_recipients: {
          where: { tenant_id: tenantId, deleted_at: null },
          include: {
            // Recipient contact details are never part of a message response.
            users: {
              select: { first_name: true, last_name: true },
            },
          },
        },
      },
    });

    if (!rootMessage) {
      throw new NotFoundException(
        `Message with ID ${parentMessageId} not found`,
      );
    }

    const replyWhere = {
      parent_message_id: parentMessageId,
      tenant_id: tenantId,
      ...this.participantWhere(userId, tenantId),
      users: { tenant_id: tenantId },
    };

    const replies = await this.prisma.messages.findMany({
      where: replyWhere,
      include: {
        users: { select: { first_name: true, last_name: true, email: true } },
        message_recipients: {
          where: { tenant_id: tenantId, deleted_at: null },
          include: {
            // Recipient contact details are never part of a message response.
            users: {
              select: { first_name: true, last_name: true },
            },
          },
        },
      },
      orderBy: { created_at: 'asc' },
      take: 100,
    });

    // Count the complete caller-visible thread, not the capped display page.
    const totalReplies = await this.prisma.messages.count({
      where: replyWhere,
    });

    const forCaller = (message: (typeof replies)[number]) => ({
      ...message,
      message_recipients:
        message.sender_id === userId
          ? message.message_recipients
          : message.message_recipients.filter(
              (recipient) => recipient.recipient_id === userId,
            ),
    });
    return {
      root: forCaller(rootMessage),
      replies: replies.map(forCaller),
      totalReplies,
    };
  }
}
