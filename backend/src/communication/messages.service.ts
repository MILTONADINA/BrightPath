import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateMessageDto } from './dto/create-message.dto';

/**
 * Communication Messages Service
 *
 * Handles broadcast/announcement-style messages (one sender to many recipients).
 * This is distinct from the RealTimeMessagesService (src/messages/) which handles
 * 1:1 and group conversation-based messaging with read receipts at the conversation level.
 *
 * - This service: broadcast messages with per-recipient read tracking via message_recipients
 * - RealTimeMessagesService: conversation-based messaging with cursor-based read receipts
 */
@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateMessageDto, senderId: string) {
    const { subject, body, recipients, recipient_type } = data;

    // Get sender to get tenant_id
    const sender = await this.prisma.profiles.findUnique({
      where: { id: senderId },
    });
    if (!sender?.tenant_id) throw new ForbiddenException('Sender has no tenant assigned');

    return this.prisma.$transaction(async (tx) => {
      // 1. Create Message
      const message = await tx.messages.create({
        data: {
          tenant_id: sender.tenant_id!,
          sender_id: senderId,
          subject,
          body,
          sent_at: new Date(),
        },
      });

      // 2. Create Recipients
      if (recipients && Array.isArray(recipients) && recipients.length > 0) {
        await tx.message_recipients.createMany({
          data: recipients.map((recipientId: string) => ({
            message_id: message.id,
            recipient_id: recipientId,
          })),
        });
      }

      return message;
    });
  }

  async findAll(userId: string, tenantId: string, page = 1, limit = 25) {
    // Find messages where the user is the sender OR the recipient (tenant-scoped)
    const where: Prisma.messagesWhereInput = {
      tenant_id: tenantId,
      OR: [
        { sender_id: userId },
        {
          message_recipients: {
            some: {
              recipient_id: userId,
              deleted_at: null, // Exclude soft-deleted for this recipient
            },
          },
        },
      ],
    };

    const [data, total] = await Promise.all([
      this.prisma.messages.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          users: {
            // Sender
            select: {
              first_name: true,
              last_name: true,
              email: true,
            },
          },
          message_recipients: {
            include: {
              users: {
                // Recipient
                select: {
                  first_name: true,
                  last_name: true,
                  email: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.messages.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    };
  }

  async findOne(id: string, tenantId: string) {
    const where: Prisma.messagesWhereInput = { id, tenant_id: tenantId };

    const message = await this.prisma.messages.findFirst({
      where,
      include: {
        users: {
          select: {
            first_name: true,
            last_name: true,
            email: true,
          },
        },
        message_recipients: {
          include: {
            users: {
              select: {
                first_name: true,
                last_name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!message) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return message;
  }

  /**
   * Mark a broadcast message as read for a specific recipient.
   * Updates the read_at timestamp on the message_recipients record.
   */
  async markAsRead(messageId: string, userId: string, tenantId: string) {
    // Verify the message exists in this tenant
    const message = await this.prisma.messages.findFirst({
      where: { id: messageId, tenant_id: tenantId },
    });
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }

    // Update the recipient's read_at timestamp
    const result = await this.prisma.message_recipients.updateMany({
      where: {
        message_id: messageId,
        recipient_id: userId,
        read_at: null, // Only update if not already read
      },
      data: {
        read_at: new Date(),
      },
    });

    return {
      success: true,
      alreadyRead: result.count === 0,
      readAt: new Date().toISOString(),
    };
  }

  /**
   * Soft delete a message for a specific recipient.
   * If the caller is the sender, soft-deletes for all recipients.
   */
  async delete(messageId: string, userId: string, tenantId: string) {
    const message = await this.prisma.messages.findFirst({
      where: { id: messageId, tenant_id: tenantId },
    });
    if (!message) {
      throw new NotFoundException(`Message with ID ${messageId} not found`);
    }

    const now = new Date();

    if (message.sender_id === userId) {
      // Sender deletes: soft-delete all recipient records
      await this.prisma.message_recipients.updateMany({
        where: {
          message_id: messageId,
          deleted_at: null,
        },
        data: { deleted_at: now },
      });

      return { success: true, deletedFor: 'all' };
    }

    // Recipient deletes: only soft-delete their own record
    const result = await this.prisma.message_recipients.updateMany({
      where: {
        message_id: messageId,
        recipient_id: userId,
        deleted_at: null,
      },
      data: { deleted_at: now },
    });

    if (result.count === 0) {
      throw new NotFoundException('Message not found or already deleted for this user');
    }

    return { success: true, deletedFor: 'self' };
  }

  /**
   * Get a message thread — the original message and all replies.
   * Uses the parent_message_id field on the messages table.
   */
  async getThread(parentMessageId: string, tenantId: string) {
    // Get the root message
    const rootMessage = await this.prisma.messages.findFirst({
      where: { id: parentMessageId, tenant_id: tenantId },
      include: {
        users: {
          select: { first_name: true, last_name: true, email: true },
        },
        message_recipients: {
          include: {
            users: {
              select: { first_name: true, last_name: true, email: true },
            },
          },
        },
      },
    });

    if (!rootMessage) {
      throw new NotFoundException(`Message with ID ${parentMessageId} not found`);
    }

    // Get all replies (messages with parent_message_id pointing to this message)
    const replies = await this.prisma.messages.findMany({
      where: {
        parent_message_id: parentMessageId,
        tenant_id: tenantId,
      },
      include: {
        users: {
          select: { first_name: true, last_name: true, email: true },
        },
        message_recipients: {
          include: {
            users: {
              select: { first_name: true, last_name: true, email: true },
            },
          },
        },
      },
      orderBy: { created_at: 'asc' },
      take: 100,
    });

    return {
      root: rootMessage,
      replies,
      totalReplies: replies.length,
    };
  }
}
