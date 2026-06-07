import { Injectable } from '@nestjs/common';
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
      quiet_hours_enabled?: boolean;
      quiet_hours_start?: string;
      quiet_hours_end?: string;
      timezone?: string;
    },
    tenantId?: string,
  ) {
    const prefs = await this.getPreferences(userId, tenantId);
    return this.prisma.notification_preferences.update({
      where: { id: prefs.id },
      data: { ...data, updated_at: new Date() },
    });
  }
}
