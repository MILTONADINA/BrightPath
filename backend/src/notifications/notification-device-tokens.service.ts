import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DevicePlatform } from './dto/device-token.dto';

// Device-token CRUD extracted from NotificationPushService for Q-10.
// Stores per-user FCM tokens in tenant_settings with category
// `device_tokens_<userId>`. Capped at 10 tokens per user (newest
// retained). The push service injects this for fan-out + invalid
// token cleanup.
//
// register/remove are ATOMIC single-statement $executeRaw UPDATEs that
// recompute the `settings.tokens` JSON array in SQL. The previous
// read-modify-write (findFirst whole column -> mutate in JS -> update whole
// column) lost updates when two devices of the same user registered
// concurrently: each read the same array, appended its own token, and wrote
// the whole column back, so one token was silently dropped (that device got
// no push). @@unique([tenant_id,setting_category]) dedups rows, not concurrent
// column writes — the atomic UPDATE against the CURRENT column value fixes it.

// JS `filtered.slice(-10)` cap replicated in SQL (keep the newest N tokens).
const MAX_DEVICE_TOKENS = 10;

@Injectable()
export class NotificationDeviceTokensService {
  private readonly logger = new Logger(NotificationDeviceTokensService.name);

  constructor(private readonly prisma: PrismaService) {}

  async registerDeviceToken(
    userId: string,
    token: string,
    platform: DevicePlatform,
  ): Promise<void> {
    const settingCategory = `device_tokens_${userId}`;
    // Resolve tenant ownership before ANY token mutation. A missing profile
    // must not evict the token from its current owner and must never create a
    // cross-tenant sentinel row.
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException(
        'A tenant-scoped user profile is required to register a device token',
      );
    }
    // R69: an FCM token is bound to ONE physical device. On a shared family
    // phone, if the prior owner never unregistered (logout while offline /
    // session-expiry / reinstall — the Flutter best-effort DELETE is swallowed
    // offline), their set still holds the token, and a push targeted at them
    // would be FCM-delivered to the device now used by whoever registers next —
    // leaking another family's child PII. Transfer ownership: evict the token
    // from every OTHER user's set before (re)binding it to this user.
    await this.evictTokenFromOtherUsers(token, settingCategory);
    const registeredAt = new Date().toISOString();
    const newElement = JSON.stringify({
      token,
      platform,
      registered_at: registeredAt,
    });
    // Atomic UPDATE branch: recompute tokens in SQL against the CURRENT column
    // value — drop any element whose token = the new token, append the new
    // element last, keep the newest MAX_DEVICE_TOKENS (highest ordinal). No
    // whole-column read-modify-write, so concurrent registrations don't clobber.
    const affected = await this.prisma.$executeRaw(Prisma.sql`
      UPDATE tenant_settings
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            '{tokens}'::text[],
            (
              SELECT COALESCE(jsonb_agg(elem ORDER BY ord ASC), '[]'::jsonb)
              FROM (
                SELECT elem, ord
                FROM (
                  SELECT e.value AS elem, e.ordinality AS ord
                  FROM jsonb_array_elements(
                         COALESCE(settings->'tokens', '[]'::jsonb)
                       ) WITH ORDINALITY AS e(value, ordinality)
                  WHERE e.value->>'token' IS DISTINCT FROM ${token}
                  UNION ALL
                  SELECT ${newElement}::jsonb, 9223372036854775807::bigint
                ) merged
                ORDER BY ord DESC
                LIMIT ${MAX_DEVICE_TOKENS}
              ) capped
            ),
            true
          ),
          updated_at = now()
      WHERE setting_category = ${settingCategory}
    `);
    if (affected === 0) {
      // Row does not exist yet — create it. (Preserves the original create
      // path; first-registration is not the concurrent-clobber case.)
      await this.prisma.tenant_settings.create({
        data: {
          tenant_id: profile.tenant_id,
          setting_category: settingCategory,
          settings: {
            tokens: [{ token, platform, registered_at: registeredAt }],
          },
        },
      });
    }
    this.logger.log(`Device token registered for user ${userId} (${platform})`);
  }

  /**
   * R69: evict [token] from every OTHER user's device_tokens_* set (all rows
   * whose tokens array contains it, except [ownCategory]). Atomic per-row SQL
   * filter against the current column value — no read-modify-write clobber.
   */
  private async evictTokenFromOtherUsers(
    token: string,
    ownCategory: string,
  ): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE tenant_settings
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            '{tokens}'::text[],
            (
              SELECT COALESCE(
                       jsonb_agg(e.value ORDER BY e.ordinality ASC),
                       '[]'::jsonb
                     )
              FROM jsonb_array_elements(
                     COALESCE(settings->'tokens', '[]'::jsonb)
                   ) WITH ORDINALITY AS e(value, ordinality)
              WHERE e.value->>'token' IS DISTINCT FROM ${token}
            ),
            true
          ),
          updated_at = now()
      WHERE setting_category LIKE 'device_tokens_%'
        AND setting_category <> ${ownCategory}
        AND settings->'tokens' @> ${`[{"token":${JSON.stringify(token)}}]`}::jsonb
    `);
  }

  async unregisterDeviceToken(userId: string, token: string): Promise<void> {
    await this.removeDeviceTokens(userId, [token]);
    this.logger.log(`Device token unregistered for user ${userId}`);
  }

  async getDeviceTokens(userId: string): Promise<string[]> {
    const record = await this.prisma.tenant_settings.findFirst({
      where: { setting_category: `device_tokens_${userId}` },
    });
    if (!record) return [];
    const tokens =
      ((record.settings as Record<string, unknown>)?.tokens as Array<{
        token: string;
      }>) ?? [];
    return tokens.map((t) => t.token);
  }

  async removeDeviceTokens(
    userId: string,
    tokensToRemove: string[],
  ): Promise<void> {
    if (tokensToRemove.length === 0) return;
    const settingCategory = `device_tokens_${userId}`;
    // Atomic UPDATE: filter the tokens array in SQL against the CURRENT column
    // value (drop elements whose token is in the remove list), keeping order.
    // Rows that don't exist / lack the token are untouched (0 rows affected),
    // matching the old early-return no-op.
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE tenant_settings
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            '{tokens}'::text[],
            (
              SELECT COALESCE(
                       jsonb_agg(e.value ORDER BY e.ordinality ASC),
                       '[]'::jsonb
                     )
              FROM jsonb_array_elements(
                     COALESCE(settings->'tokens', '[]'::jsonb)
                   ) WITH ORDINALITY AS e(value, ordinality)
              WHERE e.value->>'token' IS NULL
                 OR e.value->>'token' NOT IN (${Prisma.join(tokensToRemove)})
            ),
            true
          ),
          updated_at = now()
      WHERE setting_category = ${settingCategory}
    `);
  }
}
