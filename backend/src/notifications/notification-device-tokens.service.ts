import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DevicePlatform } from './dto/device-token.dto';

// Device-token CRUD extracted from NotificationPushService for Q-10.
// Stores per-user FCM tokens in tenant_settings with category
// `device_tokens_<userId>`. Capped at 10 tokens per user (newest
// retained). The push service injects this for fan-out + invalid
// token cleanup.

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
    const existing = await this.prisma.tenant_settings.findFirst({
      where: { setting_category: settingCategory },
    });
    const existingTokens = existing
      ? (((existing.settings as Record<string, unknown>)?.tokens as Array<{
          token: string;
          platform: string;
          registered_at: string;
        }>) ?? [])
      : [];
    const filtered = existingTokens.filter((t) => t.token !== token);
    filtered.push({ token, platform, registered_at: new Date().toISOString() });
    const cappedTokens = filtered.slice(-10);
    if (existing) {
      await this.prisma.tenant_settings.update({
        where: { id: existing.id },
        data: { settings: { tokens: cappedTokens }, updated_at: new Date() },
      });
    } else {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      await this.prisma.tenant_settings.create({
        data: {
          tenant_id:
            profile?.tenant_id ?? '00000000-0000-0000-0000-000000000000',
          setting_category: settingCategory,
          settings: { tokens: cappedTokens },
        },
      });
    }
    this.logger.log(`Device token registered for user ${userId} (${platform})`);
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
    const record = await this.prisma.tenant_settings.findFirst({
      where: { setting_category: `device_tokens_${userId}` },
    });
    if (!record) return;
    const removeSet = new Set(tokensToRemove);
    const existingTokens =
      ((record.settings as Record<string, unknown>)?.tokens as Array<{
        token: string;
        platform: string;
        registered_at: string;
      }>) ?? [];
    const filtered = existingTokens.filter((t) => !removeSet.has(t.token));
    await this.prisma.tenant_settings.update({
      where: { id: record.id },
      data: { settings: { tokens: filtered }, updated_at: new Date() },
    });
  }
}
