import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import * as admin from 'firebase-admin';

export interface Notification {
  id: string;
  tenantId: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  channels: ('push' | 'email' | 'sms')[];
  data?: Record<string, unknown>;
  read: boolean;
  createdAt: Date;
}

@Injectable()
export class NotificationPushService implements OnModuleInit {
  private readonly logger = new Logger(NotificationPushService.name);
  fcmEnabled = false;

  constructor(
    private readonly redisService: RedisService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

    if (projectId && clientEmail && privateKey) {
      try {
        if (!admin.apps.length) {
          admin.initializeApp({
            credential: admin.credential.cert({
              projectId,
              clientEmail,
              privateKey: privateKey.replace(/\\n/g, '\n'),
            }),
          });
        }
        this.fcmEnabled = true;
        this.logger.log('Firebase Admin SDK initialized — FCM push enabled');
      } catch (error) {
        this.logger.warn(
          `Firebase initialization failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    } else {
      this.logger.log(
        'Firebase credentials not configured — FCM push disabled, using Redis pub/sub only',
      );
    }
  }

  async sendPushNotification(notification: Notification): Promise<void> {
    await this.redisService.publish(`notifications:${notification.userId}`, {
      type: 'notification',
      data: notification,
    });
    if (this.fcmEnabled) await this.sendFcmNotification(notification);
    this.logger.log(`Push notification sent to user ${notification.userId}`);
  }

  private async sendFcmNotification(notification: Notification): Promise<void> {
    const tokens = await this.getDeviceTokens(notification.userId);
    if (tokens.length === 0) {
      this.logger.debug(`No FCM device tokens for user ${notification.userId}`);
      return;
    }
    const message: admin.messaging.MulticastMessage = {
      tokens,
      notification: { title: notification.title, body: notification.message },
      data: {
        notificationId: notification.id,
        type: notification.type,
        tenantId: notification.tenantId,
        ...(notification.data
          ? Object.fromEntries(
              Object.entries(notification.data).map(([k, v]) => [k, String(v)]),
            )
          : {}),
      },
      android: {
        priority: 'high',
        notification: { channelId: 'brightpath_notifications' },
      },
      apns: { payload: { aps: { sound: 'default', badge: 1 } } },
    };
    try {
      const response = await admin.messaging().sendEachForMulticast(message);
      this.logger.log(
        `FCM: ${response.successCount} sent, ${response.failureCount} failed for user ${notification.userId}`,
      );
      if (response.failureCount > 0) {
        const invalidTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (
            resp.error &&
            (resp.error.code === 'messaging/invalid-registration-token' ||
              resp.error.code === 'messaging/registration-token-not-registered')
          ) {
            invalidTokens.push(tokens[idx]);
          }
        });
        if (invalidTokens.length > 0)
          await this.removeDeviceTokens(notification.userId, invalidTokens);
      }
    } catch (error) {
      this.logger.error(
        `FCM send failed for user ${notification.userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async registerDeviceToken(
    userId: string,
    token: string,
    platform: 'android' | 'ios' | 'web',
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
