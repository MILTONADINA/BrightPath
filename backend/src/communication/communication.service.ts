import { Injectable, ForbiddenException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { AnnouncementsService } from './announcements.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class CommunicationService {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly announcementsService: AnnouncementsService,
    private readonly notificationService: NotificationService,
    private readonly prisma: PrismaService,
    private readonly broadcastDispatch: CommunicationBroadcastDispatchService,
  ) {}

  // Messages
  async getMessages(
    tenantId: string,
    userId: string,
    _query?: unknown,
    page = 1,
    limit = 25,
  ) {
    return this.messagesService.findAll(userId, tenantId, page, limit);
  }

  async sendMessage(data: {
    tenant_id: string;
    sender_id: string;
    subject: string;
    body: string;
    recipients?: string[];
    recipient_type?: string;
    priority?: string;
  }) {
    const {
      sender_id,
      subject,
      body,
      recipients = [],
      recipient_type = 'individual',
      priority,
    } = data;
    return this.messagesService.create(
      {
        subject,
        body,
        recipients,
        recipient_type: recipient_type as
          | 'individual'
          | 'role'
          | 'class'
          | 'all',
        priority: priority as 'low' | 'normal' | 'high' | 'urgent' | undefined,
      },
      sender_id,
    );
  }

  async getMessage(id: string, tenantId: string, userId: string) {
    return this.messagesService.findOne(id, userId, tenantId);
  }

  async updateMessage(
    id: string,
    data: Partial<{ subject: string; body: string }>,
    tenantId: string,
    userId: string,
  ) {
    // Verify message belongs to the caller's tenant and was sent by the caller
    const message = await this.prisma.messages.findFirst({
      where: { id, tenant_id: tenantId, sender_id: userId },
    });
    if (!message) {
      throw new ForbiddenException('Message not found or access denied');
    }

    return this.prisma.messages.update({
      where: { id },
      data: {
        ...(data.subject && { subject: data.subject }),
        ...(data.body && { body: data.body }),
      },
    });
  }

  async deleteMessage(id: string, tenantId: string, userId: string) {
    // Verify message belongs to the caller's tenant and was sent by the caller
    const message = await this.prisma.messages.findFirst({
      where: { id, tenant_id: tenantId, sender_id: userId },
    });
    if (!message) {
      throw new ForbiddenException('Message not found or access denied');
    }

    return this.prisma.messages.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // Announcements
  async getAnnouncements(
    tenantId: string,
    _query?: unknown,
    page = 1,
    limit = 25,
  ) {
    // Get user from tenantId - this is a simplified approach
    // In production, you'd get userId from the request
    const user = await this.prisma.profiles.findFirst({
      where: { tenant_id: tenantId },
    });
    if (!user)
      return { data: [], meta: { total: 0, page, limit, hasMore: false } };
    return this.announcementsService.findAll(user.id, page, limit);
  }

  async createAnnouncement(data: {
    tenant_id: string;
    created_by: string;
    title: string;
    content: string;
    target_audience?: string;
    priority?: string;
  }) {
    const { created_by, title, content, target_audience, priority } = data;
    return this.announcementsService.create(
      {
        title,
        content,
        target_audience: target_audience || 'all',
        priority: priority || 'normal',
        publish_at: new Date(), // Required by Prisma schema
      } as Prisma.announcementsUncheckedCreateInput,
      created_by,
    );
  }

  async getAnnouncement(id: string, tenantId: string) {
    return this.announcementsService.findOne(id, tenantId);
  }

  async updateAnnouncement(
    id: string,
    data: Partial<{ title: string; content: string; target_audience: string }>,
    tenantId: string,
  ) {
    return this.announcementsService.update(id, data, tenantId);
  }

  async deleteAnnouncement(id: string, tenantId: string) {
    return this.announcementsService.remove(id, tenantId);
  }

  // Notifications
  async getNotifications(userId: string, tenantId: string) {
    return this.notificationService.getUserNotifications(userId, tenantId);
  }

  async markNotificationsRead(ids: string[], userId: string, tenantId: string) {
    // R68-05: ONE scoped updateMany instead of a per-id loop that issued 2
    // queries each (an unbounded N+1). Cap the batch so a client cannot send an
    // arbitrarily huge id list; `count` is the number actually transitioned.
    const capped = ids.slice(0, 500);
    const count = await this.notificationService.markManyAsRead(
      capped,
      userId,
      tenantId,
    );
    return { success: true, count };
  }

  // Broadcasts (stub - no async needed)
  sendBroadcast(data: {
    tenant_id: string;
    sender_id: string;
    message: string;
    recipient_type: string;
    filter_ids?: string[];
  }) {
    // Real, tenant-safe delivery (in-app notifications + a broadcast_logs row),
    // implemented in the dedicated dispatch service.
    return this.broadcastDispatch.dispatch(data);
  }

  async getBroadcasts(tenantId: string) {
    // Query broadcast_logs table
    return this.prisma.broadcast_logs.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
  }
}
