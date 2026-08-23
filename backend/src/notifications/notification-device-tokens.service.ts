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
// register serializes ownership transfer with a token advisory lock; each
// JSON-array mutation is an atomic $executeRaw UPDATE. The previous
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
    const tenantId = await this.resolveTenantId(userId);
    if (!tenantId) {
      throw new ForbiddenException(
        'A tenant-scoped user profile is required to register a device token',
      );
    }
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
    // Serialize every transfer for this physical token, then evict + bind in
    // one transaction. Without the token lock, evict-A/evict-B/bind-A/bind-B
    // can leave the same FCM token owned by two accounts.
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtextextended(${token}, 0))
      `);
      await this.evictTokenFromOtherUsers(tx, tenantId, token, settingCategory);
      const affected = await tx.$executeRaw(Prisma.sql`
        UPDATE tenant_settings
        SET settings = jsonb_set(COALESCE(settings, '{}'::jsonb), '{tokens}'::text[],
          (SELECT COALESCE(jsonb_agg(elem ORDER BY ord ASC), '[]'::jsonb)
           FROM (SELECT elem, ord FROM (
             SELECT e.value AS elem, e.ordinality AS ord
             FROM jsonb_array_elements(COALESCE(settings->'tokens', '[]'::jsonb))
               WITH ORDINALITY AS e(value, ordinality)
             WHERE e.value->>'token' IS DISTINCT FROM ${token}
             UNION ALL SELECT ${newElement}::jsonb, 9223372036854775807::bigint
           ) merged ORDER BY ord DESC LIMIT ${MAX_DEVICE_TOKENS}) capped), true),
          updated_at = now()
        WHERE tenant_id = ${tenantId}::uuid
          AND setting_category = ${settingCategory}
      `);
      if (affected === 0) {
        await tx.tenant_settings.create({
          data: {
            tenant_id: tenantId,
            setting_category: settingCategory,
            settings: {
              tokens: [{ token, platform, registered_at: registeredAt }],
            },
          },
        });
      }
    });
    this.logger.log(`Device token registered for user ${userId} (${platform})`);
  }

  /**
   * R69: evict [token] from every OTHER user's device_tokens_* set (all rows
   * whose tokens array contains it, except [ownCategory]). Atomic per-row SQL
   * filter against the current column value — no read-modify-write clobber.
   */
  private async evictTokenFromOtherUsers(
    tx: Prisma.TransactionClient,
    tenantId: string,
    token: string,
    ownCategory: string,
  ): Promise<void> {
    await tx.$executeRaw(Prisma.sql`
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
      WHERE tenant_id = ${tenantId}::uuid
        AND setting_category LIKE 'device_tokens_%'
        AND setting_category <> ${ownCategory}
        AND settings->'tokens' @> ${`[{"token":${JSON.stringify(token)}}]`}::jsonb
    `);
  }

  async unregisterDeviceToken(userId: string, token: string): Promise<void> {
    await this.removeDeviceTokens(userId, [token]);
    this.logger.log(`Device token unregistered for user ${userId}`);
  }

  async getDeviceTokens(userId: string): Promise<string[]> {
    const tenantId = await this.resolveTenantId(userId);
    if (!tenantId) return [];
    const record = await this.prisma.tenant_settings.findFirst({
      where: {
        tenant_id: tenantId,
        setting_category: `device_tokens_${userId}`,
      },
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
    const tenantId = await this.resolveTenantId(userId);
    if (!tenantId) return;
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
      WHERE tenant_id = ${tenantId}::uuid
        AND setting_category = ${settingCategory}
    `);
  }

  private async resolveTenantId(userId: string): Promise<string | null> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }
}
