import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(userId: string, tenantId?: string) {
    const whereClause: Prisma.notification_preferencesWhereInput = {
      user_id: userId,
      ...(tenantId ? { tenant_id: tenantId } : {}),
    };

    let prefs = await this.prisma.notification_preferences.findFirst({
      where: whereClause,
    });

    if (!prefs) {
      prefs = await this.prisma.notification_preferences.create({
        data: {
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

    return prefs;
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
