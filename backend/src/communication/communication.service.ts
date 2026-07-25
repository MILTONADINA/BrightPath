import { Injectable, ForbiddenException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { AnnouncementsService } from './announcements.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { Prisma } from '@prisma/client';
import { isAnnouncementStaff, type AppRole } from './announcement-visibility';

@Injectable()
export class CommunicationService {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly announcementsService: AnnouncementsService,
    private readonly notificationService: NotificationService,
    private readonly prisma: PrismaService,
    private readonly broadcastDispatch: CommunicationBroadcastDispatchService,
  ) {}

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
    const message = await this.prisma.messages.findFirst({
      where: { id, tenant_id: tenantId, sender_id: userId },
    });
    if (!message)
      throw new ForbiddenException('Message not found or access denied');
    return this.prisma.messages.update({
      where: { id },
      data: {
        ...(data.subject && { subject: data.subject }),
        ...(data.body && { body: data.body }),
      },
    });
  }

  async deleteMessage(id: string, tenantId: string, userId: string) {
    const message = await this.prisma.messages.findFirst({
      where: { id, tenant_id: tenantId, sender_id: userId },
    });
    if (!message)
      throw new ForbiddenException('Message not found or access denied');
    return this.prisma.messages.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getAnnouncements(
    tenantId: string,
    userId: string,
    roles: readonly AppRole[],
    query?: { target_audience?: string },
    page = 1,
    limit = 25,
  ) {
    if (!userId || !tenantId)
      return { data: [], meta: { total: 0, page, limit, hasMore: false } };
    return this.announcementsService.findAll(
      userId,
      page,
      limit,
      query?.target_audience,
      isAnnouncementStaff(roles),
    );
  }

  async createAnnouncement(data: {
    tenant_id: string;
    created_by: string;
    title: string;
    content: string;
    target_audience?: string;
    class_id?: string;
    priority?: string;
    expires_at?: string;
  }) {
    const { created_by, title, content, target_audience, class_id, priority } =
      data;
    return this.announcementsService.create(
      {
        title,
        content,
        target_audience: target_audience || 'all',
        priority: priority || 'normal',
        publish_at: new Date(), // Required by Prisma schema
        is_published: true, // schema default false would trap it as an unseen draft
        ...(class_id ? { target_class_id: class_id } : {}),
        ...(data.expires_at ? { expires_at: new Date(data.expires_at) } : {}),
      } as Prisma.announcementsUncheckedCreateInput,
      created_by,
    );
  }

  async getAnnouncement(
    id: string,
    tenantId: string,
    roles: readonly AppRole[] = [],
    userId?: string,
  ) {
    // userId lets findOne apply the SAME audience predicate as the list path;
    // without it a by-id fetch falls back to a coarse allowlist.
    const staff = isAnnouncementStaff(roles);
    return this.announcementsService.findOne(id, tenantId, staff, userId);
  }

  async updateAnnouncement(
    id: string,
    data: Partial<{ title: string; content: string; is_published: boolean }>,
    tenantId: string,
  ) {
    return this.announcementsService.update(id, data, tenantId);
  }

  async deleteAnnouncement(id: string, tenantId: string) {
    return this.announcementsService.remove(id, tenantId);
  }

  async getNotifications(userId: string, tenantId: string) {
    return this.notificationService.getUserNotifications(userId, tenantId);
  }

  async markNotificationsRead(ids: string[], userId: string, tenantId: string) {
    // R68-05: ONE scoped updateMany (no per-id N+1); batch capped at 500.
    const capped = ids.slice(0, 500);
    const count = await this.notificationService.markManyAsRead(
      capped,
      userId,
      tenantId,
    );
    return { success: true, count };
  }

  sendBroadcast(data: {
    tenant_id: string;
    sender_id: string;
    message: string;
    recipient_type: string;
    filter_ids?: string[];
  }) {
    return this.broadcastDispatch.dispatch(data);
  }

  async getBroadcasts(tenantId: string) {
    return this.prisma.broadcast_logs.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
  }
}
