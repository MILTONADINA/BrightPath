import { ForbiddenException, Injectable } from '@nestjs/common';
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

  /**
   * Self-read of the caller's notification + consent preferences. Merges the
   * channel toggles from public.notification_preferences with the consent flags
   * stored in profiles.consents so the portal's parent/student profile pages can
   * pre-populate every control from a single call. Always reads the caller's own
   * id (JWT sub) — a user can only ever see their own preferences.
   *
   * Returns sensible defaults (matching the create branch of upsert) when no row
   * exists yet, so the UI renders the same state a fresh upsert would produce.
   */
  async getForUser(userId: string, tenantId?: string) {
    const [prefs, profile] = await Promise.all([
      tenantId
        ? this.prisma.notification_preferences.findFirst({
            where: { user_id: userId, tenant_id: tenantId },
          })
        : this.prisma.notification_preferences.findUnique({
            where: { user_id: userId },
          }),
      tenantId
        ? this.prisma.profiles.findFirst({
            where: { id: userId, tenant_id: tenantId },
            select: { consents: true },
          })
        : this.prisma.profiles.findUnique({
            where: { id: userId },
            select: { consents: true },
          }),
    ]);

    const consents =
      profile?.consents && typeof profile.consents === 'object'
        ? (profile.consents as Record<string, unknown>)
        : {};

    return {
      user_id: userId,
      tenant_id: prefs?.tenant_id ?? null,
      email_enabled: prefs?.email_enabled ?? true,
      sms_enabled: prefs?.sms_enabled ?? false,
      whatsapp_enabled: prefs?.whatsapp_enabled ?? false,
      marketing_enabled: consents.marketing === true,
      photo_consent: consents.photo_consent === true,
      data_sharing_consent: consents.data_sharing_consent === true,
    };
  }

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
      const createData = {
        user_id: userId,
        tenant_id: tenantId ?? null,
        email_enabled: emailEnabled ?? true,
        sms_enabled: smsEnabled ?? false,
        whatsapp_enabled: whatsappEnabled ?? false,
      };
      let prefs;
      if (!tenantId) {
        // Internal/legacy callers without a tenant retain the globally unique
        // user_id upsert behavior; authenticated routes always provide one.
        prefs = await tx.notification_preferences.upsert({
          where: { user_id: userId },
          update: channelUpdate,
          create: createData,
        });
      } else {
        // Inspect only rows that are either already owned by this tenant or
        // legacy NULL rows.  A foreign-tenant row is intentionally invisible;
        // attempting a create then yields a conflict without exposing it.
        const existing = await tx.notification_preferences.findFirst({
          where: {
            user_id: userId,
            OR: [{ tenant_id: tenantId }, { tenant_id: null }],
          },
        });
        if (existing && existing.tenant_id === tenantId) {
          prefs = await tx.notification_preferences.update({
            where: { id: existing.id, user_id: userId, tenant_id: tenantId },
            data: channelUpdate,
          });
        } else if (existing && existing.tenant_id == null) {
          const claimed = await tx.notification_preferences.updateMany({
            where: { id: existing.id, user_id: userId, tenant_id: null },
            data: { tenant_id: tenantId },
          });
          if (claimed.count !== 1) {
            throw new ForbiddenException(
              'Notification preferences could not be tenant-bound',
            );
          }
          prefs = await tx.notification_preferences.update({
            where: { id: existing.id, user_id: userId, tenant_id: tenantId },
            data: channelUpdate,
          });
        } else {
          try {
            prefs = await tx.notification_preferences.create({
              data: createData,
            });
          } catch (error) {
            if (
              error instanceof Prisma.PrismaClientKnownRequestError &&
              error.code === 'P2002'
            ) {
              throw new ForbiddenException(
                'Notification preferences are out of scope',
              );
            }
            throw error;
          }
        }
      }

      if (Object.keys(consentPatch).length > 0) {
        const profile = await tx.profiles.findUnique({
          where: {
            id: userId,
            ...(tenantId ? { tenant_id: tenantId } : {}),
          },
          select: { consents: true },
        });
        const existing =
          profile?.consents && typeof profile.consents === 'object'
            ? (profile.consents as Record<string, unknown>)
            : {};
        await tx.profiles.update({
          where: {
            id: userId,
            ...(tenantId ? { tenant_id: tenantId } : {}),
          },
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
