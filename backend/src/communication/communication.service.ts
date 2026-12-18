import { Injectable, ForbiddenException } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { legacyMessagePatch } from './legacy-message-patch.helper';
import { AnnouncementsService } from './announcements.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { isAnnouncementStaff, type AppRole } from './announcement-visibility';
import {
  CommMessageFolder,
  CommMessagesQueryDto,
} from './dto/comm-messages.dto';
import { CommunicationServiceMessageInput } from './dto/create-message.dto';
import {
  BROADCAST_ADMIN_CAPABILITY_ROLES,
  listActorBroadcasts,
} from './communication-broadcast-scope.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  announcementCreateData,
  type AnnouncementCreateInput,
} from './communication-announcement-input.helper';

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
    query?: CommMessagesQueryDto,
  ) {
    return this.messagesService.findAll(
      userId,
      tenantId,
      query?.page ?? 1,
      query?.limit ?? 25,
      query?.folder ?? CommMessageFolder.INBOX,
      query?.search,
    );
  }

  async sendMessage(data: CommunicationServiceMessageInput) {
    const {
      sender_id,
      subject,
      body,
      recipients = [],
      recipient_type = 'individual',
    } = data;
    return this.messagesService.create(
      {
        subject,
        body,
        recipients,
        recipient_type,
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
      where: { id, tenant_id: tenantId, sender_id: userId },
      data: legacyMessagePatch(data),
    });
  }

  async deleteMessage(id: string, tenantId: string, userId: string) {
    return this.messagesService.delete(id, userId, tenantId);
  }

  async getAnnouncements(
    tenantId: string,
    userId: string,
    roles: readonly AppRole[],
    query?: { target_audience?: string },
    page = 1,
    limit = 25,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    if (!userId || !tenantId)
      return { data: [], meta: { total: 0, page, limit, hasMore: false } };
    return this.announcementsService.findAll(
      userId,
      page,
      limit,
      query?.target_audience,
      isAnnouncementStaff(roles),
      authorizedRoleRows,
    );
  }

  async createAnnouncement(
    data: AnnouncementCreateInput,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return this.announcementsService.create(
      announcementCreateData(data),
      data.created_by,
      authorizedRoleRows,
    );
  }

  async getAnnouncement(
    id: string,
    tenantId: string,
    roles: readonly AppRole[] = [],
    userId?: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    // userId lets findOne apply the SAME audience predicate as the list path;
    // without it a by-id fetch falls back to a coarse allowlist.
    const staff = isAnnouncementStaff(roles);
    return this.announcementsService.findOne(
      id,
      tenantId,
      staff,
      userId,
      authorizedRoleRows,
    );
  }

  async updateAnnouncement(
    id: string,
    data: Partial<{ title: string; content: string; is_published: boolean }>,
    tenantId: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return this.announcementsService.update(
      id,
      data,
      tenantId,
      authorizedRoleRows,
    );
  }

  async deleteAnnouncement(
    id: string,
    tenantId: string,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ) {
    return this.announcementsService.remove(id, tenantId, authorizedRoleRows);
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
    return this.broadcastDispatch.dispatch({
      ...data,
      capability_roles: BROADCAST_ADMIN_CAPABILITY_ROLES,
    });
  }

  getBroadcasts(tenantId: string, actorUserId: string) {
    return listActorBroadcasts(this.prisma, tenantId, actorUserId);
  }
}
