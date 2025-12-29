import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateMessageDto, senderId: string) {
    const { subject, body, recipients, recipient_type, priority } = data;

    // Get sender to get tenant_id
    const sender = await this.prisma.public_users.findUnique({
      where: { id: senderId },
    });
    if (!sender?.tenant_id) throw new Error('Sender has no tenant assigned');

    return this.prisma.$transaction(async (tx) => {
      // 1. Create Message
      const message = await tx.messages.create({
        data: {
          tenant_id: sender.tenant_id!, // Non-null assertion safer here as we checked above
          sender_id: senderId,
          subject,
          body,
          priority: priority || 'normal',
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

  async findAll(userId: string) {
    // Find messages where the user is the sender OR the recipient
    return this.prisma.messages.findMany({
      where: {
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
      },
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

  async findOne(id: string) {
    return this.prisma.messages.findUnique({
      where: { id },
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
}
