import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateMessageDto, senderId: string) {
    const { subject, body, recipients, recipient_type } = data;

    // Get sender to get tenant_id
    const sender = await this.prisma.profiles.findUnique({
      where: { id: senderId },
    });
    if (!sender?.tenant_id) throw new Error('Sender has no tenant assigned');

    return this.prisma.$transaction(async (tx) => {
      // 1. Create Message
      const message = await tx.messages.create({
        data: {
          tenant_id: sender.tenant_id, // Non-null assertion safer here as we checked above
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
            recipient_type: recipient_type || 'individual',
            status: 'sent', // Initial status
          })),
        });
      }

      return message;
    });
  }

  async findAll(userId: string, tenantId?: string) {
    // Find messages where the user is the sender OR the recipient (tenant-scoped)
    const where: Prisma.messagesWhereInput = {
      OR: [
        { sender_id: userId },
        {
          message_recipients: {
            some: {
              recipient_id: userId,
            },
          },
        },
      ],
    };
    if (tenantId) where.tenant_id = tenantId;

    return this.prisma.messages.findMany({
      where,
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
    });
  }

  async findOne(id: string, tenantId?: string) {
    const where: Prisma.messagesWhereInput = { id };
    if (tenantId) where.tenant_id = tenantId;

    return this.prisma.messages.findFirst({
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
  }
}
