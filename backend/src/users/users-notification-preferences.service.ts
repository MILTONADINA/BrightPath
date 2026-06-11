import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertUserNotificationPreferencesDto } from './dto/user-notification-preferences.dto';

/**
 * Self-service notification + consent preferences for the authenticated user.
 *
 * Channel toggles are upserted into public.notification_preferences (keyed on
 * the UNIQUE user_id). Consent flags that have no notification-channel column
 * are merged into profiles.consents (JSON). The caller's own id (JWT sub) is
 * always used — a user can only ever change their own preferences.
 */
@Injectable()
export class UsersNotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async upsert(
    userId: string,
    dto: UpsertUserNotificationPreferencesDto,
    tenantId?: string,
  ) {
    const emailEnabled = dto.email_enabled ?? dto.email_notifications;
    const smsEnabled = dto.sms_enabled ?? dto.sms_notifications;
    const whatsappEnabled = dto.whatsapp_enabled ?? dto.whatsapp_notifications;

    const channelUpdate: Prisma.notification_preferencesUncheckedUpdateInput =
      {};
    if (emailEnabled !== undefined) channelUpdate.email_enabled = emailEnabled;
    if (smsEnabled !== undefined) channelUpdate.sms_enabled = smsEnabled;
    if (whatsappEnabled !== undefined)
      channelUpdate.whatsapp_enabled = whatsappEnabled;
    channelUpdate.updated_at = new Date();

    // Merge consent flags (non-channel) into profiles.consents JSON.
    const consentPatch: Record<string, boolean> = {};
    const marketing = dto.marketing_emails ?? dto.marketing_enabled;
    if (marketing !== undefined) consentPatch.marketing = marketing;
    if (dto.photo_consent !== undefined)
      consentPatch.photo_consent = dto.photo_consent;
    if (dto.data_sharing_consent !== undefined)
      consentPatch.data_sharing_consent = dto.data_sharing_consent;

    // F-040: the channel-prefs upsert and the consents merge are one logical
    // update of the user's preferences — wrap them so a consent-write failure
    // cannot leave the channel toggles applied but the consents stale.
    return this.prisma.$transaction(async (tx) => {
      const prefs = await tx.notification_preferences.upsert({
        where: { user_id: userId },
        update: channelUpdate,
        create: {
          user_id: userId,
          tenant_id: tenantId ?? null,
          email_enabled: emailEnabled ?? true,
          sms_enabled: smsEnabled ?? false,
          whatsapp_enabled: whatsappEnabled ?? false,
        },
      });

      if (Object.keys(consentPatch).length > 0) {
        const profile = await tx.profiles.findUnique({
          where: { id: userId },
          select: { consents: true },
        });
        const existing =
          profile?.consents && typeof profile.consents === 'object'
            ? (profile.consents as Record<string, unknown>)
            : {};
        await tx.profiles.update({
          where: { id: userId },
          data: {
            consents: {
              ...existing,
              ...consentPatch,
            } as Prisma.InputJsonValue,
          },
        });
      }

      return prefs;
    });
  }
}
