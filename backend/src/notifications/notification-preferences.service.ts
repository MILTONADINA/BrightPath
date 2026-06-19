import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(userId: string, tenantId?: string) {
    // user_id is UNIQUE, so upsert (keyed on user_id alone) avoids both the
    // get-or-create race and the prior bug where filtering the find by tenant_id
    // missed an existing row whose tenant_id was null/different → create →
    // unique(user_id) violation (500).
    return this.prisma.notification_preferences.upsert({
      where: { user_id: userId },
      update: {},
      create: {
        user_id: userId,
        tenant_id: tenantId ?? null,
        email_enabled: true,
        sms_enabled: false,
        push_enabled: true,
        whatsapp_enabled: false,
        grade_notifications: true,
        attendance_notifications: true,
        fee_notifications: true,
        announcement_notifications: true,
      },
    });
  }

  async updatePreferences(
    userId: string,
    data: {
      email_enabled?: boolean;
      sms_enabled?: boolean;
      push_enabled?: boolean;
      whatsapp_enabled?: boolean;
      grade_notifications?: boolean;
      attendance_notifications?: boolean;
      fee_notifications?: boolean;
      announcement_notifications?: boolean;
    },
    tenantId?: string,
  ) {
    const prefs = await this.getPreferences(userId, tenantId);
    // Explicit allowlist — only real notification_preferences columns reach
    // Prisma. No `...data` spread, so any future DTO drift (e.g. a phantom
    // quiet_hours_enabled) fails to type-check here instead of 500-ing at run.
    const update: Prisma.notification_preferencesUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (data.email_enabled !== undefined)
      update.email_enabled = data.email_enabled;
    if (data.sms_enabled !== undefined) update.sms_enabled = data.sms_enabled;
    if (data.push_enabled !== undefined)
      update.push_enabled = data.push_enabled;
    if (data.whatsapp_enabled !== undefined)
      update.whatsapp_enabled = data.whatsapp_enabled;
    if (data.grade_notifications !== undefined)
      update.grade_notifications = data.grade_notifications;
    if (data.attendance_notifications !== undefined)
      update.attendance_notifications = data.attendance_notifications;
    if (data.fee_notifications !== undefined)
      update.fee_notifications = data.fee_notifications;
    if (data.announcement_notifications !== undefined)
      update.announcement_notifications = data.announcement_notifications;
    return this.prisma.notification_preferences.update({
      where: { id: prefs.id },
      data: update,
    });
  }
}
