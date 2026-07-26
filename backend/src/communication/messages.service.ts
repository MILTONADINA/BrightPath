import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CommunicationCreateMessageDto } from './dto/create-message.dto';
import { MessagesThreadService } from './messages-thread.service';
import { MessagesStatsService } from './messages-stats.service';

/**
 * Communication Messages Service
 *
 * Handles broadcast/announcement-style messages (one sender to many recipients).
 * This is distinct from the RealTimeMessagesService (src/messages/) which handles
 * 1:1 and group conversation-based messaging with read receipts at the conversation level.
 */
@Injectable()
export class MessagesService {
  constructor(
    private prisma: PrismaService,
    private threadService: MessagesThreadService,
    private statsService: MessagesStatsService,
  ) {}

  async create(data: CommunicationCreateMessageDto, senderId: string) {
    const { subject, body, recipients } = data;

    const sender = await this.prisma.profiles.findUnique({
      where: { id: senderId },
    });
    if (!sender?.tenant_id)
      throw new ForbiddenException('Sender has no tenant assigned');

    return this.prisma.$transaction(async (tx) => {
      const message = await tx.messages.create({
        data: {
          tenant_id: sender.tenant_id!,
          sender_id: senderId,
          subject,
          body,
          sent_at: new Date(),
        },
      });

      if (recipients && Array.isArray(recipients) && recipients.length > 0) {
        // R41-01: tenant-scope the recipient FKs before writing. Prisma bypasses
        // RLS, so an un-validated client recipient_id could link a foreign-tenant
        // profile into this tenant's message AND land with a NULL tenant_id
        // (RLS-invisible orphan). Mirror the communications-recipients/
        // conversation-participants guards: keep only in-tenant ids and stamp
        // tenant_id on every row. Foreign/non-existent ids are dropped (no 500).
        const ids = [...new Set(recipients)];
        const validProfiles = await tx.profiles.findMany({
          where: { id: { in: ids }, tenant_id: sender.tenant_id },
          select: { id: true },
          take: ids.length,
        });
        const validIds = new Set(validProfiles.map((p) => p.id));

        const rows = ids
          .filter((recipientId) => validIds.has(recipientId))
          .map((recipientId) => ({
            tenant_id: sender.tenant_id!,
            message_id: message.id,
            recipient_id: recipientId,
          }));

        if (rows.length > 0) {
          await tx.message_recipients.createMany({ data: rows });
        }
      }

      return message;
    });
  }

  async findAll(userId: string, tenantId: string, page = 1, limit = 25) {
    const where: Prisma.messagesWhereInput = {
      tenant_id: tenantId,
      OR: [
        { sender_id: userId },
        {
          message_recipients: {
            some: { recipient_id: userId, deleted_at: null },
          },
        },
      ],
    };

    const [data, total] = await Promise.all([
      this.prisma.messages.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: {
          users: { select: { first_name: true, last_name: true, email: true } },
          // R103: exclude soft-deleted recipient rows (delete-for-me/all) from
          // the embedded array, mirroring the getThread sibling — otherwise
          // removed recipients + their PII/read-status leak into the inbox.
          message_recipients: {
            where: { deleted_at: null },
            include: {
              // R-PII: a To-list only needs names. Exposing every co-recipient's
              // email to a peer recipient (PARENT/STUDENT) of a broadcast is a
              // BCC-style PII leak — email stays on the top-level sender select.
              users: {
                select: { first_name: true, last_name: true },
              },
            },
          },
        },
      }),
      this.prisma.messages.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findOne(id: string, userId: string, tenantId: string) {
    const where: Prisma.messagesWhereInput = { id, tenant_id: tenantId };

    const message = await this.prisma.messages.findFirst({
      where,
      include: {
        users: { select: { first_name: true, last_name: true, email: true } },
        // R103: same soft-delete filter as findAll/getThread — also makes the
        // participation gate below reject a recipient who did delete-for-me.
        message_recipients: {
          where: { deleted_at: null },
          include: {
            // R-PII: To-list needs names only — co-recipient email is a BCC-style
            // leak to a peer recipient; email stays on the sender select above.
            users: {
              select: { first_name: true, last_name: true },
            },
          },
        },
      },
    });

    // Participation check (SEC-1): a private message is visible only to its
    // sender or a recipient — tenant scoping alone let any tenant member read
    // it by enumerating UUIDs. 404 (not 403) so existence isn't confirmed.
    if (
      !message ||
      (message.sender_id !== userId &&
        !message.message_recipients.some((r) => r.recipient_id === userId))
    ) {
      throw new NotFoundException(`Message with ID ${id} not found`);
    }

    return message;
  }

  // ── Delegated to MessagesThreadService ──

  markAsRead(messageId: string, userId: string, tenantId: string) {
    return this.threadService.markAsRead(messageId, userId, tenantId);
  }

  markAsUnread(messageId: string, userId: string, tenantId: string) {
    return this.threadService.markAsUnread(messageId, userId, tenantId);
  }

  delete(messageId: string, userId: string, tenantId: string) {
    return this.threadService.delete(messageId, userId, tenantId);
  }

  getThread(parentMessageId: string, userId: string, tenantId: string) {
    return this.threadService.getThread(parentMessageId, userId, tenantId);
  }

  // ── Delegated to MessagesStatsService ──

  getStats(userId: string, tenantId: string) {
    return this.statsService.getStats(userId, tenantId);
  }
}
