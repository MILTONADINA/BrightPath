import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(userId: string, tenantId?: string) {
    // user_id is UNIQUE, but it is not a tenant proof.  First resolve an
    // existing row through the caller's tenant; otherwise a service_role read
    // could return another tenant's channel policy.  The upsert remains the
    // race-safe create path for the legacy/no-tenant call form.
    if (tenantId) {
      const scoped = await this.prisma.notification_preferences.findFirst({
        where: { user_id: userId, tenant_id: tenantId },
      });
      if (scoped) return scoped;
    }

    const row = await this.prisma.notification_preferences.upsert({
      where: { user_id: userId },
      update: tenantId ? { tenant_id: tenantId } : {},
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

    if (tenantId && row.tenant_id && row.tenant_id !== tenantId) {
      // Do not return or mutate a preference row owned by another tenant.  The
      // row is keyed globally for legacy reasons, so this is an explicit
      // ownership failure rather than a second create that would P2002.
      throw new ForbiddenException('Notification preferences are out of scope');
    }
    if (tenantId && !row.tenant_id) {
      // Claim only a legacy NULL-tenant row for the authenticated tenant.  The
      // tenant_id IS NULL predicate makes this race-safe and prevents a stale
      // row from being overwritten after a reassignment.
      const claimed = await this.prisma.notification_preferences.updateMany({
        where: { id: row.id, user_id: userId, tenant_id: null },
        data: { tenant_id: tenantId },
      });
      if (claimed.count !== 1) {
        const current = await this.prisma.notification_preferences.findFirst({
          where: { user_id: userId, tenant_id: tenantId },
        });
        if (!current) {
          throw new ForbiddenException(
            'Notification preferences could not be tenant-bound',
          );
        }
        return current;
      }
      return { ...row, tenant_id: tenantId };
    }
    return row;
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
      where: {
        id: prefs.id,
        user_id: userId,
        ...(tenantId ? { tenant_id: tenantId } : {}),
      },
      data: update,
    });
  }
}
