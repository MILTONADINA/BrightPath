import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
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
    private readonly configService: ConfigService,
    private readonly deviceTokens: NotificationDeviceTokensService,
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
    const tokens = await this.deviceTokens.getDeviceTokens(notification.userId);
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
          await this.deviceTokens.removeDeviceTokens(notification.userId, invalidTokens);
      }
    } catch (error) {
      this.logger.error(
        `FCM send failed for user ${notification.userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Device token management is delegated to NotificationDeviceTokensService.
  registerDeviceToken(
    userId: string,
    token: string,
    platform: 'android' | 'ios' | 'web',
  ) {
    return this.deviceTokens.registerDeviceToken(userId, token, platform);
  }
  unregisterDeviceToken(userId: string, token: string) {
    return this.deviceTokens.unregisterDeviceToken(userId, token);
  }
}
