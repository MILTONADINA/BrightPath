import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from './notification.service';
import {
  UpsertNotificationTemplateDto,
  SendTestNotificationDto,
} from './dto/notification-templates.dto';
import { writeNotificationTemplate } from './notification-template-write.helper';

/**
 * Notification template management + test-send, backed by the shared
 * message_templates table. Tenant is always the caller's JWT tenant (resolved
 * from profiles), never the body. Upsert is keyed by (tenant_id, name) so the
 * portal's editor saves are idempotent.
 */
@Injectable()
export class NotificationTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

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

  async upsertTemplate(userId: string, dto: UpsertNotificationTemplateDto) {
    const tenantId = await this.resolveTenant(userId);
    return writeNotificationTemplate(this.prisma, tenantId, {
      name: dto.name,
      subject: dto.subject ?? null,
      body: dto.body,
      channel: dto.channel,
    });
  }

  async listTemplates(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.message_templates.findMany({
      where: { tenant_id: tenantId, category: 'notification', is_active: true },
      orderBy: { name: 'asc' },
      take: 100,
      select: {
        id: true,
        name: true,
        channel: true,
        subject: true,
        body: true,
      },
    });
  }

  async sendTest(userId: string, dto: SendTestNotificationDto) {
    const tenantId = await this.resolveTenant(userId);
    const channel =
      dto.channel === 'email' || dto.channel === 'sms' ? dto.channel : 'push';
    const outcome = await this.notifications.sendNotification({
      tenantId,
      userId,
      title: dto.subject ?? 'Test notification',
      message: dto.body,
      type: 'info',
      channels: [channel],
      data: { test: true, channel: dto.channel },
      // SEC-F2: route-originated (the caller's own test) — attributed to the
      // caller and never carrying system_notification SMS governance.
      sender: { actorId: userId },
    });
    return { success: outcome === 'sent' };
  }
}
